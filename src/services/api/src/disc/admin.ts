import {delivery} from './delivery.ts';
import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,DocumentData,Transaction} from 'firebase-admin/firestore';
import {bearer,entityId} from '@tripmate/api-contract';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {acknowledgement,digest,discoveryState} from '../accounts.ts';
import {pageReader} from '../page-reader.ts';
import {control,baseline,current,active,type Control} from './limits.ts';
import {enabled,itemRef,subject} from './outbox.ts';
import {available,editorial,fromRow,invalidate,resolveSource,venue} from './feed.ts';
import {diversify,type Profile} from './rank.ts';
import {reportLimit,reportStatus} from './reports.ts';
import {burstFactor} from './signals.ts';
import {day} from './learning.ts';

const target=z.object({kind:z.enum(['post','guide']),id:entityId});
const version=z.number().int().nonnegative();
const reason=z.string().trim().min(6).max(180);
const category=z.enum(['quality','rights','misleading','promotion','timing','duplicate','recheck']);
const action=z.enum(['approve','feature','restrict','restore','verify','rollback']);
const decision=target.extend({generation:entityId,revision:version,action,category,reason,until:z.number().int().positive().optional()}).strict();
const configure=z.object({revision:version,reason,value:control.optional(),rollback:version.optional()}).strict()
  .refine(v=>!!v.value!==(v.rollback!==undefined));
const filters=z.object({kind:target.shape.kind.optional(),state:z.string().max(30).optional(),risk:z.enum(['high','low']).optional(),
  reason:z.string().max(60).optional(),expiry:z.enum(['active','expired']).optional(),cursor:entityId.optional()}).strict();
const neutral=()=>discoveryState();
const details=target.extend({generation:entityId,revision:version,state:z.string(),type:z.string(),score:z.number(),
  topics:z.array(z.string()),reasons:z.array(z.string()),risk:z.number(),expires:z.number().nullable(),
  title:z.string(),parts:z.record(z.string(),z.number()),model:z.string().nullable(),mode:z.string(),
  cover:entityId.nullable(),original:entityId.nullable(),featureUntil:z.number().nullable(),appeal:z.boolean(),
  decision:z.string(),category:z.string(),canFeature:z.boolean(),canVerify:z.boolean()});
const changeSummary=z.object({revision:version,at:z.number(),action:z.string(),category:z.string()});
const board=z.object({revision:version,config:control,history:z.array(changeSummary),items:z.array(details),
  nextCursor:entityId.nullable(),usage:z.object({images:version,jobs:version,bytes:version})});
const ownerState=z.object({state:z.string(),category:z.string(),appeal:z.boolean(),generation:entityId});
const scenarios=z.enum(['new','sea','mountain','cafe','indoor','off']);
const compare=z.object({scenario:scenarios,value:control}).strict();
const variant=z.object({cards:z.array(z.object({id:entityId,kind:z.string(),reason:z.string(),before:z.number(),after:z.number()})),
  excluded:z.array(z.object({id:entityId,why:z.string()})),candidates:version,modelCalls:z.literal(0),readLimit:version});
