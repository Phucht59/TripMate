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
const ids = Array.from({ length: 12 }, (_, i) => `story-${String(i).padStart(20, '0')}`);
await env.withSecurityRulesDisabled(async ctx => {
  const db = ctx.firestore();
  for (const [path, data] of [
    [`members/${localId}`, { enabled: true, profileId: 'mira' }],
    ['profiles/mira', { status: 'active', releaseId: 'fixture', name: 'Synthetic author' }],
    ['catalog/current', { schema: 1, synthetic: true, releaseId: 'fixture', digest: 'fixture', sources: {} }],
    ...ids.map((id, i) => [`posts/${id}`, { schema: 1, status: 'published', audience: 'members', authorId: 'mira', authorName: 'Synthetic author', releaseId: 'fixture', version: 'v1', title: `Listener story ${String(i).padStart(2, '0')}`, summary: 'Synthetic content', publishedAt: Timestamp.fromMillis(1700000000000 + i * 1000) }]),
  ]) await setDoc(doc(db, path), data);
});
const active = new Map(); let adds = 0, removes = 0, peak = 0;
const additions = { posts: 0, stats: 0, likes: 0, bookmarks: 0, other: 0 };
const classify = path => path.includes('/postLikes/') ? 'likes' : path.includes('/reactionStats/') ? 'stats' : path.includes('/bookmarks/') ? 'bookmarks' : path.includes('/posts/') ? 'posts' : 'other';
const observe = request => {
  const url = new URL(request.url());
  if (![dbPort, '8080'].includes(url.port) || !url.pathname.includes('Firestore/Listen/channel') || request.method() !== 'POST') return;
  for (const [, value] of new URLSearchParams(request.postData() || '')) {
    let message; try { message = JSON.parse(value); } catch { continue; }
    if (message.addTarget) {
      const target = message.addTarget, path = target.documents?.documents?.[0] || '';
      const type = classify(path);
      active.set(target.targetId, { path, type }); adds++; additions[type]++; peak = Math.max(peak, active.size);
    }
    if (message.removeTarget != null) { active.delete(message.removeTarget); removes++; }
  }
};
const sample = () => {
  const tracked = [...active.values()].filter(row => ids.some(id => row.path.includes(id)));
  return Object.fromEntries(['posts', 'stats', 'likes', 'bookmarks'].map(type => [type, tracked.filter(row => row.type === type).length]));
};
let browser, page;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort;
    await route.continue({ url: url.href });
  });
  page = await context.newPage(); page.setDefaultTimeout(25000); page.on('request', observe);
  await page.goto(`http://127.0.0.1:${port}/`);
  const placeholder = page.locator('flt-semantics-placeholder').first();
  await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
  const button = name => page.getByRole('button', { name, exact: true }).first();
  await button('Fixture owner').click(); await button('Community').click();
  await button('Read Listener story 11').waitFor();
  await page.waitForTimeout(1500);
  const top = sample();
  const additionsAtTop = { ...additions };
  assert.ok(adds > 0 && Object.values(top).some(Boolean), 'Expected observable feed document targets');
  await page.mouse.move(800, 600);
  for (let i = 0; i < 20 && !await button('Read Listener story 00').isVisible(); i++) {
    await page.mouse.wheel(0, 600); await page.waitForTimeout(100);
  }
  await button('Read Listener story 00').waitFor(); await page.waitForTimeout(1500);
  const bottom = sample();
  const additionsAtBottom = { ...additions };
  await button('Today').click();
  for (let i = 0; i < 100 && Object.values(sample()).some(Boolean); i++) await page.waitForTimeout(100);
  const afterLeaving = sample();
  assert.deepEqual(afterLeaving, { posts: 0, stats: 0, likes: 0, bookmarks: 0 });
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ workload: '12 synthetic text posts, one author, 1440x900', top, bottom, afterLeaving, additionsAtTop, additionsAtBottom, adds, removes, peak, note: 'Logical Firestore WebChannel targets, not billed reads.' }, null, 2));
} catch (error) {
  if (page) await writeFile(join(evidence, 'error.txt'), `${error.stack}\n${JSON.stringify({ active: [...active.values()], adds, removes, peak })}\n${await page.locator('body').ariaSnapshot()}`);
  throw error;
} finally { await browser?.close(); await env.cleanup(); }
