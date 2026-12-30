import {fitsVisit,localClockValue,minuteOfDay,type VisitPlan} from '@tripmate/api-contract';
import {currencyDigits,type expensesOverview} from '@tripmate/api-contract/journey';
import type {z} from 'zod';
import {clock} from './visitTiming';

export const reviewEnabled=(import.meta.env.MODE==='device-review' || import.meta.env.VITE_TRIPMATE_DISC==='smart') && import.meta.env.VITE_TRIPMATE_DAY_REVIEW!=='off';
export const templates={
  checkin:'Nhận phòng',checkout:'Trả phòng',ticket:'Vé theo giờ',
  departure:'Có mặt trước giờ đi',meal:'Bữa ăn',rest:'Nghỉ giữa ngày'
};
export type Template=keyof typeof templates;

// Produce plain visit windows so older calendars can still apply the same limits.
// 24:00 is not a valid wall clock in this contract. Never clip a ticket or wrap to yesterday.
export function appointment(kind:Template,start:string,until:string,lead:string,minutes:number){
  if(!start || !Number.isInteger(minutes) || minutes<1)return;
  const at=minuteOfDay(start);
  let first=at,last=at+minutes;
  if(kind==='checkin')last=1439;
  if(kind==='checkout'){first=0;last=at;}
  if(kind==='departure'){
    if(!/^[1-9]\d{0,3}$/.test(lead) || Number(lead)>minutes)return;
    first=at-Number(lead);
    last=first+minutes;
  }
  if(kind==='meal' || kind==='rest'){
    if(!until)return;
    last=minuteOfDay(until);
  }
  if(first<0 || last>1439 || last-first<minutes || !Number.isFinite(first+last))return;
  return {open:clock(first),close:clock(last)};
}

type Item={id:string;time:string|null;visit?:VisitPlan;placeId:string|null;date:string|null;coordinates?:[number,number]};
export function reviewDay<T extends Item>(rows:readonly T[],zone:string,roads:ReadonlyMap<string,number>){
  const certain:{item:T;label:string}[]=[];
  const estimates:{item:T;short:number}[]=[];
  let buffer=0,longestBreak=0,measuredGaps=0,missingWindows=0,occupiedUntil=-Infinity;
  let unknown=0,active=0,drive=0,untimed=0,defaults=0;
  for(const [i,item] of rows.entries()){
    if(!item.visit)defaults++;
    if(!item.visit?.windows)missingWindows++;
    const length=item.visit?.minutes??60;
    active+=length;
    const at=item.time?minuteOfDay(item.time):undefined;
    if(at===undefined)untimed++;
    const closed=item.visit?.windows?.length===0;
    if(closed)certain.push({item,label:'Đóng cả ngày'});
    else if(at!==undefined && !fitsVisit(at,item.visit) && item.visit?.windows)
      certain.push({item,label:'Ngoài khung giờ đã nhập'});
    const start=item.time?(item.date?localClockValue(zone,item.date,item.time):minuteOfDay(item.time)*60000):undefined;
    const priorEnd=occupiedUntil;
    if(typeof start==='number')occupiedUntil=Math.max(occupiedUntil,start+length*60000);
    const previous=rows[i-1];
    if(!previous)continue;
    const same=(item.placeId && item.placeId===previous.placeId) ||
      (item.coordinates && String(item.coordinates)===String(previous.coordinates));
    const seconds=same?0:roads.get(item.id);
    if(seconds===undefined){unknown++;continue;}
    const leg=Math.ceil(seconds/60);
    drive+=leg;
    if(typeof start!=='number' || !previous.time || !Number.isFinite(priorEnd))continue;
    // Carry the end of a longer overlapping activity past shorter ones.
    const gap=(start-priorEnd)/60000;
    if(gap<0)continue;
    measuredGaps++;
    if(gap<leg)estimates.push({item,short:leg-gap});
    const available=Math.max(0,gap-leg);
    buffer+=available;
    longestBreak=Math.max(longestBreak,available);
  }
  const heavy=active+drive>=600;
  const tight=rows.length>=8 && (longestBreak<30 || unknown>0 || untimed>0);
  return {certain,estimates,active,drive,defaults,unknown,untimed,buffer,longestBreak,measuredGaps,missingWindows,heavy,tight,dense:heavy||tight};
}

export function budgetStatus<T extends Pick<z.infer<typeof expensesOverview>,'budget'|'sharedActual'>>(finance?:T){
  const budget=finance?.budget,totals=finance?.sharedActual;
  if(!budget || !totals)return;
  const {currency,amount}=budget;
  const limit=Math.round(amount*10**currencyDigits(currency));
  return {currency,remaining:limit-(totals[currency]??0),other:Object.keys(totals).some(c=>c!==currency && totals[c]>0)};
}
