import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, limit, orderBy, query, setDoc, startAfter, updateDoc, where } from 'firebase/firestore';

const projectId = `demo-tripmate-private-${randomBytes(6).toString('hex')}`;
const audience = 'demo-tripmate-foundation';
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

test('private story reads require the owning active member and the current version', async () => {
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080, rules } });
  const suffix = randomBytes(6).toString('hex');
  const owner = `owner-${suffix}`, other = `other-${suffix}`, handle = `profile-${suffix}`;
  const post = `story-${randomBytes(10).toString('hex')}`;
  const publicPost = `story-${randomBytes(10).toString('hex')}`;
  const paths = [`members/${owner}`, `members/${other}`, `profiles/${handle}`,
    `posts/${post}`, `posts/${post}/versions/v1`, `posts/${post}/versions/v2`, `socialOwners/${post}`,
    `users/${owner}/privateStoryIndex/${post}`, `posts/${publicPost}`];
  const user = uid => env.authenticatedContext(uid, { aud: audience }).firestore();
  try {
    await env.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'catalog/current'), { synthetic: true, releaseId: 'fixture' });
      await setDoc(doc(db, paths[0]), { enabled: true, profileId: handle });
      await setDoc(doc(db, paths[1]), { enabled: true, profileId: `other-${suffix}` });
      await setDoc(doc(db, paths[2]), { status: 'active', releaseId: 'fixture', name: 'Synthetic owner' });
      await setDoc(doc(db, paths[3]), { status: 'published', audience: 'private', authorId: handle, releaseId: 'fixture', version: 'v1', title: 'Private synthetic story' });
      await setDoc(doc(db, paths[4]), { title: 'Private synthetic story', body: 'Private synthetic content' });
      await setDoc(doc(db, paths[5]), { title: 'Old synthetic version' });
      await setDoc(doc(db, paths[6]), { uid: owner });
      await setDoc(doc(db, paths[7]), { schema: 1, updatedAt: 1 });
      await setDoc(doc(db, paths[8]), { status: 'published', audience: 'members', authorId: handle, releaseId: 'fixture', version: 'v1', title: 'Public synthetic story' });
    });
    const self = user(owner), stranger = user(other), anonymous = env.unauthenticatedContext().firestore();
    assert.equal((await assertSucceeds(getDocFromServer(doc(self, paths[3])))).data().audience, 'private');
    assert.equal((await assertSucceeds(getDocFromServer(doc(self, paths[6])))).data().uid, owner);
    await assertFails(getDocFromServer(doc(stranger, paths[6])));
    await assertSucceeds(getDocFromServer(doc(self, paths[4])));
    await assertFails(getDocFromServer(doc(self, paths[5])));
    for (const db of [stranger, anonymous]) {
      await assertFails(getDocFromServer(doc(db, paths[3])));
      await assertFails(getDocFromServer(doc(db, paths[4])));
    }
    // The media gateway reads both the pointer and its current version as the
    // requesting user. Check both reads again after each audience transition.
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[3]), { audience: 'members' }));
    await assertSucceeds(getDocFromServer(doc(stranger, paths[3])));
    await assertSucceeds(getDocFromServer(doc(stranger, paths[4])));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[3]), { audience: 'private' }));
    await assertFails(getDocFromServer(doc(stranger, paths[3])));
    await assertFails(getDocFromServer(doc(stranger, paths[4])));
    await assertSucceeds(getDocFromServer(doc(self, paths[4])));
    const publicFeed = query(collection(stranger, 'posts'), where('audience', '==', 'members'),
      where('status', '==', 'published'), where('releaseId', '==', 'fixture'), limit(12));
    assert.deepEqual((await assertSucceeds(getDocsFromServer(publicFeed))).docs.map(row => row.id), [publicPost]);
    await assertFails(getDocsFromServer(query(collection(self, 'posts'), where('audience', '==', 'private'), limit(12))));
    const ownerQuery = db => query(collection(db, 'posts'), where('audience', '==', 'private'),
      where('authorId', '==', handle), where('status', '==', 'published'), where('releaseId', '==', 'fixture'), limit(12));
    await assertFails(getDocsFromServer(ownerQuery(self)));
    await assertFails(getDocsFromServer(ownerQuery(stranger)));
    assert.equal((await assertSucceeds(getDocsFromServer(query(collection(self, `users/${owner}/privateStoryIndex`), limit(12))))).size, 1);
    await assertFails(getDocsFromServer(collection(self, `users/${owner}/privateStoryIndex`)));
    await assertFails(getDocsFromServer(query(collection(stranger, `users/${owner}/privateStoryIndex`), limit(12))));
    await assertFails(setDoc(doc(self, paths[7]), { schema: 1, updatedAt: 2 }));
    const extraIndex = Array.from({ length: 12 }, (_, i) => `users/${owner}/privateStoryIndex/story-${String(i).padStart(20, '0')}`);
    paths.push(...extraIndex);
    await env.withSecurityRulesDisabled(async ctx => {
      for (const [i, path] of extraIndex.entries()) await setDoc(doc(ctx.firestore(), path), { schema: 1, updatedAt: i + 2, version: 'v1' });
    });
    const indexRoot = collection(self, `users/${owner}/privateStoryIndex`);
    const firstPage = await assertSucceeds(getDocsFromServer(query(indexRoot, orderBy('updatedAt', 'desc'), limit(12))));
    assert.equal(firstPage.size, 12);
    const nextPage = await assertSucceeds(getDocsFromServer(query(indexRoot, orderBy('updatedAt', 'desc'), startAfter(firstPage.docs.at(-1)), limit(12))));
    assert.equal(nextPage.size, 1);
    assert.ok(!firstPage.docs.some(item => item.id === nextPage.docs[0].id));
    await assertFails(updateDoc(doc(self, paths[3]), { audience: 'members' }));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[6]), { uid: other }));
    await assertFails(getDocFromServer(doc(self, paths[3])));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[6]), { uid: owner }));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[0]), { enabled: false }));
    await assertFails(getDocFromServer(doc(self, paths[4])));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[0]), { enabled: true }));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[2]), { status: 'disabled' }));
    await assertFails(getDocFromServer(doc(self, paths[3])));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), paths[2]), { status: 'active' }));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), 'catalog/current'), { releaseId: 'new-fixture' }));
    await assertFails(getDocFromServer(doc(self, paths[3])));
  } finally {
    await env.withSecurityRulesDisabled(async ctx => {
      for (const path of [...paths, 'catalog/current']) await deleteDoc(doc(ctx.firestore(), path));
    });
    await env.cleanup();
  }
});
