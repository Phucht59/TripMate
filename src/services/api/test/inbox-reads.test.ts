import { OpenAPIHono } from '@hono/zod-openapi';
import { messageHeadRepresentation, shortcutRepresentation } from '@tripmate/api-contract/connection';
import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import { expect, it } from 'vitest';
import { writeKey } from '../src/accounts.ts';
import { ApiError, type ApiEnv, type ApiScope } from '../src/http.ts';
import { registerInbox } from '../src/inbox.ts';
import { registerNotifications } from '../src/notifications.ts';

// Run the real routes against a counted snapshot. Each path in a batch is a
// separate document read, even when another request in that batch repeats it.
function fixture() {
  const data = new Map<string, DocumentData>();
  const reads: string[] = [];
  const decodes: string[] = [];
  const batches: string[][] = [];
  const ref = (path: string) => ({
    path, id: path.split('/').at(-1)!,
    collection: (name: string) => collection(path + '/' + name),
  });
  const snapshot = (path: string) => {
    const row = data.get(path);
    reads.push(path);
    return {
      ref: ref(path), id: ref(path).id, exists: !!row,
      updateTime: row && { seconds: 23, nanoseconds: 5 },
      get: (key: string) => row?.[key],
      data() { decodes.push(path); return row; },
    };
  };
  const collection = (path: string) => ({
    path, doc: (id: string) => ref(path + '/' + id),
    where() { return this; }, orderBy() { return this; }, select() { return this; },
    cursor: '', size: Infinity,
    limit(size: number) { this.size = size; return this; },
    startAfter(id: string) { this.cursor = id; return this; },
    async get() {
      const docs = [...data.keys()].filter(key => key.slice(0, key.lastIndexOf('/')) === path && ref(key).id > this.cursor)
        .slice(0, this.size).map(snapshot);
      return { docs, size: docs.length };
    },
  });
  const tx = {
    async get(item: ReturnType<typeof ref> | ReturnType<typeof collection>) {
      return 'get' in item ? item.get() : snapshot(item.path);
    },
    async getAll(...refs: { path: string }[]) {
      batches.push(refs.map(item => item.path));
      return refs.map(item => snapshot(item.path));
    },
  };
  const store = {
    doc: ref, collection, runTransaction: (run: (value: typeof tx) => unknown) => run(tx),
  } as unknown as Firestore;
  const app = new OpenAPIHono<ApiEnv>();
  const member: ApiScope['member'] = async (c, next) => {
    c.set('actor', { uid: 'linh' } as ApiEnv['Variables']['actor']);
    return next();
  };
  const scope = { app, db: () => store, member, verified: member, activeIdentity: member, browse: member };
  app.onError((error, c) => {
    if (error instanceof ApiError) return c.text(error.code, error.status);
    throw error;
  });
  registerInbox(scope);
  registerNotifications(scope);
  for (const id of ['linh', 'mai', 'tam']) {
    data.set('members/' + id, { enabled: true });
    data.set('beta2Accounts/' + id, { displayName: id, handle: id });
  }
  data.set('beta2Threads/room', { tripId: 'tour', startedBy: 'mai', people: ['linh', 'mai'] });
  data.set('beta2Trips/tour', { ownerUid: 'mai', state: 'OPEN', title: 'Huế', revision: 2, timezone: 'Asia/Ho_Chi_Minh' });
  data.set('beta2Trips/tour/grants/linh', { role: 'EDITOR', state: 'ACTIVE' });
  return { app, data, reads, batches, decodes };
}

it('checks group members, trip access and unread sender once per path, then rechecks on the next open', async () => {
  const { app, data, reads } = fixture();
  const id = writeKey('room', 'message');
  data.set('beta2Accounts/linh/notifications/' + id, {
    type: 'message', targetId: 'room', read: false, actor: 'mai',
  });
  const open = () => app.request('/v1/inbox/room?unread=1');
  expect(await (await open()).json()).toMatchObject({ tripId: 'tour', unreadNotice: { id, version: '23_5' } });
  expect(reads).toHaveLength(10);
  expect(new Set(reads).size).toBe(reads.length);
  data.set('beta2Accounts/mai/blocks/linh', {});
  const blocked = await (await open()).json();
  expect(blocked).toMatchObject({ title: 'Nhóm chuyến đi', members: [{ handle: 'linh' }] });
  expect(blocked).not.toHaveProperty('unreadNotice');
  data.delete('beta2Threads/room');
  expect((await open()).status).toBe(404);
});

