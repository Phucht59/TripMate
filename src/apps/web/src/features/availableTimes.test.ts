import {expect,it} from 'vitest';
import {availableTimes} from './availableTimes';

const zone='Asia/Ho_Chi_Minh';
const day={date:'2030-12-26',dayIndex:null};
it('checks the next appointment too and keeps choices separated by at least an hour',()=>{
  const items=[{...day,time:'08:00'},{...day,time:'10:25'},{...day,time:null}];
  expect(availableTimes(items,day,zone)).toEqual(['11:40','13:30','18:00']);
  expect(availableTimes([{...day,time:'08:00',placeId:'a'}],{...day,placeId:'a'},zone)[0]).toBe('09:00');
});
it('uses the chosen day only, including overnight spillover in an undated trip',()=>{
  expect(availableTimes([{dayIndex:1,time:'23:00',visit:{minutes:600}},{...day,time:'09:00'}],
    {date:null,dayIndex:2},zone)[0]).toBe('09:15');
  expect(availableTimes([],{date:null,dayIndex:1.2},zone)).toEqual([]);
});
it('avoids fabricated choices on closed, full, unknown and nonexistent days',()=>{
  expect(availableTimes([],{...day,visit:{minutes:60,windows:[]}},zone)).toEqual([]);
  expect(availableTimes([{...day,time:'00:00',visit:{minutes:1440}}],day,zone)).toEqual([]);
  expect(availableTimes([],day,'Unknown/Zone')).toEqual([]);
  expect(availableTimes([],{date:'2011-12-30',dayIndex:null},'Pacific/Apia')).toEqual([]);
});
it('respects real visit windows and never collapses a missed interval into a conflicting choice',()=>{
  const visit={minutes:50,windows:[{open:'11:00',close:'14:00'},{open:'17:00',close:'19:00'}]};
  expect(availableTimes([{...day,time:'11:00'}],{...day,visit},zone)).toEqual(['12:15','17:00','18:00']);
});

it('offers future starts in the trip zone and leaves old days for manual entries',()=>{
  const afternoon=new Date('2030-12-26T07:00:00Z');
  expect(availableTimes([],day,zone,afternoon)).toEqual(['18:00']);
  expect(availableTimes([],day,'America/New_York',afternoon)).toEqual(['08:00','13:30','18:00']);
  expect(availableTimes([],day,zone,new Date('2030-12-27T10:00:00Z'))).toEqual([]);
});
