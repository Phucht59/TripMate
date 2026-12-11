
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocFromServer, getDocs, limit, orderBy, query, serverTimestamp,
  setDoc, updateDoc, deleteDoc, where, documentId, startAfter } from 'firebase/firestore';
import { publishB04 } from '../publish-b04.mjs';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.GCLOUD_PROJECT !== projectId) throw new Error('Use the ephemeral local runner');

let env, release;
const db = uid => env.authenticatedContext(uid).firestore();
const members = { owner: 'mira', reader: 'theo' };
const operator = task => env.withSecurityRulesDisabled(context => task(context.firestore()));
const place = id => 'catalogReleases/' + release + '/places/' + id;
const guide = 'guideVersions/weekend-by-the-water/versions/';
const saved = 'users/owner/bookmarks/';
const post = 'posts/slow-morning';
const current = 'catalog/current';
const bookmark = (kind, targetId, versionId = '') =>
  ({ schema: 1, kind, targetId, versionId, savedAt: serverTimestamp() });

function feed(actor, ...constraints) {
  return query(collection(actor, 'posts'), where('releaseId', '==', release),
    where('status', '==', 'published'), where('audience', '==', 'members'), ...constraints);
}

before(async () => {
  env = await initializeTestEnvironment({ projectId, firestore: {
    host: '127.0.0.1', port: 8080,
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
  } });
});
beforeEach(async () => {
  await env.clearFirestore();
  await operator(async admin => {
    for (const [uid, profileId] of Object.entries(members)) {
      await setDoc(doc(admin, 'members/' + uid), { enabled: true, profileId });
    }
    await setDoc(doc(admin, 'members/disabled'), { enabled: false });
    release = await publishB04(admin);
  });
});
after(async () => { if (env) await env.cleanup(); });

test('B04-R01 catalog bounded reads, exact guide, operator-only publication', async () => {
  const reader = db('reader');
  await assertSucceeds(getDoc(doc(reader, current)));
  const listing = collection(reader, 'catalogReleases/' + release + '/places');
  assert.equal((await assertSucceeds(getDocs(query(listing, orderBy('name'), limit(20))))).size, 20);
  await assertFails(getDocs(listing));
  await assertFails(getDocs(query(listing, limit(21))));
  const exact = await assertSucceeds(getDoc(doc(reader, guide + 'v2')));
  assert.equal(exact.data().days.length, 2);
  await operator(admin => setDoc(doc(admin, guide + 'v1'), { schema: 1, days: [] }));
  await assertFails(getDoc(doc(reader, guide + 'v1')));
  await assertFails(updateDoc(doc(reader, current), { releaseId: 'other-release' }));
  await assertFails(updateDoc(doc(reader, place('amber-quay')), { description: 'forged' }));
});

test('B04-R02 member-only chronological feed, profile and exact post body', async () => {
  const reader = db('reader');
  const ordered = [orderBy('publishedAt', 'desc'), orderBy(documentId(), 'desc')];
  const first = await assertSucceeds(getDocs(feed(reader, ...ordered, limit(2))));
  assert.deepEqual(first.docs.map(row => row.id), ['slow-morning', 'hill-walk']);
  const second = await assertSucceeds(getDocs(feed(reader, ...ordered, startAfter(first.docs[1]), limit(2))));
  assert.deepEqual(second.docs.map(row => row.id), ['lanterns', 'market-turn']);
  const byAuthor = await assertSucceeds(getDocs(feed(reader, where('authorId', '==', 'mira'), ...ordered, limit(20))));
  assert.equal(byAuthor.size, 3);
  await assertFails(getDocs(query(collection(reader, 'posts'), limit(20))));
  await assertFails(getDocs(feed(reader, limit(30))));
  const profile = await assertSucceeds(getDoc(doc(reader, 'profiles/mira')));
  assert.deepEqual(Object.keys(profile.data()).sort(), ['bio', 'name', 'releaseId', 'schema', 'status']);
  const detail = await assertSucceeds(getDoc(doc(reader, post + '/versions/v1')));
  assert.deepEqual(detail.data().attachment, { kind: 'place', id: 'amber-quay' });
  await assertFails(getDoc(doc(reader, post + '/versions/v2')));
  for (const actor of [db('outsider'), db('disabled'), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(doc(actor, current)));
    await assertFails(getDocs(feed(actor, limit(10))));
    await assertFails(getDoc(doc(actor, post + '/versions/v1')));
    await assertFails(getDoc(doc(actor, 'profiles/mira')));
  }
});

