import {circuits,type Stop} from './cityPlans';

export const maxOutingStops=5;
export const dayCities=circuits.filter(c=>!c.mode && c.days[0]?.length>=2 && c.days[0].every(s=>s[4]));
export function dayStops(key:string){
  return dayCities.find(c=>c.key===key)?.days.flat().filter(s=>s[4])??[];
}
export function initialOuting(picks?: { order: string[]; extra?: string }) {
  const city = picks?.extra;
  if (city && picks && dayPlan(city, picks.order)) return { city, ids: picks.order, edited: true };
  return { city: 'dalat', ids: dayStops('dalat').slice(0, 2).map(s => s[4]!), edited: false };
}
// Rehydrate only trusted itinerary stops. Browser navigation state contributes IDs, never copy or times.
export function dayPlan(key:string|null,ids:unknown){
  const area=dayCities.find(c=>c.key===key);
  if(!area || !Array.isArray(ids) || ids.length<1 || ids.length>maxOutingStops || new Set(ids).size!==ids.length)return;
  const choices=dayStops(area.key);
  let minutes=480;
  const stops:Stop[]=[];
  for(const id of ids){
    const found=choices.find(s=>s[4]===id);
    if(!found)return;
    const time=[Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
    const length=Math.min(found[2],60);
    stops.push([1,time,length,found[3],found[4]]);
    minutes+=length+30;
  }
  return {key:area.key,city:area.city,name:'Một buổi đi chơi',pin:stops[0][4],stops,places:stops.map(s=>s[4]!),source:'',topics:[],note:''};
}
