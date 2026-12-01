import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, runTransaction,
  serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { publishB04 } from '../publish-b04.mjs';
import { purgeTrip } from '../privacy-b12.mjs';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.GCLOUD_PROJECT !== projectId) throw new Error('Use the ephemeral local runner');

let env, release;
const db = uid => env.authenticatedContext(uid).firestore();
const operator = task => env.withSecurityRulesDisabled(context => task(context.firestore()));
const guideKey = 'guide:weekend-by-the-water:v2';
const templateKey = 'template:library-and-lanes:v1';
const sourceDoc = (actor, key) => doc(actor, 'catalogReleases', release, 'tripSources', key);
const meta = (actor, id) => doc(actor, 'tripMeta', id);
const plan = (actor, id) => doc(actor, 'tripPlans', id);
const receipt = (actor, uid, op) => doc(actor, 'users', uid, 'tripOperations', op);
const profile = {owner: 'mira', member: 'theo'};
const blank = [{label: 'Start planning', stops: []}];
const findTrips = (actor, uid) => query(collection(actor, 'tripMeta'),
  where('ownerId', '==', uid), where('state', 'in', ['OPEN', 'CLOSED']),
  orderBy('createdAt', 'desc'), limit(20));

function createRefs(actor, uid) {
  return {uid, tripId: doc(collection(actor, 'tripMeta')).id,
    op: doc(collection(actor, 'users', uid, 'tripOperations')).id, issuedAt: Timestamp.now()};
}

function contents(refs, {source, title = 'Coastal plans', startDay = null} = {}) {
  const origin = source ? Object.fromEntries([
    'releaseId', 'key', 'digest', 'version', 'kind', 'sourceId', 'rightsVersion',
    'policy', 'title', 'attribution',
  ].map(key => [key, source[key]])) : null;
  return {
    meta: {schema: 1, ownerId: refs.uid, title, state: 'OPEN', revision: 1, origin,
      destinationId: 'porto-vela', destinationName: 'Porto Vela', zone: 'Europe/Lisbon', startDay,
      lastOperationId: refs.op, createOperationId: refs.op, createdAt: serverTimestamp(), updatedAt: serverTimestamp()},
    plan: {schema: 1, tripId: refs.tripId, days: source?.days ?? blank},
    receipt: {targetId: refs.tripId, kind: 'CREATE', revision: 1,
      issuedAt: refs.issuedAt, committedAt: serverTimestamp()},
  };
}

function writes(writer, actor, refs, data) {
  writer.set(meta(actor, refs.tripId), data.meta);
  writer.set(plan(actor, refs.tripId), data.plan);
  writer.set(receipt(actor, refs.uid, refs.op), data.receipt);
  return writer;
}

function create(actor, refs, options = {}) {
  return writes(writeBatch(actor), actor, refs, contents(refs, options)).commit();
}

async function source(actor, key) {
  return (await assertSucceeds(getDoc(sourceDoc(actor, key)))).data();
}

async function command(actor, refs, options, reconcile = true) {
  const data = contents(refs, options);
  try {
    return await runTransaction(actor, async tx => {
    const operation = await tx.get(receipt(actor, refs.uid, refs.op));
    if (operation.exists()) {
      assert.equal(operation.data().targetId, refs.tripId);
      assert.ok(operation.data().issuedAt.isEqual(refs.issuedAt));
      const row = (await tx.get(meta(actor, refs.tripId))).data();
      if (['DELETION_PENDING','DELETED'].includes(row.state)) return 'unavailable';
      return ['title', 'destinationId', 'zone', 'startDay', 'origin']
        .every(field => isDeepStrictEqual(row[field], data.meta[field])) ? 'confirmed' : 'conflict';
    }
    writes(tx, actor, refs, data);
    return 'confirmed';
    });
  } catch (error) {
    if (reconcile && (await getDoc(receipt(actor, refs.uid, refs.op))).exists()) {
      return command(actor, refs, options, false);
    }
    throw error;
  }
}

