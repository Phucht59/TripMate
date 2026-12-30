import { expect, it } from 'vitest';
import { savedGroups, savedRoute, reorderSelection } from './savedRoute';

const places = ['Huế', 'Hội An', 'Huế', 'Hội An', 'Huế'].map((destination, i) =>
  ({ id: String(i), destination, name: String(i), photo: '', region: '', category: '' }));

it('keeps cities together and respects first picks without inventing times', () => {
  expect(savedRoute(places, 2).map(({place, day}) => [place.id, day])).toEqual([
    ['0',1], ['2',1], ['4',1], ['1',2], ['3',2],
  ]);
});
it('orders the return to an earlier city by assigned day and respects moves to ideas', () => {
  const loop=places.slice(0,3);
  const route=savedRoute(loop,3,{'0':1,'1':2,'2':3});
  expect(route.map(({place,day})=>[place.id,day])).toEqual([['0',1],['1',2],['2',3]]);
  expect(savedRoute(loop,3,{'2':0})[0]).toEqual({place:loop[2],day:0});
});
it('never drops or duplicates stops even with fewer days or empty days', () => {
  for (const days of [1,2,3,5,10,365]) {
    const route = savedRoute(places, days);
    expect(route.map(item => item.place.id).sort()).toEqual(places.map(place => place.id));
    expect(new Set(route.map(entry => entry.day)).size).toBe(Math.min(days, places.length));
  }
  expect(savedRoute([], 2)).toEqual([]);
});

it('offers only distinct saved places in the same canonical destination and region as the new save',()=>{
  const visible=places.map(p=>({...p,region:'Miền Trung'}));
  expect(savedGroups(places)).toEqual([]);
  expect(savedGroups([visible[0],visible[0],{...visible[2],region:'Miền Bắc'},visible[1]])).toEqual([]);
  expect(savedGroups(visible,'other')).toEqual([]);
  expect(savedGroups([...visible,visible[1]],'3').map(g=>g.ids)).toEqual([['1','3']]);
  expect(savedGroups(visible).map(g=>g.ids)).toEqual([['0','2','4'],['1','3']]);
  const many=Array.from({length:21},(_,i)=>({...visible[0],id:String(i)}));
  expect(savedGroups(many)).toEqual([]);
  expect(savedGroups(many.slice(0,20))[0].ids).toHaveLength(20);
});

it('reorders 20 selected IDs without changing the input or duplicating an ID',()=>{
 const source=Array.from({length:20},(_,index)=>String(index));
 const moved=reorderSelection(source,19,0);
 expect(moved[0]).toBe('19');
 expect(new Set(moved).size).toBe(20);
 expect(source[0]).toBe('0');
 expect(reorderSelection(moved,0,19)).toEqual(source);
 expect(reorderSelection(source,0,20)).toBe(source);
});