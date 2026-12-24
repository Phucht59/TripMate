import {z} from 'zod';
import {entityId,minuteOfDay,fitsVisit,localClockValue,routeIssue,type tripStop} from './schemas.ts';

export const delayIntent=z.object({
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
    const fixed=row.timeLocked || row.visit?.windows?.length===1 &&
      minuteOfDay(row.visit.windows[0].close)-minuteOfDay(row.visit.windows[0].open)===row.visit.minutes;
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
