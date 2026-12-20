import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';
import { createAuthority } from '../services/api/index.ts';

assert(usesFirebaseEmulators());
process.env.VITE_FIREBASE_PROJECT_ID = process.env.GCLOUD_PROJECT;
process.env.VITE_FIREBASE_AUTH_EMULATOR_URL = 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST;
const admin = getFirebaseAdmin();
const email = 'browser-' + randomUUID() + '@example.test';
const password = 'local-only-browser-password';
const user = await admin.auth.createUser({ email, password, emailVerified: true });
await admin.db.doc(`members/${user.uid}`).set({ enabled: true, status: 'active' });
await admin.db.doc(`beta2Accounts/${user.uid}`).set({ displayName: 'Người kiểm thử', handle: 'browser-fixture', tastes: [] });
const tripId = 'browser-trip-' + randomUUID();
const trip = { ownerUid: user.uid, id: tripId, title: 'Hội An cuối tuần', destination: 'Hội An',
  timezone: 'Asia/Ho_Chi_Minh', startDate: '2026-12-11', endDate: '2026-12-12', revision: 1, state: 'OPEN' };
const stop = { id: 'stop-one', title: 'Phố cổ Hội An', placeId: 'hoi-an', date: null, time: null, dayIndex: null };
await admin.db.doc(`beta2Trips/${tripId}`).set(trip);
await admin.db.doc(`beta2Trips/${tripId}/plans/current`).set({ revision: 1, activities: [stop] });

const server = await createServer({ root: 'apps/web', server: { port: 4174, host: '127.0.0.1', strictPort: true, hmr: false } });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const port = 'http://127.0.0.1:4174';
const api = createAuthority({ origins: [port] });
try {
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(12000);
  const postedOperations = [];
  let simulateLostResponse = false;
  await page.route('**/*', route => ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  await page.route(port + '/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const forwarded = { method: request.method(), headers: request.headers(), body: request.postData() ?? undefined };
    const response = await api.request(url.pathname + url.search, forwarded);
    if (request.method() === 'POST' && url.pathname.endsWith('/apply')) {
      postedOperations.push(JSON.parse(request.postData()).operationId);
      if (simulateLostResponse && response.ok) {
        simulateLostResponse = false;
        return route.fulfill({ status: 503, json: { code: 'authority-unavailable', requestId: randomUUID() } });
      }
    }
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(port + `/trips/${tripId}/planner`);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('heading', { name: trip.title }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: /^Chi tiết/ }).click();
  await page.getByRole('textbox', { name: 'Hoạt động', exact: true }).fill('Bản nháp giữ nguyên');
  for (const width of [1440, 1280, 1024, 1023, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.getByRole('textbox', { name: 'Hoạt động', exact: true }).inputValue(), 'Bản nháp giữ nguyên');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  const batch = admin.db.batch();
  batch.update(admin.db.doc(`beta2Trips/${tripId}`), { revision: 2 });
  batch.update(admin.db.doc(`beta2Trips/${tripId}/plans/current`), { revision: 2, activities: [{ ...stop, title: 'Bản máy chủ' }] });
  await batch.commit();
  await page.getByRole('button', { name: 'Lưu vào ý tưởng', exact: true }).click();
  await page.getByRole('heading', { name: 'Lịch trình đã thay đổi' }).waitFor();
  const conflict = page.getByRole('dialog');
  await conflict.getByText('Bản máy chủ', { exact: true }).waitFor();
  await conflict.getByText('Bản nháp giữ nguyên', { exact: true }).waitFor();
  if (process.env.TRIPMATE_TEST_SCREENSHOT) await page.screenshot({ path: process.env.TRIPMATE_TEST_SCREENSHOT });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  assert(await page.getByRole('dialog').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth));
  await page.getByRole('button', { name: 'Dùng bản mới làm mốc' }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Hoạt động', exact: true }).inputValue(), 'Bản nháp giữ nguyên');
  simulateLostResponse = true;
  await page.getByRole('button', { name: 'Lưu vào ý tưởng', exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra & thử lại', exact: true }).click();
  const ideasToggle = page.getByRole('button', { name: /^Ý tưởng chưa xếp lịch/ });
  if (await ideasToggle.isVisible() && await ideasToggle.getAttribute('aria-expanded') === 'false') await ideasToggle.click();
  await page.getByRole('button', { name: /^Chi tiết Bản nháp giữ nguyên/ }).waitFor();
  const stored = (await admin.db.doc(`beta2Trips/${tripId}/plans/current`).get()).data();
  assert.equal(stored.revision, 3);
  assert.equal(stored.activities.length, 1);
  assert.notEqual(postedOperations[0], postedOperations[1]);
  assert.equal(postedOperations.length, 2);
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

  await page.goto(port + '/community');
  await page.getByRole('button', { name: 'Bạn vừa đi đâu?', exact: true }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Một bản nháp dùng để kiểm tra bố cục');
  await page.getByRole('button', { name: 'Địa điểm', exact: true }).click();
  await page.getByLabel('Tên nơi bạn đến hoặc địa chỉ').fill('Phố cổ Hội An');
  await page.locator('.tm-place-match').filter({ hasText: 'Phố cổ Hội An' }).first().click();
  const placeTag = page.getByRole('button', { name: /^Bỏ địa điểm Phố cổ Hội An/ });
  await placeTag.waitFor();
  for (const width of [1440, 1280, 1024, 1023, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.getByLabel('Nội dung', { exact: true }).inputValue(), 'Một bản nháp dùng để kiểm tra bố cục');
    assert(await placeTag.isVisible());
  }
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Lưu nháp', exact: true }).click();
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Khám phá' }).click();
  const destination = page.getByRole('combobox', { name: 'Điểm đến' });
  if (!await destination.isVisible()) await page.locator('button[aria-controls="explore-filters"]').click();
  await destination.selectOption('Hội An');
  await page.getByRole('searchbox').fill('Hội An');
  await page.getByRole('link', { name: /Phố cổ Hội An/ }).first().click();
  await page.goBack();
  assert.equal(await page.getByRole('searchbox').inputValue(), 'Hội An');
  if (!await destination.isVisible()) await page.locator('button[aria-controls="explore-filters"]').click();
  assert.equal(await destination.inputValue(), 'Hội An');

  await page.getByRole('link', { name: /Phố cổ Hội An/ }).first().click();
  await page.getByRole('button', { name: 'Lưu địa điểm', exact: true }).click();
  await page.getByRole('link', { name: 'Đã lưu vào thư viện' }).click();
  await page.getByRole('button', { name: 'Chọn nhiều', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Phố cổ Hội An' }).check();
  await page.setViewportSize({ width: 1440, height: 900 });
  assert(await page.getByRole('checkbox', { name: 'Phố cổ Hội An' }).isChecked());
  await page.setViewportSize({ width: 320, height: 900 });
  assert(await page.getByRole('checkbox', { name: 'Phố cổ Hội An' }).isChecked());
  assert.deepEqual(errors, []);
  console.log('Auth, planner drafts, conflict, lost reply, composer, Explore Back and Saved selection passed in Edge.');
} finally {
  await browser.close();
  await server.close();
}
