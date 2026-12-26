import {inspectSlot, minuteOfDay, localClockValue, type VisitPlan} from '@tripmate/api-contract';

type DateChoice={date:string|null;dayIndex:number|null;placeId?:string;visit?:VisitPlan};
type Appointment={time:string|null;date?:string|null;dayIndex?:number|null;visit?:VisitPlan;placeId?:string|null};

// Preview, never a schedule mutation. Use the same interval solver as the
// collision warning and leave 15 minutes at both ends when the place differs.
export function availableTimes(items:readonly Appointment[],draft:DateChoice,zone:string,now?:Date) {
  if(!draft.date && (!Number.isInteger(draft.dayIndex) || !draft.dayIndex || draft.dayIndex<1))return [];
  if(draft.date && !Number.isFinite(Date.parse(draft.date)))return [];
  const options:string[]=[];
  for(const time of ['08:00','13:30','18:00']){
    const at=inspectSlot(items,{...draft,time},zone).next(15);
    if(!at || at>'21:00')continue;
    if(now && draft.date){
      const instant=localClockValue(zone,draft.date,at);
      if(typeof instant!=='number' || instant<=now.getTime())continue;
    }
    // Don't offer near-identical times when an earlier period is already full.
    if(!options.length || minuteOfDay(at)-minuteOfDay(options.at(-1)!)>=60)options.push(at);
  }
  return options;
}
