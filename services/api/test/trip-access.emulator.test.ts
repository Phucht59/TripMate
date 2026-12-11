import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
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
    const post = { operationId: key(), body: 'Bạn gợi ý gì ở Hội An?', kind: 'status', visibility: 'members', placeIds: ['hoi-an'], mediaIds: [], guideId: null };
    const publishedPost = await call(owner, '/v1/community', post);
    expect(publishedPost.status, await publishedPost.clone().text()).toBe(200);
    const { id: postId } = await publishedPost.json();
    expect(await (await call(owner, '/v1/community', post)).json()).toEqual({ id: postId });
    const reply = await call(reader, `/v1/posts/${postId}/comments`, { operationId: key(), body: 'Thử đến Sơn Trà.', placeIds: ['son-tra'] });
    expect(reply.status, await reply.clone().text()).toBe(200);
    const discussion = await call(reader, `/v1/posts/${postId}/comments`);
    expect(discussion.status, await discussion.clone().text()).toBe(200);
    const comments = await discussion.json();
    expect(comments.items[0].placeIds).toEqual(['son-tra']);
    const share = await call(owner, '/v1/community', { ...post, operationId: key(), kind: 'trip', guideId });
    expect(share.status).toBe(200);
    const shareId = (await share.json()).id;
    expect((await (await call(reader, `/v1/posts/${shareId}`)).json()).trip).toMatchObject({ id: guideId, version: 2 });
    expect((await call(reader, '/v1/saved/son-tra', { enabled: true }, 'PUT')).status).toBe(200);
    expect((await call(reader, '/v1/saved/son-tra', { enabled: false }, 'PUT')).status).toBe(200);
    expect((await (await call(reader, `/v1/trips/${copyId}`)).json()).activities).toHaveLength(3);
  }, 30_000);

  it('admits five post photo slots and reads an attached private WebP through the authorized post', async () => {
    const bytes = await readFile(new URL('../../../apps/web/public/assets/catalog/hoi-an-thumb.webp', import.meta.url));
    const originalFetch = globalThis.fetch;
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_URL', 'https://storage.example.test');
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_KEY', 'synthetic-storage-test-key');
    vi.stubGlobal('fetch', async (input: URL | string, options?: RequestInit) => {
      const value = new URL(String(input));
      if (value.hostname !== 'storage.example.test') return originalFetch(input, options);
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
      const published = await app.request('/v1/community', {
        method: 'POST', headers: { authorization: `Bearer ${owner.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ operationId, kind: 'photo', body: 'Ảnh Hội An', visibility: 'members',
          placeIds: ['hoi-an'], mediaIds: [asset.id], guideId: null }),
      });
      expect(published.status, await published.clone().text()).toBe(200);
      const { id } = await published.json();
      const photo = await app.request(`/v1/posts/${id}/media/${asset.id}`, { headers: { authorization: `Bearer ${reader.token}` } });
      expect(photo.status).toBe(200);
      expect((await photo.arrayBuffer()).byteLength).toBe(bytes.length);
      expect((await app.request(`/v1/posts/${id}/media/${asset.id}`)).status).toBe(401);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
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
    expect((await checked(await call(reader, `/v1/memories?tripId=${created.id}`))).items).toHaveLength(1);
    expect((await checked(await call(owner, `/v1/memories?tripId=${created.id}`))).items).toHaveLength(0);
    const privateExpense = { operationId: key(), baseRevision: 2, originalAmount: 100000, currency: 'VND', category: 'Ăn uống',
      visibility: 'private', note: 'Private expense', splitWith: [] };
    await checked(await call(reader, path + '/expenses', privateExpense));
    expect((await checked(await call(owner, path + '/expenses/overview'))).actual).toEqual({});
    await checked(await call(owner, path + '/expenses', { ...privateExpense, operationId: key(), baseRevision: 3, visibility: 'shared', note: 'Group expense' }));
    const overview = await checked(await call(owner, path + '/expenses/overview'));
    expect(overview.actual.VND).toBe(100000);
    expect(overview.split[0]).toMatchObject({ from: reader.uid, to: owner.uid, minorAmount: 50000 });
    await checked(await call(reader, path + '/settlements', { ...overview.split[0], operationId: key() }));
    expect((await checked(await call(owner, path + '/expenses/overview'))).split).toEqual([]);
    const preview = await checked(await call(owner, path + '/share/preview'));
    expect(preview.itinerary[0].placeIds).toEqual(['hoi-an']);
    expect(JSON.stringify(preview)).not.toMatch(/Only actor B|Group expense|Private expense|Public to the group/);
    const published = await checked(await call(owner, path + '/share/guide', {
      operationId: key(), baseRevision: preview.revision, summary: 'Đi bộ quanh phố', tips: 'Dành thời gian ngắm phố', visibility: 'members',
    }));
    expect((await checked(await call(reader, `/v1/guides/${published.id}`))).tier).toBe('personal');
  }, 45_000);
});
