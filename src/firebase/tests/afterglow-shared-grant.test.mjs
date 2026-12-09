import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, setDoc, Timestamp, updateDoc } from 'firebase/firestore';

// A separate emulator project prevents rule installation or cleanup from
// changing the user's running demo. All written paths are test-specific.
const projectId = `demo-tripmate-grant-${randomBytes(6).toString('hex')}`;
const audience = 'demo-tripmate-foundation';
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

test('only the current authorized recipient can read their own grant and expiry', async () => {
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080, rules } });
  const suffix = randomBytes(5).toString('hex');
  const view = randomBytes(10).toString('hex');
  const trip = randomBytes(10).toString('hex');
  const viewer = `viewer-${suffix}`, other = `other-${suffix}`, owner = `owner-${suffix}`;
  const paths = [`members/${viewer}`, `members/${other}`, `members/${owner}`, `tripMeta/${trip}`,
    `tripShareBindings/${view}`, `tripShareViews/${view}`, `tripGrants/${view}/recipients/${viewer}`,
    `tripGrants/${view}/recipients/${other}`];
  const auth = uid => env.authenticatedContext(uid, { aud: audience }).firestore();
  const grantPath = paths[6];
  const expiry = Timestamp.fromMillis(Date.now() + 600000);
  try {
    await env.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'catalog/current'), { synthetic: true, releaseId: 'fixture', digest: 'fixture' });
      for (const uid of [viewer, other, owner]) await setDoc(doc(db, `members/${uid}`), { enabled: true });
      await setDoc(doc(db, `tripMeta/${trip}`), { ownerId: owner, state: 'OPEN', revision: 1 });
      await setDoc(doc(db, `tripShareBindings/${view}`), { trip });
      await setDoc(doc(db, `tripShareViews/${view}`), { schema: 1, revision: 1, releaseId: 'fixture', policyDigest: 'fixture' });
      await setDoc(doc(db, grantPath), { role: 'VIEW', state: 'ACTIVE', accessRevision: 2, expiresAt: expiry });
      await setDoc(doc(db, paths[7]), { role: 'VIEW', state: 'ACTIVE', accessRevision: 1, expiresAt: null });
    });
    const self = auth(viewer), stranger = auth(other);
    const snapshot = await assertSucceeds(getDocFromServer(doc(self, grantPath)));
    assert.equal(snapshot.data().expiresAt.toMillis(), expiry.toMillis());
    await assertFails(getDocFromServer(doc(stranger, grantPath)));
    await assertFails(getDocFromServer(doc(env.unauthenticatedContext().firestore(), grantPath)));
    await assertFails(getDocsFromServer(collection(self, `tripGrants/${view}/recipients`)));
    await assertFails(updateDoc(doc(self, grantPath), { expiresAt: null }));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), grantPath), { state: 'REVOKED' }));
    await assertFails(getDocFromServer(doc(self, grantPath)));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), grantPath), { state: 'ACTIVE', expiresAt: Timestamp.fromMillis(Date.now() - 1000) }));
    await assertFails(getDocFromServer(doc(self, grantPath)));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), grantPath), { expiresAt: null }));
    await assertSucceeds(getDocFromServer(doc(self, grantPath)));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${viewer}`), { enabled: false }));
    await assertFails(getDocFromServer(doc(self, grantPath)));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${viewer}`), { enabled: true }));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${owner}`), { enabled: false }));
    await assertFails(getDocFromServer(doc(self, grantPath)));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${owner}`), { enabled: true }));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `tripShareViews/${view}`), { revision: 2 }));
    await assertFails(getDocFromServer(doc(self, grantPath)));
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `tripShareViews/${view}`), { revision: 1, policyDigest: 'stale' }));
    await assertFails(getDocFromServer(doc(self, grantPath)));
    await env.withSecurityRulesDisabled(ctx => deleteDoc(doc(ctx.firestore(), `tripShareViews/${view}`)));
    await assertFails(getDocFromServer(doc(self, grantPath)));
  } finally {
    await env.withSecurityRulesDisabled(async ctx => {
      for (const path of [...paths, 'catalog/current']) await deleteDoc(doc(ctx.firestore(), path));
    });
    await env.cleanup();
  }
});
