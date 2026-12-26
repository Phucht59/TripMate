import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction,DocumentData,DocumentReference} from 'firebase-admin/firestore';
import {bearer,entityId} from '@tripmate/api-contract';
import {assessGuide,publishedGuide} from '@tripmate/api-contract/social';
import {batchSummary,contentAssessment,contentCommand,contentDetail,contentPage,contentPreview,
  contentReply,editorialGuide,importCommand,qualitySnapshot,type StaffIdentity,type EditorialGuide} from '@tripmate/api-contract/admin';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {catalog} from '../catalog.ts';
import {digest} from '../digest.ts';
import {available} from '../disc/feed.ts';
import {active,current} from '../disc/limits.ts';
import {schedule} from '../disc/outbox.ts';
import {audit,requireStaff,staffOnly,staffRecord} from './access.ts';
import type {WorkItem} from './policy.ts';

const denied=()=>new ApiError(403,'content-denied');
const changed=()=>new ApiError(409,'content-changed');
const refOf=(db:Firestore,id:string)=>db.collection('adminContent').doc(id);
const permit=(staff:StaffIdentity,roles:string[])=>{
  if(!staff.regions.includes('VN') || !staff.roles.some(r=>roles.includes(r)))throw denied();
};
const editors=['places','moderation'];
const readers=[...editors,'review','operations'];
const expire=(date:string)=>Date.parse(date+'T00:00:00+07:00')+86400000;
const publisher='tm94-editorial';
export function assessContent(row:DocumentData,now=Date.now()){
  const guide=editorialGuide.parse(row.guide);
  const {criteria,distinct}=assessGuide(guide,catalog);
  const asset=catalog.get(guide.cover.placeId);
  const rights=guide.rights && !!asset && asset.photoCredit.license===guide.cover.license && !!guide.cover.alt &&
    expire(guide.cover.expiresAt)>now;
  return contentAssessment.parse({guide,criteria,distinct,rights,ready:rights && criteria.every(c=>c.met),
    state:row.state,linked:row.linked,version:row.version,guideId:'editorial-'+digest(guide.code).slice(0,22),
    photo:asset?.photo??'',license:asset?.photoCredit.license??'',attribution:asset?.photoCredit.author??''});
}
function validate(guide:EditorialGuide){
  if(!catalog.has(guide.cover.placeId) || guide.itinerary.some(day=>day.placeIds.some(id=>!catalog.has(id))))return 'unknown-place';
  if(!guide.cover.illustration && !guide.itinerary.some(day=>day.placeIds.includes(guide.cover.placeId)))return 'illustration-required';
}
async function inspect(store:Firestore,tx:Transaction,lines:string[]){
  const seen=new Set<string>();
  const originals:EditorialGuide[]=[];
  const rows=lines.map((line,i)=>{
    let obj:unknown;
    try{obj=JSON.parse(line)}catch{obj=null}
    const parsed=editorialGuide.safeParse(obj);
    if(!parsed.success)return {line:i+1,errors:[...new Set(parsed.error.issues.map(issue=>String(issue.path[0]??'format')))],ready:false};
    const guide=parsed.data,code=guide.code;
    const error=seen.has(code)?'duplicate':validate(guide);
    seen.add(code);
    if(error)return {line:i+1,code,errors:[error],ready:false};
    originals.push(guide);
    return {line:i+1,code,errors:[] as string[],ready:assessContent({guide,state:'draft',version:1}).ready};
  });
  const fingerprint=digest(lines.map(line=>line.trim()));
  const batch=store.doc('adminImports/'+fingerprint);
  const repeated=(await tx.get(batch)).exists;
  if(!repeated && originals.length){
    const docs=await tx.getAll(...originals.map(g=>refOf(store,g.code)));
    const collisions=new Set(docs.filter(doc=>doc.exists).map(doc=>doc.id));
    for(const row of rows)if(row.code && collisions.has(row.code))row.errors.push('exists');
  }
  return {batch,originals,summary:batchSummary.parse({rows,fingerprint,saved:repeated?originals.length:0,repeated})};
}
function write(tx:Transaction,ref:DocumentReference,fields:DocumentData,action:string,staff:string){
  const row={...fields,at:Date.now(),actor:staff,action};
  tx.set(ref,row);
  tx.create(ref.collection('versions').doc(String(fields.version)),row);
}

