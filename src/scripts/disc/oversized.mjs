import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {installMeter} from '../m6-meter.mjs';
import {enabled,sourceRef,jobRef,itemRef,schedule} from '../../services/api/src/disc/outbox.ts';
import {processJob} from '../../services/api/src/disc/worker.ts';

// Simulate an invalid legacy row after a valid post has been queued. No media uploads.
export async function oversizedTest({db,reader,story,load,wait,report}){
  assert(enabled());
  const id=story.id,ref=sourceRef(db,'post',id),job=jobRef(db,'post',id),item=itemRef(db,'post',id);
  const original=(await ref.get()).data();
  const session=randomUUID().replaceAll('-','');
  const listed=async key=>(await load(reader,key)).items.some(i=>i.id===id);
  const enqueue=()=>db.runTransaction(async tx=>schedule(db,tx,'post',id,original,Date.now()-1000));
  await wait(550);
  assert.equal((await processJob(db,job.id)).result,'ready');
  assert(await listed(session));
  await enqueue();
  const meter=installMeter();
  try{
    await ref.update({mediaIds:Array.from({length:105},(_,i)=>'legacy-'+i)});
    const cached=await listed(session),fresh=await listed();
    assert(!cached && !fresh);
    const cost=meter.start();
    const result=await processJob(db,job.id,{model:{version:'unused',encode:()=>{throw Error('unexpected encoder')}}});
    meter.end();
    assert.equal(result.result,'revoked');
    assert(cost.keys<10);
    assert(!(await job.get()).exists && !(await item.get()).exists);
    assert.equal((await ref.get()).get('mediaIds').length,105);
    report.rejected={cached,fresh,cost,result};
  }finally{
    meter.close();
    await ref.set(original);
  }
  await enqueue();
  const restored=await processJob(db,job.id);
  assert.equal(restored.result,'ready');
  assert(await listed());
  assert.deepEqual((await ref.get()).data(),original);
  report.restored={listed:true,photos:(await item.get()).get('photos').length};
}
