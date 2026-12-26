import {proofFor} from './operations.ts';
import {applySupport,supportSubject,validateSupport} from './support.ts';
import {readPrivacy} from './privacy.ts';
import {applyRanking} from './ranking.ts';
import {applyContent,returnContent,sourceSnapshot} from './content.ts';
import {applyPlace,proposePlace} from './places.ts';
import {readAttachedMedia, matchesAsset} from '../media.ts';
import {applyModeration,readEvidence} from './moderation.ts';
import {applyAccess} from './permissions.ts';
import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction,Query} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {caseId,caseFilters,caseRow,casePage,caseDetail,caseCommand,caseKind,type StaffIdentity} from '@tripmate/api-contract/admin';
import {digest} from '../digest.ts';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {audit,modules,requireStaff,staffOnly,staffRecord} from './access.ts';
import {areas,eligible,inScope,transitions,type WorkItem} from './policy.ts';

const params=z.object({id:caseId});
const unavailable=()=>new ApiError(404,'case-unavailable');
function baseQuery(db:Firestore,staff:StaffIdentity,filter:z.infer<typeof caseFilters>){
  const visible=modules(staff);
  const kinds=caseKind.options.filter(k=>visible.includes(areas[k]));
  if(filter.kind && !kinds.includes(filter.kind))throw unavailable();
  let query:Query=db.collection('adminCases');
  query=filter.kind?query.where('kind','==',filter.kind):query.where('kind','in',kinds);
  if(filter.region){
    if(!staff.regions.includes('VN') && !staff.regions.includes(filter.region))throw unavailable();
    query=query.where('region','==',filter.region);
  }else if(!staff.regions.includes('VN'))query=query.where('region','in',staff.regions);
  if(filter.state)query=query.where('state','==',filter.state);
  if(filter.priority)query=query.where('priority','==',filter.priority);
  if(filter.search)query=query.where('id','==',filter.search);
  if(filter.from && filter.to && filter.from>filter.to)throw new ApiError(422,'invalid-dates');
  if(filter.from)query=query.where('dueAt','>=',Date.parse(filter.from+'T00:00:00+07:00'));
  if(filter.to)query=query.where('dueAt','<',Date.parse(filter.to+'T00:00:00+07:00')+86400000);
  if(filter.mine)query=query.where('assignee','==',staff.id);
  return query;
}

function periodQuery(query:Query,period:z.infer<typeof caseFilters>['period'],now:number){
  const todayEnd=(Math.floor((now+7*3600000)/86400000)+1)*86400000-7*3600000;
  switch(period){
    case 'open':return query.where('closed','==',false);
    case 'closed':return query.where('closed','==',true);
    case 'unassigned':return query.where('closed','==',false).where('assignee','==',null);
    case 'today':return query.where('closed','==',false).where('dueAt','>=',now).where('dueAt','<',todayEnd);
    case 'overdue':return query.where('closed','==',false).where('dueAt','<',now);
    default:return query;
  }
}

// A staff member can see a queue summary even when a conflict bars access
// to the case itself. Only the two public sort keys are needed to continue.
export function queueCursor(staff:StaffIdentity,id:string,value:unknown){
  const row=caseRow.safeParse(value);
  if(!row.success || row.data.id!==id || !inScope(staff,row.data))throw unavailable();
  return [row.data.dueAt,row.data.id] as const;
}

async function loadCase(db:Firestore,tx:Transaction,staff:StaffIdentity,id:string){
  const ref=db.collection('adminCases').doc(id);
  const item=(await tx.get(ref)).data() as WorkItem | undefined;
  if(!item || item.id!==id || !inScope(staff,item))throw unavailable();
  if(item.kind==='user' && (await tx.get(db.doc('adminSupportSubjects/'+id))).get('uid')===staff.id)throw unavailable();
  if(['report','appeal'].includes(item.kind)){
    if(item.target===staff.id || (await tx.get(ref.collection('conflicts').doc(staff.id))).exists ||
      (item.priorCase && (await tx.get(db.doc('adminCases/'+item.priorCase+'/conflicts/'+staff.id))).exists))throw unavailable();
  }
  return {item,ref};
}