async function lifecycle(actor, refs, kind, revision) {
  const op = createRefs(actor, refs.uid);
  const batch = writeBatch(actor);
  const changes = {revision, updatedAt: serverTimestamp(), lastOperationId: op.op,
    state: kind === 'CLOSE' ? 'CLOSED' : 'DELETION_PENDING'};
  if (kind === 'CLOSE') batch.update(meta(actor, refs.tripId), changes);
  else {
    batch.set(meta(actor, refs.tripId), {...changes, schema: 1, ownerId: refs.uid});
  }
  batch.set(receipt(actor, refs.uid, op.op), {
    kind, issuedAt: op.issuedAt, revision, targetId: refs.tripId, committedAt: serverTimestamp(),
  });
  return batch.commit();
}

before(async () => {
  env = await initializeTestEnvironment({projectId, firestore: {
    host: '127.0.0.1', port: 8080,
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
  }});
});
beforeEach(async () => {
  await env.clearFirestore();
  await operator(async admin => {
    for (const [uid, profileId] of Object.entries(profile)) {
      await setDoc(doc(admin, 'members', uid), {enabled: true, profileId});
    }
    release = await publishB04(admin);
  });
});
after(async () => { if (env) await env.cleanup(); });

test('B05-R01 blank aggregate is owner-only with a bounded list and explicit dates', async () => {
  const owner = db('owner');
  const member = db('member');
  const id = createRefs(owner, 'owner');
  await assertSucceeds(create(owner, id, {startDay: 20787}));
  assert.equal((await getDoc(meta(owner, id.tripId))).data().startDay, 20787);
  assert.deepEqual((await getDoc(plan(owner, id.tripId))).data().days, blank);
  assert.equal((await getDocs(findTrips(owner, 'owner'))).size, 1);
  assert.equal((await getDocs(findTrips(member, 'member'))).size, 0);
  await assertFails(getDocs(findTrips(member, 'owner')));
  await assertFails(getDocs(collection(owner, 'tripMeta')));
  await assertFails(getDoc(meta(member, id.tripId)));
  await assertFails(getDoc(plan(member, id.tripId)));
  await assertFails(getDoc(receipt(member, 'owner', id.op)));
  await assertFails(getDoc(plan(db('outsider'), id.tripId)));
  await assertFails(getDoc(meta(env.unauthenticatedContext().firestore(), id.tripId)));
  await operator(admin => updateDoc(doc(admin, 'members', 'owner'), {enabled: false}));
  await assertFails(getDoc(plan(owner, id.tripId)));
});

test('B05-I01 two actors receive distinct private aggregates and identical permitted relative content', async () => {
  const owner = db('owner');
  const member = db('member');
  const [one, two] = [createRefs(owner, 'owner'), createRefs(member, 'member')];
  const preview = await source(owner, guideKey);
  await assertSucceeds(create(owner, one, {source: preview, startDay: 20787}));
  await assertSucceeds(create(member, two, {source: preview}));
  const first = (await getDoc(plan(owner, one.tripId))).data();
  const second = (await getDoc(plan(member, two.tripId))).data();
  assert.notEqual(first.tripId, second.tripId);
  assert.deepEqual(first.days, second.days);
  assert.deepEqual(first.days, preview.days);
  assert.deepEqual(Object.keys(first.days[0].stops[0]).sort(), ['placeId', 'title']);
  assert.equal((await getDoc(meta(member, two.tripId))).data().startDay, null);
  await assertSucceeds(lifecycle(owner, one, 'CLOSE', 2));
  assert.equal((await getDoc(meta(owner, one.tripId))).data().state, 'CLOSED');
  assert.equal((await getDoc(meta(member, two.tripId))).data().state, 'OPEN');
  await assertFails(getDoc(plan(owner, two.tripId)));
});

test('B05-R02 exact template bound to the current post and immutable private projection', async () => {
  const owner = db('owner');
  const first = createRefs(owner, 'owner');
  const preview = await source(owner, templateKey);
  assert.equal(preview.parent.postId, 'reading-room');
  await assertSucceeds(create(owner, first, {source: preview}));
  await assertFails(setDoc(sourceDoc(owner, templateKey), {...preview, policy: 'durable-v1'}));
  await assertSucceeds(updateDoc(doc(owner, 'posts', 'reading-room'), {status: 'deletion-pending'}));
  await assertFails(getDoc(sourceDoc(owner, templateKey)));
  await assertFails(create(owner, createRefs(owner, 'owner'), {source: preview}));
  assert.deepEqual((await getDoc(plan(owner, first.tripId))).data().days, preview.days);
  assert.equal((await getDocs(findTrips(owner, 'owner'))).size, 1);
});

