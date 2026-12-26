import {z} from 'zod';
import {entityId,localClockValue,maxTripDays,minuteOfDay} from './schemas.ts';

export const transferModes=['unknown','coach','flight','train','car','motorcycle','boat','other'] as const;
export const transfer=z.object({
  from:entityId,mode:z.enum(transferModes),booked:z.boolean(),
  day:z.number().int().min(1).max(maxTripDays),
  time:z.iso.time({precision:-1}).optional(),
  minutes:z.number().int().min(1).max(1440).optional(),
}).strict().refine(value=>!value.booked || value.mode!=='unknown');
export type Transfer=z.infer<typeof transfer>;

function dateAt(start:string,day:number) {
  const date=new Date(start);
  date.setUTCDate(date.getUTCDate()+day-1);
  return date.toISOString().slice(0,10);
}

// A missing time is unknown. Only the traveler's own times can prove a conflict.
export function transferIssue(value:Transfer,fromDay:number,toDay:number,start:string|null,zone:string){
  if(value.day<fromDay || value.day>toDay)return 'day';
  if(!value.time)return;
  if(!start){
    if(value.minutes && minuteOfDay(value.time)+value.minutes >= (toDay-value.day+1)*1440)return 'late';
    return;
  }
  const depart=localClockValue(zone,dateAt(start,value.day),value.time);
  if(typeof depart!=='number')return 'clock';
  if(!value.minutes)return;
  const arrive=new Date(depart+value.minutes*60000);
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
    .formatToParts(arrive).map(part=>[part.type,part.value]));
  if([parts.year.padStart(4,'0'),parts.month,parts.day].join('-')>dateAt(start,toDay))return 'late';
}
