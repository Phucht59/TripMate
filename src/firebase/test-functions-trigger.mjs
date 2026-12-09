import assert from 'node:assert/strict';
import {getApps, initializeApp, deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, Timestamp} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {assertFails, initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {collection, doc as webDoc, getDocsFromServer, limit, orderBy, query, serverTimestamp,
  setDoc as webSetDoc, Timestamp as WebTimestamp, where, writeBatch} from 'firebase/firestore';
import sharp from 'sharp';
import {editDigest} from './plan-b06.mjs';
import {pruneExpiredData} from './functions/index.mjs';

const projectId = 'demo-tripmate-functions';
if (process.env.GCLOUD_PROJECT !== projectId ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8280' ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9399' ||
    process.env.FIREBASE_STORAGE_EMULATOR_HOST !== '127.0.0.1:9298') {
  throw new Error('This integration check requires the isolated local Firebase Emulators.');
}

const app = getApps()[0] ?? initializeApp({projectId, storageBucket: `${projectId}.appspot.com`});
const db = getFirestore(app);
const auth = getAuth(app);
const bucket = getStorage(app).bucket();
const mediaRoot = `http://127.0.0.1:5002/${projectId}/us-central1/afterglowMedia/v5/media`;
const allowedOrigin = 'http://127.0.0.1:7415';
const rulesEnvironment = await initializeTestEnvironment({
  projectId,
  firestore: {
    host: '127.0.0.1', port: 8280,
    rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'),
  },
});
const ownerClient = rulesEnvironment.authenticatedContext('owner', {
  aud: 'tripmate-production-qa', email_verified: true,
  firebase: {sign_in_provider: 'password'},
}).firestore();
const viewerClient = rulesEnvironment.authenticatedContext('viewer', {
  aud: 'tripmate-production-qa', email_verified: true,
  firebase: {sign_in_provider: 'password'},
}).firestore();
const unverifiedClient = rulesEnvironment.authenticatedContext('unverified', {
  aud: 'tripmate-production-qa', email_verified: false,
  firebase: {sign_in_provider: 'password'},
}).firestore();
const tripId = 'TripOne0000000000001';
const operationId = 'edit0000000000000001';
const previewId = 'preview0000000000001';
const publishId = 'publish0000000000001';
const shareTripId = 'TripShare00000000001';
const shareViewId = 'view0000000000000001';
const now = Date.now();
const releaseId = 'b11-0123456789abcdef01234567';
const startDay = Math.floor(Date.UTC(2026, 11, 1) / 86400000);

async function waitFor(path, predicate, label) {
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    const snapshot = await db.doc(path).get();
    const value = snapshot.data();
    if (predicate(value)) return value;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for ${label}.`);
}

async function createAuthToken(uid, verified) {
  const email = `${uid}@tripmate.test`;
  const password = 'TripMateLocalEmulatorOnly-2026!';
  await auth.createUser({uid, email, password, emailVerified: verified});
  const response = await fetch('http://127.0.0.1:9399/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email, password, returnSecureToken: true}),
  });
  assert.equal(response.status, 200, await response.clone().text());
  return (await response.json()).idToken;
}

async function uploadMedia(token, bytes, scope, origin = allowedOrigin, contentType = 'image/png') {
  return fetch(`${mediaRoot}/drafts?scope=${scope}`, {
    method: 'POST', headers: {Origin: origin, Authorization: `Bearer ${token}`, 'Content-Type': contentType}, body: bytes,
  });
}

function mediaRead(token, path, origin = allowedOrigin) {
  return fetch(`${mediaRoot}/${path}`, {headers: {Origin: origin, Authorization: `Bearer ${token}`}});
}

try {
  await db.doc('members/owner').set({enabled: true, profileId: 'mira', sandboxSynthetic: false});
  await db.doc('members/viewer').set({enabled: true, profileId: 'theo', sandboxSynthetic: false});
  await db.doc('profiles/mira').set({status: 'active', releaseId, name: 'Mira', userAccount: true});
  await db.doc('profiles/theo').set({status: 'active', releaseId, name: 'Theo', userAccount: true});
  await db.doc('members/unverified').set({enabled: true, profileId: 'unverified-handle', sandboxSynthetic: false});
  await db.doc('catalog/current').set({schema: 1, synthetic: false,
    edition: 'singapore-reviewed', releaseId, digest: 'a'.repeat(64)});

  const ownerToken = await createAuthToken('owner', true);
  const viewerToken = await createAuthToken('viewer', true);
  const unverifiedToken = await createAuthToken('unverified', false);
  const image = await sharp({create: {width: 72, height: 48, channels: 3, background: {r: 214, g: 126, b: 96}}})
    .png().toBuffer();
  const uploadScope = '0123456789abcdef0123456789abcdef';
  const imageUpload = await uploadMedia(ownerToken, image, uploadScope);
  assert.equal(imageUpload.status, 200, await imageUpload.clone().text());
  const media = await imageUpload.json();
  assert.match(media.id, /^[a-f0-9]{64}$/);
  assert.equal(media.width, 72);
  assert.equal(media.height, 48);
  assert.equal((await db.doc(`users/owner/v5Media/${media.id}`).get()).data().status, 'ready');
  const retryUpload = await uploadMedia(ownerToken, image, uploadScope);
  assert.equal(retryUpload.status, 200);
  assert.equal((await retryUpload.json()).id, media.id, 'same upload scope retries idempotently');
  const ownDraft = await mediaRead(ownerToken, `drafts/${media.id}/display`);
  assert.equal(ownDraft.status, 200);
  assert.match(ownDraft.headers.get('content-type'), /image\/webp/);
  assert.ok((await ownDraft.arrayBuffer()).byteLength > 0);
  assert.equal((await mediaRead(viewerToken, `drafts/${media.id}/display`)).status, 404);
  assert.equal((await uploadMedia(unverifiedToken, image, '1123456789abcdef0123456789abcdef')).status, 403);
  assert.equal((await uploadMedia(ownerToken, image, '2123456789abcdef0123456789abcdef', 'https://not-tripmate.example')).status, 403);
  const preflight = await fetch(`${mediaRoot}/drafts`, {
    method: 'OPTIONS', headers: {Origin: allowedOrigin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type'},
  });
  assert.equal(preflight.status, 204);
  const invalidMime = await uploadMedia(ownerToken, image, '3123456789abcdef0123456789abcdef', allowedOrigin, 'text/plain');
  assert.equal(invalidMime.status, 422);
  const storedObject = bucket.file(`v5/owner/${media.id}/display.webp`);
  assert.equal((await storedObject.exists())[0], true);
  const directStorageRead = await fetch(`http://127.0.0.1:9298/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(`v5/owner/${media.id}/display.webp`)}?alt=media`, {
    headers: {Authorization: `Bearer ${ownerToken}`},
  });
  assert.notEqual(directStorageRead.status, 200, 'clients cannot bypass the authenticated media endpoint');
  assert.ok(process.env.TRIPMATE_FFMPEG_PATH && process.env.TRIPMATE_FFPROBE_PATH,
    'Functions Emulator video test needs the verified local FFmpeg tools');
  const videoBytes = execFileSync(process.env.TRIPMATE_FFMPEG_PATH, [
    '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=432x256:rate=24', '-t', '1.5',
    '-c:v', 'libx264', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1',
  ], {windowsHide: true, timeout: 10000});
  const videoUpload = await uploadMedia(ownerToken, videoBytes, '5123456789abcdef0123456789abcdef', allowedOrigin, 'video/mp4');
  assert.equal(videoUpload.status, 200, await videoUpload.clone().text());
  const video = await videoUpload.json();
  assert.equal(video.kind, 'video');
  const videoDraft = await mediaRead(ownerToken, `drafts/${video.id}/display`);
  assert.equal(videoDraft.status, 200);
  assert.match(videoDraft.headers.get('content-type'), /video\/mp4/);
  assert.ok((await videoDraft.arrayBuffer()).byteLength > 0);
  assert.equal((await bucket.file(`v5/owner/${video.id}/display.mp4`).exists())[0], true);
  const expiredId = 'e'.repeat(64);
  await db.doc(`users/owner/v5Media/${expiredId}`).set({schema: 1, status: 'ready', expiresAt: Date.now() - 1000});
  for (const variant of ['display', 'thumb']) {
    await bucket.file(`v5/owner/${expiredId}/${variant}.webp`).save(image, {resumable: false});
  }
  const cleanupRequest = await uploadMedia(ownerToken, image, '6123456789abcdef0123456789abcdef');
  assert.equal(cleanupRequest.status, 200);
  assert.equal((await db.doc(`users/owner/v5Media/${expiredId}`).get()).exists, false);
  assert.deepEqual(await Promise.all(['display', 'thumb'].map(async variant =>
    (await bucket.file(`v5/owner/${expiredId}/${variant}.webp`).exists())[0])), [false, false]);
  await db.doc(`tripMeta/${tripId}`).set({
    schema: 1, ownerId: 'owner', state: 'OPEN', title: 'Fixture plan', revision: 1,
    zone: 'Asia/Singapore', startDay, destinationId: 'singapore', destinationName: 'Singapore',
    origin: null, lastOperationId: '', createOperationId: '',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
  });
  await db.doc(`tripPlans/${tripId}`).set({schema: 1, tripId, days: [{label: 'Day 1', stops: []}]});

  await assertFails(webSetDoc(webDoc(unverifiedClient, 'users/unverified/socialIntents/blocked0000000000001'), {
    status: 'pending', kind: 'preview', issuedAt: Date.now(),
    payload: {post: null, base: null, title: 'Denied', body: 'Unverified', image: null, attachment: null, trip: null},
  }));

  const changes = [
    {type: 'set-trip-details', title: 'Functions emulator', description: 'Verified member queue'},
    {type: 'add-item', id: `${tripId}:i:${'a'.repeat(24)}`, bucket: `${tripId}:d0`,
      title: 'Add an activity', placeId: null, duplicate: false,
      timing: {mode: 'UNSCHEDULED', minute: null, duration: null, instant: null}},
  ];
  const editBatch = writeBatch(ownerClient);
  editBatch.set(webDoc(ownerClient, `users/owner/recoveryJournal/${operationId}`), {
    environment: 'CLOUD_SANDBOX/tripmate-production-qa', kind: 'EDIT', targetId: tripId,
    base: 1, issuedAt: WebTimestamp.fromMillis(now), digest: editDigest(changes),
  });
  editBatch.set(webDoc(ownerClient, `users/owner/editIntents/${operationId}`), {
    status: 'pending', tripId, base: 1, issuedAt: now, digest: editDigest(changes), changes,
  });
  await editBatch.commit();
  const edit = await waitFor(`users/owner/editIntents/${operationId}`,
    value => value?.status !== 'pending', 'trip edit trigger');
  assert.equal(edit.status, 'confirmed');
  assert.equal((await db.doc(`tripMeta/${tripId}`).get()).data().title, 'Functions emulator');
  assert.equal((await db.doc(`tripMeta/${tripId}`).get()).data().revision, 2);
  assert.equal((await db.doc(`tripPlans/${tripId}`).get()).data().days[0].stops[0].title, 'Add an activity');
  assert.equal((await db.doc(`users/owner/tripOperations/${operationId}`).get()).exists, true);

  await db.doc('users/owner/socialIntents/social00000000000001').create({
    status: 'pending', kind: 'unsupported', issuedAt: Date.now(), payload: {},
  });
  const social = await waitFor('users/owner/socialIntents/social00000000000001',
    value => value?.status !== 'pending', 'social trigger');
  assert.equal(social.status, 'rejected');

  const draft = {post: null, base: null, title: 'A quiet afternoon',
    body: 'Walk slowly along the waterfront.', image: null, attachment: null, trip: null, media: [media.id, video.id]};
  await webSetDoc(webDoc(ownerClient, `users/owner/socialIntents/${previewId}`), {
    status: 'pending', kind: 'preview', issuedAt: Date.now(), payload: draft,
  });
  const preview = await waitFor(`users/owner/socialIntents/${previewId}`,
    value => value?.status !== 'pending', 'story preview trigger');
  assert.equal(preview.status, 'ready');
  const postId = preview.target;
  await webSetDoc(webDoc(ownerClient, `users/owner/socialIntents/${publishId}`), {
    status: 'pending', kind: 'publish', issuedAt: Date.now(),
    payload: {preview: previewId, digest: preview.digest, audience: 'members'},
  });
  const publication = await waitFor(`users/owner/socialIntents/${publishId}`,
    value => value?.status !== 'pending', 'story publication trigger');
  assert.equal(publication.status, 'confirmed');
  const publishedPost = (await db.doc(`posts/${postId}`).get()).data();
  assert.equal(publishedPost.status, 'published');
  assert.equal(publishedPost.synthetic, false);
  assert.equal(publishedPost.attachment, null, 'the Functions publication writes an explicit empty attachment projection');
  assert.equal((await db.doc(`posts/${postId}/versions/v1`).get()).data().body, draft.body);
  assert.equal((await db.doc(`users/owner/v5Media/${media.id}`).get()).data().status, 'published');
  const feedMedia = await mediaRead(viewerToken, `posts/${postId}/${media.id}/display`);
  assert.equal(feedMedia.status, 200);
  assert.ok((await feedMedia.arrayBuffer()).byteLength > 0);
  const feedVideo = await mediaRead(viewerToken, `posts/${postId}/${video.id}/display`);
  assert.equal(feedVideo.status, 200);
  assert.match(feedVideo.headers.get('content-type'), /video\/mp4/);
  assert.ok((await feedVideo.arrayBuffer()).byteLength > 0);

  const privateUpload = await uploadMedia(ownerToken, image, '4123456789abcdef0123456789abcdef');
  assert.equal(privateUpload.status, 200);
  const privateMedia = await privateUpload.json();
  const privatePreviewId = 'previewPrivate000001';
  const privatePublishId = 'publishPrivate000001';
  await webSetDoc(webDoc(ownerClient, `users/owner/socialIntents/${privatePreviewId}`), {
    status: 'pending', kind: 'preview', issuedAt: Date.now(),
    payload: {...draft, title: 'Private memory', audience: 'private', media: [privateMedia.id]},
  });
  const privatePreview = await waitFor(`users/owner/socialIntents/${privatePreviewId}`,
    value => value?.status !== 'pending', 'private story preview trigger');
  assert.equal(privatePreview.status, 'ready');
  await webSetDoc(webDoc(ownerClient, `users/owner/socialIntents/${privatePublishId}`), {
    status: 'pending', kind: 'publish', issuedAt: Date.now(),
    payload: {preview: privatePreviewId, digest: privatePreview.digest, audience: 'private'},
  });
  const privatePublication = await waitFor(`users/owner/socialIntents/${privatePublishId}`,
    value => value?.status !== 'pending', 'private story publish trigger');
  assert.equal(privatePublication.status, 'confirmed');
  assert.equal((await mediaRead(ownerToken, `posts/${privatePreview.target}/${privateMedia.id}/display`)).status, 200);
  assert.equal((await mediaRead(viewerToken, `posts/${privatePreview.target}/${privateMedia.id}/display`)).status, 404);
  const liveFeed = await getDocsFromServer(query(
    collection(ownerClient, 'posts'),
    where('releaseId', '==', releaseId),
    where('status', '==', 'published'),
    where('audience', '==', 'members'),
    where('synthetic', '==', false),
    orderBy('publishedAt', 'desc'), limit(20),
  ));
  assert.equal(liveFeed.docs[0]?.id, postId);

  const editPreviewId = 'previewEdit000000001';
  const editPublishId = 'publishEdit000000001';
  const editDraft = {...draft, post: postId, base: 'v1', title: 'A quieter afternoon', media: [media.id]};
  await webSetDoc(webDoc(ownerClient, `users/owner/socialIntents/${editPreviewId}`), {
    status: 'pending', kind: 'preview', issuedAt: Date.now(), payload: editDraft,
  });
  const editPreview = await waitFor(`users/owner/socialIntents/${editPreviewId}`,
    value => value?.status !== 'pending', 'story edit preview trigger');
  assert.equal(editPreview.status, 'ready');
  await webSetDoc(webDoc(ownerClient, `users/owner/socialIntents/${editPublishId}`), {
    status: 'pending', kind: 'publish', issuedAt: Date.now(),
    payload: {preview: editPreviewId, digest: editPreview.digest, audience: 'members'},
  });
  const editPublication = await waitFor(`users/owner/socialIntents/${editPublishId}`,
    value => value?.status !== 'pending', 'story edit publication trigger');
  assert.equal(editPublication.status, 'confirmed');
  const editedPost = (await db.doc(`posts/${postId}`).get()).data();
  assert.equal(editedPost.version, 'v2');
  assert.equal(editedPost.attachment, null, 'an edit without an attachment clears the Functions projection');
  assert.equal((await db.doc(`posts/${postId}/versions/v2`).get()).data().media.length, 1);
  assert.equal((await db.doc(`users/owner/v5Media/${media.id}`).get()).data().status, 'published');
  const retiredVideo = (await db.doc(`users/owner/v5Media/${video.id}`).get()).data();
  assert.equal(retiredVideo.status, 'retired');
  assert.ok(retiredVideo.expiresAt > Date.now());
  assert.equal((await mediaRead(viewerToken, `posts/${postId}/${video.id}/display`)).status, 404);
  assert.equal((await mediaRead(viewerToken, `posts/${postId}/${media.id}/display`)).status, 200);

  await db.doc(`tripMeta/${shareTripId}`).set({ownerId: 'owner', state: 'OPEN', revision: 1});
  await db.doc(`tripShareStates/${shareTripId}`).set({viewId: shareViewId, revision: 1, entries: [
    {uid: 'viewer', handle: 'theo', name: 'Theo', expires: now + 3600000,
      state: 'ACTIVE', accessRevision: 1},
  ]});
  await db.doc(`tripGrants/${shareViewId}/recipients/viewer`).set({role: 'VIEW', state: 'ACTIVE'});
  await db.doc(`users/viewer/sharedTripIndex/${shareViewId}`).set({schema: 1});
  await assertFails(webSetDoc(webDoc(viewerClient, 'users/viewer/shareIntents/denied00000000000001'), {
    status: 'pending', kind: 'revoke', issuedAt: Date.now(),
    payload: {trip: shareTripId, handle: 'theo', base: 1},
  }));
  const revokeId = 'revoke00000000000001';
  await webSetDoc(webDoc(ownerClient, `users/owner/shareIntents/${revokeId}`), {
    status: 'pending', kind: 'revoke', issuedAt: Date.now(),
    payload: {trip: shareTripId, handle: 'theo', base: 1},
  });
  const revoke = await waitFor(`users/owner/shareIntents/${revokeId}`,
    value => value?.status !== 'pending', 'share revoke trigger');
  assert.equal(revoke.status, 'confirmed');
  assert.equal((await db.doc(`tripGrants/${shareViewId}/recipients/viewer`).get()).data().state, 'REVOKED');
  assert.equal((await db.doc(`users/viewer/sharedTripIndex/${shareViewId}`).get()).exists, false);
  assert.ok((await db.doc(`tripGrants/${shareViewId}/recipients/viewer`).get()).data().expiresAt instanceof Timestamp);

  const removeStoryId = 'remove00000000000001';
  await webSetDoc(webDoc(ownerClient, `users/owner/socialIntents/${removeStoryId}`), {
    status: 'pending', kind: 'remove', issuedAt: Date.now(),
    payload: {post: postId, base: 'v2'},
  });
  const removal = await waitFor(`users/owner/socialIntents/${removeStoryId}`,
    value => value?.status !== 'pending', 'story removal trigger');
  assert.equal(removal.status, 'confirmed');
  const removedStory = await waitFor(`posts/${postId}`,
    value => value?.status === 'removed', 'story cleanup after member request');
  assert.equal(removedStory.status, 'removed');
  const retiredMedia = (await db.doc(`users/owner/v5Media/${media.id}`).get()).data();
  assert.equal(retiredMedia.status, 'retired');
  assert.ok(retiredMedia.expiresAt > Date.now());
  assert.equal((await db.doc(`users/owner/v5Media/${video.id}`).get()).data().status, 'retired');

  const expiredOperationId = 'expiry00000000000001';
  const freshOperationId = 'fresh000000000000001';
  const expiredAt = Date.now() - 8 * 24 * 60 * 60 * 1000;
  const expiredTimestamp = Timestamp.fromMillis(expiredAt);
  const retentionFixtures = [
    ['recoveryJournal', {issuedAt: expiredTimestamp}],
    ['tripOperations', {committedAt: expiredTimestamp}],
    ['editIntents', {issuedAt: expiredAt}],
    ['socialIntents', {retainedAt: expiredAt}],
    ['shareIntents', {retainedAt: expiredAt}],
    ['socialReceipts', {committedAt: expiredTimestamp}],
    ['shareReceipts', {committedAt: expiredTimestamp}],
  ];
  for (const [group, retention] of retentionFixtures) {
    await db.doc(`users/owner/${group}/${expiredOperationId}`).set({status: 'confirmed', ...retention});
  }
  await db.doc(`users/owner/socialIntents/${freshOperationId}`).set({
    status: 'confirmed', kind: 'preview', retainedAt: Date.now(), issuedAt: Date.now(),
  });
  await Promise.all([media, video].map(asset =>
    db.doc(`users/owner/v5Media/${asset.id}`).update({expiresAt: expiredAt})));
  const expiredObjects = [
    `v5/owner/${media.id}/display.webp`, `v5/owner/${media.id}/thumb.webp`,
    `v5/owner/${video.id}/display.mp4`, `v5/owner/${video.id}/thumb.webp`,
  ];
  for (const path of expiredObjects) assert.equal((await bucket.file(path).exists())[0], true);
  const retentionResult = await pruneExpiredData.run({scheduleTime: new Date().toISOString()});
  assert.deepEqual(retentionResult, {
    media: {scanned: 2, removed: 2},
    operations: {scanned: 7, deleted: 7, retired: 1},
  });
  for (const [group] of retentionFixtures) {
    assert.equal((await db.doc(`users/owner/${group}/${expiredOperationId}`).get()).exists, false);
  }
  assert.equal((await db.doc(`users/owner/retiredOperations/${expiredOperationId}`).get()).exists, true);
  assert.equal((await db.doc(`users/owner/socialIntents/${freshOperationId}`).get()).exists, true);
  assert.equal((await db.doc(`users/owner/v5Media/${media.id}`).get()).exists, false);
  assert.equal((await db.doc(`users/owner/v5Media/${video.id}`).get()).exists, false);
  for (const path of expiredObjects) assert.equal((await bucket.file(path).exists())[0], false);
  assert.deepEqual(await pruneExpiredData.run({scheduleTime: new Date().toISOString()}), {
    media: {scanned: 0, removed: 0},
    operations: {scanned: 0, deleted: 0, retired: 0},
  });

  const deleteTripId = 'delete00000000000001';
  const deleteBatch = writeBatch(ownerClient);
  deleteBatch.set(webDoc(ownerClient, `tripMeta/${tripId}`), {
    schema: 1, ownerId: 'owner', state: 'DELETION_PENDING', revision: 3,
    updatedAt: serverTimestamp(), lastOperationId: deleteTripId,
  });
  deleteBatch.set(webDoc(ownerClient, `users/owner/tripOperations/${deleteTripId}`), {
    targetId: tripId, kind: 'DELETE', revision: 3,
    issuedAt: WebTimestamp.fromMillis(Date.now()), committedAt: serverTimestamp(),
  });
  await deleteBatch.commit();
  const deletedTrip = await waitFor(`tripMeta/${tripId}`,
    value => value?.state === 'DELETED', 'trip cleanup trigger');
  assert.equal(deletedTrip.state, 'DELETED');

  await db.doc('posts/story-cleanup-smoke').set({schema: 1, status: 'published', version: 'v1', releaseId: 'r'});
  await db.doc('socialOwners/story-cleanup-smoke').set({uid: 'owner'});
  await db.doc('posts/story-cleanup-smoke').update({status: 'deletion-pending'});
  const removedSmokeStory = await waitFor('posts/story-cleanup-smoke',
    value => value?.status === 'removed', 'story cleanup trigger');
  assert.equal(removedSmokeStory.status, 'removed');

  process.stdout.write('FUNCTIONS_EMULATOR_TRIGGERS=PASS\n');
} finally {
  await rulesEnvironment.cleanup();
  await Promise.all(['owner', 'viewer', 'unverified'].map(uid => auth.deleteUser(uid).catch(() => {})));
  await deleteApp(app);
}
