import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, documentId, getDocsFromServer, limit, orderBy, query, setDoc, Timestamp, updateDoc, where } from 'firebase/firestore';
import { chromium } from 'playwright-core';
import { processSocial } from '../../publish-b09.mjs';

const [port, authPort, dbPort, evidence] = process.argv.slice(2);
assert.notEqual(authPort, '9099'); assert.notEqual(dbPort, '8080');
await mkdir(evidence, { recursive: true });
const projectId = 'demo-tripmate-foundation', password = 'TripMateFixtureOnly-2026';
async function create(role) {
  const response = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${role}@tripmate.test`, password, returnSecureToken: true }),
  });
  assert.ok(response.ok); return (await response.json()).localId;
}
const owner = await create('owner'), other = await create('member');
const post = 'story-abcdefghijklmnopqrst', title = 'Private fixture story';
const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: Number(dbPort) } });
await env.withSecurityRulesDisabled(async ctx => {
  const db = ctx.firestore();
  for (const [path, data] of [
    ['catalog/current', { schema: 1, synthetic: true, releaseId: 'fixture', digest: 'fixture', sources: {} }],
    [`members/${owner}`, { enabled: true, profileId: 'mira' }],
    [`members/${other}`, { enabled: true, profileId: 'theo' }],
    ['profiles/mira', { status: 'active', releaseId: 'fixture', name: 'Mira fixture' }],
    ['profiles/theo', { status: 'active', releaseId: 'fixture', name: 'Theo fixture' }],
    [`posts/${post}`, { schema: 1, status: 'published', audience: 'private', authorId: 'mira', authorName: 'Mira fixture', releaseId: 'fixture', version: 'v1', title, publishedAt: Timestamp.now() }],
    [`posts/${post}/versions/v1`, { schema: 1, title, body: 'Private fixture content' }],
    [`socialOwners/${post}`, { uid: owner }],
    [`users/${owner}/privateStoryIndex/${post}`, { schema: 1, version: 'v1', updatedAt: Timestamp.now() }],
  ]) await setDoc(doc(db, path), data);
});
// The worker receives an explicitly isolated Firestore instance; its local
// guard uses the canonical loopback names, not the SDK's configured port.
process.env.TRIPMATE_RUN_KIND = 'canonical-ephemeral';
process.env.GCLOUD_PROJECT = projectId;
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
let processing = false, workerError;
const worker = setInterval(async () => {
  if (processing || workerError) return;
  processing = true;
  try {
    await env.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      const pending = await getDocsFromServer(query(collection(db, `users/${owner}/socialIntents`), where('status', '==', 'pending'), limit(12)));
      for (const item of pending.docs) await processSocial(db, item.ref);
    });
  } catch (error) { workerError = error; } finally { processing = false; }
}, 200);
let browser, page, otherPage;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort;
    await route.continue({ url: url.href });
  });
  page = await context.newPage(); page.setDefaultTimeout(25000);
  const button = name => page.getByRole('button', { name, exact: true }).first();
  async function enable(target) {
    const placeholder = target.locator('flt-semantics-placeholder').first();
    await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
  }
  await page.goto(`http://127.0.0.1:${port}/`); await enable(page);
  await button('Fixture owner').click(); await button('Trips').waitFor();
  await button('Community').click();
  await button('New story').click();
  await button('Audience: Sandbox members').click();
  await button('Only me').click();
  await button('Audience: Only me').waitFor();
  for (const [label, value] of [['Post title', 'New private browser story'], ['Travel story', 'Private browser test content']]) {
    await page.getByRole('textbox', { name: new RegExp(`^${label}`) }).click();
    await page.keyboard.insertText(value); await page.keyboard.press('Tab');
  }
  await button('Save draft').click();
  await page.getByText('Private draft saved.', { exact: true }).first().waitFor();
  await button('Audience: Only me').click();
  await button('Sandbox members').click();
  await button('Restore saved draft').click();
  await button('Open draft').click();
  await button('Audience: Only me').waitFor();
  await button('Preview private story').click();
  await button('Publish privately').waitFor();
  assert.equal(await button('Publish privately').isEnabled(), false);
  await page.getByRole('checkbox', { name: 'I reviewed this story and approve the private audience' }).click();
  await button('Publish privately').click();
  await page.waitForURL('**/#/community/profile/mira?tab=private');
  const publishedRow = page.getByRole('button', { name: /New private browser story/ });
  await publishedRow.waitFor();
  await publishedRow.click();
  await page.waitForURL('**/#/community/post/story-*');
  const publishedId = new URL(page.url()).hash.split('/').at(-1);
  await page.getByText('Private browser test content', { exact: true }).or(page.getByRole('group', { name: /Private browser test content/ })).first().waitFor();
  assert.equal(workerError, undefined);
  await page.evaluate(() => { location.hash = '#/community/profile/mira?tab=private'; });
  await page.getByRole('checkbox', { name: 'Private stories', exact: true }).waitFor();
  await page.getByText(title, { exact: true }).or(page.getByRole('button', { name: new RegExp(title) })).first().waitFor();
  await page.screenshot({ path: join(evidence, 'private-list.png') });
  for (const width of [1024, 1280, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    for (const label of ['Posts', 'Moments', 'Guides', 'Saved stories', 'Private stories']) {
      const box = await page.getByRole('checkbox', { name: label, exact: true }).boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width, `${label} fits at ${width}`);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByText(title, { exact: true }).or(page.getByRole('button', { name: new RegExp(title) })).first().click();
  await page.waitForURL(`**/#/community/post/${post}`);
  await page.getByText('Private fixture content', { exact: true }).or(page.getByRole('group', { name: /Private fixture content/ })).first().waitFor();
  assert.match(await page.locator('body').ariaSnapshot(), /Only you can view this story/);
  await page.screenshot({ path: join(evidence, 'private-story.png') });
  const otherContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await otherContext.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort; await route.continue({ url: url.href });
  });
  otherPage = await otherContext.newPage(); otherPage.setDefaultTimeout(25000);
  await otherPage.goto(`http://127.0.0.1:${port}/#/community/post/${publishedId}`); await enable(otherPage);
  await otherPage.getByRole('button', { name: 'Fixture member', exact: true }).click();
  await otherPage.getByText('Post unavailable', { exact: true }).or(otherPage.getByRole('group', { name: /^Post unavailable/ })).first().waitFor();
  assert.doesNotMatch(await otherPage.locator('body').ariaSnapshot(), /Private browser test content/);
  await page.evaluate(id => { location.hash = `#/community/post/${id}`; }, publishedId);
  await button('Edit post').waitFor();
  await button('Edit post').click();
  await button('Audience: Only me').waitFor();
  const body = page.getByRole('textbox', { name: /^Travel story/ });
  await body.click(); await page.keyboard.press('Control+A'); await page.keyboard.insertText('Edited private browser content'); await page.keyboard.press('Tab');
  await button('Preview private story').click();
  await page.getByRole('checkbox', { name: 'I reviewed this story and approve the private audience' }).click();
  await button('Publish changes').click();
  await page.getByText('Edited private browser content', { exact: true }).or(page.getByRole('group', { name: /Edited private browser content/ })).first().waitFor();
  await button('Edit post').click();
  await button('Audience: Only me').click();
  await button('Sandbox members').click();
  await button('Preview for members').click();
  await page.getByRole('checkbox', { name: 'I reviewed this story and approve the sandbox members audience' }).click();
  await button('Publish changes').click();
  await button('Manage post').waitFor();
  await otherPage.getByRole('button', { name: 'Retry', exact: true }).click();
  await otherPage.getByText('Edited private browser content', { exact: true }).or(otherPage.getByRole('group', { name: /Edited private browser content/ })).first().waitFor();
  await otherPage.evaluate(() => { location.hash = '#/community'; });
  await otherPage.getByRole('button', { name: 'Read New private browser story', exact: true }).waitFor();
  await otherPage.getByRole('group', { name: /Edited private browser content/ }).first().waitFor();
  await button('Manage post').click();
  await button('Edit post').click();
  await body.click(); await page.keyboard.press('Control+A'); await page.keyboard.insertText('Updated member feed excerpt'); await page.keyboard.press('Tab');
  await button('Preview for members').click();
  await page.getByRole('checkbox', { name: 'I reviewed this story and approve the sandbox members audience' }).click();
  await button('Publish changes').click();
  await otherPage.getByRole('group', { name: /Updated member feed excerpt/ }).first().waitFor();
  assert.doesNotMatch(await otherPage.locator('body').ariaSnapshot(), /Edited private browser content/);
  await page.keyboard.press('Escape');
  await button('Manage post').waitFor();
  await button('Manage post').click();
  await button('Edit post').click();
  await button('Audience: Sandbox members').click();
  await button('Only me').click();
  await button('Preview private story').click();
  await page.getByRole('checkbox', { name: 'I reviewed this story and approve the private audience' }).click();
  await button('Publish changes').click();
  await otherPage.getByRole('group', { name: /Updated member feed excerpt/ }).first().waitFor({ state: 'hidden' });
  assert.doesNotMatch(await otherPage.locator('body').ariaSnapshot(), /Updated member feed excerpt/);
  await otherPage.evaluate(id => { location.hash = `#/community/post/${id}`; }, publishedId);
  await otherPage.getByText('Post unavailable', { exact: true }).or(otherPage.getByRole('group', { name: /^Post unavailable/ })).first().waitFor();
  assert.doesNotMatch(await otherPage.locator('body').ariaSnapshot(), /Edited private browser content/);
  await page.keyboard.press('Escape');
  await button('Edit post').waitFor();
  await button('Remove post').click();
  const confirmation = page.getByRole('alertdialog');
  await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
  await button('Remove post').click();
  await confirmation.getByRole('button', { name: 'Remove post', exact: true }).click();
  const retryRemoval = confirmation.getByRole('button', { name: 'Check same request', exact: true });
  await page.waitForURL('**/#/community/profile/mira?tab=private', { timeout: 12000 }).catch(async () => {
    await retryRemoval.waitFor({ timeout: 10000 });
    await retryRemoval.click();
  });
  await page.waitForURL('**/#/community/profile/mira?tab=private');
  await page.getByRole('checkbox', { name: 'Private stories', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: /New private browser story/ }).count(), 0);
  await page.evaluate(id => { location.hash = `#/community/post/${id}`; }, post);
  await page.getByText('Private fixture content', { exact: true }).or(page.getByRole('group', { name: /Private fixture content/ })).first().waitFor();
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${owner}`), { enabled: false }));
  await page.getByText('Post unavailable', { exact: true }).or(page.getByRole('group', { name: /^Post unavailable/ })).first().waitFor();
  assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Private fixture content/);
  await otherContext.close();
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ checks: ['private audience selected, draft saved, preview approved and private post published', 'owner edits and switches private to members and back', 'other member sees a live feed excerpt edit and loses access when private', 'owner cancels then confirms removal', 'disabling owner hides open private content'] }, null, 2));
} catch (error) {
  let commands, posts, feedQuery, memberFeed;
  await env.withSecurityRulesDisabled(async ctx => {
    const rows = await getDocsFromServer(query(collection(ctx.firestore(), `users/${owner}/socialIntents`), limit(30)));
    commands = rows.docs.map(row => ({ kind: row.data().kind, status: row.data().status, code: row.data().code }));
    const postRows = await getDocsFromServer(query(collection(ctx.firestore(), 'posts'), limit(30)));
    posts = postRows.docs.map(row => ({ id: row.id, ...row.data() }));
    const feed = query(collection(ctx.firestore(), 'posts'), where('releaseId', '==', 'fixture'), where('status', '==', 'published'), where('audience', '==', 'members'), orderBy('publishedAt', 'desc'), limit(12));
    feedQuery = (await getDocsFromServer(feed)).docs.map(row => row.id);
  });
  try {
    const db = env.authenticatedContext(other, { aud: projectId }).firestore();
    const feed = query(collection(db, 'posts'), where('releaseId', '==', 'fixture'), where('status', '==', 'published'), where('audience', '==', 'members'), orderBy('publishedAt', 'desc'), orderBy(documentId(), 'desc'), limit(12));
    memberFeed = (await getDocsFromServer(feed)).docs.map(row => row.id);
  } catch (failure) { memberFeed = String(failure); }
  if (page) { await writeFile(join(evidence, 'error.txt'), `${error.stack}\nWORKER\n${workerError?.stack ?? 'none'}\nCOMMANDS\n${JSON.stringify(commands)}\nPOSTS\n${JSON.stringify(posts)}\nFEED QUERY\n${JSON.stringify(feedQuery)}\nMEMBER FEED\n${JSON.stringify(memberFeed)}\nOWNER\n${await page.locator('body').ariaSnapshot()}\nOTHER\n${otherPage ? await otherPage.locator('body').ariaSnapshot() : 'not opened'}`); await page.screenshot({ path: join(evidence, 'error.png') }); }
  throw error;
} finally { clearInterval(worker); await browser?.close(); while (processing) await new Promise(resolve => setTimeout(resolve, 50)); await env.cleanup(); }
