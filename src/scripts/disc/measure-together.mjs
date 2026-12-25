// Synthetic falsification study. No inputs, members, saved material, network or persisted pairs.
import assert from 'node:assert/strict';
import {day} from '../../services/api/src/disc/learning.ts';
import {diversify} from '../../services/api/src/disc/rank.ts';

process.env.TRIPMATE_PILOT_PLACES='on';
process.env.TRIPMATE_DISC_VISION='on';
const {together,rules,supported}=await import('./together.mjs');
const {venue,editorial}=await import('../../services/api/src/disc/feed.ts');
const {relation,visibleAnchor}=await import('../../services/api/src/disc/related.ts');
const places=[...editorial({session:'test'}).values()].map(row=>({...venue(row),conversion:.42}));
const ids=places.map(p=>p.id).sort();
assert.equal(ids.length,15,'the reference trial must include all pilot places');
const topics=new Map(places.map(p=>[p.id,p.topics]));
const profile={version:1,personalized:true,prefer:[],less:[],hidden:[],authors:[]};
const now=100*day,seeds=8,train=640,validation=256,holdout=500,block=125;
const modes=['topic','photo','pair','combined','guarded','rolling'];
function random(seed){
  let n=seed;
  return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296};
}
function sample(seed,n,pattern,randomOnly=false){
  const next=random(seed),pick=list=>list[Math.floor(next()*list.length)];
  return Array.from({length:n},()=>{
    const anchor=pick(places);
    const rest=places.filter(p=>p.id!==anchor.id);
    if(randomOnly)return [anchor.id,pick(rest).id];
    const city=rest.filter(p=>p.area===anchor.area);
    const topic=rest.filter(p=>p.topics.some(t=>anchor.topics.includes(t)));
    const chance=next();
    const pair=pattern?.get(anchor.id);
    const target=chance<.38 && pair?pair:chance>=.38 && chance<.63 && city.length?pick(city).id:
      chance>=.63 && chance<.83 && topic.length?pick(topic).id:pick(rest).id;
    return [anchor.id,target];
  });
}
function routes(seed){
  const pool=[...ids],next=random(seed);
  const path=ids.map(()=>pool.splice(Math.floor(next()*pool.length),1)[0]);
  return new Map(path.map((id,i)=>[id,path[(i+1)%path.length]]));
}
function snapshot([first,second],i){
  const actor='sim-'+i,at=now-100000-((i*107)%144)*3600000;
  const rows=[first,second].map((id,j)=>({id,kind:'place',generation:'catalog',saved:true,
    issued:at-5000,seen:at-2500,savedAt:at+j*1000}));
  return {actor,member:{enabled:true},preferences:profile,
    grant:{purpose:'test-pairs',actor,version:1,active:true,from:now-7*day,until:now+2*day},
    rows,bookmarks:new Map(rows.map(r=>[r.id,r.savedAt]))};
}
// Keep area and pin distance, never stack two context terms. Use the same
// editorial pool, ranker, diversity, tie seed and target in every arm.
function candidates(visual){
  process.env.TRIPMATE_DISC_CATALOG_VISUALS=visual?'on':'off';
  return new Map(ids.map(id=>[id,places.filter(p=>p.id!==id).map(item=>({
    item,context:relation(visibleAnchor(id),item)?.context,
  }))]));
}
const normal=candidates(false),photo=candidates(true);
function rank(id,mode,links,seed){
  const list=(mode==='photo'||mode==='combined'?photo:normal).get(id);
  const pairs=(mode==='combined'||mode==='pair')?links.get(id):undefined;
  const selected=list.flatMap(({item,context})=>{
    if(pairs?.includes(item.id))context=Math.max(context??0,.45);
    return context===undefined?[]:[{...item,context}];
  });
  return diversify(selected,profile,seed,now).slice(0,3).map(row=>row.item.id);
}
const round=x=>Number(x.toFixed(5));
function compare(queries,links,s){
  const audit={topic:{won:0,lost:0},photo:{won:0,lost:0}};
  for(const [i,[from,to]] of queries.entries()){
    const hit=mode=>rank(from,mode,links,'validation-'+s+'-'+i).includes(to);
    const proposed=hit('combined');
    for(const [mode,row] of Object.entries(audit)){
      if(proposed!==hit(mode))row[proposed?'won':'lost']++;
    }
  }
  return Object.values(audit).every(({won,lost})=>supported(won,lost));
}
function trial(kind,start=1){
  const scores=Object.fromEntries(modes.map(k=>[k,{top1:0,top3:0,rr:0}]));
  const difference=[];
  let edges=0,won=0,lost=0,adopted=0,rollingBlocks=0;
  for(let s=start;s<start+seeds;s++){
    const pure=kind==='independent';
    const known=kind==='noRoute'||pure?null:routes(48203*s);
    const later=['changedRoute','suddenChange'].includes(kind)?routes(69037*s):known;
    const recent=kind==='suddenChange'?known:later;
    const rows=sample(5323*s,kind==='small'?32:train,known,pure).map(snapshot);
    const early=together(rows,now,topics);
    const window=sample(183317*s,validation,recent,pure);
    const usePairs=compare(window,early,s);
    const links=together(rows,now+day,topics);
    assert.deepEqual([...links],[...early],'comparison requires an unexpired frozen sample');
    if(usePairs)adopted++;
    edges+=[...links.values()].reduce((n,x)=>n+x.length,0);
    let delta=0,rolling=usePairs;
    // New synthetic actors in a later slice. Never use the held-out target for ranking.
    for(const [i,[from,to]] of sample(899303*s,holdout,later,pure).entries()){
      // Only the rolling arm sees feedback from *completed* earlier blocks.
      if(i%block===0){
        if(i)rolling=compare(window,links,s);
        if(rolling)rollingBlocks++;
      }
      const hit={};
      for(const mode of modes){
        const choice=mode==='guarded'?(usePairs?'combined':'photo'):
          mode==='rolling'?(rolling?'combined':'photo'):mode;
        const result=rank(from,choice,links,'later-'+s+'-'+i);
        const at=result.indexOf(to);
        hit[mode]=Number(at!==-1);
        scores[mode].top1+=Number(at===0);
        scores[mode].top3+=hit[mode];
        scores[mode].rr+=at===-1?0:1/(at+1);
      }
      window.shift();window.push([from,to]);
      delta+=hit.combined-hit.photo;
      if(hit.combined>hit.photo)won++;
      if(hit.combined<hit.photo)lost++;
    }
    difference.push(delta/holdout);
  }
  const n=holdout*seeds;
  const metrics=Object.fromEntries(modes.map(mode=>{
    const {top1,top3,rr}=scores[mode];
    return [mode,{hit1:round(top1/n),hit3:round(top3/n),mrr3:round(rr/n)}];
  }));
  if(kind==='small'){
    assert.equal(edges,0);
    assert.deepEqual(metrics.combined,metrics.photo);
    assert.deepEqual(metrics.rolling,metrics.photo);
    assert.equal(adopted,0);
  }
  if(!edges)assert.equal(rollingBlocks,0);
  return {kind,adopted,rollingBlocks,trainingPerSeed:kind==='small'?32:train,evaluated:n,meanDirectedLinks:edges/seeds,metrics,
    rollingDelta:round(metrics.rolling.hit3-metrics.photo.hit3),guardedDelta:round(metrics.guarded.hit3-metrics.photo.hit3),combinedVsPhoto:{won,lost,deltaHit3:round((won-lost)/n),perSeed:difference.map(round)}};
}
function cost(n){
  const rows=Array.from({length:n},(_,i)=>snapshot([0,1,2,3].map(j=>ids[(i+j)%ids.length]),i));
  const times=[];
  let links;
  for(let i=0;i<12;i++){
    const begin=performance.now();
    links=together(rows,now,topics);
    if(i>=2)times.push(performance.now()-begin);
  }
  times.sort((a,b)=>a-b);
  return {subjects:n,receipts:4*n,maxPairs:6*n,medianMs:round((times[4]+times[5])/2),maxMs:round(times.at(-1)),
    outputBytes:Buffer.byteLength(JSON.stringify([...links])),maxRSSKiB:process.resourceUsage().maxRSS};
}
const scenarios=['steadyRoute','changedRoute','suddenChange','noRoute','independent','small'];
const results=scenarios.map(kind=>trial(kind));
const replication=scenarios.map(kind=>trial(kind,seeds+1));
console.log(JSON.stringify({fixture:'generated-only',seeds,validationPerSeed:validation,block,places:ids.length,rules,results,replication,
  cost:[100,1000,10000].map(cost),served:false},null,2));
