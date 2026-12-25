// Synthetic steady demand on the process managing the in-memory sessions.
// Run from src under Node with --expose-gc and --experimental-strip-types.
import {randomUUID} from 'node:crypto';
import {deliveryCache,token} from '../../services/api/src/disc/delivery.ts';

if(!global.gc)throw Error('run with --expose-gc');
const capacity=Number(process.argv[2]??16384);
const cache=deliveryCache(()=>now,capacity);
let now=0;
const factor=Number(process.argv[3]??1);
if(![1,10].includes(factor))throw RangeError('traffic factor');
const scenario={dau:10000,pagesPerPerson:5,minutes:15,cards:20,factor};
const pages=Math.ceil(scenario.dau*scenario.pagesPerPerson*scenario.minutes*factor/1440);
function measure(){
  global.gc();
  return process.memoryUsage().heapUsed;
}
const records=[];
const initial=measure();
const started=performance.now();
for(let page=0;page<pages;page++){
  now=Math.round(900000*page/pages);
  const uid=randomUUID(),scope=token()+token(),session=token();
  const entries=Array.from({length:48},()=>({id:randomUUID(),kind:'post',generation:randomUUID()}));
  const {stamp}=cache.publish(scope,entries,false);
  const displays=entries.slice(0,20).map((entry,rank)=>[token(),{
    uid,entry,version:1,profileVersion:0,at:now,session,rank,surface:'home',
  }]);
  const cursor=cache.deliver(displays,{scope,stamp,index:20});
  records.push({scope,uid,cursor,first:displays[0][0],last:displays.at(-1)[0],issued:now});
}
const elapsedMs=performance.now()-started;
now=900000;
const heapGrowth=measure()-initial;
let lostDisplays=0,lostCursors=0,validCursors=0;
for(const r of records){
  if(r.issued+1000<=now){
    const admitted=cache.admit(r.uid,[r.first,r.last]);
    lostDisplays+=admitted.filter(x=>x===null).length;
  }
  if(r.issued+300000>now){
    validCursors++;
    if(!cache.resume(r.scope,r.cursor))lostCursors++;
  }
}
cache.sweep(now+900001);
console.log(JSON.stringify({capacity,scenario,pages,validCursors,lostCursors,sampledDisplays:records.filter(r=>r.issued+1000<=now).length*2,lostDisplays,
  elapsedMs:+elapsedMs.toFixed(2),heapGrowth,afterSweepGrowth:measure()-initial},null,2));
