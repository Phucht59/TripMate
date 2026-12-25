import {expect,it,vi} from 'vitest';
import {searchPage} from '../src/disc/feed.ts';
import {pageReader} from '../src/page-reader.ts';
import type {DocumentReference,DocumentSnapshot} from 'firebase-admin/firestore';

it('K12 conceals the last scanned source and binds the cursor to a reader, kind and filters',async()=>{
  const input={query:'Ha Long',placeId:'ha-long',cursor:undefined};
  const page=await searchPage('one','post',input);
  const cursor=(await page.next('hidden-last-id'))!;
  expect(cursor).not.toContain('hidden-last-id');
  expect(await page.next(null)).toBeNull();
  expect((await searchPage('one','post',{...input,cursor})).after).toBe('hidden-last-id');
  await expect(searchPage('two','post',{...input,cursor})).rejects.toThrow();
  await expect(searchPage(undefined,'post',{...input,cursor})).rejects.toThrow();
  await expect(searchPage('one','guide',{...input,cursor})).rejects.toThrow();
  const other={...input,query:'Ha Noi',cursor};
  await expect(searchPage('one','post',other)).rejects.toThrow();
  vi.useFakeTimers();
  try{
    vi.advanceTimersByTime(301000);
    await expect(searchPage('one','post',{...input,cursor})).rejects.toThrow();
  }finally{vi.useRealTimers()}
});
it('uses only source documents from the current transaction without another read',async()=>{
  const ref={path:'demo/source'} as DocumentReference;
  const initial={ref} as DocumentSnapshot;
  const refreshed={ref} as DocumentSnapshot;
  const getAll=vi.fn(async()=>[refreshed]);
  expect(await pageReader({getAll},[initial]).get(ref)).toBe(initial);
  expect(getAll).not.toHaveBeenCalled();
  expect(await pageReader({getAll}).get(ref)).toBe(refreshed);
  expect(getAll).toHaveBeenCalledTimes(1);
});
