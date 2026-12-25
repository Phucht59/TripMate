import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monitor} from './monitor.mjs';

function rig(t,delay=30000,work=async()=>{}){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:100000});
  let emit,stopped=false;
  const calls=[],errors=[];
  const db={collection(){return this},where(){return this},orderBy(){return this},
    limit(n){assert.equal(n,1);return this},
    onSnapshot(next){emit=due=>next({docs:due==null?[]:[{get:()=>due}]});return ()=>{stopped=true}}};
  const stop=monitor(db,'discFeedback',delay,()=>{calls.push(Date.now());return work()},errors);
  return {emit,calls,stop,errors,stopped:()=>stopped,tick:ms=>t.mock.timers.tick(ms)};
}
test('K10 repeated saves on the earliest due receipt cannot indefinitely defer compaction',async t=>{
  const {emit,calls,tick,stop}=rig(t);
  for(let i=0;i<30;i++){
    emit(100000);
    tick(1000);
  }
  assert.deepEqual(calls,[130000]);
  emit();
  await Promise.resolve();
  tick(600000);
  assert.equal(calls.length,1);
  stop();
});
test('K21 a changed head respects the new due time and cancellation leaves no work',async t=>{
  const {emit,calls,tick,stop,stopped}=rig(t,300);
  emit(100000);tick(100);emit(200000);tick(50000);
  assert.deepEqual(calls,[]);
  emit(150400);tick(349);
  assert.deepEqual(calls,[]);
  tick(1);
  assert.deepEqual(calls,[150450]);
  emit(150450);
  await Promise.resolve();
  stop();
  tick(90000);
  assert(stopped());
  assert.equal(calls.length,1);
});
test('K21 a busy worker cannot be started twice and an empty snapshot cancels the next wake',async t=>{
  let finish;
  const {emit,calls,tick,stop}=rig(t,300,()=>new Promise(resolve=>{finish=resolve}));
  emit(100000);tick(301);
  emit(100100);tick(50000);
  assert.equal(calls.length,1);
  finish();
  await Promise.resolve();
  emit();
  tick(50000);
  assert.equal(calls.length,1);
  stop();
});

test('K21 do not poll a future lease at the timer cap, and rearm for the next due job',async t=>{
  const {emit,calls,tick,stop}=rig(t,300);
  emit(7300000);
  tick(3600000);tick(3600000);
  assert.deepEqual(calls,[]);
  tick(50);
  assert.deepEqual(calls,[7300050]);
  emit(7300050);
  await Promise.resolve();
  tick(299);
  assert.equal(calls.length,1);
  tick(1);
  assert.equal(calls.length,2);
  stop();
});
test('K21 error backoff survives changes, and never revives a drained queue',async t=>{
  let first=true;
  const {emit,calls,tick,stop,errors}=rig(t,300,async()=>{
    if(first){first=false;throw Error('test')}
  });
  emit(100000);tick(300);
  await Promise.resolve();
  assert.deepEqual(errors,['Error']);
  emit(100300);tick(29999);
  assert.equal(calls.length,1);
  tick(1);
  assert.equal(calls.length,2);
  emit();
  await Promise.resolve();
  tick(90000);
  assert.equal(calls.length,2);
  stop();
});
