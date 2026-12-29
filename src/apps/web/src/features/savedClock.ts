import {savedTimesFit,type SavedTiming} from '@tripmate/api-contract/journey';

export type DayClock={start:string; minutes:number; buffer:number};
export const firstClock:DayClock={start:'08:00',minutes:60,buffer:15};

export function clockText(value:number) {
  return String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
}

export function daySlots(settings:DayClock,count:number,date:string,zone:string):SavedTiming[]|undefined{
  const {start,minutes,buffer}=settings;
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !Number.isInteger(minutes) || minutes<1 ||
    !Number.isInteger(buffer) || buffer<0 || !Number.isInteger(count) || count<1 || count>20)return;
  const first=Number(start.slice(0,2))*60+Number(start.slice(3));
  if(first+count*minutes+(count-1)*buffer>1440)return;
  const slots=Array.from({length:count},(_,i)=>({time:clockText(first+i*(minutes+buffer)),minutes}));
  return savedTimesFit(slots,date,zone)?slots:undefined;
}
export function stopEnd(slot:SavedTiming){
  return clockText(Number(slot.time.slice(0,2))*60+Number(slot.time.slice(3))+slot.minutes);
}
