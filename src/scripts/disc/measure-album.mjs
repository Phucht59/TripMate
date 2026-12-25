// Local K18 stress case. No user album, network storage, reviewer or synthetic ballots.
import assert from 'node:assert/strict';
import {hash,loadAsset} from './pack.mjs';
import {photoIndex} from './isolation.mjs';
import {encoder} from './encoder.mjs';
import {frames} from './frames.mjs';
import {analyse,sampleIndices} from '../../services/api/src/disc/evidence.ts';
import {analysePhotos} from '../../services/api/src/disc/photos.ts';

const n=105,tail=84;
const slots=Array.from({length:n},(_,i)=>i);
const baseline=sampleIndices(n);
function counts(width,decoys=0){
  let even=0,first=0,gap=0,expanded=0;
  for(const index of slots.slice(tail)){
    const groups=slots.map(i=>i===index?'target':i%width);
    for(let j=0;j<decoys;j++)groups[7+11*j]='decoy'+j;
    if(!baseline.includes(index))even++;
    if(!frames(groups).includes(index))first++;
    if(!frames(groups,true,false).includes(index))gap++;
    if(!frames(groups,true).includes(index))expanded++;
  }
  return {cycle:width,decoys,cases:n-tail,missed:{even,first,gap,expanded}};
}
const coverage=[1,2,3,4,5,6,8,20,105].map(width=>counts(width));
const distractors=[1,3,6].map(k=>counts(8,k));
assert.equal(coverage[3].missed.first,0);
assert.equal(coverage[4].missed.expanded,0);
assert.equal(coverage.at(-1).missed.even,20);
assert.equal(coverage.at(-1).missed.expanded,19);

// Stress the singleton assumption separately. Fixed seed, random positions,
// repeated targets and unrelated singleton images. Measure inclusion only.
function shuffled(repeats,noise){
  let seed=938171;
  const pick=bound=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*bound)};
  const missed={even:0,first:0,gap:0,expanded:0};
  const cases=1000;
  for(let c=0;c<cases;c++){
    const groups=slots.map(()=>pick(8));
    const order=[...slots];
    for(let i=n-1;i>0;i--){
      const j=pick(i+1);
      [order[i],order[j]]=[order[j],order[i]];
    }
    for(let i=0;i<repeats;i++)groups[order[i]]='target';
    for(let j=0;j<noise;j++)groups[order[repeats+j]]='noise'+j;
    const variants={even:baseline,first:frames(groups),gap:frames(groups,true,false),expanded:frames(groups,true)};
    for(const [key,selection] of Object.entries(variants)){
      if(!selection.some(i=>groups[i]==='target'))missed[key]++;
    }
  }
  return {seed:938171,cases,repeats,noise,missed};
}
const holdout=[1,2,4].flatMap(r=>[0,3,6].map(count=>shuffled(r,count)));

// Simulate an existing, approved group index using six distinct asset files.
// Include its separate preparation cost, never count these as independent images.
const start=performance.now(),assets=[],index=photoIndex();
for(let i=0;i<6;i++){
  const dir=i===5?'apps/web/public/assets/catalog':'scripts/disc/fixtures';
  const name=i===5?'bai-sao.webp':'composition-'+(i+1)+'.webp';
  let pixel;
  const data=await loadAsset(dir,name,p=>pixel=p);
  await index.add(i,pixel,data);
  assets.push({data,checksum:hash(data)});
}
const groups=index.groups();
const prepared={assets:assets.length,groups:new Set(groups.values()).size,bytes:assets.reduce((s,a)=>s+a.data.length,0),
  ms:Math.round(performance.now()-start)};
const metrics=[],model=encoder(metrics);
try{
  const target=91;
  const gallery=slots.map(i=>i===target?5:i%5);
  const keys=gallery.map(i=>groups.get(i));
  const initial=frames(keys);
  const log=[];
  async function read(label,selection,prior=[]){
    const loaded=[];
    const input=selection.map(i=>{
      const asset=assets[gallery[i]];
      return {id:String(i+1),checksum:asset.checksum,load:async()=>{loaded.push(i+1);return asset.data}};
    });
    const result=await analysePhotos(input,prior,model);
    assert(!result.partial);
    const summary=locked=>analyse({kind:'post',photos:result.results,locked,places:['bai-sao'],body:'🌊'});
    const {cover}=summary(false);
    assert.equal(summary(true).cover,'1');
    log.push({label,positions:selection.map(i=>i+1),loaded,bytes:result.bytes,reused:result.reused,
      inferred:result.attempted,cover:Number(cover),scenes:result.results.map(x=>x.semantic?.scene??null)});
    return result.results;
  }
  const first=await read('initial',initial);
  const weak=!first.some(({semantic:s})=>s && s.travel>=.62 && s.commercial<.5 && s.confidence>=.25);
  const choice=frames(keys,weak);
  assert(weak && choice.length===6 && choice.includes(target));
  const more=await read('ambiguous',choice,first);
  assert.equal(log[1].cover,target+1);
  assert.deepEqual(log[1].loaded,[target+1]);
  assert.equal(log[1].inferred,1);
  await read('replay',choice,more);
  assert.equal(log[2].bytes,0);assert.equal(log[2].inferred,0);
  console.log(JSON.stringify({synthetic:true,independentLabels:0,positions:n,tailFrom:tail+1,
    coverage,distractors,holdout,prepared,lockedCover:1,model:model.version,log,metrics},null,2));
}finally{await model.close()}
