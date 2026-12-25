import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import type {Firestore} from 'firebase-admin/firestore';
import {publicPool,invalidate} from '../src/disc/feed.ts';
import {standard} from '../src/disc/rank.ts';

beforeEach(()=>{
  vi.stubEnv('TRIPMATE_DISC','on');
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:19829');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:19830');
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs()});
function fixture(){
  const demo={kind:'post',id:'photo',owner:'author',summary:{state:'recommended',type:'story',topics:['Biển đảo'],areas:['Huế']},
    createdAt:1,rank:80,generation:'g1',review:{action:'feature',until:Date.now()+1500,reason:'internal'},
    sourceKey:'internal',body:'internal',photos:[{url:'internal'}]};
  const docs=[{id:'first',data:()=>demo},{id:'second',data:()=>({...demo,id:'other',review:{action:'restrict'}})}];
  const get=vi.fn(async()=>({docs}));
  const places=vi.fn(async()=>({docs:[]}));
  const chain=(read:typeof get|typeof places)=>{
    const builder={where:()=>builder,orderBy:()=>builder,limit:()=>builder,select:()=>builder,get:read};
    return builder;
  };
  return {db:{collection:(name:string)=>chain(name==='discPlaces'?places:get)} as unknown as Firestore,get,places};
}
it('K21 coalesces identical cold lookups, minimises fields and expires a feature in a warm cache',async()=>{
  vi.useFakeTimers();
  const {db,get,places}=fixture();
  const runs=await Promise.all(Array.from({length:12},()=>publicPool(db,standard)));
  expect(get).toHaveBeenCalledTimes(2);
  expect(places).toHaveBeenCalledTimes(1);
  expect(runs[0].candidates).toHaveLength(1);
  expect(runs[0].candidates[0].featured).toBe(true);
  expect(JSON.stringify(runs)).not.toContain('internal');
  vi.advanceTimersByTime(1501);
  expect((await publicPool(db,standard)).candidates[0].featured).toBe(false);
  expect(get).toHaveBeenCalledTimes(4);
  await publicPool(db,{...standard,fresh:false});
  expect(get).toHaveBeenCalledTimes(5);
  invalidate(db);
  await publicPool(db,{...standard,fresh:false});
  expect(get).toHaveBeenCalledTimes(6);
});
it('K17 drops a failed pool and never lets an older failed lookup evict the refreshed pool',async()=>{
  const {db,get,places}=fixture();
  places.mockRejectedValueOnce(Error('offline'));
  expect((await publicPool(db,standard)).fallback).toBe(true);
  let reject!:(reason:Error)=>void;
  get.mockImplementationOnce(()=>new Promise((_,fail)=>{reject=fail}));
  const old=publicPool(db,standard);
  invalidate(db);
  const replacement=await publicPool(db,standard);
  expect(replacement.fallback).toBe(false);
  reject(Error('late'));
  expect((await old).fallback).toBe(true);
  expect(await publicPool(db,standard)).toBe(replacement);
  expect(places).toHaveBeenCalledTimes(3);
});
it('K21 disabled candidate caching also disables place statistics caching',async()=>{
  const {db,get,places}=fixture();
  for(let i=0;i<2;i++)await publicPool(db,{...standard,cacheMs:0});
  expect(get).toHaveBeenCalledTimes(4);
  expect(places).toHaveBeenCalledTimes(2);
  vi.stubEnv('TRIPMATE_DISC','off');
  await expect(publicPool(db,standard)).rejects.toThrow();
});
