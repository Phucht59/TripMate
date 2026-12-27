import {useResource} from '@/lib/api';
import {phase,localDate,type TripEntry,type TripResult} from './journey';
import {useDisconnected,usePageHidden} from '@/lib/pageVisibility';

type Visible=Extract<TripEntry,{available:true}>;
export function nearestTrip(rows:TripEntry[],now:Date){
  const eligible=rows.filter((item):item is Visible=>item.available && item.trip.state==='OPEN' && item.role!=='VIEWER');
  return eligible.find(item=>phase(item.trip,now)==='active') ??
    eligible.filter(item=>phase(item.trip,now)==='upcoming')
      .sort((a,b)=>a.trip.startDate!.localeCompare(b.trip.startDate!))[0];
}
// One relevant trip at most. Do not retain a revoked, hidden or older plan.
export function usePlanPreview(rows:TripEntry[],clock:Date){
  const hidden=usePageHidden(),offline=useDisconnected();
  const focus=nearestTrip(rows,clock);
  const plan=useResource<TripResult>(focus && !hidden && !offline?'/v1/trips/'+focus.id:null);
  const data=plan.data;
  return !hidden && !offline && !plan.error && focus && data && data.trip.id===focus.id &&
    data.role===focus.role && data.trip.state==='OPEN' && data.trip.revision===focus.trip.revision?data:undefined;
}

export function nextStop(plan:TripResult,now:Date,onDay?:string){
  const today=localDate(plan.trip.timezone,now);
  const date=onDay || (phase(plan.trip,now)==='active'?today:plan.trip.startDate);
  if(!date)return;
  const time=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:plan.trip.timezone}).format(now);
  const rows=plan.activities.filter(a=>a.date===date);
  const next=rows.filter(a=>!a.time || date!==today || a.time>=time)
    .sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))[0];
  return {next,empty:!rows.length,today:today===date};
}
