import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, limit,
  orderBy, query, serverTimestamp, setDoc, startAfter, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { disableFixtureAccount } from '../privacy-b12.mjs';

const projectId = 'demo-tripmate-foundation';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
const firestoreEndpoint = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? '');
assert.ok(firestoreEndpoint, 'Firestore emulator must use a loopback port');
assert.ok(['interactive-demo', 'canonical-ephemeral'].includes(process.env.TRIPMATE_RUN_KIND));

test('Inbox commits the thread and message together and restricts reads to active participants', async () => {
  const env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: Number(firestoreEndpoint[1]),
      rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  const suffix = randomBytes(6).toString('hex');
  const profiles = ['writer', 'reader', 'bystander'].map(role => `v5-${role}-${suffix}`);
  const [sender, recipient, outsider] = profiles;
  const participants = [sender, recipient].sort();
  const thread = participants.join('~');
  const id = randomBytes(10).toString('hex');
  const postId = `v5-message-post-${suffix}`;
  const client = profile => env.authenticatedContext(profile, { aud: projectId }).firestore();
  const parent = db => doc(db, 'directThreads', thread);
  const messages = db => collection(parent(db), 'directMessages');
  const entry = db => doc(messages(db), id);
  const readMarker = db => doc(db, 'users', recipient, 'directThreadReads', thread);
  const a = client(sender);
  const b = client(recipient);
  const c = client(outsider);
  const header = { participants, updatedAt: serverTimestamp(), lastAuthor: sender, lastMessageId: id };
  const message = { authorId: sender, body: 'Meet at the gallery?', postId, createdAt: serverTimestamp() };

  try {
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      const catalog = await getDocFromServer(doc(admin, 'catalog/current'));
      assert.ok(catalog.exists(), 'Seed the local catalog first');
      const { releaseId } = catalog.data();
      for (const profile of profiles) {
        await setDoc(doc(admin, 'members', profile), { enabled: true, profileId: profile });
        await setDoc(doc(admin, 'profiles', profile), { status: 'active', releaseId, name: profile });
      }
      await setDoc(doc(admin, 'posts', postId), { status: 'published', releaseId, audience: 'members', authorId: sender });
    });
    await assertSucceeds(getDocFromServer(parent(a)));
    await assertFails(setDoc(parent(a), header));
    await assertFails(setDoc(entry(a), message));
    const batch = writeBatch(a);
    batch.set(parent(a), header);
    batch.set(entry(a), message);
    await assertSucceeds(batch.commit());
    const index = query(collection(b, 'directThreads'),
      where('participants', 'array-contains', recipient), orderBy('updatedAt', 'desc'), limit(12));
    assert.ok((await assertSucceeds(getDocsFromServer(index))).docs.some(doc => doc.id === thread));
    const incoming = await assertSucceeds(getDocsFromServer(query(messages(b), limit(12))));
    assert.equal(incoming.size, 1);
    await assertSucceeds(setDoc(readMarker(b), { messageId: id, seenAt: incoming.docs[0].data().createdAt }));
    await assertFails(getDocFromServer(readMarker(a)));
    await assertFails(getDocFromServer(entry(c)));
    await assertFails(getDocsFromServer(messages(b)));
    await assertFails(updateDoc(entry(a), { body: 'Rewrite' }));
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      await updateDoc(doc(admin, 'members', recipient), { status: 'disabling' });
    });
    await assertFails(getDocFromServer(entry(b)));
    await env.withSecurityRulesDisabled(async context => {
      await updateDoc(doc(context.firestore(), 'profiles', recipient), { freezePublication: true });
    });
    await assertFails(getDocFromServer(entry(a)));
  } finally {
    await env.withSecurityRulesDisabled(async context => {
      const admin = context.firestore();
      await deleteDoc(entry(admin));
      await deleteDoc(parent(admin));
      await deleteDoc(readMarker(admin));
      await deleteDoc(doc(admin, 'posts', postId));
      for (const profile of profiles) {
        await deleteDoc(doc(admin, 'members', profile));
        await deleteDoc(doc(admin, 'profiles', profile));
      }
    });
    await env.cleanup();
  }
});

