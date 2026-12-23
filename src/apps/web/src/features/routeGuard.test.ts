import {it,expect} from 'vitest';
import {routeIssue} from '@tripmate/api-contract';
import {feasibleOrder,timeline} from './visitTiming';
const zone='Asia/Ho_Chi_Minh';
const date='2026-12-26';
it('validates the minutes per leg and enough time to travel to the following day',()=>{
  const stops=['20:00','21:15'].map(time=>({date,time}));
  const exit={date:'2026-12-27',time:'00:00'};
  expect(routeIssue(zone,stops,[15,105],exit)).toBeUndefined();
  expect(routeIssue(zone,stops,[16,105],exit)).toEqual({index:1,reason:'travel'});
  expect(routeIssue(zone,stops,[15,106],exit)).toEqual({index:2,reason:'travel'});
  expect(routeIssue(zone,stops,[15],exit)?.reason).toBe('count');
  expect(routeIssue(zone,stops,[15,200],{...exit,time:null})).toBeUndefined();
  expect(routeIssue(zone,[{date,time:'09:00'}],[])).toBeUndefined();
  expect(routeIssue(zone,[{date,time:'09:00'},{date,time:'10:00'}],[0])).toBeUndefined();
});
it('refuses a clock gap, a repeated time or a clock change during an appointment',()=>{
  const ny='America/New_York';
  for(const [date,time] of [['2026-11-01','01:30'],['2026-03-08','02:30'],['2026-03-08','01:30']])
    expect(routeIssue(ny,[{date,time}],[])?.reason).toBe('clock');
  expect(routeIssue(ny,[{date:'2026-03-07',time:'23:00'}],[121],{date:'2026-03-08',time:'03:00'})?.reason).toBe('travel');
});
it('distinguishes fixed visit positions from fixed times',()=>{
  const slots=['08:00','08:15','12:00'].map((time,i)=>({time,stopId:String(i)}));
  const fixed=new Set([1,2]);
  expect(feasibleOrder(slots,()=>900,false,fixed,new Set())).toEqual([0,1,2]);
  expect(feasibleOrder(slots,()=>900,false,fixed,new Set([1]))).toBeUndefined();
  expect(timeline(slots,[900,900],new Set(['0','1'])).failed).toBe(1);
});
it('checks even a nested late visit on the previous day and accepts an exact boundary',()=>{
  const prior=[{date,time:'23:00',visit:{minutes:110}},{date,time:'23:45',visit:{minutes:10}},{date,time:null}];
  const today=(time:string)=>routeIssue(zone,[{date:'2026-12-27',time}],[],undefined,prior);
  expect(today('00:49')?.reason).toBe('overnight');
  expect(today('00:50')).toBeUndefined();
});
