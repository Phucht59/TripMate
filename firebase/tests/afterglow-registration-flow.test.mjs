import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { cpus, platform, release, totalmem } from 'node:os';
import { join } from 'node:path';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  applyActionCode,
  confirmPasswordReset,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyPasswordResetCode,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  runTransaction,
  serverTimestamp,
  setDoc,
  setLogLevel,
  writeBatch,
} from 'firebase/firestore';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';

const evidence = process.argv[2];
const projectId = 'tripmate-production-qa';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
assert.ok(evidence, 'Pass a local evidence directory');
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.match(authHost ?? '', /^127\.0\.0\.1:\d+$/);
assert.match(firestoreHost ?? '', /^127\.0\.0\.1:\d+$/);
assert.notEqual(Number(authHost.split(':')[1]), 9099);
assert.notEqual(Number(firestoreHost.split(':')[1]), 8080);
assert.equal(process.env.TRIPMATE_RUN_KIND, 'canonical-ephemeral');
setLogLevel('error');
await mkdir(evidence, { recursive: true });

const app = initializeApp({
  apiKey: 'emulator-only-key',
  appId: '1:123456789:web:tripmate-registration-qa',
  projectId,
  authDomain: `${projectId}.firebaseapp.com`,
  messagingSenderId: '123456789',
}, `registration-${Date.now()}`);
const auth = initializeAuth(app, { persistence: inMemoryPersistence });
const firestore = getFirestore(app);
const authUrl = `http://${authHost}`;
const dbPort = Number(firestoreHost.split(':')[1]);
connectAuthEmulator(auth, authUrl, { disableWarnings: true });
connectFirestoreEmulator(firestore, '127.0.0.1', dbPort);
const admin = await initializeTestEnvironment({
  projectId,
  firestore: { host: '127.0.0.1', port: dbPort },
});
const initialPassword = 'TripMate-QA-Password-2026!';
const resetPassword = 'TripMate-QA-Password-Changed-2026!';
const releaseId = 'registration-integration';
const placeId = 'qa-quay';

const freshEmail = label => `${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@tripmate.test`;
async function latestOobCode(email, requestType) {
  const response = await fetch(`${authUrl}/emulator/v1/projects/${projectId}/oobCodes`);
  assert.equal(response.status, 200, 'Read captured Auth Emulator email action');
  const payload = await response.json();
  const code = (payload.oobCodes ?? []).find(row =>
    row.email === email && row.requestType === requestType);
  assert.ok(code?.oobCode, `Auth Emulator captured ${requestType} for ${email}`);
  return code.oobCode;
}

async function claimHandle(email, handle, displayName) {
  const credential = await createUserWithEmailAndPassword(auth, email, initialPassword);
  await sendEmailVerification(credential.user);
  const verificationCode = await latestOobCode(email, 'VERIFY_EMAIL');
  return { user: credential.user, verificationCode, handle, displayName };
}

function enrollmentBatch(uid, handle, displayName) {
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, `members/${uid}`), {
    enabled: true,
    status: 'active',
    profileId: handle,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(firestore, `profiles/${handle}`), {
    schema: 1,
    status: 'active',
    name: displayName,
    bio: '',
    userAccount: true,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(firestore, `recipientDirectory/${handle}`), {
    name: displayName,
    lookupName: displayName.toLowerCase(),
    active: true,
    userAccount: true,
    createdAt: serverTimestamp(),
  });
  return batch.commit();
}

