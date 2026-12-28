import {localClockValue,minuteOfDay} from '@tripmate/api-contract';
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

type Intent=z.infer<typeof delayIntent>;
type Result=ReturnType<typeof delayedDay>;

// Explain a single edge, not the total remaining slack of the whole day.
// The solver uses wall times. Do not advertise a numerical margin across
// a skipped/repeated local time or an offset change.
function minutesBetween(zone:string,from:Stop,departure:string,to:Stop,arrival:string){
  if(from.date!==to.date || (!from.date && from.dayIndex!==to.dayIndex))return;
  const wall=minuteOfDay(arrival)-minuteOfDay(departure);
  if(from.date){
    const start=localClockValue(zone,from.date,departure);
    const end=localClockValue(zone,to.date,arrival);
    if(typeof start!=='number' || typeof end!=='number' || end-start!==wall*60000)return;
  }
  return wall;
}

export function delayDetails(rows:Stop[],zone:string,now:number,endDate:string|null,input:Intent,result:Result){
  const start=rows.findIndex(row=>row.id===input.first);
  if(start<0 || input.travel.length!==rows.length-1)return;
  if('times' in result){
    const index=start+1;
    const next=rows[index];
    if(!next)return;
    const interval=minutesBetween(zone,rows[start],result.times[start],next,result.times[index]);
    if(interval===undefined)return;
    const travel=input.travel[start];
    const buffer=interval-(rows[start].visit?.minutes??60)-travel;
    if(buffer<0)return;
    return {kind:'leg' as const,next,travel,buffer,arrival:result.times[index]};
  }
  if(result.issue!=='locked' || result.index<=start)return;
  const i=result.index;
  const from=rows[i-1],to=rows[i],travel=input.travel[i-1];
  if(!to?.time)return;
  // Re-run only the valid prefix so an earlier delay, fixed visit or
  // opening window is reflected in the actual start of the previous stop.
  const prefix=delayedDay(rows.slice(0,i),zone,{...input,travel:input.travel.slice(0,i-1)},now);
  if(!('times' in prefix))return;
  const at=prefix.times[i-1];
  const interval=minutesBetween(zone,from,at,to,to.time);
  if(interval===undefined)return;
  const available=interval-travel;
  const stay=from.visit?.minutes??60;
  const shortage=stay-available;
  if(shortage<=0)return;
  const limit=Math.max(0,available);
  // A mathematical upper bound is not permission to shorten. A proposed
  // change must pass protection checks and the entire day's constraints.
  let choice:Change|undefined;
  if(!input.adjustment && limit>0){
    const adjustment={kind:'shorten' as const,id:from.id,minutes:limit};
    const adjusted=adjustDelay(rows,input.first,adjustment,zone,now,endDate);
    if(adjusted.rows){
      const candidate=delayedDay(adjusted.rows,zone,{...input,adjustment},now);
      if('times' in candidate && candidate.changed.length && candidate.times[i]===to.time &&
        candidate.times[i-1]===at)choice=adjustment;
    }
  }
  return {kind:'locked' as const,from,to,travel,at,stay,shortage,limit,choice};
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
