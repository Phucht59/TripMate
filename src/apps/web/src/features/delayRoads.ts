import type {Mode,Road} from './driving';
import type {TimedVisit} from './optimize';

export const roadLifetime=15*60_000;
export type LegQuote={minutes:number;mode:Mode;source:NonNullable<Road['source']>;at:number};
export type RouteQuote={key:string;ids:string[];legs:(LegQuote|null)[];expires:number};
export const routeKey=(trip:string,revision:number,visits:TimedVisit[])=>JSON.stringify([
  trip,revision,visits.map(v=>[v.stopId,v.date,v.dayIndex,v.time,v.timezone,v.place?.id,v.place?.coordinates,v.arrival?.from,v.arrival?.mode]),
]);

// Null is a verified zero-distance leg. Undefined is an unknown or manual
// duration. Never spread another segment's value across a missing leg.
export function quoteRoute(key:string,visits:TimedVisit[],measured:(LegQuote|null|undefined)[],now:number):RouteQuote|undefined{
  const legs:(LegQuote|null)[]=[];
  let expires=Infinity;
  for(let i=1;i<visits.length;i++){
    const leg=measured[i-1];
    if(leg===undefined)return;
    if(leg){
      if(!Number.isInteger(leg.minutes)||leg.minutes<1||leg.minutes>1440||
        !Number.isFinite(leg.at)||leg.at>now||leg.at+roadLifetime<=now)return;
      expires=Math.min(expires,leg.at+roadLifetime);
    }
    legs.push(leg);
  }
  if(Number.isFinite(expires))return {key,ids:visits.map(v=>v.stopId),legs,expires};
}

export function usableQuote(value:RouteQuote|undefined,ids:string[],now=Date.now()){
  return !!value && now<value.expires && value.ids.length===ids.length &&
    ids.every((id,i)=>id===value.ids[i]) && value.legs.every(item=>!item||item.at<=now);
}
