// Local CPU sample. No backend, storage, network, or user profiles.
import {diversify,standard} from '../../services/api/src/disc/rank.ts';
import assert from 'node:assert/strict';
process.env.TRIPMATE_DISC_RERANK='on';
const now=Date.UTC(2030,0,1);
const profile={personalized:false,prefer:[],less:[],authors:[],hidden:[],version:1};
const items=Array.from({length:85},(_,i)=>({
  kind:i<37?'place':i%6?'post':'guide',type:i<37?'place':i%6?'story':'guide',id:'row-'+i,
  place:'spot-'+(i%13),area:'area-'+(i%7),quality:58+i*19%39,createdAt:now-i*3600000,
  author:i>=37?'host-'+(i%15):undefined,topics:['topic-'+(i%9),'topic-'+(i%4+9)],
  image:'image-'+i,newcomer:i%11===0
}));
const seen=new Set(items.filter((_,i)=>i%3===0).map(c=>c.kind+'_'+c.id));
const run=(seed,size=20)=>diversify(items,profile,seed,now,{...standard,pageSize:size},false,seen);
const result={node:process.version,total:items.length,samples:100,rounds:5};
for(let i=0;i<40;i++)run('warm'+i);
const times=[];
for(let i=0;i<result.samples;i++){
  const start=performance.now();
  for(let j=0;j<result.rounds;j++)run('seed'+(i*result.rounds+j));
  times.push((performance.now()-start)/result.rounds);
}
times.sort((a,b)=>a-b);
result.ms={min:times[0],median:(times[49]+times[50])/2,p95:times[94],max:times.at(-1)};
result.cases=[];
for(const pageSize of [5,8,12,20]){
  const pages=[];
  for(let i=0;i<10;i++){
    const ranked=run('venue'+i,pageSize).map(c=>c.item);
    assert.equal(new Set(ranked.map(c=>c.id)).size,items.length);
    for(let j=0;j<3;j++)pages.push(ranked.slice(j*pageSize,(j+1)*pageSize));
  }
  const avg=fn=>+(pages.reduce((a,p)=>a+fn(p),0)/pages.length).toFixed(2);
  result.cases.push({pageSize,pages:pages.length,
    places:avg(p=>new Set(p.map(c=>c.place)).size),kinds:avg(p=>new Set(p.map(c=>c.kind)).size),
    topics:avg(p=>new Set(p.map(c=>c.topics[0])).size),fresh:avg(p=>p.filter(c=>!seen.has(c.kind+'_'+c.id)).length)});
}
console.log(JSON.stringify(result,null,2));
