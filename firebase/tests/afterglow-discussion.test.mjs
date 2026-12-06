import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, increment, limit,
  orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { disableFixtureAccount, purgePost } from '../privacy-b12.mjs';
import { checkPublishingEnvironment, processSocial } from '../publish-b09.mjs';

const projectId = 'demo-tripmate-foundation';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
const firestoreEndpoint = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? '');
const authEndpoint = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '');
assert.ok(firestoreEndpoint, 'Firestore emulator must use a loopback port');
assert.ok(authEndpoint, 'Auth emulator must use a loopback port');
assert.ok(['interactive-demo', 'canonical-ephemeral'].includes(process.env.TRIPMATE_RUN_KIND));

test('local worker guard accepts alternate loopback ports and rejects remote endpoints', () => {
  const original = {
    firestore: process.env.FIRESTORE_EMULATOR_HOST,
    auth: process.env.FIREBASE_AUTH_EMULATOR_HOST,
  };
  try {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8183';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9197';
    assert.doesNotThrow(() => checkPublishingEnvironment({ app: { options: { projectId } } }));
    process.env.FIRESTORE_EMULATOR_HOST = '192.0.2.1:8183';
    assert.throws(() => checkPublishingEnvironment({ app: { options: { projectId } } }), /local demo emulators/);
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:99999';
    assert.throws(() => checkPublishingEnvironment({ app: { options: { projectId } } }), /local demo emulators/);
  } finally {
    process.env.FIRESTORE_EMULATOR_HOST = original.firestore;
    process.env.FIREBASE_AUTH_EMULATOR_HOST = original.auth;
  }
});

