import {expect,it} from 'vitest';
import {alternativeIssue} from '@tripmate/api-contract/journey';
const date='2026-12-26';
const active={id:'active',time:'08:00',date,placeId:null};
const idea={id:'reserve',time:null,date:null,placeId:null};
const now=Date.parse('2026-12-26T07:40:00+07:00');
const test=(a:object,b:object={},others:typeof active[]=[])=>alternativeIssue([{...active,...a},{...idea,...b},...others],active.id,idea.id,'Asia/Ho_Chi_Minh',now);
it('keeps fixed entries and started activities when switching to a fallback',()=>{
  expect(test({})).toBeUndefined();
  expect(test({date:null,dayIndex:2})).toBeUndefined();
  expect(test({timeLocked:true})).toBe('locked');
  expect(test({time:'07:40'})).toBe('past');
  expect(test({visit:{minutes:60,windows:[{open:'08:00',close:'09:00'}]}})).toBe('locked');
});
it('checks opening hours and adjacent days before switching',()=>{
  expect(test({},{date})).toBe('unavailable');
  expect(test({},{visit:{minutes:30,windows:[]}})).toBe('hours');
  expect(test({},{visit:{minutes:80}},[{...active,id:'next',time:'09:15'}])).toBe('overlap');
  expect(test({time:'23:30'},{visit:{minutes:45}})).toBe('hours');
  expect(test({time:'23:30'},{visit:{minutes:30}})).toBeUndefined();
});
