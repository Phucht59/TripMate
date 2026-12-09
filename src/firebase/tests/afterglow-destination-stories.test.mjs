import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDocFromServer, setDoc, updateDoc } from 'firebase/firestore';

const projectId = 'demo-tripmate-foundation';
const firestoreMatch = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? '');
const authMatch = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '');
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.ok(firestoreMatch && Number(firestoreMatch[1]) > 0 && Number(firestoreMatch[1]) <= 65535);
assert.ok(authMatch && Number(authMatch[1]) > 0 && Number(authMatch[1]) <= 65535);
assert.ok(['interactive-demo', 'canonical-ephemeral'].includes(process.env.TRIPMATE_RUN_KIND));

test('destination story versions require a current published post and active author', async () => {
  const env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: Number(firestoreMatch[1]), rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
  const suffix = randomBytes(6).toString('hex');
  const author = `destination-author-${suffix}`;
  const viewer = `destination-viewer-${suffix}`;
  const post = `destination-post-${suffix}`;
  const releaseId = `destination-release-${suffix}`;
  let previousCatalog;
  let catalogExisted = false;
  const paths = [`members/${author}`, `members/${viewer}`, `profiles/${author}`, `profiles/${viewer}`,
    `posts/${post}/versions/v1`, `posts/${post}/versions/v2`, `posts/${post}`];
  const member = env.authenticatedContext(viewer, { aud: projectId }).firestore();
  const stranger = env.authenticatedContext(`destination-stranger-${suffix}`, { aud: projectId }).firestore();
  const version = (db, value) => doc(db, `posts/${post}/versions/${value}`);
  try {
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      const pointerRef = doc(admin, 'catalog/current');
      const pointer = await getDocFromServer(pointerRef);
      catalogExisted = pointer.exists();
      previousCatalog = pointer.data();
      await setDoc(pointerRef, { schema: 1, synthetic: true, releaseId, sources: {} });
      for (const id of [author, viewer]) {
        await setDoc(doc(admin, `members/${id}`), { enabled: true, profileId: id });
        await setDoc(doc(admin, `profiles/${id}`), { status: 'active', releaseId, name: id });
      }
      await setDoc(doc(admin, `posts/${post}`), {
        status: 'published', audience: 'members', releaseId, authorId: author, version: 'v1',
        attachment: { kind: 'place', id: 'stb-1001', version: '' },
      });
      await setDoc(version(admin, 'v1'), { title: 'Synthetic destination story', attachment: { kind: 'place', id: 'stb-1001', version: '' } });
      await setDoc(version(admin, 'v2'), { title: 'Revised synthetic destination story' });
    });
    assert.deepEqual((await assertSucceeds(getDocFromServer(doc(member, `posts/${post}`)))).data().attachment,
      { kind: 'place', id: 'stb-1001', version: '' });
    await assertFails(getDocFromServer(doc(stranger, `posts/${post}`)));
    await assertSucceeds(getDocFromServer(version(member, 'v1')));
    await assertFails(getDocFromServer(version(stranger, 'v1')));
    await env.withSecurityRulesDisabled(async context => updateDoc(doc(context.firestore(), `posts/${post}`), {
      version: 'v2', attachment: null,
    }));
    assert.equal((await assertSucceeds(getDocFromServer(doc(member, `posts/${post}`)))).data().attachment, null);
    await assertFails(getDocFromServer(version(member, 'v1')));
    await assertSucceeds(getDocFromServer(version(member, 'v2')));
    await env.withSecurityRulesDisabled(async context => updateDoc(doc(context.firestore(), `posts/${post}`), { status: 'removed' }));
    await assertFails(getDocFromServer(version(member, 'v2')));
    await env.withSecurityRulesDisabled(async context => {
      await updateDoc(doc(context.firestore(), `posts/${post}`), { status: 'published' });
      await updateDoc(doc(context.firestore(), `profiles/${author}`), { status: 'disabled' });
    });
    await assertFails(getDocFromServer(doc(member, `posts/${post}`)));
    await assertFails(getDocFromServer(version(member, 'v2')));
  } finally {
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      for (const path of paths) await deleteDoc(doc(admin, path));
      if (catalogExisted) await setDoc(doc(admin, 'catalog/current'), previousCatalog);
      else await deleteDoc(doc(admin, 'catalog/current'));
    });
    await env.cleanup();
  }
});
