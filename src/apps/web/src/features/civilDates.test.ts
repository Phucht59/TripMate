import { expect, it } from 'vitest';
import { calendarDays, shiftDate, weekendRange } from './civilDates';
import { localDate } from './journey';

it.each(['2026-12-21', '2026-12-25', '2026-12-26', '2026-12-27'])('separates this and next weekend for %s', day => {
  expect(weekendRange(day,0)).toEqual({start:'2026-12-26',end:'2026-12-27'});
  expect(weekendRange(day,1)).toEqual({start:'2027-01-02',end:'2027-01-03'});
});
it('uses the trip day across the date line and week boundary',()=>{
  const clock=new Date('2026-12-27T17:30:00Z');
  expect(weekendRange(localDate('Asia/Ho_Chi_Minh',clock),0).start).toBe('2027-01-02');
  expect(weekendRange(localDate('America/Los_Angeles',clock),0).start).toBe('2026-12-26');
});
it.each([['2028-02-28','2028-02-29'],['2028-02-29','2028-03-01'],
  ['2026-03-08','2026-03-09'],['2026-11-01','2026-11-02'],['2026-12-31','2027-01-01']])('steps on the calendar from %s to %s',(start,end)=>{
  expect(shiftDate(start,1)).toBe(end);
  expect(shiftDate(end,-1)).toBe(start);
  expect(calendarDays({start,end})).toBe(2);
});
it('distinguishes a single day from open or inverted dates',()=>{
  const start='2026-12-31';
  expect(calendarDays({start,end:start})).toBe(1);
  expect(calendarDays({start,end:''})).toBe(0);
  expect(calendarDays({start,end:'2026-12-30'})).toBe(0);
});
