import {z} from 'zod';
import {maxTripDays,entityId,minuteOfDay,fitsVisit,localClockValue,routeIssue,type tripStop} from './schemas.ts';

export const delayAdjustment=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('shorten'),id:entityId,minutes:z.number().int().min(1).max(1439)}).strict(),
  z.object({kind:z.enum(['later','skip','swap']),id:entityId}).strict(),
]);
type Choice=z.infer<typeof delayAdjustment>;
type Adjustable=Timed & {priority?:true;alternativeId?:string};
const isFixed=(row:Timed)=>row.timeLocked || row.visit?.windows?.length===1 &&
  minuteOfDay(row.visit.windows[0].close)-minuteOfDay(row.visit.windows[0].open)===row.visit.minutes;

// Move only optional future visits. The new day gets an untimed visit,
// since yesterday's opening hours cannot justify tomorrow's time.
export function adjustDelay<T extends Adjustable>(day:T[],first:string,choice:Choice|undefined,zone:string,now:number,endDate:string|null){
  if(!choice)return {rows:day,first};
  const start=day.findIndex(row=>row.id===first);
  const i=day.findIndex(row=>row.id===choice.id);
  if(start<0 || i<start)return {error:'missing' as const};
  const canChange=(row:T)=>{
    if(!row?.time || row.priority || isFixed(row))return false;
    const at=localClockValue(zone,row.date,row.time);
    return !row.date || (typeof at==='number' && at>now);
  };
  const item=day[i];
  if(!canChange(item))return {error:'protected' as const};
  const rows=day.slice();
  if(choice.kind==='shorten'){
    if(choice.minutes>=(item.visit?.minutes??60))return {error:'duration' as const};
    rows[i]={...item,visit:{...item.visit,minutes:choice.minutes}};
  }else if(choice.kind==='swap'){
    const next=day[i+1];
    if(!canChange(next))return {error:'adjacent' as const};
    rows[i]={...next,time:item.time};
    rows[i+1]={...item,time:next.time};
  }else{
    if(i===start || item.alternativeId)return {error:'anchor' as const};
    const later=choice.kind==='later';
    const date=later && item.date?new Date(Date.parse(item.date)+86400000).toISOString().slice(0,10):null;
    const dayIndex=later && !item.date?(item.dayIndex??0)+1:null;
    if((date && (!endDate || date>endDate || date<=item.date!)) || (dayIndex && dayIndex>maxTripDays))return {error:'last' as const};
    rows.splice(i,1);
    const removed={...item,date,dayIndex,time:null};
    if(removed.visit)removed.visit={minutes:removed.visit.minutes};
    return {rows,first,removed};
  }
  return {rows,first:rows[start].id};
}

export const delayIntent=z.object({
  adjustment:delayAdjustment.optional(),
  first:entityId,minutes:z.number().int().min(1).max(720),
  strategy:z.enum(['absorb','shift']),
  travel:z.array(z.number().int().min(0).max(1440)).max(249),
}).strict();

type Timed=Pick<z.infer<typeof tripStop>,'id'|'date'|'time'|'dayIndex'|'visit'|'timeLocked'>;
type Failure='missing'|'untimed'|'past'|'locked'|'hours'|'clock'|'travel'|'overnight'|'count';
type Result={issue:Failure;index:number}|{times:string[];changed:number[]};
const format=(at:number)=>String(Math.floor(at/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0');

// The server independently derives the entire day at the requested revision.
// Keep earlier starts, durations, ordering, priorities and locked appointments.
export function delayedDay(rows:readonly Timed[],zone:string,input:z.infer<typeof delayIntent>,now:number):Result{
  const start=rows.findIndex(row=>row.id===input.first);
  if(start<0)return {issue:'missing',index:0};
  if(input.travel.length!==rows.length-1)return {issue:'count',index:0};
  const times:string[]=[],changed:number[]=[];
  let cursor=0;
  for(const [index,row] of rows.entries()){
    if(!row.time)return {issue:'untimed',index};
    const time=minuteOfDay(row.time);
    if(index<start){
      times.push(row.time);
      cursor=Math.max(cursor,time+(row.visit?.minutes??60)+(input.travel[index]??0));
      continue;
    }
    const at=row.date?localClockValue(zone,row.date,row.time):undefined;
    if(row.date && typeof at!=='number')return {issue:'clock',index};
    const fixed=isFixed(row);
    const shift=index===start || (!fixed && input.strategy==='shift')?input.minutes:0;
    let candidate=Math.max(cursor,time+shift);
    if(fixed && candidate!==time)return {issue:'locked',index};
    if(!fitsVisit(candidate,row.visit)){
      const window=row.visit?.windows?.find(w=>Math.max(candidate,minuteOfDay(w.open))+(row.visit?.minutes??60)<=minuteOfDay(w.close));
      if(!window || fixed)return {issue:row.visit?.windows?'hours':'overnight',index};
      candidate=Math.max(candidate,minuteOfDay(window.open));
    }
    if(candidate!==time){
      if(typeof at==='number' && at+(row.visit?.minutes??60)*60000<=now)return {issue:'past',index};
      changed.push(index);
    }
    times.push(format(candidate));
    cursor=candidate+(row.visit?.minutes??60)+(input.travel[index]??0);
  }
  const issue=routeIssue(zone,rows.slice(start).map((row,i)=>({...row,time:times[start+i]})),input.travel.slice(start));
  if(issue)return {issue:issue.reason,index:issue.index+start};
  return {times,changed};
}
