// Run only via firebase emulators:exec with a fresh local demo project.
// Credentials stay in memory. Screenshots contain only the synthetic fixture.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const baseURL = 'http://127.0.0.1:4173';
const dir = '.local/journey-checks/';
assert.equal(process.env.GCLOUD_PROJECT, 'demo-tripmate-foundation');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19829');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:19830');
assert.equal(process.env.TRIPMATE_RUN_KIND, 'canonical-ephemeral');
Object.assign(process.env, {
  HOST: '127.0.0.1', PORT: '8787', TRIPMATE_UX_TEN: '1', TRIPMATE_PUBLIC_BROWSING: 'true',
  TRIPMATE_AUTH_ORIGINS: baseURL, VITE_API_BASE_URL: '', VITE_FIREBASE_PROJECT_ID: process.env.GCLOUD_PROJECT,
  VITE_FIREBASE_API_KEY:'local-emulator', VITE_FIREBASE_APP_ID:'demo-local', VITE_FIREBASE_AUTH_DOMAIN:'127.0.0.1',
  VITE_FIREBASE_AUTH_EMULATOR_URL: 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST,
});
await mkdir(dir, { recursive: true });
const seed = execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/seed-beta2-demo.mjs'], { encoding: 'utf8' });
const f = JSON.parse(seed.slice(seed.indexOf('{')));
assert.equal(f.accounts.length, 10);
const trip = '/trips/' + f.tripId + '/';
const web = await createServer({ root: 'apps/web', envDir:false, server: { host: '127.0.0.1', port: 4173, strictPort: true, hmr: false } });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];

async function session(actor, width = 390) {
  const p = await browser.newPage({
    baseURL, viewport: { width, height: width === 320 ? 700 : 900 },
    locale: 'vi-VN', reducedMotion: 'reduce', colorScheme: actor === 4 ? 'dark' : 'light',
  });
  p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => ['127.0.0.1', 'localhost'].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort());
  const l = selector => p.locator(selector);
  const b = name => p.getByRole('button', { name, exact: true }).first();
  const go = async path => {
    await p.goto(path);
    await l('.tm-shell').waitFor();
  };
  const shot = async name => {
    await p.screenshot({ path: dir + name + '.png' });
    assert(await l('main').evaluate(el => el.getBoundingClientRect().top < 120), name);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
  };
  await p.goto('/auth');
  await l('[name=email]').fill(f.accounts[actor - 1]);
  await l('[name=password]').fill(f.password);
  await b('Đăng nhập').click();
  await l('.tm-shell').waitFor();
  return { p, go, l, b, shot };
}

