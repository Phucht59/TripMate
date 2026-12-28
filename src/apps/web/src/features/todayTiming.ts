import {localClockValue} from '@tripmate/api-contract';

type Start={date:string|null;time:string|null;occurrence?:number};
const day=86400000;

export function todayPhase(today:string,now:number,zone:string,start:string|null,end:string|null,first?:Start){
  if(!start)return 'planning';
  if(today>(end??start))return Date.parse(today)-Date.parse(end??start)>=30*day?'later':'returned';
  if(today>=start)return 'active';
  if(first?.date===start && first.time){
    const instant=localClockValue(zone,start,first.time,first.occurrence);
    if(typeof instant==='number' && instant>=now && instant-now<=day)return 'tomorrow';
  }
  return Date.parse(start)-Date.parse(today)<=7*day?'week':'upcoming';
}

// Subtract elapsed minutes from an unambiguous instant, then format in
// the trip's own time zone. No inferred travel speed or current location.
export function leaveAt(zone:string,stop:Start,minutes:string){
  if(!/^\d{1,3}$/.test(minutes) || Number(minutes)>720)return;
  const arrival=localClockValue(zone,stop.date,stop.time,stop.occurrence);
  if(typeof arrival!=='number')return;
  const instant=arrival-Number(minutes)*60000;
  const pieces=new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(instant);
  const fields=Object.fromEntries(pieces.map(part=>[part.type,part.value]));
  const date=fields.year+'-'+fields.month+'-'+fields.day;
  const time=fields.hour+':'+fields.minute;
  if(localClockValue(zone,date,time)!==instant){
    if(stop.occurrence===undefined || localClockValue(zone,date,time,instant)!==instant)return;
    return {instant,date,time,occurrence:instant};
  }
  return {date,time,instant};
}

export function compareTripTime(a:Start,b:Start){
  if(a.date===b.date && a.occurrence!==undefined && b.occurrence!==undefined)return a.occurrence-b.occurrence;
  return (a.date??'').localeCompare(b.date??'') || (a.time??'99:99').localeCompare(b.time??'99:99');
}
