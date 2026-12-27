import {useResource} from '@/lib/api';
import {phase,localDate,type TripEntry,type TripResult} from './journey';
import {useDisconnected,usePageHidden} from '@/lib/pageVisibility';

type Visible=Extract<TripEntry,{available:true}>;
export function comparableTrip(item:TripEntry):item is Visible{
  return item.available && item.trip.state==='OPEN' && item.role!=='VIEWER';
}
export function nearestTrip(rows:TripEntry[],now:Date){
  const eligible=rows.filter(comparableTrip);
  return eligible.find(item=>phase(item.trip,now)==='active') ??
    eligible.filter(item=>phase(item.trip,now)==='upcoming')
      .sort((a,b)=>a.trip.startDate!.localeCompare(b.trip.startDate!))[0];
}
// One relevant trip at most. Do not retain a revoked, hidden or older plan.
export function usePlanPreview(rows:TripEntry[],clock:Date){
  return usePlanComparison(nearestTrip(rows,clock)).data;
}

export function usePlanComparison(focus?:Visible){
  const hidden=usePageHidden(),offline=useDisconnected();
  const enabled=focus && comparableTrip(focus) && !hidden && !offline;
  const plan=useResource<TripResult>(enabled?'/v1/trips/'+focus.id:null);
  const data=plan.data;
  const checked=enabled && !plan.error && data && data.trip.id===focus.id &&
    data.role===focus.role && data.trip.state==='OPEN' && data.trip.revision===focus.trip.revision?data:undefined;
  return {data:checked,loading:plan.loading,failed:enabled && !plan.loading && !checked};
}

export function nextStop(plan:TripResult,now:Date,onDay?:string){
  const today=localDate(plan.trip.timezone,now);
  const date=onDay || (phase(plan.trip,now)==='active'?today:plan.trip.startDate);
  if(!date)return;
  const time=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:plan.trip.timezone}).format(now);
  const rows=plan.activities.filter(a=>a.date===date);
  const next=rows.filter(a=>!a.time || date!==today || a.time>=time)
    .sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))[0];
  return {next,count:rows.length,today:today===date};
}
