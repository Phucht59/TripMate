import {afterEach,expect,it,vi} from 'vitest';
import type {Firestore} from 'firebase-admin/firestore';
import {serve} from '../src/disc/feed.ts';

vi.mock('../src/disc/outbox.ts',async original=>({
  ...await original<typeof import('../src/disc/outbox.ts')>(),live:()=>true,enabled:()=>true,
}));
afterEach(()=>vi.unstubAllEnvs());

function feed(){
  vi.stubEnv('TRIPMATE_DISC_PARTITIONS','off');
  const docs=new Map<string,object>();
  const getAll=vi.fn(async(...refs:{path:string}[])=>refs.map(ref=>({ref,data:()=>docs.get(ref.path)})));
  const transaction=vi.fn((fn:(tx:{getAll:typeof getAll})=>unknown)=>fn({getAll}));
  const query={orderBy:()=>query,where:()=>query,limit:()=>query,select:()=>query,get:async()=>({docs:[]})};
  const db={doc:(path:string)=>({path}),collection:()=>query,runTransaction:transaction} as unknown as Firestore;
  return {db,docs,getAll,transaction};
}

it('reads a guest page with one policy lookup, then rejects a cursor after a policy change',async()=>{
  const {db,docs,getAll,transaction}=feed();
  const input={round:0,limit:4,session:'first'};
  const timing={};
  const first=await serve(db,undefined,input,timing);
  expect(first.items).toHaveLength(4);
  expect(first.nextCursor).toBeTruthy();
  expect(transaction).toHaveBeenCalledExactlyOnceWith(expect.any(Function),{readOnly:true});
  expect(getAll).toHaveBeenCalledExactlyOnceWith({path:'discControl/current'});
  expect(timing).toMatchObject({policy:expect.any(Number),pool:expect.any(Number),ranking:expect.any(Number),cards:expect.any(Number)});
  const next={...input,cursor:first.nextCursor!};
  expect((await serve(db,undefined,next)).items).toHaveLength(4);
  docs.set('discControl/current',{revision:1});
  await expect(serve(db,undefined,next)).rejects.toMatchObject({code:'refresh-discovery'});
});

it('batches account preferences with policy per request and never shares them between visitors',async()=>{
  const {db,docs,getAll}=feed();
  const input={round:0,limit:4,session:'first'};
  const account='beta2Accounts/member/settings/discovery';
  const first=await serve(db,'member',input);
  expect(getAll).toHaveBeenCalledExactlyOnceWith({path:'discControl/current'},{path:account});
  const next={...input,cursor:first.nextCursor!};
  await expect(serve(db,'other',next)).rejects.toMatchObject({code:'refresh-discovery'});
  expect(getAll.mock.calls[1][1].path).toBe('beta2Accounts/other/settings/discovery');
  docs.set(account,{version:2,adaptive:false,personalized:true,prefer:[],less:[],authors:[],hidden:[]});
  await expect(serve(db,'member',next)).rejects.toMatchObject({code:'refresh-discovery'});
  getAll.mockResolvedValueOnce([]);
  await expect(serve(db,'member',input)).rejects.toThrow('Incomplete Firestore batch');
});
