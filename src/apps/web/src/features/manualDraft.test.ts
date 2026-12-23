import {it,expect} from 'vitest';
import {draftIssue,tripCreate} from '@tripmate/api-contract/journey';

const agenda=[{day:1,time:'10:00',minutes:60},{day:1,time:'11:00',minutes:60,title:'Cà phê'}];
const base={firstPlaceId:'da-lat',startDate:'2026-12-26',endDate:'2026-12-28',timezone:'Asia/Ho_Chi_Minh',
  savedPlaceIds:[],operationId:'12345678901234567890',title:'Cuối tuần',destination:'Đà Lạt'};
it('retains plain catalog drafts while rejecting unexpected sources and private fields in a timed draft',()=>{
  const accepts=(patch:object)=>tripCreate.safeParse({...base,agenda,...patch}).success;
  expect(accepts({agenda:undefined})).toBe(true);
  expect(accepts({})).toBe(true);
  for(const patch of [{agenda:[]},{savedPlaceIds:['da-lat']},{placeOrigin:{postId:'test'}},{firstPlaceId:undefined},
    {startDate:null,endDate:null},{agenda:[{...agenda[0],title:'New title'}]},{agenda:[agenda[0],{...agenda[1],budget:5000}]}])
    expect(accepts(patch)).toBe(false);
});
it('validates local clock, calendar and ordering before creating a timed draft',()=>{
  const error=(fields:object)=>draftIssue([agenda[0],{...agenda[1],...fields}],base.startDate,base.endDate,base.timezone);
  expect(error({})).toBeUndefined();
  expect(error({day:4})).toBe('days');
  expect(error({time:'10:59'})).toBe('overlap');
  expect(error({time:'23:01'})).toBe('clock');
  expect(error({title:'  '})).toBe('fields');
  expect(draftIssue([{day:1,time:'02:30',minutes:15}],'2026-03-08','2026-03-08','America/New_York')).toBe('clock');
});
