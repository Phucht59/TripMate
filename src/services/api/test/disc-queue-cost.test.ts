import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import type {Firestore} from 'firebase-admin/firestore';
import {baseline} from '../src/disc/limits.ts';
import {drain} from '../src/disc/worker.ts';

const local=vi.hoisted(()=>({db:{},projectId:'demo-tripmate-foundation'}));
vi.mock('../lib/firebase-admin.mjs',()=>({
  getFirebaseAdmin:()=>local,usesFirebaseEmulators:()=>true,
}));
beforeEach(()=>{
  vi.stubEnv('TRIPMATE_DISC','on');
  vi.stubEnv('GCLOUD_PROJECT',local.projectId);
});
afterEach(()=>vi.unstubAllEnvs());

function queue(length:number,limit=1){
  const read=vi.fn(async()=>({data:()=>({value:{...baseline,limits:{...baseline.limits,batch:limit}}})}));
  const claim=vi.fn(async()=>({data:()=>undefined}));
  const select=vi.fn(()=>query);
  const query={
    where:()=>query,
    orderBy:()=>query,
    limit:vi.fn(()=>query),
    select,
    get:async()=>({size:length,docs:Array.from({length},(_,id)=>({id:'job-'+id}))}),
    doc:(key:string)=>key,
  };
  const fake={
    doc:()=>({get:read}),
    collection:()=>query,
    runTransaction:async(fn:(tx:{get:typeof claim})=>Promise<unknown>)=>fn({get:claim}),
  };
  local.db=fake;
  return {db:fake as unknown as Firestore,read,claim,select};
}

it('uses a key-only query and no extra policy read when the hosted queue is empty',async()=>{
  const {db,read,claim,select}=queue(0);
  expect(await drain(db,{batch:2})).toEqual([]);
  expect(select).toHaveBeenCalledWith();
  expect(read).not.toHaveBeenCalled();
  expect(claim).not.toHaveBeenCalled();
});
it('keeps the policy cap when a two-job wake sees two keys',async()=>{
  const {db,read,claim}=queue(2,1);
  expect(await drain(db,{batch:2})).toEqual([{result:'skipped'}]);
  expect(read).toHaveBeenCalledTimes(2);
  expect(claim).toHaveBeenCalledTimes(1);
});
it('still rechecks a single job under a transaction when the queue shrinks',async()=>{
  const {db,read,claim}=queue(1,1);
  expect(await drain(db,{batch:2})).toEqual([{result:'skipped'}]);
  expect(read).toHaveBeenCalledTimes(1);
  expect(claim).toHaveBeenCalledTimes(1);
});
