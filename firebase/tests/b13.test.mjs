import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, disableNetwork, doc, enableNetwork, getDocFromServer, getDocsFromServer,
  increment, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp,
  updateDoc, where, writeBatch } from 'firebase/firestore';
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

function renameBinding(trip, dayIndex, stopIndex, title, itemId = `${trip}:d${dayIndex}:i${stopIndex}`) {
  const hash = value => createHash('sha256').update(value).digest('hex');
  return {environment: 'CLOUD_SANDBOX/' + sandbox, kind: 'EDIT', targetId: trip, base: 1,
    issuedAt: Timestamp.now(),
    digest: hash(['rename-item-v1', dayIndex, stopIndex, hash(itemId), hash(title)].join('|'))};
}

async function seedRenameTrip(trip, days, planFields = {}) {
  await admin(async db => {
    await setDoc(doc(db, 'runtimeAdmission/current'),
      {project: sandbox, sparkApproved: true, review: 'TEST-ONLY'});
    await setDoc(doc(db, 'members/viewer'), {enabled: true, sandboxSynthetic: true});
    await setDoc(doc(db, 'tripMeta', trip),
      {schema: 1, ownerId: 'owner', state: 'OPEN', revision: 1, title: 'Synthetic rename'});
    await setDoc(doc(db, 'tripPlans', trip), {schema: 1, tripId: trip, days, ...planFields});
  });
}

function writeRename(db, writer, op, binding, days, dayIndex, stopIndex) {
  const {targetId, base, issuedAt, digest} = binding;
  writer.update(doc(db, 'tripMeta', targetId), {revision: base + 1, planRevision: base + 1,
    lastOperationId: op, updatedAt: serverTimestamp()});
  writer.update(doc(db, 'tripPlans', targetId), {days, revision: base + 1});
  writer.set(doc(db, 'users/owner/tripOperations', op), {targetId, kind: 'EDIT',
    revision: base + 1, issuedAt: issuedAt.toMillis(), committedAt: serverTimestamp(),
    dayIndex, stopIndex, digest});
}

async function rename(db, op, binding, dayIndex, stopIndex, title) {
  const {targetId, base, digest, issuedAt} = binding;
  const journalRef = doc(db, journal('owner', op));
  const bindingStatus = await runTransaction(db, async tx => {
    const existing = (await tx.get(journalRef)).data();
    if (existing) {
      return existing.digest === digest && existing.base === base &&
        existing.targetId === targetId && existing.issuedAt.isEqual(issuedAt)
        ? null : 'changed-intent';
    }
    tx.set(journalRef, binding);
    return null;
  });
  if (bindingStatus) return bindingStatus;
  return runTransaction(db, async tx => {
    const existing = (await tx.get(doc(db, 'users/owner/tripOperations', op))).data();
    if (existing) return existing.digest === digest ? existing.revision : 'changed-intent';
    const meta = (await tx.get(doc(db, 'tripMeta', targetId))).data();
    if (meta.revision !== base) return 'conflict';
    const {days} = (await tx.get(doc(db, 'tripPlans', targetId))).data();
    const bindings = await getDocsFromServer(query(collection(db, 'tripShareBindings'),
      where('trip', '==', targetId), limit(1)));
    if (!bindings.empty) tx.update(doc(db, 'tripShareViews', bindings.docs[0].id), {revision:increment(1)});
    days[dayIndex].stops[stopIndex].title = title;
    writeRename(db, tx, op, binding, days, dayIndex, stopIndex);
    return base + 1;
  });
}

