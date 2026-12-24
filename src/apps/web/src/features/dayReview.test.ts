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

it('distinguishes eight tight stops from eight stops with a usable break',()=>{
  const rows=Array.from({length:8},(_,i)=>({
    time:String(8+Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00'),
    id:String(i),date:null,placeId:null,visit:{minutes:30},
  }));
  const zone='Asia/Ho_Chi_Minh';
  const tight=reviewDay(rows,zone,new Map());
  expect(tight).toMatchObject({active:240,unknown:7,dense:true,buffer:0,measuredGaps:0,missingWindows:8});
  const roads=new Map(rows.slice(1).map(row=>[row.id,600]));
  const spaced=rows.map((row,i)=>({...row,time:String(8+i).padStart(2,'0')+':00'}));
  expect(reviewDay(spaced,zone,roads)).toMatchObject({drive:70,buffer:140,longestBreak:20,dense:true});
  spaced[7].time='16:00';
  expect(reviewDay(spaced,zone,roads)).toMatchObject({buffer:200,longestBreak:80,dense:false});
});
it('does not count missing travel legs or overlapping visits as spare time',()=>{
  const rows=['08:00','08:20','10:00','11:00'].map((time,i)=>({
    id:String(i),time,date:null,placeId:i>=2?'cafe':null,visit:{minutes:i===0?120:30},
  }));
  expect(reviewDay(rows,'Asia/Ho_Chi_Minh',new Map([['1',300]])))
    .toMatchObject({unknown:1,drive:5,measuredGaps:1,buffer:30,longestBreak:30});
});