async function checkLedger(owner, companion) {
  const {p,b,l,go,shot} = owner;
  await go(trip + 'expenses');
  await l('.tm-balance[data-flow=in]').waitFor();
  const total = await l('.tm-spend-card strong').innerText();
  await b('Sửa ngân sách').click();
  const editor = l('.tm-budget-editor');
  await editor.locator('select').selectOption('USD');
  assert.equal(await editor.locator('input[name=amount]').inputValue(), '');
  await editor.locator('select').selectOption('VND');
  const field = editor.locator('[name=vnd-display]');
  await field.fill('0');
  await b('Lưu ngân sách').click();
  await l('#trip-budget[data-over=true]').waitFor();
  assert.equal(await l('progress').count(), 0);
  assert(!/0%/.test(await l('.tm-budget-link').innerText()));
  await l('#trip-budget').evaluate(el=>el.scrollIntoView({block:'center'}));
  await shot('zero-budget');
  await b('Sửa ngân sách').click();
  await field.fill('4800000');
  assert.equal(await field.inputValue(), '4.800.000');
  await b('Lưu ngân sách').click();
  await l('#trip-budget progress').waitFor();
  // A second transfer is a UI fixture only. The two confirmations below use the unmodified API.
  const path = '**/v1/trips/' + f.tripId + '/expenses/overview';
  await companion.p.route(path, async r => {
    const response = await r.fetch();
    const json = await response.json();
    const {from, to} = json.split[0];
    const third = json.members.find(person => ![from,to].includes(person.uid));
    assert(third);
    json.split.push({from: third.uid, to, currency:'USD', minorAmount: 120});
    await r.fulfill({response,json});
  });
  await companion.go(trip + 'expenses');
  const filter = companion.b('Liên quan đến tôi · 1');
  await filter.waitFor();
  assert.equal(await companion.l('.tm-balance').count(),2);
  assert.equal(await companion.l('.tm-balance[data-flow=group] button').count(),0);
  await filter.click();
  assert.equal(await companion.l('.tm-balance').count(),1);
  await companion.l('.tm-balance[data-flow=out]').waitFor();
  await companion.p.unroute(path);
  await companion.go(trip + 'expenses');
  await companion.l('.tm-balance[data-flow=out]').waitFor();
  assert.equal(await companion.b('Sửa ngân sách').count(),0);
  const mark = 'Đánh dấu đã tất toán', confirm = 'Xác nhận đã chuyển';
  await b(mark).click();
  await b('Hủy').click();
  await b(mark).click();
  await companion.b(mark).click();
  await companion.shot('outgoing');
  const statuses = [];
  for (const page of [p, companion.p]) page.on('response', res=>{
    if (res.url().endsWith('/settlements') && res.request().method() === 'POST') statuses.push(res.status());
  });
  await companion.b(confirm).click();
  await companion.l('.tm-balance-empty').waitFor();
  await b(confirm).click();
  await b('Cập nhật số dư').waitFor();
  await shot('stale-balance');
  await b('Cập nhật số dư').click();
  await l('.tm-balance-empty').waitFor();
  assert.deepEqual(statuses,[200,409]);
  assert.equal(await l('.tm-spend-card strong').innerText(),total);
  console.log('PASS budget zero, currency reset, payer, recipient, conflicting settlement',statuses);
}

