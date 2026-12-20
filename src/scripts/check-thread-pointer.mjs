// Exercise the Firestore REST client path with ordinary Auth emulator tokens.
// Admin is limited to arranging fixtures in this ephemeral project.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';

const { GCLOUD_PROJECT: project, FIRESTORE_EMULATOR_HOST: store, FIREBASE_AUTH_EMULATOR_HOST: auth } = process.env;
assert.equal(project, 'demo-tripmate-foundation');
assert(usesFirebaseEmulators());
for (const host of [auth, store]) assert.match(host, /^127\.0\.0\.1:\d+$/);
const admin = getFirebaseAdmin();
const id = () => randomUUID().replaceAll('-', '');
async function member() {
  const email = id() + '@example.test', password = id();
  const { uid } = await admin.auth.createUser({ email, password, emailVerified: true });
  await admin.db.doc('members/' + uid).set({ enabled: true, status: 'active' });
  const response = await fetch('http://' + auth + '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const { idToken } = await response.json();
  assert(idToken);
  return { uid, idToken };
}

const owner = await member(), stranger = await member();
const folder = 'beta2Accounts/' + owner.uid + '/threads';
const path = folder + '/' + id();
const pointer = admin.db.doc(path);
async function check(actor, status, target = path, method = 'GET') {
  const url = 'http://' + store + '/v1/projects/' + project + '/databases/(default)/documents/' + target;
  const response = await fetch(url, { method, headers: actor ? { authorization: 'Bearer ' + actor.idToken } : {} });
  await response.body?.cancel();
  assert.equal(response.status, status, method + ' as ' + (actor === owner ? 'owner' : actor ? 'other member' : 'guest'));
}

await pointer.set({ box: 'main' });
await check(owner, 200);
await check(stranger, 403);
await check(null, 403);
await check(owner, 403, folder);
await check(owner, 403, folder + '/bad-id');
await check(owner, 403, path, 'DELETE');
await pointer.set({ box: 'main', content: 'not a pointer' });
await check(owner, 403);
await pointer.set({ box: 'waiting' });
await check(owner, 403);
await pointer.delete();
await check(owner, 404);
await check(stranger, 403);
await admin.db.doc('members/' + owner.uid).update({ enabled: false });
await check(owner, 403);
console.log('PASS thread pointer reads, deletion, field restrictions, isolation and disabled member');
