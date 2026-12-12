import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc } from 'firebase/firestore';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../lib/firebase-admin.mjs';
import { createAuthOtpHandler } from '../lib/service.mjs';
import { createAuthority } from '../index.ts';

const tripId = `beta2-test-${randomUUID()}`;
const clients: FirebaseApp[] = [];
type Client = Awaited<ReturnType<typeof actor>>;

async function actor(name: string, emailVerified = true) {
  const admin = getFirebaseAdmin();
  const email = `${name}-${tripId}@example.test`;
  const password = 'synthetic-local-account-password';
  const record = await admin.auth.createUser({ email, password, emailVerified });
  await admin.db.doc(`members/${record.uid}`).set({ enabled: true, status: 'active' });
  const app = initializeApp({ projectId: admin.projectId, apiKey: 'emulator-only' }, name + tripId);
  clients.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  const store = getFirestore(app);
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  connectFirestoreEmulator(store, host, Number(port));
  return { uid: record.uid, store, token: await user.getIdToken() };
}

describe.skipIf(!usesFirebaseEmulators())('Trip plan access on Auth and Firestore Emulators', () => {
  const app = createAuthority();
  const path = `beta2Trips/${tripId}`;
  const request = (subject: Client) => app.request(`/v1/trips/${tripId}`, {
    headers: { authorization: `Bearer ${subject.token}` },
  });
  let owner: Client;
  let reader: Client;
  let outsider: Client;
  let unverified: Client;
  const activity = { id: 'stop', title: 'Hội An', date: null, time: null, placeId: null };

  beforeAll(async () => {
    [owner, reader, outsider, unverified] = await Promise.all([
      actor('owner'), actor('reader'), actor('outsider'), actor('pending', false),
    ]);
    const admin = getFirebaseAdmin();
    const trip = { title: 'Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      revision: 1, state: 'OPEN', startDate: null, endDate: null, ownerUid: owner.uid };
    await Promise.all([
      admin.db.doc(path).set(trip),
      admin.db.doc(`${path}/plans/current`).set({ revision: 1, activities: [{ ...activity, sharedNote: 'Meet at the entrance' }] }),
      admin.db.doc(`${path}/projections/current`).set({
        revision: 1, activities: [activity],
        trip: { title: 'Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
          revision: 1, state: 'OPEN', startDate: null, endDate: null },
      }),
      admin.db.doc(`${path}/private/${reader.uid}`).set({ ownerUid: reader.uid, note: 'personal marker' }),
      admin.db.doc(`${path}/grants/${unverified.uid}`).set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null }),
    ]);
  }, 30_000);

  afterAll(async () => { await Promise.all(clients.map(client => deleteApp(client))); });

  it('enforces the four trip roles, field ownership, revocation and both directions of block', async () => {
    const admin = getFirebaseAdmin();
    const signal = 'beta2Accounts/' + owner.uid + '/notifications/' + 'a'.repeat(32);
    const own = doc(owner.store, signal);
    expect((await getDocFromServer(own)).exists()).toBe(false);
    await admin.db.doc(signal).set({ type: 'message', latest: 'example' });
    expect((await getDocFromServer(own)).data()?.latest).toBe('example');
    await expect(getDocFromServer(doc(reader.store, signal))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(setDoc(own, { type: 'message' })).rejects.toMatchObject({ code: 'permission-denied' });
    await admin.db.doc(signal).set({ type: 'invite' });
    await expect(getDocFromServer(own)).rejects.toMatchObject({ code: 'permission-denied' });
    await admin.db.doc(signal).delete();
    const grant = admin.db.doc(`${path}/grants/${reader.uid}`);
    const privatePath = `${path}/private/${reader.uid}`;
    const planPath = `${path}/plans/current`;
    const projectionPath = `${path}/projections/current`;
    expect((await (await request(owner)).json()).role).toBe('OWNER');
    expect((await request(outsider)).status).toBe(404);
    expect((await request(unverified)).status).toBe(403);
    await expect(getDocFromServer(doc(unverified.store, planPath))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(getDocFromServer(doc(owner.store, privatePath))).rejects.toMatchObject({ code: 'permission-denied' });
    for (const role of ['EDITOR', 'COMPANION', 'VIEWER'] as const) {
      await grant.set({ role, state: 'ACTIVE', expiresAt: null });
      const response = await request(reader);
      expect(response.status).toBe(200);
      const result = await response.json();
      expect(result.role).toBe(role);
      if (role === 'VIEWER') {
        expect(result.activities[0]).toEqual(activity);
        await expect(getDocFromServer(doc(reader.store, planPath))).rejects.toMatchObject({ code: 'permission-denied' });
        expect((await getDocFromServer(doc(reader.store, projectionPath))).exists()).toBe(true);
      } else {
        expect(result.activities[0].sharedNote).toBe('Meet at the entrance');
        expect((await getDocFromServer(doc(reader.store, privatePath))).exists()).toBe(true);
      }
      await expect(setDoc(doc(reader.store, planPath), { revision: 2 })).rejects.toMatchObject({ code: 'permission-denied' });
    }
    for (const [from, to] of [[owner, reader], [reader, owner]]) {
      const block = admin.db.doc(`beta2Accounts/${from.uid}/blocks/${to.uid}`);
      await block.set({ blocked: true });
      expect((await request(reader)).status).toBe(404);
      await expect(getDocFromServer(doc(reader.store, projectionPath))).rejects.toMatchObject({ code: 'permission-denied' });
      await block.delete();
    }
    await grant.update({ state: 'REVOKED' });
    const revoked = await request(reader);
    expect(revoked.status).toBe(404);
    expect(await revoked.json()).toEqual({ code: 'unavailable', requestId: expect.any(String) });
    await expect(getDocFromServer(doc(reader.store, projectionPath))).rejects.toMatchObject({ code: 'permission-denied' });
  }, 30_000);

  it('verifies a Firebase account and records a single confirmed OTP receipt', async () => {
    const admin = getFirebaseAdmin();
    const pending = await actor('verify', false);
    let deliveredCode = '';
    const authority = createAuthority({ otp: createAuthOtpHandler({
      ...admin,
      emulatorMode: true,
      sendMail: async (message: { code: string }) => { deliveredCode = message.code; },
    }) });
    const headers = { 'content-type': 'application/json', authorization: `Bearer ${pending.token}` };
    const submit = (action: string, body: object) => authority.request(`/v1/auth/otp/${action}`, {
      method: 'POST', headers, body: JSON.stringify(body),
    });
    expect((await submit('request-verification', {})).status).toBe(200);
    expect(deliveredCode.length).toBe(6);
    const verify = await submit('verify-email', { code: deliveredCode });
    expect(verify.status).toBe(200);
    expect((await admin.auth.getUser(pending.uid)).emailVerified).toBe(true);
    const reference = admin.db.doc(`authOtpChallenges/verify_${pending.uid}`);
    const challenge = (await reference.get()).data()!;
    expect(challenge.status).toBe('confirmed');
    expect((await submit('verify-email', { code: deliveredCode })).status).toBe(200);
    const receipt = (await admin.db.doc(`authOtpReceipts/${challenge.operationId}`).get()).data();
    expect(receipt).toEqual({
      status: 'confirmed', correlationId: challenge.operationId, purpose: 'email_verify', confirmedAt: expect.any(Number),
    });
  }, 30_000);

  it('starts verified sessions without a form and preserves the chosen identity', async () => {
    const fresh = await actor('quickstart');
    const store = getFirebaseAdmin().db;
    await store.doc('members/' + fresh.uid).delete();
    const post = (client: Client, body: object) => app.request('/v1/account/onboarding', {
      method: 'POST', headers: { authorization: 'Bearer ' + client.token, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const auto = { automatic: true };
    expect((await post(unverified, auto)).status).toBe(403);
    expect((await post(fresh, { ...auto, handle: 'forced' })).status).toBe(422);
    const [one, two] = await Promise.all([post(fresh, auto), post(fresh, auto)]);
    expect(one.status).toBe(200);
    const first = await one.json();
    expect(first.handle).toMatch(/^ban-[a-f0-9]{16}$/);
    expect(first.tastes).toEqual([]);
    expect(await two.json()).toEqual(first);
    const rename = { ...first, handle: 'chosen-' + randomUUID().slice(0, 12), displayName: 'An' };
    expect(await (await post(fresh, rename)).json()).toEqual(rename);
    expect((await store.doc('beta2Profiles/' + first.handle).get()).exists).toBe(false);
    expect((await store.doc('members/' + fresh.uid).get()).data()?.profileId).toBe(rename.handle);
    expect((await post(fresh, { ...rename, handle: 'another' })).status).toBe(409);
    expect((await post(reader, first)).status).toBe(409);
    expect(await (await post(fresh, auto)).json()).toEqual(rename);
  }, 30000);

  it('publishes text and guide shares, links places, and forks an immutable guide version', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const handle = 'owner-' + key();
    const enrollment = { handle, displayName: 'Người đi Hội An', tastes: ['Văn hóa', 'Cà phê', 'Đi tự túc'] };
    expect((await call(owner, '/v1/account/onboarding', enrollment)).status).toBe(200);
    expect((await call(reader, '/v1/account/onboarding', enrollment)).status).toBe(409);
    const readerProfile = { ...enrollment, handle: 'reader-' + key(), tastes: [] };
    expect((await call(reader, '/v1/account/onboarding', readerProfile)).status).toBe(200);
    const guestApi = createAuthority({ publicBrowsing: true });
    const reviewPath = '/v1/places/hoi-an/review';
    for (const stars of [3, 4]) expect((await call(owner, reviewPath, { stars, text: 'Hoi An' }, 'PUT')).status).toBe(200);
    const publicPage = await (await guestApi.request(reviewPath + 's')).json();
    expect(publicPage.items).toHaveLength(1);
    expect(publicPage.items[0].stars).toBe(4);
    expect(JSON.stringify(publicPage)).not.toContain(owner.uid);
    const { writeKey } = await import('../src/accounts.ts');
    const reviews = getFirebaseAdmin().db.collection('beta2PlaceReviews/hoi-an/entries');
    await Promise.all(Array.from({ length: 20 }, (_, i) => reviews.doc('hidden-reviewer-' + i).set({
      publicId: writeKey('hidden-reviewer-' + i, 'hoi-an'), stars: 3, text: 'Hidden', updatedAt: 1,
    })));
    const fullPage = await (await guestApi.request(reviewPath + 's')).json();
    expect(fullPage.nextCursor).toMatch(/^[a-f0-9]{32}$/);
    expect(JSON.stringify(fullPage)).not.toContain('hidden-reviewer-');
    const lastPage = await (await guestApi.request(reviewPath + 's?cursor=' + fullPage.nextCursor)).json();
    expect(lastPage.nextCursor).toBeNull();
    expect([...fullPage.items, ...lastPage.items]).toEqual(publicPage.items);
    const guide = {
      operationId: key(), title: 'Ngày quanh phố cổ', destination: 'Hội An', summary: 'Gợi ý chuyến đi',
      tips: 'Dành thời gian cho từng điểm đến.', visibility: 'members',
      itinerary: [{ label: 'Ngày 1', placeIds: ['hoi-an', 'son-tra', 'ha-long'] }],
    };
    const createdGuide = await call(owner, '/v1/guides', guide);
    expect(createdGuide.status, await createdGuide.clone().text()).toBe(200);
    const { id: guideId } = await createdGuide.json();
    const published = await call(reader, `/v1/guides/${guideId}`);
    expect((await published.json()).tier).toBe('explore');
    const copy = { operationId: key(), startDate: null, guideId, version: 1 };
    const first = await call(reader, '/v1/trips/copy', copy);
    expect(first.status, await first.clone().text()).toBe(200);
    const { id: copyId } = await first.json();
    expect(await (await call(reader, '/v1/trips/copy', copy)).json()).toEqual({ id: copyId });
    expect((await call(owner, '/v1/guides', { ...guide, operationId: key(), guideId, title: 'Bản V2' })).status).toBe(200);
    const snapshot = await (await call(reader, `/v1/trips/${copyId}`)).json();
    expect(snapshot.trip).toMatchObject({ title: 'Ngày quanh phố cổ', source: { version: 1, author: handle } });
    const post = { operationId: key(), body: 'Bạn gợi ý gì ở Hội An?', kind: 'status', visibility: 'followers', placeIds: ['hoi-an'], mediaIds: [], guideId: null };
    const publishedPost = await call(owner, '/v1/community', post);
    expect(publishedPost.status, await publishedPost.clone().text()).toBe(200);
    const { id: postId } = await publishedPost.json();
    expect(await (await call(owner, '/v1/community', post)).json()).toEqual({ id: postId });
    expect((await call(reader, `/v1/posts/${postId}`)).status).toBe(404);
    expect((await call(reader, `/v1/posts/${postId}/comments`)).status).toBe(404);
    expect((await call(reader, `/v1/posts/${postId}/comments`, { operationId: key(), body: 'Thử đến Sơn Trà.', placeIds: [] })).status).toBe(404);
    expect((await call(owner, `/v1/profiles/${readerProfile.handle}/follow`, { enabled: true }, 'PUT')).status).toBe(200);
    expect((await call(reader, `/v1/posts/${postId}`)).status).toBe(404);
    expect((await call(reader, `/v1/profiles/${handle}/follow`, { enabled: true }, 'PUT')).status).toBe(200);
    const reply = await call(reader, `/v1/posts/${postId}/comments`, { operationId: key(), body: 'Thử đến Sơn Trà.', placeIds: ['son-tra'] });
    expect(reply.status, await reply.clone().text()).toBe(200);
    const discussion = await call(reader, `/v1/posts/${postId}/comments`);
    expect(discussion.status, await discussion.clone().text()).toBe(200);
    const comments = await discussion.json();
    expect(comments.items[0].placeIds).toEqual(['son-tra']);
    const exported = await call(reader, '/v1/account/export?group=comments');
    expect(exported.status, await exported.clone().text()).toBe(200);
    expect((await exported.json()).items).toHaveLength(1);
    const share = await call(owner, '/v1/community', { ...post, operationId: key(), kind: 'trip', guideId });
    expect(share.status).toBe(200);
    const shareId = (await share.json()).id;
    expect((await (await call(reader, `/v1/posts/${shareId}`)).json()).trip).toMatchObject({ id: guideId, version: 2 });
    const privatePost = await call(owner, '/v1/community', { ...post, operationId: key(), visibility: 'private' });
    expect(privatePost.status).toBe(200);
    const privatePath = `/v1/posts/${(await privatePost.json()).id}`;
    expect((await call(owner, privatePath)).status).toBe(200);
    expect((await call(reader, privatePath)).status).toBe(404);
    expect((await call(reader, privatePath + '/comments', { operationId: key(), body: 'Bình luận', placeIds: [] })).status).toBe(404);
    const publicPost = await call(owner, '/v1/community', { ...post, operationId: key(), visibility: 'public' });
    expect(publicPost.status).toBe(200);
    expect((await call(outsider, `/v1/posts/${(await publicPost.json()).id}`)).status).toBe(200);
    const collection = await call(reader, '/v1/saved-collections', { operationId: key(), title: 'Hội An cuối tuần' });
    const collectionId = (await collection.json()).id;
    const saved = { enabled: true, collectionId };
    const guidePath = `/v1/saved/guide/${guideId}`;
    const postPath = `/v1/saved/post/${postId}`;
    expect((await call(reader, '/v1/saved/son-tra', { enabled: true }, 'PUT')).status).toBe(200);
    expect((await call(reader, '/v1/saved/place/son-tra', saved, 'PUT')).status).toBe(200);
    expect((await call(reader, guidePath, saved, 'PUT')).status).toBe(200);
    expect((await call(reader, postPath, saved, 'PUT')).status).toBe(200);
    const list = async () => (await (await call(reader, `/v1/saved?collectionId=${collectionId}`)).json()).items;
    expect(await list()).toEqual(expect.arrayContaining(['place', 'guide', 'post'].map(kind => expect.objectContaining({ kind, available: true }))));
    expect((await call(reader, `/v1/profiles/${handle}/follow`, { enabled: false }, 'PUT')).status).toBe(200);
    expect((await call(owner, `/v1/guides/${guideId}`, undefined, 'DELETE')).status).toBe(200);
    expect(await list()).toEqual(expect.arrayContaining([
      { kind: 'guide', id: guideId, collectionId, available: false },
      { kind: 'post', id: postId, collectionId, available: false },
    ]));
    expect((await call(reader, guidePath, { enabled: false }, 'PUT')).status).toBe(200);
    expect((await call(reader, postPath, { enabled: false }, 'PUT')).status).toBe(200);
    expect((await call(reader, '/v1/saved/son-tra', { enabled: false }, 'PUT')).status).toBe(200);
    expect(await list()).toEqual([]);
    expect((await (await call(reader, `/v1/trips/${copyId}`)).json()).activities).toHaveLength(3);
    await call(reader, `/v1/profiles/${handle}/follow`, { enabled: true }, 'PUT');
  }, 30_000);

  it('admits five post photo slots and reads an attached private WebP through the authorized post', async () => {
    const bytes = await readFile(new URL('../../../apps/web/public/assets/catalog/hoi-an-thumb.webp', import.meta.url));
    const originalFetch = globalThis.fetch;
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_URL', 'https://storage.example.test');
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_KEY', 'sb_secret_test_only');
    vi.stubGlobal('fetch', async (input: URL | string, options?: RequestInit) => {
      const value = new URL(String(input));
      if (value.hostname !== 'storage.example.test') return originalFetch(input, options);
      const headers = new Headers(options?.headers);
      expect(headers.get('apikey')).toBe('sb_secret_test_only');
      expect(headers.has('authorization')).toBe(false);
      if (options?.method === 'POST') return Response.json({ url: '/object/upload/sign/test?token=synthetic' });
      return new Response(bytes, { headers: { 'content-type': 'image/webp', 'content-length': String(bytes.length) } });
    });
    try {
      const operationId = randomUUID().replaceAll('-', '').slice(0, 20);
      const signed = (index: number) => app.request('/v1/media/upload-intent', {
        method: 'POST', headers: { authorization: `Bearer ${owner.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ scope: 'post', targetId: operationId, index, mime: 'image/webp', bytes: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex') }),
      });
      expect((await signed(5)).status).toBe(422);
      const ticket = await signed(0);
      expect(ticket.status).toBe(200);
      const asset = await ticket.json();
      expect(asset.uploadUrl).toContain('storage.example.test/storage/v1/object/upload/sign/');
      expect(await (await signed(0)).json()).toEqual({ id: asset.id, uploadUrl: null, expiresInSeconds: 0 });
      const published = await app.request('/v1/community', {
        method: 'POST', headers: { authorization: `Bearer ${owner.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ operationId, kind: 'photo', body: 'Ảnh Hội An', visibility: 'followers',
          placeIds: ['hoi-an'], mediaIds: [asset.id], guideId: null }),
      });
      expect(published.status, await published.clone().text()).toBe(200);
      const { id } = await published.json();
      expect((await signed(0)).status).toBe(409);
      const photo = await app.request(`/v1/posts/${id}/media/${asset.id}`, { headers: { authorization: `Bearer ${reader.token}` } });
      expect(photo.status).toBe(200);
      expect((await photo.arrayBuffer()).byteLength).toBe(bytes.length);
      expect((await app.request(`/v1/posts/${id}/media/${asset.id}`)).status).toBe(401);
      expect((await app.request(`/v1/posts/${id}/media/${asset.id}`, { headers: { authorization: `Bearer ${outsider.token}` } })).status).toBe(404);
      const postPath = `/v1/posts/${id}`;
      const requestPost = (token: string, method = 'GET', path = postPath) =>
        app.request(path, { method, headers: { authorization: `Bearer ${token}` } });
      expect((await app.request(postPath, { method: 'DELETE' })).status).toBe(401);
      expect((await (await requestPost(reader.token)).json()).canDelete).toBe(false);
      expect((await requestPost(reader.token, 'DELETE')).status).toBe(404);
      expect((await (await requestPost(owner.token)).json()).canDelete).toBe(true);
      for (let attempt = 0; attempt < 2; attempt++) {
        expect(await (await requestPost(owner.token, 'DELETE')).json()).toEqual({ ok: true });
      }
      for (const path of [postPath, postPath + '/comments', postPath + '/media/' + asset.id]) {
        expect((await requestPost(reader.token, 'GET', path)).status).toBe(404);
      }
      expect((await requestPost(owner.token)).status).toBe(404);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      await getFirebaseAdmin().db.doc(`beta2Accounts/${reader.uid}/following/${owner.uid}`).delete();
    }
  }, 30_000);

  it('applies planner revisions once, isolates expenses and memories, and publishes an allowlist', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const checked = async (result: Response) => {
      expect(result.status, await result.clone().text()).toBe(200);
      return result.json();
    };
    const created = await checked(await call(owner, '/v1/trips', {
      operationId: key(), title: 'Chuyến đi Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-12-11', endDate: '2026-12-13', savedPlaceIds: [],
    }));
    const path = `/v1/trips/${created.id}`;
    const admin = getFirebaseAdmin();
    await admin.db.doc(`beta2Trips/${created.id}/grants/${reader.uid}`).set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
    const input = {
      action: 'save-stop', operationId: key(), baseRevision: 1, stopId: 'stop-one',
      fields: { title: 'Dạo phố', placeId: 'hoi-an', date: '2026-12-11', time: '00:00', dayIndex: null, sharedNote: 'Public to the group' },
      privateNote: 'Only actor B',
    };
    // Simulate a response lost after the write reached the authority.
    const lostResponse = await call(reader, path + '/apply', input);
    expect(lostResponse.status).toBe(200);
    const retry = await checked(await call(reader, path + '/apply', input));
    expect(retry.revision).toBe(2);
    expect(await checked(await call(reader, `/v1/operations/${input.operationId}`))).toEqual(retry);
    const stale = await call(owner, path + '/apply', { ...input, operationId: key() });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: 'conflict', currentRevision: 2 });
    const plan = await checked(await call(owner, path));
    expect(plan.activities).toHaveLength(1);
    expect(plan.activities[0].time).toBe('00:00');
    expect(JSON.stringify(plan)).not.toContain(input.privateNote);
    expect((await checked(await call(reader, path + '/private'))).stopNotes['stop-one']).toBe(input.privateNote);
    expect((await checked(await call(owner, path + '/private'))).stopNotes).toEqual({});
    await checked(await call(reader, path + '/apply', { action: 'check-in', operationId: key(), baseRevision: 2, stopId: 'stop-one' }));
    expect((await checked(await call(reader, `/v1/memories?tripId=${created.id}`))).items).toMatchObject([{ timezone: 'Asia/Ho_Chi_Minh' }]);
    expect((await checked(await call(owner, `/v1/memories?tripId=${created.id}`))).items).toHaveLength(0);
    const privateExpense = { operationId: key(), baseRevision: 2, originalAmount: 900000, currency: 'VND', category: 'Ăn uống',
      visibility: 'private', note: 'Private expense', splitWith: [] };
    await checked(await call(reader, path + '/expenses', privateExpense));
    expect((await checked(await call(owner, path + '/expenses/overview'))).actual).toEqual({});
    const shared = await checked(await call(owner, path + '/expenses', { ...privateExpense, originalAmount: 100000, operationId: key(), baseRevision: 3, visibility: 'shared', note: 'Group expense' }));
    const overview = await checked(await call(owner, path + '/expenses/overview'));
    expect(overview.actual.VND).toBe(100000);
    expect(overview.privateActual).toEqual({});
    expect(await checked(await call(reader, path + '/expenses/overview'))).toMatchObject({
      sharedActual: { VND: 100000 }, privateActual: { VND: 900000 },
    });
    expect(overview.split[0]).toMatchObject({ from: reader.uid, to: owner.uid, minorAmount: 50000 });
    await checked(await call(reader, path + '/settlements', { ...overview.split[0], operationId: key() }));
    expect((await checked(await call(owner, path + '/expenses/overview'))).split).toEqual([]);
    const preview = await checked(await call(owner, path + '/share/preview'));
    expect(preview.itinerary[0].placeIds).toEqual(['hoi-an']);
    expect(preview.itinerary[0].stops).toBeUndefined();
    const detailed = await checked(await call(owner, path + '/share/preview?schedule=1'));
    expect(detailed.itinerary[0].stops).toEqual([{ title: 'Dạo phố', time: '00:00', placeId: 'hoi-an' }]);
    expect(JSON.stringify(detailed)).not.toMatch(/Only actor B|Group expense|Private expense|Public to the group|2026-12-11|stop-one/);
    expect(preview.costRange).toEqual({ currency: 'VND', min: 0, max: 500000 });
    expect(JSON.stringify(preview)).not.toMatch(/Only actor B|Group expense|Private expense|Public to the group/);
    const publishInput = { operationId: key(), baseRevision: preview.revision, summary: 'Đi bộ quanh phố', tips: 'Dành thời gian ngắm phố', visibility: 'members' };
    expect((await call(owner, path + '/share/guide', { ...publishInput, travelMonth: '2026-13' })).status).toBe(422);
    expect((await call(owner, path + '/share/guide', { ...publishInput, costRange: { currency: 'VND', min: 1, max: 2 } })).status).toBe(422);
    const published = await checked(await call(owner, path + '/share/guide', {
      ...publishInput, travelMonth: '2026-11',
    }));
    expect(await checked(await call(reader, `/v1/guides/${published.id}`))).toMatchObject({ tier: 'personal', travelMonth: '2026-11', costRange: preview.costRange });
    const remove = { operationId: key(), baseRevision: 4, visibility: 'shared' };
    await checked(await call(owner, path + `/expenses/${shared.id}`, remove, 'DELETE'));
    expect((await checked(await call(owner, path + '/expenses/overview'))).actual).toEqual({});
    expect((await checked(await call(owner, path + `/expenses/${shared.id}`, remove, 'DELETE'))).revision).toBe(5);
  }, 45_000);

  it('binds invites to the recipient, keeps chat separate from grants, and redacts revoked links', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const checked = async (result: Response) => {
      expect(result.status, await result.clone().text()).toBe(200);
      return result.json();
    };
    const store = getFirebaseAdmin().db;
    const ownerHandle = (await store.doc(`beta2Accounts/${owner.uid}`).get()).data()!.handle;
    const readerHandle = (await store.doc(`beta2Accounts/${reader.uid}`).get()).data()!.handle;
    const { id: threadId } = await checked(await call(owner, '/v1/inbox', { handle: readerHandle }));
    const thread = `/v1/inbox/${threadId}`;
    const waiting = await checked(await call(reader, '/v1/inbox?box=waiting'));
    expect(waiting.items[0]).toMatchObject({ id: threadId, canAccept: true });
    const message = { operationId: key(), messageId: key(), text: 'Tin nhắn kiểm thử', attachment: { type: 'trip', id: tripId } };
    const sent = await checked(await call(owner, thread + '/messages', message));
    expect(await checked(await call(owner, thread + '/messages', message))).toEqual(sent);
    const before = await checked(await call(reader, thread + '/messages'));
    expect(before.items).toHaveLength(1);
    expect(before.items[0].attachment).toEqual({ available: false });
    expect((await checked(await call(owner, '/v1/account/export?group=messages'))).items).toHaveLength(1);
    expect((await checked(await call(reader, '/v1/account/export?group=messages'))).items).toHaveLength(0);
    expect((await call(outsider, thread + '/messages')).status).toBe(404);
    await checked(await call(reader, thread + '/accept', {}));
    expect((await checked(await call(reader, '/v1/inbox?box=main'))).items).toContainEqual(expect.objectContaining({ id: threadId, pending: false }));

    const outsiderHandle = 'guest-' + key();
    await checked(await call(outsider, '/v1/account/onboarding', { handle: outsiderHandle, displayName: 'Bạn trong nhóm chat', tastes: [] }));
    expect((await call(outsider, '/v1/inbox', { tripId })).status).toBe(404);
    const { id: groupId } = await checked(await call(owner, '/v1/inbox', { tripId }));
    expect(groupId).not.toBe(threadId);
    expect(await checked(await call(owner, '/v1/inbox', { tripId }))).toEqual({ id: groupId });
    const group = `/v1/inbox/${groupId}`;
    expect((await call(outsider, group + '/messages')).status).toBe(404);
    await checked(await call(owner, `${group}/members/${outsiderHandle}`, { enabled: true }, 'PUT'));
    await checked(await call(owner, `${group}/members/${readerHandle}`, { enabled: true }, 'PUT'));
    const outsiderView = await checked(await call(outsider, group));
    expect(outsiderView).toMatchObject({ kind: 'trip', canManage: false });
    expect(outsiderView).not.toHaveProperty('tripId');
    expect((await call(outsider, `/v1/trips/${tripId}`)).status).toBe(404);
    await checked(await call(owner, group + '/messages', message));
    const groupMessages = async (client: Client) => (await checked(await call(client, group + '/messages'))).items;
    expect((await groupMessages(outsider))[0]).toMatchObject({ attachment: { available: false }, sender: { handle: ownerHandle } });
    expect((await groupMessages(outsider))[0].attachment).toEqual({ available: false });
    expect((await groupMessages(owner))[0].attachment).toMatchObject({ available: true, title: 'Hội An' });
    expect((await call(outsider, `${group}/members/${readerHandle}`, { enabled: false }, 'PUT')).status).toBe(404);
    await expect(getDocFromServer(doc(outsider.store, `beta2Threads/${groupId}`))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(getDocFromServer(doc(outsider.store, `${path}/plans/current`))).rejects.toMatchObject({ code: 'permission-denied' });

    const invitation = await checked(await call(owner, `/v1/trips/${tripId}/invites`, { operationId: key(), handle: readerHandle, role: 'VIEWER' }));
    const stale = await checked(await call(owner, `/v1/trips/${tripId}/invites`, { operationId: key(), handle: readerHandle, role: 'EDITOR' }));
    const link = `/v1/invites/${invitation.id}`;
    const wrongIdentity = await call(outsider, link);
    expect(wrongIdentity.status).toBe(404);
    expect(await wrongIdentity.json()).toEqual({ code: 'unavailable', requestId: expect.any(String) });
    expect((await checked(await call(reader, link))).role).toBe('VIEWER');
    await checked(await call(reader, link + '/accept', {}));
    const after = await checked(await call(reader, thread + '/messages'));
    expect(after.items[0].attachment).toMatchObject({ available: true, title: 'Hội An' });
    expect((await groupMessages(reader))[0].attachment).toMatchObject({ available: true, title: 'Hội An' });
    const denied = await call(reader, `/v1/trips/${tripId}/apply`, {
      action: 'remove-stop', operationId: key(), baseRevision: 1, stopId: 'stop',
    });
    expect(denied.status).toBe(403);
    await checked(await call(owner, `/v1/trips/${tripId}/members/${reader.uid}`, { role: null }, 'PUT'));
    expect((await checked(await call(reader, thread + '/messages'))).items[0].attachment).toEqual({ available: false });
    expect((await groupMessages(reader))[0].attachment).toEqual({ available: false });
    const scopedId = key();
    const board = '/v1/community?groupId=' + groupId;
    const detail = '/v1/posts/' + scopedId;
    await store.doc('beta2Threads/' + groupId).update({ hasPosts: true });
    await store.doc('beta2Posts/' + scopedId).create({
      groupId, uid: owner.uid, kind: 'status', visibility: 'private', body: 'Chỉ trong nhóm',
      createdAt: Date.now(), mediaIds: [], placeIds: [], guideId: null, withdrawn: false,
    });
    expect((await checked(await call(outsider, board))).items[0]).toMatchObject({ id: scopedId, groupId });
    await checked(await call(outsider, detail + '/comments', { operationId: key(), body: 'Đã rõ', placeIds: [] }));
    expect((await checked(await call(reader, detail + '/comments'))).items).toHaveLength(1);
    expect((await checked(await call(reader, '/v1/community'))).items.some((item: { id: string }) => item.id === scopedId)).toBe(false);
    await checked(await call(owner, `${group}/members/${outsiderHandle}`, { enabled: false }, 'PUT'));
    expect((await call(outsider, group + '/messages')).status).toBe(404);
    for (const target of [board, detail, detail + '/comments']) expect((await call(outsider, target)).status).toBe(404);
    expect((await call(outsider, detail + '/comments', { operationId: key(), body: 'Sau thu hồi', placeIds: [] })).status).toBe(404);
    const notice = (await checked(await call(reader, '/v1/notifications?mode=all'))).items.find((row: { id: string }) => row.id === invitation.id);
    expect(notice).toMatchObject({ label: 'Nội dung này hiện không khả dụng.', href: null });
    expect((await call(reader, link)).status).toBe(404);

    expect((await call(reader, `/v1/invites/${stale.id}/accept`, {})).status).toBe(404);
    expect((await call(reader, `/v1/trips/${tripId}`)).status).toBe(404);
    const audit = store.collection(`beta2Trips/${tripId}/audit`);
    expect((await audit.where('action', '==', 'revoked').get()).size).toBe(1);
    await expect(getDocFromServer(doc(reader.store, (await audit.limit(1).get()).docs[0].ref.path))).rejects.toMatchObject({ code: 'permission-denied' });
    const storyId = 'emulated-story-' + key();
    const storyRef = store.doc(`beta2Stories/${storyId}`);
    await storyRef.set({ uid: owner.uid, caption: 'Story kiểm thử', photoId: 'unused-photo', expiresAt: Date.now() + 60_000 });
    expect((await call(reader, '/v1/stories')).status).toBe(404);
    const enabled = createAuthority({ storiesEnabled: true });
    const storyReply = { text: 'Chào bạn', operationId: key(), messageId: key() };
    const reply = () => enabled.request(`/v1/stories/${storyId}/reply`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${reader.token}` }, body: JSON.stringify(storyReply),
    });
    expect(await checked(await reply())).toEqual({ id: threadId });
    await storyRef.update({ expiresAt: Date.now() - 1 });
    expect((await reply()).status).toBe(404);
    await checked(await call(reader, `/v1/profiles/${ownerHandle}/block`, { enabled: true }, 'PUT'));
    expect((await call(owner, thread + '/messages')).status).toBe(404);
    expect((await call(reader, thread + '/messages')).status).toBe(404);
    await store.doc(`beta2Trips/${tripId}/grants/${outsider.uid}`).set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
    const transfer = { uid: outsider.uid, baseRevision: 1, operationId: key() };
    expect((await checked(await call(owner, `/v1/trips/${tripId}/transfer`, transfer))).revision).toBe(2);
    expect((await checked(await call(outsider, `/v1/trips/${tripId}`))).role).toBe('OWNER');
    expect((await checked(await call(owner, `/v1/trips/${tripId}`))).role).toBe('EDITOR');
  }, 45_000);

  it('reports deletion progress using the opaque receipt after the test account is removed', async () => {
    const admin = getFirebaseAdmin();
    const subject = await actor('erase');
    const email = (await admin.auth.getUser(subject.uid)).email!;
    let code = '';
    const authority = createAuthority({ otp: createAuthOtpHandler({
      ...admin, emulatorMode: true,
      sendMail: async (message: { code: string }) => { code = message.code; },
    }) });
    const post = (path: string, body: object) => authority.request(path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    expect((await post('/v1/auth/otp/request-data-deletion', { email })).status).toBe(200);
    const requested = await post('/v1/auth/otp/confirm-data-deletion', { email, code });
    expect(requested.status).toBe(200);
    const { receiptId } = await requested.json();
    const check = async (status: string) => {
      const result = await post('/v1/account/deletion-status', { receiptId });
      expect(result.status).toBe(200);
      expect(await result.json()).toEqual({ status });
    };
    await check('requested');
    const cli = fileURLToPath(new URL('../privacy-operator.ts', import.meta.url));
    const run = (action: string, ...args: string[]) => promisify(execFile)(process.execPath, ['--experimental-strip-types', cli, action, subject.uid, ...args]);
    await run('begin');
    await check('processing');
    await expect(run('complete', 'local-erasure-proof')).rejects.toHaveProperty('code', 1);
    await admin.auth.deleteUser(subject.uid);
    await admin.db.doc(`members/${subject.uid}`).delete();
    await run('complete', 'local-erasure-proof');
    await check('completed');
  }, 30_000);
});
