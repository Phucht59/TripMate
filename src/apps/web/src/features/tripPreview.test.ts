import {expect,it} from 'vitest';
import type {TripResult} from './journey';
import {nextStop} from './tripPreview';

const date='2026-12-27';
const atNight=new Date('2026-12-27T14:35:00Z');
const plan=(...times:string[])=>({
  trip:{startDate:date,endDate:'2026-12-29',timezone:'Asia/Ho_Chi_Minh'},
  activities:times.map(time=>({date,time,title:'Visit'}))
} as TripResult);

it('distinguishes an empty day from a late return when all start times have passed',()=>{
  expect(nextStop(plan(),atNight)).toMatchObject({count:0,today:true});
  expect(nextStop(plan('08:00','16:30'),atNight)).toEqual({count:2,today:true,next:undefined});
});
it('shows the next start in local time and keeps an unscheduled stop visible',()=>{
  expect(nextStop(plan('23:00','18:00','22:00'),atNight)?.next?.time).toBe('22:00');
  expect(nextStop(plan('','12:00'),atNight)?.next?.title).toBe('Visit');
  expect(nextStop(plan('08:00'),atNight,'2026-12-28')).toMatchObject({count:0,today:false});
});
