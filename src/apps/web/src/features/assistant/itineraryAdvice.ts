import {fitsVisit,localClockValue,minuteOfDay,type VisitPlan} from '@tripmate/api-contract';
import type {Stop} from '../journey';
import {reviewDay} from '../dayReview';
import {clock} from '../visitTiming';

type Visit=Pick<Stop,'date'|'time'|'id'|'placeId'|'coordinates'|'title'|'visit'|'timeLocked'|'priority'|'dayIndex'>;
export type PauseDraft={title:string;time:string;visit:VisitPlan};
export type Pause='lunch'|'dinner'|'rest';
type Slot={kind:Pause;from:number;minutes:number;after:string;before:string;travel:number};
type Gap=Omit<Slot,'kind'|'minutes'> & {until:number};
const windows=[
  {kind:'lunch',open:690,close:840,ideal:720},
  {kind:'dinner',open:1050,close:1200,ideal:1110},
] as const;
const meal=/(?:^|[^\p{L}])(?:ăn (?:trưa|tối)|bữa (?:ăn|trưa|tối)|cơm (?:trưa|tối)|lunch|dinner|supper|brunch)(?:$|[^\p{L}])/iu;
const rest=/(?:^|[^\p{L}])(?:nghỉ(?: ngơi| chân| giữa ngày)?|rest|break)(?:$|[^\p{L}])/iu;

export const samePoint=(a:Pick<Visit,'coordinates'|'placeId'>,b:Pick<Visit,'coordinates'|'placeId'>)=>
  !!(a.placeId && a.placeId===b.placeId || a.coordinates && b.coordinates &&
    a.coordinates[0]===b.coordinates[0] && a.coordinates[1]===b.coordinates[1]);

