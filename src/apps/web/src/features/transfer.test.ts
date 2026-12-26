import {expect,it} from 'vitest';
import {transferIssue,tripCreate,type Transfer} from '@tripmate/api-contract/journey';
const zone='Asia/Ho_Chi_Minh';
const leg:Transfer={mode:'coach',day:1,from:'da-lat',booked:true,time:'23:00',minutes:120};
const create={
  operationId:'testtransfer20261226',timezone:zone,title:'Bên hồ',destination:'Đà Lạt – Hạ Long',
  startDate:null,endDate:null,savedPlaceIds:['da-lat','vn-bao-tang-quang-ninh'],
};
const scheduled=(transfer:Transfer)=>[{day:1,placeId:'da-lat'},{day:2,placeId:'vn-bao-tang-quang-ninh',transfer}];
it('accepts old unscheduled trips and a confirmed overnight journey',()=>{
  expect(tripCreate.safeParse(create).success).toBe(true);
  expect(tripCreate.safeParse({...create,savedSchedule:scheduled(leg)}).success).toBe(true);
});
it.each([{day:3},{day:0},{minutes:0},{minutes:1441},{mode:'unknown'},{from:'hoi-an'},{time:'23:77'},{ticketNumber:'invalid'}])('rejects inconsistent or extraneous transfer data %o',override=>{
  expect(tripCreate.safeParse({...create,savedSchedule:scheduled({...leg,...override} as Transfer)}).success).toBe(false);
});
it('does not estimate missing times or mistake a date change for a conflict',()=>{
  expect(transferIssue({...leg,time:undefined},1,1,null,zone)).toBeUndefined();
  expect(transferIssue(leg,1,1,null,zone)).toBe('late');
  expect(transferIssue(leg,1,2,'2026-12-31',zone)).toBeUndefined();
  expect(transferIssue(leg,1,1,'2026-12-31',zone)).toBe('late');
  expect(transferIssue({...leg,minutes:60},1,1,'2026-12-31',zone)).toBe('late');
});
it('uses actual elapsed time through clock changes',()=>{
  const la='America/Los_Angeles';
  expect(transferIssue({...leg,time:'02:30'},1,1,'2026-03-08',la)).toBe('clock');
  expect(transferIssue({...leg,time:'01:30'},1,1,'2026-11-01',la)).toBe('clock');
  expect(transferIssue({...leg,time:'00:30',minutes:1380},1,1,'2026-03-08',la)).toBe('late');
});
