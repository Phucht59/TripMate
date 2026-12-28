import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';

// Avoid silently skipping integration suites if a runner is misconfigured.
const project='demo-tripmate-foundation';
assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,project);
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert(usesFirebaseEmulators());
const {auth,db,projectId}=getFirebaseAdmin();
assert.equal(projectId,project);
try{
  await Promise.all([auth.listUsers(1),db.doc('beta2Demo/seed').get()]);
  console.log('Verified isolated Auth and Firestore emulators.');
}finally{
  await db.terminate();
}
