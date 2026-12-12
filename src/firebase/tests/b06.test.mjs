import assert from 'node:assert/strict';
import { before, beforeEach, after, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { disableNetwork, doc, enableNetwork, getDocFromServer, serverTimestamp,
  setDoc, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { applyEdits, editDigest, localInstant, civilTime } from '../plan-b06.mjs';
import { processEdit } from '../editor-b06.mjs';
import { purgeTrip } from '../privacy-b12.mjs';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.GCLOUD_PROJECT !== projectId) throw new Error('Use the ephemeral local runner');

const one = 'TripOne0000000000001';
const two = 'TripTwo0000000000002';
const three = 'TripTri0000000000003';
const start = Date.UTC(2026, 11, 1) / 86400000;
const zone = 'Europe/Lisbon';
const day = (id, i) => id + ':d' + i;
const itemId = (id, i) => id + ':i:' + i.toString(16).padStart(24, '0');
const opId = i => 'edit' + String(i).padStart(16, '0');
const queue = (db, uid, op) => doc(db, 'users', uid, 'editIntents', opId(op));
const receipt = (db, uid, op) => doc(db, 'users', uid, 'tripOperations', opId(op));
const meta = (db, id = one) => doc(db, 'tripMeta', id);
const plan = (db, id = one) => doc(db, 'tripPlans', id);
const timing = (mode = 'UNSCHEDULED', minute = null, duration = null, instant = null) =>
  ({mode, minute, duration, instant});
const add = (i, opt = {}) => ({type: 'add-item', id: itemId(one, i), bucket: day(one, 0),
  title: 'Stop ' + i, placeId: null, duplicate: false, timing: timing(), ...opt});
const fromPlace = (i, opt = {}) => add(i, {title: 'Fixture pier', placeId: 'fixture-pier', ...opt});
const legacy = id => ({schema: 1, tripId: id,
  days: [{label: 'Waterfront', stops: []}, {label: 'Hillside', stops: []}]});
const initial = uid => ({schema: 1, ownerId: uid, state: 'OPEN', title: 'Synthetic plan',
  revision: 1, zone, startDay: start, destinationId: 'porto-vela', destinationName: 'Porto Vela',
  origin: null, lastOperationId: '', createOperationId: '', createdAt: Timestamp.now(), updatedAt: Timestamp.now()});
const body = (changes, base = 1, tripId = one) => ({
  status: 'pending', base, tripId, issuedAt: Date.now(), digest: editDigest(changes), changes,
});
const details = (title, description) => ({type:'set-trip-details',title,description});
const duplicate = (targetId, sourceRevision, sourceId = one) =>
  ({type:'duplicate-trip',sourceId,sourceRevision,targetId,title:'Bản sao chuyến đi'});
const journal = (db, uid, op) => doc(db,'users',uid,'recoveryJournal',opId(op));
const bindCopy = (targetId, request) => ({kind:'DUPLICATE',targetId,base:0,digest:request.digest,
  environment:projectId,issuedAt:Timestamp.fromMillis(request.issuedAt)});

let env;
const actor = uid => env.authenticatedContext(uid).firestore();
const operator = callback => env.withSecurityRulesDisabled(context => callback(context.firestore()));
const read = async reference => (await getDocFromServer(reference)).data();
async function submit(db, changes, op, base = 1) {
  await assertSucceeds(setDoc(queue(db, 'owner', op), body(changes, base)));
  await operator(admin => processEdit(admin, queue(admin, 'owner', op)));
  return read(queue(db, 'owner', op));
}

before(async () => {
  env = await initializeTestEnvironment({projectId, firestore: {host: '127.0.0.1', port: 8080,
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')}});
});
beforeEach(async () => {
  await env.clearFirestore();
  await operator(async admin => {
    for (const uid of ['owner', 'member']) {
      await setDoc(doc(admin, 'members', uid), {enabled: true});
    }
    await setDoc(meta(admin), initial('owner'));
    await setDoc(plan(admin), legacy(one));
    await setDoc(meta(admin, two), initial('member'));
    await setDoc(plan(admin, two), legacy(two));
    await setDoc(doc(admin, 'catalog', 'current'), {schema: 1, synthetic: true,
      releaseId: 'r', durableTripPlaces: {editorial: true}});
    await setDoc(doc(admin, 'catalogReleases/r/places/fixture-pier'), {name: 'Fixture pier', sourceId: 'editorial'});
  });
});
after(async () => { if (env) await env.cleanup(); });

test('B06-U01 IANA resolution rejects repeated and skipped wall times', () => {
  const spring = Date.UTC(2026, 2, 8) / 86400000;
  const autumn = Date.UTC(2026, 10, 1) / 86400000;
  assert.equal(localInstant(spring, 150, 'America/New_York'), null);
  assert.equal(localInstant(autumn, 90, 'America/New_York'), null);
  const exact = localInstant(spring, 210, 'America/New_York');
  assert.deepEqual(civilTime(exact, 'America/New_York'), {day: spring, minute: 210});
});

test('B06-R01 deny direct meta, plan, forged operation, prompt update and cross-owner intent', async () => {
  const owner = actor('owner'), member = actor('member');
  await assertFails(updateDoc(meta(owner), {startDay: start + 1, revision: 2}));
  await assertFails(updateDoc(plan(owner), {days: [], revision: 2}));
  await assertFails(setDoc(receipt(owner, 'owner', 1), {kind: 'EDIT', revision: 2}));
  await assertFails(setDoc(queue(member, 'owner', 1), body([add(1)])));
  await assertFails(setDoc(queue(member, 'member', 1), body([add(1)])));
  await assertFails(setDoc(queue(owner, 'owner', 1), {...body([add(1)]), ownerId: 'member'}));
  await assertSucceeds(setDoc(queue(owner, 'owner', 1), body([add(1)])));
  await assertFails(updateDoc(queue(owner, 'owner', 1), {status: 'confirmed', revision: 2}));
  await assertFails(getDocFromServer(queue(member, 'owner', 1)));
  assert.equal((await read(meta(owner))).revision, 1);
});

test('WEB-TRP-05 metadata edits preserve historical creation binding and use the same revision', async () => {
  const owner = actor('owner');
  const initialMeta = await read(meta(owner));
  await assertFails(updateDoc(meta(owner),{description:'Direct write'}));
  assert.equal((await submit(owner,[details(' ',null)],11)).code,'invalid-edit');
  assert.equal((await submit(owner,[details(null,'a'.repeat(241))],12)).code,'invalid-edit');
  assert.equal((await submit(owner,[details('Một ngày ở Singapore','Lịch trình cuối tuần')],13)).revision,2);
  assert.equal((await submit(owner,[details('Stale change',null)],14)).code,'conflict');
  assert.equal((await submit(owner,[details(null,'')],15,2)).revision,3);
  const saved = await read(meta(owner));
  assert.equal(saved.title,'Một ngày ở Singapore');
  assert.equal(saved.description,'');
  assert.equal(saved.planRevision,3);
  assert.equal(saved.creationIntent.title,initialMeta.title);
  assert.equal((await read(plan(owner))).days[0].label,'Waterfront');
  assert.equal((await read(receipt(owner,'owner',13))).kind,'EDIT');
});

test('WEB-TRP-13 duplicate has fresh IDs, private authority, one receipt, and independent cleanup', async () => {
  const owner = actor('owner'), member = actor('member');
  const first = itemId(one,1);
  const [placed, unplaced] = [fromPlace(1,{timing:timing('FIXED_LOCAL',600,30)}),
    add(2,{bucket:'unscheduled',timing:timing('FLEXIBLE_LOCAL',720,45)})];
  await submit(owner, [placed, unplaced, details(null,'Mô tả chuyến thử nghiệm'),
    {type:'set-progress',id:first,progress:'COMPLETED'},
    {type:'set-private-note',id:first,text:'Original private note'}],21);
  const original = await read(meta(owner));
  const originalPlan = await read(plan(owner));
  const change = duplicate(three,2);
  const request = body([change],2);
  await assertFails(setDoc(queue(owner,'owner',22),request));
  await assertSucceeds(setDoc(journal(owner,'owner',22),bindCopy(three, request)));
  await assertFails(setDoc(queue(member,'member',22),request));
  await assertFails(setDoc(queue(owner,'owner',22),{...request,changes:[{...change,targetId:two}]}));
  await assertSucceeds(setDoc(queue(owner,'owner',22),request));
  await operator(async admin => {
    assert.equal(await processEdit(admin,queue(admin,'owner',22)),'confirmed');
    assert.equal(await processEdit(admin,queue(admin,'owner',22)),undefined);
  });
  assert.equal((await read(queue(owner,'owner',22))).targetId,three);
  const copied = await read(meta(owner,three));
  assert.deepEqual([copied.ownerId,copied.revision,copied.planRevision,copied.description,copied.startDay,copied.zone],
    ['owner',1,1,original.description,start,zone]);
  const copiedPlan = await read(plan(owner,three));
  assert.equal(copiedPlan.days[0].id,`${three}:d0`);
  const expectedStop = {...originalPlan.days[0].stops[0],id:`${three}:d0:i0`};
  delete expectedStop.progress;
  assert.deepEqual(copiedPlan.days[0].stops[0],expectedStop);
  assert.equal(copiedPlan.unscheduled[0].id,`${three}:u:i0`);
  assert.equal(copiedPlan.unscheduled[0].minute,720);
  assert.equal(await read(doc(owner,'tripPrivate',three)),undefined);
  await assertFails(getDocFromServer(plan(member,three)));
  assert.deepEqual(await read(meta(owner)),original);
  assert.deepEqual(await read(plan(owner)),originalPlan);
  const copiedReceipt = await read(receipt(owner,'owner',22));
  assert.ok(copiedReceipt.committedAt instanceof Timestamp);
  delete copiedReceipt.committedAt;
  assert.deepEqual(copiedReceipt,{targetId:three,kind:'DUPLICATE',revision:1,digest:request.digest,issuedAt:request.issuedAt});
  await operator(async admin => {
    const ref = meta(admin,three);
    await setDoc(ref,{ownerId:'owner',state:'DELETION_PENDING',revision:2,lastOperationId:opId(27)});
    assert.equal(await purgeTrip(admin,three),'pending');
    assert.equal(await purgeTrip(admin,three),'complete');
    assert.equal(await read(queue(admin,'owner',22)),undefined);
    assert.equal(await read(receipt(admin,'owner',22)),undefined);
    assert.equal(await read(journal(admin,'owner',22)),undefined);
    assert.equal((await read(doc(admin,'users','owner','retiredOperations',opId(22)))).retired,true);
  });
  assert.deepEqual(await read(plan(owner)),originalPlan);
});

test('WEB-TRP-13 stale sources, existing targets and withdrawn sources cannot create a copy', async () => {
  const owner = actor('owner');
  await submit(owner,[fromPlace(1)],31);
  async function attempt(target,revision,op,expected) {
    const request = body([duplicate(target,revision)],revision);
    await assertSucceeds(setDoc(journal(owner,'owner',op),bindCopy(target,request)));
    await assertSucceeds(setDoc(queue(owner,'owner',op),request));
    await operator(async admin => {
      assert.equal(await processEdit(admin,queue(admin,'owner',op)),expected);
      assert.equal((await read(queue(admin,'owner',op))).code,expected);
    });
  }
  await attempt(three,1,32,'conflict');
  await attempt(two,2,33,'changed-intent');
  await operator(admin => updateDoc(doc(admin,'catalog','current'),{durableTripPlaces:{}}));
  await attempt(three,2,34,'source-unavailable');
  await operator(async admin => assert.equal(await read(meta(admin,three)),undefined));
  assert.equal((await read(meta(owner))).revision,2);
});

test('B06-I01 stable identities, duplicate acknowledgment, reorder, move and day deletion', async () => {
  const owner = actor('owner');
  const dupe = await submit(owner, [fromPlace(1), fromPlace(2)], 1);
  assert.equal(dupe.code, 'duplicate-advisory');
  assert.deepEqual((await read(plan(owner))).days, legacy(one).days);
  const newDay = one + ':d:' + 'a'.repeat(24);
  const result = await submit(owner, [
    fromPlace(1), fromPlace(2, {duplicate: true}),
    {type: 'move-item', id: itemId(one, 2), bucket: day(one, 0), before: itemId(one, 1), resolution: 'reject'},
    {type: 'add-day', id: newDay, label: 'New day'},
    {type: 'move-item', id: itemId(one, 1), bucket: newDay, before: null, resolution: 'reject'},
    {type: 'remove-day', id: newDay, handling: 'unscheduled', resolution: 'keep'},
  ], 2);
  assert.equal(result.revision, 2);
  const saved = await read(plan(owner));
  assert.equal(saved.days[0].id, day(one, 0));
  assert.equal(saved.days[0].stops[0].id, itemId(one, 2));
  assert.equal(saved.unscheduled[0].id, itemId(one, 1));
  assert.equal(saved.unscheduled[0].placeId, saved.days[0].stops[0].placeId);
  assert.equal(saved.days.length, 2);
  assert.equal((await read(receipt(owner, 'owner', 2))).digest, result.digest);
  assert.equal(result.changes, undefined);
  assert.equal((await submit(owner, [{type: 'remove-item', id: itemId(one, 1)}], 3, 2)).status, 'confirmed');
  assert.equal((await read(plan(owner))).unscheduled.length, 0);
  assert.equal((await submit(owner, [fromPlace(1, {duplicate: true})], 4, 3)).code, 'invalid-id');
});

test('WEB-TRP-06 date range changes preserve activities and reject unacknowledged or stale edits', async () => {
  const owner = actor('owner');
  const second = itemId(one, 2);
  const fixed = timing('FIXED_LOCAL', 600, 30);
  const privateRef = doc(owner, 'tripPrivate', one);
  assert.equal((await submit(owner, [add(1, {timing: fixed}),
    add(2, {bucket: day(one, 1), timing: fixed}), add(3, {bucket: day(one, 1)}),
    {type: 'set-progress', id: second, progress: 'SKIPPED'},
    {type: 'set-private-note', id: second, text: 'Retain the reservation'}], 41)).revision, 2);
  const before = await read(plan(owner));
  const range = (count, options = {}) => ({type: 'schedule-range', dayCount: count,
    startDay: start, zone, resolution: 'reject', append: [], keepRemoved: false, ...options});
  assert.equal((await submit(owner, [range(1)], 42, 2)).code, 'range-activities');
  assert.equal((await submit(owner, [range(8)], 43, 2)).code, 'invalid-edit');
  assert.equal((await submit(owner, [range(1, {keepRemoved: true, startDay: start + 1})], 44, 2)).code,
    'anchor-resolution');
  assert.deepEqual(await read(plan(owner)), before);
  assert.equal((await read(meta(owner))).revision, 2);

  assert.equal((await submit(owner, [range(1, {keepRemoved: true})], 45, 2)).revision, 3);
  const shortened = await read(plan(owner));
  assert.deepEqual(shortened.days, [before.days[0]]);
  assert.deepEqual(shortened.unscheduled, before.days[1].stops);
  assert.equal(shortened.unscheduled[0].anchorDay, start + 1);
  assert.equal(shortened.unscheduled[0].progress, 'SKIPPED');
  assert.deepEqual((await read(privateRef)).notes, [{itemId: second, text: 'Retain the reservation'}]);
  assert.equal((await submit(owner, [range(2, {append: [day(one, 1)]})], 46, 3)).code, 'invalid-id');
  const newDay = `${one}:d:${'b'.repeat(24)}`;
  assert.equal((await submit(owner, [range(2, {append: [newDay]})], 47, 2)).code, 'conflict');
  assert.equal((await submit(owner, [range(2, {append: [newDay]})], 48, 3)).revision, 4);
  const extended = await read(plan(owner));
  assert.deepEqual(extended.days, [before.days[0], {id: newDay, label: 'Day 2', stops: []}]);
  assert.deepEqual(extended.unscheduled, shortened.unscheduled);
});

test('WEB-NOTES-01 private notes use the itinerary revision, survive moves and are removed with their target', async () => {
  const owner = actor('owner'), other = actor('member');
  const privateRef = db => doc(db,'tripPrivate',one);
  const note = (id, text) => ({type:'set-private-note',id,text});
  const activity = itemId(one, 1);
  const secret = 'Owner-only fixture note';
  await assertFails(setDoc(privateRef(owner), {notes:[]}));
  const result = await submit(owner, [add(1), note(null,secret), note(activity,'Bring a jacket')], 1);
  assert.equal(result.revision,2);
  assert.equal(result.changes,undefined);
  assert.doesNotMatch(JSON.stringify(await read(plan(owner))), /fixture note|jacket|notes/);
  assert.doesNotMatch(JSON.stringify(await read(receipt(owner,'owner',1))), /fixture note|jacket|notes/);
  await assertFails(getDocFromServer(privateRef(other)));
  assert.deepEqual(await read(privateRef(owner)), {tripId:one,revision:2,notes:[
    {itemId:null,text:secret},{itemId:activity,text:'Bring a jacket'},
  ]});
  assert.equal((await submit(owner,[note(null,'Stale edit')],2)).code,'conflict');
  assert.equal((await submit(owner,[note(null,'x'.repeat(241))],3,2)).code,'invalid-edit');
  assert.equal((await submit(owner,[note(null,'Atomic change'),note(itemId(two,1),'Foreign item')],4,2)).code,'missing-item');
  assert.equal((await read(privateRef(owner))).notes[0].text,secret);
  assert.equal((await submit(owner,[{
    type:'move-item',id:activity,bucket:day(one,1),before:null,resolution:'reject',
  }],5,2)).revision,3);
  assert.equal((await read(privateRef(owner))).notes[1].text,'Bring a jacket');
  assert.equal((await submit(owner,[{
    type:'remove-day',id:day(one,1),handling:'discard',resolution:'keep',
  }],6,3)).revision,4);
  assert.deepEqual((await read(privateRef(owner))).notes,[{itemId:null,text:secret}]);
  assert.equal((await submit(owner,[note(null,null)],7,4)).revision,5);
  assert.equal(await read(privateRef(owner)),undefined);
});

test('B06-I02 foreign identifiers, altered intent, invalid anchors and partial plans are rejected', async () => {
  const owner = actor('owner');
  assert.equal((await submit(owner, [add(1), {type: 'move-item', id: itemId(one, 1),
    bucket: day(two, 0), before: null, resolution: 'clear'}], 1)).code, 'missing-day');
  const tampered = body([add(2)]);
  tampered.changes = [add(3)];
  await setDoc(queue(owner, 'owner', 2), tampered);
  await operator(admin => processEdit(admin, queue(admin, 'owner', 2)));
  assert.equal((await read(queue(owner, 'owner', 2))).code, 'changed-intent');
  assert.equal((await submit(owner, [add(4, {timing: timing('FIXED_LOCAL', 1500, 10)})], 3)).code, 'invalid-timing');
  assert.equal((await submit(owner, [add(5, {timing: timing('FIXED_INSTANT', null, 0, (start + 2)*1440)})], 4)).code, 'fixed-date');
  assert.equal((await read(meta(owner))).revision, 1);
  for (const operation of [1, 2, 3, 4]) {
    assert.equal((await getDocFromServer(receipt(owner, 'owner', operation))).exists(), false);
  }
});

test('B06-I03 rescheduling preserves fixed anchors or explicitly clears them', async () => {
  const owner = actor('owner');
  const fixed = ['FIXED_LOCAL', 'FIXED_INSTANT'];
  const instant = start * 1440 + 600;
  assert.equal((await submit(owner, [
    add(1, {timing: timing(fixed[0], 600, null)}),
    add(2, {timing: timing(fixed[1], null, 0, instant)}),
    add(3, {timing: timing('FLEXIBLE_LOCAL', 600, 90)}),
  ], 1)).status, 'confirmed');
  const schedule = resolution => ({type: 'schedule', zone: 'Asia/Ho_Chi_Minh', startDay: start + 1, resolution});
  assert.equal((await submit(owner, [schedule('reject')], 2, 2)).code, 'anchor-resolution');
  assert.equal((await submit(owner, [schedule('keep')], 3, 2)).status, 'confirmed');
  const updated = await read(plan(owner));
  assert.deepEqual(updated.unscheduled.map(item => item.instant), [instant, instant]);
  assert.equal(updated.unscheduled[0].anchorZone, zone);
  assert.equal(updated.unscheduled[0].anchorDay, start);
  assert.equal(updated.days[0].stops[0].mode, 'FLEXIBLE_LOCAL');
  assert.equal(updated.days[0].stops[0].minute, 600);
  assert.equal(updated.unscheduled[0].duration, null);
  assert.equal(updated.unscheduled[1].duration, 0);
  const changed = applyEdits(one, initial('owner'), legacy(one), [
    add(1, {timing: timing('FIXED_LOCAL', 600, 30)}), schedule('clear'),
  ], new Map());
  assert.equal(changed.plan.days[0].stops[0].mode, 'UNSCHEDULED');
});

test('B06-I04 source withdrawal before commit leaves existing durable activities untouched', async () => {
  const owner = actor('owner');
  assert.equal((await submit(owner, [fromPlace(1)], 1)).status, 'confirmed');
  await setDoc(queue(owner, 'owner', 2), body([fromPlace(2, {duplicate: true})], 2));
  await operator(async admin => {
    await updateDoc(doc(admin, 'catalog', 'current'), {durableTripPlaces: {}});
    await processEdit(admin, queue(admin, 'owner', 2));
  });
  assert.equal((await read(queue(owner, 'owner', 2))).code, 'source-unavailable');
  assert.equal((await read(plan(owner))).days[0].stops.length, 1);
  assert.equal((await read(meta(owner))).revision, 2);
});

test('B06-I05 concurrent owner sessions plus current revision and lost response', async () => {
  const a = actor('owner'), b = actor('owner');
  await Promise.all([setDoc(queue(a, 'owner', 1), body([add(1)])),
    setDoc(queue(b, 'owner', 2), body([add(2)]))]);
  await operator(admin => Promise.all([
    processEdit(admin, queue(admin, 'owner', 1)), processEdit(admin, queue(admin, 'owner', 2)),
  ]));
  const results = await Promise.all([read(queue(b, 'owner', 1)), read(queue(a, 'owner', 2))]);
  assert.equal(results.filter(row => row.status === 'confirmed').length, 1);
  assert.equal(results.filter(row => row.code === 'conflict').length, 1);
  assert.equal((await read(meta(a))).revision, 2);
  const winner = results[0].status === 'confirmed' ? 1 : 2;
  await operator(admin => processEdit(admin, queue(admin, 'owner', winner)));
  assert.equal((await read(meta(a))).revision, 2);
  await assertFails(setDoc(queue(b, 'owner', winner), body([add(9)])));
  assert.equal((await submit(a, [add(3)], 3, 2)).revision, 3);
});

test('B06-I06 close versus queued and concurrent edit', async () => {
  const a = actor('owner');
  await setDoc(queue(a, 'owner', 2), body([add(2)]));
  const close = writeBatch(a);
  close.update(meta(a), {state: 'CLOSED', revision: 2, lastOperationId: opId(3),
    updatedAt: serverTimestamp()});
  close.set(receipt(a, 'owner', 3), {targetId: one, kind: 'CLOSE', revision: 2,
    issuedAt: Timestamp.now(), committedAt: serverTimestamp()});
  await assertSucceeds(close.commit());
  await operator(admin => processEdit(admin, queue(admin, 'owner', 2)));
  assert.equal((await read(queue(a, 'owner', 2))).code, 'unavailable');
  assert.equal((await read(meta(a))).state, 'CLOSED');
  assert.deepEqual((await read(plan(a))).days, legacy(one).days);

  await operator(async admin => {
    await setDoc(meta(admin, three), initial('owner'));
    await setDoc(plan(admin, three), legacy(three));
  });
  await setDoc(queue(a, 'owner', 4), body([add(4, {
    id: itemId(three, 4), bucket: day(three, 0),
  })], 1, three));
  const racingClose = writeBatch(a);
  racingClose.update(meta(a, three), {state: 'CLOSED', revision: 2, lastOperationId: opId(5),
    updatedAt: serverTimestamp()});
  racingClose.set(receipt(a, 'owner', 5), {targetId: three, kind: 'CLOSE', revision: 2,
    issuedAt: Timestamp.now(), committedAt: serverTimestamp()});
  const [closer, editor] = await Promise.allSettled([
    racingClose.commit(), operator(admin => processEdit(admin, queue(admin, 'owner', 4))),
  ]);
  assert.equal(editor.status, 'fulfilled');
  assert.equal((await read(meta(a, three))).revision, 2);
  const closed = (await read(meta(a, three))).state === 'CLOSED';
  assert.equal(closed, closer.status === 'fulfilled');
  assert.equal((await read(plan(a, three))).days[0].stops.length, closed ? 0 : 1);
  assert.equal((await read(queue(a, 'owner', 4))).status, closed ? 'rejected' : 'confirmed');
});

test('B06-I07 committed result survives a disconnected submitting session', async () => {
  const a = actor('owner');
  await setDoc(queue(a, 'owner', 1), body([add(1)]));
  await disableNetwork(a);
  try {
    await operator(admin => processEdit(admin, queue(admin, 'owner', 1)));
    await assert.rejects(getDocFromServer(queue(a, 'owner', 1)));
    assert.equal((await read(queue(actor('owner'), 'owner', 1))).status, 'confirmed');
  } finally {await enableNetwork(a);}
  assert.equal((await read(receipt(a, 'owner', 1))).revision, 2);
  assert.equal((await read(plan(a))).days[0].stops.length, 1);
});
