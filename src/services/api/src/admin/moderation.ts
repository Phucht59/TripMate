import {createRoute,z} from '@hono/zod-openapi';
import {FieldPath,type Firestore,type Transaction,type DocumentData} from 'firebase-admin/firestore';
import {bearer,entityId} from '@tripmate/api-contract';
import {type reportInput} from '@tripmate/api-contract/social';
import {caseId,safetyAppeal,safetyFeed,safetyReceipt} from '@tripmate/api-contract/admin';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {digest} from '../digest.ts';
import {enabledAuthor,postVisible} from '../community.ts';
import {expiredGuideRights} from '../guide-rights.ts';
import {schedule} from '../disc/outbox.ts';
import {staffOnly} from './access.ts';
import type {WorkItem} from './policy.ts';

type Report=z.infer<typeof reportInput>;
type Source=Pick<Report,'type'|'targetId'|'placeId'> & {owner:string;stamp:string;revision:number;media:string[]};
const unavailable=()=>new ApiError(404,'unavailable');
const conflict=()=>new ApiError(409,'source-changed');
const routeKey=(s:Pick<Report,'type'|'targetId'|'placeId'>)=>digest([s.type,s.targetId,s.placeId??'']);
const receiptRef=(db:Firestore,uid:string,id:string)=>db.doc('beta2Accounts/'+uid+'/safety/'+id);
function targetRef(db:Firestore,s:Pick<Source,'type'|'targetId'|'placeId'|'owner'>){
  if(s.type==='review')return db.doc('beta2PlaceReviews/'+s.placeId+'/entries/'+s.owner);
  return db.doc(({post:'beta2Posts/',guide:'beta2Guides/',profile:'beta2Profiles/'})[s.type]+s.targetId);
}
function signature(row:DocumentData){
  return digest([row.uid,row.ownerUid,row.revision,row.version,row.displayName,row.updatedAt,row.mediaIds,row.visibility,row.publicId]);
}
async function getSource(db:Firestore,tx:Transaction,uid:string,input:Report):Promise<Source>{
  const {type,targetId,placeId}=input;
  const doc=type==='review'?(await tx.get(db.collection('beta2PlaceReviews/'+placeId+'/entries')
    .where('publicId','==',targetId).limit(1))).docs[0]:await tx.get(targetRef(db,{...input,owner:''}));
  const row=doc?.data();
  const owner=type==='review'?doc?.id:type==='guide'?row?.ownerUid:row?.uid;
  if(!row || !owner || owner===uid || row.withdrawn || row.moderationUntil>Date.now() ||
    (type==='guide' && expiredGuideRights(row)) || (type==='profile' && row.groupId) || (type==='post' && !await postVisible(db,tx,row,uid)) ||
    !await enabledAuthor(db,owner,uid,tx))throw unavailable();
  return {type,targetId,...(placeId && {placeId}),owner,stamp:signature(row),
    revision:row.revision??row.version??row.updatedAt??1,media:type==='post'?(row.mediaIds??[]).slice(0,5):[]};
}
const makeId=(receipt:string)=>'BC-'+digest(receipt).slice(0,18).toUpperCase();
function createCase(db:Firestore,tx:Transaction,item:WorkItem){
  const ref=db.doc('adminCases/'+item.id);
  tx.create(ref,item);
  tx.create(ref.collection('history').doc('1'),{version:1,action:'receive',at:item.updatedAt});
}
export async function queueReport(db:Firestore,tx:Transaction,uid:string,input:Report,receipt:string){
  const source=await getSource(db,tx,uid,input);
  const route=db.doc('adminReportRoutes/'+routeKey(input));
  const prior=(await tx.get(route)).data();
  const now=Date.now();
  const active=prior?.stamp===source.stamp && prior?.active;
  const id=active?prior!.active:prior?.reserved??makeId(receipt);
  const status=db.doc('adminResolutions/'+id);
  const ref=receiptRef(db,uid,receipt);
  if(!active){
    const region=prior?.region??'VN';
    const name={post:'Bài viết',guide:'Cẩm nang',profile:'Hồ sơ',review:'Đánh giá'}[source.type];
    createCase(db,tx,{id,region,kind:'report',state:'received',priority:'P1',updatedAt:now,dueAt:now+86400000,
      title:name+' cần kiểm duyệt',assignee:null,closed:false,version:1,evidence:['EV-'+id],target:source.owner});
    tx.set(route,{stamp:source.stamp,active:id,region});
    tx.create(db.doc('adminEvidence/'+id),{...source,...(prior?.appealId && {appealId:prior.appealId})});
    tx.create(status,{status:'received',updatedAt:now});
  }
  tx.set(db.doc('adminCases/'+id+'/conflicts/'+uid),{reporter:true});
  tx.create(ref,{id:receipt,caseId:id,audience:'reporter',type:source.type,createdAt:now});
  return id;
}

