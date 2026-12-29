import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';
import {z} from 'zod';
import {buckets,components,windowTotals} from './src/workload.ts';

const count=z.number().int().nonnegative().safe();
const shape=(keys:object)=>z.object(Object.fromEntries(Object.keys(keys).map(key=>[key,count])));
const counters=windowTotals();
const sample=z.object({
  calls:count,errors:count,rejected:count,limited:count,latency:z.array(count).length(buckets.length+1),
}).refine(row=>row.latency.reduce((a,b)=>a+b,0)===row.calls && row.errors+row.rejected<=row.calls && row.limited<=row.rejected);
const record=z.object({
  event:z.literal('ops.window'),
  requests:count,latencyUpperMs:z.array(count).refine(row=>row.join()===buckets.join()),
  http:z.partialRecord(z.enum(components),sample),
  pages:shape(counters.pages),pool:shape(counters.pool),jobs:shape(counters.jobs),
  covers:shape(counters.covers).extend({lateHits:count.default(0)}).optional(),
}).refine(row=>Object.values(row.http).reduce((n,m)=>n+m.calls,0)===row.requests);

function parse(text:string){
  try{return JSON.parse(text)}catch{return null}
}
function add(out:Record<string,number>,data:Record<string,number>){
  for(const key of Object.keys(out))out[key]+=data[key];
}

function percentile(latency:number[],percent:number){
  let n=Math.ceil(latency.reduce((a,b)=>a+b,0)*percent/100);
  if(!n)return null;
  for(const [i,count] of latency.entries()){
    n-=count;
    if(n<=0)return i<buckets.length?'<='+buckets[i]:'>'+buckets.at(-1);
  }
}
const ratio=(numerator:number,denominator:number)=>denominator?Number((numerator/denominator).toFixed(4)):null;

// JSON lines from an operator's own selected release and time window. Accept
// direct events and log envelopes, never print the original line or its labels.
export async function summarize(lines:AsyncIterable<string>|Iterable<string>){
  let windows=0,invalid=0;
  const total=windowTotals();
  for await(const line of lines){
    const event=parse(line);
    const data=typeof event?.message==='string'?parse(event.message):event;
    if(data?.event!=='ops.window')continue;
    const row=record.safeParse(data);
    if(!row.success){invalid++;continue}
    const value=row.data;
    windows++;
    total.requests+=value.requests;
    for(const component of components){
      const sample=value.http[component];
      if(!sample)continue;
      const prior=total.http[component];
      if(!prior){total.http[component]=sample;continue}
      prior.calls+=sample.calls;
      prior.errors+=sample.errors;
      prior.rejected+=sample.rejected;
      prior.limited+=sample.limited;
      sample.latency.forEach((count,i)=>{prior.latency[i]+=count});
    }
    add(total.pages,value.pages);
    add(total.pool,value.pool);
    add(total.jobs,value.jobs);
    if(value.covers)add(total.covers,value.covers);
  }
  const {requests,pages,pool,jobs,covers}=total;
  const http=Object.fromEntries(Object.entries(total.http).map(([key,{latency,...row}])=>
    [key,{...row,errorRatio:ratio(row.errors,row.calls),p50Ms:percentile(latency,50),p95Ms:percentile(latency,95)}]));
  return {windows,invalid,requests,http,pages,pool:{...pool,hitRatio:ratio(pool.hits,pool.hits+pool.misses)},jobs,
    covers:{...covers,hitRatio:ratio(covers.hits,covers.served)}};
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const summary=await summarize(createInterface({input:process.stdin,crlfDelay:Infinity}));
  console.log(JSON.stringify(summary,null,2));
  if(!summary.windows || summary.invalid)process.exitCode=1;
}