test('B04-R03 bookmark keys checked and authority remains private', async () => {
  const owner = db('owner');
  const ref = doc(owner, saved + 'guide:weekend-by-the-water:v2');
  await assertSucceeds(setDoc(ref, bookmark('guide', 'weekend-by-the-water', 'v2')));
  await assertFails(setDoc(ref, bookmark('guide', 'weekend-by-the-water', 'v2')));
  await assertSucceeds(setDoc(doc(owner, saved + 'place:amber-quay'), bookmark('place', 'amber-quay')));
  await assertSucceeds(setDoc(doc(owner, saved + 'post:slow-morning'), bookmark('post', 'slow-morning')));
  await assertFails(setDoc(doc(owner, saved + 'changed'), bookmark('place', 'amber-quay')));
  await assertFails(setDoc(doc(owner, saved + 'guide:weekend-by-the-water:v1'), bookmark('guide', 'weekend-by-the-water', 'v1')));
  await assertFails(setDoc(doc(owner, saved + 'place:fake'), bookmark('place', 'fake')));
  await assertFails(setDoc(doc(owner, saved + 'place:salt-market'),
    { ...bookmark('place', 'salt-market'), title: 'duplicate content' }));
  await assertFails(getDoc(doc(db('reader'), ref.path)));
  await assertFails(deleteDoc(doc(db('reader'), ref.path)));
  await assertFails(getDocs(query(collection(db('reader'), 'users/owner/bookmarks'), limit(20))));
  await assertFails(getDocs(collection(owner, 'users/owner/bookmarks')));
  await assertSucceeds(deleteDoc(ref));
  assert.equal((await assertSucceeds(getDocs(query(collection(owner, 'users/owner/bookmarks'), limit(20))))).size, 2);
  await operator(async admin => assert.equal((await getDocs(collection(admin, 'tripMeta'))).size, 0));
});

test('B04-R04 author can withdraw without resurrection or leaking old body', async () => {
  const owner = db('owner');
  const reader = db('reader');
  const mark = doc(reader, 'users/reader/bookmarks/post:slow-morning');
  await assertSucceeds(setDoc(mark, bookmark('post', 'slow-morning')));
  await assertFails(updateDoc(doc(reader, post), { status: 'deletion-pending' }));
  await assertFails(updateDoc(doc(owner, post), { status: 'deletion-pending', title: 'different' }));
  await assertSucceeds(updateDoc(doc(owner, post), { status: 'deletion-pending' }));
  await assertFails(updateDoc(doc(owner, post), { status: 'published' }));
  await operator(publishB04);
  await assertFails(getDoc(doc(reader, post)));
  await assertFails(getDoc(doc(reader, post + '/versions/v1')));
  await assertFails(setDoc(doc(owner, saved + 'post:slow-morning'), bookmark('post', 'slow-morning')));
  assert.equal((await assertSucceeds(getDoc(mark))).exists(), true);
  await assertSucceeds(deleteDoc(mark));
  assert.equal((await assertSucceeds(getDocs(feed(reader, limit(20))))).size, 7);
  await assertFails(getDoc(doc(reader, 'tripPrivate/trip-a')));
});

