import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {monitor} from './monitor.mjs';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {compact} from '../../services/api/src/disc/feedback.ts';
import {itemRef,jobRef} from '../../services/api/src/disc/outbox.ts';
import {totals} from '../../services/api/src/disc/learning.ts';
import {feedbackKey} from '../../services/api/src/disc/exchange.ts';

// Use the actual preview delay. A stream of saves/undos rewrites the same
// first document, while the due timestamp must stay anchored to the first view.
export async function wakeTest({db,reader,story,load,wait,report}){
  await wait(550);
  const id=story.id;
  assert.equal((await processJob(db,jobRef(db,'post',id).id)).result,'ready');
  const {display}=(await load()).items.find(x=>x.id===id);
  await wait(1050);
  await call(reader,'/v1/discovery/feedback',{events:['seen','open'].map(action=>({display,action}))});
  const ref=db.doc('discFeedback/'+feedbackKey('beta2-demo-owner'));
  const due=(await ref.get()).get('due');
  assert(Number.isFinite(due));
  const started=performance.now();
  let done;
  const wake=new Promise(resolve=>{done=resolve});
  const ticks=[];
  const stop=monitor(db,'discFeedback',30000,async()=>{
    ticks.push(Math.round(performance.now()-started));
    const result=await compact(db);
    done(result);
  },report.errors);
  const toggle=enabled=>call(reader,'/v1/saved/post/'+id,{enabled},'PUT');
  let writes=0;
  try{
    for(let i=0;i<9;i++){
      await toggle(i%2===0);
      writes++;
      const snapshot=await ref.get();
      assert.equal(snapshot.get('due'),due);
      assert.equal(snapshot.get('rows')[0].saved,i%2===0);
      await wait(3000);
    }
    assert.equal(ticks.length,0);
    const remaining=Math.max(1,40000-(performance.now()-started));
    let timer;
    try{
      report.batch=await Promise.race([wake,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(new Error('Repeated updates starved feedback compaction')),remaining);
      })]);
    }finally{clearTimeout(timer)}
    assert.deepEqual(report.batch,{viewers:1,targets:1,flushed:1});
    assert.equal(ticks.length,1);
    assert(ticks[0]>=29995);
    report.wake={writes,ticks,delay:30000};
    assert.equal((await ref.get()).get('due'),undefined);
  }finally{stop()}
  const stats=async()=>totals((await itemRef(db,'post',id).get()).get('buckets'),Date.now());
  report.before=await stats();
  assert.deepEqual(report.before,{views:1,opens:1,kept:1,planned:0,converted:1});
  await toggle(false);await compact(db);
  report.after=await stats();
  assert.deepEqual(report.after,{...report.before,kept:0,converted:0});
}
