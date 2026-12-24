import assert from 'node:assert/strict';
import {baseline,current,reserve,release,stage,control} from '../../services/api/src/disc/limits.ts';
import {backfill,processJob} from '../../services/api/src/disc/worker.ts';
import {jobRef,itemRef} from '../../services/api/src/disc/outbox.ts';
import {call} from '../m6-pilot.mjs';
export async function limitTest({db,wait,report,load,story,reader}){
  const set=async patch=>current(db).set({value:{...baseline,limits:{...baseline.limits,...patch}},revision:1});
  assert(!control.safeParse({...baseline,limits:{...baseline.limits,paidDaily:1}}).success);
  assert(!control.safeParse({...baseline,ranking:{...baseline.ranking,weights:Array(7).fill(1)}}).success);
  const thresholds=[0,69,70,90,100].map(n=>stage(n,100));
  assert.deepEqual(thresholds,['normal','normal','warn','reduce','stop']);
  const request={bytes:512,images:1};
  const meter=db.doc('discControl/load');
  await set({inferencesPerDay:0,bytesPerMinute:0,parallel:0,backfill:false});
  assert.equal((await backfill(db,'post')).paused,true);
  let inferences=0;
  const model={version:'no-calls',encode:async()=>{inferences++;throw new Error('unexpected encoder')}};
  await wait(550);
  const job=jobRef(db,'post',story.id);
  const result=await processJob(db,job.id,{model});
  assert(result.degraded);
  assert.equal(result.bytes,0);assert.equal(result.attempted,0);
  assert.equal(result.pressure,'stop');
  assert.equal((await itemRef(db,'post',story.id).get()).get('mode'),'economy');
  const page=await load();
  assert(page.items.some(c=>c.kind==='place'));assert.equal(inferences,0);
  assert.equal((await call(reader,'/v1/posts/'+story.id)).mediaIds.length,3);
  await set({inferencesPerDay:10,parallel:2,bytesPerMinute:5120});
  for(let i=0;i<8;i++){
    const receipt=await reserve(db,request);
    assert(receipt.token);
    await release(db,receipt.token);
    if(i===6)assert.equal(receipt.pressure,'warn');
  }
  const both=await Promise.all([reserve(db,request),reserve(db,request),reserve(db,request)]);
  assert.equal(both.filter(x=>x.infer).length,2);
  assert.equal(both.filter(x=>x.download).length,2);
  assert.equal((await meter.get()).get('images'),10);
  assert.equal((await meter.get()).get('bytes'),5120);
  const last=await reserve(db,request);
  assert.equal(last.infer,false);assert.equal(last.download,false);
  for(const x of both)if(x.token)await release(db,x.token);
  await set({perMinute:0});
  const pending=(await db.collection('discJobs').limit(1).get()).docs[0];
  const deferred=await processJob(db,pending.id,{model});
  assert.equal(deferred.result,'deferred');
  assert.equal((await pending.ref.get()).get('attempts'),0);
  await set({attempts:2});
  await pending.ref.update({attempts:2,status:'processing',due:Date.now()-1});
  assert.equal((await processJob(db,pending.id,{model})).result,'skipped');
  assert.equal((await pending.ref.get()).get('status'),'failed');
  assert.equal(inferences,0);
  report.limits={thresholds,result,competing:both.map(({infer,download,pressure})=>({infer,download,pressure})),
    totalImages:(await meter.get()).get('images'),totalBytes:(await meter.get()).get('bytes'),deferred,
    stuckLeaseQuarantined:true,backfillPaused:true,inferences,places:page.items.filter(c=>c.kind==='place').length};
}
