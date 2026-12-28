import {afterEach, describe, expect, it, vi} from 'vitest';
import {pageSize} from '@tripmate/api-contract';
import {createAuthority} from '../index.ts';
import type {getFirebaseAdmin} from '../lib/firebase-admin.mjs';

const start = 1_800_000_000_000;

function fixture() {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
  const author = {handle: 'minh', displayName: 'Minh'};
  const docs = new Map<string, object>([['members/minh', {enabled: true}], ['beta2Accounts/minh', author]]);
  const stories = Array.from({length: pageSize}, (_, i) => ({
    uid: 'minh', photoId: 'photo-' + i, caption: 'Chuyến đi ' + i,
    expiresAt: start + 10_000 - i, archive: true, withdrawn: false,
  }));
  const query = {
    orderBy: vi.fn(() => query),
    limit: vi.fn(() => query),
    startAfter: vi.fn(() => query),
  };
  const tx = {
    get: vi.fn(async (ref: unknown) => {
      if (ref !== query) throw new Error('Unexpected document read');
      return {size: stories.length, docs: stories.map((value, i) => ({
        id: 'story-' + i, ref: {path: 'beta2Stories/story-' + i},
        get: (key: keyof typeof value) => value[key], data: () => value,
      }))};
    }),
    getAll: vi.fn(async (...refs: {path: string}[]) => refs.map(ref => ({
      ref, exists: docs.has(ref.path), data: () => docs.get(ref.path),
    }))),
  };
  const runTransaction = vi.fn(async (read: (t: typeof tx) => Promise<unknown>, options: unknown) => {
    expect(options).toEqual({readOnly: true});
    const result = await read(tx);
    clock.mockReturnValue(start + 1);
    return result;
  });
  const db = {
    collection: (name: string) => {
      expect(name).toBe('beta2Stories');
      return query;
    },
    doc: (path: string) => ({path, get: async () => {
      if (path !== 'members/viewer') throw new Error('Unexpected read outside the transaction');
      return {data: () => ({enabled: true})};
    }}),
    runTransaction,
  };
  const auth = {verifyIdToken: async () => ({
    uid: 'viewer', email_verified: true, firebase: {sign_in_provider: 'password'},
  })};
  const admin = (() => ({db, auth})) as unknown as typeof getFirebaseAdmin;
  const app = createAuthority({admin, storiesEnabled: true});
  async function load() {
    const response = await app.request('/v1/stories?cursor=previous', {
      headers: {authorization: 'Bearer ' + 'a'.repeat(88)},
    });
    expect(response.status).toBe(200);
    return await response.json() as {items: {id: string}[]; nextCursor: string | null; serverNow: number};
  }
  return {stories, docs, tx, query, runTransaction, load};
}

describe('story feed snapshot', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('reads the ordered page once and only four unique author/access documents for one author', async () => {
    const {load, tx, query, runTransaction} = fixture();
    const result = await load();
    expect(result.items).toHaveLength(pageSize);
    expect(result.nextCursor).toBe('story-' + (pageSize - 1));
    expect(query.startAfter).toHaveBeenCalledWith('previous');
    expect(query.limit).toHaveBeenCalledWith(pageSize);
    expect(runTransaction).toHaveBeenCalledTimes(1);
    expect(tx.get).toHaveBeenCalledTimes(1);
    expect(tx.getAll).toHaveBeenCalledTimes(1);
    expect(tx.getAll.mock.calls[0].map(ref => ref.path).sort()).toEqual([
      'beta2Accounts/minh', 'beta2Accounts/minh/blocks/viewer', 'beta2Accounts/viewer/blocks/minh', 'members/minh',
    ]);
  });

  it('rechecks blocks, disabled authors, withdrawal and expiry on every read, including archived stories', async () => {
    const {load, docs, stories} = fixture();
    stories[0].withdrawn = true;
    stories.at(-1)!.expiresAt = start;
    stories.at(-2)!.expiresAt = start + 1;
    const result = await load();
    expect(result.serverNow).toBe(start + 1);
    expect(result.nextCursor).toBeNull();
    expect(result.items.map(item => item.id)).toEqual(stories.slice(1, -2).map((_, i) => 'story-' + (i + 1)));
    for (const path of ['beta2Accounts/minh/blocks/viewer', 'beta2Accounts/viewer/blocks/minh']) {
      docs.set(path, {});
      expect((await load()).items).toEqual([]);
      docs.delete(path);
    }
    docs.set('members/minh', {enabled: true, status: 'disabling'});
    expect((await load()).items).toEqual([]);
  });
});
