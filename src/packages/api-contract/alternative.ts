import {fitsVisit,inspectSlot,localClockValue,minuteOfDay,type tripStop} from './schemas.ts';
import type {z} from 'zod';

type Candidate=Pick<z.infer<typeof tripStop>,'id'|'date'|'dayIndex'|'time'|'visit'|'timeLocked'|'placeId'> & {alternativeId?:string};
export function alternativeIssue(rows:readonly Candidate[],from:string,to:string,zone:string,now:number){
  const active=rows.find(row=>row.id===from);
  const idea=rows.find(row=>row.id===to);
  if(!active?.time || (!active.date && !active.dayIndex) || !idea || idea.date || idea.dayIndex || idea.time ||
     rows.some(row=>row.id!==from && row.alternativeId===to))return 'unavailable';
  const window=active.visit?.windows;
  if(active.timeLocked || idea.timeLocked || (window?.length===1 &&
    minuteOfDay(window[0].close)-minuteOfDay(window[0].open)===active.visit?.minutes))return 'locked';
  if(active.date){
    const start=localClockValue(zone,active.date,active.time);
    if(typeof start!=='number')return 'clock';
    if(start<=now)return 'past';
  }
  if(!fitsVisit(minuteOfDay(active.time),idea.visit))return 'hours';
  const next={...idea,time:active.time,date:active.date,dayIndex:active.dayIndex};
  if(inspectSlot(rows.filter(row=>row.id!==from),next,zone).overlaps.length)return 'overlap';
}