// Work only between two timed visits. Reserve the travel leg after the break,
// so the suggestion is for a pause at the previous stop, not another detour.
// Ignore gaps crossing clock changes and unmeasured transfers. A user-supplied
// allowance is a fallback on those legs only, never an inferred travel speed.
export function dayAdvice<T extends Visit>(rows:readonly T[],zone:string,now:number,roads:ReadonlyMap<string,number>,allowance?:number){
  const legs=new Map<string,number>();
  let manual=0;
  for(let i=1;i<rows.length;i++){
    const row=rows[i];
    const seconds=roads.get(row.id);
    if(samePoint(rows[i-1],row))legs.set(row.id,0);
    else if(seconds!==undefined && Number.isFinite(seconds) && seconds>=0)legs.set(row.id,seconds);
    else if(allowance!==undefined && Number.isInteger(allowance) && allowance>=0 && allowance<=1440){
      legs.set(row.id,allowance*60);
      manual++;
    }
  }
  const review=reviewDay(rows,zone,legs);
  const slots:Slot[]=[],packed:Pause[]=[];
  const gaps:Gap[]=[];
  let until=0,first=1440,clockProblem=false;
  const date=rows[0]?.date;
  const timed:{row:T;start:number;end:number}[]=[];
  let overlap:{item:T;minutes:number}|undefined;
  const instant=(minute:number)=>date?localClockValue(zone,date,clock(minute)):minute*60000;
  let soonest=0;
  for(const [i,row] of rows.entries()){
    if(!row.time)continue;
    const start=minuteOfDay(row.time),end=start+(row.visit?.minutes??60);
    if(row.date!==date || row.dayIndex!==rows[0]?.dayIndex || start<(timed.at(-1)?.start??0))clockProblem=true;
    const at=instant(start);
    if(typeof at!=='number')clockProblem=true;
    if(date && typeof at==='number'){
      // Apply the trip's local offset, including to an ongoing visit.
      soonest=Math.max(soonest,start+Math.ceil((now-at)/60000));
    }
    const prev=rows[i-1],seconds=legs.get(row.id);
    if(until>start && !overlap)overlap={item:row,minutes:until-start};
    if(prev?.time && seconds!==undefined && start>until){
      const after=instant(until);
      if(typeof after==='number' && typeof at==='number' && at-after===(start-until)*60000){
        const travel=Math.ceil(seconds/60);
        gaps.push({from:until,until:start-travel,after:prev.title,before:row.title,travel});
      }
    }
    first=Math.min(first,start);
    until=Math.max(until,end);
    timed.push({row,start,end});
  }
  // Mixed, ambiguous or unsorted inputs never produce an actionable slot.
  const finished=review.untimed
    ? !!date && date<new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(now)
    : soonest>=until;
  if(clockProblem || soonest>=until || finished)return {review,manual,slots,packed,clockProblem,overlap,finished};
  const find=(kind:Pause,open:number,close:number,ideal:number,minutes:number)=>{
    let best:Slot|undefined;
    for(const gap of gaps){
      const low=Math.max(soonest,open,gap.from),high=Math.min(gap.until,close)-minutes;
      if(high<low)continue;
      const from=Math.min(Math.max(low,ideal),high);
      if(slots.some(s=>s.from<from+minutes && s.from+s.minutes>from))continue;
      const at=instant(from),finish=instant(from+minutes);
      if(typeof at!=='number'||typeof finish!=='number'||finish-at!==minutes*60000)continue;
      if(!best || Math.abs(from-ideal)<Math.abs(best.from-ideal))best={kind,from,minutes,after:gap.after,before:gap.before,travel:gap.travel};
    }
    if(best)slots.push(best);
    else if(!review.unknown && !review.untimed)packed.push(kind);
  };
  for(const {kind,open,close,ideal} of windows){
    if(first>ideal-45 || until<ideal+60 || soonest+45>close)continue;
    if(timed.some(({row,start,end})=>start<close && end>open && meal.test(row.title)))continue;
    find(kind,open,close,ideal,45);
  }
  // Split a long unbroken stretch just once, well away from a meal.
  const breaks=timed.filter(({row})=>meal.test(row.title)||rest.test(row.title))
    .map(({start,end})=>({start,end})).concat(slots.map(s=>({start:s.from,end:s.from+s.minutes})));
  let from=first,longest=0,open=0;
  for(const pause of [...breaks.sort((a,b)=>a.start-b.start),{start:until,end:until}]){
    if(pause.start-from>longest && pause.start>soonest+60){
      longest=pause.start-from;
      open=from;
    }
    from=Math.max(from,pause.end);
  }
  if(longest>=240)find('rest',open+75,open+longest-60,open+Math.floor(longest/2),15);
  slots.sort((a,b)=>a.from-b.from);
  return {review,manual,slots,packed,clockProblem,overlap,finished:false};
}

export function fixedTime(row:Pick<Visit,'timeLocked'|'visit'>){
  const visit=row.visit,windows=visit?.windows;
  return !!row.timeLocked || !!(visit && windows?.length===1 &&
    minuteOfDay(windows[0].close)-minuteOfDay(windows[0].open)===visit.minutes);
}

export function delayNotice<T extends Visit>(rows:readonly T[],stop:T,zone:string,now:number,lead:string){
  if(!stop.time || !stop.date || !/^\d{1,3}$/.test(lead) || Number(lead)>720)return;
  const arrival=localClockValue(zone,stop.date,stop.time);
  if(typeof arrival!=='number')return;
  const delay=Math.ceil((now-arrival)/60000+Number(lead));
  if(delay<=0 || delay>720)return;
  const booked=rows.filter(r=>r.date===stop.date && r.time && r.time>stop.time! && fixedTime(r))
    .sort((a,b)=>a.time!.localeCompare(b.time!))[0];
  const start=minuteOfDay(stop.time)+delay;
  const candidate=start<1440 ? localClockValue(zone,stop.date,clock(start)) : undefined;
  const issue=fixedTime(stop)?'fixed':arrival+(stop.visit?.minutes??60)*60000<=now?'past':
    candidate!==arrival+delay*60000?'clock':!fitsVisit(start,stop.visit)?'hours':undefined;
  return {delay,booked,issue};
}
