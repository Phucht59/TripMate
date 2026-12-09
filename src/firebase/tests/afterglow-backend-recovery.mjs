import assert from 'node:assert/strict';
import {getApps as getAdminApps, initializeApp as initializeAdminApp,
  deleteApp as deleteAdminApp} from 'firebase-admin/app';
import {getAuth as getAdminAuth} from 'firebase-admin/auth';
import {getFirestore as getAdminFirestore} from 'firebase-admin/firestore';
import {getStorage as getAdminStorage} from 'firebase-admin/storage';
import {initializeApp as initializeWebApp, deleteApp as deleteWebApp} from 'firebase/app';
import {connectAuthEmulator, getAuth, signInWithEmailAndPassword,
  signOut} from 'firebase/auth';
import {connectFirestoreEmulator, doc, getDocFromServer, onSnapshot,
  getFirestore} from 'firebase/firestore';
import {connectStorageEmulator, getBytes, getStorage, ref} from 'firebase/storage';

const projectId = 'demo-tripmate-backend-recovery';
const hosts = {
  auth: '127.0.0.1:19819',
  firestore: '127.0.0.1:19820',
  storage: '127.0.0.1:19821',
};
for (const [key, value] of Object.entries({
  GCLOUD_PROJECT: projectId,
  FIREBASE_AUTH_EMULATOR_HOST: hosts.auth,
  FIRESTORE_EMULATOR_HOST: hosts.firestore,
  FIREBASE_STORAGE_EMULATOR_HOST: hosts.storage,
})) assert.equal(process.env[key], value, `${key} must point to the isolated emulator`);

const password = 'TripMateRecoveryOnly-2026!';
const emailFor = uid => `${uid}@tripmate.test`;
const privateDraftPath = 'users/recovery-owner/storyDrafts/current';
const objectPath = `v5/recovery-owner/${'a'.repeat(64)}/thumb.webp`;
const objectBytes = Buffer.from('synthetic-private-storage-recovery-v1');
const bucketName = `${projectId}.appspot.com`;
const action = process.argv[2];
assert.ok(['seed', 'verify'].includes(action), 'Use seed or verify');

const adminApp = getAdminApps().find(app => app.name === 'backend-recovery-admin') ??
  initializeAdminApp({projectId, storageBucket: bucketName}, 'backend-recovery-admin');
const adminAuth = getAdminAuth(adminApp);
const adminDb = getAdminFirestore(adminApp);
const bucket = getAdminStorage(adminApp).bucket(bucketName);

const webApp = initializeWebApp({
  apiKey: 'emulator-only',
  authDomain: 'localhost',
  projectId,
  storageBucket: bucketName,
}, 'backend-recovery-web');
const webAuth = getAuth(webApp);
const webDb = getFirestore(webApp);
const webStorage = getStorage(webApp);
connectAuthEmulator(webAuth, `http://${hosts.auth}`, {disableWarnings: true});
connectFirestoreEmulator(webDb, '127.0.0.1', 19820);
connectStorageEmulator(webStorage, '127.0.0.1', 19821);

async function seed() {
  for (const uid of ['recovery-owner', 'recovery-viewer']) {
    await adminAuth.createUser({uid, email: emailFor(uid), password, emailVerified: true});
    await adminDb.doc(`members/${uid}`).set({
      enabled: true, status: 'active', profileId: uid, sandboxSynthetic: false,
    });
    await adminDb.doc(`profiles/${uid}`).set({
      schema: 1, status: 'active', name: uid, releaseId: 'recovery-v5',
      userAccount: true, synthetic: false,
    });
  }
  await adminDb.doc(privateDraftPath).set({
    revision: 3,
    draft: {post: null, base: null, title: 'Synthetic recovery draft'},
    mediaPreviews: [],
  });
  await bucket.file(objectPath).save(objectBytes, {
    resumable: false,
    metadata: {
      contentType: 'image/webp',
      metadata: {ownerId: 'recovery-owner', status: 'ready'},
    },
  });
  console.log(JSON.stringify({action, users: 2, privateDocuments: 1, storageObjects: 1}));
}

async function signIn(uid) {
  const credential = await signInWithEmailAndPassword(webAuth, emailFor(uid), password);
  const token = await credential.user.getIdTokenResult(true);
  assert.equal(credential.user.emailVerified, true);
  assert.equal(token.claims.email_verified, true);
  return credential.user;
}

async function expectDenied(operation, code) {
  await assert.rejects(operation(), error => error.code === code,
    `Expected ${code} after restore`);
}

function watchForMemberRevocation() {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error('Membership listener did not close after access was disabled'));
    }, 8000);
    unsubscribe = onSnapshot(doc(webDb, 'members/recovery-owner'), () => {}, error => {
      clearTimeout(timeout);
      unsubscribe();
      resolve(error);
    });
  });
}

async function verify() {
  const ownerRecord = await adminAuth.getUser('recovery-owner');
  assert.equal(ownerRecord.emailVerified, true);
  const file = bucket.file(objectPath);
  const [adminBytes] = await file.download();
  assert.deepEqual(adminBytes, objectBytes);
  const [metadata] = await file.getMetadata();
  assert.equal(metadata.metadata.ownerId, 'recovery-owner');

  await signIn('recovery-owner');
  const ownDraft = await getDocFromServer(doc(webDb, privateDraftPath));
  assert.equal(ownDraft.data()?.revision, 3);
  await expectDenied(() => getBytes(ref(webStorage, objectPath)), 'storage/unauthorized');

  await signOut(webAuth);
  await signIn('recovery-viewer');
  await expectDenied(() => getDocFromServer(doc(webDb, privateDraftPath)), 'permission-denied');
  await expectDenied(() => getBytes(ref(webStorage, objectPath)), 'storage/unauthorized');

  await signOut(webAuth);
  await signIn('recovery-owner');
  const membershipDenied = watchForMemberRevocation();
  await adminDb.doc('members/recovery-owner').update({enabled: false, status: 'disabling'});
  const revocationError = await membershipDenied;
  assert.equal(revocationError.code, 'permission-denied');

  await signOut(webAuth);
  await Promise.all([
    adminAuth.deleteUser('recovery-owner'),
    adminAuth.deleteUser('recovery-viewer'),
    adminDb.doc('members/recovery-owner').delete(),
    adminDb.doc('members/recovery-viewer').delete(),
    adminDb.doc('profiles/recovery-owner').delete(),
    adminDb.doc('profiles/recovery-viewer').delete(),
    adminDb.doc(privateDraftPath).delete(),
    file.delete({ignoreNotFound: true}),
  ]);
  console.log(JSON.stringify({
    action,
    restored: {auth: true, firestore: true, storage: true},
    verifiedOwnerSignIn: true,
    privateDraftOwnerOnly: true,
    directStorageReadDenied: true,
    liveMembershipRevocationDenied: true,
  }));
  console.log('BACKEND_RECOVERY=PASS');
}

try {
  if (action === 'seed') await seed();
  else await verify();
} finally {
  await Promise.allSettled([deleteWebApp(webApp), deleteAdminApp(adminApp)]);
}