export async function applyContent(db:Firestore,tx:Transaction,item:WorkItem){
  if(!item.target || !item.proposer)throw changed();
  permit(await staffRecord(db,tx,item.proposer),editors);
  const ref=refOf(db,item.target);
  const row=(await tx.get(ref)).data();
  if(!row || row.state!=='pending' || row.linked!==item.id || row.actor!==item.proposer)throw changed();
  const {guide,guideId,criteria,ready,photo}=assessContent(row);
  const target=db.doc('beta2Guides/'+guideId);
  const [published,account]=await tx.getAll(target,db.doc('members/'+publisher));
  const current=published.data();
  if(!account.get('enabled') || (current && (current.ownerUid!==publisher || current.editorialCode!==guide.code)))throw changed();
  const version=(current?.version??0)+1;
  const remove=row.intent==='withdraw';
  if(remove){
    if(!current || current.withdrawn)throw changed();
    tx.update(target,{withdrawn:true,withdrawnThrough:current.version,withdrawnAt:Date.now()});
    schedule(db,tx,'guide',guideId);
  }else{
    if(!ready || current?.moderationUntil>Date.now() || validate(guide))throw changed();
    const value=publishedGuide.parse({...guide,visibility:'public',distribute:true});
    const cutoff=current?.withdrawn?current.version:current?.withdrawnThrough;
    const next={...value,version,ownerUid:publisher,criteria,tier:'explore',publishedAt:Date.now(),
      placeIds:[...new Set(guide.itinerary.flatMap(day=>day.placeIds))],cover:photo,coverAlt:guide.cover.alt,
      illustration:guide.cover.illustration,editorialCode:guide.code,coverExpires:expire(guide.cover.expiresAt),
      withdrawn:false,...(cutoff!==undefined && {withdrawnThrough:cutoff})};
    tx.set(target,next);
    tx.create(target.collection('versions').doc(String(version)),next);
    schedule(db,tx,'guide',guideId,next);
  }
  write(tx,ref,{guide,state:remove?'withdrawn':'published',version:row.version+1,live:!remove},remove?'withdraw':'publish',item.decisionBy!);
}
export async function returnContent(db:Firestore,tx:Transaction,item:WorkItem){
  if(!item.target)throw changed();
  const ref=refOf(db,item.target);
  const row=(await tx.get(ref)).data();
  if(!row || row.linked!==item.id || row.state!=='pending')throw changed();
  write(tx,ref,{guide:row.guide,state:'draft',live:!!row.live,version:row.version+1},'return',item.proposer!);
}
export function registerContent({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'post',path:'/v1/admin/content/preview',middleware,security:bearer,
    request:{body:jsonBody(contentPreview)},responses:responses(batchSummary,'Validate each line without importing')}),async c=>{
    const store=db(),input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      permit((await requireStaff(c,store,tx)).staff,editors);
      return (await inspect(store,tx,input.lines)).summary;
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/content/import',middleware,security:bearer,
    request:{body:jsonBody(importCommand)},responses:responses(batchSummary,'Atomic import of editorial drafts')}),async c=>{
    const store=db(),input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      permit(staff,editors);
      const ref=store.doc('adminReceipts/'+digest([staff.id,input.operationId]));
      const prior=(await tx.get(ref)).data();
      if(prior){
        if(prior.digest!==digest(input))throw new ApiError(409,'changed-intent');
        return batchSummary.parse(prior.result);
      }
      const {batch,originals,summary}=await inspect(store,tx,input.lines);
      if(summary.rows.some(r=>r.errors.length))throw new ApiError(422,'invalid-lines');
      if(!summary.repeated){
        for(const guide of originals)write(tx,refOf(store,guide.code),{guide,state:'draft',version:1,live:false},'import',staff.id);
        summary.saved=originals.length;
        tx.create(batch,{at:Date.now(),count:summary.saved});
      }
      tx.create(ref,{digest:digest(input),at:Date.now(),result:summary});
      audit(c,store,tx,staff,{action:'import-content',target:batch.id,reason:input.reason,outcome:'allowed'});
      return summary;
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'get',path:'/v1/admin/content',middleware,security:bearer,
    request:{query:z.object({after:entityId.optional(),code:entityId.optional()})},
    responses:responses(contentPage,'Editorial drafts, with the author checklist')}),async c=>{
    const store=db(),filter=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      permit((await requireStaff(c,store,tx)).staff,readers);
      let query=store.collection('adminContent').orderBy('guide.code');
      if(filter.code)query=query.where('guide.code','==',filter.code);
      if(filter.after)query=query.startAfter(filter.after);
      const docs=await tx.get(query.limit(16));
      return {items:docs.docs.slice(0,15).map(d=>assessContent(d.data())),next:docs.size>15?docs.docs[14].id:null};
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'get',path:'/v1/admin/content/{code}',middleware,security:bearer,
    request:{params:z.object({code:entityId})},responses:responses(contentDetail,'Review editorial facts and prior editions')}),async c=>{
    const store=db(),{code}=c.req.valid('param');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      permit(staff,readers);
      const ref=refOf(store,code),row=(await tx.get(ref)).data();
      if(!row)throw new ApiError(404,'content-unavailable');
      const versions=await tx.get(ref.collection('versions').orderBy('version','desc').limit(20));
      const history=versions.docs.map(d=>({at:d.get('at'),action:d.get('action'),version:d.get('version'),title:d.get('guide.title')}));
      audit(c,store,tx,staff,{action:'review-content',target:code,reason:'editorial-preview',outcome:'allowed'});
      return contentDetail.parse({...assessContent(row),history,live:!!row.live,intent:row.intent});
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/content/{code}/changes',middleware,security:bearer,
    request:{params:z.object({code:entityId}),body:jsonBody(contentCommand)},responses:responses(contentReply,'Save or submit an editorial version')}),async c=>{
    const store=db(),{code}=c.req.valid('param'),input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      permit(staff,editors);
      const receipt=store.doc('adminReceipts/'+digest([staff.id,input.operationId]));
      const ref=refOf(store,code);
      const [last,doc]=await tx.getAll(receipt,ref);
      const fingerprint=digest({code,input});
      if(last.exists){
        if(last.get('digest')!==fingerprint)throw new ApiError(409,'changed-intent');
        return contentReply.parse(last.get('result'));
      }
      const prior=doc.data();
      if(!prior || prior.version!==input.expectedVersion || prior.state==='pending')throw changed();
      const {action}=input;
      const guide=action==='save'?input.guide:editorialGuide.parse(prior.guide);
      if(!guide || guide.code!==code || validate(guide) || (action!=='save' && input.guide))throw new ApiError(422,'invalid-content');
      if(action==='review' && !assessContent(prior).ready)throw new ApiError(422,'content-incomplete');
      if(action==='withdraw' && !prior.live)throw changed();
      const now=Date.now(),version=prior.version+1;
      const linked=action==='save'?null:'ND-'+fingerprint.slice(0,16).toUpperCase();
      if(linked){
        const item:WorkItem={id:linked,target:code,kind:'content',priority:'P2',region:'VN',closed:false,
          title:(action==='withdraw'?'Thu hồi · ':'Xuất bản · ')+guide.title,state:'pending',assignee:staff.id,
          proposer:staff.id,updatedAt:now,dueAt:now+86400000,version:1,evidence:[guide.source]};
        const work=store.doc('adminCases/'+linked);
        tx.create(work,item);
        tx.create(work.collection('history').doc('1'),{action:'submit',at:now,version:1});
      }
      write(tx,ref,{guide,version,live:!!prior.live,state:linked?'pending':'draft',...(linked && {linked,intent:action})},action,staff.id);
      const response={version,...(linked && {linked})};
      tx.create(receipt,{digest:fingerprint,result:response,at:now});
      audit(c,store,tx,staff,{action:'content-'+action,target:linked??code,version,reason:input.reason,outcome:'allowed'});
      return response;
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'get',path:'/v1/admin/quality/sources',middleware,security:bearer,
    request:{query:z.object({prefix:entityId.optional()})},responses:responses(qualitySnapshot,'Eligibility funnel for editorial guides')}),async c=>{
    const store=db(),{prefix}=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      permit((await requireStaff(c,store,tx)).staff,['analysis','operations','review',...editors]);
      return sourceSnapshot(store,tx,prefix);
    },{readOnly:true});
    return c.json(result,200);
  });
}