it('keeps a group shortcut even when its only other participant is blocked and skips the viewer profile', async () => {
  const { app, data, reads } = fixture();
  data.set('beta2Accounts/linh/threads/room', { box: 'main' });
  data.set('beta2Accounts/linh/threads/other', { box: 'main' });
  data.set('beta2Threads/other', { people: ['linh', 'tam'] });
  data.set('beta2Accounts/linh/blocks/mai', {});
  const res = await app.request('/v1/inbox', { headers: { accept: shortcutRepresentation } });
  expect(await res.json()).toEqual({ firstId: 'room', items: [{ handle: 'tam', displayName: 'tam' }] });
  expect(reads).toHaveLength(12);
  expect(reads).not.toContain('members/linh');
  expect(reads).not.toContain('beta2Accounts/linh');
});

it('shares the direct chat checks with trip attachments and batches independent links after filtering', async () => {
  const { app, data, reads, batches, decodes } = fixture();
  data.set('beta2Threads/room', { people: ['linh', 'mai'] });
  for (const [id, type] of [['a', 'trip'], ['b', 'guide'], ['c', 'trip']]) {
    data.set('beta2Threads/room/messages/' + id, { uid: 'mai', text: id, createdAt: 1, attachment: { type, id: 'tour' } });
  }
  const open = () => app.request('/v1/inbox/room/messages');
  expect(await (await open()).json()).toMatchObject({ items: [
    { id: 'a', attachment: { available: true, title: 'Huế' } },
    { id: 'b', attachment: { available: false } },
    { id: 'c', attachment: { available: true, title: 'Huế' } },
  ] });
  expect(new Set(reads).size).toBe(reads.length);
  expect(batches).toContainEqual(expect.arrayContaining(['beta2Guides/tour', 'beta2Trips/tour']));
  expect(decodes.filter(path => path.includes('/messages/'))).toHaveLength(3);
  data.delete('beta2Trips/tour/grants/linh');
  expect(await (await open()).json()).toMatchObject({ items: Array(3).fill({ attachment: { available: false } }) });
  data.set('beta2Accounts/mai/blocks/linh', {});
  reads.length = 0;
  expect((await open()).status).toBe(404);
  expect(reads.some(path => path.includes('/messages/'))).toBe(false);
});

it('keeps head and history aligned without reading links sent by a blocked group participant', async () => {
  const { app, data, reads, decodes } = fixture();
  data.set('beta2Accounts/linh/blocks/mai', {});
  data.set('beta2Threads/room/messages/a', {
    uid: 'mai', text: 'hidden', createdAt: 2, attachment: { type: 'trip', id: 'tour' },
  });
  data.set('beta2Threads/room/messages/b', { uid: 'linh', text: 'Hi', createdAt: 1 });
  const path = '/v1/inbox/room/messages';
  const head = await app.request(path, { headers: { accept: messageHeadRepresentation } });
  expect(await head.json()).toEqual({ items: [{ id: 'b', createdAt: 1 }] });
  decodes.length = 0;
  expect(await (await app.request(path)).json()).toEqual({
    items: [{ id: 'b', mine: true, text: 'Hi', createdAt: 1, attachment: null }], nextCursor: null,
  });
  expect(decodes.filter(key => key.includes('/messages/'))).toHaveLength(2);
  expect(reads).not.toContain('beta2Trips/tour');
});

it('decodes an authorized itinerary once per page and skips tasks for removed stops', async () => {
  const { app, data, reads, decodes } = fixture();
  const plan = 'beta2Trips/tour/plans/current';
  data.set(plan, { revision: 2, activities: [{ id: 'one', title: 'Bến thuyền' }, { id: 'two', title: 'Đại Nội' }] });
  for (const [i, stopId] of ['one', 'two', 'removed'].entries()) {
    data.set('beta2Accounts/linh/notifications/' + stopId, {
      type: 'schedule', targetId: 'tour', actor: 'mai', stopId, createdAt: 3 - i, read: false,
      ...(stopId === 'removed' && { taskId: 'old' }),
    });
  }
  const open = () => app.request('/v1/notifications');
  expect(await (await open()).json()).toMatchObject({ items: [
    { id: 'one', label: 'Lịch đã đổi · Bến thuyền' },
    { id: 'two', label: 'Lịch đã đổi · Đại Nội' },
    { id: 'removed', href: null },
  ] });
  expect(decodes.filter(path => path === plan)).toHaveLength(1);
  expect(reads).not.toContain('beta2Trips/tour/teamTasks/old');
  data.set('beta2Accounts/tam/blocks/linh', {});
  const second = 'beta2Accounts/linh/notifications/two';
  data.set(second, { ...data.get(second), actor: 'tam' });
  expect(await (await open()).json()).toMatchObject({ items: [
    { id: 'one', label: 'Lịch đã đổi · Bến thuyền' }, { id: 'two', href: null }, { id: 'removed', href: null },
  ] });
  data.delete('beta2Trips/tour/grants/linh');
  reads.length = 0;
  expect(await (await open()).json()).toMatchObject({ items: Array(3).fill({ href: null }) });
  expect(reads).not.toContain(plan);
});
