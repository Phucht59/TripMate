import {expect,it} from 'vitest';
import {tripIntent} from '@tripmate/api-contract/search';
import {compareRange,comparisonLimit,displayedLimit,spellingOptions,strictBudget,switchScope,venueText} from './venueBudget';
const read=(query:string)=>tripIntent(query,['Đà Lạt','Hội An','Hạ Long']);
it('round-trips exclusive and inclusive ceilings without counting a price at the exclusive boundary',()=>{
  for(const [query,strict] of [
    ['cà phê Đà Lạt dưới 50k',true],['coffee in da lat under 50k',true],
    ['cà phê Đà Lạt tối đa 50k',false],['coffee in da lat up to 50k',false],
  ] as const){
    const intent=read(query);
    expect(strictBudget(intent)).toBe(strict);
    const cap=intent.venueLimit!;
    const value=displayedLimit(cap,strict);
    expect(value).toBe(50000);
    expect(comparisonLimit(String(value),strict)).toBe(String(cap));
    expect(compareRange({low:50,high:50},cap)).toBe(strict?'above':'within');
    expect(compareRange({low:40,high:50},cap)).toBe(strict?'depends':'within');
    expect(compareRange(undefined,cap)).toBe('unknown');
  }
});
it('keeps a dish and a café attached to a place and a price, in either language',()=>{
  for(const [q,subject,area,price] of [
    ['coffee in da lat under 50k','cafe','Đà Lạt',49999],
    ['coffee in da lat up to 100k per person','cafe','Đà Lạt',100000],
    ['bún bò Huế dưới 50k','bun bo','Huế',49999],
    ['bun bo hue toi da 100000','bun bo','Huế',100000],
  ] as const){
    const intent=tripIntent(q,['Huế','Đà Lạt']);
    if(q.startsWith('coffee in ')){
      expect(intent.parts.find(p=>p.kind==='subject')?.label).toBe('coffee');
      expect(intent.parts.find(p=>p.kind==='area')?.remove).not.toContain(' in ');
    }
    expect(intent,q).toMatchObject({locations:[area],subject,venueLimit:price,perPerson:true});
    const stripped=tripIntent(venueText(intent,q),['Huế','Đà Lạt']);
    expect(stripped).toMatchObject({locations:[area],subject});
    expect(stripped.max).toBeUndefined();
  }
  expect(tripIntent('Bún bò Huế 2 ngày dưới 1 triệu',['Huế']).venueLimit).toBeUndefined();
  expect(read('coffee in da lat under 50 USD').max).toBeUndefined();
});
it('repairs only an unambiguous trailing place fragment in a category query',()=>{
  expect(read('ca phe da la')).toMatchObject({locations:['Đà Lạt'],subject:'cafe'});
  expect(tripIntent('ca phe da la',['Đà Lạt','Đà Lam']).locations).toEqual([]);
  expect(read('Đá Lạ').locations).toEqual([]);
  expect(read('cafe da la cafe').locations).toEqual([]);
  expect(read('ca phe da').locations).toEqual([]);
});
it.each([
  ['CÀ PHÊ   ĐÀ LẠT dưới 50k',49999],
  ['ca phe da lat toi da 50000',50000],
  ['coffee Đà Lạt không quá 50.000 đ',50000],
  ['ca fe da lat 50k',50000],
  ['Đà Lạt cafe 50.000',50000],
  ['đà lạt caphe 50000',50000],
  ['cafe 0,05 triệu Đà Lạt',50000],
  ['tiệm cafe tối đa 50 ngàn mỗi người',50000],
  ['ăn sáng tối đa 100.000',100000],
  ['quán ăn Đà Lạt dưới 50 nghìn',49999],
] as const)('parses individual budget %s',(query,amount)=>{
  const result=read(query);
  expect(result.venueLimit).toBe(amount);
  const changed=read(switchScope(result,false)!);
  expect(changed.max).toBe(amount);
  expect(changed.perPerson).toBe(false);
  expect(changed.venueLimit).toBeUndefined();
  const again=read(switchScope(changed,true)!);
  expect(again.venueLimit).toBe(amount);
  expect(again.subject).toBe(result.subject);
  expect(again.locations).toEqual(result.locations);
  expect(read(venueText(again,query)).max).toBeUndefined();
});
it.each(['đà lạt 1 ngày cafe dưới 500k','lịch trình cafe dưới 1 triệu','cafe Đà Lạt dưới 500k cả chuyến',
  'Hội An hai người tối đa 500k','Hạ Long 2N1Đ dưới 1,2 triệu','Hạ Long dưới 500000 mỗi người'])('preserves guide scope %s',query=>{
  expect(read(query).venueLimit).toBeUndefined();
  expect(read(query).max).toBeGreaterThan(0);
});
it.each(['cafe dưới 12,5 VND','cafe -50k','cafe 100 Roofs','thuê xe 12 chỗ','cafe 12.34.5','cafe 1e5','cafe dưới 5 USD'])('does not infer dong from %s',query=>{
  expect(read(query).max).toBeUndefined();
});
it('does not confuse bounds or missing prices',()=>{
  const fixed={low:50,high:50},range={low:15,high:60};
  const under=read('cà phê Đà Lạt dưới 50k').venueLimit!;
  const inclusive=read('cà phê Đà Lạt tối đa 50k').venueLimit!;
  expect(compareRange(fixed,under)).toBe('above');
  expect(compareRange(fixed,inclusive)).toBe('within');
  expect(compareRange(range,under)).toBe('depends');
  expect(compareRange(range,inclusive)).toBe('depends');
  expect(compareRange(undefined,inclusive)).toBe('unknown');
});
it('restricts optional one-letter corrections to the selected city',()=>{
  const places=['Đà Lạt','Hà Nội'].map(destination=>({name:'Cà phê Tùng',destination}));
  expect(spellingOptions(places,'cafe tun','Đà Lạt')).toEqual([places[0]]);
  expect(spellingOptions(places,'cafe tun','')).toEqual([]);
  expect(spellingOptions(places,'cafe ton','Đà Lạt')).toEqual([]);
});
