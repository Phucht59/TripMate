import {inProgress} from '@tripmate/api-contract';
import {expect,it} from 'vitest';
import {todayPhase,leaveAt} from './todayTiming';

const zone='Asia/Ho_Chi_Minh';
const stop={date:'2026-12-26',time:'08:00'};
it('does not infer a departure from midnight, and handles the exact 24 hour boundary',()=>{
  const stage=(today:string,now:string,first?:typeof stop)=>todayPhase(today,Date.parse(today+'T'+now+':00+07:00'),zone,stop.date,'2026-12-27',first);
  expect(stage('2026-12-18','09:00',stop)).toBe('upcoming');
  expect(stage('2026-12-19','00:00',stop)).toBe('week');
  expect(stage('2026-12-25','07:59',stop)).toBe('week');
  expect(stage('2026-12-25','08:00',stop)).toBe('tomorrow');
  expect(stage('2026-12-25','18:00')).toBe('week');
  expect(stage('2026-12-26','07:00',stop)).toBe('active');
  expect(stage('2026-12-28','00:00',stop)).toBe('returned');
  expect(stage('2027-01-26','00:00',stop)).toBe('later');
});
it('computes only explicit travel times, including crossing midnight and DST',()=>{
  expect(leaveAt(zone,stop,'15')?.time).toBe('07:45');
  expect(leaveAt(zone,{...stop,time:'00:10'},'20')).toMatchObject({date:'2026-12-25',time:'23:50'});
  for(const invalid of ['','-1','15p','0.5','721'])expect(leaveAt(zone,stop,invalid)).toBeUndefined();
  const ny='America/New_York';
  expect(leaveAt(ny,{date:'2026-03-08',time:'03:10'},'20')?.time).toBe('01:50');
  expect(leaveAt(ny,{date:'2026-11-01',time:'01:30'},'10')).toBeUndefined();
  expect(leaveAt(ny,{date:'2026-11-01',time:'02:10'},'20')).toBeUndefined();
});

it('keeps an overnight activity only through its declared duration in the trip zone',()=>{
  const late={date:'2026-12-25',time:'23:30',visit:{minutes:60}};
  const at=Date.parse('2026-12-26T00:15:00+07:00');
  expect(inProgress(late,zone,at)).toBe(true);
  expect(inProgress(late,'Asia/Tokyo',at)).toBe(false);
  expect(inProgress({...late,visit:undefined},zone,at)).toBe(false);
  expect(inProgress(late,zone,at+15*60000)).toBe(false);
  expect(inProgress(late,zone,at-45*60000)).toBe(true);
});
it('uses elapsed minutes through clock jumps without guessing an ambiguous start',()=>{
  const zone='America/New_York',visit={minutes:60};
  expect(inProgress({date:'2026-03-08',time:'01:45',visit},zone,Date.parse('2026-03-08T03:15:00-04:00'))).toBe(true);
  expect(inProgress({date:'2026-11-01',time:'01:00',visit},zone,Date.parse('2026-11-01T01:30:00-04:00'))).toBe(false);
});
