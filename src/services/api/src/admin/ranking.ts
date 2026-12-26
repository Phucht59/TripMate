import {createRoute,z} from '@hono/zod-openapi';
import type {DocumentData,Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {rankingIndex,rankingComparison,rankingRequest,rankingIntent,rankingReview,rankingReceipt,
  caseId,type RankingRequest,type RankingComparison,type StaffIdentity} from '@tripmate/api-contract/admin';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {digest} from '../digest.ts';
import {active,control,current,type Control} from '../disc/limits.ts';
import {comparePolicies} from '../disc/comparison.ts';
import {audit,requireStaff,staffOnly,staffRecord} from './access.ts';
import type {WorkItem} from './policy.ts';

const stale=()=>new ApiError(409,'ranking-changed');
function allow(staff:StaffIdentity,write=false){
  if(!staff.regions.includes('VN') || !(staff.roles.includes('analysis') ||
    (!write && staff.roles.some(role=>role==='review'||role==='operations'))))throw new ApiError(403,'analysis-required');
  if(process.env.TRIPMATE_DISC_POLICY==='off')throw new ApiError(409,'disabled');
}
function edition(value:Control,revision:number,percent=0){
  return {revision,percent,pageSize:value.ranking.pageSize,diversity:value.ranking.diversity};
}
function inspect(raw?:DocumentData){
  const config=active(raw);
  const previous=raw?.trial?control.safeParse(raw.trial.previous).data:undefined;
  if(raw && (!control.safeParse(raw.value).success || (raw.trial && !previous)))throw stale();
  const revision=raw?.revision??0;
  return {config,revision,previous,current:edition(config,revision,raw?.trial?.percent??0),
    prior:previous?edition(previous,raw!.trial.from):undefined};
}
function plan(raw:DocumentData|undefined,input:RankingRequest){
  const state=inspect(raw);
  if(state.revision!==input.revision)throw stale();
  const revision=state.revision+1;
  const {change}=input;
  if(change.action==='rollback'){
    if(!state.previous || !state.prior)throw stale();
    return {value:state.previous,before:state.current,after:edition(state.previous,revision),
      restoreRevision:state.prior.revision,trial:null};
  }
  if(state.previous)throw stale();
  const {pageSize,diversity,percent}=change;
  if(pageSize===state.current.pageSize && diversity===state.current.diversity)throw new ApiError(422,'unchanged-policy');
  const value=control.parse({...state.config,ranking:{...state.config.ranking,pageSize,diversity}});
  return {value,before:state.current,after:edition(value,revision,percent),restoreRevision:state.revision,
    trial:{previous:state.config,percent,from:state.revision}};
}
type Variant=Awaited<ReturnType<typeof comparePolicies>>['actual'];
function aggregate({cards,excluded,candidates,modelCalls,readLimit}:Variant){
  const count=(kind:string)=>cards.filter(card=>card.kind===kind).length;
  return {cards:cards.length,posts:count('post'),guides:count('guide'),places:count('place'),
    types:new Set(cards.map(c=>c.kind)).size,candidates,modelCalls,readLimit,
    duplicates:excluded.filter(c=>c.why==='duplicate').length,outsidePage:excluded.filter(c=>c.why==='page').length,
    other:excluded.filter(c=>c.why==='window'||c.why==='disabled').length};
}
async function simulate(db:Firestore,raw:DocumentData|undefined,input:RankingRequest):Promise<RankingComparison>{
  const {value,before,after,restoreRevision}=plan(raw,input);
  const {actual,proposed,revision}=await comparePolicies(db,undefined,{value,scenario:input.scenario});
  if(revision!==input.revision)throw stale();
  return rankingComparison.parse({actual:aggregate(actual),proposed:aggregate(proposed),before,after,
    action:input.change.action,scenario:input.scenario,restoreRevision});
}
const refFor=(db:Firestore,id:string)=>db.doc('adminRankings/'+id);
export async function applyRanking(db:Firestore,tx:Transaction,item:WorkItem){
  if(!item.proposer || item.sourceAudit || !item.decisionBy)throw stale();
  allow(await staffRecord(db,tx,item.proposer),true);
  const settings=current(db);
  const [source,request]=await tx.getAll(settings,refFor(db,item.id));
  if(request.get('actor')!==item.proposer)throw stale();
  const input=rankingRequest.parse(request.get('input'));
  const {value,after,trial,restoreRevision}=plan(source.data(),input);
  if(digest(value)!==request.get('fingerprint'))throw stale();
  const revision=after.revision;
  const next={revision,value,...(trial && {trial})};
  tx.set(settings,next);
  tx.create(settings.collection('versions').doc(String(revision)),{...next,at:Date.now(),actor:digest(item.decisionBy),
    caseId:item.id,category:'policy',action:input.change.action,reason:request.get('review.reason'),
    from:input.revision,rollback:trial?null:restoreRevision});
}

export function registerRanking({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/admin/quality/ranking',middleware,security:bearer,
    responses:responses(rankingIndex,'Current trial and prior revisions')}),async c=>{
    const store=db(),ref=current(store);
    const result=await store.runTransaction(async tx=>{
      allow((await requireStaff(c,store,tx)).staff);
      const source=inspect((await tx.get(ref)).data());
      const history=await tx.get(ref.collection('versions').orderBy('revision','desc').limit(12));
      return rankingIndex.parse({current:source.current,previous:source.prior,history:history.docs.map(d=>({
        ...inspect(d.data()).current,at:d.get('at'),caseId:d.get('caseId')??'legacy',
      }))});
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/quality/compare',middleware,security:bearer,
    request:{body:jsonBody(rankingRequest)},responses:responses(rankingComparison,'Read-only comparison for a synthetic profile')}),async c=>{
    const store=db(),input=c.req.valid('json');
    const check=()=>store.runTransaction(async tx=>{
      allow((await requireStaff(c,store,tx)).staff);
      const snapshot=(await tx.get(current(store))).data();
      if((snapshot?.revision??0)!==input.revision)throw stale();
      return snapshot;
    },{readOnly:true});
    const summary=await simulate(store,await check(),input);
    await check();
    return c.json(summary,200);
  });
  app.openapi(createRoute({method:'get',path:'/v1/admin/quality/proposals/{id}',middleware,security:bearer,
    request:{params:z.object({id:caseId})},responses:responses(rankingReview,'Review the approved scope and impact')}),async c=>{
    const store=db(),{id}=c.req.valid('param');
    const result=await store.runTransaction(async tx=>{
      allow((await requireStaff(c,store,tx)).staff);
      const proposal=await tx.get(refFor(store,id));
      if(!proposal.exists)throw new ApiError(404,'missing-ranking');
      return rankingReview.parse(proposal.get('review'));
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/quality/proposals',middleware,security:bearer,
    request:{body:jsonBody(rankingIntent)},responses:responses(rankingReceipt,'Submit a limited trial for separate approval')}),async c=>{
    const store=db(),{reason,operationId,...input}=c.req.valid('json');
    const fingerprint=digest({input,reason});
    const validate=async(tx:Transaction)=>{
      const {staff}=await requireStaff(c,store,tx);
      allow(staff,true);
      const receipt=store.doc('adminReceipts/'+digest([staff.id,operationId]));
      const [prior,snapshot]=await tx.getAll(receipt,current(store));
      if(prior.exists && prior.get('digest')!==fingerprint)throw stale();
      return {staff,receipt,last:prior.exists?rankingReceipt.parse(prior.get('result')):null,raw:snapshot.data()};
    };
    const {raw,last}=await store.runTransaction(validate,{readOnly:true});
    if(last)return c.json(last,200);
    const summary=await simulate(store,raw,input);
    const result=await store.runTransaction(async tx=>{
      const {raw,staff,receipt,last}=await validate(tx);
      if(last)return last;
      const {value,after}=plan(raw,input);
      const id='AB-'+receipt.id.slice(0,16).toUpperCase();
      const now=Date.now();
      const title=after.percent?'Thử nghiệm Khám phá · '+after.percent+'%':'Khôi phục Khám phá · v'+summary.restoreRevision;
      const work:WorkItem={id,kind:'ranking',title,priority:'P1',region:'VN',closed:false,assignee:staff.id,proposer:staff.id,
        updatedAt:now,dueAt:now+86400000,state:'pending',version:1,evidence:[id]};
      const ref=store.doc('adminCases/'+id);
      tx.create(ref,work);
      tx.create(ref.collection('history').doc('1'),{version:1,at:now,action:'submit'});
      tx.create(refFor(store,id),{input,actor:staff.id,review:{...summary,reason},fingerprint:digest(value)});
      tx.create(receipt,{digest:fingerprint,result:{id},at:now});
      audit(c,store,tx,staff,{target:id,action:'submit-ranking',reason,version:1,outcome:'allowed'});
      return {id};
    });
    return c.json(result,200);
  });
}
