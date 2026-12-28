import {adjustDelay,delayedDay,delayIntent,type delayAdjustment} from '@tripmate/api-contract/journey';
import type {z} from 'zod';
import type {Stop} from '../journey';
import {samePoint} from './itineraryAdvice';

export type Change=z.infer<typeof delayAdjustment>;
export type DelayPlan={
  rows:Stop[];first:string;zone:string;now:number;endDate:string|null;
  minutes:string;travel:string;strategy:'absorb'|'shift';
};
type Idea={change:Change;activity:Stop;after?:string;next?:Stop;changed:number;finish:string};

export function transferMinutes(rows:Stop[],travel:string){
  return rows.slice(1).map((row,i)=>samePoint(rows[i],row)?0:travel.trim()?Number(travel):NaN);
}

// A proposed alternative is useful only if the server's own preview succeeds.
// Bound the work on a phone. Longer itineraries keep the manual adjustment UI.
export function delayIdeas({rows,first,minutes,travel,strategy,zone,now,endDate}:DelayPlan):Idea[]{
  const start=rows.findIndex(row=>row.id===first);
  if(start<0 || rows.length>40)return [];
  const input=delayIntent.safeParse({first,minutes:Number(minutes),strategy,travel:transferMinutes(rows,travel)}).data;
  if(!input)return [];
  const initial=delayedDay(rows,zone,input,now);
  if(!('issue' in initial) || !['hours','travel','locked','overnight'].includes(initial.issue))return [];
  const choices:Idea[]=[];
  const consider=(i:number,change:Change)=>{
    const adjusted=adjustDelay(rows,first,change,zone,now,endDate);
    if(!adjusted.rows)return false;
    const projected=adjusted.rows;
    const candidate=delayIntent.safeParse({...input,adjustment:change,first:adjusted.first,
      travel:transferMinutes(projected,travel)}).data;
    if(!candidate)return false;
    const result=delayedDay(projected,zone,candidate,now);
    if(!('times' in result) || !result.changed.length)return false;
    const slot=projected.findIndex(row=>row.id===change.id);
    const changed=projected.filter((row,index)=>{
      const prior=rows.find(item=>item.id===row.id);
      return prior?.time!==result.times[index] || prior?.visit?.minutes!==row.visit?.minutes;
    }).length+(adjusted.removed?1:0);
    choices.push({change,activity:rows[i],next:change.kind==='swap'?rows[i+1]:undefined,
      after:slot>=0?result.times[slot]:undefined,changed,finish:result.times.at(-1)!});
    return true;
  };
  const candidates:number[]=[];
  // Search near the bottleneck first. Never automatically discard a stop.
  for(let i=initial.index;i>=start && candidates.length<6;i--){
    if(!rows[i].priority && !rows[i].timeLocked)candidates.push(i);
  }
  for(const i of candidates){
    const row=rows[i],stay=row.visit?.minutes??60;
    for(const delta of [10,15,20,30,45,60]){
      if(stay-delta<Math.max(15,Math.ceil(stay/2)))break;
      if(consider(i,{kind:'shorten',id:row.id,minutes:stay-delta}))break;
    }
    if(choices.length)break;
  }
  for(const kind of ['swap','later','skip'] as const){
    for(const i of candidates){
      if(consider(i,{kind,id:rows[i].id}))break;
    }
    if(choices.length>=3)break;
  }
  return choices;
}
