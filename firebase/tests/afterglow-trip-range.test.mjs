import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, serverTimestamp, setDoc, Timestamp, writeBatch } from 'firebase/firestore';

if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8081' ||
    process.env.GCLOUD_PROJECT !== 'demo-tripmate-foundation') {
  throw new Error('Use the isolated range-test emulator on port 8081');
}
let env;
const hash = value => createHash('sha256').update(String(value)).digest('hex');
const uid = 'range-test-owner';
const day = n => ({ label: n === 1 ? 'Start planning' : `Day ${n}`, stops: [] });
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: {
    host: '127.0.0.1', port: 8081,
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
  } });
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'members', uid), { enabled: true, profileId: 'range-owner' });
    await setDoc(doc(db, 'catalog/current'), { releaseId: 'range-release' });
    await setDoc(doc(db, 'catalogReleases/range-release/destinations/singapore'), { name: 'Singapore' });
  });
});
after(async () => { await env?.cleanup(); });

async function attempt({ count = 3, startDay = 20787, days = Array.from({ length: count }, (_, i) => day(i + 1)), bindingCount = count } = {}) {
  const db = env.authenticatedContext(uid).firestore();
  const tripId = doc(collection(db, 'tripMeta')).id;
  const op = doc(collection(db, `users/${uid}/tripOperations`)).id;
  const issuedAt = Timestamp.now();
  const digest = hash(['create-v1', 'singapore', 'Asia/Singapore', startDay ?? '-', '-', hash('Range trip'), hash('Singapore'), bindingCount].join('|'));
  await assertSucceeds(setDoc(doc(db, `users/${uid}/recoveryJournal/${op}`), {
    environment: 'demo-tripmate-foundation', kind: 'CREATE', targetId: tripId,
    base: 0, issuedAt, digest,
  }));
  const batch = writeBatch(db);
  batch.set(doc(db, 'tripMeta', tripId), { schema: 1, ownerId: uid, title: 'Range trip',
    state: 'OPEN', revision: 1, origin: null, destinationId: 'singapore', destinationName: 'Singapore',
    zone: 'Asia/Singapore', startDay, initialDayCount: count, lastOperationId: op,
    createOperationId: op, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  batch.set(doc(db, 'tripPlans', tripId), { schema: 1, tripId, days });
  batch.set(doc(db, `users/${uid}/tripOperations/${op}`), { targetId: tripId, kind: 'CREATE',
    revision: 1, issuedAt, committedAt: serverTimestamp() });
  return { db, tripId, commit: batch.commit() };
}

test('a dated three-day trip is bound to its creation journal and persisted', async () => {
  const result = await attempt();
  await assertSucceeds(result.commit);
  assert.equal((await getDoc(doc(result.db, 'tripMeta', result.tripId))).data().initialDayCount, 3);
  assert.deepEqual((await getDoc(doc(result.db, 'tripPlans', result.tripId))).data().days, [day(1), day(2), day(3)]);
});
test('reject mismatched journal, malformed days, undated multi-day and more than seven days', async () => {
  for (const options of [
    { bindingCount: 2 },
    { days: [day(1), { label: 'Day 2', stops: [{ title: 'Injected' }] }, day(3)] },
    { startDay: null },
    { count: 8 },
  ]) {
    await assertFails((await attempt(options)).commit);
  }
});