test('recipient search returns a bounded public projection and keeps verified names in sync', async () => {
  const env = await initializeTestEnvironment({ projectId, firestore: {
    host: '127.0.0.1', port: Number(firestoreEndpoint[1]), rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
  } });
  const id = `v5-name-${randomBytes(5).toString('hex')}`;
  const first = `${id}-owner`;
  const second = `${id}-reader`;
  const name = `Đỗ Minh ${id}`;
  const pageName = `Trần ${id}`;
  const equalNames = Array.from({ length: 14 }, (_, index) => `${id}-page-${String(index).padStart(2, '0')}`);
  const member = handle => env.authenticatedContext(handle, { aud: projectId }).firestore();
  const profile = (db, handle) => doc(db, 'profiles', handle);
  const row = (db, handle) => doc(db, 'recipientDirectory', handle);
  let release;
  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      release = (await getDocFromServer(doc(db, 'catalog/current'))).data().releaseId;
      for (const handle of [first, second]) {
        await setDoc(doc(db, 'members', handle), { enabled: true, profileId: handle });
        await setDoc(profile(db, handle), { releaseId: release, status: 'active', name, bio: 'Public profile details' });
        await setDoc(row(db, handle), { releaseId: release, name, lookupName: name.toLowerCase(), active: true });
      }
      const batch = writeBatch(db);
      for (const handle of equalNames) {
        batch.set(profile(db, handle), { releaseId: release, status: 'active', name: pageName });
        batch.set(row(db, handle), { releaseId: release, name: pageName, lookupName: pageName.toLowerCase(), active: true });
      }
      await batch.commit();
    });
    const results = (db, count, prefix = name.toLowerCase()) => query(collection(db, 'recipientDirectory'),
      where('active', '==', true), orderBy('lookupName'),
      where('lookupName', '>=', prefix), where('lookupName', '<', prefix + '\uf8ff'), limit(count));
    const a = member(first);
    const b = member(second);
    const entries = await assertSucceeds(getDocsFromServer(results(b, 12)));
    assert.equal(entries.size, 2);
    assert.deepEqual(Object.keys(entries.docs[0].data()).sort(), ['active', 'lookupName', 'name', 'releaseId']);
    await assertFails(getDocsFromServer(results(env.unauthenticatedContext().firestore(), 12)));
    await assertFails(getDocsFromServer(results(b, 13)));
    await assertFails(getDocsFromServer(query(collection(b, 'recipientDirectory'), limit(12))));
    await assertFails(getDocsFromServer(query(collection(b, 'profiles'), limit(12))));
    const firstPageQuery = results(b, 12, pageName.toLowerCase());
    const pageOne = await assertSucceeds(getDocsFromServer(firstPageQuery));
    const pageTwo = await assertSucceeds(getDocsFromServer(query(firstPageQuery, startAfter(pageOne.docs.at(-1)))));
    assert.equal(pageOne.size, 12);
    assert.deepEqual([...pageOne.docs, ...pageTwo.docs].map(entry => entry.id), equalNames);
    const renamed = `Nguyễn Mai ${id}`;
    await assertFails(updateDoc(profile(a, first), { name: renamed }));
    await assertFails(updateDoc(row(b, first), { name: renamed, lookupName: renamed.toLowerCase() }));
    const batch = writeBatch(a);
    batch.update(profile(a, first), { name: renamed });
    batch.update(row(a, first), { name: renamed, lookupName: renamed.toLowerCase() });
    await assertSucceeds(batch.commit());
    assert.equal((await getDocsFromServer(results(b, 12))).size, 1);
    assert.equal((await getDocsFromServer(results(b, 12, renamed.toLowerCase()))).size, 1);
    await env.withSecurityRulesDisabled(async context => {
      assert.equal(await disableFixtureAccount(context.firestore(), first), 'suppressed');
    });
    assert.equal((await getDocsFromServer(results(b, 12, renamed.toLowerCase()))).size, 0);
  } finally {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const handle of [first, second]) {
        await deleteDoc(row(db, handle));
        await deleteDoc(profile(db, handle));
        await deleteDoc(doc(db, 'members', handle));
      }
      const batch = writeBatch(db);
      for (const handle of equalNames) {
        batch.delete(row(db, handle));
        batch.delete(profile(db, handle));
      }
      await batch.commit();
    });
    await env.cleanup();
  }
});
