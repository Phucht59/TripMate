import { expect,it } from 'vitest';
import { visitList } from './visitList';

it('keeps repeat visits but excludes time, notes and unresolvable stops',()=>{
  const info={places:[{id:'a',name:'Cầu Rồng',photo:'photo'},{id:'b',name:'Chợ\nHàn',photo:'photo'}],
    notes:'private',timeline:['a',null,'missing','b','a'].map(placeId=>({placeId,day:'2026-01-10'}))};
  expect(visitList(info)).toBe('1. Cầu Rồng\r\n2. Chợ Hàn\r\n3. Cầu Rồng');
  expect(visitList({places:info.places})).toBe('');
  expect(visitList({...info,places:[]})).toBe('');
});
