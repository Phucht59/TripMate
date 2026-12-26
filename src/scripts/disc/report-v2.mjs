// Summarize observed samples only. This is not a Firestore billing model.
import {readFileSync} from 'node:fs';
import {referenceMonth,evaluate,schema,stresses} from './costs.mjs';
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const config=schema.parse(read('./costs.json'));
const path='../../../docs/discovery-v2/';
function describe(samples){
  const xs=samples.filter(x=>Number.isFinite(x)).sort((a,b)=>a-b);
  const n=xs.length;
  if(!n)return null;
  return {n,min:xs[0],median:(xs[Math.floor(n/2)]+xs[Math.floor((n-1)/2)])/2,max:xs.at(-1),
    ...(n>=30?{p95:xs[Math.ceil(.95*n)-1]}:{})};
}
const browser=[];
for(const stage of ['before','after'])for(const width of [390,1440])for(const pass of ['cold','warm']){
  const rows=read(path+stage+'/bench.json').runs.filter(r=>r.width===width && r.pass===pass);
  if(rows.length!==10||rows.some(r=>!r.storyPresent))throw Error('incomplete cohort');
  const stat=fn=>describe(rows.map(fn));
  browser.push({stage,width,pass,story:rows.filter(r=>r.storyPresent).length,
    ...Object.fromEntries(['transfer','grid','firstImage','detail','imageTransfer','shiftSum','lcp'].map(k=>[k,stat(r=>r[k])])),
    firstApi:stat(r=>r.apiMs[0]),keys:stat(r=>r.sdk.keys),writes:stat(r=>r.sdk.writes),
    imageShare:stat(r=>r.imageTransfer/r.transfer)});
}
const comparison=browser.slice(0,4).map((before,i)=>{
  const after=browser[i+4];
  return {width:before.width,pass:before.pass,deltaPercent:Object.fromEntries(['transfer','grid','imageTransfer','detail'].map(k=>[k,
    +(100*(after[k].median/before[k].median-1)).toFixed(2)]))};
});
const scenarios=stresses.flatMap(stress=>['A','B','C'].map(mode=>{
  const {activity,quantities,commercialRequests,usd,vnd}=evaluate(config,'growth',mode,stress);
  return {stress,mode,activity,modelImages:quantities.localModel,simulated:quantities.optionalModel,
    commercialRequests,transferGB:quantities.transfer,usd,vnd};
}));
console.log(JSON.stringify({browser,comparison,reference:referenceMonth(),scenarios},null,2));
