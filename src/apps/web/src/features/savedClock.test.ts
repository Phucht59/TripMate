import {describe,expect,it} from 'vitest';
import {tripCreate} from '@tripmate/api-contract/journey';
import {daySlots,firstClock,stopEnd} from './savedClock';

const date='2027-01-02';
const zone='Asia/Ho_Chi_Minh';
const first={placeId:'da-lat',day:1,timing:{time:'08:15',minutes:45}};
const next={placeId:'vn-ca-phe-tung',day:1,timing:{time:'09:20',minutes:45}};
const body={operationId:'J'.repeat(20),title:'Đi dạo',destination:'Đà Lạt',timezone:zone,
  startDate:date,endDate:'2027-01-03',savedPlaceIds:[first.placeId,next.placeId],savedSchedule:[first,next]};
const ok=(fields:object)=>tripCreate.safeParse({...body,...fields}).success;

describe('timing saved places',()=>{
  it('uses the chosen buffer between visits only, preserving the last minute of a day',()=>{
    const rows=daySlots({start:'08:15',minutes:45,buffer:20},2,date,zone);
    expect(rows).toEqual([first.timing,next.timing]);
    expect(rows?.map(stopEnd)).toEqual(['09:00','10:05']);
    expect(daySlots({...firstClock,start:'23:00'},1,date,zone)?.map(stopEnd)).toEqual(['24:00']);
    expect(daySlots({...firstClock,start:'23:01'},1,date,zone)).toBeUndefined();
    expect(daySlots({...firstClock,start:'23:00'},2,date,zone)).toBeUndefined();
  });
  it('does not invent times for empty, invalid or skipped local clocks',()=>{
    for(const start of ['', '08:60','24:00','8:00','08:05:00']){
      expect(daySlots({...firstClock,start},2,date,zone)).toBeUndefined();
    }
    for(const count of [0,1.5,21])expect(daySlots(firstClock,count,date,zone)).toBeUndefined();
    for(const change of [{buffer:-1},{minutes:0},{minutes:1.2}])
      expect(daySlots({...firstClock,...change},2,date,zone)).toBeUndefined();
    for(const [d,start] of [['2027-03-14','02:30'],['2027-11-07','01:30'],['2027-03-14','01:30']])
      expect(daySlots({...firstClock,start},1,d,'America/New_York')).toBeUndefined();
    expect(daySlots(firstClock,2,date,'not-a-zone')).toBeUndefined();
  });
  it('checks all stops in itinerary order within a timed day and allows other days to stay flexible',()=>{
    expect(ok({savedSchedule:[next,first]})).toBe(true);
    expect(ok({savedPlaceIds:[next.placeId,first.placeId]})).toBe(false);
    expect(ok({savedSchedule:[first,{...next,timing:{time:'08:59',minutes:30}}]})).toBe(false);
    expect(ok({savedSchedule:[first,{...next,timing:{time:'09:00',minutes:30}}]})).toBe(true);
    expect(ok({savedSchedule:[first,{...next,timing:undefined}]})).toBe(false);
    expect(ok({savedSchedule:[first,{...next,day:2,timing:undefined}]})).toBe(true);
    expect(ok({savedSchedule:[first,{...next,day:3}]})).toBe(false);
    expect(ok({savedSchedule:[first,{...next,timing:{time:'23:50',minutes:30}}]})).toBe(false);
  });
  it('keeps older date-free requests, and requires a dated route and ordered, non-overlapping times even for post pins',()=>{
    expect(ok({startDate:null,endDate:null,savedSchedule:[first,next].map(({placeId,day})=>({placeId,day}))})).toBe(true);
    expect(ok({startDate:null,endDate:null})).toBe(false);
    expect(ok({savedPlaceIds:[...body.savedPlaceIds,first.placeId]})).toBe(false);
    expect(ok({firstLocation:'Quán nhỏ'})).toBe(false);
    const fromPost={savedPlaceIds:[],postPlaces:{postId:'travel',placeIds:body.savedPlaceIds}};
    expect(ok(fromPost)).toBe(true);
    expect(ok({...fromPost,startDate:null,endDate:null})).toBe(false);
    expect(ok({...fromPost,savedPlaceIds:body.savedPlaceIds})).toBe(false);
    expect(ok({...fromPost,postPlaces:{...fromPost.postPlaces,placeIds:[next.placeId,first.placeId]}})).toBe(false);
    expect(ok({...fromPost,savedSchedule:[first,{...next,timing:{time:'08:30',minutes:30}}]})).toBe(false);
  });
});
