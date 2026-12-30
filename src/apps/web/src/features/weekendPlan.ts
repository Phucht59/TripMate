import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {hasCoordinates} from '@/lib/placeCoordinates';
import {parseMinor} from './expenseMoney';

export type Destination=CatalogPlace & {
  coordinatesSource?:string;admissionRangeVnd?:[number,number];checkedAt?:string;visitorSource?:string;admission?:string;
};
export type WeekendInput={
  from:string;start:string;end:string;people:string;budget:string;perPerson:boolean;
  taste:string;mode:string;radius:string;fare:string;room:string;meals:string;
};
export type WeekendDraft={suggested?:import('./ManualAgenda').Agenda;place:CatalogPlace;query:WeekendInput;days:number;limit:number;min:number;max:number;missing:string[]};
export type WeekendResult=WeekendDraft & {place:Destination;distance:number;saved:boolean;visited:boolean};

export function kilometers(a:[number,number],b:[number,number]){
  const rad=Math.PI/180;
  const h=Math.sin((a[0]-b[0])*rad/2)**2+
    Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((a[1]-b[1])*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}

export function compareWeekend(query:WeekendInput,places:Destination[],saved:Set<string>,history:Set<string>,language:string){
  const origin=places.find(item=>item.id===query.from);
  const days=1+(Date.parse(query.end)-Date.parse(query.start))/86400000;
  const people=Number(query.people);
  const parse=(value:string)=>value==='0'?0:parseMinor(value,0,language);
  const validAmount=(value:string)=>!value || value==='0' || parse(value)>0;
  const limit=parse(query.budget)*(query.perPerson?people:1);
  const radius=query.radius?Number(query.radius):Infinity;
  if(!origin || !hasCoordinates(origin.coordinates) || !Number.isInteger(days) || days<1 || days>366 ||
    !/^[1-9]\d?$/.test(query.people) || !limit || !query.mode ||
    query.radius && !/^[1-9]\d{0,4}$/.test(query.radius) ||
    ![query.fare,query.room,query.meals].every(validAmount))return;
  const subtotal=parse(query.fare)+parse(query.room)*(days-1)+parse(query.meals)*days*people;
  const choices:WeekendResult[]=[];
  let outside=0,expensive=0,noLocation=0;
  for(const place of places){
    if(query.taste && place.category!==query.taste)continue;
    if(!hasCoordinates(place.coordinates)){noLocation++;continue}
    const distance=kilometers(origin.coordinates,place.coordinates);
    if(distance>radius){outside++;continue}
    const admission=place.checkedAt && place.visitorSource?place.admissionRangeVnd:undefined;
    const min=subtotal+(admission?.[0]??0)*people;
    const max=subtotal+(admission?.[1]??0)*people;
    if(min>limit){expensive++;continue}
    const missing=[...(!query.fare?['Di chuyển']:[]),...(!query.room && days>1?['Lưu trú']:[]),
      ...(!query.meals?['Ăn uống']:[]),...(!admission?['Vé tham quan']:[]),'Phát sinh'];
    choices.push({place,query,days,limit,min,max,missing,distance,saved:saved.has(place.id),visited:history.has(place.id)});
  }
  // Soft ranking bands in km, not a promise of travel time or road access.
  // A saved place across the country should not displace a usable local
  // stop on a short break. Keep all options within the requested radius.
  const span=Math.min(4,days);
  const band=query.mode==='Đi bộ'?3*span:query.mode==='Xe máy'?40*span:
    query.mode==='Ô tô'?80*span:query.mode==='Xe khách'?100*span:50*span;
  const priority=(r:WeekendResult)=>Math.floor(r.distance/band);
  choices.sort((a,b)=>priority(a)-priority(b) || Number(a.max>limit)-Number(b.max>limit) ||
    Number(b.saved)-Number(a.saved) || Number(b.visited)-Number(a.visited) ||
    Number(a.place.id===origin.id)-Number(b.place.id===origin.id) ||
    a.distance-b.distance || a.place.id.localeCompare(b.place.id));
  return {origin,days,limit,choices,outside,expensive,noLocation};
}