const paths = [];
const checks = [];
const enrollmentSamplesMs = [];
const reviewTransactionSamplesMs = [];
const enrollmentOwners = [];
const reviewDocumentPath = `placeReviews/${placeId}/placeReviewEntries`;
try {
  await admin.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'catalog/current'), { releaseId, synthetic: false });
    await setDoc(doc(db, `catalogReleases/${releaseId}/places/${placeId}`), {
      name: 'Synthetic Quay', version: 'v1',
    });
  });
  paths.push('catalog/current', `catalogReleases/${releaseId}/places/${placeId}`);

  const owner = await claimHandle(freshEmail('owner'), `owner-${Date.now()}`, 'Hạnh Trần');
  enrollmentOwners.push({ uid: owner.user.uid, handle: owner.handle, email: owner.user.email });
  paths.push(`members/${owner.user.uid}`, `profiles/${owner.handle}`, `recipientDirectory/${owner.handle}`);

  await assert.rejects(enrollmentBatch(owner.user.uid, owner.handle, owner.displayName),
    error => error.code === 'permission-denied');
  await assert.rejects(setDoc(doc(firestore,
    `members/${owner.user.uid}/settings/preferences`), {
    schema: 1, timeZone: 'Asia/Tokyo', tripReminders: false,
    updatedAt: serverTimestamp(),
  }), error => error.code === 'permission-denied');
  await admin.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const path of [
      `members/${owner.user.uid}`,
      `profiles/${owner.handle}`,
      `recipientDirectory/${owner.handle}`,
      `members/${owner.user.uid}/settings/preferences`,
    ]) assert.equal((await getDoc(doc(db, path))).exists(), false);
  });
  checks.push('unverified Auth account cannot enroll or write preferences and the enrollment batch leaves no partial records');

  await applyActionCode(auth, owner.verificationCode);
  await auth.currentUser.reload();
  const verifiedClaims = await auth.currentUser.getIdTokenResult(true);
  assert.equal(verifiedClaims.claims.email_verified, true);
  assert.equal(verifiedClaims.claims.aud, projectId);
  assert.equal(verifiedClaims.claims.firebase.sign_in_provider, 'password');
  const ownerCommitStart = performance.now();
  await enrollmentBatch(owner.user.uid, owner.handle, owner.displayName);
  enrollmentSamplesMs.push(performance.now() - ownerCommitStart);
  const member = await getDoc(doc(firestore, `members/${owner.user.uid}`));
  const profile = await getDoc(doc(firestore, `profiles/${owner.handle}`));
  const directory = await getDoc(doc(firestore, `recipientDirectory/${owner.handle}`));
  assert.equal(member.data().profileId, owner.handle);
  assert.equal(profile.data().name, owner.displayName);
  assert.equal(directory.data().active, true);
  assert.equal(directory.data().userAccount, true);
  checks.push('email verification produces production-authority claims and atomically enrolls member, profile and directory');

  const preferencesPath = `members/${owner.user.uid}/settings/preferences`;
  paths.push(preferencesPath);
  const preferencesRef = doc(firestore, preferencesPath);
  const updatePreferences = changes => runTransaction(firestore, async transaction => {
    const snapshot = await transaction.get(preferencesRef);
    const current = snapshot.exists()
      ? snapshot.data()
      : {timeZone: 'Asia/Singapore', tripReminders: true};
    const next = {
      schema: 1,
      timeZone: changes.timeZone ?? current.timeZone,
      tripReminders: changes.tripReminders ?? current.tripReminders,
    };
    if (next.timeZone === current.timeZone &&
        next.tripReminders === current.tripReminders) return current;
    transaction.set(preferencesRef, {...next, updatedAt: serverTimestamp()});
    return next;
  });
  await Promise.all([
    updatePreferences({timeZone: 'Asia/Tokyo'}),
    updatePreferences({tripReminders: false}),
  ]);
  const savedPreferences = await getDoc(preferencesRef);
  assert.equal(savedPreferences.data().timeZone, 'Asia/Tokyo');
  assert.equal(savedPreferences.data().tripReminders, false);
  const savedAt = savedPreferences.data().updatedAt;
  await updatePreferences({tripReminders: false});
  assert.ok((await getDoc(preferencesRef)).data().updatedAt.isEqual(savedAt));
  await assert.rejects(setDoc(preferencesRef, {
    schema: 1, timeZone: 'Etc/UTC', tripReminders: false,
    updatedAt: serverTimestamp(),
  }),
    error => error.code === 'permission-denied');
  await assert.rejects(setDoc(preferencesRef, {
    schema: 1, timeZone: 'Asia/Tokyo', tripReminders: false,
    updatedAt: serverTimestamp(), unreviewedField: 'private',
  }),
    error => error.code === 'permission-denied');
  checks.push('verified member stores owner-private preferences; concurrent field updates do not overwrite one another and an equivalent retry leaves the revision unchanged');
  checks.push('account preference rules reject unverified writers, unsupported time zones, extra fields, and another verified member reads or writes');

  const ownedReview = doc(firestore, `${reviewDocumentPath}/${owner.handle}`);
  paths.push(`${reviewDocumentPath}/${owner.handle}`);
  const saveReview = (rating, body, expectedRevision) => runTransaction(firestore, async transaction => {
    const current = (await transaction.get(ownedReview)).data();
    if (current?.rating === rating && current?.body === body) return true;
    const currentRevision = current?.updatedAt ?? null;
    const revisionMatches = expectedRevision === null
      ? currentRevision === null
      : currentRevision?.isEqual(expectedRevision) === true;
    if (!revisionMatches) return false;
    transaction.set(ownedReview, {
      authorId: owner.handle,
      rating,
      body,
      updatedAt: serverTimestamp(),
    });
    return true;
  });
  let latestReviewRating = 5;
  let latestReviewBody = 'Good shade in the afternoon.';
  let reviewStart = performance.now();
  assert.equal(await saveReview(latestReviewRating, latestReviewBody, null), true);
  reviewTransactionSamplesMs.push(performance.now() - reviewStart);

  const invalidReview = (rating, body) => setDoc(ownedReview, {
    authorId: owner.handle, rating, body, updatedAt: serverTimestamp(),
  });
  await assert.rejects(invalidReview(6, 'Invalid score'), error => error.code === 'permission-denied');
  await assert.rejects(invalidReview(4, '   '), error => error.code === 'permission-denied');
  await assert.rejects(invalidReview(4, '🙂'.repeat(601)), error => error.code === 'permission-denied');

  for (const rating of [4, 3, 2, 1, 5, 4]) {
    const expectedRevision = (await getDoc(ownedReview)).data().updatedAt;
    latestReviewRating = rating;
    latestReviewBody = `Verified ${rating}-star review update.`;
    reviewStart = performance.now();
    assert.equal(await saveReview(latestReviewRating, latestReviewBody, expectedRevision), true);
    reviewTransactionSamplesMs.push(performance.now() - reviewStart);
  }
  const beforeRetry = (await getDoc(ownedReview)).data().updatedAt;
  assert.equal(await saveReview(latestReviewRating, latestReviewBody, beforeRetry), true);
  assert.ok((await getDoc(ownedReview)).data().updatedAt.isEqual(beforeRetry));
  checks.push('production review rules accept 1–5 stars and non-empty UTF-8-bounded comments, allow owner edits, reject invalid ratings/blank/over-limit UTF-8, and preserve revision on an equivalent retry');
  for (let sample = 1; sample < 7; sample++) {
    const account = await claimHandle(
      freshEmail(`benchmark-${sample}`),
      `enroll-${sample}-${Date.now()}`,
      `Synthetic Member ${sample}`,
    );
    enrollmentOwners.push({ uid: account.user.uid, handle: account.handle, email: account.user.email });
    paths.push(`members/${account.user.uid}`, `profiles/${account.handle}`, `recipientDirectory/${account.handle}`);
    await applyActionCode(auth, account.verificationCode);
    await auth.currentUser.reload();
    await auth.currentUser.getIdTokenResult(true);
    const commitStart = performance.now();
    await enrollmentBatch(account.user.uid, account.handle, account.displayName);
    enrollmentSamplesMs.push(performance.now() - commitStart);
  }
  await admin.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const account of enrollmentOwners) {
      assert.equal((await getDoc(doc(db, `members/${account.uid}`))).exists(), true);
      assert.equal((await getDoc(doc(db, `profiles/${account.handle}`))).exists(), true);
      assert.equal((await getDoc(doc(db, `recipientDirectory/${account.handle}`))).exists(), true);
    }
  });
  checks.push('seven verified synthetic accounts each completed one three-document enrollment batch');

  const reviewer = enrollmentOwners[1];
  await signOut(auth);
  await signInWithEmailAndPassword(auth, reviewer.email, initialPassword);
  await assert.rejects(getDoc(doc(firestore, preferencesPath)),
    error => error.code === 'permission-denied');
  await assert.rejects(setDoc(doc(firestore, preferencesPath), {
    schema: 1, timeZone: 'Asia/Singapore', tripReminders: true,
    updatedAt: serverTimestamp(),
  }), error => error.code === 'permission-denied');
  const visibleReview = await getDoc(doc(firestore, `${reviewDocumentPath}/${owner.handle}`));
  assert.equal(visibleReview.data().rating, latestReviewRating);
  assert.equal(visibleReview.data().body, latestReviewBody);
  await assert.rejects(deleteDoc(doc(firestore, `${reviewDocumentPath}/${owner.handle}`)),
    error => error.code === 'permission-denied');
  checks.push('another verified member can read the review but cannot access another member’s preferences or delete the owner entry');

  await signOut(auth);
  await signInWithEmailAndPassword(auth, owner.user.email, initialPassword);
  await deleteDoc(ownedReview);
  assert.equal((await getDoc(ownedReview)).exists(), false);
  checks.push('the review author can delete the entry and the current review read returns empty');

  const resetEmail = owner.user.email;
  await sendPasswordResetEmail(auth, resetEmail);
  const resetCode = await latestOobCode(resetEmail, 'PASSWORD_RESET');
  assert.equal(await verifyPasswordResetCode(auth, resetCode), resetEmail);
  await confirmPasswordReset(auth, resetCode, 'TripMate-QA-Password-Changed-2026!');
  await signOut(auth);
  await assert.rejects(signInWithEmailAndPassword(auth, resetEmail, initialPassword));
  await signInWithEmailAndPassword(auth, resetEmail, resetPassword);
  checks.push('password recovery uses the captured emulator action code and the new password can sign in');

  await signOut(auth);
  const rivalEmail = freshEmail('rival');
  const rival = await claimHandle(rivalEmail, owner.handle, 'Ngọc Đỗ');
  paths.push(`members/${rival.user.uid}`);
  await applyActionCode(auth, rival.verificationCode);
  await auth.currentUser.reload();
  await auth.currentUser.getIdTokenResult(true);
  await assert.rejects(enrollmentBatch(rival.user.uid, owner.handle, rival.displayName),
    error => error.code === 'permission-denied');
  await admin.withSecurityRulesDisabled(async context => {
    assert.equal((await getDoc(doc(context.firestore(), `members/${rival.user.uid}`))).exists(), false);
  });
  checks.push('a second verified user cannot claim an occupied handle or leave a partial member row');

  const summarize = values => {
    const ordered = [...values].sort((a, b) => a - b);
    const nearestRank = percentile => ordered[Math.ceil(percentile * ordered.length) - 1];
    return {
      sampleCount: values.length,
      p50: Number(nearestRank(0.50).toFixed(2)),
      p95NearestRank: Number(nearestRank(0.95).toFixed(2)),
      samples: values.map(value => Number(value.toFixed(2))),
    };
  };
  const receipt = {
    status: 'PASS',
    project: projectId,
    auth: 'Firebase Auth Emulator; verification and password-reset emails stayed in the local OOB-code inbox',
    firestore: 'isolated Firestore Emulator with productionAuthority rules and a non-demo test audience',
    workload: {
      environment: `${platform()} ${release()}; Node ${process.versions.node}; ${cpus()[0]?.model.trim() ?? 'CPU not reported'}; ${(totalmem() / 1024 ** 3).toFixed(1)} GiB RAM; loopback emulator network`,
      dataset: '7 verified successful accounts measured plus one verified duplicate-handle contender; each successful enrollment writes one member, one profile and one directory record in a single batch',
      measurements: {
        firestoreEnrollmentCommitLatencyMs: summarize(enrollmentSamplesMs),
        firestorePlaceReviewTransactionLatencyMs: summarize(reviewTransactionSamplesMs),
        logicalDocumentWritesPerSuccessfulEnrollment: 3,
        logicalReviewReadsAndWritesPerChangingTransaction: { reads: 1, writes: 1 },
        successfulEnrollmentBatches: enrollmentSamplesMs.length,
      },
    },
    checks,
    limitations: 'Local loopback latency only; seven sequential samples are a small lab workload, not production p95. No billed reads, Firestore transport bytes, document/index storage bytes, egress or cost were measured. Does not exercise the Flutter production build on an authorized HTTPS origin, external email delivery, deployed rules/indexes or the live Firebase project.',
  };
  await writeFile(join(evidence, 'receipt.json'), `${JSON.stringify(receipt, null, 2)}\n`);
} catch (error) {
  await writeFile(join(evidence, 'error.txt'), `${error.stack ?? error}\n`);
  throw error;
} finally {
  await admin.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    for (const path of paths) await deleteDoc(doc(db, path));
  }).catch(() => {});
  await admin.cleanup();
  await deleteApp(app);
}
