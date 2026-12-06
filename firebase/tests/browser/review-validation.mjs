import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, getDocsFromServer, setDoc, Timestamp } from 'firebase/firestore';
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
let dropCommit = false;
let markCommit;
const droppedCommit = new Promise(resolve => { markCommit = resolve; });
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort;
    if (dropCommit && url.pathname.endsWith('documents:commit')) {
      const result = await route.fetch({ url: url.href });
      markCommit(result.status());
      await route.abort('failed');
      return;
    }
    await route.continue({ url: url.href });
  });
  page = await context.newPage(); page.setDefaultTimeout(20000);
  await page.goto(`http://127.0.0.1:${port}/`);
  const placeholder = page.locator('flt-semantics-placeholder').first();
  await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
  const button = name => page.getByRole('button', { name, exact: true }).first();
  await button('Fixture owner').click();
  await button('Quick Create').click(); await button('Place review').click();
  await page.getByRole('textbox', { name: 'Search places' }).click();
  await page.keyboard.insertText('Synthetic'); await page.keyboard.press('Tab');
  await page.getByRole('button', { name: /Synthetic Quay/ }).first().click();
  const body = page.getByRole('textbox', { name: /Your review/ });
  await body.waitFor(); await button('Choose another place').click();
  await page.getByRole('textbox', { name: 'Search places' }).waitFor();
  await page.getByRole('textbox', { name: 'Search places' }).click();
  assert.equal(await page.evaluate(() => document.activeElement?.value), 'Synthetic');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: /Synthetic Quay/ }).first().click();
  await body.click(); await page.keyboard.insertText('Unsaved review'); await page.keyboard.press('Tab');
  await button('Choose another place').click();
  await button('Keep editing').click();
  await body.waitFor(); await body.click();
  assert.equal(await page.evaluate(() => document.activeElement?.value), 'Unsaved review');
  await page.keyboard.press('Tab');
  await button('Choose another place').click(); await button('Discard changes').click();
  await page.getByRole('button', { name: /Synthetic Quay/ }).first().click();
  await body.waitFor(); await button('Save review').click();
  await page.getByText('Choose a rating from 1 to 5 stars.').or(page.getByRole('textbox', { name: /Choose a rating/ })).first().waitFor();
  await page.getByRole('checkbox', { name: '4 stars' }).click();
  assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Choose a rating from 1 to 5 stars/);
  await button('Save review').click();
  await page.getByText('Write a review before saving.').or(page.getByRole('textbox', { name: /Write a review before saving/ })).first().waitFor();
  await body.click(); await page.keyboard.insertText('Synthetic first review'); await page.keyboard.press('Tab');
  await page.getByRole('textbox', { name: /Write a review before saving/ }).waitFor({ state: 'hidden' });
  assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Write a review before saving/);
  const savedPanel = page.getByRole('heading', { name: 'Place review', exact: true });
  const retryNotice = page.getByRole('textbox', { name: /The change could not be confirmed/ });
  dropCommit = true;
  await button('Save review').click();
  assert.equal(await Promise.race([droppedCommit, new Promise((_, reject) => setTimeout(() => reject(new Error('Review commit was not observed')), 15000))]), 200, 'The emulator must confirm the review before its response is dropped');
  await retryNotice.waitFor({ state: 'visible' });
  dropCommit = false;
  let originalRevision;
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    const entry = await getDocFromServer(doc(db, 'placeReviews/quay/placeReviewEntries/mira'));
    assert.equal(entry.exists(), true);
    const savedReview = entry.data();
    assert.equal(savedReview.rating, 4);
    assert.equal(savedReview.body, 'Synthetic first review');
    originalRevision = savedReview.updatedAt.toMillis();
  });
  await button('Save review').click();
  await savedPanel.waitFor({ state: 'hidden' });
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    const entry = await getDocFromServer(doc(db, 'placeReviews/quay/placeReviewEntries/mira'));
    const rows = await getDocsFromServer(collection(db, 'placeReviews/quay/placeReviewEntries'));
    assert.equal(rows.size, 1);
    assert.equal(rows.docs[0].id, 'mira');
    assert.equal(entry.data().updatedAt.toMillis(), originalRevision, 'Idempotent retry must not bump the review revision');
  });
  await button('Quick Create').click(); await button('Place review').click();
  await page.getByRole('button', { name: /Synthetic Quay/ }).first().click(); await body.waitFor();
  await page.getByRole('checkbox', { name: '4 stars', checked: true }).waitFor();
  const reopenedBody = page.getByRole('textbox', { name: 'Your review' }).last();
  await reopenedBody.click();
  assert.equal(await page.evaluate(() => document.activeElement?.value), 'Synthetic first review');
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), 'placeReviews/quay/placeReviewEntries/mira'), { authorId: 'mira', rating: 5, body: 'Concurrent review', updatedAt: Timestamp.fromMillis(Date.now() + 10000) }));
  await reopenedBody.click(); await page.keyboard.press('Control+A'); await page.keyboard.insertText('Stale local changes'); await page.keyboard.press('Tab');
  await button('Save review').click();
  const conflict = /Your review changed elsewhere/;
  await page.getByRole('textbox', { name: conflict }).waitFor();
  await reopenedBody.click(); await page.keyboard.insertText(' more'); await page.keyboard.press('Tab');
  assert.match(await page.locator('body').ariaSnapshot(), conflict);
  await page.screenshot({ path: join(evidence, 'review-conflict.png') });
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ checks: ['change place preserves search, confirms dirty edits, and supports keep or discard', 'rating and comment validation notices clear after input', 'a committed review with a lost response retries without a duplicate or revision bump', 'reopening the editor reads the persisted rating and comment', 'concurrent review edits preserve stale local text and show a conflict notice'], originalRevision }, null, 2));
} catch (error) {
  if (page) await writeFile(join(evidence, 'error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
  throw error;
} finally { await browser?.close(); await env.cleanup(); }
