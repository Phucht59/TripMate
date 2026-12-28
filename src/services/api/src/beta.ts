import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {createRoute,type z} from '@hono/zod-openapi';
import type {Firestore,DocumentData} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {betaModules,betaAction,betaReport,betaState,type BetaState} from '@tripmate/api-contract/social';
import {reviewer} from './disc/admin.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';

const day=86_400_000, cohort='beta2Volunteers';
const initial=(version='initial'):BetaState=>({version,days:[],steps:[],used:[],ratings:[]});
export function currentBeta(row:DocumentData|undefined,now:number){
  if(!row)return initial();
  if(!row.expires || row.expires<=now)return initial(row.version);
  return betaState.parse(row);
}

// Only server time determines day membership. A partial 8th day cannot
// lower the denominator. Count each participant once, even across devices.
export function summarizeBeta(entries:BetaState[],now:number,partial=false){
  const active=entries.filter(r=>r.joined!==undefined && r.expires!>now);
  const mature=active.filter(r=>now>=r.joined!+8*day);
  const views=active.filter(r=>r.steps.includes('view'));
  const size=(step:'save'|'plan'|'savePlan')=>views.length<5?null:views.filter(r=>r.steps.includes(step)).length;
  return {
    participants:active.length,partial,mature:mature.length,d7:mature.length<5?null:mature.filter(r=>r.days.includes(7)).length,
    viewed:views.length,saved:size('save'),planned:size('plan'),savedThenPlanned:size('savePlan'),
    ratings:betaModules.map(module=>{
      const scores=active.flatMap(r=>r.ratings.filter(v=>v.module===module).map(v=>v.score));
      return {module,count:scores.length,average:scores.length<5?null:scores.reduce((n,s)=>n+s,0)/scores.length};
    }),
  };
}

export function applyBeta(before:BetaState,action:z.infer<typeof betaAction>,now:number):BetaState{
  if(before.version!==action.version)throw new ApiError(409,'conflict');
  if(action.action==='join' && !before.joined)
    return {...initial(randomUUID().replaceAll('-','')),joined:now,expires:now+30*day,days:[0]};
  if(!before.joined || before.joined>now || !before.expires || before.expires<=now)throw new ApiError(409,'conflict');
  if(action.action==='leave')return initial(randomUUID().replaceAll('-',''));
  if(action.action==='rate'){
    if(!before.used.includes(action.module))throw new ApiError(409,'conflict');
    return {...before,ratings:[...before.ratings.filter(v=>v.module!==action.module),{module:action.module,score:action.score}]};
  }
  if(action.action!=='visit')throw new ApiError(409,'conflict');
  const next:BetaState={...before,days:[...new Set([...before.days,Math.floor((now-before.joined)/day)])],
    used:[...new Set([...before.used,action.module])],steps:[...before.steps]};
  if(action.step){
    if(action.module!=='community')throw new ApiError(422,'invalid-input');
    const steps=new Set(next.steps);
    // A stronger signal from the same page can arrive before its view.
    steps.add('view');
    if(action.step==='savePlan'){steps.add('save');steps.add('plan')}
    steps.add(action.step);
    next.steps=[...steps];
  }
  return next;
}

// Keep only a random concurrency version after removal. It prevents a
// delayed consent request from re-enrolling a withdrawn participant.
export async function sweepBeta(db:Firestore,now:number){
  for(let i=0;i<4;i++){
    const count=await db.runTransaction(async tx=>{
      const rows=await tx.get(db.collection(cohort).where('expires','<=',now).limit(64));
      for(const row of rows.docs)tx.set(row.ref,{version:row.get('version')});
      return rows.size;
    });
    if(count<64)break;
  }
}
const excluded=(uid:string)=>reviewer(uid) || /^tm-ed-v1-/.test(uid);
export async function readBeta(db:Firestore,uid:string):Promise<BetaState>{
  if(excluded(uid))return {...initial(),ineligible:true};
  return currentBeta((await db.collection(cohort).doc(uid).get()).data(),Date.now());
}
export function registerBeta({app,member,db}:ApiScope){
  const route={path:'/v1/account/beta',security:bearer};
  app.openapi(createRoute({...route,middleware:[member] as const,method:'get',responses:responses(betaState,'My voluntary beta participation')}),
    async c=>{
      c.header('Cache-Control','private, no-store');
      return c.json(await readBeta(db(),c.get('actor').uid),200);
    });
  app.openapi(createRoute({...route,middleware:[member] as const,method:'post',request:{body:jsonBody(betaAction)},
    responses:responses(betaState,'Manage participation or update one coarse milestone')}),async c=>{
    const store=db(),uid=c.get('actor').uid,action=c.req.valid('json');
    if(excluded(uid))throw new ApiError(403,'role-denied');
    const result=await store.runTransaction(async tx=>{
      const ref=store.collection(cohort).doc(uid);
      const [member,record]=await tx.getAll(store.doc('members/'+uid),ref);
      if(!member.get('enabled') || member.get('status')==='disabling')throw new ApiError(403,'role-denied');
      const now=Date.now(),before=currentBeta(record.data(),now);
      const next=applyBeta(before,action,now);
      if(!isDeepStrictEqual(before,next))tx.set(ref,next.joined?next:{version:next.version});
      return next;
    });
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });
  app.openapi(createRoute({...route,middleware:[member] as const,method:'get',path:'/v1/beta/summary',responses:responses(betaReport,'Aggregated voluntary beta results')}),async c=>{
    if(!reviewer(c.get('actor').uid))throw new ApiError(403,'role-denied');
    c.header('Cache-Control','private, no-store');
    const now=Date.now();
    const rows=await db().collection(cohort).where('expires','>',now).orderBy('expires','desc').limit(501).get();
    return c.json(summarizeBeta(rows.docs.slice(0,500).map(doc=>currentBeta(doc.data(),now)),now,rows.size>500),200);
  });
}