export function registerCases({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/admin/cases',security:bearer,middleware,
    request:{query:caseFilters},responses:responses(casePage,'Cases and queue counts for the current scope')}),async c=>{
    const store=db(),filter=c.req.valid('query');
    const page=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      const now=Date.now();
      let base=baseQuery(store,staff,filter);
      if(filter.sameOwner){
        const {item}=await loadCase(store,tx,staff,filter.sameOwner);
        if(!item.assignee || filter.mine)throw new ApiError(422,'invalid-owner');
        base=base.where('assignee','==',item.assignee);
      }
      const filterKeys=['all','open','overdue','today','unassigned','closed'] as const;
      const selected=periodQuery(base,filter.period,now);
      let rows=selected.orderBy('dueAt').orderBy('id');
      if(filter.after){
        const cursor=await tx.get(store.collection('adminCases').doc(filter.after));
        rows=rows.startAfter(...queueCursor(staff,filter.after,cursor.data()));
      }
      const [snapshot,totals]=await Promise.all([
        tx.get(rows.limit(filter.limit+1)),
        Promise.all(filterKeys.map(async key=>(await tx.get(periodQuery(base,key,now).count())).data().count)),
      ]);
      const items=snapshot.docs.slice(0,filter.limit).map(d=>caseRow.parse(d.data()));
      const [all,open,overdue,today,unassigned,closed]=totals;
      return {items,next:snapshot.size>filter.limit?items.at(-1)!.id:null,asOf:now,timezone:'Asia/Ho_Chi_Minh',
        counts:{all,open,overdue,today,unassigned,closed}};
    },{readOnly:true});
    return c.json(page,200);
  });

  app.openapi(createRoute({method:'get',path:'/v1/admin/cases/{id}',security:bearer,middleware,
    request:{params},responses:responses(caseDetail,'Scoped detail and allowed actions')}),async c=>{
    const store=db(),{id}=c.req.valid('param');
    const detail=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      const {item,ref}=await loadCase(store,tx,staff,id);
      const actions=transitions(staff,item);
      const authorized=!item.closed && ((item.assignee===staff.id && eligible(staff,item)) || !!actions.approve || !!actions.apply);
      const proof=authorized && ['report','appeal'].includes(item.kind)?await readEvidence(store,tx,item):undefined;
      const history=(await tx.get(ref.collection('history').orderBy('version','desc').limit(25))).docs.map(d=>d.data());
      const incident=item.kind==='incident'?await proofFor(store,tx,id):undefined;
      const support=item.kind==='user'?(await supportSubject(store,tx,item)).data:undefined;
      const privacy=item.kind==='privacy'?await readPrivacy(store,tx,id):undefined;
      if(support)audit(c,store,tx,staff,{action:'support-status',target:id,version:item.version,outcome:'allowed',reason:'scoped-request'});
      if(privacy){
        if(!['cancelled','expired','completed'].includes(privacy.state))delete actions.verify;
        audit(c,store,tx,staff,{action:'privacy-status',target:id,version:item.version,outcome:'allowed',reason:'scoped-request'});
      }
      if(authorized && item.evidence.length)audit(c,store,tx,staff,{action:'view-evidence',target:id,
        version:item.version,outcome:'allowed',reason:'assigned-case'});
      return caseDetail.parse({...caseRow.parse(item),proof,privacy,support,incident,...((item.kind==='content'||item.sourceAudit) && {sourceCode:item.target}),decision:authorized?item.decision:undefined,evidence:authorized?item.evidence:[],actions:Object.keys(actions),history});
    });
    return c.json(detail,200);
  });

  app.openapi(createRoute({method:'get',path:'/v1/admin/cases/{id}/photos/{index}',security:bearer,middleware,
    request:{params:params.extend({index:z.string().regex(/^[0-4]$/)})},
    responses:{200:{description:'Scoped case evidence',content:{'image/webp':{schema:z.string().openapi({format:'binary'})}}}}}),async c=>{
    const store=db(),{id,index}=c.req.valid('param');
    const check=(bytes?:Buffer)=>store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      const {item}=await loadCase(store,tx,staff,id);
      const allowed=transitions(staff,item);
      if(item.closed || !['report','appeal'].includes(item.kind) ||
        !((item.assignee===staff.id && eligible(staff,item)) || allowed.approve || allowed.apply))throw unavailable();
      const proof=await readEvidence(store,tx,item);
      const mediaId=proof?.media?.[Number(index)];
      if(!mediaId || !proof?.postId || !proof.current)throw unavailable();
      const image=(await tx.get(store.doc('beta2Media/'+mediaId))).data();
      if(!image || image.retiring || image.removedAt || image.postId!==proof.postId ||
        (bytes && !matchesAsset(bytes,{bytes:image.bytes,sha256:image.sha256})))throw unavailable();
      if(bytes)audit(c,store,tx,staff,{action:'view-photo',target:id,version:item.version,outcome:'allowed',reason:'assigned-case'});
      return {mediaId,postId:proof.postId};
    });
    const {mediaId,postId}=await check();
    const {bytes}=await readAttachedMedia(store,mediaId,postId);
    await check(bytes);
    return c.body(bytes,200,{'content-type':'image/webp','cache-control':'private, no-store'});
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/cases/{id}/actions',security:bearer,middleware,
    request:{params,body:jsonBody(caseCommand)},responses:responses(caseRow,'Versioned case command')}),async c=>{
    const store=db(),{id}=c.req.valid('param'),input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx,['approve','apply','restore','return'].includes(input.action));
      const {item,ref}=await loadCase(store,tx,staff,id);
      const receipt=store.collection('adminReceipts').doc(digest([staff.id,input.operationId]));
      const previous=(await tx.get(receipt)).data();
      const fingerprint=digest({id,input});
      if(previous){
        if(previous.digest!==fingerprint)throw new ApiError(409,'changed-intent');
        return {row:caseRow.parse(previous.result)};
      }
      const deny=(error:ApiError)=>{
        audit(c,store,tx,staff,{target:id,action:input.action,reason:error.code,version:item.version,
          outcome:error.status===409?'conflict':'denied'});
        return {error};
      };
      if(input.expectedVersion!==item.version)return deny(new ApiError(409,'conflict',{currentRevision:item.version}));
      const nextState=transitions(staff,item)[input.action];
      if(!nextState)return deny(new ApiError(403,'case-action-denied'));
      const now=Date.now(),version=item.version+1;
      const next:WorkItem={...item,state:nextState,closed:nextState==='closed',version,updatedAt:now};
      const moderation=item.kind==='report' || item.kind==='appeal';
      if(input.support && (item.kind!=='user'||input.action!=='propose'))return deny(new ApiError(422,'invalid-decision'));
      if(item.kind==='user' && input.action==='propose'){
        if(!input.support || !input.evidence?.length)return deny(new ApiError(422,'evidence-required'));
        try{await validateSupport(store,tx,item,input.support,staff.id)}
        catch(error){if(error instanceof ApiError)return deny(error);throw error}
        next.support=input.support;
      }
      if(input.place && (item.kind!=='pin' || input.action!=='propose'))return deny(new ApiError(422,'invalid-decision'));
      if(item.kind==='pin' && input.action==='propose'){
        if(!input.place || !input.evidence?.includes(input.place.source.reference))return deny(new ApiError(422,'source-required'));
        try{await proposePlace(store,tx,item,input.place)}
        catch(error){
          if(error instanceof ApiError)return deny(error);
          throw error;
        }
      }
      if(input.decision && (!moderation || input.action!=='propose'))return deny(new ApiError(422,'invalid-decision'));
      if(moderation && input.action==='propose'){
        const outcomes=item.kind==='report'?['hold','dismiss']:['restore','uphold'];
        if(!input.decision || !outcomes.includes(input.decision.outcome))return deny(new ApiError(422,'invalid-decision'));
        if(!input.evidence?.includes('EV-'+id))return deny(new ApiError(422,'evidence-required'));
        const proof=await readEvidence(store,tx,item);
        if(!proof?.current && input.decision.outcome!=='dismiss')return deny(new ApiError(409,'source-changed'));
        next.decision=input.decision;
      }
      if(input.action==='assign'){
        const assignee=input.assignee??staff.id;
        if(assignee!==staff.id && !staff.roles.includes('operations') && !staff.roles.includes('access'))
          return deny(new ApiError(403,'assignment-denied'));
        const recipient=await staffRecord(store,tx,assignee);
        if(!eligible(recipient,item))return deny(new ApiError(403,'assignment-denied'));
        if(moderation && (item.target===assignee || (await tx.get(ref.collection('conflicts').doc(assignee))).exists ||
          (item.priorCase && (await tx.get(store.doc('adminCases/'+item.priorCase+'/conflicts/'+assignee))).exists)))
          return deny(new ApiError(403,'assignment-denied'));
        next.assignee=assignee;
      }
      if(input.action==='propose' || input.action==='verify'){
        if(!input.evidence?.length)return deny(new ApiError(422,'evidence-required'));
        next.evidence=[...new Set([...item.evidence,...input.evidence])].slice(-30);
        if(input.action==='propose')next.proposer=staff.id;
      }
      if(item.kind==='incident' && input.action==='verify'){
        const proof=await proofFor(store,tx,item.id);
        if(!proof?.passed || proof.checks<1 || proof.code!==item.target || !input.evidence?.includes(proof.code))
          return deny(new ApiError(422,'retest-required'));
        tx.create(ref.collection('checks').doc(String(version)),{...proof,at:now});
      }
      if(item.kind==='privacy' && input.action==='verify'){
        const privacy=await readPrivacy(store,tx,id);
        if(!privacy || !['cancelled','expired','completed'].includes(privacy.state) || !input.evidence?.includes(id))
          return deny(new ApiError(409,'request-active'));
      }
      if(item.sourceAudit && (input.action==='verify'||input.action==='close')){
        if(!item.target || !staff.regions.includes('VN'))return deny(new ApiError(403,'source-access'));
        const snapshot=await sourceSnapshot(store,tx,item.target);
        const proof=snapshot.cases.find(row=>row.reason==='indexed' && next.evidence.includes(row.code));
        if(!proof)return deny(new ApiError(422,'source-not-indexed'));
        const source=await tx.get(store.doc('adminContent/'+proof.code));
        tx.create(ref.collection('checks').doc(String(version)),{code:proof.code,sourceVersion:source.get('version'),counts:snapshot.counts,at:now});
      }
      if(input.action==='approve')next.decisionBy=staff.id;
      if(input.action==='return' && item.kind==='content')await returnContent(store,tx,item);
      if(input.action==='apply'){
        try{
          if(moderation)await applyModeration(store,tx,item);
          else if(item.kind==='user')await applySupport(store,tx,item);
          else if(item.kind==='ranking')await applyRanking(store,tx,item);
          else if(item.kind==='content')await applyContent(store,tx,item);
          else if(item.kind==='pin')await applyPlace(store,tx,item);
          else if(item.kind==='access')await applyAccess(store,tx,staff,item);
          else return deny(new ApiError(422,'case-effect-unavailable'));
        }
        catch(error){
          if(error instanceof ApiError){
            if((moderation || item.kind==='pin' || item.kind==='content' || item.kind==='ranking' || item.kind==='user' || item.kind==='access') && item.state==='approved' && error.status===409){
              tx.update(ref,{state:'remediation',version,updatedAt:now});
              tx.create(ref.collection('history').doc(String(version)),{version,at:now,action:'remediation'});
            }
            return deny(error);
          }
          throw error;
        }
      }
      if(item.kind==='report' && input.action==='triage')tx.update(store.doc('adminResolutions/'+id),{status:'reviewing',updatedAt:now});
      tx.set(ref,next);
      tx.create(ref.collection('history').doc(String(version)),{version,at:now,action:input.action});
      const row=caseRow.parse(next);
      tx.create(receipt,{digest:fingerprint,result:row,at:now});
      audit(c,store,tx,staff,{target:id,action:input.action,reason:input.reason,version,before:item.state,after:nextState,outcome:'allowed'});
      return {row};
    });
    if('error' in result)throw result.error;
    return c.json(result.row,200);
  });
}
