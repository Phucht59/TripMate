import {maxTripDays} from '@tripmate/api-contract';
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
export type EstimateKey='min'|'max'|'days'|'people';
function amount(text:string,currency:string){
  const match=/^\d+(?:[.,](\d+))?$/.exec(text);
  if(!match || (match[1]?.length??0)>currencyDigits(currency))return NaN;
  return Number(text.replace(',','.'));
}
export function checkEstimate(value:CostDraft){
  const {currency}=value;
  const min=amount(value.min,currency), max=amount(value.max,currency);
  const errors:Partial<Record<EstimateKey,string>>={};
  for(const key of ['min','max','days','people'] as const){
    const text=value[key];
    if(!text){errors[key]='Điền ô này.';continue}
    if(key==='people'||key==='days'){
      if(!/^\d+$/.test(text)||Number(text)<1||Number(text)>(key==='days'?maxTripDays:10000))
        errors[key]=key==='days'?'Nhập từ 1 đến 366 ngày.':'Nhập từ 1 đến 10.000 người.';
    }else{
      const n=key==='min'?min:max;
      if(!Number.isFinite(n))errors[key]=currency==='VND'?'Nhập số nguyên, ví dụ 500.000.':'Kiểm tra dấu thập phân và loại tiền.';
      else if(n>1_000_000_000)errors[key]='Số tiền vượt giới hạn 1 tỷ.';
      else if(key==='max'&&!n)errors[key]='Số tiền phải lớn hơn 0.';
    }
  }
  const reversed=!errors.min && !errors.max && min>max;
  if(reversed)errors.max='Số tiền ở ô “Đến” cần lớn hơn hoặc bằng ô “Từ”.';
  const estimate=postEstimate.safeParse({...value,min,max,days:Number(value.days),people:Number(value.people)}).data;
  return {errors,reversed,estimate:Object.keys(errors).length?undefined:estimate};
}
export function readEstimate(value?:CostDraft){
  const fields=restoreCost(value);
  return fields && checkEstimate(fields).estimate;
}
