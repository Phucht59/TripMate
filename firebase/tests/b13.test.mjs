import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, getDocsFromServer, limit, onSnapshot,
  orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { processEdit } from '../editor-b06.mjs';
import { editDigest } from '../plan-b06.mjs';
import { publishB04 } from '../publish-b04.mjs';
import { purgeTrip } from '../privacy-b12.mjs';

const fixture = 'demo-tripmate-foundation';
const sandbox = 'tripmate-unprovisioned-test';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.GCLOUD_PROJECT !== fixture ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') {
  throw new Error('Run B13 tests only in the canonical emulator.');
}

let env;
const local = uid => env.authenticatedContext(uid).firestore();
// These unsigned identities exist only inside the same local emulator.
const candidate = (uid, aud = sandbox, provider = 'password') =>
  env.authenticatedContext(uid, {aud, firebase: {sign_in_provider: provider}}).firestore();
const admin = task => env.withSecurityRulesDisabled(context => task(context.firestore()));
const read = (db, path) => getDocFromServer(doc(db, path));
const id = db => doc(collection(db, 'tripMeta')).id;
const journal = (uid, op) => `users/${uid}/recoveryJournal/${op}`;

before(async () => {
  env = await initializeTestEnvironment({projectId: fixture, firestore: {
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
    host: '127.0.0.1', port: 8080,
  }});
});
beforeEach(async () => {
  await env.clearFirestore();
  await admin(async db => {
    await setDoc(doc(db, 'members/owner'), {enabled: true, sandboxSynthetic: true});
    await setDoc(doc(db, 'members/other'), {enabled: true});
    await publishB04(db);
  });
});
after(async () => { await env?.cleanup(); });

function record(target, environment) {
  const hash = value => createHash('sha256').update(value).digest('hex');
  const digest = hash(['create-v1', 'porto-vela', 'Europe/Lisbon', '-', '-',
    hash('Local sync test'), hash('Porto Vela')].join('|'));
  return {environment, targetId: target, kind: 'CREATE', base: 0,
    issuedAt: Timestamp.now(), digest};
}

function create(db, op, entry) {
  const batch = writeBatch(db);
  const target = entry.targetId;
  batch.set(doc(db, 'tripMeta', target), {schema: 1, ownerId: 'owner',
    state: 'OPEN', revision: 1, title: 'Local sync test', destinationId: 'porto-vela',
    destinationName: 'Porto Vela', zone: 'Europe/Lisbon', origin: null, startDay: null,
    createOperationId: op, lastOperationId: op, createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()});
  batch.set(doc(db, 'tripPlans', target), {schema: 1, tripId: target,
    days: [{label: 'Start planning', stops: []}]});
  batch.set(doc(db, 'users/owner/tripOperations', op), {kind: 'CREATE', targetId: target,
    issuedAt: entry.issuedAt, revision: 1, committedAt: serverTimestamp()});
  return batch.commit();
}

