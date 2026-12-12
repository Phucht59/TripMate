// Read-only checks against the isolated interactive-demo emulators.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, documentId, getDocsFromServer, limit, query, where } from 'firebase/firestore';

const projectId = 'demo-tripmate-foundation';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.equal(process.env.TRIPMATE_RUN_KIND, 'interactive-demo');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');

async function fixtureId(role) {
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${role}@tripmate.test`, password: 'TripMateFixtureOnly-2026', returnSecureToken: true }),
    signal: AbortSignal.timeout(10000),
  });
  assert.ok(response.ok, `Synthetic ${role} sign-in failed`);
  return (await response.json()).localId;
}

const [owner, member] = await Promise.all([fixtureId('owner'), fixtureId('member')]);
const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } });
try {
  const ownerDb = env.authenticatedContext(owner).firestore();
  const memberDb = env.authenticatedContext(member).firestore();
  const prefix = randomBytes(10).toString('hex');
  const keys = Array.from({ length: 25 }, (_, i) => `guide:qa-${prefix}-${i}:v1`);
  const lookup = (db, uid, values, count = 20) => query(
    collection(db, `users/${uid}/bookmarks`), where(documentId(), 'in', values), limit(count),
  );
  const start = performance.now();
  const first = await assertSucceeds(getDocsFromServer(lookup(ownerDb, owner, keys.slice(0, 20))));
  const second = await assertSucceeds(getDocsFromServer(lookup(ownerDb, owner, keys.slice(20))));
  assert.equal(first.size + second.size, 0);
  await assertFails(getDocsFromServer(lookup(memberDb, owner, keys.slice(0, 20))));
  await assertFails(getDocsFromServer(lookup(ownerDb, owner, keys.slice(0, 20), 21)));
  console.log(JSON.stringify({ checks: ['25 IDs in two bounded owner queries', 'other member denied', 'limit 21 denied'], matchingDocuments: 0, elapsedMs: Math.round(performance.now() - start) }));
} finally {
  await env.cleanup();
}
