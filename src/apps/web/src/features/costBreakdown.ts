import {allocateExpense,currencyDigits,equalExpenseShares,type expense} from '@tripmate/api-contract/journey';
import type {z} from 'zod';
import {localDate} from './journey';

type Entry=z.infer<typeof expense>;
export type Mode='date'|'category'|'payer'|'mine';
export function breakdown(rows:Entry[],scope:Entry['visibility'],mode:Mode,uid:string,zone:string){
  const groups=new Map<string,{key:string;currency:string;amount:number}>();
  for(const row of rows){
    if(row.visibility!==scope || (scope==='private' && row.ownerUid!==uid) ||
      row.deposit==='held' || row.deposit==='returned')continue;
    const {currency}=row;
    const amount=Math.round(row.originalAmount*10**currencyDigits(currency));
    const sign=row.refundOf?-1:1;
    const add=(key:string,value:number)=>{
      const slot=JSON.stringify([key,currency]);
      const current=groups.get(slot)??{key,currency,amount:0};
      current.amount+=sign*value;
      groups.set(slot,current);
    };
    if(mode==='date')add(localDate(zone,new Date(row.createdAt)),amount);
    else if(mode==='category')add(row.category,amount);
    else if(scope==='private')add(mode==='mine'?row.category:uid,amount);
    else{
      const lines=row.allocation?allocateExpense(amount,row.allocation):null;
      if(mode==='mine'){
        const personal=(lines?.shares??equalExpenseShares(amount,row.splitWith)).find(line=>line.uid===uid);
        if(personal)add(row.category,personal.minorAmount);
      }else if(lines){
        for(const part of lines.paid)add(part.uid,part.minorAmount);
      }else add(row.payerUid??row.ownerUid,amount);
    }
  }
  return [...groups.values()].sort((a,b)=>a.key.localeCompare(b.key)||a.currency.localeCompare(b.currency));
}

export function decimalAmount(minor:number,currency:string){
  if(!Number.isSafeInteger(minor) || minor<0)throw new RangeError('invalid-amount');
  const digits=currencyDigits(currency);
  const value=String(minor).padStart(digits+1,'0');
  return digits?value.slice(0,-digits)+'.'+value.slice(-digits):value;
}