const comparison=z.object({actual:variant,proposed:variant});
const revisionOf=(r:DocumentData)=>r.reviewRevision??0;
function authorize(uid:string){
  if(!enabled())throw new ApiError(404,'unavailable');
  // The isolated harness must explicitly select its disposable operator.
  if(!/^beta2-demo-ux(?:[4-9]|10)$/.test(uid) || process.env.TRIPMATE_DISC_OPERATOR!==uid)
    throw new ApiError(403,'role-denied');
}
function canFeature(r:DocumentData,now:number){
  return r.rank>=85 && r.summary.confidence>=.65 && r.summary.type!=='notice' &&
    r.mode==='ready' && !!r.summary.cover && !r.summary.reasons.length && available(r,now);
}
function canVerify(r:DocumentData,now:number){
  return r.summary.type==='notice' && r.summary.q>=55 && r.expires>now && r.place &&
    r.summary.reasons.every((s:string)=>s==='notice') && r.review?.action!=='restrict';
}
async function reviewable(db:Firestore,tx:Transaction,uid:string,r:DocumentData,now:number){
  const reader=pageReader(tx);
  const state=discoveryState((await reader.get(db.doc('beta2Accounts/'+uid+'/settings/discovery'))).data());
  return resolveSource(db,reader,{id:r.id,kind:r.kind,generation:r.generation},uid,state,now,baseline.ranking,true);
}
function summary(r:DocumentData,now:number){
  return {state:r.review?.action==='restrict'?'restricted':r.review?.action==='verify' && r.review.until>now?'verified':r.summary.state,
    category:r.review?.category??r.summary.reasons[0]??'quality',appeal:!!r.appeal,generation:r.generation};
}
async function inspect(db:Firestore,uid:string,filter:z.infer<typeof filters>){
  authorize(uid);
  const now=Date.now();
  const {cursor,...criteria}=filter;
  const scope=digest([uid,criteria]);
  const after=cursor?await delivery.after('admin',scope,cursor):null;
  if(cursor && !after)throw new ApiError(409,'refresh-discovery');
  return db.runTransaction(async tx=>{
    const ref=db.collection('discItems');
    let query=ref.orderBy('__name__').limit(12);
    if(after)query=query.startAfter(after);
    const reader=pageReader(tx);
    const [batch,[settings,load,prefs],history]=await Promise.all([tx.get(query),
      reader.getAll(current(db),db.doc('discControl/load'),db.doc('beta2Accounts/'+uid+'/settings/discovery')),
      tx.get(current(db).collection('versions').orderBy('revision','desc').limit(8))]);
    const state=discoveryState(prefs.data());
    const rows=(await Promise.all(batch.docs.map(async doc=>{
      const r=doc.data();
      if(!r.summary)return; // Only validated photo features remain during a rebuild.
      const s=summary(r,now),risk=r.summary.labels.spamRisk.value??0;
      if(filter.kind && r.kind!==filter.kind || filter.state && s.state!==filter.state ||
        filter.reason && !r.summary.reasons.includes(filter.reason) && filter.reason!==s.category ||
        filter.risk && (risk>=.5)!==(filter.risk==='high') ||
        filter.expiry && (r.expires!=null && r.expires<=now)!==(filter.expiry==='expired'))return;
      const source=await resolveSource(db,reader,{kind:r.kind,id:r.id,generation:r.generation},uid,state,now,baseline.ranking,true);
      if(!source)return;
      const info=source.value;
      return {r,details:details.parse({...s,id:r.id,kind:r.kind,revision:revisionOf(r),type:r.summary.type,score:r.summary.q,
        topics:r.summary.topics,reasons:r.summary.reasons,risk,expires:r.expires??null,
        title:('body' in info?info.body:info.title).slice(0,100),parts:r.summary.quality,model:r.summary.model,mode:r.mode,
        original:'mediaIds' in info?info.mediaIds[0]??null:null,cover:r.summary.cover,decision:r.review?.action??'none',
        featureUntil:r.review?.until??null,canFeature:canFeature(r,now),canVerify:!!canVerify(r,now)})};
    }))).filter(v=>!!v);
    const used=load.data();
    return {state,rows,info:board.parse({config:active(settings.data()),revision:settings.data()?.revision??0,
      usage:{images:used?.day===Math.floor(now/day)?used?.images:0,bytes:used?.minute===Math.floor(now/60000)?used?.bytes:0,
        jobs:used?.minute===Math.floor(now/60000)?used?.jobs:0},
      items:rows.map(v=>v.details),history:history.docs.map(d=>changeSummary.parse(d.data())),
      nextCursor:batch.size===12?await delivery.boundary('admin',scope,batch.docs.at(-1)!.id):null})};
  },{readOnly:true});
}
async function editPolicy(db:Firestore,uid:string,input:z.infer<typeof configure>){
  authorize(uid);
  const ref=current(db),now=Date.now();
  if(process.env.TRIPMATE_DISC_POLICY==='off')throw new ApiError(409,'disabled');
  await db.runTransaction(async tx=>{
    const old=(await tx.get(ref)).data();
    if((old?.revision??0)!==input.revision)throw new ApiError(409,'conflict');
    const revision=input.revision+1;
    const prior=input.rollback===undefined?null:input.rollback===0?baseline:
      (await tx.get(ref.collection('versions').doc(String(input.rollback)))).data()?.value;
    const value=control.safeParse(input.value??prior);
    if(!value.success || (value.data.season && (value.data.season.until<=now || value.data.season.until>now+90*day)))
      throw new ApiError(422,'invalid-policy');
    const next={value:value.data,revision};
    tx.set(ref,next);
    tx.create(ref.collection('versions').doc(String(revision)),{...next,at:now,actor:digest(uid),reason:input.reason,
      category:'policy',action:input.value?'configure':'rollback',from:input.revision,rollback:input.rollback??null});
  });
  invalidate(db);
}
async function moderate(db:Firestore,uid:string,input:z.infer<typeof decision>){
  authorize(uid);
  const now=Date.now(),ref=itemRef(db,input.kind,input.id);
  await db.runTransaction(async tx=>{
    const r=(await tx.get(ref)).data();
    if(!r || r.owner===uid || !await reviewable(db,tx,uid,r,now))throw new ApiError(404,'unavailable');
    if(r.generation!==input.generation || revisionOf(r)!==input.revision)throw new ApiError(409,'conflict');
    const revision=input.revision+1;
    const audits=db.collection('discReviews');
    const auditKey=(v:number)=>digest([ref.id,r.generation,v]);
    const before=r.review??null;
    let next:DocumentData|null={action:input.action,category:input.category,until:input.until??null};
    if(input.action==='rollback'){
      const row=(await tx.get(audits.doc(auditKey(input.revision)))).data();
      if(!row)throw new ApiError(409,'conflict');
      next=row.before;
    }
    // Revalidate the restored decision against today's evidence and expiry.
    const candidate=input.action==='rollback'?{...r,review:next}:r;
    if(next?.action==='feature' && (!canFeature(candidate,now) || !next.until || next.until<=now || next.until>now+7*day))
      throw new ApiError(422,'not-eligible');
    if(next?.action==='verify' && (!canVerify(candidate,now) || !next.until || next.until<=now || next.until>Math.min(r.expires,now+30*day)))
      throw new ApiError(422,'not-eligible');
    if(next?.action==='approve' && !available(candidate,now))throw new ApiError(422,'not-eligible');
    const restriction=db.doc('discRestrictions/'+ref.id);
    if(next?.action==='restrict')tx.set(restriction,{active:true,category:next.category,revision,subject:subject(r.owner)});
    else tx.delete(restriction);
    const rank=next?.action==='verify'?r.summary.q:r.summary.type==='notice'?-1:r.rank;
    tx.update(ref,{review:next,reviewRevision:revision,appeal:false,rank});
    tx.create(audits.doc(auditKey(revision)),{actor:digest(uid),at:now,reason:input.reason,category:input.category,action:input.action,
      revision,before,after:next,source:digest([ref.id,r.generation]),algorithm:r.summary.version});
  });
  invalidate(db);
}

