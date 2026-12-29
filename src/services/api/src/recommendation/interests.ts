import {discoveryTopics} from '@tripmate/api-contract/social';
import {themes} from '../disc/evidence.ts';
import {catalog} from '../catalog.ts';

const day=86_400_000;
const weights={skip:-1,read:1,place:2,save:3,plan:4};
export type InterestAction=keyof typeof weights;
export type Topic=typeof discoveryTopics[number];
export type Signals=Partial<Record<Topic,number>>;
export type Bucket={day:number;values:Signals;picks?:Signals};
export type Observation={action:InterestAction;topics:readonly Topic[]};

// Derive broad topics only. Names, text, links, users, stops and IDs are not
// features of the saved profile. The same classifier is used at serving time.
export function communityTopics(body:string,placeIds:readonly string[]){
  return themes([body.replace(/https?:\/\/\S+/gu,' '),
    ...placeIds.map(id=>catalog.get(id)?.category)].join(' '));
}

const clamp=(v:number,limit:number)=>Math.max(-limit,Math.min(limit,v));

// Independent daily buckets ensure a new event cannot extend older evidence.
// Limit the gain per day, even when a browser retries or one author dominates.
export function activeBuckets(raw:unknown,now:number):Bucket[]{
  if(!Array.isArray(raw))return [];
  const today=Math.floor(now/day);
  const active=new Map<number,Bucket>();
  for(const row of raw.slice(-30)){
    if(!Number.isSafeInteger(row?.day)||row.day>today||row.day<=today-30)continue;
    const values:Signals={};
    for(const topic of discoveryTopics){
      const value=row.values?.[topic];
      if(Number.isSafeInteger(value) && value)values[topic]=clamp(value,6);
    }
    const picks:Signals={};
    for(const topic of discoveryTopics){
      const pick=row.picks?.[topic];
      if(pick===1 || pick===-1)picks[topic]=pick;
    }
    const explicit=Object.keys(picks).length>0;
    if(Object.keys(values).length || explicit)active.set(row.day,{day:row.day,values,...(explicit && {picks})});
  }
  return Array.from(active.values()).sort((a,b)=>a.day-b.day);
}

export function accumulate(raw:unknown,observations:readonly Observation[],now:number){
  const days=activeBuckets(raw,now);
  const today=Math.floor(now/day);
  const bucket:Bucket=days.at(-1)?.day===today?days.pop()!:{day:today,values:{} as Signals};
  for(const {action,topics} of observations){
    for(const topic of new Set(topics)){
      const next=clamp((bucket.values[topic]??0)+weights[action],6);
      if(next)bucket.values[topic]=next;
      else delete bucket.values[topic];
    }
  }
  if(bucket.picks || Object.keys(bucket.values).length)days.push(bucket);
  return days;
}

// Choices are kept separate from inferred scores, so undo can restore
// the original decay curve. Activity never renews a manual choice.
export function tuneTopic(raw:unknown,now:number,topic:Topic,choice:'more'|'less'|'auto'){
  const days=activeBuckets(raw,now);
  const today=Math.floor(now/day);
  for(const bucket of days)if(bucket.picks)delete bucket.picks[topic];
  if(choice!=='auto'){
    if(days.at(-1)?.day!==today)days.push({day:today,values:{}});
    const last=days.at(-1)!;
    last.picks={...last.picks,[topic]:choice==='more'?1:-1};
  }
  return activeBuckets(days,now);
}

export function affinity(raw:unknown,now:number):Signals{
  const today=Math.floor(now/day);
  const scores:Signals={},picks:Signals={};
  for(const bucket of activeBuckets(raw,now)){
    Object.assign(picks,bucket.picks);
    const decay=2**(-(today-bucket.day)/7);
    for(const topic of discoveryTopics){
      const weight=bucket.values[topic];
      if(weight)scores[topic]=(scores[topic]??0)+weight*decay;
    }
  }
  for(const topic of discoveryTopics)if(scores[topic])scores[topic]=Math.tanh(scores[topic]!/4);
  return {...scores,...picks};
}
