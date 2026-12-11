import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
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
    ['catalogReleases/fixture/destinations/singapore', { name: 'Singapore', area: 'Singapore', zone: 'Asia/Singapore' }],
  ]) await setDoc(doc(db, path), data);
});
let browser, page;
let drop = false, blockFirestore = false, observed;
const committed = new Promise(resolve => { observed = resolve; });
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const request = route.request(), url = new URL(request.url());
    const sourcePort = url.port;
    url.port = sourcePort === '8080' ? dbPort : authPort;
    if (sourcePort === '8080' && blockFirestore) {
      await route.abort('failed');
      return;
    }
    if (drop && url.pathname.endsWith('documents:commit') && (request.postData() || '').includes('/tripMeta/')) {
      drop = false;
      const result = await route.fetch({ url: url.href });
      observed(result.status());
      blockFirestore = true;
      await route.abort('failed');
      return;
    }
    await route.continue({ url: url.href });
  });
  page = await context.newPage(); page.setDefaultTimeout(25000);
  await page.goto(`http://127.0.0.1:${port}/`);
  const placeholder = page.locator('flt-semantics-placeholder').first();
  await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
  const button = name => page.getByRole('button', { name, exact: true }).first();
  await button('Fixture owner').click();
  await button('Quick Create').click(); await button('Trip').click();
  await page.getByRole('textbox', { name: /^Trip name/ }).fill('Lost response fixture');
  await page.getByRole('button', { name: /^Destination/ }).first().click();
  await page.getByRole('menuitem', { name: 'Singapore', exact: true }).click();
  await page.getByRole('button', { name: /^Trip timezone/ }).first().click();
  await page.getByRole('menuitem', { name: 'Asia/Singapore', exact: true }).click();
  await button('Review trip').click();
  drop = true;
  await button('Create private trip').click();
  assert.equal(await Promise.race([committed, new Promise((_, reject) => setTimeout(() => reject(new Error('Creation commit not observed')), 30000))]), 200);
  const retry = button('Check and retry');
  const deadline = Date.now() + 45000;
  let retried = false;
  while (!/^#\/trips\/[A-Za-z0-9]{20}$/.test(new URL(page.url()).hash) && Date.now() < deadline) {
    if (!retried && await retry.isVisible()) {
      blockFirestore = false;
      await retry.click();
      retried = true;
    }
    await page.waitForTimeout(200);
  }
  await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash), { timeout: 45000 });
  assert.equal(retried, true, 'The test must release Firestore and submit the explicit retry');
  await page.getByRole('group', { name: /Lost response fixture.*Singapore/ }).waitFor();
  const id = page.url().split('/').at(-1);
  let persisted;
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    const trips = await getDocs(collection(db, 'tripMeta'));
    const receipts = await getDocs(collection(db, `users/${localId}/tripOperations`));
    persisted = { trips: trips.docs.map(d => ({ id: d.id, ...d.data() })), receipts: receipts.docs.map(d => ({ id: d.id, ...d.data() })) };
  });
  assert.equal(persisted.trips.length, 1);
  assert.equal(persisted.receipts.length, 1);
  assert.equal(persisted.trips[0].id, id);
  assert.equal(persisted.receipts[0].targetId, id);
  assert.equal(persisted.trips[0].createOperationId, persisted.receipts[0].id);
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ checks: ['creation commit succeeded before its response was dropped', 'server reconciliation reads were blocked until explicit retry', 'retry resumed the same operation', 'exactly one trip and one matching operation receipt persisted'], retried, tripId: id }, null, 2));
} catch (error) {
  if (page) await writeFile(join(evidence, 'error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
  throw error;
} finally { await browser?.close(); await env.cleanup(); }
