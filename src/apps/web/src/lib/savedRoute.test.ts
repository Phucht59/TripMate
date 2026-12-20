import { expect, it } from 'vitest';
import { savedRoute } from './savedRoute';

const places = ['Huế', 'Hội An', 'Huế', 'Hội An', 'Huế'].map((destination, i) =>
  ({ id: String(i), destination, name: String(i), photo: '', region: '', category: '' }));

it('keeps cities together and respects first picks without inventing times', () => {
  expect(savedRoute(places, 2).map(({place, day}) => [place.id, day])).toEqual([
    ['0',1], ['2',1], ['4',1], ['1',2], ['3',2],
  ]);
});
it('never drops or duplicates stops even with fewer days or empty days', () => {
  for (const days of [1,2,3,5,10,365]) {
    const route = savedRoute(places, days);
    expect(route.map(item => item.place.id).sort()).toEqual(places.map(place => place.id));
    expect(new Set(route.map(entry => entry.day)).size).toBe(Math.min(days, places.length));
  }
  expect(savedRoute([], 2)).toEqual([]);
});