test('B13B-I01 owner-only atomic rename at seven days and 96 stops, replay and stale conflict', async () => {
  const owner = candidate('owner'), peer = candidate('owner');
  const trip = id(owner), op = id(owner), staleOp = id(peer);
  const dayIndex = 6, stopIndex = 23;
  const title = 'Café "Harbor" \\ walk';
  const days = [24, 24, 5, 5, 7, 7, 24].map((size, day) => ({
    label: 'Day ' + (day + 1),
    stops: Array.from({length:size}, () => ({title:'Synthetic stop', placeId:null})),
  }));
  await seedRenameTrip(trip, days);
  assert.equal((await read(peer, 'tripMeta/' + trip)).data().revision, 1);

  const binding = renameBinding(trip, dayIndex, stopIndex, title);
  // Drop the save result to model a response lost after the server commits.
  await rename(owner, op, binding, dayIndex, stopIndex, title);
  const meta = (await read(peer, 'tripMeta/' + trip)).data();
  assert.equal(meta.revision, 2);
  assert.equal(meta.lastOperationId, op);
  const confirmed = (await read(peer, 'tripPlans/' + trip)).data();
  days[dayIndex].stops[stopIndex].title = title;
  assert.deepEqual(confirmed.days, days);
  assert.equal(confirmed.revision, meta.planRevision);
  assert.equal(await rename(peer, staleOp, renameBinding(trip, 0, 0, 'Stale draft'), 0, 0, 'Stale draft'), 'conflict');
  assert.equal((await read(peer, 'users/owner/tripOperations/' + staleOp)).exists(), false);

  const restarted = candidate('owner');
  const replay = (await read(restarted, journal('owner', op))).data();
  const receipt = (await read(restarted, 'users/owner/tripOperations/' + op)).data();
  assert.equal(receipt.digest, replay.digest);
  assert.equal(receipt.issuedAt, replay.issuedAt.toMillis());
  assert.equal(await rename(restarted, op, binding, dayIndex, stopIndex, title), 2);
  assert.equal(await rename(restarted, op, {...binding, digest: '1'.repeat(64)}, dayIndex, stopIndex, 'Changed payload'),
    'changed-intent');
  await assertFails(read(candidate('viewer'), 'tripPlans/' + trip));
  await assertFails(read(candidate('viewer'), 'users/owner/tripOperations/' + op));
  await disableNetwork(peer);
  await assert.rejects(read(peer, 'tripPlans/' + trip), error => error.code === 'unavailable');
  await enableNetwork(peer);
  assert.equal((await read(peer, 'tripMeta/' + trip)).data().revision, 2);
  const replayedReceipt = (await read(restarted, 'users/owner/tripOperations/' + op)).data();
  assert.deepEqual(replayedReceipt, receipt);
  console.log(JSON.stringify({trip, operationId: op, revision: receipt.revision, matchingReceipts: 1}));
});

test('B13B-R01 sandbox rename requires matching journal, owner, revision and exactly one title change', async () => {
  const owner = candidate('owner'), trip = id(owner), op = id(owner);
  const original = [{label: 'Synthetic day', id: 'day-id', stops: [
    {id:'stable-item', title:'Before', placeId:'synthetic-place', minute:600},
    {id:'unmodified-item', title:'Second', placeId:null, minute:null},
  ]}];
  await seedRenameTrip(trip, original, {schema:2, unscheduled:[], used:['day-id', 'stable-item', 'unmodified-item']});
  const title = 'After';
  const binding = renameBinding(trip, 0, 0, title, 'stable-item');
  const desired = structuredClone(original);
  desired[0].stops[0].title = title;
  function batch(db, days = desired, claim = binding, day = 0, stop = 0) {
    const writer = writeBatch(db);
    writeRename(db, writer, op, claim, days, day, stop);
    return writer.commit();
  }
  await assertFails(batch(owner));
  await assertSucceeds(setDoc(doc(owner, journal('owner', op)), binding));
  await assertFails(batch(candidate('viewer')));
  await assertFails(batch(local('owner')));
  await assertFails(updateDoc(doc(owner, 'tripPlans', trip), {days: desired, revision: 2}));
  await assertFails(batch(owner, [...desired].map(day => ({...day, label:'Changed day'}))));
  await assertFails(batch(owner, [{...desired[0], stops: [desired[0].stops[1], desired[0].stops[0]]}]));
  const extra = structuredClone(desired);
  extra[0].stops[1].title = 'Unbound second change';
  await assertFails(batch(owner, extra));
  extra[0].stops[1].title = original[0].stops[1].title;
  extra[0].stops[0].placeId = null;
  await assertFails(batch(owner, extra));
  await assertFails(batch(owner, desired, {...binding, digest: 'f'.repeat(64)}));
  await assertFails(batch(owner, desired, binding, 1));
  await admin(db => updateDoc(doc(db, 'members/owner'), {enabled:false}));
  await assertFails(batch(owner));
  await admin(db => updateDoc(doc(db, 'members/owner'), {enabled:true}));
  await admin(db => updateDoc(doc(db, 'runtimeAdmission/current'), {sparkApproved:false}));
  await assertFails(batch(owner));
  await admin(db => updateDoc(doc(db, 'runtimeAdmission/current'), {sparkApproved:true}));
  await assertSucceeds(batch(owner));
  assert.equal((await read(owner, 'tripPlans/' + trip)).data().schema, 2);
  await assertFails(batch(owner));
});

