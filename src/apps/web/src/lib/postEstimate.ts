import { z } from 'zod';
import { postEstimate } from '@tripmate/api-contract/social';
import { currencyDigits } from '@tripmate/api-contract/journey';

export const currencies=Intl.supportedValuesOf('currency');
export type Estimate=z.infer<typeof postEstimate>;
const field=z.string().max(18);
const draftSchema=z.object({
  min:field,max:field,people:field,days:field,currency:z.string().refine(code=>currencies.includes(code)),
  scope:z.enum(['trip','person']),
}).strict();
export type CostDraft=z.infer<typeof draftSchema>;
export function emptyCost():CostDraft {
  return {min:'',max:'',people:'',days:'',scope:'trip',currency:'VND'};
}
export function costDraftFor(value?:Estimate):CostDraft|undefined{
  if(value)return {...value,min:String(value.min),max:String(value.max),days:String(value.days),people:String(value.people)};
}
export function restoreCost(value:unknown){
  return draftSchema.safeParse(value).data;
}
export function readEstimate(value?:CostDraft){
  const fields=restoreCost(value);
  if(!fields || !/^\d+$/.test(fields.days) || !/^\d+$/.test(fields.people))return;
  const digits=currencyDigits(fields.currency);
  function amount(text:string){
    const match=/^\d+(?:[.,](\d+))?$/.exec(text);
    if(!match || (match[1]?.length??0)>digits)return NaN;
    return Number(text.replace(',','.'));
  }
  return postEstimate.safeParse({...fields,min:amount(fields.min),max:amount(fields.max),
    days:Number(fields.days),people:Number(fields.people)}).data;
}
