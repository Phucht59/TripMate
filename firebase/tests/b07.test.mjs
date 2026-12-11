import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, disableNetwork, doc, enableNetwork, getDocFromServer,
  getDocsFromServer, limit, orderBy, query, setDoc, Timestamp, updateDoc,
  where, writeBatch } from 'firebase/firestore';
import { processEdit } from '../editor-b06.mjs';
import { editDigest } from '../plan-b06.mjs';
import { renderTravelZones } from '../travel-zones-b07.mjs';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.GCLOUD_PROJECT !== projectId) throw new Error('Use the ephemeral local runner');

const trip = 'Travel01000000000001';
const another = 'Travel02000000000001';
const operation = 'TravelEdit0000000001';
const day = Date.UTC(2026, 11, 3) / 86400000;
const meta = (db, id = trip) => doc(db, 'tripMeta', id);
const plan = (db, id = trip) => doc(db, 'tripPlans', id);
const intent = db => doc(db, 'users', 'owner', 'editIntents', operation);
const place = (db, release) => doc(db, 'catalogReleases', release, 'places', 'quay');
const catalog = db => doc(db, 'catalog', 'current');
const owned = (db, uid, bound = 20) => query(collection(db, 'tripMeta'),
  where('ownerId', '==', uid), where('state', 'in', ['OPEN', 'CLOSED']),
  orderBy('createdAt', 'desc'), limit(bound));
const read = async ref => (await getDocFromServer(ref)).data();

let env;
const actor = uid => env.authenticatedContext(uid).firestore();
const operator = work => env.withSecurityRulesDisabled(context => work(context.firestore()));

before(async () => {
  env = await initializeTestEnvironment({projectId, firestore: {host: '127.0.0.1', port: 8080,
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')}});
});
beforeEach(async () => {
  await env.clearFirestore();
  await operator(async db => {
    const batch = writeBatch(db);
    for (const uid of ['owner', 'member']) batch.set(doc(db, 'members', uid), {enabled: true});
    for (const [id, ownerId] of [[trip, 'owner'], [another, 'member']]) {
      batch.set(meta(db, id), {schema: 1, ownerId, state: 'OPEN', revision: 1, startDay: day,
        zone: 'Etc/UTC', title: 'Synthetic ' + ownerId, destinationId: 'porto-vela',
        destinationName: 'Porto Vela', origin: null, createOperationId: '',
        lastOperationId: '', createdAt: Timestamp.now(), updatedAt: Timestamp.now()});
      batch.set(plan(db, id), {schema: 1, tripId: id, days: [{label: 'Quay', stops: []}]});
    }
    batch.set(catalog(db), {releaseId: 'r1', schema: 1, synthetic: true});
    batch.set(place(db, 'r1'), {name: 'Synthetic quay', address: '11 Synthetic Quay'});
    await batch.commit();
  });
});
after(async () => { if (env) await env.cleanup(); });

test('B07-U05 bundled IANA transitions reproduce the pinned editor clock', () => {
  const bundle = readFileSync(new URL('../../app/lib/features/today/travel_zones.g.dart', import.meta.url), 'utf8');
  assert.equal(bundle.replaceAll('\r\n', '\n'), renderTravelZones());
});

test('B07-R01 Today uses bounded owner queries and denies guessed projections', async () => {
  const owner = actor('owner'), member = actor('member'), outsider = actor('outsider');
  const results = await assertSucceeds(getDocsFromServer(owned(owner, 'owner')));
  assert.deepEqual(results.docs.map(item => item.id), [trip]);
  await assertSucceeds(getDocFromServer(plan(owner)));
  await assertFails(getDocsFromServer(owned(owner, 'owner', 21)));
  await assertFails(getDocsFromServer(owned(member, 'owner')));
  await assertFails(getDocFromServer(meta(member)));
  await assertFails(getDocFromServer(plan(member)));
  await assertFails(getDocsFromServer(owned(outsider, 'outsider')));
  await assertFails(getDocFromServer(plan(env.unauthenticatedContext().firestore())));
  await assertFails(setDoc(doc(owner, 'today', trip), {title: 'Unauthorized duplicate'}));
  await assertFails(getDocFromServer(doc(owner, 'today', trip)));
});

test('B07-R02 closed ownership persists while deletion and revocation block retrieval', async () => {
  const owner = actor('owner');
  await operator(db => updateDoc(meta(db), {state: 'CLOSED', revision: 2}));
  assert.equal((await read(meta(owner))).state, 'CLOSED');
  await assertSucceeds(getDocFromServer(plan(owner)));
  assert.equal((await getDocsFromServer(owned(owner, 'owner'))).size, 1);
  await operator(db => updateDoc(meta(db), {state: 'DELETED', revision: 3}));
  assert.equal((await getDocsFromServer(owned(owner, 'owner'))).size, 0);
  await assertFails(getDocFromServer(plan(owner)));
  await operator(db => updateDoc(doc(db, 'members', 'owner'), {enabled: false}));
  await assertFails(getDocFromServer(meta(owner)));
  await assertFails(getDocsFromServer(owned(owner, 'owner')));
});

test('B07-R03 withdrawn catalog release cannot provide a recalled address', async () => {
  const owner = actor('owner');
  assert.equal((await read(place(owner, 'r1'))).address, '11 Synthetic Quay');
  await operator(db => updateDoc(catalog(db), {releaseId: 'r2'}));
  await assertFails(getDocFromServer(place(owner, 'r1')));
  assert.equal((await getDocFromServer(place(owner, 'r2'))).exists(), false);
});

test('B07-I01 scheduled intent does not change confirmed reads until the worker commits', async () => {
  const owner = actor('owner'), secondSession = actor('owner');
  const changes = [{type: 'add-item', id: trip + ':i:' + '1'.repeat(24), bucket: trip + ':d0',
    title: 'Confirmed walk', placeId: null, duplicate: false,
    timing: {mode: 'FLEXIBLE_LOCAL', minute: 555, duration: null, instant: null}}];
  await assertSucceeds(setDoc(intent(owner), {status: 'pending', tripId: trip,
    base: 1, issuedAt: Date.now(), digest: editDigest(changes), changes}));
  assert.equal((await read(meta(secondSession))).revision, 1);
  assert.deepEqual((await read(plan(secondSession))).days[0].stops, []);
  await operator(db => processEdit(db, intent(db)));
  const header = await read(meta(secondSession));
  const confirmed = await read(plan(secondSession));
  assert.equal(header.revision, 2);
  assert.equal(header.planRevision, confirmed.revision);
  const item = confirmed.days[0].stops[0];
  assert.equal(item.title, 'Confirmed walk');
  assert.equal(item.displayMinute, 555);
  assert.equal(item.checkStart, day * 1440 + 555);
  assert.equal(item.duration, null);
});

test('B07-I02 disconnected authoritative lookup fails and reconnect rechecks lifecycle', async () => {
  const owner = actor('owner');
  assert.equal((await read(meta(owner))).state, 'OPEN');
  await disableNetwork(owner);
  try {
    await assert.rejects(getDocFromServer(meta(owner)), {code: 'unavailable'});
    await operator(db => updateDoc(meta(db), {state: 'CLOSED', revision: 2}));
  } finally {
    await enableNetwork(owner);
  }
  assert.equal((await read(meta(owner))).state, 'CLOSED');
});
