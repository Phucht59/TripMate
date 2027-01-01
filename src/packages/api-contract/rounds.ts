import { z } from 'zod';
import { entityId, localClockCandidates, operationId, tripSpan } from './schemas.ts';
import { currencyCode, fitsCurrency } from './currency.ts';

const date=z.iso.date().refine(day=>day>='1900-01-01' && day<'9999-01-01');
const option=z.string().trim().min(1).max(100);
const span=z.object({start:date,end:date}).strict().refine(row=>row.start<=row.end);
const money=z.number().int().min(0).max(1_000_000_000);
export const preferences=z.object({
  choices:z.array(z.number().int().min(0).max(11)).max(12), free:z.array(span).max(12), busy:z.array(span).max(12),
  possible:z.array(span).max(12).optional(),
  affordability:z.array(z.enum(['skip','fits','high'])).min(2).max(12).optional(),
  maxDays:z.number().int().min(1).max(14), weekend:z.boolean(),
  budget:z.object({low:money,high:money}).strict().refine(row=>row.low<=row.high).nullable(),
}).strict().refine(row=>new Set(row.choices).size===row.choices.length);

// These optional estimates belong to shared proposals. The private budget in
// a member's answer is never their source. Bind by label so adding a new option
// does not move a cost or duration to another itinerary.
const comparison=z.object({
  currency:currencyCode,
  entries:z.array(z.object({
    option,minutes:z.number().int().min(1).max(14*1440).optional(),amount:z.number().min(0).max(1_000_000_000).optional(),
  }).strict().refine(item=>item.minutes!==undefined||item.amount!==undefined)).min(1).max(12),
}).strict().refine(value=>currencyCode.safeParse(value.currency).success &&
  value.entries.every(item=>item.amount===undefined||fitsCurrency(item.amount,value.currency)) &&
  new Set(value.entries.map(item=>item.option)).size===value.entries.length);

// A date poll has no departure time. Its earliest selectable date, in the
// trip's own zone, is the first day for which members need a decision.
export function voteWindow(start:string,zone:string,now:number){
  let candidates=localClockCandidates(zone,start,'00:00');
  if(candidates==='gap'){
    // Some zones skip midnight. Find the first local minute on that date,
    // without advancing the decision deadline into the next calendar day.
    let lo=1,hi=1440;
    while(lo<hi){
      const minute=Math.floor((lo+hi)/2);
      const time=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
      const options=localClockCandidates(zone,start,time);
      if(Array.isArray(options)){candidates=options;hi=minute;}
      else lo=minute+1;
    }
  }
  const boundary=Array.isArray(candidates)?Math.min(...candidates):NaN;
  const available=Number.isFinite(boundary)?Math.max(0,Math.ceil((boundary-now)/3600000)-1):0;
  return {
    hours:Math.min(720,available),
    accepts:(deadline:number|null)=>deadline!==null && deadline>now && deadline<boundary,
  };
}

export const setup=z.object({
  kind:z.enum(['destination','activity']), options:z.array(option).min(2).max(12),
  comparison:comparison.optional(),
  multiple:z.boolean(), suggestions:z.boolean(), deadline:z.number().int().positive().nullable(),
  start:date,end:date,days:z.number().int().min(1).max(14),
}).strict().refine(row=>tripSpan(row.start,row.end)>=row.days && tripSpan(row.start,row.end)<=90 &&
  new Set(row.options.map(value=>value.normalize().toLocaleLowerCase('vi'))).size===row.options.length &&
  (!row.comparison || row.comparison.entries.every(item=>row.options.includes(item.option) &&
    (item.minutes===undefined || item.minutes<=row.days*1440))));
const base={operationId,expected:entityId};
export const roundInput=z.discriminatedUnion('action',[
  z.object({...base,action:z.literal('draft'),setup}).strict(),
  z.object({...base,action:z.enum(['open','close','cancel'])}).strict(),
  z.object({...base,action:z.literal('suggest'),option}).strict(),
  z.object({...base,action:z.literal('answer'),round:entityId,answer:preferences}).strict(),
  z.object({...base,action:z.literal('finalize'),choice:z.number().int().min(0).max(11),start:date,
    reason:z.string().trim().max(300),baseRevision:z.number().int().positive()}).strict(),
]);
const selected=z.object({choice:option,start:date,end:date,reason:z.string(),createdAt:z.number().int(),revision:z.number().int()});
const candidate=z.object({start:date,end:date,available:z.number().int(),possible:z.number().int().optional(),weekend:z.boolean(),preferred:z.number().int()});
export const roundOverview=z.object({
  now:z.number().int(),version:entityId,
  round:z.object({
    id:entityId, state:z.enum(['draft','open','closed','final','cancelled']), setup,
    eligible:z.boolean(),expected:entityId, mine:preferences.nullable(), total:z.number().int(),
    priceFit:z.array(z.enum(['most','mixed','few']).nullable()).optional(),
    missing:z.array(z.string()),counts:z.array(z.number().int()),dates:z.array(candidate),result:selected.optional(),
  }).nullable(),
});
export const roundHistory=z.object({id:entityId,state:z.enum(['final','cancelled']),createdAt:z.number().int(),
  options:z.array(option),cause:z.literal('transfer').optional(),result:selected.optional()});

export type Setup=z.infer<typeof setup>;
export type Answer=z.infer<typeof preferences>;
export function rankedDates(settings:Setup, answers:Answer[]){
  const results:z.infer<typeof candidate>[]=[];
  const days=Array.from({length:tripSpan(settings.start,settings.end)},(_,i)=>
    new Date(Date.parse(settings.start)+86400000*i).toISOString().slice(0,10));
  for(let i=0;i+settings.days<=days.length;i++){
    const window=days.slice(i,i+settings.days);
    const covers=(ranges:Answer['free'],day:string)=>ranges.some(row=>row.start<=day && day<=row.end);
    const available=answers.filter(answer=>answer.maxDays>=window.length &&
      window.every(day=>covers(answer.free,day) && !covers(answer.busy,day)));
    const possible=answers.filter(answer=>answer.maxDays>=window.length && !available.includes(answer) &&
      window.every(day=>!covers(answer.busy,day) && (covers(answer.free,day)||covers(answer.possible??[],day))));
    const weekend=window.every(day=>[0,6].includes(new Date(day).getUTCDay()));
    results.push({start:window[0],end:window.at(-1)!,available:available.length,possible:possible.length,weekend,
      preferred:weekend ? available.filter(answer=>answer.weekend).length : 0});
  }
  return results.sort((a,b)=>b.available-a.available || b.preferred-a.preferred || a.start.localeCompare(b.start));
}

// Publish one coarse signal only after voting closes with the original electorate intact.
// Individual budget ranges are never consulted. A missing response is an abstention.
export function priceFit(options:string[],answers:Answer[]){
  return options.map((_,i)=>{
    const fits=answers.filter(a=>a.affordability?.[i]==='fits').length;
    const high=answers.filter(a=>a.affordability?.[i]==='high').length;
    if(Math.min(fits,high)<3)return null;
    return fits===high?'mixed' as const:fits>high?'most' as const:'few' as const;
  });
}
