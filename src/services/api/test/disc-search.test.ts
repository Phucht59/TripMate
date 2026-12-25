import {expect,it,vi} from 'vitest';
import {searchPage} from '../src/disc/feed.ts';
import {pageReader} from '../src/page-reader.ts';
import type {DocumentReference,DocumentSnapshot} from 'firebase-admin/firestore';

it('K12 conceals the last scanned source and binds the cursor to a reader, kind and filters',()=>{
  const input={query:'Ha Long',placeId:'ha-long',cursor:undefined};
  const page=searchPage('one','post',input);
  const cursor=page.next('hidden-last-id')!;
  expect(cursor).not.toContain('hidden-last-id');
  expect(page.next(null)).toBeNull();
  expect(searchPage('one','post',{...input,cursor}).after).toBe('hidden-last-id');
  expect(()=>searchPage('two','post',{...input,cursor})).toThrow();
  expect(()=>searchPage(undefined,'post',{...input,cursor})).toThrow();
  expect(()=>searchPage('one','guide',{...input,cursor})).toThrow();
  const other={...input,query:'Ha Noi',cursor};
  expect(()=>searchPage('one','post',other)).toThrow();
  vi.useFakeTimers();
  try{
    vi.advanceTimersByTime(301000);
    expect(()=>searchPage('one','post',{...input,cursor})).toThrow();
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
