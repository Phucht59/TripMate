import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
      admin.db.doc(`${path}/projections/current`).set({ revision: 1, activities: [activity] }),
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
});
