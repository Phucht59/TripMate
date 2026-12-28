import {expect,it} from 'vitest';
import {todaySummary,occupiedDraft} from './dailySummary';
import type {PostDraft} from '@/state/workspace';

const night=Date.parse('2027-06-04T16:05:00Z');
function entry(stopId:string,visitedAt=night,tripId='trip'){
  return {id:'visit-'+stopId,stopId,tripId,title:stopId,placeId:stopId,visitedAt,
    note:'private journal notes',mediaIds:['privatePhoto'],privatePin:[1.1,4.6]};
}

it('summarizes verified check-ins using the trip clock, in time order, without private metadata',()=>{
  const entries=[entry('Museum',night+300_000),entry('Station'),entry('Station'),
    entry('Yesterday',night-600_000),entry('Other',night,'other'),entry('Undone')];
  const result=todaySummary(entries,new Set(['Museum','Station','Yesterday','Other']),'trip','2027-06-05','Asia/Singapore',false);
  expect(result.body).toBe('Nhật ký · 05/06/2027\n\nStation → Museum');
  expect(result.stops.map(s=>s.id)).toEqual(['visit-Station','visit-Museum']);
  expect(todaysEnglish(entries)).toBe('Travel diary · 05/06/2027\n\nMuseum');
});
const todaysEnglish=(entries:ReturnType<typeof entry>[])=>todaySummary(entries,new Set(['Museum']),'trip','2027-06-05','Asia/Singapore',true).body;

it('keeps the draft empty if the server no longer returns any eligible stops',()=>{
  expect(todaysEnglish([entry('Undo')])).toBe('');
  expect(todaysEnglish([])).toBe('');
});

it('bounds journal drafts by the composer limit without truncating a place mid-word',()=>{
  const list=Array.from({length:50},(_,i)=>entry('A'.repeat(90)+i));
  const result=todaySummary(list,new Set(list.map(v=>v.stopId)),'trip','2027-06-05','Asia/Singapore',true);
  expect(result.stops).toHaveLength(50);
  expect(result.body.length).toBeLessThanOrEqual(4000);
  expect(result.body.endsWith(' …')).toBe(true);
});

it('keeps a pending photo, an existing text draft and an in-flight write out of the replace path',()=>{
  const empty={kind:'status',files:[],placeIds:[]} as unknown as PostDraft;
  expect(occupiedDraft(empty)).toBe(false);
  expect(occupiedDraft()).toBe(false);
  for(const value of [{body:'Existing'},{files:[{} as File]},{operationId:'pending'},{kind:'photo' as const},
    {baseKey:'saved'},{placeIds:['lake']}])expect(occupiedDraft({...empty,...value})).toBe(true);
});
