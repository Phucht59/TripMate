import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.GCLOUD_PROJECT !== projectId) throw new Error('Use the ephemeral local runner');

const id = 'PreparedTrip00000001';
const metadata = db => doc(db, 'tripMeta', id);
const plan = db => doc(db, 'tripPlans', id);
const pointer = db => doc(db, 'catalog', 'current');
const place = (db, release) => doc(db, 'catalogReleases', release, 'places', 'quay');
const read = async ref => (await getDocFromServer(ref)).data();
let environment;
const actor = uid => environment.authenticatedContext(uid).firestore();
const admin = task => environment.withSecurityRulesDisabled(context => task(context.firestore()));

before(async () => {
  environment = await initializeTestEnvironment({projectId, firestore: {
    host: '127.0.0.1', port: 8080,
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
  }});
});
beforeEach(async () => {
  await environment.clearFirestore();
  await admin(async db => {
    const batch = writeBatch(db);
    for (const uid of ['owner', 'viewer']) batch.set(doc(db, 'members', uid), {enabled: true});
    batch.set(metadata(db), {ownerId: 'owner', state: 'OPEN', revision: 3, planRevision: 2});
    batch.set(plan(db), {tripId: id, revision: 2,
      days: [{label: 'The quay', stops: [{placeId: 'quay'}]}], unscheduled: []});
    batch.set(doc(db, 'grants', id), {tripId: id, viewerId: 'viewer', state: 'active'});
    batch.set(pointer(db), {synthetic: true, releaseId: 'r1', digest: 'test',
      sources: {editorial: {preparedPlaceFields: ['name', 'address']}}});
    batch.set(place(db, 'r1'), {name: 'Quay', sourceId: 'editorial', address: 'Synthetic address'});
    await batch.commit();
  });
});
after(async () => { if (environment) await environment.cleanup(); });

test('B08-R01 owner-only preparation reads; a grant-shaped document adds no privilege', async () => {
  const owner = actor('owner'), viewer = actor('viewer');
  assert.equal((await read(metadata(owner))).planRevision, (await read(plan(owner))).revision);
  assert.equal((await read(plan(owner))).days[0].stops[0].placeId, 'quay');
  assert.deepEqual((await read(pointer(owner))).sources.editorial.preparedPlaceFields, ['name', 'address']);
  assert.equal((await read(place(owner, 'r1'))).address, 'Synthetic address');
  await assertFails(getDocFromServer(metadata(viewer)));
  await assertFails(getDocFromServer(plan(viewer)));
  await assertFails(setDoc(doc(viewer, 'preparedTrips', id), {tripId: id}));
  await assertFails(setDoc(doc(owner, 'preparedTrips', id), {tripId: id}));
});

test('B08-I01 current authority changes before promotion and on reconnect', async () => {
  const owner = actor('owner');
  const previous = await read(metadata(owner));
  const oldCatalog = await read(pointer(owner));
  await admin(async db => {
    const batch = writeBatch(db);
    batch.update(metadata(db), {state: 'CLOSED', revision: 4});
    batch.update(pointer(db), {releaseId: 'r2', digest: 'restriction', sources: {}});
    await batch.commit();
  });
  assert.notEqual((await read(metadata(owner))).revision, previous.revision);
  assert.notEqual((await read(pointer(owner))).releaseId, oldCatalog.releaseId);
  await assertFails(getDocFromServer(place(owner, 'r1')));
  await assertSucceeds(getDocFromServer(plan(owner)));
  await admin(db => updateDoc(metadata(db), {state: 'DELETED', revision: 5}));
  await assertFails(getDocFromServer(plan(owner)));
  await admin(db => updateDoc(doc(db, 'members', 'owner'), {enabled: false}));
  await assertFails(getDocFromServer(pointer(owner)));
});
