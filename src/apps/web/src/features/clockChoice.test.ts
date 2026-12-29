import {expect,it} from 'vitest';
import {inProgress,inspectSlot,localClockCandidates,localClockValue} from '@tripmate/api-contract';
import {occurrenceLabel,repeatedTimes} from './ClockChoice';
import {compareTripTime,leaveAt,todayPhase} from './todayTiming';
import {localDate} from './journey';

const ny='America/New_York', date='2026-11-01', time='01:30';
const first=Date.parse(date+'T05:30Z'), second=Date.parse(date+'T06:30Z');
const stop={date,time,visit:{minutes:45}};
it('keeps wall time unresolved until a matching choice, including half-hour repeats',()=>{
  expect(repeatedTimes(ny,date,time)).toEqual([first,second]);
  expect(occurrenceLabel(date,time,first)).toBe('UTC-04:00');
  expect(occurrenceLabel(date,time,second)).toBe('UTC-05:00');
  for(const wrong of [undefined,first+60000,second+86400000])
    expect(localClockValue(ny,date,time,wrong)).toBe('repeated');
  for(const valid of [first,second])expect(localClockValue(ny,date,time,valid)).toBe(valid);
  expect(localClockCandidates(ny,'2026-03-08','02:30')).toBe('gap');
  const half=repeatedTimes('Australia/Lord_Howe','2026-04-05','01:45');
  expect(half.map(at=>occurrenceLabel('2026-04-05','01:45',at))).toEqual(['UTC+11:00','UTC+10:30']);
  expect(half[1]-half[0]).toBe(1800000);
});
it('uses the selected instant for elapsed time, ordering, conflicts, reminders and departure',()=>{
  const a={...stop,occurrence:first}, b={...stop,occurrence:second};
  expect(inProgress(a,ny,first+60000)).toBe(true);
  expect(inProgress(b,ny,first+60000)).toBe(false);
  expect(inProgress(b,ny,second+60000)).toBe(true);
  expect(compareTripTime({...a,time:'01:50',occurrence:first+1200000},b)).toBeLessThan(0);
  expect(inspectSlot([a],b,ny).overlaps).toEqual([]);
  expect(inspectSlot([{...a,visit:{minutes:75}}],b,ny).overlaps[0].minutes).toBe(15);
  expect(inspectSlot([a],b,ny).next(0)).toBeUndefined();
  const before=first-86400000;
  expect(todayPhase('2026-10-31',before,ny,date,date,a)).toBe('tomorrow');
  expect(todayPhase('2026-10-31',before,ny,date,date,b)).toBe('week');
  expect(leaveAt(ny,b,'45')).toEqual({date,time:'01:45',instant:first+900000,occurrence:first+900000});
});
it('changes year on the destination clock and carries only declared overnight visits',()=>{
  const at=new Date('2026-12-31T15:05:00Z'), zone='Asia/Tokyo';
  expect(localDate(zone,at)).toBe('2027-01-01');
  expect(localDate('Asia/Ho_Chi_Minh',at)).toBe('2026-12-31');
  const late={date:'2026-12-31',time:'23:45',visit:{minutes:30}};
  expect(inProgress(late,zone,at.getTime())).toBe(true);
  expect(inProgress(late,zone,at.getTime()+600000)).toBe(false);
  expect(leaveAt(zone,{date:'2027-01-01',time:'00:05'},'20')).toMatchObject({date:late.date,time:late.time});
});
