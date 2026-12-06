import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, setDoc, updateDoc, Timestamp } from 'firebase/firestore';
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
const memberResponse = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'member@tripmate.test', password: 'TripMateFixtureOnly-2026', returnSecureToken: true }),
});
assert.equal(memberResponse.status, 200);
const memberId = (await memberResponse.json()).localId;
const env = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: Number(dbPort) } });
await env.withSecurityRulesDisabled(async ctx => {
  const db = ctx.firestore();
  for (const [path, data] of [
    [`members/${localId}`, { enabled: true, profileId: 'mira' }],
    [`members/${memberId}`, { enabled: true, profileId: 'theo' }],
    ['profiles/mira', { status: 'active', releaseId: 'fixture', name: 'Synthetic owner' }],
    ['profiles/theo', { status: 'active', releaseId: 'fixture', name: 'Synthetic owner' }],
    [`users/${localId}/followingProfiles/theo`, { target: 'theo', followedAt: Timestamp.now() }],
    ['catalog/current', { schema: 1, synthetic: true, releaseId: 'fixture', digest: 'fixture', sources: {} }],
    ['posts/story-abcdefghijklmnopqrst', { schema: 1, status: 'published', audience: 'members', authorId: 'theo', authorName: 'Synthetic owner', releaseId: 'fixture', version: 'v1', title: 'Synthetic community story', summary: 'Synthetic story body', publishedAt: Timestamp.now(), synthetic: true }],
    ['posts/story-abcdefghijklmnopqrst/versions/v1', { title: 'Synthetic community story', body: 'Synthetic story body' }],
    ['socialOwners/story-abcdefghijklmnopqrst', { uid: 'synthetic-author' }],
  ]) await setDoc(doc(db, path), data);
});
let browser, page;
let holdCommit = false, releaseCommit, markCommit;
let dropCommit = false, markDropped;
const commitHeld = new Promise(resolve => { markCommit = resolve; });
const commitRelease = new Promise(resolve => { releaseCommit = resolve; });
const commitDropped = new Promise(resolve => { markDropped = resolve; });
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort;
    if (holdCommit && url.pathname.endsWith('documents:commit')) {
      holdCommit = false; markCommit(); await commitRelease;
    }
    if (dropCommit && url.pathname.endsWith('documents:commit')) {
      dropCommit = false;
      const result = await route.fetch({ url: url.href });
      markDropped(result.status());
      await route.abort('failed');
      return;
    }
    await route.continue({ url: url.href });
  });
  page = await context.newPage(); page.setDefaultTimeout(20000);
  const button = name => page.getByRole('button', { name, exact: true }).first();
  await page.goto(`http://127.0.0.1:${port}/`);
  const placeholder = page.locator('flt-semantics-placeholder').first();
  await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
  await button('Fixture owner').click();
  await button('Account').click(); await button('English').click(); await button('Tiếng Việt').click();
  await button('Cộng đồng').click();
  await button('Cẩm nang hành trình').waitFor();
  await button('Chia sẻ khoảnh khắc du lịch').waitFor();
  await page.getByRole('group', { name: /Synthetic owner.*Bài viết giả lập.*Synthetic community story.*Synthetic story body/ }).waitFor();
  holdCommit = true;
  await button('Thích · 0').click();
  await Promise.race([commitHeld, new Promise((_, reject) => setTimeout(() => reject(new Error('Reaction commit not observed')), 10000))]);
  const updating = button('Đang cập nhật lượt thích…');
  await updating.waitFor(); assert.equal(await updating.isEnabled(), false);
  releaseCommit();
  await button('Bỏ thích · 1').waitFor();
  await button('Bỏ thích · 1').click(); await button('Thích · 0').waitFor();
  dropCommit = true;
  await button('Thích · 0').click();
  assert.equal(await Promise.race([commitDropped, new Promise((_, reject) => setTimeout(() => reject(new Error('Committed response was not observed')), 15000))]), 200, 'The emulator must confirm the commit before the response is dropped');
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    assert.equal((await getDocFromServer(doc(db, 'posts/story-abcdefghijklmnopqrst/reactionStats/current'))).data().likes, 1);
    assert.equal((await getDocFromServer(doc(db, `posts/story-abcdefghijklmnopqrst/postLikes/${localId}`))).exists(), true);
  });
  const reconciled = button('Bỏ thích · 1'), recheck = button('Kiểm tra lại lượt thích');
  await reconciled.or(recheck).first().waitFor({ timeout: 30000 });
  if (await recheck.isVisible()) await recheck.click();
  await reconciled.waitFor({ timeout: 30000 });
  await reconciled.click(); await button('Thích · 0').waitFor();
  await button('Lưu').click(); await button('Bỏ lưu').waitFor();
  await button('Bỏ lưu').click(); await button('Lưu').waitFor();
  const secondContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await secondContext.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort;
    await route.continue({ url: url.href });
  });
  try {
    const second = await secondContext.newPage(); second.setDefaultTimeout(20000);
    await second.goto(`http://127.0.0.1:${port}/#/community`);
    const activation = second.locator('flt-semantics-placeholder').first();
    await activation.waitFor({ state: 'attached' }); await activation.evaluate(node => node.click());
    await second.getByRole('button', { name: 'Fixture owner', exact: true }).click();
    const save = second.getByRole('button', { name: 'Save', exact: true }).first();
    const unsave = second.getByRole('button', { name: 'Unsave', exact: true }).first();
    const like = second.getByRole('button', { name: 'Like · 0', exact: true }).first();
    const unlike = second.getByRole('button', { name: 'Unlike · 1', exact: true }).first();
    await like.click(); await unlike.waitFor(); await button('Bỏ thích · 1').waitFor();
    await button('Bỏ thích · 1').click(); await button('Thích · 0').waitFor(); await like.waitFor();
    await save.click(); await unsave.waitFor(); await button('Bỏ lưu').waitFor();
    await button('Bỏ lưu').click(); await button('Lưu').waitFor(); await save.waitFor();
    await context.setOffline(true);
    try {
      await page.getByRole('group', { name: /Không thể kiểm tra bài viết/ }).waitFor({ timeout: 30000 });
      assert.equal(await button('Thích · 0').count(), 0);
      await like.waitFor();
      await save.click(); await unsave.waitFor();
      await like.click(); await unlike.waitFor();
    } finally {
      await context.setOffline(false);
    }
    await button('Thử lại bài viết').click();
    await button('Bỏ lưu').waitFor({ timeout: 45000 });
    await button('Bỏ thích · 1').waitFor({ timeout: 45000 });
    await button('Bỏ lưu').click(); await button('Lưu').waitFor(); await save.waitFor();
    await button('Bỏ thích · 1').click(); await button('Thích · 0').waitFor(); await like.waitFor();
  } finally { await secondContext.close(); }
  const memberContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await memberContext.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const url = new URL(route.request().url()); url.port = url.port === '8080' ? dbPort : authPort;
    await route.continue({ url: url.href });
  });
  try {
    const member = await memberContext.newPage(); member.setDefaultTimeout(25000);
    await member.goto(`http://127.0.0.1:${port}/#/community`);
    const activation = member.locator('flt-semantics-placeholder').first();
    await activation.waitFor({ state: 'attached' }); await activation.evaluate(node => node.click());
    await member.getByRole('button', { name: 'Fixture member', exact: true }).click();
    const memberButton = name => member.getByRole('button', { name, exact: true }).first();
    await memberButton('Like · 0').waitFor(); await button('Thích · 0').waitFor();
    await Promise.all([memberButton('Like · 0').click(), button('Thích · 0').click()]);
    await memberButton('Unlike · 2').waitFor(); await button('Bỏ thích · 2').waitFor();
    await Promise.all([memberButton('Unlike · 2').click(), button('Bỏ thích · 2').click()]);
    await memberButton('Like · 0').waitFor(); await button('Thích · 0').waitFor();
  } finally { await memberContext.close(); }
  for (const width of [1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await button('Cẩm nang hành trình').waitFor();
    await button('Viết bài mới').waitFor();
    let guide, create;
    for (let attempt = 0; attempt < 30; attempt++) {
      guide = await button('Cẩm nang hành trình').boundingBox();
      create = await button('Viết bài mới').boundingBox();
      if (guide && create && guide.x >= 0 && create.x + create.width <= width && Math.abs(guide.y - create.y) < 2) break;
      await page.waitForTimeout(100);
    }
    assert.ok(guide && create && guide.x >= 0 && create.x + create.width <= width);
    assert.ok(Math.abs(guide.y - create.y) < 2, `Header actions share a row at ${width}px`);
    await page.screenshot({ path: join(evidence, `community-header-${width}.png`) });
  }
  await page.setViewportSize({ width: 512, height: 900 });
  for (const label of ['Cẩm nang hành trình', 'Viết bài mới']) {
    await button(label).waitFor();
    const box = await button(label).boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 512, `${label} remains visible at 512px`);
  }
  await page.screenshot({ path: join(evidence, 'community-header-512.png') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('checkbox', { name: 'Đang theo dõi', exact: true }).click();
  await page.getByRole('group', { name: /Synthetic community story.*Synthetic story body/ }).waitFor();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'posts/story-abcdefghijklmnopqrst/versions/v2'), { title: 'Updated community story', body: 'Updated story body' });
    await updateDoc(doc(db, 'posts/story-abcdefghijklmnopqrst'), { version: 'v2', title: 'Updated community story', summary: 'Updated story body' });
  });
  await page.getByRole('group', { name: /Updated community story.*Updated story body/ }).waitFor();
  assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Synthetic story body/);
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${localId}`), { enabled: false }));
  await page.getByRole('group', { name: /Updated community story.*Updated story body/ }).waitFor({ state: 'hidden' });
  let revoked = await page.locator('body').ariaSnapshot();
  assert.doesNotMatch(revoked, /Updated story body|Bỏ thích ·|Thích ·|Bỏ lưu|button "Lưu"/);
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), `members/${localId}`), { enabled: true }));
  await button('Kiểm tra lại bài viết').click();
  await page.getByRole('group', { name: /Updated community story.*Updated story body/ }).waitFor();
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), 'posts/story-abcdefghijklmnopqrst'), { audience: 'private' }));
  await page.getByRole('group', { name: /Updated community story.*Updated story body/ }).waitFor({ state: 'hidden' });
  assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Updated story body/);
  await button('Cẩm nang hành trình').click();
  await page.getByRole('heading', { name: 'Cẩm nang hành trình', exact: true }).waitFor();
  await page.screenshot({ path: join(evidence, 'community-guides-vi.png') });
  await button('Đóng').click();
  await page.evaluate(() => { location.hash = '#/community/profile/mira'; });
  await page.getByRole('checkbox', { name: 'Bài viết đã lưu', exact: true }).click();
  await page.getByText(/Danh sách bài viết đã lưu/).first().waitFor();
  await page.screenshot({ path: join(evidence, 'community-saved-vi.png') });
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ checks: ['Vietnamese guide library button and panel title', 'pending like commit shows a disabled updating label', 'a committed like reconciles after its response is dropped without duplicate count', 'feed like and save actions can be applied and undone', 'same account likes and saves update in a second browser context', 'two members concurrently like and unlike with consistent counts', 'offline verification failure hides the like control, retry restores current save and like states', 'membership revocation hides story and actions, restoration permits retry', 'Vietnamese saved stories list accessible name', 'an open Following feed received a followed author edit from another session', 'visible story refreshes after edit and hides after audience changes to private'] }, null, 2));
} catch (error) {
  if (page) await writeFile(join(evidence, 'error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
  throw error;
} finally { releaseCommit(); await browser?.close(); await env.cleanup(); }
