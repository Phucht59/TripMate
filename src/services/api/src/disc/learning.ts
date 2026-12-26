import {discoveryTopics} from '@tripmate/api-contract/social';
import {digest} from '../digest.ts';
import type {DocumentData} from 'firebase-admin/firestore';
import type {Profile} from './rank.ts';
import type {Kind} from './evidence.ts';
export const day=86400000;
export const lifetime=7*day;
export type Pointer={kind:Kind;id:string;generation?:string};
export const interestKey=(kind:string,id:string)=>digest([kind,id]).slice(0,24);
export type Display={uid:string;entry:Pointer;version:number;profileVersion:number;at:number;rank:number;surface:string;session:string;trial?:boolean};
export type Counts={views:number;opens:number;kept:number;planned:number;converted:number};
export type Receipt={kind:Kind;id:string;generation:string;version:number;surface:string;rank:number;slot:string;
  experiment:string;issued:number;seen:number;delivery:string;open:number;bookmark:number;map:boolean;saved:boolean;
  lastVisit?:number;openVisit?:number;openProfileVersion?:number;savedAt?:number;saveVisit?:number;planVisits?:number[];planTimes?:number[];
  plans?:string[];convertedMinute?:number;sent?:Counts};
export type Interest={key:string;topics:string[];recent:number;kept:number};
export function activeInterests(input:Interest[]|undefined,now:number):Interest[]{
  if(!Array.isArray(input))return [];
  return input.map(x=>({...x,recent:x.recent>now-21600000?x.recent:0,kept:x.kept>now-30*day?x.kept:0}))
    .filter(x=>x.recent || x.kept).slice(-48);
}
export function cleanupAt(list:Interest[],now:number){
  return Math.min(now+30*day,...list.map(x=>Math.min(x.kept?x.kept+30*day:Infinity,x.recent?x.recent+21600000:Infinity)));
}
export function profileWithHistory(state:Profile,raw:DocumentData|undefined,now:number):Profile{
  if(!state.personalized || !Array.isArray(raw?.learning))return state;
  // Match the existing opaque learning keys. A hidden source must not drive a
  // second-topic lookup, but undo should work within the original lifetime.
  const ignored=new Set(state.dismissed?.map(key=>{
    const split=key.indexOf(':');
    return interestKey(key.slice(0,split),key.slice(split+1));
  }));
  const learned:Record<string,number>={},recent:Record<string,number>={};
  for(const event of raw.learning as Interest[]){
    if(ignored.has(event.key) || state.hidden.some(t=>event.topics.includes(t)))continue;
    for(const topic of event.topics){
      if(event.recent && event.recent>now-6*3600000)
        recent[topic]=Math.max(recent[topic]??0,2**(-Math.max(0,now-event.recent)/1800000));
      if(event.kept && event.kept>now-30*day)
        learned[topic]=Math.min(1,(learned[topic]??0)+.5*2**(-Math.max(0,now-event.kept)/(10*day)));
    }
  }
  return {...state,...(Object.keys(recent).length?{recent}:{}),...(Object.keys(learned).length?{learned}:{})};
}
// Return only in-scope topic names, never the opaque keys or event metadata.
export function activeTopics(state:Profile,raw:DocumentData|undefined,now:number){
  const profile=state.personalized && state.adaptive?profileWithHistory(state,raw,now):undefined;
  return {
    recent:discoveryTopics.filter(topic=>!!profile?.recent?.[topic]),
    saved:discoveryTopics.filter(topic=>!!profile?.learned?.[topic]),
  };
}

export function learn(list:Interest[],key:string,topics:string[],now:number,recent?:number,kept?:number){
  const old=list.find(x=>x.key===key);
  const result=list.filter(x=>x.key!==key && (x.recent>now-21600000 || x.kept>now-30*day));
  const value={key,topics:topics.slice(0,4),recent:recent??old?.recent??0,kept:kept??old?.kept??0};
  if((value.recent||value.kept) && value.topics.length)result.push(value);
  return result.slice(-48);
}
export function counts(row:Receipt):Counts{
  const planned=!!row.plans?.length;
  return {views:1,opens:Number(!!row.open || row.map),kept:Number(row.saved),planned:Number(planned),
    converted:Number(row.saved || planned)};
}
export const zero=():Counts=>({views:0,opens:0,kept:0,planned:0,converted:0});
export function delta(row:Receipt){
  const total=counts(row),prior=row.sent??zero();
  const diff=zero();
  for(const k of Object.keys(total) as (keyof Counts)[])diff[k]=total[k]-prior[k];
  return diff;
}
export const dirty=(row:Receipt)=>Object.values(delta(row)).some(x=>x!==0);
export type Buckets=Record<string,Counts & {overlap?:number;exchange?:number;minutes?:Record<string,number>}>;
export function updateBuckets(prior:Buckets|undefined,row:Receipt,now:number,exchange=false){
  const buckets=Object.fromEntries(Object.entries(prior??{}).filter(([id])=>Number(id.split('_')[0])>=Math.floor((now-lifetime)/day)));
  const id=Math.floor(row.seen/day)+'_'+row.slot;
  const diff=delta(row);
  const entry={...(buckets[id]??zero())};
  const overlap=(x:Counts)=>Number(x.opens>0 && x.converted>0);
  entry.overlap=Math.max(0,(entry.overlap??0)+overlap(counts(row))-overlap(row.sent??zero()));
  for(const k of Object.keys(diff) as (keyof Counts)[])entry[k]+=diff[k];
  // Never flag a viewer. Any removal of an unplanned save in the same
  // day/slot reduces the estimate, including ambiguous undos. A transition
  // to a real trip should not keep a save-only adjustment either.
  if(exchange || entry.exchange){
    const before=row.sent?.kept && !row.sent.planned;
    const after=row.saved && !row.plans?.length;
    const change=before && !after?-1:exchange && after && !row.sent?.converted?1:0;
    const estimate=Math.min(entry.converted-entry.planned,(entry.exchange??0)+change);
    if(estimate>0)entry.exchange=estimate;
    else delete entry.exchange;
  }
  if(diff.converted && row.convertedMinute!==undefined){
    const minute=String(row.convertedMinute);
    const minutes={...entry.minutes};
    minutes[minute]=Math.max(0,(minutes[minute]??0)+diff.converted);
    entry.minutes=Object.fromEntries(Object.entries(minutes)
      .filter(([key,n])=>n>0 && Number(key)*60000>now-lifetime)
      // Retain concentrated minutes, using recency only to resolve ties.
      .sort(([a,x],[b,y])=>y-x || Number(b)-Number(a)).slice(0,12));
  }
  buckets[id]=entry;
  return buckets;
}
export function totals(buckets:Buckets|undefined,now:number,slot?:string){
  const result=zero();
  for(const [id,entry] of Object.entries(buckets??{})){
    if(Number(id.split('_')[0])<Math.floor((now-lifetime)/day) || (slot && !id.endsWith('_'+slot)))continue;
    for(const k of Object.keys(result) as (keyof Counts)[])result[k]+=entry[k];
  }
  return result;
}

export function independentOpens(buckets:Buckets|undefined,now:number){
  let result=0;
  for(const [id,bucket] of Object.entries(buckets??{})){
    if(Number(id.split('_')[0])<Math.floor((now-lifetime)/day))continue;
    result+=Math.max(0,bucket.opens-(bucket.overlap??bucket.converted));
  }
  return result;
}