export async function sourceSnapshot(store:Firestore,tx:Transaction,prefix?:string){
  let query=store.collection('adminContent').orderBy('guide.code');
  if(prefix)query=query.startAt(prefix).endAt(prefix+'\uf8ff');
  const page=await tx.get(query.limit(101));
  const now=Date.now();
  const rows=page.docs.slice(0,100).map(d=>assessContent(d.data(),now));
  const counts={total:rows.length,rights:0,summary:0,itinerary:0,distinct:0,tips:0,approved:0,indexed:0,illustrations:0,areas:0};
  const candidates=rows.filter(r=>r.ready && r.state==='published');
  const items=candidates.length?await tx.getAll(...candidates.map(r=>store.doc('discItems/guide_'+r.guideId))):[];
  const config=active((await tx.get(current(store))).data());
  const live=candidates.length?await tx.getAll(...candidates.map(r=>store.doc('beta2Guides/'+r.guideId))):[];
  const indexed=new Set(items.filter((d,i)=>{
    const row=live[i].data();
    return d.exists && row && row.editorialCode===candidates[i].guide.code && row.version===d.get('revision') &&
      row.coverExpires>now && !row.withdrawn && !(row.moderationUntil>now) && row.distribute && row.visibility==='public' &&
      available(d.data()!,now,config.ranking);
  }).map(d=>d.id));
  const areas=new Set<string>();
  const cases=rows.map(r=>{
    const {guide,criteria}=r;
    const reason=()=>{
      if(!r.rights || r.state==='withdrawn')return 'rights';
      counts.rights++;
      if(!criteria[0].met)return 'summary';
      counts.summary++;
      if(!criteria[1].met)return 'itinerary';
      counts.itinerary++;
      if(!criteria[2].met)return 'distinct';
      counts.distinct++;
      if(!criteria[3].met)return 'tips';
      counts.tips++;
      if(r.state!=='published')return 'approval';
      counts.approved++;
      if(!indexed.has('guide_'+r.guideId))return 'index';
      counts.indexed++;areas.add(guide.destination);
      if(guide.cover.illustration)counts.illustrations++;
      return 'indexed';
    };
    return {code:guide.code,title:guide.title,reason:reason(),state:r.state};
  });
  counts.areas=areas.size;
  return qualitySnapshot.parse({scope:prefix??'all',counts,asOf:now,sampled:page.size>100,batchSize:100,cases});
}
