import {z} from 'zod';
import {currencyCode,currencyDigits,fitsCurrency} from './currency.ts';
import {entityId,localClockValue} from './schemas.ts';

const money=z.number().nonnegative().max(1_000_000_000);
const installment=z.object({due:z.iso.date(),amount:money.positive()}).strict();
export const bookingAmounts=z.object({
  currency:currencyCode,total:money.positive(),deposit:money,refunded:money,
  installments:z.array(installment).max(12),
}).strict().refine(value=>{
  if(!currencyCode.safeParse(value.currency).success)return false;
  const {total,deposit,refunded,installments}=value;
  const scale=10**currencyDigits(value.currency);
  return [total,deposit,refunded,...installments.map(item=>item.amount)].every(n=>fitsCurrency(n,value.currency)) &&
    refunded<=deposit && Math.round(deposit*scale)+installments.reduce((sum,row)=>sum+Math.round(row.amount*scale),0)<=Math.round(total*scale) &&
    installments.every((item,i)=>!i || installments[i-1].due<=item.due);
});
const wallTime=z.iso.datetime({local:true,precision:-1}).refine(value=>value.length===16);
export const reservation=z.object({
  kind:z.enum(['hotel','flight','transport','restaurant','admission','other']),
  state:z.enum(['planned','booked','confirmed','cancelled','refundPending','partialRefund','refunded']),
  manager:z.string().trim().max(80),stopIds:z.array(entityId).max(32),
  zone:z.string().min(1).max(80).refine(zone=>{try{new Intl.DateTimeFormat('en',{timeZone:zone});return true}catch{return false}}),
  start:wallTime.optional(),end:wallTime.optional(),amounts:bookingAmounts.optional(),
}).strict().refine(value=>{
  const {zone,start,end,stopIds,amounts,state}=value;
  const time=(s:string)=>localClockValue(zone,s.slice(0,10),s.slice(11));
  if(new Set(stopIds).size!==stopIds.length || (start && typeof time(start)!=='number') ||
    (end && (typeof time(end)!=='number' || !start || end<=start)))return false;
  if(!amounts)return state!=='partialRefund' && state!=='refunded';
  const {deposit,refunded}=amounts;
  if(state==='refunded')return deposit>0 && refunded===deposit;
  if(state==='partialRefund')return refunded>0 && refunded<deposit;
  return !refunded;
});
export type Reservation=z.infer<typeof reservation>;
