import {describe,expect,it} from 'vitest';
import {dayInk,dayMarks,dayScene} from './dayCover';

describe('Illustrated trip days',()=>{
  it('uses the actual local first start, with an explicit manual override',()=>{
    expect(dayInk('auto')).toBe('noon');
    expect(dayInk('auto','04:59')).toBe('stars');
    expect(dayInk('auto','05:00')).toBe('dawn');
    expect(dayInk('auto','10:00')).toBe('noon');
    expect(dayInk('auto','16:00')).toBe('sunset');
    expect(dayInk('auto','19:00')).toBe('stars');
    expect(dayInk('dawn','21:30')).toBe('dawn');
  });
  it('recognizes Vietnamese place names, English spellings and an unknown area',()=>{
    expect(dayScene('VỊNH HẠ LONG')).toBe('port');
    expect(dayScene('Hội An')).toBe('oldTown');
    expect(dayScene('Ho Chi Minh City')).toBe('city');
    expect(dayScene('Bãi Sao, Phú Quốc')).toBe('island');
    expect(dayScene('')).toBe('lake');
  });
  it('keeps simultaneous starts separately selectable and one jump to the unscheduled items',()=>{
    const stops=[{time:'08:30',id:'a'},{time:'08:30',id:'b'},{time:null,id:'c'},{id:'d'}];
    expect(dayMarks(stops).map(item=>item.id)).toEqual(['a','b','c']);
    expect(dayMarks([])).toEqual([]);
  });
});