test('B13B-I02 a private rename keeps the permitted Viewer content on the current revision', async () => {
  const owner = candidate('owner'), viewer = candidate('viewer');
  const trip = id(owner), viewId = id(owner), op = id(owner);
  await seedRenameTrip(trip, [{label:'Day one', stops:[{title:'Old private title', placeId:null}]}]);
  const path = 'tripShareViews/' + viewId;
  const grant = 'tripGrants/' + viewId + '/recipients/viewer';
  await admin(async db => {
    const catalog = (await read(db, 'catalog/current')).data();
    await setDoc(doc(db, 'tripShareBindings', viewId), {trip});
    await setDoc(doc(db, 'tripShareStates', trip), {viewId, revision:1,
      entries:[{uid:'viewer', handle:'theo', state:'ACTIVE', accessRevision:1}]});
    await setDoc(doc(db, path), {schema:1, revision:1, releaseId:catalog.releaseId,
      policyDigest:catalog.digest, destination:'Demo', days:[{ordinal:1, stops:[]}], unscheduled:[]});
    await setDoc(doc(db, grant), {role:'VIEW', state:'ACTIVE', expiresAt:null, accessRevision:1});
  });
  const original = (await read(viewer, path)).data();
  const title = 'Owner-only meeting point';
  const binding = renameBinding(trip, 0, 0, title);
  await assertFails(getDocsFromServer(query(collection(viewer, 'tripShareBindings'),
    where('trip', '==', trip), limit(1))));
  await assertFails(updateDoc(doc(owner, path), {revision:2}));
  await setDoc(doc(owner, journal('owner', op)), binding);
  const omitted = writeBatch(owner);
  writeRename(owner, omitted, op, binding,
    [{label:'Day one', stops:[{title, placeId:null}]}], 0, 0);
  await assertFails(omitted.commit());
  assert.equal((await read(owner, 'tripMeta/' + trip)).data().revision, 1);
  assert.equal((await read(owner, 'users/owner/tripOperations/' + op)).exists(), false);
  assert.equal(await rename(owner, op, binding, 0, 0, title), 2);
  assert.equal((await read(owner, 'tripPlans/' + trip)).data().days[0].stops[0].title, title);
  assert.deepEqual((await read(viewer, path)).data(), {...original, revision:2});
  assert.equal(await rename(owner, op, binding, 0, 0, title), 2);
  assert.deepEqual((await read(viewer, path)).data(), {...original, revision:2});
  await admin(db => updateDoc(doc(db, grant), {state:'REVOKED'}));
  const nextTitle = 'Owner revised the meeting point';
  assert.equal(await rename(owner, id(owner), {...renameBinding(trip, 0, 0, nextTitle), base:2},
    0, 0, nextTitle), 3);
  await assertFails(read(viewer, path));

  await admin(async db => {
    await updateDoc(doc(db, grant), {state:'ACTIVE'});
    await updateDoc(doc(db, path), {revision:2});
  });
  await assertFails(read(viewer, path));
  const lastTitle = 'Edit with an older projection';
  assert.equal(await rename(owner, id(owner), {...renameBinding(trip, 0, 0, lastTitle), base:3},
    0, 0, lastTitle), 4);
  await assertFails(read(viewer, path));
});
