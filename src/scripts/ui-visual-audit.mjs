import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { measureComponents } from './ui-component-measurements.mjs';

const args = process.argv.slice(2);
const captureOnly = args.includes('--capture-only');
const fullMatrix = args.includes('--matrix');
const portraitFixture = args.includes('--portrait-fixture');
const selectedVariants = process.env.TRIPMATE_AUDIT_VARIANT?.split(',');
const output = resolve(args.find(arg => !arg.startsWith('--')) ?? '../report/beta2/beta2-qa/audit-screenshots');
const base = process.env.TRIPMATE_TEST_WEB_URL ?? 'http://127.0.0.1:4173';
const fixture = JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE ?? '.local/beta2-demo/showcase.json', 'utf8'));
const trip = '/trips/' + fixture.tripId;
const variants = [
  { name: 'desktop-dark', width: 1440, height: 900, theme: 'dark' },
  { name: 'desktop-light', width: 1440, height: 900, theme: 'light' },
  { name: 'mobile-dark', width: 390, height: 844, theme: 'dark' },
];
if (fullMatrix) variants.push(...[
  [1920, 1080], [1366, 768], [1280, 720], [1024, 768], [820, 1180],
  [768, 1024], [430, 932], [375, 812], [360, 800], [320, 740],
].flatMap(([width, height]) => ['dark','light'].map(theme => ({
  name: theme + '-' + width, width, height, theme,
}))));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const evidence = [];

async function settled(page) {
  await page.waitForFunction(() => ![...document.querySelectorAll('[role=status]')].some(node => node.textContent === 'Đang tải…'));
  await page.evaluate(async () => {
    await document.fonts.ready;
    const visible = [...document.images].filter(img => img.offsetWidth > 0);
    for (const img of visible) img.loading = 'eager';
    await Promise.race([
      Promise.allSettled(visible.map(img => img.decode())),
      new Promise(resolve => setTimeout(resolve, 5000)),
    ]);
  });
}

async function open(page, path, selector) {
  await page.goto(base + path);
  await page.locator(selector).first().waitFor();
  await settled(page);
}

async function signIn(page, email = fixture.accounts[0], selector = '.tm-shell') {
  await page.goto(base + '/auth');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu').fill(fixture.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator(selector).waitFor();
}

