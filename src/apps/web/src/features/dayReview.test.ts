import {expect,it} from 'vitest';
import {fitsVisit,inspectSlot,visitPlan} from '@tripmate/api-contract';
import {appointment,budgetStatus,reviewDay} from './dayReview';

it('fits check-in, check-out, meals, breaks and timed tickets entirely inside the requested interval',()=>{
  const stay=(kind:Parameters<typeof appointment>[0])=>visitPlan.parse({minutes:45,windows:[appointment(kind,'14:00','15:00','',45)]});
  expect(fitsVisit(839,stay('checkin'))).toBe(false);
  expect(fitsVisit(840,stay('checkin'))).toBe(true);
  expect(fitsVisit(795,stay('checkout'))).toBe(true);
  expect(fitsVisit(796,stay('checkout'))).toBe(false);
  for(const key of ['meal','rest'] as const){
    expect(fitsVisit(855,stay(key))).toBe(true);
    expect(fitsVisit(856,stay(key))).toBe(false);
  }
  expect(fitsVisit(840,stay('ticket'))).toBe(true);
  expect(fitsVisit(841,stay('ticket'))).toBe(false);
  expect(appointment('ticket','23:50','','',20)).toBeUndefined();
});
it('keeps arrival before departure in local time and avoids recommending a taken slot',()=>{
  const w=appointment('departure','09:00','','30',60)!;
  expect(w).toEqual({open:'08:30',close:'09:30'});
  const visit={minutes:60,windows:[w]};
  expect(inspectSlot([],{dayIndex:1,time:'08:00',visit}).next(0)).toBe('08:30');
  expect(inspectSlot([{dayIndex:1,time:'08:45'}],{dayIndex:1,time:'08:00',visit}).next(0)).toBeUndefined();
  for(const lead of ['0','-1','1.2','90',' 5'])expect(appointment('departure','09:00','',lead,60)).toBeUndefined();
  expect(appointment('departure','00:15','','30',60)).toBeUndefined();
});
it('separates closed places and invalid hours from travel estimates and missing legs',()=>{
  const rows=['08:00','09:10','10:00','11:00',null].map((time,i)=>({
    time,id:String(i),placeId:i<2?null:'lake',date:null,
    visit:i===2?{minutes:60,windows:[]}:i===3?{minutes:420,windows:[{open:'11:00',close:'17:30'}]}:undefined
  }));
  const r=reviewDay(rows,'Asia/Ho_Chi_Minh',new Map([['1',901]]));
  expect(r.certain.map(x=>x.item.id)).toEqual(['2','3']);
  expect(r.estimates.map(x=>x.short)).toEqual([6]);
  expect(r).toMatchObject({unknown:1,untimed:1,defaults:3,active:660,drive:16,dense:true});
});
it('compares only shared totals in matching minor units and never merges foreign spending',()=>{
  expect(budgetStatus()).toBeUndefined();
  expect(budgetStatus({members:[],canManage:false,split:[],actual:{USD:11000},budget:{currency:'USD',amount:100},sharedActual:{USD:10010,VND:10000}}))
    .toEqual({remaining:-10,currency:'USD',other:true});
});
