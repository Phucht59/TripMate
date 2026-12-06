import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, getDocsFromServer, limit, query, setDoc, where } from 'firebase/firestore';
import { processSocial } from '../publish-b09.mjs';

const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
assert.match(endpoint ?? '', /^127\.0\.0\.1:\d+$/);
assert.notEqual(endpoint, '127.0.0.1:8080', 'This test must not use the active demo emulator');
const port = Number(endpoint.split(':')[1]);
const projectId = 'demo-tripmate-foundation';
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

test('private publication, reviewed audience transitions and removal are atomic and owner-scoped', async () => {
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port, rules } });
  // The worker is explicitly connected to the isolated SDK instance above;
  // these values satisfy its local-only guard without connecting to port 8080.
  const previous = { ...process.env };
  process.env.TRIPMATE_RUN_KIND = 'canonical-ephemeral';
  process.env.GCLOUD_PROJECT = projectId;
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  const actor = uid => env.authenticatedContext(uid).firestore();
  const read = async (db, path) => (await getDocFromServer(doc(db, path))).data();
  const makeId = db => doc(collection(db, 'tripMeta')).id;
  const submit = async (uid, kind, payload) => {
    const db = actor(uid), op = makeId(db), path = `users/${uid}/socialIntents/${op}`;
    await assertSucceeds(setDoc(doc(db, path), { status: 'pending', kind, issuedAt: Date.now(), payload }));
    await env.withSecurityRulesDisabled(admin => processSocial(admin.firestore(), doc(admin.firestore(), path)));
    return { ...(await read(db, path)), op };
  };
  try {
    await env.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'members/owner'), { enabled: true, profileId: 'mira' });
      await setDoc(doc(db, 'members/other'), { enabled: true, profileId: 'theo' });
      await setDoc(doc(db, 'catalog/current'), { schema: 1, synthetic: true, releaseId: 'fixture' });
      await setDoc(doc(db, 'profiles/mira'), { status: 'active', releaseId: 'fixture', name: 'Synthetic author' });
      await setDoc(doc(db, 'profiles/theo'), { status: 'active', releaseId: 'fixture', name: 'Synthetic reader' });
    });
    const self = actor('owner'), other = actor('other');
    const draft = { post: null, base: null, title: 'Synthetic private story', body: 'Synthetic private text',
      image: null, attachment: null, trip: null, audience: 'private' };
    const preview = await submit('owner', 'preview', draft);
    assert.equal(preview.status, 'ready');
    assert.equal(preview.visible.audience, 'private');
    const savedDraft = await submit('owner', 'save-story-draft', { expected: 0, draft });
    assert.equal(savedDraft.status, 'draft-saved');
    assert.equal((await read(self, 'users/owner/storyDrafts/current')).draft.audience, 'private');
    const mismatch = await submit('owner', 'publish', { preview: preview.op, digest: preview.digest, audience: 'members' });
    assert.equal(mismatch.code, 'review-required');
    await assertFails(getDocFromServer(doc(other, `posts/${preview.target}`)));
    const first = await submit('owner', 'publish', { preview: preview.op, digest: preview.digest, audience: 'private' });
    assert.equal(first.status, 'confirmed');
    const post = `posts/${first.post}`, index = `users/owner/privateStoryIndex/${first.post}`;
    assert.equal((await read(self, post)).audience, 'private');
    assert.equal((await read(self, post)).summary, 'Synthetic private text');
    assert.equal((await read(self, index)).version, 'v1');
    await assertFails(getDocFromServer(doc(other, post)));
    await assertFails(getDocFromServer(doc(other, `${post}/versions/v1`)));
    const feed = query(collection(other, 'posts'), where('releaseId', '==', 'fixture'),
      where('status', '==', 'published'), where('audience', '==', 'members'), limit(12));
    assert.equal((await assertSucceeds(getDocsFromServer(feed))).size, 0);
    const publicPreview = await submit('owner', 'preview', { ...draft, body: '🧭'.repeat(200), post: first.post, base: 'v1', audience: 'members' });
    assert.equal(publicPreview.status, 'ready');
    const stalePreview = await submit('owner', 'preview', { ...draft, post: first.post, base: 'v1', audience: 'private' });
    const madePublic = await submit('owner', 'publish', { preview: publicPreview.op, digest: publicPreview.digest, audience: 'members' });
    assert.equal(madePublic.status, 'confirmed');
    assert.equal((await assertSucceeds(getDocFromServer(doc(other, post)))).data().audience, 'members');
    assert.equal((await read(other, post)).summary, '🧭'.repeat(180) + '…');
    assert.equal(await read(self, index), undefined);
    const stalePublish = await submit('owner', 'publish', { preview: stalePreview.op, digest: stalePreview.digest, audience: 'private' });
    assert.equal(stalePublish.code, 'conflict');
    assert.equal((await read(other, post)).audience, 'members');
    const privateAgain = await submit('owner', 'preview', { ...draft, post: first.post, base: 'v2' });
    const madePrivate = await submit('owner', 'publish', { preview: privateAgain.op, digest: privateAgain.digest, audience: 'private' });
    assert.equal(madePrivate.status, 'confirmed');
    assert.equal((await read(self, index)).version, 'v3');
    await assertFails(getDocFromServer(doc(other, post)));
    const removed = await submit('owner', 'remove', { post: first.post, base: 'v3' });
    assert.equal(removed.status, 'confirmed');
    assert.equal(await read(self, index), undefined);
    await assertFails(getDocFromServer(doc(self, post)));
  } finally {
    for (const key of ['TRIPMATE_RUN_KIND', 'GCLOUD_PROJECT', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
      if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
    }
    await env.cleanup();
  }
});
