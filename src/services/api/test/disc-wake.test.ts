import type {Firestore} from 'firebase-admin/firestore';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {bootstrapPass,retryInterval,wakeIfDue,wakeInterval,writePump} from '../src/disc/wake.ts';

beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(0)});
afterEach(()=>vi.useRealTimers());

it('combines a burst without losing a late write, limiting a wake to two passes',async()=>{
  const run=vi.fn(async()=>undefined);
  const start=writePump(run);
  const pending=start();
  for(let i=0;i<100;i++)expect(start()).toBeUndefined();
  await vi.advanceTimersByTimeAsync(749);
  expect(run).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(751);
  await pending;
  expect(run).toHaveBeenCalledTimes(2);

  const next=start();
  await vi.advanceTimersByTimeAsync(600);
  expect(start()).toBeUndefined();
  await vi.advanceTimersByTimeAsync(900);
  await next;
  expect(run).toHaveBeenCalledTimes(4);
});

it('releases the write gate after a failed batch',async()=>{
  const run=vi.fn(async()=>undefined).mockRejectedValueOnce(Error('storage'));
  const start=writePump(run);
  const observed=expect(start()).rejects.toThrow('storage');
  await vi.advanceTimersByTimeAsync(750);
  await observed;
  const retry=start();
  await vi.advanceTimersByTimeAsync(750);
  await retry;
  expect(run).toHaveBeenCalledTimes(2);
});

it('only caches completed bootstrap passes and always rechecks on a forced sweep',async()=>{
  const pass=bootstrapPass();
  const read=vi.fn(async(kind:'post'|'guide')=>({done:kind==='post',queued:1}));
  expect(await pass(read)).toBe(2);
  expect(await pass(read)).toBe(1);
  expect(read.mock.calls.map(([kind])=>kind)).toEqual(['post','guide','guide']);
  expect(await pass(read,true)).toBe(2);
  vi.advanceTimersByTime(3600001);
  expect(await pass(read)).toBe(2);
});

function checkpoint(){
  let next=0;
  const set=(_ref:unknown,value:{next:number})=>{next=value.next};
  const tx={get:async()=>({get:()=>next}),set,update:set};
  const db={doc:()=>({}),runTransaction:async(run:(input:typeof tx)=>Promise<unknown>)=>run(tx)} as unknown as Firestore;
  return {db,deadline:()=>next,advance:(until:number)=>{next=until}};
}
it('allows earlier retry on failure without overwriting the next owner of the reservation',async()=>{
  const {db,deadline,advance}=checkpoint();
  const fail=vi.fn(async()=>{throw Error('offline')});
  await expect(wakeIfDue(db,fail)).rejects.toThrow('offline');
  expect(deadline()).toBe(retryInterval);
  await wakeIfDue(db,fail);
  expect(fail).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(retryInterval);
  const successor=Date.now()+2*wakeInterval;
  await expect(wakeIfDue(db,async()=>{
    advance(successor);
    throw Error('handoff');
  })).rejects.toThrow('handoff');
  expect(deadline()).toBe(successor);
  vi.setSystemTime(successor);
  await wakeIfDue(db,async()=>undefined);
  expect(deadline()).toBe(successor+wakeInterval);
});
