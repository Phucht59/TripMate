import { OpenAPIHono } from '@hono/zod-openapi';
import { messageHeadRepresentation, shortcutRepresentation } from '@tripmate/api-contract/connection';
import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import { expect, it } from 'vitest';
import { writeKey } from '../src/accounts.ts';
import { ApiError, type ApiEnv, type ApiScope } from '../src/http.ts';
import { registerInbox, sendMessage } from '../src/inbox.ts';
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
    create(item: {path: string}, value: DocumentData) {
      expect(data.has(item.path)).toBe(false);
      data.set(item.path, value);
    },
    set(item: {path: string}, value: DocumentData) { data.set(item.path, value); },
    update(item: {path: string}, value: DocumentData) {
      data.set(item.path, {...data.get(item.path), ...value});
    },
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
  return { app, data, reads, batches, decodes, store };
}

it('moves a new conversation from page two above legacy rooms, below pins, with no duplicate or stale pages', async () => {
  const { app, data, store } = fixture();
  const ids = Array.from({length: 24}, (_, i) => 'room' + String(i).padStart(2,'0'));
  for (const id of ids) {
    data.set('beta2Accounts/linh/threads/' + id, {box:'main'});
    data.set('beta2Threads/' + id, {people:['linh', id === ids[23] ? 'tam' : 'mai']});
  }
  const path = '/v1/inbox?pinOrder=1';
  const open = async (cursor?: string) => {
    const response = await app.request(path + (cursor ? '&cursor=' + cursor : ''));
    expect(response.status).toBe(200);
    return response.json() as Promise<{items:{id:string;pinned?:boolean}[];nextCursor:string;activityRevision:number}>;
  };
  const legacy = await open();
  expect(legacy.items.map(thread => thread.id)).toEqual(ids.slice(0,20));
  const message = {messageId:'newest', operationId:'deliver-newest-message', text:'Xin chào', attachment:null};
  await sendMessage(store, 'tam', ids[23], message);
  expect((await open()).items[0].id).toBe(ids[23]);
  expect((await app.request(path + '&cursor=' + legacy.nextCursor)).status).toBe(409);
  const pin = await app.request('/v1/inbox/' + ids[22] + '/pin', {
    method:'PUT', headers:{'content-type':'application/json'}, body:JSON.stringify({pinned:true,revision:0}),
  });
  expect(pin.status).toBe(200);
  await sendMessage(store, 'linh', ids[21], {...message, messageId:'another'});
  await sendMessage(store, 'tam', ids[23], message);
  const first = await open();
  expect(first.activityRevision).toBe(2);
  expect(first.items[0].pinned).toBe(true);
  const last = await open(first.nextCursor);
  expect([...first.items, ...last.items].map(room => room.id)).toEqual([ids[22],ids[21],ids[23],...ids.slice(0,21)]);
  expect(last.nextCursor).toBeNull();
  const shortcut = await app.request('/v1/inbox', {headers:{accept:shortcutRepresentation}});
  expect(await shortcut.json()).toMatchObject({firstId:ids[22]});
  data.set('beta2Accounts/tam/blocks/linh', {});
  expect((await open()).items.some(room=>room.id===ids[23])).toBe(false);
  await expect(sendMessage(store,'linh',ids[23],message)).rejects.toMatchObject({status:404});
});

it('only promotes permitted recipients and holds waiting requests out of the main inbox until accepted', async () => {
  const { app, data, store } = fixture();
  const message = {messageId:'newest', operationId:'deliver-newest-message', text:'Xin chào', attachment:null};
  data.set('beta2Threads/request', {people:['linh','tam'], pendingRecipient:'linh', startedBy:'tam'});
  data.set('beta2Accounts/linh/threads/request', {box:'waiting'});
  await sendMessage(store,'tam','request',message);
  expect(data.get('beta2Accounts/linh')?.inboxRecent).toBeUndefined();
  expect(data.get('beta2Accounts/tam')?.inboxRecent.ids).toEqual(['request']);
  expect((await app.request('/v1/inbox/request/accept',{method:'POST'})).status).toBe(200);
  expect(data.get('beta2Accounts/linh')?.inboxRecent).toEqual({revision:1,ids:['request']});
  data.set('beta2Threads/room', {tripId:'tour', startedBy:'mai', people:['linh','mai','tam']});
  data.set('beta2Accounts/tam/blocks/mai', {});
  await sendMessage(store, 'mai', 'room', message);
  expect(data.get('beta2Accounts/linh')?.inboxRecent).toEqual({revision:2, ids:['room','request']});
  expect(data.get('beta2Accounts/tam')?.inboxRecent.ids).toEqual(['request']);
  expect(data.get('beta2Accounts/mai')?.inboxRecent).toEqual({revision:1, ids:['room']});
});

it('checks group members, trip access and unread sender once per path, then rechecks on the next open', async () => {
  const { app, data, reads } = fixture();
  const id = writeKey('room', 'message');
  data.set('beta2Accounts/linh/notifications/' + id, {
    type: 'message', targetId: 'room', read: false, actor: 'mai', placePin:'ha-long',createdAt:1000,
  });
  const open = () => app.request('/v1/inbox/room?unread=1');
  expect(await (await open()).json()).toMatchObject({ tripId: 'tour',unreadPreview:{at:1000,place:'Vịnh Hạ Long'}, unreadNotice: { id, version: '23_5' } });
  expect(reads).toHaveLength(10);
  expect(new Set(reads).size).toBe(reads.length);
  data.set('beta2Accounts/mai/blocks/linh', {});
  const blocked = await (await open()).json();
  expect(blocked).toMatchObject({ title: 'Nhóm chuyến đi', members: [{ handle: 'linh' }] });
  expect(blocked).not.toHaveProperty('unreadNotice');
  expect(blocked).not.toHaveProperty('unreadPreview');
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
  // One additional owner snapshot supplies the same pins and recent order as the full list.
  expect(reads).toHaveLength(13);
  expect(reads).not.toContain('members/linh');
  expect(reads.filter(path=>path==='beta2Accounts/linh')).toHaveLength(1);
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
