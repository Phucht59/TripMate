import {describe,expect,it} from 'vitest';
import {directionsTarget,factState,proofs,type VisitorPlace} from './placeVerification';
const now=Date.parse('2026-12-26T09:00:00+07:00');
const fresh={editorial:true as const,checkedAt:'2026-12-25'};
const stale={...fresh,checkedAt:'2026-01-01'};
const place:VisitorPlace={admission:null,hours:null,checkedAt:null,coordinates:[12,102],coordinatesSource:'https://www.openstreetmap.org/node/123'};
describe('independent visitor evidence',()=>{
 it('keeps opening hours, price, and the map date separate',()=>{
  const source=proofs({...place,hours:'8h',checkedAt:fresh.checkedAt,visitorSource:'https://example.org'});
  expect(factState(null,source.admission,now)).toBe('missing');
  expect(factState('8h',source.hours,now)).toBe('checked');
  expect(factState(true,source.coordinates,now)).toBe('undated');
  expect(factState(true,stale,now)).toBe('stale');
  expect(factState(true,{...fresh,checkedAt:'2027-01-01'},now)).not.toBe('checked');
 });
 it('routes to the checked entrance, never a stale gate or centroid',()=>{
  const entrance={kind:'pier',label:'Pier',coordinates:[12,103] as [number,number],checkedAt:fresh.checkedAt};
  const evidence={coordinates:fresh,hours:fresh,admission:stale,entrance:fresh};
  expect(directionsTarget({...place,entrance,evidence},now)).toEqual(entrance.coordinates);
  expect(directionsTarget({...place,entrance,evidence:{...evidence,entrance:stale}},now)).toBeUndefined();
  expect(directionsTarget({...place,evidence:{...evidence,coordinates:{...fresh,disputed:true}}},now)).toBeUndefined();
  expect(directionsTarget({...place,coordinatesSource:'https://example.org'},now)).toBeUndefined();
  expect(directionsTarget({...place,coordinates:[0,0]},now)).toBeUndefined();
  expect(directionsTarget(place,now)).toEqual(place.coordinates);
 });
});
