import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collectionGroup, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { checkPublishingEnvironment } from '../publish-b09.mjs';
import { cleanExpiredMedia } from './retention.mjs';
import { readImage, removeImage, storeImage } from './storage.mjs';

test('dry run preserves renditions, cleanup removes expired objects, and retry keeps later objects', {
  skip: !process.env.TRIPMATE_TEST_MEDIA_RETENTION,
}, async () => {
  checkPublishingEnvironment();
  const env = await initializeTestEnvironment({
    projectId: 'demo-tripmate-foundation',
    firestore: { host: '127.0.0.1', port: 8080 },
  });
  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const uid = `qaAfterglowMedia${randomBytes(6).toString('hex')}`;
      const expired = randomBytes(32).toString('hex');
      const later = randomBytes(32).toString('hex');
      const clock = 1;
      // Guard the active fixture dataset before invoking the collection-group job.
      assert.equal((await getDocs(query(collectionGroup(db, 'v5Media'), where('expiresAt', '<=', clock)))).size, 0);
      const documents = [expired, later].map(id => doc(db, 'users', uid, 'v5Media', id));
      try {
        for (const [index, id] of [expired, later].entries()) {
          await storeImage(uid, { id, thumb: Buffer.from('test-thumb'), display: Buffer.from('test-display') });
          await setDoc(documents[index], { status: 'ready', expiresAt: clock + index });
        }
        assert.deepEqual(await cleanExpiredMedia(db, { now: clock }), { dryRun: true, matched: 1, removed: 0 });
        assert.equal((await readImage(uid, expired, 'thumb')).toString(), 'test-thumb');
        assert.deepEqual(await cleanExpiredMedia(db, { now: clock, dryRun: false }), { dryRun: false, matched: 1, removed: 1 });
        await assert.rejects(readImage(uid, expired, 'thumb'), /unavailable/);
        await assert.rejects(readImage(uid, expired, 'display'), /unavailable/);
        assert.deepEqual(await cleanExpiredMedia(db, { now: clock, dryRun: false }), { dryRun: false, matched: 0, removed: 0 });
        assert.equal((await readImage(uid, later, 'display')).toString(), 'test-display');
      } finally {
        await Promise.all([expired, later].map(id => removeImage(uid, id)));
        await Promise.all(documents.map(document => deleteDoc(document)));
      }
    });
  } finally {
    await env.cleanup();
  }
});
