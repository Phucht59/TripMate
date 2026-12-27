import { expect, it } from 'vitest';
import { dayChoices, daySuggestion } from './daySuggestion';

const catalog = ['Huế', 'Đà Lạt', 'Đà Lạt', 'Hội An'].map((destination, i) => ({
  id: String(i), destination, name: 'Điểm ' + i, category: 'Cà phê', region: '', photo: '',
}));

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
