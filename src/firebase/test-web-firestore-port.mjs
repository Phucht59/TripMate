import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {doc, getDocFromServer, setDoc, Timestamp} from 'firebase/firestore';
import {editDigest} from './plan-b06.mjs';
import {processEdit} from './editor-b06.mjs';

const projectId = 'demo-tripmate-functions';
if (process.env.GCLOUD_PROJECT !== projectId ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8280' ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9399') {
  throw new Error('This compatibility check requires the isolated local Auth and Firestore Emulators.');
}

const environment = await initializeTestEnvironment({
  projectId,
  firestore: {
    host: '127.0.0.1', port: 8280,
    rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'),
  },
});

try {
  const tripId = 'TripWeb0000000000001';
  const operationId = 'edit0000000000000002';
  const now = Date.now();
  const changes = [{type: 'set-trip-details', title: 'Web adapter', description: 'Rules test SDK'}];
  await environment.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'members', 'owner'), {enabled: true});
    await setDoc(doc(db, 'tripMeta', tripId), {
      schema: 1, ownerId: 'owner', state: 'OPEN', title: 'Fixture plan', revision: 1,
      zone: 'Asia/Singapore', startDay: Math.floor(Date.UTC(2026, 11, 1) / 86400000),
      destinationId: 'singapore', destinationName: 'Singapore', origin: null,
      lastOperationId: '', createOperationId: '', createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'tripPlans', tripId), {
      schema: 1, tripId, days: [{label: 'Day 1', stops: []}],
    });
    await setDoc(doc(db, 'users', 'owner', 'editIntents', operationId), {
      status: 'pending', tripId, base: 1, issuedAt: now, digest: editDigest(changes), changes,
    });
    assert.equal(await processEdit(db, doc(db, 'users', 'owner', 'editIntents', operationId)), 'confirmed');
    assert.equal((await getDocFromServer(doc(db, 'tripMeta', tripId))).data().title, 'Web adapter');
    assert.equal((await getDocFromServer(doc(db, 'users', 'owner', 'editIntents', operationId))).data().status, 'confirmed');
  });

  process.stdout.write('WEB_FIRESTORE_PORT=PASS\n');
} finally {
  await environment.cleanup();
}
