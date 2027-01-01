import {expect,it} from 'vitest';
import type {TripEntry} from './journey';
import {nextTripForToday} from './nextTripForToday';
import {phase} from './journey';

const now=new Date('2026-12-31T18:30:00Z');
function trip(id:string, day:string|null, zone='Asia/Ho_Chi_Minh'):Extract<TripEntry,{available:true}>{
  return {id,available:true,role:'COMPANION',trip:{id,title:id,timezone:zone,state:'OPEN',
    revision:1,destination:'Đà Lạt',startDate:day,endDate:day}};
}
const past=trip('old','2026-12-24');
const tomorrow=trip('near','2027-01-02');

it('uses explicit closure across dates and keeps the pin while offering the live trip',()=>{
  for(const date of [null,'2026-12-24','2027-01-01','2027-01-02']){
    const archived=trip('archived',date);
    const before=phase(archived.trip,now);
    archived.trip.state='CLOSED';
    expect(phase(archived.trip,now)).toBe('closed');
    const list=[archived,tomorrow,trip('current','2027-01-01')];
    expect(nextTripForToday(list,'archived',now)?.title).toBe('current');
    expect(list[0]).toBe(archived);
    archived.trip.state='OPEN';
    expect(phase(archived.trip,now)).toBe(before);
  }
});

it('points at the earliest upcoming date without changing the pinned list',()=>{
  const list=Object.freeze([past,trip('later','2027-02-01'),tomorrow,trip('idea',null)]);
  expect(nextTripForToday(list,'old',now)).toEqual({
    title:'near',day:'2027-01-02',path:'/trips/near/planner?day=2027-01-02',live:false,
  });
  expect(list[0]).toBe(past);
});

it('prefers an active trip on its local day, even across a year boundary',()=>{
  const live=trip('live','2026-12-30','America/Los_Angeles');
  live.trip.endDate='2027-01-02';
  expect(nextTripForToday([past,tomorrow,live],'old',now)).toMatchObject({
    title:'live',day:'2026-12-31',path:'/trips/live/planner?day=2026-12-31',live:true,
  });
});

it('does not offer inaccessible trips, viewer access, closed trips or old stays',()=>{
  const closed=trip('closed','2027-01-01');
  closed.trip.state='CLOSED';
  expect(nextTripForToday([past,closed,{...tomorrow,role:'VIEWER'},
    {id:'revoked',available:false,personalBalance:true},trip('past','2026-11-01')],'old',now)).toBeUndefined();
});

it('requires an eligible past pin',()=>{
  expect(nextTripForToday([tomorrow],'old',now)).toBeUndefined();
  expect(nextTripForToday([{...past,role:'VIEWER'},tomorrow],'old',now)).toBeUndefined();
  expect(nextTripForToday([trip('current','2027-01-01'),tomorrow],'current',now)).toBeUndefined();
});

it('does not mix up a trip title and link when the summary id differs',()=>{
  expect(nextTripForToday([past,{...tomorrow,id:'other'}],'old',now)).toBeUndefined();
  expect(nextTripForToday([{...past,id:'other'},tomorrow],'other',now)).toBeUndefined();
});
