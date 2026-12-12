import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';

const base = process.env.TRIPMATE_TEST_WEB_URL ?? 'http://127.0.0.1:4173';
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const fixture = JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE ?? '.local/beta2-demo/showcase.json', 'utf8'));
const work = await mkdtemp(resolve(tmpdir(), 'tripmate-browser-zoom-'));
const extension = resolve(work, 'extension');
await mkdir(extension);
await writeFile(resolve(extension, 'manifest.json'), JSON.stringify({ manifest_version: 3, name: 'TripMate local zoom check', version: '1.0',
  permissions: ['tabs'], background: { service_worker: 'zoom.js' } }));
await writeFile(resolve(extension, 'zoom.js'), 'chrome.runtime.onInstalled.addListener(() => {});');
const context = await chromium.launchPersistentContext(resolve(work, 'profile'), { channel: 'msedge', viewport: null, headless: true,
  args: ['--disable-features=DisableLoadExtensionCommandLineSwitch', '--disable-extensions-except=' + extension,
    '--load-extension=' + extension, '--window-size=1280,900'] });

try {
  const page = await context.newPage();
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 5000 });
  const view = () => page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, scrollWidth: document.documentElement.scrollWidth }));
  const zoom = async factor => {
    const result = await worker.evaluate(async ({ start, factor }) => {
      const tabs = await chrome.tabs.query({});
      const tab = tabs.find(({ url }) => url?.startsWith(start + '/'));
      await chrome.tabs.setZoom(tab.id, factor);
      return chrome.tabs.getZoom(tab.id);
    }, { start: base, factor });
    assert.equal(result, factor);
    await page.waitForFunction(value => devicePixelRatio === value, factor);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const dimensions = await view();
    assert.equal(dimensions.scrollWidth, dimensions.width);
    return dimensions;
  };
  await page.goto(base + '/auth');
  await page.getByLabel('Email', { exact: true }).fill(fixture.accounts[0]);
  await page.getByLabel('Mật khẩu').fill(fixture.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator('.tm-shell').waitFor();
  await page.goto(base + '/community?create=post&guide=' + fixture.guideId);
  const draft = page.getByLabel('Nội dung', { exact: true });
  const written = 'Bản nháp Hội An khi đổi mức zoom của trình duyệt.';
  await draft.fill(written);
  const notes = { before: await view(), enlarged: await zoom(1.25), double: await zoom(2) };
  assert(notes.enlarged.width < notes.before.width);
  assert.equal(await draft.inputValue(), written);
  const submit = page.getByRole('button', { name: 'Đăng bài', exact: true });
  await page.evaluate(() => Promise.all(document.querySelector('dialog').getAnimations().map(a => a.finished.catch(() => {}))));
  console.log(notes,await submit.boundingBox());
  if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });
  assert(await submit.evaluate(node => {
    const box = node.getBoundingClientRect();
    return box.bottom <= innerHeight && node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  }));
  await page.goto(base + '/trips/' + fixture.tripId + '/planner');
  await page.locator('.tm-plan-timeline').waitFor();
  await page.locator('.tm-plan-timeline').getByRole('button', { name: /^Chi tiết/ }).first().click();
  const activity = page.getByLabel('Tên hoạt động');
  const existing = await activity.inputValue();
  notes.restored = await zoom(1);
  assert.equal(await activity.inputValue(), existing);
  console.log('Native Edge zoom 125%, 200% and reset verified. Post draft and Planner inspector remained available.');
  console.log(JSON.stringify(notes, null, 2));
} finally { await context.close(); }