async function checkMapStates() {
  for (let actor = 5; actor <= 10; actor++) {
    const {p, b, l, go, shot} = await session(actor, [320, 390, 320, 768, 1440, 390][actor-5]);
    if (actor === 8) {
      await go(trip + 'expenses');
      await l('.tm-trip-unavailable').waitFor();
      assert.equal(await l('.tm-balance, .tm-ledger').count(), 0);
    } else {
      if (actor === 6) await p.evaluate(() => localStorage.setItem('tripmate.language', 'en'));
      if (actor === 7) await p.emulateMedia({colorScheme:'dark'});
      await go('/explore');
      await l('.tm-atlas-toggle[aria-expanded=false]').first().click();
      await l('.tm-pin-actions').waitFor();
      const save = l('.tm-pin-actions button[aria-pressed=false][aria-disabled=false]');
      await save.waitFor();
      if (actor === 5) {
        let writes = 0;
        const path = '**/v1/saved/place/*';
        await p.route(path, r => {
          if (r.request().method() !== 'PUT') return r.continue();
          writes++;
          return r.fulfill({status:503, json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
        });
        await save.click();
        await l('.tm-pin-problem').waitFor();
        assert.equal(await l('.tm-saved-notice a').count(), 0);
        await shot('pin-problem');
        await b('Kiểm tra lại').click();
        await save.waitFor();
        assert.equal(writes, 1, 'rechecking must never replay the write');
        assert(await save.evaluate(el => el === document.activeElement));
        await p.unroute(path);
        await save.click();
        await l('.tm-saved-notice a').waitFor();
      } else if (actor === 6) {
        await b('Next place').waitFor();
        await shot('pin-english');
      } else if (actor === 7) {
        await p.evaluate(() => document.documentElement.style.fontSize = '200%');
        await l('.tm-place-callout').evaluate(el => el.scrollIntoView({block:'center'}));
        await p.waitForFunction(() => {
          const card = document.querySelector('.tm-place-callout');
          const dock = document.querySelector('.tm-mobile-bottom');
          return card && dock && card.getBoundingClientRect().bottom < dock.getBoundingClientRect().top;
        });
        // A dock can fit the page while individual words spill into another tab.
        const geometry = await p.evaluate(() => {
          const nav = document.querySelector('.tm-mobile-bottom nav');
          const labels = [...nav.querySelectorAll('.tm-nav-label')];
          const header = document.querySelector('.tm-mobile-utility');
          const brand = header.querySelector('a').getBoundingClientRect();
          const pager = document.querySelector('.tm-pin-pager').getBoundingClientRect();
          return {
            controls: labels.length,
            clear: labels.every(node => {
              const box = node.closest('.tm-nav-link').getBoundingClientRect();
              const text = document.createRange();
              text.selectNodeContents(node);
              return box.width >= 44 && box.height >= 44 && [...text.getClientRects()].every(rect =>
                rect.left >= box.left - 1 && rect.right <= box.right + 1 && rect.bottom <= box.bottom + 1);
            }),
            brand: brand.width >= 44 && brand.height >= 44,
            pager: pager.top >= header.getBoundingClientRect().bottom,
          };
        });
        await shot('pin-enlarged');
        assert.deepEqual(geometry, { controls:5, clear:true, brand:true, pager:true });
      } else if (actor === 9) {
        const next = b('Điểm tiếp theo');
        const link = l('.tm-place-callout a');
        const start = await link.getAttribute('href');
        await next.click();
        assert.notEqual(await link.getAttribute('href'), start);
        await b('Điểm trước').click();
        assert.equal(await link.getAttribute('href'), start);
      } else {
        await l('.tm-add-pin').click();
        await l('.tm-schedule-sheet a[href="/trips/new"]').waitFor();
        assert.equal(await l('.tm-schedule-sheet select').count(), 0);
      }
    }
    console.log('PASS map/permissions', actor);
    await p.context().close();
  }
}

async function check() {
  const { p, go, b, l, shot } = await session(1);
  await p.route('**/assets/catalog/vn-map.json*', r => r.abort(), { times: 1 });
  await go('/explore');
  await b('Xem bản đồ').click();
  await l('.tm-map-recovery button').click();
  await l('.tm-map-recovery').waitFor({ state: 'hidden' });
  const save = l('.tm-pin-actions button[aria-pressed][aria-disabled=false]');
  for (let attempt = 0; attempt < 6; attempt++) {
    await save.waitFor();
    if (await save.getAttribute('aria-pressed') === 'false') break;
    const previous = await l('.tm-place-callout a').getAttribute('href');
    await b('Điểm tiếp theo').click();
    await l('.tm-place-callout a:not([href="' + previous + '"])').waitFor();
  }
  assert.equal(await save.getAttribute('aria-pressed'), 'false');
  await save.focus();
  const href = await l('.tm-place-callout a').getAttribute('href');
  await p.keyboard.press('Enter');
  await l('.tm-saved-notice a').click();
  await l('main a[href="' + href + '"]').first().waitFor();
  await p.goBack();
  await l('.tm-pin-actions button[aria-pressed=true]').waitFor();
  assert.equal(await l('.tm-place-callout a').getAttribute('href'), href);
  await shot('restored');
  await l('.tm-pin-actions button').last().click();
  await l('.tm-schedule-sheet select').first().selectOption(f.tripId);
  await b('Lưu vào ý tưởng').click();
  await b('Quay lại Khám phá').click();
  await l('.tm-pin-actions').waitFor();
  assert.equal(await l('.tm-place-callout a').getAttribute('href'), href);
  console.log('PASS map retry, save, planner and Back');

  await go(trip + 'planner');
  await l('.tm-plan-line').first().waitFor();
  await p.context().setOffline(true);
  await l('.tm-offline').waitFor();
  assert(!await l('.tm-trip-title').isVisible());
  await p.context().setOffline(false);
  await l('.tm-plan-spend').first().click();
  await l('.tm-budget-link').focus();
  await p.keyboard.press('Enter');
  await l('#trip-budget:focus').waitFor();
  assert((await l('#trip-budget').boundingBox()).y < 650);
  await go(trip + 'memories');
  await b('Bản đồ dấu chân').click();
  await l('.tm-footprint-map .tm-atlas').waitFor();
  assert.equal(await l('iframe[src*="openstreetmap"]').count(), 0);
  const highlighted = l('.tm-memory-card[data-selected] .tm-visit-links a').first();
  const mapLink = l('.tm-footprint-map .tm-place-callout a');
  await highlighted.waitFor();
  const initialPin = await mapLink.getAttribute('href');
  await b('Điểm tiếp theo').click();
  assert.notEqual(await mapLink.getAttribute('href'), initialPin);
  assert.equal(await mapLink.getAttribute('href'), await highlighted.getAttribute('href'));
  const target = l('.tm-memory-card:not([data-selected])').first();
  const targetLink = await target.locator('.tm-visit-links a').first().getAttribute('href');
  await target.locator('.tm-visit-locate').click();
  assert.equal(await mapLink.getAttribute('href'), targetLink);
  assert.equal(await highlighted.getAttribute('href'), targetLink);
  assert(await l('.tm-footprint-map select').evaluate(el => el === document.activeElement));
  console.log('PASS reconnect, budget focus and footprint map');

  const reader = await session(3, 320);
  for (const tab of ['planner', 'expenses', 'members', 'memories']) {
    await reader.go(trip + tab);
    await reader.l('.tm-trip-workspace[data-role=VIEWER] .tm-trip-badge').waitFor();
    assert.equal(await reader.l('.tm-member,.tm-expense-row,.tm-plan-spend,.tm-memory-card,.tm-add-day-stop').count(), 0);
    await reader.shot('viewer-' + tab);
  }
  await reader.p.context().close();
  await go(trip + 'members');
  await b('Mời bạn đồng hành').click();
  await l('.tm-invite-form input').fill('demo-ux4');
  await b('Chỉnh sửa').click();
  await l('.tm-invite-match strong').waitFor();
  await shot('invite-editor');
  await b('Gửi lời mời').click();
  await l('.tm-invite-result').waitFor();
  const editor = await session(4);
  await editor.go('/notifications?mode=all');
  await editor.l('a[href^="/invites/"]').first().click();
  await editor.b('Chấp nhận').click();
  await editor.p.waitForURL('**/planner');
  await editor.l('.tm-trip-workspace[data-role=EDITOR]').waitFor();
  await editor.b('Thêm hoạt động').waitFor();
  await editor.shot('editor');
  await editor.go(trip + 'members');
  await editor.l('.tm-member').first().waitFor();
  assert.equal(await editor.b('Mời bạn đồng hành').count(), 0);
  console.log('PASS viewer, invite and editor');

  const companion = await session(2);
  await companion.go('/explore');
  await companion.b('Xem bản đồ').click();
  await companion.b('Điểm tiếp theo').click();
  await companion.l('.tm-pin-actions button').last().click();
  await companion.l('.tm-schedule-sheet select').first().selectOption(f.tripId);
  await companion.b('Gửi đề xuất').click();
  await companion.p.waitForURL('**/planner*');
  assert.equal(await companion.b('Thêm hoạt động').count(), 0);
  await editor.go(trip + 'planner?ideas=1');
  await editor.b('Ủng hộ · 0').click();
  await editor.b('Đã ủng hộ · 1').waitFor();
  await editor.b('Thêm vào ý tưởng').click();
  await editor.b('Thêm vào ý tưởng').waitFor({ state: 'hidden' });
  console.log('PASS proposal, vote and approval');
  await editor.p.context().close();
  await checkLedger({p, b, l, go, shot}, companion);
  await companion.p.context().close();
  await p.context().close();
  await checkMapStates();
  assert.deepEqual(errors, []);
}

let status = 1;
try {
  await web.listen();
  await import('./serve-beta2-demo-api.mjs');
  await check();
  status = 0;
} catch (error) {
  console.error(error);
} finally {
  await browser.close();
  await web.close();
  // The demo API owns the Node server for the lifetime of this process.
  process.exit(status);
}
