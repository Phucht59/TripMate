// In-memory synthetic controls, no user histories or personal data.
import assert from 'node:assert/strict';
import {exchanges} from '../../services/api/src/disc/exchange.ts';
const now=864000000;
const ids=Array.from({length:12},(_,i)=>String(i));
function edges(count,keep=()=>true,repeat=1){
  const actors=ids.slice(0,count);
  return actors.flatMap(viewer=>actors.flatMap(author=>{
    if(viewer===author || !keep(viewer,author))return [];
    return Array.from({length:repeat},(_,i)=>({viewer,author,row:{id:author+'_'+i,kind:'post',saved:true,
      seen:now-30000,savedAt:now-1000}}));
  }));
}
const measure=(label,batch,cut=batch.length)=>{
  const batches=[batch.slice(0,cut),batch.slice(cut)].filter(b=>b.length);
  const run=()=>batches.reduce((n,b)=>n+exchanges(b,now).size,0);
  const matched=run(),ms=[];
  for(let k=0;k<105;k++){
    const start=performance.now();
    const found=run();
    if(k>=5)ms.push(performance.now()-start);
    assert.equal(found,matched);
  }
  ms.sort((a,b)=>a-b);
  return {label,batches:batches.length,saves:batch.length,matched,p50us:Math.round(ms[49]*1000),p95us:Math.round(ms[94]*1000)};
};
const cases=[
  measure('popular',edges(12,(_,b)=>b==='0')),
  measure('hub',edges(12,(a,b)=>a==='0'||b==='0')),
  measure('reciprocal-trio',edges(3)),
  measure('reciprocal-four',edges(4)),
  measure('split-2-2',edges(4),6),
  measure('split-4-4',edges(8),28),
  measure('one-missing',edges(4).slice(1)),
  measure('12-viewers-48-items',edges(12,undefined,4))
];
assert.deepEqual(cases.map(c=>c.matched),[0,0,0,12,0,24,0,528]);
let seed=1729;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const density=[.05,.15,.3,.5,.8].map(probability=>{
  let saves=0,matched=0,batchesMatched=0;
  for(let i=0;i<1000;i++){
    const batch=edges(12,()=>random()<probability);
    const count=exchanges(batch,now).size;
    saves+=batch.length;
    matched+=count;
    if(count)batchesMatched++;
  }
  return {probability,batches:1000,saves,matched,batchesMatched};
});
console.log(JSON.stringify({seed:1729,synthetic:true,cases,density},null,2));