export function registerDiscoveryAdmin({app,db,member}:ApiScope){
  const auth={middleware:[member],security:bearer};
  app.openapi(createRoute({...auth,method:'get',path:'/v1/discovery/admin',request:{query:filters},
    responses:responses(board,'Local review queue after ordinary access checks')}),async c=>{
    const result=await inspect(db(),c.get('actor').uid,c.req.valid('query'));
    return c.json(result.info,200);
  });
  const evidence=target.extend({generation:entityId,revision:version}).strict();
  const signals=z.object({reports:z.enum(['none','pending','clustered','partial']),limitedLift:z.boolean()});
  app.openapi(createRoute({...auth,method:'post',path:'/v1/discovery/admin/evidence',request:{body:jsonBody(evidence)},
    responses:responses(signals,'On-demand activity summary for one currently reviewable source')}),async c=>{
    const uid=c.get('actor').uid;
    authorize(uid);
    const input=c.req.valid('json'),store=db(),now=Date.now();
    const result=await store.runTransaction(async tx=>{
      const r=(await tx.get(itemRef(store,input.kind,input.id))).data();
      if(!r?.summary || r.id!==input.id || r.kind!==input.kind || r.owner===uid || !await reviewable(store,tx,uid,r,now))
        throw new ApiError(404,'unavailable');
      if(r.generation!==input.generation || revisionOf(r)!==input.revision)throw new ApiError(409,'conflict');
      const page=await tx.get(store.collection('beta2Reports').where('targetId','==',input.id)
        .select('uid','type','status','createdAt').limit(reportLimit+1));
      return signals.parse({reports:reportStatus(page.docs.map(d=>d.data()),input.kind,r.owner,r.createdAt,now),
        limitedLift:burstFactor(r.buckets,now)<1});
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({...auth,method:'post',path:'/v1/discovery/admin/policy',request:{body:jsonBody(configure)},
    responses:responses(acknowledgement,'Activate a local version or restore a prior version')}),async c=>{
    await editPolicy(db(),c.get('actor').uid,c.req.valid('json'));
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({...auth,method:'post',path:'/v1/discovery/admin/review',request:{body:jsonBody(decision)},
    responses:responses(acknowledgement,'Time-limited local editorial action')}),async c=>{
    await moderate(db(),c.get('actor').uid,c.req.valid('json'));
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({...auth,method:'post',path:'/v1/discovery/admin/preview',request:{body:jsonBody(compare)},
    responses:responses(comparison,'Compare synthetic preferences using the same permitted sample')}),async c=>{
    const {scenario,value}=c.req.valid('json'),now=Date.now();
    const {rows,state,info}=await inspect(db(),c.get('actor').uid,{});
    const profile:Profile={...neutral(),personalized:scenario!=='off' && scenario!=='new',hidden:state.hidden,authors:state.authors,
      prefer:scenario==='mountain'?['Thiên nhiên','Đi bộ']:scenario==='sea'?['Biển đảo']:scenario==='cafe'?['Cà phê']:
        scenario==='indoor'?['Văn hóa','Cà phê']:[]};
    const catalog=[...editorial({session:'preview'}).values()].map(venue);
    const run=(config:Control)=>{
      const {ranking}=config;
      const sample=rows.slice(0,ranking.pool);
      const history=sample.map(({r})=>r).filter(r=>available(r,now,ranking));
      const candidates=[...catalog,...history.map(r=>fromRow(r,now,history))]
        .filter(item=>scenario!=='cafe' || item.area==='Đà Lạt');
      const result=diversify(candidates.map(item=>({...item,seasonal:!!config.season && config.season.until>now &&
        item.topics.includes(config.season.topic)})),profile,'preview',now,ranking).slice(0,ranking.pageSize);
      const excluded=sample.filter(({r})=>!result.some(x=>x.item.id===r.id)).map(({r})=>({id:r.id,
        why:!available(r,now,ranking)?'ineligible':scenario==='cafe' && r.summary.areas[0]!=='Đà Lạt'?'area':
          result.some(x=>r.image && x.item.image===r.image)?'duplicate':'rank-or-limit'}));
      return variant.parse({cards:result.map(x=>({kind:x.item.kind,id:x.item.id,reason:x.reason,before:x.score,after:x.adjusted})),
        excluded,candidates:candidates.length,modelCalls:0,readLimit:ranking.pool});
    };
    return c.json({actual:run(info.config),proposed:run(value)},200);
  });
  const appeal=target.extend({generation:entityId}).strict();
  app.openapi(createRoute({...auth,method:'get',path:'/v1/discovery/mine',request:{query:target.strict()},
    responses:responses(ownerState,'Distribution status for the author')}),async c=>{
    if(!enabled())throw new ApiError(404,'unavailable');
    const {kind,id}=c.req.valid('query'),uid=c.get('actor').uid,store=db();
    const result=await store.runTransaction(async tx=>{
      const r=(await tx.get(itemRef(store,kind,id))).data();
      if(!r || r.owner!==uid || !await reviewable(store,tx,uid,r,Date.now()))throw new ApiError(404,'unavailable');
      return ownerState.parse(summary(r,Date.now()));
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({...auth,method:'post',path:'/v1/discovery/appeal',request:{body:jsonBody(appeal)},
    responses:responses(acknowledgement,'Request review of the current edition')}),async c=>{
    if(!enabled())throw new ApiError(404,'unavailable');
    const {kind,id,generation}=c.req.valid('json'),uid=c.get('actor').uid,store=db();
    await store.runTransaction(async tx=>{
      const ref=itemRef(store,kind,id),r=(await tx.get(ref)).data();
      if(!r || r.owner!==uid || r.generation!==generation || !await reviewable(store,tx,uid,r,Date.now()))throw new ApiError(404,'unavailable');
      if(!r.appeal)tx.update(ref,{appeal:true});
    });
    return c.json({ok:true as const},200);
  });
}