function excerpt(text:string){
  return text.replace(/(?:https?:\/\/|www\.)\S+|\S*@\S+|(?:\d[. -]?){7,}/gi,'[…]')
    .replace(/\s+/g,' ').slice(0,280);
}
export async function readEvidence(db:Firestore,tx:Transaction,item:WorkItem){
  const data=(await tx.get(db.doc('adminEvidence/'+item.id))).data();
  if(!data)return;
  const source=data as Source;
  const row=(await tx.get(targetRef(db,source))).data();
  const current=!!row && !row.withdrawn && (source.type!=='guide' || !expiredGuideRights(row)) && signature(row)===source.stamp;
  // No account identifiers, reporter text, private group attachments or storage URLs.
  const content=current && (source.type==='post'?row.visibility==='public' && !row.groupId && row.body:
    source.type==='profile'?row.displayName:source.type==='review'?row.text:row.visibility==='public' && row.title);
  return {type:source.type,revision:source.revision,current,mediaCount:source.media.length,...(content && {excerpt:excerpt(content)}),
    ...(current && source.type==='post' && row.visibility==='public' && !row.groupId &&
      {postId:source.targetId,media:source.media}),
    ...(data.source && {source:data.source,statement:excerpt(data.statement)}),...(item.priorCase && {prior:item.priorCase})};
}

export async function applyModeration(db:Firestore,tx:Transaction,item:WorkItem){
  const source=(await tx.get(db.doc('adminEvidence/'+item.id))).data() as Source|undefined;
  const outcome=item.decision?.outcome;
  if(!source || !outcome)throw conflict();
  const main=item.priorCase??item.id;
  const proposer=item.proposer && (await tx.get(db.doc('adminStaff/'+item.proposer))).data();
  if(!proposer || !proposer.enabled || !proposer.roles.includes('moderation') ||
    !proposer.regions.some((region:string)=>region==='VN' || region===item.region))throw new ApiError(403,'proposer-inactive');
  const ref=targetRef(db,source),status=db.doc('adminResolutions/'+main);
  const route=db.doc('adminReportRoutes/'+routeKey(source));
  const [snap,index,resolution]=await tx.getAll(ref,route,status);
  const row=snap.data(),now=Date.now();
  if(outcome!=='dismiss' && (!row || row.withdrawn || (source.type==='guide' && expiredGuideRights(row,now)) || signature(row)!==source.stamp))throw conflict();
  const appeal=item.kind==='appeal';
  if (appeal && (row?.moderationCase!==main || resolution.get('appeal')!==item.id))throw conflict();
  if(!appeal && outcome==='hold' && index.get('active')!==main)throw conflict();
  const until=outcome==='hold'?now+item.decision!.hours!*3600000:row?.moderationUntil;
  const state=({hold:'limited',restore:'restored',dismiss:'no-action',uphold:'upheld'})[outcome];
  if(outcome==='hold' || outcome==='restore'){
    const patch=outcome==='hold'?{moderationUntil:until,moderationCase:main}:{moderationUntil:0,moderationCase:null};
    tx.update(ref,patch);
    if(source.type==='post' || source.type==='guide'){
      const next={...row,...patch};
      schedule(db,tx,source.type,source.targetId,next,now);
      // Queue a fresh eligibility check at expiry, never republish a saved snapshot.
      if(outcome==='hold')schedule(db,tx,source.type,source.targetId,{...next,moderationUntil:0},until);
    }
    if(outcome==='hold')tx.set(receiptRef(db,source.owner,main),{id:main,caseId:main,type:source.type,
      targetId:source.targetId,audience:'author',createdAt:now});
  }
  if(index.get('active')===main)tx.update(route,{active:null});
  tx.set(status,{status:state,updatedAt:now,...((outcome==='hold' || outcome==='uphold') && {until})});
}

