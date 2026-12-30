import {createRoute} from '@hono/zod-openapi';
import {AggregateField,type Firestore,type Transaction} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {incidentProof,operationsView,type OpsSample} from '@tripmate/api-contract/admin';
import {ApiError,responses,type ApiScope} from '../http.ts';
import {adminEnabled,requireStaff,staffOnly} from './access.ts';
import {useListQueries} from '../list-reader.ts';

// One minute per bucket. No identifiers, URLs, payloads, viewer preferences or query strings.
const minute=60_000;
const windows=new WeakMap<Firestore,Map<number,Map<string,OpsSample>>>();
function classify(path:string):OpsSample['component']{
  if(path==='/v1/account/discovery')return 'preferences';
  if(path.includes('/today'))return 'today';
  const root=path.split('/')[2];
  switch(root){
    case 'discovery':case 'account':case 'guides':case 'inbox':case 'trips':case 'community':return root;
    default:return 'other';
  }
}
function add(map:Map<string,OpsSample>,next:OpsSample){
  const prior=map.get(next.component);
  if(!prior){map.set(next.component,{...next});return}
  prior.requests+=next.requests;prior.errors+=next.errors;prior.rejected+=next.rejected;
  prior.totalMs+=next.totalMs;prior.peakMs=Math.max(prior.peakMs,next.peakMs);
}
export function observeApi(store:Firestore,path:string,status:number,duration:number,now=Date.now()){
  if(!path.startsWith('/v1/') || path.startsWith('/v1/admin/') || !Number.isFinite(duration))return;
  const window=windows.get(store)??new Map<number,Map<string,OpsSample>>();
  const time=Math.floor(now/minute);
  for(const old of window.keys())if(old<=time-60)window.delete(old);
  const map=window.get(time)??new Map<string,OpsSample>();
  const ms=Math.max(0,Math.round(duration));
  add(map,{component:classify(path),requests:1,errors:Number(status>=500),rejected:Number(status>=400 && status<500),totalMs:ms,peakMs:ms});
  window.set(time,map);windows.set(store,window);
}
export function runtimeSamples(store:Firestore,now:number){
  const samples=new Map<string,OpsSample>();
  const time=Math.floor(now/minute);
  let first=time;
  for(const [key,group] of windows.get(store)??[])if(key>time-60 && key<=time){
    first=Math.min(first,key);
    for(const sample of group.values())add(samples,sample);
  }
  return {from:first*minute,samples:[...samples.values()].sort((a,b)=>b.errors-a.errors || b.requests-a.requests || a.component.localeCompare(b.component))};
}
export async function proofFor(db:Firestore,tx:Transaction,id:string){
  return incidentProof.safeParse((await tx.get(db.doc('adminIncidentEvidence/'+id))).data()).data;
}
// Only a numeric attempts value above one contributes a retry. Keep the
// original newest-200 sample when a larger queue actually contains retries.
export async function retrySample(db:Firestore,tx:Transaction){
  const backlog=db.collection('discJobs');
  const newest=backlog.orderBy('queuedAt','desc').limit(201);
  if(useListQueries(db)){
    const [length,total,retried]=await Promise.all([
      tx.get(newest.count()),
      tx.get(backlog.limit(201).count()),
      tx.get(backlog.where('attempts','>',1).limit(201).aggregate({
        attempts:AggregateField.sum('attempts'),jobs:AggregateField.count(),
      })),
    ]);
    const sampled=length.data().count>200;
    const {attempts,jobs}=retried.data();
    if(!jobs)return {retries:0,sampled};
    // A legacy job without queuedAt is outside the ordered sample.
    if(!sampled && length.data().count===total.data().count){
      return {retries:attempts-jobs,sampled};
    }
  }
  const recent=await tx.get(newest.select('attempts'));
  const retries=recent.docs.slice(0,200).reduce((sum,d)=>sum+Math.max(0,(d.get('attempts')??0)-1),0);
  return {retries,sampled:recent.size>200};
}
export function registerOperations({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/admin/operations',middleware,security:bearer,
    responses:responses(operationsView,'Hourly instance totals, recorded QA checks and discovery job backlog')}),async c=>{
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      if(!staff.roles.includes('operations') || !staff.regions.includes('VN') || !adminEnabled())throw new ApiError(403,'operations-required');
      const backlog=store.collection('discJobs');
      const count=async(status:string)=>(await tx.get(backlog.where('status','==',status).count())).data().count;
      const [pending,processing,failed,recent,cases]=await Promise.all([count('pending'),count('processing'),count('failed'),
        retrySample(store,tx),
        tx.get(store.collection('adminCases').where('kind','==','incident').orderBy('dueAt').orderBy('id').limit(21))]);
      const incidentRows=await Promise.all(cases.docs.slice(0,20).map(async doc=>{
        const proof=await proofFor(store,tx,doc.id);
        return proof?{...doc.data(),proof}:null;
      }));
      const now=Date.now();
      const build=process.env.TRIPMATE_RELEASE??'';
      const release=/^[a-zA-Z0-9._-]{1,40}$/.test(build)?build:'emulator';
      return operationsView.parse({...runtimeSamples(store,now),release,asOf:now,
        jobs:{pending,processing,failed,...recent},
        incidents:incidentRows.filter(Boolean),more:cases.size>20});
    },{readOnly:true});
    return c.json(result,200);
  });
}
