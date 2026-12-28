import { expect, it } from 'vitest';
import { dayChoices, daySuggestion, nearbyBackup } from './daySuggestion';

const catalog = ['Huế', 'Đà Lạt', 'Đà Lạt', 'Hội An'].map((destination, i) => ({
  id: String(i), destination, name: 'Điểm ' + i, category: 'Cà phê', region: '', photo: '',
}));

it('pairs only unused saves with valid pins in the same destination and within five km',()=>{
  const point=(id:string,lat:number,city='Đà Lạt')=>({...catalog[1],id,name:id,destination:city,coordinates:[lat,108.44] as [number,number]});
  const first=point('first',11.94),near=point('near',11.95);
  const list=[first,point('used',11.941),point('far',12.53),point('other',11.942,'Huế'),
    point('unsaved',11.943),point('second',11.965),near,catalog[1]];
  const ids=new Set(list.map(item=>item.id).filter(id=>id!=='unsaved'));
  const choices=dayChoices(list,'Đà Lạt · Huế',['used'],ids);
  const backup=nearbyBackup(first,choices,ids,false);
  expect(backup?.place).toBe(near);
  expect(backup?.note).toContain('1,1 km đường thẳng');
  expect(nearbyBackup(first,choices,new Set(),true)).toBeUndefined();
  expect(nearbyBackup(first,choices.filter(item=>!['near','second'].includes(item.id)),ids,true)).toBeUndefined();
  expect(nearbyBackup(catalog[1],choices,ids,true)).toBeUndefined();
});

it('uses a different stop in the same destination on an empty last day', () => {
  expect(daySuggestion(catalog, 'da lat', ['1', null, undefined])).toBe(catalog[2]);
  expect(daySuggestion(catalog, 'Đà Lạt', new Set(['1', '2']))).toBeUndefined();
});

it('keeps the same suggestion across screens and handles multi-city trips', () => {
  const route = 'Hội An · Đà Lạt';
  expect(daySuggestion(catalog, route, [])).toBe(catalog[1]);
  expect(daySuggestion(catalog, route, ['2', '1'])).toBe(catalog[3]);
  expect(daySuggestion(catalog, route, ['1', '2', '2'])).toBe(catalog[3]);
});

it('does not recommend unrelated places on a partial, unknown, or missing destination', () => {
  for (const city of ['', 'Hội', 'Nhà của Linh', 'Đà Lạt ở đâu']) {
    expect(daySuggestion(catalog, city, [])).toBeUndefined();
  }
  expect(daySuggestion([], 'Đà Lạt', [])).toBeUndefined();
});

it('prioritizes explicit saves and never inserts an unsolicited hotel into a day out', () => {
  const hotel = {...catalog[1], id:'hotel',category:'Lưu trú'};
  const square = {...catalog[2], id:'square',coordinates:[11.94,108.44] as [number,number]};
  const data = [hotel, catalog[1], square];
  expect(dayChoices(data,'Đà Lạt',[])).toEqual([square, catalog[1]]);
  expect(dayChoices(data,'Đà Lạt',['1'],new Set(['hotel','1']))).toEqual([hotel,square]);
  expect(data[0]).toBe(hotel);
});
