import { inspectSlot, minuteOfDay } from '@tripmate/api-contract';
import { guideStops, selectGuideStops, type copyPreview } from '@tripmate/api-contract/social';
import type { z } from 'zod';

export const copyModes={walk:'Đi bộ',bike:'Xe đạp',motorbike:'Xe máy',car:'Ô tô',transit:'Công cộng'};
export function dayAfter(start:string,offset:number){
  if(!start || !/^\d{4}-\d\d-\d\d$/.test(start))return '';
  const value=Date.parse(start)+offset*86400000;
  if(!Number.isFinite(value))return '';
  const date=new Date(value).toISOString();
  return date.startsWith('+')?'':date.slice(0,10);
}
export function previewPlan(source:z.infer<typeof copyPreview>,positions:number[]|undefined,date:string){
  const facts=new Map(source.facts?.map(place=>[place.id,place]));
  const all=guideStops(source.itinerary,id=>facts.get(id)?.name ?? id);
  const plan=selectGuideStops(all,source.itinerary.length,positions);
  const slots=plan?.stops.map(stop=>({...stop,id:String(stop.position)})) ?? [];
  const selected=new Map(slots.map(slot=>[slot.position,slot]));
  const groups=source.itinerary.map(({label},day)=>{
    const stops=all.filter(stop=>stop.day===day).map(stop=>{
      const slot=selected.get(stop.position);
      const place=stop.placeId ? facts.get(stop.placeId) : undefined;
      const range=place?.hours?.match(/^(\d\d:\d\d)\s*[–-]\s*(\d\d:\d\d)$/);
      const outside=!!(range && stop.time && (stop.time<range[1] || minuteOfDay(stop.time)+60>minuteOfDay(range[2])));
      const clash=slot ? Math.max(0,...inspectSlot(slots,slot).overlaps.map(hit=>hit.minutes)) : 0;
      const index=slot?.dayIndex;
      return {...stop,place,outside,clash,index,unavailable:!!stop.placeId && !place};
    });
    const index=stops.find(stop=>stop.index)?.index;
    return {label,day,stops,index,date:index ? dayAfter(date,index-1) : ''};
  });
  const unavailable=slots.filter(s=>s.placeId && !facts.has(s.placeId)).length;
  return {groups,all,unavailable,days:plan?.days ?? 0,count:slots.length,missing:slots.filter(s=>!s.placeId || !facts.get(s.placeId)?.located).length};
}
