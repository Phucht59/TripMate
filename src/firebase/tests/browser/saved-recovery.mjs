import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import { chromium } from 'playwright-core';

const [port, authPort, dbPort, evidence] = process.argv.slice(2);
assert.notEqual(authPort, '9099'); assert.notEqual(dbPort, '8080');
await mkdir(evidence, { recursive: true });
const response = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'owner@tripmate.test', password: 'TripMateFixtureOnly-2026', returnSecureToken: true }),
});
assert.equal(response.status, 200);
const { localId } = await response.json();
const env = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: Number(dbPort) } });
await env.withSecurityRulesDisabled(async ctx => {
  const db = ctx.firestore();
  for (const [path, data] of [
    [`members/${localId}`, { enabled: true, profileId: 'mira' }],
    ['profiles/mira', { status: 'active', releaseId: 'fixture', name: 'Synthetic owner' }],
    ['catalog/current', { schema: 1, synthetic: true, releaseId: 'fixture', digest: 'fixture', sources: {} }],
    ['catalogReleases/fixture/places/quay', { name: 'Synthetic Quay', category: 'Culture', version: 'v1' }],
  ]) await setDoc(doc(db, path), data);
});
let browser, page;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort;
    await route.continue({ url: url.href });
  });
  page = await context.newPage(); page.setDefaultTimeout(25000);
  await page.goto(`http://127.0.0.1:${port}/#/explore/place/quay`);
  const placeholder = page.locator('flt-semantics-placeholder').first();
  await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
  const button = name => page.getByRole('button', { name, exact: true }).first();
  await button('Fixture owner').click();
  await button('Save').waitFor();
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${localId}`), { enabled: false }));
  await button('Retry Saved check').waitFor();
  assert.equal(await button('Save').count(), 0);
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${localId}`), { enabled: true }));
  await button('Retry Saved check').click();
  await button('Save').waitFor();
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), `users/${localId}/bookmarks/place:quay`), {
    schema: 1, kind: 'place', targetId: 'quay', versionId: '', savedAt: Timestamp.now(),
  }));
  await button('Unsave').waitFor();
  await env.withSecurityRulesDisabled(ctx => deleteDoc(doc(ctx.firestore(), `users/${localId}/bookmarks/place:quay`)));
  await button('Save').waitFor();
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ checks: ['membership revocation stops the live bookmark listener and exposes retry', 'restored membership and retry reattach the listener', 'subsequent external bookmark creation and deletion update the open place'] }, null, 2));
} catch (error) {
  if (page) await writeFile(join(evidence, 'error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
  throw error;
} finally { await browser?.close(); await env.cleanup(); }
