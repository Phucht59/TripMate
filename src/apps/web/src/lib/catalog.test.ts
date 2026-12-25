import { expect, it, vi } from 'vitest';
import { collectCatalog, createPlaceCache, publicPlacePath } from './catalog';
import { localDate } from '../features/journey';

it('includes place 41 and rejects broken or repeating pagination', async () => {
  const page = (start: number, count: number, nextCursor: string | null) => ({
    items: Array.from({ length: count }, (_, i) => i + start), nextCursor,
  });
  const load = vi.fn(async (cursor: string) => cursor === 'a' ? page(21, 20, 'b') : page(41, 1, null));
  const result = await collectCatalog(page(1, 20, 'a'), load);
  expect(result).toEqual(page(1, 41, null));
  expect(load.mock.calls).toEqual([['a'], ['b']]);
  await expect(collectCatalog(page(1, 1, 'a'), async () => page(2, 1, 'a'))).rejects.toThrow();
  await expect(collectCatalog(page(1, 1, 'a'), async () => { throw Error('network'); })).rejects.toThrow('network');
});

it('bounds preview lookups, stops on all selected IDs and never treats an incomplete page as a removal',async()=>{
  const page=(id:string,nextCursor:string|null)=>({items:[{id}],nextCursor});
  const load=vi.fn(async(cursor:string)=>page(cursor,cursor.length<5?cursor+'1':null));
  const filter={ids:['a1','b'],identify:(r:{id:string})=>r.id};
  expect((await collectCatalog(page('b','a'),load,filter)).items).toEqual([{id:'b'},{id:'a1'}]);
  expect(load).toHaveBeenCalledTimes(2);
  load.mockClear();
  await expect(collectCatalog(page('c','a'),load,filter)).rejects.toThrow();
  expect(load).toHaveBeenCalledTimes(2);
  expect((await collectCatalog(page('a1',null),load,filter)).items).toEqual([{id:'a1'}]);
});

it('uses the trip day and year at a calendar boundary', () => {
  const at = new Date('2026-12-31T17:15:00Z');
  expect(localDate('Asia/Ho_Chi_Minh', at)).toBe('2027-01-01');
  expect(localDate('America/Los_Angeles', at)).toBe('2026-12-31');
});

it('shares public list requests without priming detail or retaining private and filtered reads', async () => {
  const read = createPlaceCache();
  const row = { id: 'hoi-an', photoCredit: { author: 'QA' } };
  const load = vi.fn(async () => ({ items: [row], nextCursor: 'hoi-an' }));
  await Promise.all([read('/v1/places', 1, load), read('/v1/places', 1, load)]);
  expect(load).toHaveBeenCalledTimes(1);
  const result = { ...row, notes: [{subject:'Đi bộ'}], sameArea: [{id:'hoi-an-cho'}], placeOffers:true };
  const detail = vi.fn(async () => result);
  expect(await read('/v1/places/hoi-an', 2, detail)).toBe(result);
  expect(await read('/v1/places/hoi-an', 2, detail)).toBe(result);
  expect(detail).toHaveBeenCalledTimes(1);
  detail.mockClear();
  expect(publicPlacePath('/v1/places?cursor=hoi-an')).toBe(true);
  for (const path of ['/v1/places/hoi-an/reviews','/v1/places?query=Hue','/v1/places?cursor=a&query=b','/v1/trips','/v1/account','/v1/places/../account','/v1/places/a%2Freviews']) {
    await expect(read(path, 1, detail)).rejects.toThrow();
  }
  expect(detail).not.toHaveBeenCalled();
});

it('does not replace a resolved detail with a late page containing the same place', async () => {
  const read = createPlaceCache();
  const row = { id:'hoi-an-cho', photoCredit:{author:'QA'} };
  const full = {...row, notes:[{subject:'Ăn sáng'}], sameArea:[{id:'hoi-an'}]};
  const detail = vi.fn(async()=>full);
  let release!: () => void;
  const gate = new Promise<void>(resolve=>{release=resolve});
  const page = read('/v1/places?cursor=hoi-an',1,async()=>{
    await gate;
    return {items:[row],nextCursor:null};
  });
  expect(await read('/v1/places/hoi-an-cho',1,detail)).toBe(full);
  release();
  expect((await page).items[0]).toBe(row);
  expect(await read('/v1/places/hoi-an-cho',1,detail)).toBe(full);
  expect(detail).toHaveBeenCalledTimes(1);
});

it('does not cache errors and expires public facts after five minutes', async () => {
  const read = createPlaceCache();
  const path = '/v1/places/hue';
  const load = vi.fn(async () => ({ id:'hue' }));
  await expect(read(path, 1, async () => {throw Error('offline')})).rejects.toThrow('offline');
  const time = vi.spyOn(performance, 'now').mockReturnValue(0);
  try {
    await read(path, 1, load);
    time.mockReturnValue(299999);
    await read(path, 1, load);
    expect(load).toHaveBeenCalledTimes(1);
    time.mockReturnValue(300000);
    await read(path, 1, load);
    expect(load).toHaveBeenCalledTimes(2);
  } finally {time.mockRestore()}
});
