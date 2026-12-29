import {expect,it} from 'vitest';
import {discoverPlaces,pinBearing} from '../src/place-detail.ts';

it('uses true north at the named anchor and takes the short arc across the dateline',()=>{
  expect(pinBearing([0,0],[1,0])).toBe(0);
  expect(pinBearing([0,0],[0,1])).toBe(90);
  expect(pinBearing([0,0],[-1,0])).toBe(180);
  expect(pinBearing([0,0],[0,-1])).toBe(270);
  expect(pinBearing([0,179.999],[0,-179.999])).toBe(90);
});

it.each([
  ['ăn sáng Đà Lạt','da-lat','an-sang'],
  ['Đà Lạt ăn sáng','da-lat','an-sang'],
  [' AN  SANG  Dalat ','da-lat','an-sang'],
  ['ăn sáng Đà Lạt','da-lat','an-sang'],
  ['cao lầu Hội An','hoi-an','buoi-sang'],
  ['Hội An cao lầu','hoi-an','buoi-sang'],
  ['kayak Hạ Long','ha-long','tren-vinh'],
  ['cafe tung Đà Lạt','da-lat','ca-phe'],
  ['cà phê Tùng dalat','da-lat','ca-phe'],
  ['cà phê Là Việt Đà Lạt','da-lat','ca-phe'],
  ['bánh căn Đà Lạt','da-lat','an-sang'],
  ['bánh cuốn Hạ Long','ha-long','banh-cuon-cha-muc'],
])('finds an editorial note within one area for %s',(query,id,note)=>{
  const hits=discoverPlaces(query,undefined,true);
  expect(hits.slice(0,3).some(row=>row.id===id && row.match?.id===note)).toBe(true);
  expect(discoverPlaces(query,'Quốc tế',true)).toEqual([]);
  expect(discoverPlaces(query)).toEqual([]);
});
it.each(['kayak Đà Lạt','cao lầu Hạ Long','Đà Lạt ăn sáng Hội An','cafe view biển Đà Nẵng','quán ăn gần địa chỉ chưa xác định'])(
  'does not use another city or infer unknown facts for %s',query=>{
    expect(discoverPlaces(query,undefined,true)).toEqual([]);
  });

import {tripIntent,guideMeetsIntent} from '@tripmate/api-contract/search';

const intent=(value:string)=>tripIntent(value,['Đà Lạt','Đà Nẵng','Hội An','TP. Hồ Chí Minh','Huế']);
const fixture={destination:'Hội An',title:'Thử nghiệm Hội An',itinerary:[{}, {}, {}],costRange:{max:1_950_000,currency:'VND'}};
it('retains the other words, scope and exact amount when relaxing constraints',()=>{
  const request=intent('Đà Lạt 3 ngày 2 đêm, thích cà phê, dưới 2 triệu một người');
  expect(request).toMatchObject({subject:'cafe',locations:['Đà Lạt'],days:3,nights:2,max:1999999,perPerson:true});
  expect(request.parts.find(p=>p.kind==='cost')?.remove).toBe('Đà Lạt 3 ngày 2 đêm, thích cà phê,');
  expect(intent('cafe view biển Đà Nẵng')).toMatchObject({subject:'cafe view bien',locations:['Đà Nẵng']});
  expect(intent('đi đâu khi trời mưa ở Huế')).toMatchObject({rain:true,locations:['Huế']});
  expect(intent('quán ăn gần Hồ Xuân Hương').near).toBe(true);
  expect(intent('điểm tâm HCM')).toMatchObject({locations:['TP. Hồ Chí Minh'],subject:'an sang'});
});
it('matches duration or known whole-trip VND bounds only with the right scope',()=>{
  expect(guideMeetsIntent(intent('Đà Lạt 3N2Đ'),{...fixture,destination:'Đà Lạt'})).toBe(true);
  expect(guideMeetsIntent(intent('Đà Lạt 3N2Đ'),fixture)).toBe(false);
  expect(guideMeetsIntent(intent('Hội An 3N2Đ'),{...fixture,itinerary:[{}]})).toBe(false);
  expect(guideMeetsIntent(intent('Hội An dưới 2 triệu'),fixture)).toBe(true);
  expect(guideMeetsIntent(intent('Hội An dưới 2 triệu'),{...fixture,costRange:undefined})).toBe(false);
  expect(guideMeetsIntent(intent('Hội An dưới 2 triệu'),{...fixture,costRange:{max:2_000_000,currency:'VND'}})).toBe(false);
  expect(guideMeetsIntent(intent('Hội An dưới 2 triệu mỗi người'),fixture)).toBe(false);
  expect(guideMeetsIntent(intent('Hội An dưới 2 triệu'),{...fixture,costRange:{max:100,currency:'THB'}})).toBe(false);
});

it('returns measured dining venues near the lake without substituting the lake or a market',()=>{
  const result=discoverPlaces('quán ăn gần Hồ Xuân Hương',undefined,true);
  expect(result.map(p=>p.id).sort()).toEqual(['vn-banh-can-nha-chung','vn-banh-can-tang-bat-ho']);
  expect(result.every(p=>p.lead?.includes('theo đường thẳng'))).toBe(true);
  for(const item of result){
    expect(item.nearby?.anchor).toBe('Hồ Xuân Hương');
    expect(item.nearby?.origin).toEqual({id:'da-lat',photo:'/assets/catalog/da-lat.webp',coordinates:[11.9418694,108.4466611]});
    expect(item.nearby?.meters).toBeGreaterThan(0);
    expect(item.nearby?.meters).toBeLessThanOrEqual(2000);
  }
  expect(discoverPlaces('cà phê',undefined,true).every(item=>!item.nearby)).toBe(true);
});
