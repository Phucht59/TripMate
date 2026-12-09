import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, limit, orderBy,
  query, serverTimestamp, setDoc, Timestamp, where, writeBatch,
} from 'firebase/firestore';

const projectId = 'demo-tripmate-foundation';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? '', /^127\.0\.0\.1:\d+$/);
assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '', /^127\.0\.0\.1:\d+$/);
assert.equal(process.env.TRIPMATE_RUN_KIND, 'canonical-ephemeral');
const [firestoreHost, firestorePort] = process.env.FIRESTORE_EMULATOR_HOST.split(':');

test('verified real users can claim a unique handle through one atomic enrollment', async () => {
  const env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: firestoreHost,
      port: Number(firestorePort),
      rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  const suffix = randomBytes(6).toString('hex');
  const owner = `registration-owner-${suffix}`;
  const rival = `registration-rival-${suffix}`;
  const reader = `registration-reader-${suffix}`;
  const facebook = `registration-facebook-${suffix}`;
  const handle = `hanh-${suffix}`;
  const readerHandle = `ngoc-${suffix}`;
  const facebookHandle = `facebook-${suffix}`;
  const memberPath = uid => `members/${uid}`;
  const profilePath = id => `profiles/${id}`;
  const directoryPath = id => `recipientDirectory/${id}`;
  const paths = [
    memberPath(owner), memberPath(rival), memberPath(reader), memberPath(facebook),
    profilePath(handle), directoryPath(handle), profilePath(readerHandle), directoryPath(readerHandle),
    profilePath(facebookHandle), directoryPath(facebookHandle), `accountDeletionRequests/${facebook}`,
    profilePath('fixture-persona'), directoryPath('fixture-persona'), 'posts/fixture-post',
  ];
  let previousCatalog;
  const account = (uid, provider = 'password', verified = true) => env.authenticatedContext(uid, {
    aud: 'tripmate-production-qa',
    email_verified: verified,
    firebase: { sign_in_provider: provider },
  }).firestore();
  const unverified = env.authenticatedContext(`unverified-${suffix}`, {
    aud: 'tripmate-production-qa',
    email_verified: false,
    firebase: { sign_in_provider: 'password' },
  }).firestore();
  const enrollment = (db, uid, handleId, displayName = 'Hạnh Trần') => {
    const batch = writeBatch(db);
    batch.set(doc(db, memberPath(uid)), {
      enabled: true, status: 'active', profileId: handleId, createdAt: serverTimestamp(),
    });
    batch.set(doc(db, profilePath(handleId)), {
      schema: 1, status: 'active', name: displayName, bio: '', userAccount: true,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, directoryPath(handleId)), {
      name: displayName, lookupName: displayName.toLowerCase(), active: true, userAccount: true,
      createdAt: serverTimestamp(),
    });
    return batch.commit();
  };

  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const current = await getDocFromServer(doc(db, 'catalog/current'));
      previousCatalog = current.exists() ? current.data() : null;
      await setDoc(doc(db, 'catalog/current'), { releaseId: 'production-test', synthetic: false });
      await setDoc(doc(db, profilePath('fixture-persona')), {
        schema: 1, releaseId: 'production-test', status: 'active', synthetic: true,
        userAccount: false, name: 'Persona giả lập', bio: '',
      });
      await setDoc(doc(db, directoryPath('fixture-persona')), {
        releaseId: 'production-test', name: 'Persona giả lập', lookupName: 'persona giả lập',
        active: true, synthetic: true, userAccount: false,
      });
      await setDoc(doc(db, 'posts/fixture-post'), {
        releaseId: 'production-test', authorId: 'fixture-persona', status: 'published',
        audience: 'members', synthetic: true, publishedAt: Timestamp.now(),
      });
    });
    await assertFails(enrollment(unverified, `unverified-${suffix}`, handle));
    const unverifiedFacebook = account(facebook, 'facebook.com', false);
    const verifiedFacebook = account(facebook, 'facebook.com');
    await assertFails(enrollment(unverifiedFacebook, facebook, facebookHandle));
    await assertSucceeds(enrollment(verifiedFacebook, facebook, facebookHandle));
    const requestPath = `accountDeletionRequests/${facebook}`;
    const deletionRequest = {status: 'requested', requestedAt: serverTimestamp()};
    await assertFails(setDoc(doc(unverifiedFacebook, requestPath), deletionRequest));
    await assertSucceeds(setDoc(doc(verifiedFacebook, requestPath), deletionRequest));
    assert.equal((await assertSucceeds(getDocFromServer(doc(verifiedFacebook, requestPath)))).data().status, 'requested');
    await assertFails(setDoc(doc(verifiedFacebook, requestPath), {status: 'complete'}));
    await assertFails(deleteDoc(doc(verifiedFacebook, requestPath)));
    await assertFails(setDoc(doc(account(owner), memberPath('someone-else')), {
      enabled: true, status: 'active', profileId: handle, createdAt: serverTimestamp(),
    }));
    await assertFails(setDoc(doc(account(owner), memberPath(owner)), {
      enabled: true, status: 'active', profileId: handle, createdAt: serverTimestamp(),
    }));
    await assertSucceeds(enrollment(account(owner), owner, handle));
    const member = await assertSucceeds(getDocFromServer(doc(account(owner), memberPath(owner))));
    assert.equal(member.data().profileId, handle);
    const profile = await assertSucceeds(getDocFromServer(doc(account(owner), profilePath(handle))));
    assert.equal(profile.data().name, 'Hạnh Trần');
    const directory = await assertSucceeds(getDocFromServer(doc(account(owner), directoryPath(handle))));
    assert.equal(directory.data().active, true);

    await assertSucceeds(enrollment(account(reader), reader, readerHandle, 'Đỗ Minh Ngọc'));
    const ownerDb = account(owner);
    const readerDb = account(reader);
    await assertFails(getDocFromServer(doc(readerDb, requestPath)));
    await assertFails(getDocFromServer(doc(ownerDb, profilePath('fixture-persona'))));
    await assertFails(getDocFromServer(doc(ownerDb, directoryPath('fixture-persona'))));
    await assertFails(getDocFromServer(doc(ownerDb, 'posts/fixture-post')));
    await assertFails(getDocsFromServer(query(
      collection(ownerDb, 'posts'),
      where('releaseId', '==', 'production-test'),
      where('status', '==', 'published'),
      where('audience', '==', 'members'),
      orderBy('publishedAt', 'desc'),
      limit(20),
    )));
    const productionFeed = await assertSucceeds(getDocsFromServer(query(
      collection(ownerDb, 'posts'),
      where('releaseId', '==', 'production-test'),
      where('status', '==', 'published'),
      where('audience', '==', 'members'),
      where('synthetic', '==', false),
      orderBy('publishedAt', 'desc'),
      limit(20),
    )));
    assert.equal(productionFeed.docs.length, 0);
    await assertFails(enrollment(account(rival), rival, 'fixture-persona', 'Trùng hồ sơ mẫu'));
    const page = await assertSucceeds(getDocsFromServer(query(
      collection(ownerDb, 'recipientDirectory'),
      where('active', '==', true),
      where('userAccount', '==', true),
      orderBy('lookupName'),
      limit(12),
    )));
    assert.ok(page.docs.some(row => row.id === handle));
    assert.ok(!page.docs.some(row => row.id === 'fixture-persona'));
    const rename = writeBatch(ownerDb);
    rename.update(doc(ownerDb, profilePath(handle)), { name: 'Hạnh Nguyễn' });
    rename.update(doc(ownerDb, directoryPath(handle)), {
      name: 'Hạnh Nguyễn', lookupName: 'hạnh nguyễn',
    });
    await assertSucceeds(rename.commit());
    const publicProfile = await assertSucceeds(
      getDocFromServer(doc(readerDb, profilePath(handle))),
    );
    assert.equal(publicProfile.data().name, 'Hạnh Nguyễn');
    const publicDirectory = await assertSucceeds(
      getDocFromServer(doc(readerDb, directoryPath(handle))),
    );
    assert.equal(publicDirectory.data().lookupName, 'hạnh nguyễn');
    await assertFails(getDocFromServer(doc(readerDb, memberPath(owner))));
    await assertFails(getDocFromServer(doc(unverified, directoryPath(handle))));

    await assertFails(enrollment(account(rival), rival, handle, 'Người khác'));
    const rivalMember = await assertSucceeds(getDocFromServer(doc(account(rival), memberPath(rival))));
    assert.equal(rivalMember.exists(), false);
  } finally {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const path of paths) await deleteDoc(doc(db, path));
      const catalog = doc(db, 'catalog/current');
      if (previousCatalog === null) await deleteDoc(catalog);
      else if (previousCatalog) await setDoc(catalog, previousCatalog);
    });
    await env.cleanup();
  }
});