test('Afterglow discussions and place reviews enforce ownership, limits and retention', async () => {
  const env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: Number(firestoreEndpoint[1]),
      rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  const suffix = randomBytes(6).toString('hex');
  const postId = `v5-discussion-${suffix}`;
  const secondPostId = `v5-followup-${suffix}`;
  const writer = `v5-writer-${suffix}`;
  const viewer = `v5-viewer-${suffix}`;
  const place = `v5-place-${suffix}`;
  let releaseId;
  const item = `posts/${postId}/postComments/${randomBytes(10).toString('hex')}`;
  const post = db => doc(db, 'posts', postId);
  const otherPost = db => doc(db, 'posts', secondPostId);
  const otherComment = db => doc(db, item.replace(postId, secondPostId));
  const catalogPlace = db => doc(db, 'catalogReleases', releaseId, 'places', place);
  const reviews = db => collection(db, 'placeReviews', place, 'placeReviewEntries');
  const review = db => doc(reviews(db), writer);
  const comment = db => doc(db, item);
  const following = (db, uid) => collection(db, 'users', uid, 'followingProfiles');
  const follow = (db, uid, target) => doc(following(db, uid), target);
  const savedStory = db => doc(db, 'users', writer, 'storyDrafts', 'current');
  const draftOps = [randomBytes(10).toString('hex'), randomBytes(10).toString('hex')];
  const draftOperation = (db, index) => doc(db, 'users', writer, 'socialIntents', draftOps[index]);
  const like = (db, post, uid) => doc(db, 'posts', post, 'postLikes', uid);
  const stat = (db, post) => doc(db, 'posts', post, 'reactionStats', 'current');
  const setLiked = (db, post, uid, liked) => runTransaction(db, async tx => {
    const row = like(db, post, uid);
    const stats = stat(db, post);
    const current = await tx.get(row);
    if (current.exists() === liked) return;
    tx.set(stats, { likes: increment(liked ? 1 : -1) }, { merge: true });
    if (liked) tx.set(row, { authorId: uid });
    else tx.delete(row);
  });
  const client = profile => env.authenticatedContext(profile, { aud: projectId }).firestore();
  const feed = db => query(collection(post(db), 'postComments'), orderBy('createdAt', 'desc'), limit(12));
  const a = client(writer);
  const b = client(viewer);
  const data = { authorId: writer, body: 'Keep time for the morning walk.', createdAt: serverTimestamp() };

  try {
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      const catalog = await getDocFromServer(doc(admin, 'catalog/current'));
      assert.ok(catalog.exists(), 'Seed the local catalog before testing comments');
      releaseId = catalog.data().releaseId;
      await setDoc(catalogPlace(admin), { name: 'Synthetic review place' });
      for (const profile of [writer, viewer]) {
        await setDoc(doc(admin, 'members', profile), { enabled: true, profileId: profile });
        await setDoc(doc(admin, 'profiles', profile), { status: 'active', releaseId, name: profile });
      }
      await setDoc(post(admin), { status: 'published', releaseId, audience: 'members', authorId: writer, version: 'v1' });
      await setDoc(otherPost(admin), { status: 'published', releaseId, audience: 'members', authorId: viewer, version: 'v1' });
    });
    await assertSucceeds(setDoc(comment(a), data));
    const followRecord = target => ({ target, followedAt: serverTimestamp() });
    await assertFails(setDoc(follow(a, writer, writer), followRecord(writer)));
    await assertFails(setDoc(follow(b, writer, viewer), followRecord(viewer)));
    await assertFails(setDoc(follow(a, writer, viewer), followRecord(writer)));
    await assertFails(setDoc(follow(a, writer, 'missing-profile'), followRecord('missing-profile')));
    await Promise.all([
      ...[0, 1].map(() => runTransaction(a, async tx => {
        const edge = follow(a, writer, viewer);
        if (!(await tx.get(edge)).exists()) tx.set(edge, followRecord(viewer));
      })),
      assertSucceeds(setDoc(follow(b, viewer, writer), followRecord(writer))),
    ]);
    assert.equal((await assertSucceeds(getDocsFromServer(query(following(a, writer), limit(12))))).size, 1);
    await assertFails(getDocFromServer(follow(b, writer, viewer)));
    await assertFails(getDocsFromServer(query(following(b, writer), limit(12))));
    await assertFails(getDocsFromServer(following(a, writer)));
    await assertFails(updateDoc(follow(a, writer, viewer), { followedAt: serverTimestamp() }));
    const draft = { post: null, base: null, title: 'Early walk', body: '', image: null, attachment: null, trip: null };
    await assertFails(setDoc(savedStory(a), {revision: 1, draft}));
    for (const index of [0, 1]) {
      await assertSucceeds(setDoc(draftOperation(a, index), {
        status: 'pending', kind: 'save-story-draft', issuedAt: Date.now(),
        payload: {expected: 0, draft: {...draft, title: index === 0 ? draft.title : 'Stale overwrite'}},
      }));
      await env.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        await processSocial(db, draftOperation(db, index));
      });
    }
    assert.equal((await getDocFromServer(draftOperation(a, 0))).data().status, 'draft-saved');
    assert.equal((await getDocFromServer(draftOperation(a, 1))).data().code, 'conflict');
    assert.equal((await getDocFromServer(savedStory(a))).data().draft.title, draft.title);
    await assertFails(getDocFromServer(savedStory(b)));
    await assertFails(setDoc(stat(a, postId), { likes: 500 }));
    await assertFails(setDoc(like(a, postId, writer), { authorId: writer }));
    await Promise.all([setLiked(a, postId, writer, true), setLiked(b, postId, viewer, true)]);
    await setLiked(a, postId, writer, true);
    assert.equal((await getDocFromServer(stat(b, postId))).data().likes, 2);
    await assertFails(getDocFromServer(like(b, postId, writer)));
    await assertFails(deleteDoc(like(a, postId, writer)));
    const received = await assertSucceeds(getDocsFromServer(feed(b)));
    assert.equal(received.docs[0].data().body, data.body);
    await assertFails(getDocsFromServer(collection(post(b), 'postComments')));
    await assertFails(getDocFromServer(comment(env.unauthenticatedContext().firestore())));
    await assertFails(updateDoc(comment(a), { body: 'Edited' }));
    await assertFails(deleteDoc(comment(b)));
    await assertSucceeds(deleteDoc(comment(a)));
    await assertSucceeds(setDoc(comment(a), data));
    await env.withSecurityRulesDisabled(async context => {
      await updateDoc(post(context.firestore()), { status: 'deletion-pending' });
    });
    await assertFails(getDocsFromServer(feed(b)));
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      assert.ok(['pending', 'complete'].includes(await purgePost(admin, postId)));
      assert.equal(await purgePost(admin, postId), 'complete');
      assert.equal((await getDocFromServer(comment(admin))).exists(), false);
      assert.equal((await getDocFromServer(stat(admin, postId))).exists(), false);
      assert.equal((await getDocFromServer(like(admin, postId, viewer))).exists(), false);
    });
    await assertSucceeds(setDoc(otherComment(a), data));
    await setLiked(a, secondPostId, writer, true);
    await setLiked(b, secondPostId, viewer, true);
    await setLiked(b, secondPostId, viewer, false);
    assert.equal((await getDocFromServer(stat(b, secondPostId))).data().likes, 1);
    const writerProfile = db => doc(db, 'profiles', writer);
    await assertSucceeds(updateDoc(writerProfile(a), { coverAsset: 'bay', avatarAsset: 'gardens' }));
    await assertFails(updateDoc(writerProfile(b), { coverAsset: 'kampong' }));
    await assertFails(updateDoc(writerProfile(a), { avatarAsset: 'https://example.test/avatar' }));
    const reviewBody = { authorId: writer, rating: 4, body: 'Arrive early.', updatedAt: serverTimestamp() };
    await assertFails(setDoc(review(a), { ...reviewBody, rating: 0 }));
    await assertFails(setDoc(review(a), { ...reviewBody, body: ' ' }));
    await assertSucceeds(setDoc(review(a), reviewBody));
    await assertFails(setDoc(review(b), { ...reviewBody, rating: 5 }));
    await assertFails(deleteDoc(review(b)));
    await assertSucceeds(setDoc(review(a), { ...reviewBody, rating: 5 }));
    const visibleReviews = await assertSucceeds(getDocsFromServer(query(reviews(b), limit(12))));
    assert.equal(visibleReviews.size, 1);
    assert.equal(visibleReviews.docs[0].data().rating, 5);
    await assertFails(getDocsFromServer(reviews(b)));
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      assert.equal(await disableFixtureAccount(admin, writer), 'suppressed');
      assert.equal((await getDocFromServer(otherComment(admin))).exists(), false);
      assert.equal((await getDocFromServer(review(admin))).exists(), false);
      assert.equal((await getDocFromServer(stat(admin, secondPostId))).data().likes, 0);
      assert.equal((await getDocFromServer(like(admin, secondPostId, writer))).exists(), false);
      assert.equal((await getDocFromServer(follow(admin, writer, viewer))).exists(), false);
      assert.equal((await getDocFromServer(follow(admin, viewer, writer))).exists(), false);
    });
    await assertFails(setDoc(follow(b, viewer, writer), followRecord(writer)));
    await assertFails(getDocFromServer(otherPost(a)));
    assert.equal((await assertSucceeds(getDocFromServer(otherPost(b)))).exists(), true);
  } finally {
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      await deleteDoc(comment(admin));
      await deleteDoc(post(admin));
      await deleteDoc(otherComment(admin));
      await deleteDoc(otherPost(admin));
      await deleteDoc(review(admin));
      await deleteDoc(savedStory(admin));
      await deleteDoc(follow(admin, writer, viewer));
      await deleteDoc(follow(admin, viewer, writer));
      for (const index of [0, 1]) await deleteDoc(draftOperation(admin, index));
      for (const post of [postId, secondPostId]) {
        await deleteDoc(stat(admin, post));
        for (const uid of [writer, viewer]) await deleteDoc(like(admin, post, uid));
      }
      if (releaseId) await deleteDoc(catalogPlace(admin));
      for (const profile of [writer, viewer]) {
        await deleteDoc(doc(admin, 'members', profile));
        await deleteDoc(doc(admin, 'profiles', profile));
      }
    });
    await env.cleanup();
  }
});
