import {statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {timingSafeEqual} from 'node:crypto';
import type {Firestore} from 'firebase-admin/firestore';
import type {ApiScope} from '../http.ts';
import {createRoute,z} from '@hono/zod-openapi';
import {bearer} from '@tripmate/api-contract';
import {ApiError,responses} from '../http.ts';
import {live} from './outbox.ts';
import {edition} from './edition.ts';
import {hostedPlanning,preparationEnabled} from '../trip-access.ts';
import {reviewer} from './admin.ts';
import {compact,sweep} from './feedback.ts';
import {backfill,drain} from './worker.ts';
import {retire} from './reconcile.ts';
import {cpu} from './native.ts';

export function runtimeChecks(){
  if(process.env.TRIPMATE_DISC!=='on' || process.env.VERCEL_ENV!=='production')return {};
  const root=process.cwd(),load=createRequire(join(root,'package.json'));
  let weights=false,centers=false,native=false,background=false;
  try{weights=statSync(join(root,'vision/model.onnx')).size===94553333}catch{weights=false}
  try{centers=statSync(join(root,'vision/centers.npy')).size===61568}catch{centers=false}
  try{native=typeof load('onnxruntime-node').InferenceSession.create==='function'}catch{native=false}
  try{background=typeof load('@vercel/functions').waitUntil==='function'}catch{background=false}
  let catalog=false;
  try{catalog=!!edition()?.notes.some(note=>note.status==='approved')}catch{catalog=false}
  const engine=weights && centers && native && background;
  return {discovery:live(),discoveryEdition:catalog,discoveryRanking:process.env.TRIPMATE_DISC_RERANK==='on',
    planning:hostedPlanning() && preparationEnabled(),sampleAgenda:process.env.TRIPMATE_MANUAL_AGENDA==='on',discoveryEngine:engine,weights,centers,native,background,discoveryReviewer:/^[a-f0-9]{64}$/.test(process.env.TRIPMATE_DISC_REVIEWER??''),
    discoveryMaintenance:(process.env.CRON_SECRET??'').length>=32};
}
let nextCheck=0;
let pending:Promise<void>|undefined;
const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const options=()=>({batch:2,model:process.env.TRIPMATE_DISC_VISION==='off'?undefined:cpu});
// Only emit batch totals. No content, principal, trip or image identifiers.
async function runBatch(db:Firestore){
  const start=Date.now();
  const rows=await drain(db,options());
  if(rows.length)console.info(JSON.stringify({event:'discovery.batch',jobs:rows.length,
    failed:rows.filter(r=>r.result==='failed').length,elapsedMs:Date.now()-start,
    maxQueueMs:Math.max(0,...rows.map(r=>r.queueMs??0)),bytes:rows.reduce((n,r)=>n+(r.bytes??0),0),
    attempted:rows.reduce((n,r)=>n+(r.attempted??0),0),reused:rows.reduce((n,r)=>n+(r.reused??0),0)}));
  return rows;
}
async function maintenance(db:Firestore,daily=false){
  const now=Date.now();
  if(daily){
    await sweep(db,now,4);
    for(const pool of ['items','jobs'] as const){
      const prior=await db.doc('discCheckpoints/retire-'+pool).get();
      const epoch=(prior.get('epoch')??0)+(prior.get('done')?1:0);
      await retire(db,pool,epoch,20);
    }
  }
  for(const kind of ['post','guide'] as const)await backfill(db,kind,8);
  await delay(600);
  const jobs=await runBatch(db);
  const signals=await compact(db);
  return {processed:jobs.filter(r=>r.result==='ready').length,failed:jobs.filter(r=>r.result==='failed').length,
    attempted:jobs.reduce((n,r)=>n+(r.attempted??0),0),signals:signals.flushed};
}
// Only a successful write or a throttled wake-up can run the worker.
// Firestore leases, immutable generations and the shared budget span instances.
async function wake(db:Firestore,write:boolean){
  if(write){
    await delay(750);
    await runBatch(db);
    return;
  }
  const claim=await db.runTransaction(async tx=>{
    const ref=db.doc('discCheckpoints/wake');
    const now=Date.now();
    if(((await tx.get(ref)).get('next')??0)>now)return false;
    tx.set(ref,{next:now+300000});
    return true;
  });
  if(claim)await maintenance(db);
}
function defer(task:Promise<unknown>){
  const safe=task.catch(()=>console.warn('Discovery maintenance deferred'));
  try{
    const {waitUntil}=createRequire(join(process.cwd(),'package.json'))('@vercel/functions') as {waitUntil:(promise:Promise<unknown>)=>void};
    waitUntil(safe);
  }catch{console.warn('Discovery worker unavailable')}
}
export function registerHostedDiscovery({app,db,member}:ApiScope){
  app.use('/v1/*',async(c,next)=>{
    await next();
    if(!live() || !c.res.ok || c.req.method==='OPTIONS')return;
    const path=c.req.path;
    if(c.req.method==='GET'){
      if(path!=='/v1/discovery' || Date.now()<nextCheck || pending || new URL(c.req.url).hostname!=='api.heytripmate.me')return;
      nextCheck=Date.now()+300000;
      pending=wake(db(),false).finally(()=>{pending=undefined});
      defer(pending);
    }else if(/^\/v1\/(community$|guides(?:\/|$)|posts\/[^/]+(?:$|\/comments(?:\/|$)))/.test(path)){
      if(!path.includes('/comments'))defer(wake(db(),true));
    }
  });
  app.get('/api/discovery-maintenance',async c=>{
    const secret=process.env.CRON_SECRET;
    const got=Buffer.from(c.req.header('authorization')??'');
    const expected=Buffer.from('Bearer '+secret);
    if(!live() || !secret || secret.length<32 || expected.length!==got.length || !timingSafeEqual(expected,got))
      throw new ApiError(404,'unavailable');
    return c.json(await maintenance(db(),true),200);
  });
  const result=z.object({processed:z.number(),failed:z.number(),attempted:z.number(),signals:z.number()});
  app.openapi(createRoute({method:'post',path:'/v1/discovery/admin/process',middleware:[member] as const,
    security:bearer,responses:responses(result,'Process a bounded Discovery batch')}),async c=>{
    if(!live() || !reviewer(c.get('actor').uid))throw new ApiError(403,'role-denied');
    return c.json(await maintenance(db()),200);
  });
}