test('B05-R03 a superseded guide or changed permission cannot be copied after preview', async () => {
  const owner = db('owner');
  const preview = await source(owner, guideKey);
  await operator(admin => updateDoc(doc(admin, 'catalogReleases', release, 'guides', 'weekend-by-the-water'), {version: 'v3'}));
  await assertFails(create(owner, createRefs(owner, 'owner'), {source: preview}));
  assert.equal((await getDocs(findTrips(owner, 'owner'))).size, 0);
  await operator(async admin => {
    await updateDoc(doc(admin, 'catalogReleases', release, 'guides', 'weekend-by-the-water'), {version: 'v2'});
    await updateDoc(sourceDoc(admin, guideKey), {policy: 'withdrawn'});
  });
  await assertFails(getDoc(sourceDoc(owner, guideKey)));
  await assertFails(create(owner, createRefs(owner, 'owner'), {source: preview}));
});

test('B05-R04 partial writes, substituted content, forged owner and malformed intent are denied atomically', async () => {
  const owner = db('owner');
  const id = createRefs(owner, 'owner');
  const data = contents(id, {source: await source(owner, guideKey)});
  await assertFails(setDoc(meta(owner, id.tripId), data.meta));
  await assertFails(setDoc(plan(owner, id.tripId), data.plan));
  await assertFails(setDoc(receipt(owner, 'owner', id.op), data.receipt));
  const incomplete = writeBatch(owner);
  incomplete.set(meta(owner, id.tripId), data.meta);
  incomplete.set(plan(owner, id.tripId), data.plan);
  await assertFails(incomplete.commit());
  await assertFails(writes(writeBatch(owner), owner, id,
    {...data, meta: {...data.meta, ownerId: 'member'}}).commit());
  await assertFails(writes(writeBatch(owner), owner, id,
    {...data, plan: {...data.plan, days: [{label: 'Private', stops: [{title: 'Private note'}]}]}}).commit());
  await assertFails(writes(writeBatch(owner), owner, id,
    {...data, meta: {...data.meta, zone: 'invalid', startDay: 0}}).commit());
  await assertFails(writes(writeBatch(owner), owner, id,
    {...data, meta: {...data.meta, grant: 'member'}}).commit());
  await operator(async admin => {
    for (const target of [meta(admin, id.tripId), plan(admin, id.tripId), receipt(admin, 'owner', id.op)]) {
      assert.equal((await getDoc(target)).exists(), false);
    }
  });
});

test('B05-I02 lost response reconciliation, altered intent, retirement and expired retry', async () => {
  const actor = db('owner');
  const refs = createRefs(actor, 'owner');
  const outcomes = await Promise.all([command(actor, refs, {}), command(actor, refs, {})]);
  assert.deepEqual(outcomes, ['confirmed', 'confirmed']);
  assert.equal(await command(actor, refs, {title: 'Altered request'}), 'conflict');
  assert.equal(await command(actor, refs, {}), 'confirmed');
  assert.equal((await getDocs(findTrips(actor, 'owner'))).size, 1);
  const otherTarget = {...createRefs(actor, 'owner'), op: refs.op};
  await assertFails(create(actor, otherTarget));
  await assertSucceeds(lifecycle(actor, refs, 'DELETE', 2));
  assert.equal(await command(actor, refs, {}), 'unavailable');
  await assertFails(create(actor, {...createRefs(actor, 'owner'), tripId: refs.tripId}));
  await assertFails(getDoc(plan(actor, refs.tripId)));
  assert.equal((await getDocs(findTrips(actor, 'owner'))).size, 0);
  assert.equal((await getDoc(meta(actor, refs.tripId))).data().state, 'DELETION_PENDING');
  await operator(async admin => {
    assert.equal(await purgeTrip(admin,refs.tripId),'pending');
    assert.equal(await purgeTrip(admin,refs.tripId),'complete');
  });
  const tombstone = (await getDoc(meta(actor, refs.tripId))).data();
  assert.equal(tombstone.state, 'DELETED');
  assert.equal(tombstone.title, undefined);
  const stale = {...createRefs(actor, 'owner'), issuedAt: Timestamp.fromMillis(Date.now() - 25 * 3600 * 1000)};
  await assertFails(create(actor, stale));
  assert.equal((await getDoc(receipt(actor, 'owner', stale.op))).exists(), false);
});