test('B04-R05 release withdrawal disables prior paths without changing private data', async () => {
  const reader = db('reader');
  const mark = doc(reader, 'users/reader/bookmarks/place:amber-quay');
  await assertSucceeds(setDoc(mark, bookmark('place', 'amber-quay')));
  await operator(async admin => {
    await setDoc(doc(admin, 'tripPrivate/preserved'), { note: 'synthetic independent note' });
    await updateDoc(doc(admin, current), { releaseId: 'b04-replacement' });
  });
  await assertFails(getDoc(doc(reader, place('amber-quay'))));
  await assertFails(setDoc(doc(db('owner'), saved + 'place:amber-quay'), bookmark('place', 'amber-quay')));
  await assertFails(getDoc(doc(reader, guide + 'v2')));
  await assertFails(getDoc(doc(reader, post + '/versions/v1')));
  assert.equal((await assertSucceeds(getDoc(mark))).exists(), true);
  await assertSucceeds(deleteDoc(mark));
  await operator(async admin =>
    assert.equal((await getDoc(doc(admin, 'tripPrivate/preserved'))).data().note, 'synthetic independent note'));
});

test('B04-R06 revoked membership applies to reads and personal bookmark writes', async () => {
  const reader = db('reader');
  await operator(admin => updateDoc(doc(admin, 'members/reader'), { enabled: false }));
  await assertFails(getDoc(doc(reader, 'profiles/mira')));
  await assertFails(getDocs(feed(reader, limit(20))));
  await assertFails(setDoc(doc(reader, 'users/reader/bookmarks/place:amber-quay'), bookmark('place', 'amber-quay')));
});

test('WEB-AUTH-08 members can edit their own display fields and retain them on reseed', async () => {
  const path = 'profiles/mira';
  const owner = doc(db('owner'), path);
  const reader = doc(db('reader'), path);
  const before = (await getDocFromServer(owner)).data();
  const edited = {name: 'Mira Nguyễn', bio: 'Đi bộ quanh vịnh.\nThích bảo tàng.'};
  await assertSucceeds(updateDoc(owner, edited));
  assert.deepEqual((await getDocFromServer(reader)).data(), {...before, ...edited});
  await assertSucceeds(updateDoc(owner, {bio: ''}));
  await operator(publishB04);
  assert.deepEqual((await getDocFromServer(reader)).data(), {...before, name: edited.name, bio: ''});
  assert.deepEqual((await getDocFromServer(doc(db('owner'), 'members/owner'))).data(),
    {enabled: true, profileId: 'mira'});
});

test('WEB-AUTH-08 rejects profile escalation, invalid input and inactive principals', async () => {
  const path = 'profiles/mira';
  const owner = doc(db('owner'), path);
  const before = (await getDocFromServer(owner)).data();
  for (const actor of [db('reader'), db('outsider'), env.unauthenticatedContext().firestore()]) {
    await assertFails(updateDoc(doc(actor, path), {name: 'Different author'}));
  }
  for (const change of [
    {name: ''}, {name: ' \u00a0 '}, {name: 'Mira\nNguyen'}, {name: ' Mira'},
    {name: '🙂'.repeat(31)}, {bio: '🙂'.repeat(121)}, {bio: 42},
    {status: 'disabled'}, {releaseId: 'other-release'}, {schema: 2},
    {email: 'demo@tripmate.test'}, {profileId: 'theo'}, {freezePublication: false},
  ]) await assertFails(updateDoc(owner, change));
  await assertFails(setDoc(doc(db('owner'), 'profiles/not-created'), before));
  await assertFails(deleteDoc(owner));
  assert.deepEqual((await getDocFromServer(owner)).data(), before);
  await operator(admin => updateDoc(doc(admin, path), {freezePublication: true}));
  await assertFails(updateDoc(owner, {bio: 'Frozen'}));
  await operator(async admin => {
    await updateDoc(doc(admin, path), {freezePublication: false});
    await updateDoc(doc(admin, 'members/owner'), {status: 'disabling'});
  });
  await assertFails(updateDoc(owner, {bio: 'Disabling'}));
  await operator(admin => updateDoc(doc(admin, 'members/owner'), {enabled: false, status: 'disabled'}));
  await assertFails(updateDoc(owner, {bio: 'Disabled'}));
});