test('B13-R01 alternate audience requires project admission, password and synthetic membership', async () => {
  const pilot = candidate('owner');
  await assertFails(read(pilot, 'members/owner'));
  await assertFails(setDoc(doc(pilot, 'runtimeAdmission/current'), {project: sandbox, sparkApproved: true}));
  await admin(db => setDoc(doc(db, 'runtimeAdmission/current'),
    {project: sandbox, sparkApproved: true, review: 'TEST-ONLY'}));
  await assertSucceeds(read(pilot, 'members/owner'));
  await assertSucceeds(read(pilot, 'runtimeAdmission/current'));
  await assertFails(read(candidate('owner', 'tripmate-foreign-test'), 'members/owner'));
  await assertFails(read(candidate('owner', sandbox, 'custom'), 'members/owner'));
  await assertFails(read(candidate('other'), 'members/other'));
  await assertFails(read(candidate('non-member'), 'catalog/current'));
  await assertFails(read(local('owner'), 'runtimeAdmission/current'));

  const trip = id(pilot), op = id(pilot), target = doc(pilot, journal('owner', op));
  await assertFails(setDoc(target, record(trip, fixture)));
  await assertFails(setDoc(target, record(trip, 'CLOUD_SANDBOX/other-test')));
  const admitted = record(trip, 'CLOUD_SANDBOX/' + sandbox);
  await assertSucceeds(setDoc(target, admitted));
  const foreign = journal('owner', id(pilot));
  await admin(db => setDoc(doc(db, foreign), record(id(db), fixture)));
  await assertFails(read(pilot, foreign));
  await assertFails(getDocsFromServer(query(collection(pilot, 'users/owner/recoveryJournal'), limit(12))));
  const page = await assertSucceeds(getDocsFromServer(query(
    collection(pilot, 'users/owner/recoveryJournal'),
    where('environment', '==', 'CLOUD_SANDBOX/' + sandbox),
    orderBy('issuedAt', 'desc'), limit(12),
  )));
  assert.deepEqual(page.docs.map(item => item.id), [op]);
  await assertSucceeds(create(pilot, op, admitted));
  await assertSucceeds(read(pilot, 'tripPlans/' + trip));
  await assertFails(read(candidate('other'), target.path));

  const edit = {status: 'pending', tripId: trip, base: 1, issuedAt: Date.now(),
    digest: editDigest([]), changes: []};
  await assertFails(setDoc(doc(pilot, 'users/owner/editIntents', id(pilot)), edit));
  await assertFails(setDoc(doc(pilot, 'users/owner/shareIntents', id(pilot)),
    {status:'pending', kind:'preview', issuedAt:Date.now(), payload:{trip, handle:'theo', expires:null}}));
  await assertFails(setDoc(doc(pilot, 'users/owner/socialIntents', id(pilot)),
    {status:'pending', kind:'withdraw', issuedAt:Date.now(), payload:{post:'reserved',base:'v1'}}));
  await assertFails(updateDoc(doc(pilot, 'tripMeta', trip), {state:'DELETION_PENDING'}));
  await admin(db => updateDoc(doc(db, 'catalog/current'), {synthetic: false}));
  await assertFails(read(pilot, 'catalog/current'));
  await assertSucceeds(read(local('owner'), 'catalog/current'));
  await admin(db => updateDoc(doc(db, 'runtimeAdmission/current'), {sparkApproved: false}));
  await assertFails(read(pilot, 'tripPlans/' + trip));
  await assert.rejects(
    purgeTrip({app:{options:{projectId:sandbox}}}, trip),
    /local demo emulators/,
  );
});

test('B13-I01 independent owner sessions, one confirmed revision and a rejected stale edit', async () => {
  const first = local('owner'), second = local('owner');
  const trip = id(first), op = id(first);
  const entry = record(trip, fixture);
  await assertSucceeds(setDoc(doc(first, journal('owner', op)), entry));
  await assertSucceeds(create(first, op, entry));
  assert.equal((await read(second, 'tripMeta/' + trip)).data().revision, 1);
  await assertFails(read(local('other'), 'tripMeta/' + trip));
  await assertFails(read(local('other'), journal('owner', op)));

  let cleanup;
  const seen = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('No confirmed revision received')), 10000);
    cleanup = onSnapshot(doc(second, 'tripMeta', trip), {includeMetadataChanges: true}, snapshot => {
      if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites &&
          snapshot.data()?.revision === 2) {
        clearTimeout(timeout);
        resolve(snapshot.data().revision);
      }
    }, error => { clearTimeout(timeout); reject(error); });
  });
  try {
    const enqueue = async (db, letter) => {
      const path = 'users/owner/editIntents/' + id(db);
      const changes = [{type:'add-item', id:trip + ':i:' + letter.repeat(24),
        bucket:trip + ':d0', title:'Synthetic ' + letter, placeId:null, duplicate:false,
        timing:{mode:'FLEXIBLE_LOCAL',minute:600,duration:null,instant:null}}];
      await assertSucceeds(setDoc(doc(db, path), {status:'pending', tripId:trip, base:1,
        issuedAt:Date.now(), digest:editDigest(changes), changes}));
      return path;
    };
    const accepted = await enqueue(first, 'a');
    const stale = await enqueue(second, 'b');
    await admin(async db => {
      assert.equal(await processEdit(db, doc(db, accepted)), 'confirmed');
      assert.equal(await processEdit(db, doc(db, stale)), 'conflict');
      assert.equal(await processEdit(db, doc(db, accepted)), undefined);
    });
    assert.equal(await seen, 2);
    const plan = (await read(second, 'tripPlans/' + trip)).data();
    assert.deepEqual(plan.days.flatMap(day => day.stops.map(item => item.title)), ['Synthetic a']);
    assert.equal((await read(second, stale)).data().code, 'conflict');
    const restarted = local('owner');
    assert.equal((await read(restarted, journal('owner', op))).data().digest, entry.digest);
    assert.equal((await read(restarted, 'users/owner/tripOperations/' + op)).data().targetId, trip);
  } finally {
    cleanup?.();
  }
});
