import { expect, it, vi } from 'vitest';
import { readAttachedPost } from '../src/community.ts';
import type { Firestore, DocumentReference, DocumentSnapshot } from 'firebase-admin/firestore';
import { pageReader } from '../src/page-reader.ts';

const ref = (path: string) => ({ path }) as DocumentReference;
it('coalesces a page, preserves identity and order, and never keeps grants for the next page', async () => {
  let revoked = false;
  const getAll = vi.fn(async (...refs: DocumentReference[]) =>
    refs.reverse().map(r => ({ ref: r, exists: !revoked } as DocumentSnapshot)));
  const first = pageReader({ getAll });
  const page = await Promise.all(Array.from({ length: 20 }, (_, i) => first.getAll(ref('room/'+i), ref('members/shared'))));
  expect(getAll).toHaveBeenCalledTimes(1);
  expect(getAll.mock.calls[0]).toHaveLength(21);
  expect(page[1][0].ref.path).toBe('room/1');
  expect(page[0][1]).toBe(page[19][1]);
  expect((await first.get(ref('room/1'))).exists).toBe(true);
  revoked = true;
  expect((await pageReader({ getAll }).get(ref('room/1'))).exists).toBe(false);
  expect(getAll).toHaveBeenCalledTimes(2);
});

it('fails the entire batch for an incomplete response or unavailable service', async () => {
  for (const getAll of [async () => [], async () => { throw Error('unavailable'); }]) {
    const reader = pageReader({ getAll });
    const reads = await Promise.allSettled([reader.get(ref('blocks/a')), reader.get(ref('blocks/b'))]);
    expect(reads.map(r=>r.status)).toEqual(['rejected','rejected']);
  }
});

it('batches shared photos and rechecks moderation on every page even with warm author hints', async () => {
  const rows = new Map<string, unknown>();
  const ids = ['morning', 'evening'];
  const photo = { uid: 'mai', visibility: 'public', kind: 'photo', createdAt: 1, body: '', placeIds: [], mediaIds: ['one'] };
  for (const id of ids) rows.set('beta2Posts/' + id, photo);
  rows.set('members/mai', { enabled: true });
  rows.set('beta2Accounts/mai', { handle: 'maian', displayName: 'Mai An' });
  const getAll = vi.fn(async (...refs: DocumentReference[]) => refs.map(r => ({
    ref: r, exists: rows.has(r.path), data: () => rows.get(r.path),
  })));
  const store = { doc: ref, getAll } as unknown as Firestore;
  const read = () => {
    getAll.mockClear();
    const reader = pageReader(store);
    return Promise.all(ids.map(id => readAttachedPost(store, id, 'linh', reader)));
  };
  expect((await read()).map(post => post?.id)).toEqual(ids);
  expect(getAll).toHaveBeenCalledTimes(2);
  expect(getAll.mock.calls[1]).toHaveLength(4);
  expect((await read()).map(post => post?.id)).toEqual(ids);
  expect(getAll).toHaveBeenCalledTimes(1);
  expect(getAll.mock.calls[0]).toHaveLength(6);
  for (const path of ['beta2Accounts/mai/blocks/linh', 'beta2Accounts/linh/blocks/mai']) {
    rows.set(path, {});
    expect(await read()).toEqual([null, null]);
    rows.delete(path);
  }
  rows.set('beta2Posts/morning', { ...photo, withdrawn: true });
  rows.set('beta2Posts/evening', { ...photo, visibility: 'private' });
  expect(await read()).toEqual([null, null]);
  expect(await read()).toEqual([null, null]);
  expect(getAll).toHaveBeenCalledTimes(1);
  expect(getAll.mock.calls[0].map(item => item.path)).toEqual(ids.map(id => 'beta2Posts/'+id));
});