function receiptView(record:DocumentData,state:DocumentData){
  const expired=state.until && state.until<=Date.now();
  return safetyReceipt.parse({...record,...state,...(expired && {status:'expired',updatedAt:state.until})});
}
export function registerSafety({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/account/safety',middleware,security:bearer,
    request:{query:z.object({after:entityId.optional()})},responses:responses(safetyFeed,'Personal safety notices')}),async c=>{
    const uid=c.get('actor').uid,store=db(),{after}=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const notices=store.collection('beta2Accounts/'+uid+'/safety');
      let query=notices.orderBy('createdAt','desc').orderBy(FieldPath.documentId());
      if(after){
        const last=await tx.get(notices.doc(after));
        if(!last.exists)throw unavailable();
        query=query.startAfter(last);
      }
      const page=await tx.get(query.limit(16));
      const docs=page.docs.slice(0,15).map(row=>row.data());
      const ids=[...new Set(docs.map(row=>row.caseId))];
      const updates=ids.length?await tx.getAll(...ids.map(id=>store.doc('adminResolutions/'+id))):[];
      const states=new Map(updates.map(row=>[row.id,row.data()]));
      return {items:docs.map(row=>receiptView(row,states.get(row.caseId)??{status:'received',updatedAt:row.createdAt})),
        next:page.size>15?docs.at(-1)!.id:null};
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/account/safety/{id}/appeals',middleware,security:bearer,
    request:{params:z.object({id:caseId}),body:jsonBody(safetyAppeal)},responses:responses(safetyReceipt,'Appeal receipt')}),async c=>{
    const uid=c.get('actor').uid,store=db(),{id}=c.req.valid('param'),input=c.req.valid('json');
    const response=await store.runTransaction(async tx=>{
      const ref=receiptRef(store,uid,id),status=store.doc('adminResolutions/'+id);
      const key=digest([uid,input.operationId]);
      const replay=store.doc('adminAppealReceipts/'+key);
      const [notice,previous]=await tx.getAll(ref,replay);
      if(!notice.exists || notice.get('audience')!=='author')throw unavailable();
      if(previous.exists){
        if(previous.get('digest')!==digest([id,input]))throw new ApiError(409,'changed-intent');
        return safetyReceipt.parse(previous.get('result'));
      }
      const [original,proof,state]=await tx.getAll(store.doc('adminCases/'+id),store.doc('adminEvidence/'+id),status);
      const now=Date.now();
      if(proof.get('owner')!==uid || state.get('status')!=='limited' || !(state.get('until')>now) ||
        !original.get('decisionBy'))throw conflict();
      const appeal=proof.get('appealId')??makeId(key);
      createCase(store,tx,{id:appeal,kind:'appeal',region:original.get('region'),priority:'P1',state:'received',version:1,
        title:'Kháng nghị quyết định tạm ẩn',updatedAt:now,dueAt:Math.min(state.get('until'),now+86400000),closed:false,
        assignee:null,evidence:['EV-'+appeal],originalReviewer:original.get('decisionBy'),priorCase:id,target:uid});
      tx.create(store.doc('adminEvidence/'+appeal),{...proof.data(),statement:input.statement,source:input.source});
      const update={status:'appealed',appeal,updatedAt:now,until:state.get('until')};
      tx.set(status,update);
      const result=receiptView(notice.data()!,update);
      tx.create(replay,{digest:digest([id,input]),result,createdAt:now});
      return result;
    });
    return c.json(response,200);
  });
}
