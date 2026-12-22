import {expect,it} from 'vitest';
import { catalogTowns,destinationLabel,destinations,findDestinations,nearbyLabel,typedLocality,venueNearAlias } from './vietnam';
it('limits suggestions to nearby fixes without sending coordinates',()=>{
  const city=findDestinations('mang den')[0];
  expect(nearbyLabel(city.lat,city.lon)).toContain(city.name);
  for(const pair of [[0,0],[NaN,105],[35,139],[city.lat,city.lon,9000]]){
    expect(nearbyLabel(pair[0],pair[1],pair[2])).toBeUndefined();
  }
});
it('keeps the directory usable without an external lookup',()=>{
  expect(destinations.length).toBeGreaterThan(2000);
  expect(destinations.every(d=>d.name && d.area && d.lat>7 && d.lat<24 && d.lon>101 && d.lon<118)).toBe(true);
  expect(new Set(destinations.map(d=>d.id)).size).toBe(destinations.length);
});
it('ranks exact places before partial names and accepts unaccented aliases',()=>{
  for(const [term,name] of [['mang den','Măng Đen'],['saigon','TP Hồ Chí Minh'],['sapa','Sa Pa'],['phu quoc','Phú Quốc'],['da lat','Đà Lạt'],['hue','Huế']]){
    expect(findDestinations(term)[0].name).toBe(name);
  }
  expect(findDestinations('hue','Đà Nẵng')).toEqual([]);
  expect(findDestinations('')).toEqual([]);
});
it('recognizes a complete town and province only at the edges of a meeting address',()=>{
  expect(typedLocality('Hồ Xuân Hương, Đà Lạt, Lâm Đồng')).toEqual({town:'da lat',venue:'ho xuan huong'});
  expect(typedLocality('HOI AN, da nang, pho co')).toEqual({town:'hoi an',venue:'pho co'});
  expect(typedLocality('Cổng 1, Hồ Xuân Hương, Đà Lạt, Lâm Đồng')?.venue).toBe('cong 1 ho xuan huong');
  for(const query of ['Đà Lạt, Huế','Đà Lạt','Đà Lạt,,Lâm Đồng','Đà Lạt, Lâm','Hồ, Đà Lạt, Lâm Đồng, A']){
    expect(typedLocality(query)).toBeUndefined();
  }
});
it('matches city aliases at word boundaries and keeps the remaining address',()=>{
  expect(venueNearAlias('son tra danang')).toEqual({town:'da nang',venue:'son tra'});
  expect(venueNearAlias('hoian pho co')).toEqual({town:'hoi an',venue:'pho co'});
  expect(venueNearAlias('dalat')).toEqual({town:'da lat',venue:''});
  expect(venueNearAlias('12 ho xuan huong dalat')?.venue).toBe('12 ho xuan huong');
  expect(venueNearAlias('dalatex')).toBeUndefined();
  expect(typedLocality('Dalat, Lâm Đồng, Hồ Xuân Hương')).toEqual({town:'da lat',venue:'ho xuan huong'});
  expect(typedLocality('Dalat, Huế')).toBeUndefined();
});

it('allows narrowing a coarse region only to towns with catalog venues',()=>{
  const places=[{destination:'Đà Lạt'},{destination:'Đà Lạt'},{destination:'Hội An'},{}];
  const area=nearbyLabel(11.94646,108.44193,2500);
  expect(area).toBe('Lâm Đồng');
  expect(catalogTowns(area!,places)).toEqual(['Đà Lạt, Lâm Đồng']);
  expect(catalogTowns('lam dong',places)).toEqual(['Đà Lạt, Lâm Đồng']);
  expect(catalogTowns('Đà Nẵng',[...places,{destination:'Đà Nẵng'}])).toEqual(['Hội An, Đà Nẵng']);
  expect(catalogTowns('lam dong',[])).toEqual([]);
  for(const q of ['12 Lâm Đồng','Lâm Đồ','Lâm Đồng, Huế','Đà Lạt','']){
    expect(catalogTowns(q,places)).toEqual([]);
  }
});

it('keeps Huế landmarks searchable after editing a localized GPS label',()=>{
  expect(nearbyLabel(16.454,107.545,20)).toBe('Chùa Thiên Mụ, Huế');
  expect(nearbyLabel(16.4755,107.57141,20)).toBe('Đại Nội, Huế');
  expect(findDestinations('Hue Imperial City')[0].name).toBe('Đại Nội');
  expect(findDestinations('thien mu pagoda')[0].name).toBe('Chùa Thiên Mụ');
  expect(typedLocality('Chua Thien Mu, Hue')).toEqual({town:'hue',venue:'chua thien mu'});
  expect(typedLocality('Đại Nội, Huế')).toEqual({town:'hue',venue:'dai noi'});
  expect(typedLocality('Cổng số 2, Đại Nội, Huế')).toBeUndefined();
  expect(venueNearAlias('thien mu pagoda hue')).toEqual({town:'hue',venue:'chua thien mu'});
  expect(venueNearAlias('12 thien mu pagoda')).toBeUndefined();
});

it('avoids specific landmark labels for distant or imprecise fixes',()=>{
  expect(nearbyLabel(16.466,107.545,20)).toBe('Huế');
  expect(nearbyLabel(16.466,107.545)).toBe('Huế');
  expect(nearbyLabel(16.454,107.545,150)).toBe('Huế');
  expect(nearbyLabel(16.45242,107.54504,250)).toBe('Huế');
  const town = findDestinations('mang den')[0];
  expect(nearbyLabel(town.lat,town.lon,1200)).toContain(town.name);
  const tomb = destinations.find(d=>d.id===8656274)!;
  expect(nearbyLabel(tomb.lat,tomb.lon,1200)).toBe('Huế');
  expect(nearbyLabel(tomb.lat,tomb.lon,15)).toContain(tomb.name);
});

it('keeps ambiguous destinations distinct even when filtered to one region',()=>{
  for(const area of ['Huế','Cần Thơ']){
    const selected=findDestinations('phong dien',area,1)[0];
    expect(destinationLabel(selected)).toBe('Phong Điền, '+area);
  }
  expect(destinationLabel(findDestinations('mang den')[0])).toBe('Măng Đen');
});
