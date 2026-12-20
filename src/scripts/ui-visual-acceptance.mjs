import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const fixturePath = process.env.TRIPMATE_AUDIT_FIXTURE ?? '.local/beta2-demo/showcase.json';
const fixture = JSON.parse(await readFile(fixturePath, 'utf8'));
const base = process.env.TRIPMATE_TEST_WEB_URL ?? 'http://127.0.0.1:4173';
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Run against the local visual review instance.');
const folder = resolve(process.argv[2] ?? '.local/final-visual-restoration/acceptance');
await mkdir(folder, { recursive: true });
const trip = '/trips/' + fixture.tripId;
const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'vi-VN', reducedMotion: 'reduce' });
const page = await context.newPage();
const receipts = [];
const rect = async (selector) => {
  const bounds = await page.locator(selector).first().boundingBox();
  assert(bounds, selector + ' has no layout box');
  return bounds;
};

async function open(path, selector) {
  await page.goto(base + path);
  await page.locator(selector).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function size(width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Document overflow at ' + width + '×' + height);
}

async function reachable(label) {
  const button = page.getByRole('button', { name: label, exact: true });
  await button.waitFor();
  assert(await button.evaluate(node => {
    const box = node.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= innerHeight + 1 &&
      node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  }), label + ' is outside the available viewport or covered');
}

async function shot(name) {
  await page.screenshot({ path: resolve(folder, name + '.png'), animations: 'disabled' });
}

try {
  await page.goto(base + '/auth');
  await page.getByLabel('Email', { exact: true }).fill(fixture.accounts[0]);
  await page.getByLabel('Mật khẩu').fill(fixture.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator('.tm-shell').waitFor();

  await open('/community', '.tm-post');
  const community = { header: await rect('.tm-community-header'), feed: await rect('.tm-feed'), context: await rect('.tm-community-rail'), composer: await rect('.tm-composer-trigger') };
  assert.equal(community.header.height, 156);
  assert(community.feed.width / community.header.width >= .64 && community.feed.width / community.header.width <= .7);
  assert(Math.abs(community.composer.width - 955.5) <= 1);
  receipts.push({ screen: '01', scenario: '1920 social geometry checked against raster proportions', measured: community });

  await size(390, 844);
  const overflow = page.locator('summary[aria-label="Xem thêm"]');
  await overflow.focus();
  assert(await overflow.evaluate(node => node.matches(':focus-visible')));
  await overflow.press('Enter');
  assert(await page.locator('.tm-mobile-overflow').getByRole('link', { name: 'Hồ sơ' }).isVisible());
  await overflow.press('Escape');
  const end = await page.locator('.tm-feed').evaluate(node => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    const lastItem = [...node.children].filter(child => child.getBoundingClientRect().height > 0).at(-1);
    return { end: lastItem.getBoundingClientRect().bottom, nav: document.querySelector('.tm-mobile-bottom').getBoundingClientRect().top };
  });
  assert(end.end <= end.nav + 2, 'Mobile navigation covers the last feed item: ' + JSON.stringify(end));
  receipts.push({ screen: '20', scenario: 'Mobile overflow works by keyboard; bottom navigation clears the end of the feed', measured: end });
  await size(1920, 1080);

  await open('/explore', '.tm-guide-featured');
  const discovery = { hero: await rect('.tm-guide-featured'), rail: await rect('.tm-sidebar') };
  assert(Math.abs(discovery.hero.width - 1465) <= 1 && Math.abs(discovery.hero.height - 396) <= 1);
  assert(Math.abs(discovery.hero.x - discovery.rail.width - 39) <= 1);
  await open('/today', '.tm-today-hero');
  const today = await rect('.tm-today-hero');
  assert(today.width >= 885 && today.height >= 490);
  receipts.push({ screens: ['02', '03'], scenario: 'Wide hero and route-specific content inset', measured: { discovery, today } });

  await open(trip + '/planner', '.tm-plan-day-list');
  const workspace = [];
  const tripHeader = () => rect('.tm-trip-header');
  for (const [label, pathname] of [['Lịch trình', 'planner'], ['Chi phí', 'expenses'], ['Kỷ niệm', 'memories'], ['Thành viên', 'members']]) {
    await page.getByRole('navigation', { name: 'Các mục của chuyến đi' }).getByRole('link', { name: label }).click();
    await page.waitForURL('**/' + pathname);
    await page.locator('.tm-trip-content').waitFor();
    workspace.push({ rail: await rect('.tm-sidebar'), header: await tripHeader() });
  }
  for (const box of workspace) for (const key of ['rail', 'header']) {
    for (const metric of ['width', 'height', 'x', 'y']) assert(Math.abs(box[key][metric] - workspace[0][key][metric]) <= 1, key + ' moves between trip tabs');
  }
  assert.equal(workspace[0].rail.width, 126);
  assert.equal(workspace[0].header.height, 126);
  await open(trip + '/expenses', '.tm-expense-progress');
  const progress = await rect('.tm-expense-progress');
  const percentage = await page.locator('.tm-expense-progress span').evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return new Set([...range.getClientRects()].map(rect => Math.round(rect.y))).size;
  });
  assert.equal(percentage, 1);
  receipts.push({ screens: ['05', '06', '12', '19'], scenario: 'Four trip tabs share geometry and percentage fits one line', measured: { workspace, progress } });

  await open('/community?create=post&guide=' + fixture.guideId, '.tm-composer-form textarea');
  const modal = await rect('.tm-dialog-composer');
  assert.equal(modal.width, 920);
  const draft = 'Đà Lạt mùa sương · một buổi sáng đi bộ quanh hồ.';
  await page.getByLabel('Nội dung', { exact: true }).fill(draft);
  const modes = page.locator('.tm-composer-form .tm-theme-options button');
  await modes.nth(0).click();
  await modes.nth(2).click();
  assert.equal(await page.getByLabel('Nội dung', { exact: true }).inputValue(), draft);
  await size(390, 420);
  await reachable('Đăng bài');
  await shot('composer-short');
  receipts.push({ screen: '13', scenario: 'Wide composer, draft survives mode changes and short viewport', measured: { modal } });

  await size(1920, 1080);
  const comments = '**/v1/posts/' + fixture.photoPostId + '/comments';
  const media = '**/v1/posts/' + fixture.photoPostId + '/media/*';
  const detail = '/posts/' + fixture.photoPostId;
  await open(detail, '.tm-detail-discussion');
  await page.locator('.tm-detail-photo img').first().waitFor();
  await page.locator('.tm-shell[data-compact=false]').waitFor({ state: 'attached' });
  const detailModal = await rect('.tm-dialog-post-detail');
  assert(Math.abs(detailModal.width - 1422) <= 1 && Math.abs(detailModal.height - 961) <= 2, JSON.stringify(detailModal));
  for (const count of [0, 1, 40]) {
    await page.route(comments, async route => {
      const response = await route.fetch();
      const [sample] = (await response.json()).items;
      assert(sample, 'Expected one original fixture comment');
      const items = Array.from({ length: count }, (_, index) => ({ ...sample, id: `${sample.id}-${index}` }));
      await route.fulfill({ response, json: { items, nextCursor: null } });
    });
    await open(detail, '.tm-detail-discussion');
    if (count) await page.locator('.tm-detail-thread-list .tm-reply').nth(count - 1).waitFor({ state: 'attached' });
    else await page.getByText('Chưa có bình luận.', { exact: true }).waitFor();
    await page.getByRole('textbox', { name: 'Bình luận' }).fill('Góc phố Hội An buổi tối');
    await reachable('Gửi bình luận');
    assert.equal(await page.locator('.tm-detail-thread-list .tm-reply').count(), count);
    await shot(`post-detail-comments-${count}`);
    await page.unroute(comments);
  }
  const picture = page.locator('.tm-detail-photo img');
  const square = await picture.evaluate(async image => {
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, 320, 320);
    return canvas.toDataURL().split(',')[1];
  });
  await page.route(media, route => route.fulfill({ contentType: 'image/png', body: Buffer.from(square, 'base64') }));
  await open(detail, '.tm-detail-discussion');
  assert(await picture.evaluate(async image => {
    await image.decode();
    return image.naturalWidth === image.naturalHeight && getComputedStyle(image).objectFit === 'contain';
  }));
  await shot('post-detail-square');
  await page.unroute(media);
  await open('/community', '.tm-post');
  await page.locator('.tm-desktop-nav').getByRole('link', { name: 'Thông báo', exact: true }).click();
  const drawer = await rect('.tm-dialog-drawer');
  assert(Math.abs(drawer.width - 518) <= 1);
  receipts.push({ screens: ['14', '15'], scenario: 'Discussion input with 0, 1 and 40 comments, square photo and wide notifications drawer', measured: { detailModal, drawer },
    screenshots: ['post-detail-comments-0.png', 'post-detail-comments-1.png', 'post-detail-comments-40.png', 'post-detail-square.png'] });

  await open(trip + '/planner', '.tm-plan-day-list');
  await page.getByRole('button', { name: 'Chia sẻ', exact: true }).click();
  await page.getByRole('button', { name: 'Xuất bản cẩm nang', exact: true }).click();
  await page.getByRole('heading', { name: 'Dữ liệu được giữ riêng tư', exact: true }).waitFor();
 await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
  await size(390, 420);
  await reachable('Đăng cho thành viên');
  await shot('share-preview-short');
  await size(1440, 900);
  await reachable('Đăng cho thành viên');
  assert.equal(await page.getByRole('button', { name: 'Xuất bản cẩm nang', exact: true }).getAttribute('aria-pressed'), 'true');
  receipts.push({ screen: '16', scenario: 'Privacy allowlist and open tab survive short viewport and return', screenshots: ['share-preview-short.png'] });

  await open('/today', '.tm-today-hero');
  const selected = await page.locator('summary[aria-label^="Chuyến đi đang xem · "]').innerText();
  for (const point of [360, 500, 520, 600, 700, 768, 850, 1024, 1200, 1280, 1440, 1600]) {
    for (const width of [point - 1, point + 1]) {
      await size(width, 900);
      assert.equal(await page.locator('summary[aria-label^="Chuyến đi đang xem · "]').innerText(), selected);
    }
  }
  await size(360, 800);
  await open(trip + '/planner', '.tm-plan-day-list');
  const ideas = page.getByRole('button', { name: /Ý tưởng chưa xếp lịch/ });
  assert.equal(await ideas.getAttribute('aria-expanded'), 'false');
  assert((await rect('.tm-plan-timeline')).y < 580);
  await ideas.click();
  assert.equal(await ideas.getAttribute('aria-expanded'), 'true');
  await size(390, 420);
  await open(trip + '/expenses', '.tm-expense-layout');
  await page.getByRole('button', { name: 'Ghi nhanh chi phí', exact: true }).click();
  await page.getByLabel('Số tiền', { exact: true }).fill('480000');
  const amount = page.getByLabel('Số tiền', { exact: true });
  assert.equal(await amount.inputValue(), '480.000');
  assert.equal(await amount.evaluate(input => new FormData(input.form).get('amount')), '480000');
  await amount.fill('12,5');
  assert.equal(await amount.evaluate(input => input.checkValidity()), false);
  await amount.fill('480000');
  await reachable('Lưu khoản chi');
  await shot('expense-sheet-short');
  receipts.push({ screens: ['05', '20', '21', '22', '23'], scenario: '24 actual breakpoint crossings, same selected trip, compact Planner and short expense sheet', screenshots: ['expense-sheet-short.png'] });

  const auth = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'vi-VN' });
  try {
    const otp = await auth.newPage();
    await otp.goto(base + '/auth');
    await otp.getByLabel('Email', { exact: true }).fill(fixture.unverifiedEmail);
    await otp.getByLabel('Mật khẩu').fill(fixture.password);
    await otp.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    const third = otp.getByRole('textbox', { name: 'Chữ số 3' });
    await third.focus();
    await third.evaluate(node => {
      const data = new DataTransfer();
      data.setData('text/plain', '852 731');
      node.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    assert.deepEqual(await otp.locator('.tm-otp input').evaluateAll(cells => cells.map(cell => cell.value)), [...'852731']);
    assert(await otp.getByRole('button', { name: 'Xác minh', exact: true }).isEnabled());
    await otp.screenshot({ path: resolve(folder, 'otp-paste.png'), animations: 'disabled' });
    receipts.push({ screen: '10', scenario: 'Six OTP digits paste from a later input without requesting or submitting a code', screenshots: ['otp-paste.png'] });
  } finally { await auth.close(); }
} finally {
  await writeFile(resolve(folder, 'acceptance.json'), JSON.stringify(receipts, null, 2) + '\n');
  for (const receipt of receipts) console.log(receipt.scenario);
  await browser.close();
}