async function inspect(page, name, variant) {
  return page.evaluate(({ name, desktop }) => {
    const issues = [];
    const visible = node => node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
    const elements = selector => [...document.querySelectorAll(selector)].filter(visible);
    const assert = (value, message) => { if (!value) issues.push(message); };
    const identify = node => node.tagName.toLowerCase() + '.' + (node.getAttribute('class') ?? '').trim().split(/\s+/).join('.');
    assert(document.documentElement.scrollWidth <= innerWidth, 'Document has horizontal overflow');
    for (const node of elements('dialog[open], .tm-dialog-body, .tm-dialog-panel, .tm-segments, .tm-glass, .tm-chip, .tm-button, .tm-create-popover, .tm-sidebar, .tm-nav-link, [data-scroll-region]')) {
      const css = getComputedStyle(node);
      assert(node.scrollWidth <= node.clientWidth, 'Horizontal overflow ' + identify(node) + ' (' + node.scrollWidth + '/' + node.clientWidth + ')');
      const scrolling = node.scrollHeight > node.clientHeight && ['scroll', 'auto'].includes(css.overflowY);
      assert(!scrolling || node.matches('.tm-dialog-body, .tm-sidebar, [data-scroll-region]'), 'Unexpected scrollbar on ' + identify(node));
      if (scrolling) assert(['thin', 'none'].includes(css.scrollbarWidth), 'Native scrollbar on ' + identify(node));
    }

    const navigation = elements('nav[aria-label="Điều hướng chính"]')[0];
    const order = [...(navigation?.querySelectorAll('.tm-nav-link') ?? [])].slice(0, 2).map(node => node.getAttribute('aria-label'));
    if (name !== 'auth-otp') assert(order.join('|') === 'Cộng đồng|Hôm nay', 'Navigation order is ' + order.join(' → '));
    assert(!elements('.tm-page-header .tm-profile-heading, .tm-page-header [data-account-card], .tm-community-rail .tm-profile-heading').length,
      'Duplicate account card outside Profile');

    if (name === 'composer' || name.startsWith('saved')) {
      assert(!elements(name === 'composer' ? '.tm-dialog select' : '.tm-saved-body select').length, 'A native select appears in the audited surface');
    }
    if (desktop && ['notifications', 'create', 'post-detail'].includes(name)) {
      assert(elements('.tm-community .tm-post').some(node => node.getBoundingClientRect().top < innerHeight), name + ' lost its populated Community backdrop');
      if (name === 'notifications') {
        const drawer = elements('.tm-dialog-drawer')[0];
        assert(drawer?.getBoundingClientRect().height >= innerHeight - 32, 'Notifications drawer height ' + (drawer?.getBoundingClientRect().height ?? 0));
        assert(document.querySelector('.tm-shell')?.getAttribute('data-compact') === 'true', 'Sidebar did not collapse for notifications');
      }
      if (name === 'create') assert(elements('.tm-create-popover').length > 0, 'Create popover is missing');
    }

    if (name === 'inbox') {
      for (const pane of elements('.tm-inbox-list, .tm-inbox-thread, .tm-inbox-person')) {
        const bounds = pane.getBoundingClientRect();
        for (const child of pane.children) {
          const box = child.getBoundingClientRect();
          if (box.width) assert(box.left >= bounds.left - 1 && box.right <= bounds.right + 1, 'Inbox pane overflow: ' + child.className);
        }
      }
    }
    const imageCards = {
      today: ['.tm-today-hero'],
      explore: ['.tm-guide-featured', '.tm-discovery-content .tm-place-card'],
      'saved-browse': ['.tm-saved-collection-card', '.tm-saved-image-card'],
      'saved-select': ['.tm-saved-collection-card', '.tm-saved-image-card'],
    };
    for (const selector of imageCards[name] ?? []) {
      const cards = elements(selector);
      assert(cards.length > 0, 'Missing photo cards matching ' + selector);
      assert(cards.some(card => card.querySelector('img')), 'No catalog photo in '+selector);
      for (const card of cards) {
        if (name === 'explore') {
          const outer = card.getBoundingClientRect();
          for (const el of card.querySelectorAll('button,a,h3,strong,[data-photo-caption] span')) {
            const rect = el.getBoundingClientRect();
            if (!rect.width) continue;
            assert(rect.top >= outer.top - 1 && rect.bottom <= outer.bottom + 1 &&
              rect.left >= outer.left - 1 && rect.right <= outer.right + 1,
              'Clipped destination content: ' + el.textContent.slice(0, 48));
          }
        }
        const images = [...card.querySelectorAll('img')];
        if (!images.length && card.matches('.tm-saved-collection-card,.tm-saved-image-card')) {
          assert(card.querySelector('svg[aria-hidden=true]') && card.querySelector('strong')?.textContent.trim() &&
            !card.querySelector('[data-photo-caption]'), 'Missing accessible text cover in ' + identify(card));
          continue;
        }
        assert(images.some(img => img.complete && img.naturalWidth > 0), 'Photo failed in ' + identify(card));
        // Collections use an adjacent thumbnail. Text over a photo still needs a scrim.
        if (card.matches('.tm-saved-collection-card') && !card.querySelector('[data-photo-caption]')) {
          const image = images[0].getBoundingClientRect();
          const title = card.querySelector('strong');
          assert(title?.textContent.trim(), 'Missing collection title');
          const box = card.getBoundingClientRect();
          for (const label of card.querySelectorAll('strong,small')) {
            const rect = label.getBoundingClientRect();
            assert(rect.left >= image.right && rect.right <= box.right + 1 &&
              rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1,
              'Misplaced collection caption in ' + identify(card));
          }
          continue;
        }
        assert(card.querySelector('[data-photo-caption]'), 'Missing photo scrim in ' + identify(card));
        const media = images[0];
        const rect = media?.getBoundingClientRect();
        const overlaps = [...card.querySelectorAll('h2, h3, strong, [data-photo-caption]')].filter(node => {
          const text = node.getBoundingClientRect();
          return rect && text.bottom > rect.top && text.top < rect.bottom;
        });
        for (const label of overlaps) assert(label.closest('[data-photo-caption]'), 'Text overlaps a photo outside its scrim in ' + identify(card));
        for (const node of card.querySelectorAll('[data-photo-caption]')) {
          const css = getComputedStyle(node);
          const backdrop = getComputedStyle(node, '::before');
          const rgb = value => value.match(/[\d.]+/g)?.map(Number) ?? [];
          const luminance = channels => channels.slice(0, 3).map(channel => channel / 255)
            .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
            .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
          const composite = (front, back) => front.length < 3 ? back
            : front.slice(0, 3).map((channel, index) => channel * (front[3] ?? 1) + back[index] * (1 - (front[3] ?? 1)));
          const gradients = [css.backgroundImage, backdrop.backgroundImage].filter(value => value.includes('linear-gradient'));
          const painted = composite(rgb(backdrop.backgroundColor), composite(rgb(css.backgroundColor), [255, 255, 255]));
          assert(gradients.length || css.backdropFilter.includes('blur'), 'Caption lacks a gradient or glass dock in ' + identify(card));
          const bounds = node.getBoundingClientRect();
          const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const glyphs = walker.currentNode;
            const parent = glyphs.parentElement;
            if (!glyphs.textContent.trim() || !parent || parent.closest('.tm-button')) continue;
            const range = document.createRange();
            range.selectNodeContents(glyphs);
            const top = range.getBoundingClientRect().top;
            if (!range.getClientRects().length) continue;
            const percent = Math.max(0, Math.min(100, (bounds.bottom - top) / bounds.height * 100));
            const text = luminance(rgb(getComputedStyle(parent).color));
            const worst = gradients.reduce((bottom, gradient) => {
              const stops = [...gradient.matchAll(/(rgba?\([^)]*\))\s*([\d.]+%)?/g)].map((item, index, all) =>
                ({ value: rgb(item[1]), at: item[2] ? parseFloat(item[2]) : index / Math.max(all.length - 1, 1) * 100 }));
              if (!stops.length) return bottom;
              if (gradient.includes('to top')) {
                const right = stops.findIndex(stop => stop.at >= percent);
                if (right <= 0) return composite((right === -1 ? stops.at(-1) : stops[0]).value, bottom);
                const [start, end] = stops.slice(right - 1, right + 1);
                const split = (percent - start.at) / (end.at - start.at);
                const first = composite(start.value, bottom);
                const last = composite(end.value, bottom);
                return first.map((channel, index) => channel + (last[index] - channel) * split);
              }
              return stops.map(stop => composite(stop.value, bottom)).reduce((left, right) =>
                luminance(left) > luminance(right) ? left : right);
            }, painted);
            const contrast = (text + .05) / (luminance(worst) + .05);
            assert(contrast >= 4.5, 'Photo caption contrast ' + contrast.toFixed(2) + ':1 · ' + glyphs.textContent.trim().slice(0, 45));
          }
        }
      }
    }
    if (name === 'post-detail' && document.querySelector('.tm-post-detail[data-photo=true]')) {
      assert(elements('.tm-detail-photo img').some(img => img.complete && img.naturalWidth > 0), 'Post Detail photo failed to load');
    }
    return issues;
  }, { name, desktop: variant.width >= 1024 });
}

