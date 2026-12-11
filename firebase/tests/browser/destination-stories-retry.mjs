import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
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
    ['catalogReleases/fixture/destinations/porto', { name: 'Porto Vela', area: 'Amber Coast', description: 'A fictional harbor.' }],
    ['catalogReleases/fixture/places/quay', { name: 'Synthetic Quay', category: 'Culture', destinationId: 'porto', version: 'v1' }],
    ['posts/story-abcdefghijklmnopqrst', { schema: 1, status: 'published', audience: 'members', authorId: 'mira', authorName: 'Synthetic owner', releaseId: 'fixture', version: 'v1', title: 'A quay walk', summary: 'A short walk by the water.', publishedAt: Timestamp.now(), synthetic: true, attachment: { kind: 'place', id: 'quay', version: '' } }],
    ['posts/story-abcdefghijklmnopqrst/versions/v1', { title: 'A quay walk', body: 'A short walk by the water.', attachment: { kind: 'place', id: 'quay', version: '' } }],
  ]) await setDoc(doc(db, path), data);
});
let browser, page;
let postFailuresRemaining = 30, postQueries = 0, catalogQueries = 0;
const queryRequests = [];
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const request = route.request(), url = new URL(request.url());
    url.port = url.port === '8080' ? dbPort : authPort;
    if (url.port === dbPort && url.pathname.toLowerCase().includes('runquery')) {
      queryRequests.push({ path: url.pathname, body: request.postData() });
      let body;
      try { body = JSON.parse(request.postData() || '{}'); } catch {}
      if (body?.structuredQuery?.from?.some(row => ['destinations', 'guides', 'places'].includes(row.collectionId))) {
        catalogQueries++;
      }
      const postQuery = body?.structuredQuery?.from?.some(row => row.collectionId === 'posts');
      if (postQuery) {
        postQueries++;
        if (failFirstPostQuery) {
          failFirstPostQuery = false;
          await route.abort('failed');
          return;
        }
      }
    }
    if (url.port === dbPort && url.pathname.includes('Firestore/Listen/channel') && request.method() === 'POST') {
      for (const [, value] of new URLSearchParams(request.postData() || '')) {
        let message;
        try { message = JSON.parse(value); } catch { continue; }
        const from = message.addTarget?.query?.structuredQuery?.from ?? [];
        const collections = from.map(row => row.collectionId);
        if (collections.some(name => ['destinations', 'guides', 'places'].includes(name))) catalogQueries++;
        if (collections.includes('posts')) {
          postQueries++;
          if (postFailuresRemaining > 0) {
            postFailuresRemaining--;
            await route.abort('failed');
            return;
          }
        }
      }
    }
    await route.continue({ url: url.href });
  });
  page = await context.newPage(); page.setDefaultTimeout(45000);
  page.on('requestfailed', request => {
    if (new URL(request.url()).port === dbPort && new URL(request.url()).pathname.endsWith(':runQuery')) {
      // The first post query is deliberately failed to exercise the retry UI.
    }
  });
  await page.goto(`http://127.0.0.1:${port}/#/explore/destination/porto`);
  const placeholder = page.locator('flt-semantics-placeholder').first();
  await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
  const button = name => page.getByRole('button', { name, exact: true }).first();
  await button('Fixture owner').click();
  await page.getByRole('group', { name: /Could not load content.*Check the connection and try again/ }).waitFor();
  assert.ok(postQueries > 0);
  const queriesAtError = postQueries;
  const catalogAtError = catalogQueries;
  postFailuresRemaining = 0;
  await button('Retry').click();
  await button('A quay walk').waitFor();
  assert.equal(catalogQueries, catalogAtError, 'Transient story errors should not reread the catalog');
  await page.screenshot({ path: join(evidence, 'destination-stories-recovered.png'), fullPage: true });
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ checks: ['repeated Firestore channel failures produce the destination story retry state', 'retry restores the attached destination story', 'story recovery needs no second catalog query'], failedPostTargets: queriesAtError, postTargetsAfterRecovery: postQueries, catalogQueries }, null, 2));
} catch (error) {
  if (page) await writeFile(join(evidence, 'error.txt'), `${error.stack}\nCOUNTS ${JSON.stringify({ postQueries, catalogQueries, queryRequests, postFailuresRemaining })}\n${await page.locator('body').ariaSnapshot()}`);
  throw error;
} finally { await browser?.close(); await env.cleanup(); }
