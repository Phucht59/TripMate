import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const fixture = JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE ?? '.local/beta2-demo/showcase.json', 'utf8'));
const base = process.env.TRIPMATE_TEST_WEB_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({ channel: 'msedge' });
const trip = '/trips/' + fixture.tripId;
const steps = [];
const sweep = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1024, 768], [820, 1180],
  [768, 1024], [430, 932], [390, 844], [375, 812], [360, 800]];

async function open(page, path, selector) {
  await page.goto(base + path);
  await page.locator(selector).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function login(actor) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'vi-VN' });
  const page = await context.newPage();
  await page.goto(base + '/auth');
  await page.getByLabel('Email', { exact: true }).fill(fixture.accounts[actor]);
  await page.getByLabel('Mật khẩu').fill(fixture.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator('.tm-shell').waitFor();
  return { context, page };
}

async function viewport(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflow at ' + width + '×' + height);
}

async function footer(page, label) {
  const control = page.getByRole('button', { name: label, exact: true });
  await control.waitFor();
  const bounds = await control.boundingBox();
  assert(bounds && bounds.y >= 0 && bounds.y + bounds.height <= page.viewportSize().height + 1,
    label + ' outside viewport ' + JSON.stringify({ bounds, viewport: page.viewportSize() }));
  const hit = await control.evaluate(node => {
    const rect = node.getBoundingClientRect();
    return node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  });
  assert(hit, label + ' is covered by an overlay');
}

