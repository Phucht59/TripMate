import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDocFromServer, setDoc } from 'firebase/firestore';

assert.equal(process.env.GCLOUD_PROJECT, 'demo-tripmate-foundation');
assert.equal(process.env.TRIPMATE_RUN_KIND, 'canonical-ephemeral');
const firestoreEndpoint = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? '');
const authEndpoint = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '');
assert.ok(firestoreEndpoint, 'Firestore emulator must use a loopback port');
assert.ok(authEndpoint, 'Auth emulator must use a loopback port');
const env = await initializeTestEnvironment({
  projectId: 'demo-tripmate-foundation',
  firestore: {
    host: '127.0.0.1',
    port: Number(firestoreEndpoint[1]),
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
  },
});
let previous;
try {
  await env.withSecurityRulesDisabled(async context => {
    const current = await getDocFromServer(doc(context.firestore(), 'catalog/current'));
    previous = current.exists() ? current.data() : null;
    if (previous === null) {
      await setDoc(doc(context.firestore(), 'catalog/current'), {
        schema: 1,
        synthetic: true,
        releaseId: 'account-lifecycle-test',
        digest: 'fixture',
        sources: {},
      });
    }
  });
  const result = spawnSync(process.execPath, [
    '--test', '--test-concurrency=1',
    fileURLToPath(new URL('./afterglow-discussion.test.mjs', import.meta.url)),
    fileURLToPath(new URL('./afterglow-inbox.test.mjs', import.meta.url)),
  ], { cwd: process.cwd(), env: process.env, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await env.withSecurityRulesDisabled(async context => {
    const ref = doc(context.firestore(), 'catalog/current');
    if (previous === null) await deleteDoc(ref);
    else if (previous !== undefined) await setDoc(ref, previous);
  });
  await env.cleanup();
}
