import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import type {Firestore,QueryDocumentSnapshot} from 'firebase-admin/firestore';
import {available,publicPool,invalidate,fromRow,poolFromPages} from '../src/disc/feed.ts';
import {day} from '../src/disc/learning.ts';
import {discoveryTopics} from '@tripmate/api-contract/social';
import {catalog} from '../src/catalog.ts';
import {crowdedAuthors,focus,primaryLimit,supplement} from '../src/disc/partitions.ts';
import {standard,type Profile,type Candidate} from '../src/disc/rank.ts';

beforeEach(()=>{
  vi.stubEnv('TRIPMATE_DISC','on');
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:19829');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:19830');
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs()});
it('decodes overlapping public pages once and reuses author evidence without changing leave-one-out scores',()=>{
  const now=50*day;
  let reads=0;
  const labels={visualAppeal:{value:.8},practicalValue:{value:.7},placeConsistency:{value:.9}};
  const history=Array.from({length:24},(_,i)=>({
    id:'item-'+i,kind:'post',generation:'g'+i,createdAt:now-i*1000,owner:i===8?'other':'author',
    rank:80,fingerprint:i===5||i===6?'duplicate':'photo-'+i,
    summary:{state:'recommended',type:'story',topics:['Biển đảo'],areas:['Huế'],hash:'hash-'+i,labels},
    get buckets(){
      reads++;
      return {'50_top':{views:i===12?4:30,opens:1,kept:3,planned:0,converted:3}};
    },
  }));
  const docs=history.map(row=>({id:row.id,data:()=>row}));
  const obsolete=vi.fn(()=>({...history[1],generation:'obsolete'}));
  const page=(items:typeof docs)=>({size:items.length,docs:items as unknown as QueryDocumentSnapshot[]});
  const pages=[page([docs[0],{id:docs[1].id,data:obsolete},...docs.slice(2)]),page([docs[1]])];
  const load=(time:number)=>poolFromPages(pages,[],time,standard).candidates;
  const expected=(time:number)=>history.map(row=>({...fromRow(row,time,history),generation:row.generation}));
  const first=load(now);
  expect(obsolete).not.toHaveBeenCalled();
  expect(reads).toBeLessThanOrEqual(3*history.length);
  expect(first).toEqual(expected(now));
  const expired=load(now+8*day);
  expect(expired).toEqual(expected(now+8*day));
  expect(expired[0].combined).not.toBe(first[0].combined);
});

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
it('reuses public reads across ranking variants while isolating eligibility and expiry policy changes',async()=>{
  const {db,get}=fixture();
  const common=await publicPool(db,standard);
  const adjusted=await publicPool(db,{...standard,diversity:.3,pageSize:5,weights:[1,0,0,0,0,0,0]});
  expect(common).toBe(adjusted);
  expect(get).toHaveBeenCalledTimes(2);
  const excluded=await publicPool(db,{...standard,posts:false});
  expect(excluded.candidates).toHaveLength(0);
  expect(await publicPool(db,{...standard,trialViews:1})).not.toBe(common);
  expect(await publicPool(db,{...standard,cacheMs:1200})).not.toBe(common);
  expect(get).toHaveBeenCalledTimes(8);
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

it('K05 keeps a high-quality notice off every surface until a current verification exists',()=>{
  const notice={kind:'post',rank:90,expires:100,summary:{type:'notice',state:'eligible'}};
  expect(available(notice,10)).toBe(false);
  expect(available({...notice,review:{action:'verify',until:10}},10)).toBe(false);
  expect(available({...notice,review:{action:'verify',until:11}},10)).toBe(true);
  expect(available({...notice,review:{action:'verify',until:101}},100)).toBe(false);
});

it('K11 K14 supplements at most one missing topic, respecting undo, hiding and opt-out',()=>{
  const viewer:Profile={version:1,personalized:true,prefer:['Ẩm thực'],hidden:[],less:[],authors:[]};
  const row:Candidate={id:'x',kind:'post',quality:64,type:'story',createdAt:0,topics:['Ẩm thực']};
  const cards=[row,{...row,id:'y'}];
  const group={kind:'supplement',key:'Ẩm thực'};
  expect(supplement(viewer,cards,'s')).toBeUndefined();
  expect(supplement({...viewer,dismissed:['post:y']},cards,'s')).toEqual(group);
  expect(supplement({...viewer,personalized:false},[],'s')).toBeUndefined();
  const signal:Profile={...viewer,prefer:[],recent:{'Ẩm thực':.6},learned:{'Đi bộ':.8}};
  expect(supplement(signal,[],'s')?.key).toBe('Đi bộ');
  expect(supplement({...signal,less:['Đi bộ']},[],'s')).toEqual(group);
  expect(supplement({...signal,hidden:['Ẩm thực'],less:['Đi bộ']},[],'s')).toBeUndefined();
  expect(supplement({...signal,learned:{},recent:{'Ẩm thực':.25}},[],'s')).toBeUndefined();
});
it('K15 only accepts finite public keys, keeps explicit area and venue ahead of broader filters',async()=>{
  expect(focus({destination:'Hội An',topic:'Ẩm thực'})).toEqual({kind:'area',key:'Hội An'});
  expect(focus({surface:'before',placeId:'hoi-an',topic:'Ẩm thực'})).toEqual({kind:'before',key:'hoi-an'});
  expect(focus({surface:'related'})).toBeNull();
  expect(focus({topic:'unknown'})).toBeNull();
  expect(focus({})).toBeUndefined();
  const {db,get}=fixture();
  await expect(publicPool(db,standard,{kind:'area',key:'not-in-catalog'})).rejects.toThrow();
  await expect(publicPool(db,standard,{kind:'before',key:'hoi-an',user:'unexpected'} as never)).rejects.toThrow();
  expect(get).not.toHaveBeenCalled();
});
it('K21 partitions coalesce separately, stay bounded and invalidate together',async()=>{
  vi.useFakeTimers();
  const {db,get,places}=fixture();
  const parts=[...[...catalog.keys()].flatMap(key=>[{kind:'before',key} as const,{kind:'related',key} as const]),
    ...discoveryTopics.flatMap(key=>[{kind:'topic',key} as const,{kind:'supplement',key} as const])];
  expect(parts.length).toBeGreaterThan(32);
  const batch=await Promise.all(Array.from({length:8},()=>publicPool(db,standard,parts[0])));
  expect(get).toHaveBeenCalledTimes(1);
  expect(places).not.toHaveBeenCalled();
  for(const group of parts.slice(1,32))await publicPool(db,standard,group);
  expect(await publicPool(db,standard,parts[0])).toBe(batch[0]);
  const first=await publicPool(db,standard,parts[1]);
  await publicPool(db,standard,parts[32]);
  expect(await publicPool(db,standard,parts[1])).toBe(first);
  const calls=get.mock.calls.length;
  await publicPool(db,standard,parts[2]);
  expect(get).toHaveBeenCalledTimes(calls+1);
  invalidate(db);
  expect(await publicPool(db,standard,parts[0])).not.toBe(batch[0]);
});

it('K21 shares venue evidence across different public partitions without extending its deadline',async()=>{
  vi.useFakeTimers();
  const {db,places}=fixture();
  const config={...standard,cacheMs:1000};
  await Promise.all([publicPool(db,config),publicPool(db,config,{kind:'topic',key:'Ẩm thực'})]);
  vi.advanceTimersByTime(900);
  const area={kind:'area',key:'Hội An'} as const;
  await publicPool(db,config,area);
  expect(places).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(101);
  await publicPool(db,config,area);
  expect(places).toHaveBeenCalledTimes(2);
  invalidate(db);
  await publicPool(db,config,area);
  expect(places).toHaveBeenCalledTimes(3);
});

it('K10 K13 checks dominance on the ranked page even when the trials expired',()=>{
  const heavy={owner:'heavy',summary:{type:'story'},trialStart:1};
  const other={owner:'other',summary:{type:'story'}};
  const four=Array(4).fill(heavy);
  expect(crowdedAuthors([...four,other])).toBeUndefined();
  expect(crowdedAuthors([...four,other,other])).toEqual(['heavy']);
  expect(crowdedAuthors([...four,other,other,other])).toEqual(['heavy','other']);
  expect(crowdedAuthors([...four,other,{...heavy,review:{action:'restrict'}},
    {...heavy,summary:{type:'notice'}},{owner:'heavy'}])).toBeUndefined();
  expect(primaryLimit(standard)).toBe(32);
  expect(primaryLimit(standard,{kind:'topic',key:'Biển đảo'})).toBe(48);
  expect(primaryLimit(standard,{kind:'related',key:'ha-long'})).toBe(12);
  expect(primaryLimit({...standard,pool:12},{kind:'related',key:'ha-long'})).toBe(4);
  expect(primaryLimit(standard,{kind:'before',key:'ha-long'})).toBe(Infinity);
  expect(primaryLimit(standard,{kind:'supplement',key:'Biển đảo'})).toBe(Infinity);
});

it('K21 isolates shared exclusion samples and retries failures without reloading statistics',async()=>{
  const {db,get,places}=fixture();
  const sample=(owner:string)=>publicPool(db,standard,undefined,[owner]);
  const first=await Promise.all([sample('alpha'),sample('alpha')]);
  expect(first[0]).toBe(first[1]);
  expect(get).toHaveBeenCalledTimes(1);
  get.mockRejectedValueOnce(Error('index unavailable'));
  expect((await sample('beta')).fallback).toBe(true);
  expect((await sample('beta')).fallback).toBe(false);
  expect(await sample('alpha')).toBe(first[0]);
  await expect(sample('invalid/path')).rejects.toThrow();
  await expect(publicPool(db,standard,{kind:'before',key:'ha-long'},['alpha'])).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(3);
  expect(places).not.toHaveBeenCalled();
});

it('K13 detects pairs and trios, without excluding sparse or evenly represented tails',()=>{
  const sample=(...counts:number[])=>counts.flatMap((n,i)=>Array.from({length:n},()=>({owner:'u'+i,summary:{type:'story'}})));
  expect(crowdedAuthors(sample(6,6))).toEqual(['u0','u1']);
  expect(crowdedAuthors(sample(9,3))).toEqual(['u0','u1']);
  expect(crowdedAuthors(sample(4,4,4).reverse())).toEqual(['u0','u1','u2']);
  expect(crowdedAuthors(sample(8,2,1,1))).toEqual(['u0']);
  expect(crowdedAuthors(sample(3,3,3,3))).toBeUndefined();
  expect(crowdedAuthors(sample(6,3,1,1,1))).toBeUndefined();
  expect(crowdedAuthors(sample(4,2,2,2,2))).toBeUndefined();
});

it('K21 uses one cache key per set, rejects invalid lists before querying and isolates subsets',async()=>{
  const {db,get,places}=fixture();
  const load=(authors:string[])=>publicPool(db,standard,undefined,authors);
  expect(await load(['z','a'])).toBe(await load(['a','z']));
  expect(await load(['z','a'])).not.toBe(await load(['z']));
  expect(await load(['z','a'])).not.toBe(await load(['z','a','b']));
  for(const invalid of [[],['z','z'],['a','b','c','d'],['u','bad/id']])
    await expect(load(invalid)).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(3);
  expect(places).not.toHaveBeenCalled();
});

it('K21 separates the legacy and sparse owner queries while reusing the main lookup',async()=>{
  const {db,get}=fixture();
  vi.stubEnv('TRIPMATE_DISC_LOOKUP','legacy');
  const base=await publicPool(db,standard);
  const old=await publicPool(db,standard,undefined,['a','b']);
  vi.stubEnv('TRIPMATE_DISC_LOOKUP','flag');
  expect(await publicPool(db,standard)).toBe(base);
  const indexed=await publicPool(db,standard,undefined,['b','a']);
  expect(indexed).not.toBe(old);
  vi.stubEnv('TRIPMATE_DISC_LOOKUP','legacy');
  expect(await publicPool(db,standard,undefined,['b','a'])).toBe(old);
  expect(get).toHaveBeenCalledTimes(4);
});

it('K11 K12 K21 treats listed as a query hint and still checks state, moderation and expiry',()=>{
  const row={kind:'post',rank:85,listed:true,summary:{state:'recommended',type:'story'}};
  for(const state of ['excluded','limited','community_only','unrecognised',undefined])
    expect(available({...row,summary:{...row.summary,state}},100)).toBe(false);
  expect(available({...row,review:{action:'restrict'}},100)).toBe(false);
  expect(available({...row,expires:100},100)).toBe(false);
  expect(available({...row,summary:{type:'notice',state:'eligible'}},100)).toBe(false);
  expect(available({...row,listed:undefined},100)).toBe(true);
});