try {
  const { context, page } = await login(0);
  await open(page, trip + '/planner', '.tm-plan-day-list');
  const day = page.getByRole('button', { name: /^Ngày 2\s*\d+ hoạt động$/ });
  await day.click();
  await page.locator('.tm-plan-timeline').getByRole('button', { name: /^Chi tiết/ }).first().click();
  const note = 'Ghi chú riêng: chụp ảnh phố cổ Hội An khi trời bật đèn.';
  const shared = page.getByLabel('Ghi chú chung', { exact: true });
  await shared.fill('Hẹn tại cổng');
  await page.getByRole('button', { name: 'Chỉ mình tôi', exact: true }).click();
  await page.getByLabel('Chỉ mình tôi').fill(note);
  for (const [width, height] of [...sweep, ...sweep.slice().reverse()]) {
    await viewport(page, width, height);
    assert.equal(await day.getAttribute('aria-current'), 'date');
    assert.equal(await page.getByLabel('Chỉ mình tôi').inputValue(), note);
    await footer(page, 'Áp dụng');
  }
  await page.getByRole('button', { name: 'Chung', exact: true }).click();
  assert.equal(await shared.inputValue(), 'Hẹn tại cổng');
  assert.equal(await page.getByLabel('Chỉ mình tôi').count(), 0);
  steps.push('Planner day, inspector, private note and save action survive 22 resize transitions.');

  await open(page, '/community?create=post&guide=' + fixture.guideId, '.tm-composer-form textarea');
  const draft = 'Mình vừa đến Hội An. Buổi chiều gió nhẹ, phố lên đèn và có nhiều góc đẹp để chụp ảnh.';
  await page.getByLabel('Nội dung', { exact: true }).fill(draft);
  await page.locator('summary[aria-label="Gắn địa điểm"]').click();
  await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).click();
  for (const [width, height] of [[1024, 768], [820, 1180], [390, 420], [360, 800], [1440, 900]]) {
    await viewport(page, width, height);
    assert.equal(await page.getByLabel('Nội dung', { exact: true }).inputValue(), draft);
    await footer(page, 'Đăng bài');
  }
  steps.push('Post mode, draft and place selection survive resize and a 390×420 viewport with input focused.');

  await open(page, '/posts/' + fixture.photoPostId, '.tm-detail-discussion');
  const photo = page.locator('.tm-detail-photo img');
  const portrait = await photo.evaluate(async image => {
    await image.decode();
    if (image.naturalWidth <= image.naturalHeight) throw new Error('Expected the landscape demo photo');
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 320;
    const crop = image.naturalHeight * canvas.width / canvas.height;
    canvas.getContext('2d').drawImage(image, (image.naturalWidth - crop) / 2, 0, crop, image.naturalHeight,
      0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(',')[1];
  });
  const comments = '**/v1/posts/' + fixture.photoPostId + '/comments';
  const media = '**/v1/posts/' + fixture.photoPostId + '/media/*';
  await page.route(comments, async route => {
    const response = await route.fetch();
    const data = await response.json();
    const [sample] = data.items;
    assert(sample);
    await route.fulfill({ response, json: { ...data, items: Array.from({ length: 40 }, (_, index) => ({
      ...sample, id: sample.id + '-' + index, body: sample.body.repeat(3),
    })) } });
  });
  await page.route(media, route => route.fulfill({ contentType: 'image/png', body: Buffer.from(portrait, 'base64') }));
  await open(page, '/posts/' + fixture.photoPostId, '.tm-detail-discussion');
  assert(await photo.evaluate(async image => { await image.decode(); return image.naturalHeight > image.naturalWidth; }));
  await page.getByLabel('Bình luận', { exact: true }).fill('Mình muốn ghé bờ sông Hoài.');
  await viewport(page, 1440, 720);
  await footer(page, 'Gửi bình luận');
  await page.locator('.tm-detail-thread-list .tm-reply').nth(39).waitFor({ state: 'attached' });
  assert(await page.locator('.tm-detail-thread-list').evaluate(node => {
    node.scrollTop = node.scrollHeight;
    return getComputedStyle(node).overflowY === 'auto' && node.scrollTop > 0;
  }));
  await footer(page, 'Gửi bình luận');
  await viewport(page, 390, 844);
  const composer = page.getByRole('button', { name: 'Gửi bình luận', exact: true });
  await composer.scrollIntoViewIfNeeded();
  await footer(page, 'Gửi bình luận');
  await page.unroute(comments);
  await page.unroute(media);
  steps.push('Post Detail: 40 comments scroll independently, landscape and portrait images load, composer remains reachable.');

  await open(page, '/inbox/' + fixture.threadId, '.tm-chat-composer');
  const message = page.getByRole('textbox', { name: 'Tin nhắn', exact: true });
  await message.fill('Nhắn nhóm về lịch đi bộ quanh Hội An.');
  await viewport(page, 360, 800);
  await footer(page, 'Gửi');
  await page.locator('summary[aria-label="Đính kèm vào tin nhắn"]').click();
  await page.getByRole('button', { name: 'Địa điểm', exact: true }).click();
  await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).click();
  await viewport(page, 1440, 900);
  assert.match(await message.inputValue(), /Nhắn nhóm/);
  assert.match(await page.locator('.tm-chat-draft-attachment').innerText(), /địa điểm/);
  steps.push('Message and attachment preserve state across the desktop/mobile layout.');

  await open(page, '/saved', '.tm-saved-body');
  await page.getByRole('button', { name: 'Chọn nhiều', exact: true }).click();
  await page.locator('.tm-saved-body input[type=checkbox]').first().check();
  await viewport(page, 390, 844);
  assert.equal(await page.locator('.tm-saved-body input:checked').count(), 1);
  await footer(page, 'Thêm vào chuyến đi');
  await viewport(page, 1440, 900);
  await footer(page, 'Thêm vào chuyến đi');

  await open(page, '/profile', '.tm-profile-heading');
  await page.getByRole('button', { name: 'Kỷ niệm', exact: true }).click();
  await page.locator('.tm-trip-album').first().waitFor();
  await viewport(page, 390, 844);
  assert.equal(await page.getByRole('button', { name: 'Kỷ niệm', exact: true }).getAttribute('aria-pressed'), 'true');
  await open(page, '/settings', '.tm-settings-shell');
  await page.getByRole('link', { name: 'Quyền riêng tư & Dữ liệu' }).click();
  await page.getByRole('heading', { name: 'Quyền riêng tư & Dữ liệu', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('button', { name: 'Theo hệ thống', exact: true }).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  steps.push('Saved selection, Profile tab, mobile Settings back navigation and system theme verified.');

  await open(page, trip + '/expenses', '.tm-expense-layout');
  await page.locator('.tm-expense-row').nth(2).waitFor();
  assert((await page.locator('.tm-expense-row').count()) >= 3);
  await page.getByRole('button', { name: 'Chỉ mình tôi', exact: true }).click();
  await page.locator('.tm-spend-card[data-shared=false][data-empty=true]').getByText('Chưa có khoản chi',{exact:true}).waitFor();
  assert.equal(await page.getByText('Chưa có khoản chi trong mục này.').count(),0);
  const companion = await login(1);
  await open(companion.page, trip + '/expenses', '.tm-expense-layout');
  await companion.page.getByRole('button', { name: 'Chỉ mình tôi', exact: true }).click();
  await companion.page.locator('.tm-expense-row').first().waitFor();
  assert.equal(await companion.page.locator('.tm-expense-row').count(), 1);
  await companion.context.close();
  const viewer = await login(2);
  await open(viewer.page, trip + '/planner', '.tm-viewer-notice');
  assert.equal(await viewer.page.locator('.tm-plan-row[aria-pressed], .tm-trip-publish').count(), 0);
  await open(viewer.page, '/trips/' + fixture.privateTripId + '/planner', '.tm-trip-unavailable');
  assert.equal(await viewer.page.locator('.tm-plan-row').count(), 0);
  await viewer.context.close();
  steps.push('Expenses verified for multiple, zero and one row, and Viewer has no edit/publish or denied-trip data.');

  await page.route('**/v1/posts/*/media/*', route => route.fulfill({ status: 404, contentType: 'application/json',
    body: JSON.stringify({ code: 'unavailable', requestId: 'fixture' }) }));
  await open(page, '/posts/' + fixture.photoPostId, '.tm-detail-discussion');
  await page.locator('dialog.tm-dialog-post-detail[open]').getByText('Ảnh không còn khả dụng.', { exact: true }).waitFor();
  await footer(page, 'Gửi bình luận');
  await page.unroute('**/v1/posts/*/media/*');
  await page.route('**/v1/account', async route => {
    const response = await route.fetch();
    const data = await response.json();
    if (data.profile) data.profile.displayName = 'Nguyễn Trần Lê Phạm · Những chuyến đi dọc miền biển và vùng núi Việt Nam';
    await route.fulfill({ response, json: data });
  });
  await open(page, '/profile', '.tm-profile-heading');
  await page.getByRole('heading', { name: /Nguyễn Trần Lê Phạm/ }).waitFor();
  await viewport(page, 360, 800);
  await page.unroute('**/v1/account');
  await page.route('**/v1/trips/' + fixture.tripId, async route => {
    const response = await route.fetch();
    const data = await response.json();
    if (data.trip) data.trip.title = 'Hành trình đi bộ từ phố núi Đà Lạt đến phố cổ Hội An, bán đảo Sơn Trà và Vịnh Hạ Long mùa đông';
    await route.fulfill({ response, json: data });
  });
  await open(page, trip + '/planner', '.tm-plan-timeline');
  await page.getByRole('heading', { name: /Hành trình đi bộ từ phố núi/ }).waitFor();
  await viewport(page, 360, 800);
  await page.unroute('**/v1/trips/' + fixture.tripId);
  steps.push('Read-only fixture variants exercised long Vietnamese names, a long trip title and a missing photo.');

  await open(page, '/community', '.tm-post');
  await page.evaluate(() => { document.documentElement.style.zoom = '1.25'; });
  await viewport(page, 1024, 768);
  await page.evaluate(() => { document.documentElement.style.zoom = ''; document.documentElement.style.fontSize = '200%'; });
  await viewport(page, 390, 844);
  steps.push('125% document zoom and 200% root text scale without document overflow.');
  await context.close();
} finally {
  console.log(steps.join('\n'));
  if (process.env.TRIPMATE_RESPONSIVE_LOG) await writeFile(process.env.TRIPMATE_RESPONSIVE_LOG, JSON.stringify(steps, null, 2) + '\n');
  await browser.close();
}