async function capture(page, variant, name) {
  await settled(page);
  const filename = variant.name + '/' + name + '.png';
  await page.screenshot({ path: resolve(output, filename), animations: 'disabled' });
  const issues = await inspect(page, name, variant);
  const geometry = await measureComponents(page, name, variant);
  const route = new URL(page.url());
  const dpr = await page.evaluate(() => devicePixelRatio);
  evidence.push({ image: filename, viewport: [variant.width, variant.height], route: route.pathname + route.search,
    dpr, theme: variant.theme, geometry, issues });
  console.log(filename + (issues.length ? ' FAIL ' + issues.join(' | ') : ' PASS'));
  if (!captureOnly) assert.deepEqual(issues, [], filename);
}

try {
  for (const variant of variants) {
    if (selectedVariants && !selectedVariants.includes(variant.name)) continue;
    await mkdir(resolve(output, variant.name), { recursive: true });
    const context = await browser.newContext({ viewport: { width: variant.width, height: variant.height },
      colorScheme: variant.theme, reducedMotion: 'reduce', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh',
      isMobile: variant.width < 500, hasTouch: variant.width < 500 });
    await context.addInitScript(theme => localStorage.setItem('tripmate.theme', theme), variant.theme);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    await signIn(page);
    if (args.includes('--explore-only')) {
      await open(page, '/explore', '.tm-guide-featured');
      await capture(page, variant, 'explore');
      assert.deepEqual(errors, []);
      await context.close();
      continue;
    }
    await open(page, '/community', '.tm-post');
    if (fixture.photoPostId && variant.width >= 1280) await page.locator('.tm-rail-person').first().waitFor();
    await capture(page, variant, 'community');
    if (fixture.photoPostId) await page.goto(base + '/posts/' + fixture.photoPostId);
    else await page.locator('.tm-post .tm-inline-action[href^="/posts/"]').first().click();
    await page.locator('.tm-post-detail').waitFor();
    if (fixture.photoPostId) await page.locator('.tm-detail-photo img').first().waitFor();
    await capture(page, variant, 'post-detail');
    if (portraitFixture && variant.name === 'dark-1920' && fixture.photoPostId) {
      const original = page.locator('.tm-detail-photo img').first();
      const portrait = await original.evaluate(async img => {
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 660;
        const width = img.naturalHeight * canvas.width / canvas.height;
        canvas.getContext('2d').drawImage(img, (img.naturalWidth - width) / 2, 0, width, img.naturalHeight, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png').split(',')[1];
      });
      const media = '**/v1/posts/' + fixture.photoPostId + '/media/*';
      await page.route(media, route => route.fulfill({ contentType: 'image/png', body: Buffer.from(portrait, 'base64') }));
      await open(page, '/posts/' + fixture.photoPostId, '.tm-detail-photo img');
      assert(await original.evaluate(async img => { await img.decode(); return img.naturalHeight > img.naturalWidth && getComputedStyle(img).objectFit === 'contain'; }));
      await capture(page, variant, 'post-detail-portrait');
      await page.unroute(media);
    }
    await open(page, '/community?create=post&guide=' + fixture.guideId, 'dialog[open] textarea');
    await page.getByLabel('Nội dung', { exact: true }).fill('Ba ngày đi từ cao nguyên tới vịnh biển. Mình để lịch trình tham khảo ở đây nhé.');
    const place = page.getByRole('button', { name: 'Phố cổ Hội An', exact: true });
    if (!await place.isVisible()) await page.locator('summary[aria-label="Gắn địa điểm"]').click();
    await place.click();
    await capture(page, variant, 'composer');
    await open(page, '/community', '.tm-post');
    const nav = page.locator(variant.width >= 1024 ? '.tm-desktop-nav' : '.tm-mobile-utility');
    await nav.getByLabel('Thông báo', { exact: true }).click();
    await page.getByRole('button', { name: /^Chưa đọc/ }).waitFor();
    await capture(page, variant, 'notifications');
    await open(page, '/community', '.tm-post');
    await nav.getByLabel('Tạo', { exact: true }).click();
    await page.getByRole('link', { name: 'Viết cẩm nang', exact: true }).waitFor();
    await capture(page, variant, 'create');

    for (const [name, path, selector] of [
      ['today', '/today', '.tm-screen h1'], ['explore', '/explore', '.tm-guide-featured'],
      ['place', '/places/hoi-an', '.tm-place-hero img'], ['trips', '/trips', '#main-content h1'],
      ['trip-new', '/trips/new', '#main-content form'],
      ['planner', trip + '/planner', '.tm-planner-columns'],
      ['expenses', trip + '/expenses', '.tm-expense-layout'], ['saved-browse', '/saved', '.tm-saved-body'],
    ]) {
      await open(page, path, selector);
      if (name === 'planner' && variant.width >= 1024) {
        await page.locator('.tm-plan-timeline').getByRole('button', { name: /^Chi tiết/ }).first().click();
        await page.locator('.tm-planner-inspector, .tm-plan-inspector-sheet').waitFor();
        const apply = page.locator('.tm-planner-inspector, .tm-plan-inspector-sheet').getByRole('button', { name: 'Áp dụng', exact: true });
        if (!captureOnly) assert(await apply.evaluate(button => button.getBoundingClientRect().bottom <= innerHeight), 'Planner primary action is below the desktop viewport');
      }
      await capture(page, variant, name);
    }
    if (variant.width < 500) {
      await open(page, trip + '/expenses', '.tm-expense-layout');
      await page.getByRole('button', { name: /Ghi (nhanh )?chi phí/ }).first().click();
      await page.getByLabel('Số tiền').fill('480000');
      await capture(page, variant, 'expense-sheet');
      await open(page, '/saved', '.tm-saved-body');
    }
    await page.getByRole('button', { name: 'Chọn nhiều', exact: true }).click();
    const choices = page.locator('.tm-saved-body input[type=checkbox]');
    await choices.first().waitFor();
    for (const choice of (await choices.all()).slice(0, 3)) await choice.check();
    await capture(page, variant, 'saved-select');
    for (const [name, path, selector] of [
      ['inbox', '/inbox/' + fixture.threadId, '.tm-chat-bubble'], ['profile', '/profile', '.tm-profile-heading'],
      ['settings', '/settings', '.tm-settings-grid'], ['privacy', '/settings/privacy', '.tm-screen h1'],
    ]) {
      await open(page, path, selector);
      await capture(page, variant, name);
      if (name === 'profile') {
        await page.getByRole('button', { name: 'Kỷ niệm', exact: true }).click();
        await page.locator('.tm-memory-grid').waitFor();
        await capture(page, variant, 'profile-memories');
      }
    }
    await open(page, trip + '/planner', '.tm-planner-columns');
    await page.getByRole('button', { name: 'Chia sẻ', exact: true }).click();
    const publish = page.getByRole('button', { name: 'Đăng cho thành viên', exact: true });
    if (!await publish.isVisible()) await page.getByRole('button', { name: 'Xuất bản cẩm nang', exact: true }).click();
    await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
    await publish.waitFor();
    if (!captureOnly) assert(await publish.evaluate(button => button.getBoundingClientRect().bottom <= innerHeight), 'Share Preview action is below the viewport');
    await capture(page, variant, 'share-preview');
    if (variant.width >= 1024) {
      await open(page, '/explore', '.tm-guide-featured');
      await settled(page);
      await page.locator('.tm-desktop-nav').getByLabel('Thông báo', { exact: true }).click();
      await page.locator('.tm-dialog-drawer').waitFor();
      assert(await page.locator('.tm-guide-featured').isVisible(), 'Notifications replaced the Explore route');
      await page.keyboard.press('Escape');
      await page.waitForURL('**/explore');
      await open(page, '/notifications', '.tm-dialog-drawer');
      assert(await page.locator('.tm-community .tm-post').first().isVisible(), 'Direct notifications route has no Community backdrop');
    }
    if (variant.name === 'desktop-dark' && ['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) {
      const second = await context.newPage();
      await open(page, trip + '/planner', '.tm-planner-columns');
      await open(second, trip + '/planner', '.tm-planner-columns');
      for (const editor of [page, second]) await editor.locator('.tm-plan-timeline').getByRole('button', { name: /^Chi tiết/ }).first().click();
      await page.getByLabel('Tên hoạt động').fill('Bản nháp: thêm thời gian chụp ảnh');
      await second.getByRole('button', { name: 'Áp dụng', exact: true }).click();
      await second.locator('.tm-planner-inspector, .tm-plan-inspector-sheet').waitFor({ state: 'hidden' });
      await page.getByRole('button', { name: 'Áp dụng', exact: true }).click();
      await page.getByRole('heading', { name: 'Lịch trình đã thay đổi' }).waitFor();
      await capture(page, variant, 'conflict');
      await second.close();
    }
    assert.deepEqual(errors, [], variant.name + ' client errors');
    await context.close();
    if (variant.name === 'desktop-dark') {
      const roles = await browser.newContext({ viewport: { width: variant.width, height: variant.height }, reducedMotion: 'reduce',
        colorScheme: 'dark', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
      const viewer = await roles.newPage();
      await signIn(viewer, fixture.accounts[2]);
      await open(viewer, trip + '/planner', '.tm-viewer-notice');
      if (variant.width >= 1440) await viewer.getByRole('button', { name: 'Mở rộng thanh bên' }).click();
      assert.equal(await viewer.locator('.tm-planner-inspector, .tm-plan-save, .tm-expense-layout').count(), 0);
      await capture(viewer, variant, 'viewer');
      if (fixture.privateTripId) {
        await open(viewer, '/trips/' + fixture.privateTripId + '/planner', '.tm-trip-unavailable');
        assert.equal(await viewer.locator('.tm-planner-columns, .tm-reader, .tm-plan-row, .tm-trip-share, .tm-trip-tabs').count(), 0, 'A denied trip rendered a plan');
        await capture(viewer, variant, 'viewer-unavailable');
      }
      if (fixture.unverifiedEmail) {
        const authContext = await browser.newContext({ viewport: { width: variant.width, height: variant.height }, reducedMotion: 'reduce' });
        const unverified = await authContext.newPage();
        await signIn(unverified, fixture.unverifiedEmail, '.tm-auth .tm-otp');
        await capture(unverified, variant, 'auth-otp');
        await authContext.close();
      }
      await roles.close();
    }
  }
} finally {
  await browser.close();
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, 'dom-audit.json'), JSON.stringify({ captureOnly, evidence }, null, 2) + '\n');
}
