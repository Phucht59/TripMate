import { expect, it } from 'vitest';
import { inspectSlot, localClockIssue } from '@tripmate/api-contract';

const breakfast = { id:'meal', date:'2026-12-26', time:'08:00', visit:{minutes:60} };
const lake = {...breakfast,id:'lake',time:'08:15'};
it('distinguishes overlap from an assumed transfer and skips occupied suggestions',()=>{
  const check = inspectSlot([breakfast,lake],lake);
  expect(check.overlaps).toEqual([{item:breakfast,minutes:45}]);
  expect(check.next(0)).toBe('09:00');
  expect(check.next(15)).toBe('09:15');
  expect(inspectSlot([breakfast,{...lake,id:'cafe',time:'09:05'}],lake).next(15)).toBe('10:20');
  expect(inspectSlot([{...breakfast,placeId:'a'}],{...lake,placeId:'a'}).next(15)).toBe('09:00');
});
it('treats adjacent visits, ideas, untimed stops and other dates separately',()=>{
  for (const draft of [{...lake,time:'09:00'},{...lake,time:null},{...lake,date:null},{...lake,date:'2026-12-27'}]) {
    expect(inspectSlot([breakfast],draft).overlaps).toEqual([]);
  }
  expect(inspectSlot([{time:'23:45',dayIndex:1}],{dayIndex:2,time:'00:00'}).overlaps[0].minutes).toBe(45);
  expect(inspectSlot([{...breakfast,time:'23:45'}],{time:'00:00',date:'2026-12-27'}).overlaps[0].minutes).toBe(45);
});
it('respects durations, opening windows and end of day',()=>{
  const draft={...lake,visit:{minutes:10,windows:[{open:'10:30',close:'11:00'}]}};
  expect(inspectSlot([breakfast],draft).overlaps[0].minutes).toBe(10);
  expect(inspectSlot([breakfast],draft).next(15)).toBe('10:30');
  expect(inspectSlot([breakfast],{...lake,time:'23:30'}).next(0)).toBeUndefined();
});

it('recognizes clock changes without assigning an instant to a repeated local time',()=>{
  const newYork='America/New_York';
  expect(localClockIssue(newYork,'2026-03-08','02:30')).toBe('gap');
  expect(localClockIssue(newYork,'2026-03-08','03:00')).toBeUndefined();
  expect(localClockIssue(newYork,'2026-11-01','01:30')).toBe('repeated');
  expect(localClockIssue(newYork,'2026-11-01','02:00')).toBeUndefined();
  expect(localClockIssue('Asia/Ho_Chi_Minh','2026-03-08','02:30')).toBeUndefined();
  expect(localClockIssue('Australia/Lord_Howe','2026-10-04','02:15')).toBe('gap');
  expect(localClockIssue('Australia/Lord_Howe','2026-10-04','02:30')).toBeUndefined();
  expect(localClockIssue('Pacific/Apia','2011-12-30','10:00')).toBe('gap');
  expect(localClockIssue('Asia/Kathmandu','2026-03-08','00:00')).toBeUndefined();
  expect(localClockIssue(newYork,null,'02:30')).toBeUndefined();
  expect(localClockIssue('unknown/region','2026-03-08','02:30')).toBe('unknown');
});
