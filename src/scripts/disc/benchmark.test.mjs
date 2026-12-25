import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {hash} from './pack.mjs';
import {prepare,evaluate} from './labels.mjs';
import {benchmark} from './benchmark.mjs';

const images=fileURLToPath(new URL('./fixtures/',import.meta.url));
const bounds={trainEnd:'2026-01-31',validationEnd:'2026-02-28'};
const input={id:'approved',author:'anonymousAuthor',cluster:'privateGroup',hard:true,primary:'food',
  place:'Huế',permitted:true,licenseRef:'demo',date:'2026-03-01',photos:['hue.webp'],
  body:'Ẩm thực ở Huế. Nên đi bộ ăn sáng lúc 7h trước khi ghé Đại Nội, giá 35k.'};
const data=prepare({...bounds,samples:[input,{...input,id:'train',date:'2026-01-02',author:'train',cluster:'train',photos:[]}]});
const key={...data,...bounds,images:{'hue.webp':hash(await readFile(new URL('./fixtures/hue.webp',import.meta.url)))}};
test('ranking never consumes ballots, training rows, class labels or hidden grades',async()=>{
  const run=await benchmark(key,images,{economy:true});
  assert.equal(run.stats.testSamples,1);assert.equal(run.stats.attempted,0);
  assert.equal(run.lists.length,2);
  assert(run.lists.every(l=>l.eligible.length===1 && l.eligible[0]===data.kept[0].id));
  assert(!/anonymousAuthor|privateGroup|approved|hue.webp|35k/.test(JSON.stringify(run)));
  const changed={...key,kept:key.kept.map(r=>({...r,primary:'spam',hard:false}))};
  assert.deepEqual(await benchmark(changed,images,{economy:true}),run);
  assert.equal(evaluate(data.kept,[],run.lists).resolved,0);
});
test('changed images, expired authorization, contaminated splits and ambiguous lock state fail closed',async()=>{
  const check=overrides=>benchmark({...key,...overrides},images,{economy:true});
  await assert.rejects(check({images:{'hue.webp':'0'.repeat(64)}}),/changed/);
  await assert.rejects(check({kept:data.kept.map(r=>({...r,permitted:false}))}));
  await assert.rejects(check({kept:data.kept.map(r=>({...r,split:'test'}))}),/unverified split/);
  await assert.rejects(check({kept:[{...data.kept[0],photos:['hue.webp','ta-xua.webp']}]}),/lockCover/);
});
test('compare on disjoint windows, include the short final list, isolate guides and count missing votes',async()=>{
  const rows=Array.from({length:52},(_,i)=>({...input,photos:[],id:'t'+i,author:'a'+i,cluster:'g'+i,body:input.body+' '+i}));
  rows.push({...input,photos:[],guide:{title:'Một ngày ở Huế',tips:'Đi sớm',itinerary:[{label:'Ngày 1',placeIds:['dai-noi','thien-mu','hoi-an']}]}});
  const set=prepare({...bounds,samples:rows});
  const {lists,stats}=await benchmark({...set,...bounds,images:{}},images,{economy:true});
  assert.deepEqual(lists.map(l=>l.eligible.length),[48,48,4,4,1]);
  assert.equal(stats.ranked['M12|guides'],undefined);
  const result=evaluate(set.kept,[],lists);
  assert.equal(result.results['A|posts'].missingEligible,52);
  assert.equal(result.results['A|posts'].complete,false);
});
