import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, getDocsFromServer, limit, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { checkPublishingEnvironment } from '../../publish-b09.mjs';

export async function stageFollowingWindow() {
  checkPublishingEnvironment();
  const env = await initializeTestEnvironment({
    projectId: 'demo-tripmate-foundation',
    firestore: { host: '127.0.0.1', port: 8080 },
  });
  const suffix = randomBytes(6).toString('hex');
  const added = [];
  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const candidates = await getDocsFromServer(query(collection(db, 'members'),
        where('profileId', '==', 'theo'), where('enabled', '==', true), limit(2)));
      assert.equal(candidates.size, 1, 'Use the dedicated Theo fixture account');
      const following = collection(db, 'users', candidates.docs[0].id, 'followingProfiles');
      assert.equal((await getDocsFromServer(query(following, limit(1)))).size, 0, 'Start the wide-feed test with an empty fixture follow list');
      const releaseId = (await getDocFromServer(doc(db, 'catalog/current'))).data().releaseId;
      const batch = writeBatch(db);
      // These handles represent retained relationships to authors with no posts in this release.
      for (let i = 0; i < 12; i++) {
        const target = `qa-follow-${suffix}-${i}`;
        const ref = doc(following, target);
        added.push(ref.path);
        batch.set(ref, { target, followedAt: serverTimestamp() });
        const post = doc(db, 'posts', `qa-unfollowed-${suffix}-${i}`);
        added.push(post.path);
        batch.set(post, {
          title: `Fixture sparse-window story ${suffix} ${i}`, releaseId, authorId: 'jun', authorName: 'Jun Lark',
          publishedAt: serverTimestamp(), status: 'published', audience: 'members', synthetic: true, version: 'v1',
        });
      }
      await batch.commit();
    });
  } catch (error) {
    await env.cleanup();
    throw error;
  }
  return async () => {
    try {
      await env.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const batch = writeBatch(db);
        for (const path of added) batch.delete(doc(db, path));
        await batch.commit();
      });
    } finally {
      await env.cleanup();
    }
  };
}
