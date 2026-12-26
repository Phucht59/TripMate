import type {Firestore,Transaction,DocumentData} from 'firebase-admin/firestore';
import {createRoute,z} from '@hono/zod-openapi';
import {bearer} from '@tripmate/api-contract';
import {supportAction,supportDetail,supportSummary,supportInput,staffRegion,type SupportAction} from '@tripmate/api-contract/admin';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {digest} from '../digest.ts';
import {adminEnabled,staffOnly,staffRecord} from './access.ts';
import {eligible,type WorkItem} from './policy.ts';
const scope=(db:Firestore,uid:string)=>db.doc('adminSupportScopes/'+uid);
const posting=(db:Firestore,uid:string)=>db.doc('adminPosting/'+uid);
const subject=(db:Firestore,id:string)=>db.doc('adminSupportSubjects/'+id);
const unavailable=()=>new ApiError(404,'case-unavailable');
const conflict=()=>new ApiError(409,'posting-changed');
function describe(row?:DocumentData){
  const active=!!row && row.until>Date.now();
  return {active,...(active && {until:row!.until,category:row!.category}),notices:row?.notices??[]};
}
// A narrowly scoped overlay preserves the account's existing membership and roles.
// Once it expires no operator action or scheduled write is needed.
export async function checkPosting(db:Firestore,tx:Transaction,uid:string){
  if(!adminEnabled())return;
  const status=describe((await tx.get(posting(db,uid))).data());
  if(status.active)throw new ApiError(403,'new-posts-paused');
}
export async function supportSubject(db:Firestore,tx:Transaction,item:WorkItem){
  const uid=(await tx.get(subject(db,item.id))).get('uid');
  if(!uid)throw unavailable();
  const [region,member,restriction]=await tx.getAll(scope(db,uid),db.doc('members/'+uid),posting(db,uid));
  if((region.get('region')??'VN')!==item.region)throw unavailable();
  const row=restriction.data();
  const enabled=member.get('enabled')===true && member.get('status')!=='disabling';
  const data=supportDetail.parse({...describe(row),revision:row?.revision??0,enabled,proposal:item.support,
    memberCode:'TV-'+digest(['support',uid,item.region]).slice(0,10).toUpperCase()});
  return {data,uid};
}
export async function validateSupport(db:Firestore,tx:Transaction,item:WorkItem,decision:SupportAction,actor:string){
  const {data,uid}=await supportSubject(db,tx,item);
  if(uid===actor || uid===item.proposer || uid===item.decisionBy)throw new ApiError(403,'conflicting-subject');
  if(data.revision!==decision.revision || !data.enabled ||
     (decision.action==='restore' && !data.active) || (decision.action==='limit' && data.active))throw conflict();
  return {data,uid};
}
export async function applySupport(db:Firestore,tx:Transaction,item:WorkItem){
  if(!item.proposer || !item.decisionBy || !eligible(await staffRecord(db,tx,item.proposer),item))throw new ApiError(403,'proposer-inactive');
  const decision=supportAction.parse(item.support);
  const {data,uid}=await validateSupport(db,tx,item,decision,item.decisionBy);
  const at=Date.now(),revision=data.revision+1;
  const until=decision.action==='limit'?at+decision.hours*3600000:decision.action==='keep'?data.until??0:0;
  const category=decision.action==='limit'?decision.category:data.category;
  const notice={action:decision.action,at,id:item.id};
  const ref=posting(db,uid);
  tx.set(ref,{revision,until,...(category && until && {category}),notices:[notice,...data.notices].slice(0,10)});
  tx.create(ref.collection('history').doc(String(revision)),{...notice,revision,until});
}
export function registerSupport({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/account/support',middleware,security:bearer,
    responses:responses(supportSummary,'My current posting status and case updates')}),async c=>{
    const store=db(),uid=c.get('actor').uid;
    const result=await store.runTransaction(async tx=>{
      const [status,account]=await tx.getAll(posting(store,uid),scope(store,uid));
      const pending=account.get('activeCase');
      const active=pending && (await tx.get(store.doc('adminCases/'+pending))).get('closed')===false;
      return supportSummary.parse({...describe(status.data()),...(active && {pending})});
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/account/support',middleware,security:bearer,request:{body:jsonBody(supportInput)},
    responses:responses(z.object({id:z.string()}),'Request a review of my posting status')}),async c=>{
    const store=db(),uid=c.get('actor').uid,input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      const slot=scope(store,uid);
      const receipt=store.doc('adminReceipts/'+digest(['support-request',uid,input.operationId]));
      const [last,account]=await tx.getAll(receipt,slot);
      if(last.exists)return {id:String(last.get('id'))};
      const now=Date.now(),previous=account.get('activeCase');
      if(previous && (await tx.get(store.doc('adminCases/'+previous))).get('closed')===false){
        tx.create(receipt,{id:previous,at:now});
        return {id:String(previous)};
      }
      const id='HT-'+receipt.id.slice(0,16).toUpperCase();
      const region=staffRegion.safeParse(account.get('region')).data??'VN';
      const item:WorkItem={id,kind:'user',state:'received',priority:'P2',region,version:1,closed:false,
        assignee:null,title:'Kiểm tra quyền đăng bài',dueAt:now+86400000,updatedAt:now,evidence:[id]};
      const ref=store.doc('adminCases/'+id);
      tx.create(ref,item);
      tx.create(ref.collection('history').doc('1'),{at:now,action:'receive',version:1});
      tx.create(subject(store,id),{uid});
      tx.set(slot,{region,activeCase:id},{merge:true});
      tx.create(receipt,{id,at:now});
      tx.create(store.collection('adminAudit').doc(),{actor:'request-owner',roles:[],action:'support-request',
        reason:'posting-status',target:id,at:now,version:1,outcome:'allowed',correlationId:id});
      return {id};
    });
    return c.json(result,200);
  });
}
