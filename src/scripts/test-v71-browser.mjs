import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cpus, totalmem, release } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.TRIPMATE_PLAYWRIGHT_MODULE || 'playwright-core');
const [origin = 'http://127.0.0.1:4177', phase = 'after', output = '../report/V7.1/runs/browser'] =
  process.argv.slice(2);
const fixtures = fileURLToPath(new URL('../firebase/tests/browser/fixtures/', import.meta.url));
const entryAsset = process.env.TRIPMATE_WEB_RUNTIME === 'wasm' ? '/main.dart.wasm' : '/main.dart.js';
const forceFallback = process.env.TRIPMATE_FORCE_WEB_FALLBACK === '1';
const dest = path.resolve(output, phase);
await mkdir(dest, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ||
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: !process.env.TRIPMATE_HEADED,
});
const viewport = { width: 1440, height: 900 };
const context = await browser.newContext({ viewport,
  ...(process.env.TRIPMATE_RECORD ? { recordVideo: { dir: dest, size: viewport } } : {}),
});
const page = await context.newPage();
page.setDefaultTimeout(8000);
const cdp = await context.newCDPSession(page);
const receipt = {
  phase, origin, viewport, browser: browser.version(), os: release(),
  entryAsset, forceFallback,
  cpu: cpus()[0].model, logicalCores: cpus().length,
  memoryGiB: +(totalmem() / (1024 ** 3)).toFixed(2),
  checks: [], pageErrors: [], consoleErrors: [],
  headed: Boolean(process.env.TRIPMATE_HEADED),
  videoRecorded: Boolean(process.env.TRIPMATE_RECORD),
  consoleWarnings: [], externalRequests: [],
};
const runtimeResources = new Set();
page.on('response', response => {
  const url = new URL(response.url());
  if (url.origin !== new URL(origin).origin || !response.ok()) return;
  if (/^\/main\.dart\.(m?js|wasm)$|\/(skwasm(?:_st|_heavy)?|canvaskit)\.(js|wasm)$/.test(url.pathname)) {
    runtimeResources.add(url.pathname);
  }
});
const chosen = process.env.TRIPMATE_CHECKS
  ? new Set(process.env.TRIPMATE_CHECKS.split(',').map(name => name.trim()))
  : null;
const shouldRun = name => chosen == null || chosen.has(name);
page.on('pageerror', error => receipt.pageErrors.push(String(error)));
page.on('console', log => {
  if (log.type() === 'error') receipt.consoleErrors.push(log.text());
  if (log.type() === 'warning') receipt.consoleWarnings.push(log.text());
});
page.on('request', request => {
  const url = new URL(request.url());
  if (['http:', 'https:'].includes(url.protocol) && url.origin !== new URL(origin).origin) {
    receipt.externalRequests.push(url.href);
  }
});
if (process.env.TRIPMATE_LOCAL_ONLY) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    return !['http:', 'https:'].includes(url.protocol) || url.origin === new URL(origin).origin
      ? route.continue() : route.abort();
  });
}
await page.addInitScript(() => {
  const bench = { frames: [], longTasks: [], start: 0 };
  let previous;
  new PerformanceObserver(list => {
    for (const task of list.getEntries()) bench.longTasks.push({
      start: task.startTime, duration: task.duration,
    });
  }).observe({ type: 'longtask', buffered: true });
  function frame(now) {
    if (bench.start && previous >= bench.start) bench.frames.push(now - previous);
    previous = now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.tripMateBench = bench;
});
if (forceFallback) {
  await page.addInitScript(() => {
    // Exercise Flutter's loader decision for a browser without dart2wasm support.
    window._flutter ??= {};
    Object.defineProperty(window._flutter, 'supportsDart2Wasm', {
      get: () => false,
      set: () => {},
    });
  });
}

async function enableSemantics() {
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const semantics = page.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(semantics).first().waitFor({ state: 'attached', timeout: 35_000 });
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await semantics.waitFor({ state: 'attached', timeout: 15_000 });
}

function label(name) {
  return page.getByText(name, { exact: typeof name === 'string' }).first();
}

async function click(name) {
  for (const item of [
    page.getByRole('button', { name, exact: typeof name === 'string' }).first(),
    page.getByLabel(name, { exact: typeof name === 'string' }).first(),
    label(name),
  ]) {
    try { await item.click({ timeout: 1_500 }); return; } catch { /* try next semantics role */ }
  }
  throw new Error(`Unable to activate ${name}`);
}

async function check(name, run) {
  if (!shouldRun(name)) return;
  try {
    await run();
    receipt.checks.push({ name, outcome: 'pass' });
    console.log(`PASS ${name}`);
  } catch (error) {
    receipt.checks.push({ name, outcome: 'fail', url: page.url(), error: String(error) });
    console.error(`FAIL ${name} [${page.url()}]\n${error}`);
    await page.screenshot({ path: path.join(dest, `failed-${name}.png`) }).catch(() => {});
    const accessibility = await page.locator('body').ariaSnapshot().catch(() => '');
    await writeFile(path.join(dest, `failed-${name}.aria.txt`), accessibility);
  }
}

async function navigate(button, route) {
  await click(button);
  await page.waitForURL(url => url.hash === '#'+route, { timeout: 5000 });
}

async function waitForText(name) {
  const exact = typeof name === 'string';
  await Promise.any([
    label(name).waitFor({ timeout: 4000 }),
    page.getByLabel(name, { exact }).first().waitFor({ timeout: 4000 }),
  ]).catch(() => { throw new Error(`Missing visible text ${name}`); });
}

async function account(label) {
  await click(/Tài khoản @|\(@[a-z.]+\)$/);
  await click(label);
  await page.getByRole('button', { name: 'Đóng menu tài khoản' }).waitFor({ state: 'hidden' });
}

async function settings() {
  await click(/Tài khoản @|\(@[a-z.]+\)$/);
  await click('Cài đặt & Giao diện');
  await page.waitForURL(url => url.hash === '#/settings');
}

async function reset() {
  await page.setViewportSize(viewport);
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await enableSemantics();
}

async function enterText(textbox, value) {
  await textbox.click();
  await page.locator('textarea:focus,input:focus').first().waitFor({ state: 'attached' });
  await page.keyboard.insertText(value);
}

async function typeInto(field, value) {
  await enterText(page.getByRole('textbox', { name: field }).first(), value);
}

async function waitForFocusedValue(value) {
  await page.waitForFunction(expected => document.activeElement?.value === expected, value);
}

async function verifyFocusedEditorFitsViewport() {
  const editor = page.locator('textarea:focus,input:focus').first();
  await editor.waitFor({ state: 'attached' });
  await page.waitForFunction(element => {
    const bounds = element.getBoundingClientRect();
    const viewport = window.visualViewport;
    return bounds.width > 0 && bounds.height > 0 && bounds.left >= viewport.offsetLeft - 1 &&
      bounds.top >= viewport.offsetTop - 1 && bounds.right <= viewport.offsetLeft + viewport.width + 1 &&
      bounds.bottom <= viewport.offsetTop + viewport.height + 1;
  }, await editor.elementHandle());
}

async function waitForHoiAnPhoto() {
  await page.getByRole('img', { name: /Đèn lồng trên phố cổ Hội An|Góc tường vàng/ }).first().waitFor();
}

try {
  const fetchedBundle = page.waitForResponse(response =>
    new URL(response.url()).pathname === entryAsset &&
    new URL(response.url()).origin === new URL(origin).origin);
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  receipt.bundleSha256 = createHash('sha256').update(await (await fetchedBundle).body()).digest('hex');
  const expectedBundle = process.env.TRIPMATE_BUNDLE_SHA256?.toLowerCase();
  if (expectedBundle && expectedBundle !== receipt.bundleSha256) {
    throw new Error(`Unexpected bundle SHA-256 ${receipt.bundleSha256}`);
  }
  await enableSemantics();
  receipt.runtime = {
    resources: [...runtimeResources],
    crossOriginIsolated: await page.evaluate(() => crossOriginIsolated),
  };
  if (process.env.TRIPMATE_WEB_RUNTIME === 'wasm' &&
      !receipt.runtime.resources.some(asset => /skwasm/.test(asset))) {
    throw new Error('Expected the Skwasm renderer alongside main.dart.wasm');
  }
  if (forceFallback && (!receipt.runtime.resources.some(asset => /canvaskit\.wasm$/.test(asset)) ||
      receipt.runtime.resources.includes('/main.dart.wasm'))) {
    throw new Error('Expected Flutter to select the JavaScript and CanvasKit fallback');
  }
  const gpuSession = await browser.newBrowserCDPSession();
  const { gpu } = await gpuSession.send('SystemInfo.getInfo');
  receipt.gpu = { devices: gpu.devices, featureStatus: gpu.featureStatus };
  if (!chosen && !process.env.TRIPMATE_RECORD) {
  await navigate('Trips', '/trips');
  await navigate('Explore', '/explore');
  await page.waitForTimeout(350);
  await cdp.send('Tracing.start', {
    categories: 'devtools.timeline,disabled-by-default-devtools.timeline.frame,blink.user_timing',
    transferMode: 'ReturnAsStream',
  });
  await page.evaluate(() => {
    window.tripMateBench.frames = [];
    window.tripMateBench.start = performance.now();
    performance.mark('tripmate-rapid-navigation-start');
  });
  await check('rapid-navigation', async () => {
    const trips = await label('Trips').boundingBox();
    const explore = await label('Explore').boundingBox();
    if (!trips || !explore) throw new Error('Primary navigation inaccessible');
    for (let i = 0; i < 24; i++) {
      const rect = i % 2 ? explore : trips;
      await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.waitForTimeout(60);
    }
    await page.waitForURL(url => url.hash === '#/explore');
    await page.waitForTimeout(350);
  });
  receipt.motion = await page.evaluate(() => {
    const { frames, longTasks, start } = window.tripMateBench;
    const end = performance.now();
    performance.mark('tripmate-rapid-navigation-end');
    const sorted = [...frames].sort((a, b) => a - b);
    return {
      durationMs: end - start, frames: frames.length,
      frameP95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
      frameOverBudget16_7: frames.filter(duration => duration > 16.7).length,
      frameOverBudget16_7Percent: frames.length ?
        frames.filter(duration => duration > 16.7).length / frames.length * 100 : null,
      longTasks: longTasks.filter(task => task.start >= start && task.start <= end),
    };
  });
  const traceComplete = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.end');
  const { stream } = await traceComplete;
  const trace = [];
  for (;;) {
    const chunk = await cdp.send('IO.read', { handle: stream });
    trace.push(chunk.base64Encoded ? Buffer.from(chunk.data, 'base64') : Buffer.from(chunk.data));
    if (chunk.eof) break;
  }
  await cdp.send('IO.close', { handle: stream });
  const { gzipSync } = await import('node:zlib');
  await writeFile(path.join(dest, 'rapid-navigation.trace.json.gz'), gzipSync(Buffer.concat(trace)));

  const trips = await label('Trips').boundingBox();
  const explore = await label('Explore').boundingBox();
  if (trips && explore) {
    for (const box of [trips, explore]) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(35);
    }
    await page.screenshot({ path: path.join(dest, 'rapid-navigation.png') });
  }
  }

  await check('story-reply', async () => {
    await navigate('Community', '/community');
    await click(phase === 'before' ? '@thu.ha' : /Story @thu\.ha/);
    const input = page.getByRole('textbox').last();
    await enterText(input, 'v71-reply-check-Thu-Ha');
    if (phase === 'before') {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await click(/Tin nhắn/);
    } else {
      await click('Gửi phản hồi Story');
      await click('Mở cuộc trò chuyện');
    }
    await label(/v71-reply-check-Thu-Ha/).first().waitFor({ timeout: 5000 });
    await page.screenshot({ path: path.join(dest, 'story-reply-destination.png') });
    const expected = phase === 'before' ? /Nhóm chat chuyến đi/ : /Trò chuyện trực tiếp/;
    await label(expected).waitFor({ timeout: 5000 });
  });

  if (phase !== 'before' && !process.env.TRIPMATE_BENCHMARK_ONLY) {
    await check('story-recipient-and-own-story', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Story @phuc/);
      await page.getByRole('button', { name: 'Đóng Story' }).waitFor({ timeout: 5000 });
      if (await page.getByRole('button', { name: 'Gửi phản hồi Story' }).count()) {
        throw new Error('Own Story accepted replies');
      }
      await page.screenshot({ path: path.join(dest, 'own-story.png') });
      await click('Đóng Story');
      await click(/Story @thu\.ha/);
      await enterText(page.getByRole('textbox').last(), 'v71-story-recipient-canary');
      await click('Gửi phản hồi Story');
      await page.getByRole('button', { name: 'Mở cuộc trò chuyện' }).waitFor();
      await click('Đóng Story');
      await account('Viewer (@thu.ha)');
      await click(/Tin nhắn \(Inbox\)/);
      await page.waitForURL(url => url.hash === '#/inbox');
      await page.getByRole('button', { name: /Phúc Nguyễn.*v71-story-recipient-canary/ }).click();
      await page.waitForURL(url => url.hash.startsWith('#/inbox?conversation='));
      await waitForText(/v71-story-recipient-canary/);
      await waitForText('Trò chuyện trực tiếp');
      await page.screenshot({ path: path.join(dest, 'story-reply-recipient.png') });
      await account('Owner (@phuc)');
    });

    await check('story-archive-owner-only', async () => {
      await reset();
      await navigate('Community', '/community');
      const publicStories = page.getByRole('button', { name: /^Story @phuc$/ });
      if (await publicStories.count() !== 1) throw new Error('Expired story appears in the public tray');
      await click(/Tài khoản @/);
      await click('Hồ sơ của tôi');
      await page.waitForURL(url => url.hash === '#/profile/phuc');
      await click('Kho Story');
      await click(/Một buổi chiều trên vịnh Hạ Long/);
      await waitForText(/Một buổi chiều trên vịnh Hạ Long/);
      if (await page.getByRole('textbox').count()) throw new Error('Archived story accepted a reply');
      await page.screenshot({ path: path.join(dest, 'story-private-archive.png') });
      await click('Đóng Story');
      await account('Visitor (@lananh)');
      await page.getByRole('button', { name: /Tài khoản @lananh/ }).waitFor();
      if (await page.getByRole('button', { name: 'Kho Story' }).count()) {
        throw new Error('Other accounts can open Phúc’s archive');
      }
      await click(/Tài khoản @/);
      await click('Hồ sơ của tôi');
      await page.waitForURL(url => url.hash === '#/profile/lananh');
      await click('Kho Story');
      await waitForText(/Chưa có Story hết hạn/);
    });

    await check('bidirectional-block-hides-content-and-direct-chat', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => /^#\/community\/post\/post_hoian/.test(url.hash));
      await page.getByRole('button', { name: /Thu Hà.*Hội An/ }).first().click();
      await page.waitForURL(url => url.hash === '#/profile/thu.ha');
      await click('Chặn');
      await waitForText(/Bạn đã chặn @thu\.ha/);
      await navigate('Community', '/community');
      if (await page.getByRole('button', { name: /Story @thu\.ha/ }).count()) {
        throw new Error('Blocker can still see the other account’s story');
      }
      await account('Viewer (@thu.ha)');
      await page.getByRole('button', { name: /Tài khoản @thu\.ha/ }).waitFor();
      if (await page.getByRole('button', { name: /Story @phuc/ }).count()) {
        throw new Error('Blocked account can still see the blocker’s story');
      }
      await click(/Tin nhắn \(Inbox\)/);
      await page.waitForURL(url => url.hash.startsWith('#/inbox'));
      await page.getByRole('button', { name: /Chuyến Đà Nẵng – Hội An/ }).waitFor();
      if (await page.getByRole('button', { name: /^P?\s*Phúc Nguyễn/ }).count()) {
        throw new Error('Existing direct chat remains accessible through Inbox');
      }
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await typeInto('Tìm kiếm', 'effortless MRT links');
      await page.keyboard.press('Enter');
      await waitForText(/Không tìm thấy kết quả phù hợp/);
    });

    await check('explore-guides-respect-author-blocks', async () => {
      await reset();
      const hiddenGuide = /Đà Lạt 2 ngày cho người đi lần đầu/;
      await navigate('Explore', '/explore');
      await waitForText(hiddenGuide);
      await page.evaluate(() => { location.hash = '/profile/thu.ha'; });
      await page.waitForURL(url => url.hash === '#/profile/thu.ha');
      await click('Chặn');
      await waitForText(/Bạn đã chặn @thu\.ha/);
      await navigate('Explore', '/explore');
      await waitForText(/Đà Nẵng – Hội An 2 ngày · Biển xanh và phố cổ/);
      if ((await page.locator('body').ariaSnapshot()).match(hiddenGuide)) {
        throw new Error('Explore lists a guide from a blocked author');
      }
      await click('Đọc cẩm nang nổi bật');
      await page.waitForURL(url => url.hash === '#/guide/gd_hoian_3n2d');
      await navigate('Today', '/today');
      await click('Xem cẩm nang');
      await page.waitForURL(url => url.hash === '#/guide/gd_hoian_3n2d');
      await navigate('Today', '/today');
      await click('Tạo mới');
      await click(/Mở cẩm nang \(Living Guide\)/);
      await page.getByRole('button', { name: 'Đóng', exact: true }).waitFor({ state: 'hidden' });
      await page.waitForURL(url => url.hash === '#/guide/gd_hoian_3n2d');
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await typeInto('Tìm kiếm', 'Đà Lạt 2 ngày cho người đi lần đầu');
      await page.keyboard.press('Enter');
      await waitForText(/Không tìm thấy kết quả phù hợp/);

      await navigate('Saved', '/saved');
      await click(/Quán ngon & Cẩm nang/);
      const unavailable = page.getByRole('img', { name: /Nội dung không còn khả dụng/ }).first();
      await unavailable.waitFor();
      if ((await page.locator('body').ariaSnapshot()).includes('Đà Lạt 3N2Đ — Lịch trình cho người đi lần đầu')) {
        throw new Error('Saved exposes the blocked guide title');
      }
      await page.evaluate(() => { location.hash = '/guide/gd_dalat_3n2d'; });
      await page.waitForURL(url => url.hash === '#/guide/gd_dalat_3n2d');
      await waitForText('Không tìm thấy cẩm nang');

      await page.evaluate(() => { location.hash = '/profile/minhduc'; });
      await page.waitForURL(url => url.hash === '#/profile/minhduc');
      await click('Chặn');
      await waitForText(/Bạn đã chặn @minhduc/);
      await navigate('Explore', '/explore');
      await waitForText('Chưa có cẩm nang phù hợp');
      await page.getByRole('button', { name: 'Đọc cẩm nang nổi bật' }).waitFor({ state: 'hidden' });
      await page.mouse.move(660, 580);
      await page.mouse.wheel(0, 2600);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({ path: path.join(dest, 'explore-no-visible-guides.png') });
      await navigate('Today', '/today');
      await click('Xem cẩm nang');
      await page.waitForURL(url => url.hash === '#/explore');
    });

    await check('trip-detail-to-explore-no-stale-layer', async () => {
      await reset();
      await navigate('Trips', '/trips');
      await click(/Đà Nẵng – Hội An/);
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
      await navigate('Explore', '/explore');
      const exploreAction = page.getByRole('button', { name: 'Tìm kiếm nâng cao' });
      await exploreAction.waitFor();
      if (await page.getByRole('button', { name: 'Mở Day Planner' }).count()) {
        throw new Error('Trip detail remained in the active Explore layer');
      }
      await page.screenshot({ path: path.join(dest, 'trip-detail-to-explore.png') });
      for (let iteration = 0; iteration < 4; iteration++) {
        await page.getByRole('button', { name: 'Trips', exact: true }).click();
        await page.getByRole('button', { name: 'Explore', exact: true }).click();
      }
      await page.waitForURL(url => url.hash === '#/explore');
      await exploreAction.waitFor();
    });

    await check('offline-vietnamese-symbols-and-story-reaction', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await page.getByRole('button', { name: /Phố cổ Hội An ★/ }).waitFor();
      await navigate('Community', '/community');
      await click(/Story @thu\.ha/);
      await click(/Thả tim|Thích Story/);
      await click('Mở cuộc trò chuyện');
      await waitForText(/Trò chuyện trực tiếp/);
      await waitForText(/❤/);
      await page.screenshot({ path: path.join(dest, 'offline-symbols.png') });
      if (receipt.externalRequests.length) throw new Error('Runtime requested a nonlocal resource');
    });

    await check('slow-media-keeps-feed-frame', async () => {
      const photo = '**/assets/assets/v71/hoi-an.webp';
      let releasePhoto;
      const pending = new Promise(resolve => { releasePhoto = resolve; });
      const delayPhoto = async route => {
        await pending;
        await route.continue();
      };
      await context.route(photo, delayPhoto);
      try {
        await reset();
        const loading = page.waitForRequest(photo);
        await navigate('Community', '/community');
        await loading;
        const button = page.getByRole('button', { name: 'Mở bài viết' }).first();
        const before = await button.boundingBox();
        if (!before || before.height < 200) throw new Error('Loading media collapsed the feed card');
        releasePhoto();
        await waitForHoiAnPhoto();
        const after = await button.boundingBox();
        if (!after || Math.abs(before.height - after.height) > 1) {
          throw new Error('The feed frame shifted after the photograph decoded');
        }
      } finally {
        releasePhoto();
        await context.unroute(photo, delayPhoto);
      }
    });

    await check('post-browser-history-and-thread', async () => {
      await reset();
      await navigate('Community', '/community');
      await click('Đang theo dõi');
      await page.mouse.move(630, 700);
      await page.mouse.wheel(0, 340);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await waitForText(/Bình luận \(100\)/);
      await waitForHoiAnPhoto();
      const firstComment = page.getByRole('group', { name: /Ánh sáng đẹp quá/ });
      const initiallyLiked = firstComment.getByRole('button', { name: /^Bỏ thích bình luận/ });
      await initiallyLiked.press('Enter');
      await firstComment.getByRole('button', { name: /^Thích bình luận/ }).click();
      await initiallyLiked.waitFor();
      await page.screenshot({ path: path.join(dest, 'post-detail.png') });
      await page.mouse.move(1120, 570);
      await page.mouse.wheel(0, 1750);
      const composer = page.getByRole('textbox', { name: 'Viết bình luận' });
      await click('Bình luận');
      await waitForFocusedValue('');
      await page.keyboard.type('v71-browser-comment');
      await waitForFocusedValue('v71-browser-comment');
      await click('Đóng bài viết');
      const feed = url => /^#\/community(?:\?media=\d+)?$/.test(url.hash);
      await page.waitForURL(feed);
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await composer.first().click();
      await waitForFocusedValue('v71-browser-comment');
      await page.goBack({ timeout: 5000 });
      await page.waitForURL(feed);
      await page.goForward({ timeout: 5000 });
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      const reopened = page.getByRole('textbox', { name: 'Viết bình luận' }).first();
      await reopened.click();
      await waitForFocusedValue('v71-browser-comment');
      await click('Gửi bình luận');
      await waitForText(/v71-browser-comment/);
      await waitForText(/Bình luận \(101\)/);
      await page.getByRole('group', { name: /Vừa xong.*v71-browser-comment/ }).waitFor();
      await click('Bình luận');
      await waitForFocusedValue('');
      await page.screenshot({ path: path.join(dest, 'post-comment-pinned.png') });
    });

    await check('composer-account-draft-isolation', async () => {
      await reset();
      await navigate('Community', '/community');
      await click('Đăng bài');
      await page.waitForURL(url => url.hash === '#/compose');
      const caption = page.getByRole('textbox', { name: 'Nội dung bài viết' }).first();
      await enterText(caption, 'v71-actor-private-draft');
      await click('Lưu nháp');
      await account('Visitor (@lananh)');
      await waitForText(/Tài khoản @lananh/);
      await caption.click();
      if (await page.locator('textarea:focus,input:focus').inputValue()) {
        throw new Error('Old account draft in input');
      }
      if (await page.getByRole('checkbox', { name: 'v71-actor-private-draft' }).count()) {
        throw new Error('Old account draft in list');
      }
      await account('Owner (@phuc)');
      await waitForText(/Tài khoản @phuc/);
      await page.getByRole('checkbox', { name: 'v71-actor-private-draft' }).click();
      await caption.click();
      await waitForFocusedValue('v71-actor-private-draft');
      await page.screenshot({ path: path.join(dest, 'composer-draft-recovered.png') });
    });
  }

  if (phase !== 'before' && !process.env.TRIPMATE_BENCHMARK_ONLY) {
    await check('A-post-place-save-collection-trip', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await click('Phố cổ Hội An');
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await click(/Lưu địa điểm|^Lưu$|^Đã lưu$/);
      const collection = page.getByRole('dialog');
      await collection.getByRole('textbox', { name: 'Tên bộ sưu tập mới' }).click();
      await verifyFocusedEditorFitsViewport();
      await page.keyboard.type('V71 điểm muốn đi');
      await waitForFocusedValue('V71 điểm muốn đi');
      await collection.getByRole('button', { name: 'Tạo', exact: true }).click();
      await collection.getByRole('checkbox', { name: /V71 điểm muốn đi/, checked: true }).waitFor();
      await page.keyboard.press('Escape');
      await collection.waitFor({ state: 'hidden' });
      await navigate('Saved', '/saved');
      await click(/V71 điểm muốn đi/);
      await click(/Chọn Phố cổ Hội An/);
      await click(/Tạo chuyến đi từ 1 địa điểm/);
      await page.waitForURL(url => /#\/trips\/trip_\d+\/planner/.test(url.hash));
      await waitForText(/Phố cổ Hội An/);
    });

    await check('saved-collection-rename-delete-and-owner-isolation', async () => {
      await reset();
      await navigate('Saved', '/saved');
      await click('Biển và đảo (19)');
      const sonTra = page.getByRole('checkbox', { name: /^Chọn Bán đảo Sơn Trà/ });
      await sonTra.waitFor();
      await click('Tuỳ chọn bộ sưu tập');
      await click('Đổi tên bộ sưu tập');
      await page.getByRole('textbox', { name: 'Tên bộ sưu tập' }).click();
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      await click('Lưu tên');
      await waitForText(/Nhập tên bộ sưu tập/);
      await typeInto('Tên bộ sưu tập', 'Bờ biển Việt Nam');
      await page.keyboard.press('Enter');
      await page.getByRole('checkbox', { name: 'Bờ biển Việt Nam (19)' }).waitFor();
      await sonTra.waitFor();
      await page.screenshot({ path: path.join(dest, 'saved-collection-renamed.png') });
      await account('Visitor (@lananh)');
      if (await page.getByText(/Bờ biển Việt Nam/).count()) {
        throw new Error('Visitor can see another account’s collection');
      }
      await account('Owner (@phuc)');
      await click('Bờ biển Việt Nam (19)');
      await click('Tuỳ chọn bộ sưu tập');
      await click('Xoá bộ sưu tập');
      await click('Huỷ');
      await sonTra.waitFor();
      await click('Tuỳ chọn bộ sưu tập');
      await click('Xoá bộ sưu tập');
      const confirmation = page.getByRole('alertdialog');
      await confirmation.getByRole('button', { name: 'Xoá bộ sưu tập' }).click();
      await waitForText(/Đã lưu & Bộ sưu tập \(31\)/);
      await click('Di sản & Phố cổ (11)');
      await page.getByRole('checkbox', { name: /^Chọn Phố cổ Hội An/ }).waitFor();
      if (await page.getByText(/Bờ biển Việt Nam/).count()) {
        throw new Error('Deleted collection is still visible');
      }
      await typeInto('+ Tạo bộ sưu tập...', 'Địa điểm cho kỳ nghỉ');
      await page.keyboard.press('Enter');
      await page.getByRole('checkbox', { name: 'Địa điểm cho kỳ nghỉ (0)', checked: true }).waitFor();
      await waitForText(/Bộ sưu tập còn trống/);

      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(new URL('?ui-text-scale=2', origin).href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await navigate('Đã lưu', '/saved');
      await click('Biển và đảo (19)');
      await click('Tuỳ chọn bộ sưu tập');
      await click('Đổi tên bộ sưu tập');
      await page.getByRole('textbox', { name: 'Tên bộ sưu tập' }).click();
      await verifyFocusedEditorFitsViewport();
      await page.screenshot({ path: path.join(dest, 'saved-collection-rename-mobile-200.png') });
      await click('Huỷ');
    });

    await check('BR18-saved-pagination-multi-select-and-planner', async () => {
      await reset();
      await navigate('Saved', '/saved');
      await waitForText(/Đã lưu & Bộ sưu tập \(50\)/);
      await page.mouse.move(650, 740);
      const more = page.getByRole('button', { name: 'Xem thêm mục đã lưu', exact: true });
      for (let i = 0; i < 12 && !await more.count(); i++) {
        await page.mouse.wheel(0, 600);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      await more.click();
      for (let i = 0; i < 12; i++) {
        if (await page.getByRole('checkbox', { name: /Mục đã lưu #50/ }).count()) break;
        if (await more.count()) await more.click();
        await page.mouse.wheel(0, 700);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      await page.getByRole('checkbox', { name: /Mục đã lưu #50/ }).waitFor();

      await navigate('Today', '/today');
      await navigate('Saved', '/saved');
      await page.mouse.move(650, 450);
      await page.mouse.wheel(0, -10000);
      await click(/Di sản & Phố cổ/);
      const hoiAn = page.getByRole('checkbox', { name: /^Chọn Phố cổ Hội An/ });
      await hoiAn.press('Space');
      await click(/Biển và đảo/);
      const beach = page.getByRole('checkbox', { name: /^Chọn Bán đảo Sơn Trà/ });
      await beach.press('Space');
      await click(/Wishlist châu Á/);
      const dalat = page.getByRole('checkbox', { name: /^Chọn Hồ Xuân Hương/ });
      await dalat.press('Space');
      await page.getByRole('button', { name: 'Tạo chuyến đi từ 3 địa điểm' }).waitFor();
      await click(/Bỏ chọn Bán đảo Sơn Trà/);
      await page.getByRole('button', { name: 'Tạo chuyến đi từ 2 địa điểm' }).waitFor();
      await page.screenshot({ path: path.join(dest, 'saved-selection-across-collections.png') });
      await click('Tạo chuyến đi từ 2 địa điểm');
      await page.waitForURL(url => /#\/trips\/trip_\d+\/planner$/.test(url.hash));
      await waitForText(/Phố cổ Hội An/);
      await waitForText(/Hồ Xuân Hương/);
      await page.getByRole('button', { name: /Ngày 1 2 hoạt động/ }).waitFor();
      if ((await page.locator('body').ariaSnapshot()).includes('Bán đảo Sơn Trà')) {
        throw new Error('Planner kept a place that was deselected');
      }
    });

    await check('B-follow-following-notification', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Lan Anh/);
      await page.waitForURL(url => url.hash === '#/profile/lananh');
      await click('Theo dõi');
      await waitForText('Đang theo dõi');
      await navigate('Community', '/community');
      await click('Đang theo dõi');
      await page.mouse.move(600, 700);
      await page.mouse.wheel(0, 4900);
      await waitForText(/Nhật ký ngắn về cung đường đèo Hải Vân/);
      await account('Visitor (@lananh)');
      await click(/^Thông báo(?: \d+)?$/);
      await click(/đã bắt đầu theo dõi bạn/);
      await page.waitForURL(url => url.hash === '#/profile/phuc');
    });

    await check('C-comment-reply-notification', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await click('Trả lời');
      await waitForText(/Đang trả lời @minhduc/);
      await typeInto('Viết bình luận', 'v71-luan-tra-loi');
      await click('Gửi bình luận');
      await waitForText(/v71-luan-tra-loi/);
      await click('Đóng bài viết');
      await account('Editor (@minhduc)');
      await click(/^Thông báo(?: \d+)?$/);
      await click(/đã trả lời trong cuộc thảo luận/);
      await page.waitForURL(url => /#\/post\/post_hoian\?comment=/.test(url.hash));
      await waitForText(/v71-luan-tra-loi/);
      const permalink = page.url();
      await page.setViewportSize({ width: 390, height: 844 });
      const sheet = page.getByRole('dialog', { name: 'Bình luận', exact: true });
      await sheet.getByRole('group', { name: /v71-luan-tra-loi/ }).waitFor();
      await page.screenshot({ path: path.join(dest, 'linked-comment-phone.png') });
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'hidden' });
      if (page.url() !== permalink) throw new Error('Closing the comment sheet changed its permalink');
    });

    await check('B-private-follow-denial-and-acceptance', async () => {
      await reset();
      await account('Visitor (@lananh)');
      await click(/Tài khoản @/);
      await click('Hồ sơ của tôi');
      await page.waitForURL(url => url.hash === '#/profile/lananh');
      await click('Chỉnh sửa hồ sơ');
      await page.getByRole('switch', { name: 'Tài khoản riêng tư' }).click();
      await click('Lưu hồ sơ');
      await account('Owner (@phuc)');
      const locked = page.getByText(/Đây là tài khoản riêng tư/).first();
      await locked.waitFor();
      await click('Theo dõi');
      await waitForText(/Đã gửi yêu cầu/);
      await locked.waitFor();
      await account('Visitor (@lananh)');
      await click(/Yêu cầu theo dõi \(1\)/);
      await click('Từ chối');
      await waitForText(/Bạn chưa có yêu cầu theo dõi/);
      await page.getByRole('alertdialog').getByRole('button', { name: 'Đóng', exact: true }).click();
      await account('Owner (@phuc)');
      await locked.waitFor();
      await click('Theo dõi');
      await waitForText(/Đã gửi yêu cầu/);
      await account('Visitor (@lananh)');
      await click(/Yêu cầu theo dõi \(1\)/);
      await click('Chấp nhận');
      await waitForText(/Bạn chưa có yêu cầu theo dõi/);
      await page.getByRole('alertdialog').getByRole('button', { name: 'Đóng', exact: true }).click();
      await account('Owner (@phuc)');
      await locked.waitFor({ state: 'hidden' });
      await page.getByRole('checkbox', { name: /Bài viết \(1\)/ }).waitFor();
      await page.getByRole('button', { name: 'Đang theo dõi', exact: true }).click();
      await locked.waitFor();
    });

    await check('C-reply-failure-and-retry', async () => {
      await reset();
      const simulateFailure = page.getByRole('switch', { name: /Mô phỏng lỗi gửi/ });
      await settings();
      await simulateFailure.click();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await click('Trả lời');
      const marker = 'v71-tra-loi-thu-lai-mot-lan';
      await typeInto('Viết bình luận', marker);
      await click('Gửi bình luận');
      await waitForText(/Gửi thất bại · Thử lại/);
      await click('Đóng bài viết');
      await account('Editor (@minhduc)');
      await click('Thông báo');
      if ((await page.getByRole('dialog').ariaSnapshot()).includes('đã trả lời trong cuộc thảo luận')) {
        throw new Error('A failed comment sent a recipient notification');
      }
      await click('Đóng thông báo');
      await account('Owner (@phuc)');
      await settings();
      await simulateFailure.click();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.getByRole('button', { name: /Xem \d+ phản hồi của Minh Đức/ }).click();
      await click('Gửi thất bại · Thử lại');
      await waitForText(/v71-tra-loi-thu-lai-mot-lan/);
      await click('Đóng bài viết');
      await account('Editor (@minhduc)');
      await click('Thông báo');
      const notifications = await page.getByRole('dialog').ariaSnapshot();
      if (notifications.split('đã trả lời trong cuộc thảo luận').length !== 2) {
        throw new Error('Expected exactly one reply notification');
      }
      await click(/đã trả lời trong cuộc thảo luận/);
      await page.waitForURL(url => /#\/post\/post_hoian\?comment=/.test(url.hash));
      await waitForText(/v71-tra-loi-thu-lai-mot-lan/);
    });

    await check('E-search-place-planner-today', async () => {
      await reset();
      await navigate('Today', '/today');
      const summary = page.getByRole('button', { name: /Đà Nẵng – Hội An.*hoạt động/ }).first();
      const activityCount = async () => {
        const snapshot = await summary.ariaSnapshot();
        const count = /· (\d+) hoạt động/.exec(snapshot)?.[1];
        if (!count) throw new Error('Today does not show the upcoming trip activity count');
        return Number(count);
      };
      const before = await activityCount();
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await page.waitForURL(url => url.hash.startsWith('#/search'));
      await page.getByRole('textbox', { name: /^Tìm kiếm(?: |$)/ }).first().click();
      await verifyFocusedEditorFitsViewport();
      await page.keyboard.type('v71-no-search-match');
      await waitForFocusedValue('v71-no-search-match');
      await page.getByRole('group', { name: /Không tìm thấy kết quả phù hợp/ }).waitFor();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText('Hoi An');
      const result = page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).first();
      await result.waitFor();
      await page.keyboard.press('Enter');
      await result.click();
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await page.goBack();
      await page.waitForURL(url => url.hash.startsWith('#/search'));
      await page.getByRole('textbox', { name: 'Tìm kiếm' }).first().click();
      await waitForFocusedValue('Hoi An');
      await result.click();
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await account('Guest');
      await page.getByRole('button', { name: /Tài khoản @guest/ }).waitFor();
      await click('Thêm vào chuyến đi');
      await waitForText('Đăng nhập để tiếp tục');
      if (await page.getByRole('button', { name: 'Thêm & mở Planner' }).count()) {
        throw new Error('Guest can add an activity without signing in');
      }
      await click('Để sau');
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await click('Thêm vào chuyến đi');
      await waitForText('Đăng nhập để tiếp tục');
      await click('Đăng nhập (@phuc)');
      await click('Thêm & mở Planner');
      await page.waitForURL(url => /#\/trips\/[^/]+\/planner/.test(url.hash));
      await waitForText(/Phố cổ Hội An/);
      await navigate('Today', '/today');
      if (await activityCount() !== before + 1) throw new Error('Today did not reflect the planner update');
      await summary.click();
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
    });

    await check('search-editor-focus-is-scoped-to-active-tab', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await page.waitForURL(url => url.hash.startsWith('#/search'));
      await typeInto('Tìm kiếm', 'Hoi An');
      await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).waitFor();
      await navigate('Trips', '/trips');
      await page.waitForFunction(() => !document.activeElement?.matches('input,textarea'));
      await page.keyboard.press('Tab');
      await page.keyboard.insertText('v71-hidden-editor');
      await page.goBack();
      await page.waitForURL(url => url.hash.startsWith('#/search'));
      const query = page.getByRole('textbox', { name: /^Tìm kiếm(?: |$)/ }).first();
      await query.click();
      await waitForFocusedValue('Hoi An');
      await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).waitFor();
    });

    await check('search-suggestions-and-results-tolerate-vietnamese-typing', async () => {
      await reset();
      await click(/Tìm địa điểm, chuyến đi, cẩm nang/);
      const dialog = page.getByRole('dialog').first();
      await enterText(dialog.getByRole('textbox'), 'Hoi An');
      await dialog.getByText(/Phố cổ Hội An/).first().waitFor({ timeout: 3500 });
      await page.screenshot({ path: path.join(dest, 'quick-search-vietnamese.png') });
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await typeInto('Tìm kiếm', 'Da Nang Hoi An 3 ngay 2 dem');
      await page.keyboard.press('Enter');
      await waitForText(/Lịch trình công khai \(1\)/);
      await click(/Đà Nẵng – Hội An 3 ngày 2 đêm/);
      await page.waitForURL(url => url.hash === '#/publication/pub_hoian_3n2d');
    });

    await check('E-keyboard-clear-search-query', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await page.waitForURL(url => url.hash.startsWith('#/search'));
      await typeInto('Tìm kiếm', 'v71-query-to-clear');
      await page.getByRole('group', { name: /Không tìm thấy kết quả phù hợp/ }).waitFor();
      const clear = page.getByRole('button', { name: 'Xoá từ khoá', exact: true });
      await clear.waitFor();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await clear.waitFor({ state: 'hidden' });
      await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).first().waitFor();
      const query = page.getByRole('textbox', { name: /^Tìm kiếm(?: |$)/ }).first();
      await query.click();
      if (await query.inputValue() !== '') throw new Error('Keyboard clear left text in Search');
      await page.screenshot({ path: path.join(dest, 'search-keyboard-cleared.png') });
    });

    await check('F-guide-partial-copy-stays-independent', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await click('Đọc cẩm nang nổi bật');
      await page.waitForURL(url => url.hash === '#/guide/gd_dalat_3n2d');
      await click('Dùng lịch trình này');
      await page.getByRole('checkbox', { name: /^Ngày 2/ }).click();
      await click(/Sao chép \(\d+ ngày\)/);
      await page.waitForURL(url => /#\/trips\/trip_gd_\d+\/planner/.test(url.hash));
      await waitForText(/1 ngày · 2 hoạt động/);
      const copy = page.url();
      await click('Thêm hoạt động');
      await typeInto('Tên hoạt động', 'v71-chi-co-trong-ban-sao');
      await click('Thêm');
      await waitForText(/v71-chi-co-trong-ban-sao/);
      await page.goBack();
      await page.waitForURL(url => url.hash === '#/guide/gd_dalat_3n2d');
      await waitForText(/Lịch trình gợi ý/);
      if (await label(/v71-chi-co-trong-ban-sao/).count()) {
        throw new Error('Editing the copy changed the guide source');
      }
      await page.goForward();
      await page.waitForURL(copy);
      await waitForText(/v71-chi-co-trong-ban-sao/);
    });

    await check('F-guide-editor-publishes-notes-and-preserves-existing-copies', async () => {
      await reset();
      const guide = '#/guide/gd_dalat_3n2d';
      const open = async hash => {
        await page.evaluate(hash => { location.hash = hash; }, hash);
        await page.waitForURL(url => url.hash === hash);
      };
      const copyDayTwo = async () => {
        await click('Dùng lịch trình này');
        await page.getByRole('checkbox', { name: /^Ngày 1/, checked: true }).click();
        await page.getByRole('checkbox', { name: /^Ngày 2/, checked: true }).waitFor();
        await click(/Sao chép \(\d+ ngày\)/);
        await page.waitForURL(url => /#\/trips\/trip_gd_\d+\/planner/.test(url.hash));
        await waitForText(/Đồi chè Cầu Đất đón bình minh/);
        return new URL(page.url()).hash;
      };
      const published = 'Quán cà phê đồi chè mở từ 05:30 vào cuối tuần.';
      const rejected = 'Thử nghiệm: bỏ điểm Đồi chè khỏi lịch trình.';
      await open(guide);
      await waitForText(/Phiên bản 1 · Bản sao lịch trình/);
      if (await page.getByRole('button', { name: 'Sửa ghi chú lịch trình' }).count()) {
        throw new Error('A reader was offered the author editor');
      }
      const proposal = page.getByRole('textbox', { name: 'Nội dung góp ý' });
      const proposalBeforeScroll = await proposal.boundingBox();
      if (!proposalBeforeScroll) throw new Error('Guide proposal field is missing');
      await page.mouse.move(viewport.width / 2, viewport.height * 0.75);
      await page.mouse.wheel(0, proposalBeforeScroll.y - (viewport.height - 50));
      await page.waitForFunction(node => {
        const { top } = node.getBoundingClientRect();
        return top > innerHeight - 80 && top < innerHeight - 20;
      }, await proposal.elementHandle());
      const proposalAtFold = await proposal.boundingBox();
      await page.mouse.click(proposalAtFold.x + 40, proposalAtFold.y + 12);
      await verifyFocusedEditorFitsViewport();
      await page.keyboard.insertText(rejected);
      await waitForFocusedValue(rejected);
      await click('Gửi đề xuất');
      await waitForText(/Chờ xem xét/);
      const oldCopy = await copyDayTwo();
      await open(guide);
      await account('Visitor (@lananh)');
      await page.getByRole('textbox', { name: 'Nội dung góp ý' }).waitFor();
      if (await label(rejected).count()) throw new Error('Another reader saw a private proposal');
      await account('Viewer (@thu.ha)');
      await waitForText(/Thử nghiệm: bỏ điểm Đồi chè khỏi lịch trình/);
      await click('Từ chối');
      await waitForText(/Đã từ chối/);
      await waitForText(/Phiên bản 1 · Bản sao lịch trình/);
      await click('Áp dụng đề xuất');
      await click('Chọn hoạt động');
      await click(/Ngày 2 · Đồi chè Cầu Đất đón bình minh/);
      await click('Xuất bản cập nhật');
      await waitForText('Nhập ghi chú mới để xuất bản.');
      await page.getByRole('textbox', { name: 'Ghi chú công khai' }).click();
      await verifyFocusedEditorFitsViewport();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText(published);
      await waitForFocusedValue(published);
      await click('Xuất bản cập nhật');
      await waitForText(/Quán cà phê đồi chè mở từ 05:30 vào cuối tuần/);
      await waitForText(/Phiên bản 2 · Đồi chè Cầu Đất đón bình minh/);
      await waitForText(/Đã áp dụng/);
      await page.screenshot({ path: path.join(dest, 'guide-published-update.png') });

      await account('Owner (@phuc)');
      await waitForText(/Quán cà phê đồi chè mở từ 05:30 vào cuối tuần/);
      await waitForText(/Đã từ chối/);
      const newCopy = await copyDayTwo();
      await waitForText(/Quán cà phê đồi chè mở từ 05:30 vào cuối tuần/);
      await open(newCopy.replace('/planner', ''));
      await waitForText(/Bản sao độc lập.*Phiên bản 2/);
      await click('Mở cẩm nang nguồn');
      await page.waitForURL(url => url.hash === guide);
      await open(oldCopy);
      await waitForText(/Vùng chè phía đông Đà Lạt/);
      if (await label(published).count()) throw new Error('Publishing a guide update changed an earlier copy');
      await open(oldCopy.replace('/planner', ''));
      await waitForText(/Bản sao độc lập.*Phiên bản 1/);

      const mobile = new URL('?ui-text-scale=2', origin);
      mobile.hash = guide;
      await page.goto(mobile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await account('Viewer (@thu.ha)');
      await page.setViewportSize({ width: 360, height: 800 });
      await click('Sửa ghi chú lịch trình');
      await click('Chọn hoạt động');
      await click(/Ngày 2 · Đồi chè Cầu Đất đón bình minh/);
      await page.getByRole('textbox', { name: 'Ghi chú công khai' }).click();
      await verifyFocusedEditorFitsViewport();
      await page.screenshot({ path: path.join(dest, 'guide-author-editor-mobile-200.png') });
      await click('Huỷ');
      await waitForText(/Phiên bản 1 · Bản sao lịch trình/);
    });

    await check('F-guide-copy-place-to-existing-day-and-undo', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await click('Đọc cẩm nang nổi bật');
      await click('Dùng lịch trình này');
      await page.getByRole('switch', { name: /Chọn theo địa điểm/ }).click();
      await page.getByRole('checkbox', { name: /Đồi chè Cầu Đất/ }).click();
      await click(/Đích sao chép.*Tạo chuyến đi mới/);
      await click('Thêm vào Đà Nẵng – Hội An');
      await click(/Ngày đích.*Ngày 1/);
      await click(/Ngày 2 · Hội An cổ kính/);
      await click('Sao chép (1 địa điểm)');
      await page.waitForURL(url => url.hash === '#/trips/trip_danang/planner?day=2');
      await waitForText(/Đồi chè Cầu Đất đón bình minh/);
      if ((await page.locator('body').ariaSnapshot()).match(/Lẩu gà lá é & dạo chợ đêm|Dạo bộ Hồ Xuân Hương/)) {
        throw new Error('Unselected activities were copied');
      }
      await click('Hoàn tác');
      await label(/Đồi chè Cầu Đất đón bình minh/).waitFor({ state: 'hidden' });
    });

    await check('BR10-keyboard-reorder-undo-and-viewer', async () => {
      await reset();
      await navigate('Trips', '/trips');
      await click(/Đà Nẵng – Hội An/);
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
      await click('Mở Day Planner');
      await page.waitForURL(url => url.hash === '#/trips/trip_danang/planner');
      const arrival = 'Đến sân bay Đà Nẵng & ăn sáng Mì Quảng';
      const peninsularStop = 'Bán đảo Sơn Trà';
      const menu = title => page.getByRole('button', {
        name: `Tuỳ chọn hoạt động: ${title}`, exact: true,
      });
      const before = async (first, second) => {
        await menu(first).waitFor();
        await menu(second).waitFor();
        const firstRow = await menu(first).boundingBox();
        const secondRow = await menu(second).boundingBox();
        if (!firstRow || !secondRow || firstRow.y >= secondRow.y) {
          throw new Error(`Unexpected Planner order for ${first} and ${second}`);
        }
      };
      await before(arrival, peninsularStop);
      await menu(peninsularStop).press('Enter');
      await page.getByRole('menuitem', { name: 'Di chuyển lên', exact: true }).press('Enter');
      const undo = page.getByRole('button', { name: 'Hoàn tác', exact: true });
      await undo.waitFor();
      await before(peninsularStop, arrival);
      await page.screenshot({ path: path.join(dest, 'planner-keyboard-reordered.png') });
      await undo.press('Enter');
      await undo.waitFor({ state: 'hidden' });
      await before(arrival, peninsularStop);

      await account('Viewer (@thu.ha)');
      await waitForText(/Chế độ chỉ xem/);
      await menu(peninsularStop).waitFor({ state: 'hidden' });
      if (await undo.count()) throw new Error('Viewer can undo a Planner action');
      await account('Owner (@phuc)');
      await before(arrival, peninsularStop);
    });

    await check('G-invite-accept-collaborate-revoke', async () => {
      await reset();
      await navigate('Trips', '/trips');
      await click(/Đà Nẵng – Hội An/);
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
      await click(/^Đồng hành \(/);
      await page.getByRole('group', { name: /Lan Anh @lananh/ })
        .getByRole('button', { name: 'Mời Editor' }).click();
      await page.keyboard.press('Escape');
      await account('Visitor (@lananh)');
      await waitForText(/Bạn không có quyền xem chuyến đi này/);
      await click('Thông báo');
      await click(/đã mời bạn tham gia một chuyến đi/);
      await page.waitForURL(url => url.hash === '#/trips/trip_danang/invite');
      await click('Chấp nhận lời mời');
      await page.waitForURL(url => url.hash === '#/trips/trip_danang/planner');
      await click('Thêm hoạt động');
      await typeInto('Tên hoạt động', 'v71-hoat-dong-cong-tac');
      await click('Thêm');
      await waitForText(/v71-hoat-dong-cong-tac/);
      await account('Owner (@phuc)');
      await waitForText(/v71-hoat-dong-cong-tac/);
      await page.goBack();
      await page.goBack();
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
      await click(/^Đồng hành \(/);
      await page.getByRole('button', { name: /Lan Anh @lananh/ })
        .getByRole('button', { name: 'Thu hồi quyền' }).click();
      await page.keyboard.press('Escape');
      await click('Mở Day Planner');
      await account('Visitor (@lananh)');
      await waitForText(/Không thể mở Day Planner/);
      if (await page.getByRole('button', { name: 'Thêm hoạt động' }).count()) {
        throw new Error('Revoked editor still has planner editing controls');
      }
    });

    await check('H-private-trip-snapshot-community-copy', async () => {
      await reset();
      await navigate('Trips', '/trips');
      await click(/Đà Nẵng – Hội An/);
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
      await click('Ghi chú & Tài liệu riêng tư');
      await waitForText(/Vé máy bay SGN–DAD/);
      await page.keyboard.press('Escape');
      await click('Xuất bản công khai (Snapshot)');
      const marker = 'v71-snapshot-cong-khai';
      await page.getByRole('textbox', { name: 'Giới thiệu ngắn cho người xem' }).click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText(marker);
      await click('Xuất bản & xem bản công khai');
      await page.waitForURL(url => /#\/publication\/pub_\d+$/.test(url.hash));
      const publication = page.url();
      await waitForText(/Khám phá Đà Nẵng & Bán đảo Sơn Trà/);
      const publicView = await page.locator('body').ariaSnapshot();
      if (/SGN–DAD|VN112|Gọi tài xế|9\.000\.000/.test(publicView)) {
        throw new Error('Private trip data escaped into publication');
      }
      await page.screenshot({ path: path.join(dest, 'sanitized-publication.png') });
      await navigate('Community', '/community');
      await click('Đăng bài');
      const caption = 'v71-bai-viet-gan-hanh-trinh';
      await typeInto('Nội dung bài viết', caption);
      await click(/Đính kèm lịch trình hoặc cẩm nang Không đính kèm/);
      await click('Đà Nẵng – Hội An');
      await click('Xem trước');
      await click('Đăng bài');
      await page.waitForURL(url => /#\/post\/post_\d+$/.test(url.hash));
      await waitForText(/v71-bai-viet-gan-hanh-trinh/);
      await account('Visitor (@lananh)');
      await waitForText(/v71-bai-viet-gan-hanh-trinh/);
      await click('Mở lịch trình');
      await page.waitForURL(publication);
      await waitForText(/v71-snapshot-cong-khai/);
      if (await page.getByRole('button', { name: 'Thu hồi bản xuất bản' }).count()) {
        throw new Error('Visitor can revoke another account’s publication');
      }
      await click(/Dùng lịch trình này/);
      await click(/Sao chép \(\d+ ngày\)/);
      await page.waitForURL(url => /#\/trips\/trip_copy_\d+\/planner/.test(url.hash));
      await click('Thêm hoạt động');
      const privateActivity = 'v71-ban-sao-cua-lan-anh';
      await typeInto('Tên hoạt động', privateActivity);
      await click('Thêm');
      await waitForText(/v71-ban-sao-cua-lan-anh/);
      await account('Owner (@phuc)');
      await waitForText(/Không thể mở Day Planner/);
      await page.goBack();
      await page.waitForURL(publication);
      await waitForText(/v71-snapshot-cong-khai/);
      if ((await page.locator('body').ariaSnapshot()).includes(privateActivity)) {
        throw new Error('Editing the copy changed the public snapshot');
      }
    });

    await check('I-share-canonical-review', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await click('Phố cổ Hội An');
      await click('Viết đánh giá');
      await typeInto('Nội dung đánh giá', 'v71-danh-gia-canonical');
      await click('4 sao');
      await click('Đăng đánh giá');
      await click('Đánh giá (3)');
      await waitForText(/v71-danh-gia-canonical/);
      await click('Chia sẻ đánh giá');
      await page.waitForURL(url => /#\/post\/post_\d+/.test(url.hash));
      const sharedPost = page.url();
      await waitForText(/v71-danh-gia-canonical/);
      await page.goBack();
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await click('Đánh giá (3)');
      await waitForText(/v71-danh-gia-canonical/);
      await click('Sửa đánh giá');
      await page.getByRole('textbox', { name: 'Nội dung đánh giá' }).click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText('v71-danh-gia-cap-nhat');
      await click('2 sao');
      await click('Lưu cập nhật');
      await waitForText(/v71-danh-gia-cap-nhat/);
      await page.getByRole('checkbox', { name: 'Đánh giá (3)' }).waitFor();
      await click('Chia sẻ đánh giá');
      await page.waitForURL(sharedPost);
      await waitForText(/v71-danh-gia-cap-nhat/);

      await page.goBack();
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await account('Visitor (@lananh)');
      await click('Đánh giá (3)');
      await waitForText(/v71-danh-gia-cap-nhat/);
      const otherReviewActions = page.getByRole('button', {
        name: /^(Sửa|Xoá|Chia sẻ) đánh giá$/,
      });
      if (await otherReviewActions.count()) {
        throw new Error('A visitor can act as the owner of someone else’s review');
      }
      await click('Viết đánh giá');
      const visitorEditor = page.getByRole('textbox', { name: 'Nội dung đánh giá' });
      await visitorEditor.click();
      if (await visitorEditor.inputValue() !== '') {
        throw new Error('A new author inherited a previous author’s review');
      }
      await typeInto('Nội dung đánh giá', 'v71-danh-gia-rieng-lan-anh');
      await click('3 sao');
      await click('Đăng đánh giá');
      await page.getByRole('checkbox', { name: 'Đánh giá (4)' }).waitFor();
      await waitForText(/v71-danh-gia-rieng-lan-anh/);
      await waitForText(/v71-danh-gia-cap-nhat/);
    });

    await check('BR12-review-and-profile-drafts-are-private', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await click(/Phố cổ Hội An ★/);
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await click('Viết đánh giá');
      await typeInto('Nội dung đánh giá', 'v71-nhap-danh-gia-rieng');
      await click('2 sao');
      await page.keyboard.press('Escape');
      await click('Tiếp tục chỉnh sửa');
      const focusedEditor = () => page.locator('textarea:focus,input:focus').first();
      const review = page.getByRole('textbox', { name: 'Nội dung đánh giá' }).first();
      await review.click();
      await waitForFocusedValue('v71-nhap-danh-gia-rieng');
      await click('Huỷ');
      await click('Lưu nháp');
      await click('Đánh giá (2)');
      await account('Visitor (@lananh)');
      await click('Viết đánh giá');
      await review.click();
      if ((await focusedEditor().inputValue()).includes('v71-nhap-danh-gia-rieng')) {
        throw new Error('Review draft crossed account boundaries');
      }
      await click('Huỷ');
      await account('Owner (@phuc)');
      await click('Viết đánh giá');
      await waitForText(/Đã khôi phục bản nháp/);
      await review.click();
      await waitForFocusedValue('v71-nhap-danh-gia-rieng');
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText('v71-review-discard-this');
      await click('Huỷ');
      await click('Bỏ thay đổi');
      await click('Đánh giá (2)');
      await click('Viết đánh giá');
      await review.click();
      await waitForFocusedValue('v71-nhap-danh-gia-rieng');
      await page.screenshot({ path: path.join(dest, 'review-draft-recovered.png') });
      await click('Đăng đánh giá');
      await click('Đánh giá (3)');
      await waitForText(/v71-nhap-danh-gia-rieng/);
      const openOwnProfile = async () => {
        await click(/Tài khoản @/);
        await click('Hồ sơ của tôi');
        await click('Chỉnh sửa hồ sơ');
      };
      await openOwnProfile();
      const bio = page.getByRole('textbox', { name: 'Giới thiệu' }).first();
      await bio.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText('v71-nhap-ho-so-rieng');
      await page.keyboard.press('Escape');
      await click('Lưu nháp');
      await account('Visitor (@lananh)');
      await openOwnProfile();
      await bio.click();
      if ((await focusedEditor().inputValue()).includes('v71-nhap-ho-so-rieng')) {
        throw new Error('Profile draft crossed account boundaries');
      }
      await click('Huỷ');
      await account('Owner (@phuc)');
      await openOwnProfile();
      await waitForText(/Đã khôi phục bản nháp/);
      await bio.click();
      await waitForFocusedValue('v71-nhap-ho-so-rieng');
      await page.screenshot({ path: path.join(dest, 'profile-draft-recovered.png') });
      await click('Lưu hồ sơ');
      await waitForText(/v71-nhap-ho-so-rieng/);
      await click('Chỉnh sửa hồ sơ');
      if (await label(/Đã khôi phục bản nháp/).count()) {
        throw new Error('Publishing a profile did not clear its draft');
      }
      await click('Huỷ');
    });

    await check('BR14-collection-save-retry-and-post-state', async () => {
      await reset();
      await settings();
      await page.getByRole('switch', { name: /Mô phỏng lỗi gửi/ }).click();
      await page.getByRole('switch', { name: /Mô phỏng lỗi gửi/, checked: true }).waitFor();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await click('Tuỳ chọn bài viết');
      await click('Lưu vào bộ sưu tập');
      const dialog = page.getByRole('dialog');
      const asia = dialog.getByRole('checkbox', { name: /Wishlist châu Á/ });
      const saved = () => asia.getAttribute('aria-checked');
      if (await saved() !== 'false') throw new Error('Unexpected initial bookmark');
      await typeInto('Tên bộ sưu tập mới', 'v71-collection-failed');
      await waitForFocusedValue('v71-collection-failed');
      await dialog.getByRole('button', { name: 'Tạo', exact: true }).click();
      await waitForText('Chưa cập nhật mục đã lưu.');
      if (await dialog.getByRole('checkbox', { name: /v71-collection-failed/ }).count()) {
        throw new Error('A failed save left an empty collection');
      }
      await asia.click();
      await waitForText('Chưa cập nhật mục đã lưu.');
      await dialog.getByRole('button', { name: 'Thử lại', exact: true }).click();
      if (await saved() !== 'false') throw new Error('Failed bookmark changed collection state');
      await page.screenshot({ path: path.join(dest, 'saved-retry-offline.png') });
      await dialog.getByRole('button', { name: 'Tắt mô phỏng', exact: true }).click();
      await dialog.getByRole('button', { name: 'Thử lại', exact: true }).click();
      await dialog.getByRole('checkbox', { name: /Wishlist châu Á/, checked: true }).waitFor();
      await dialog.getByRole('button', { name: 'Đóng bộ sưu tập' }).click();
      await click('Bỏ thích bài viết');
      const like = page.getByRole('button', { name: /^Thích bài viết(?: Thích bài viết)?$/ }).first();
      await like.waitFor();
      await click('Đóng bài viết');

      await navigate('Saved', '/saved');
      await click(/Wishlist châu Á/);
      const bookmark = page.getByRole('img', { name: /Hội An lúc hoàng hôn thật sự/ });
      await bookmark.waitFor();
      // New saves are first in their collection. Verify the canonical destination after opening it.
      await page.getByRole('button', { name: 'Mở >', exact: true }).first().click();
      await page.waitForURL(url => url.hash === '#/post/post_hoian');
      await like.waitFor();
      await click('Bỏ lưu bài viết');
      const save = page.getByRole('button', { name: /^Lưu vào bộ sưu tập(?: Lưu vào bộ sưu tập)?$/ }).first();
      await save.waitFor();
      await click('Thích bài viết');
      await click(/Thu Hà.*Phố cổ Hội An/);
      await page.waitForURL(url => url.hash === '#/profile/thu.ha');
      await click(/Mở bài viết · Hội An lúc hoàng hôn thật sự/);
      await page.waitForURL(url => url.hash === '#/post/post_hoian');
      await page.getByRole('button', { name: /^Bỏ thích bài viết(?: Bỏ thích bài viết)?$/ }).first().waitFor();
      await save.waitFor();
      await navigate('Saved', '/saved');
      await click(/Wishlist châu Á/);
      await bookmark.waitFor({ state: 'hidden' });
    });

    await check('BR02-guest-like-save-and-message-consent', async () => {
      await reset();
      await account('Guest');
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      const guestPrompt = async (action, description) => {
        await click(action);
        await waitForText('Đăng nhập để tiếp tục');
        await waitForText(description);
      };
      await guestPrompt('Thích bài viết', /Đăng nhập bằng tài khoản TripMate để thích bài viết/);
      await click('Để sau');
      await page.getByRole('button', { name: 'Thích bài viết', exact: true }).waitFor();
      if (await page.getByRole('button', { name: 'Bỏ thích bài viết' }).count()) {
        throw new Error('Dismissing the guest prompt registered a like');
      }
      await guestPrompt('Lưu vào bộ sưu tập', /Đăng nhập bằng tài khoản TripMate để lưu vào bộ sưu tập/);
      await click('Để sau');
      await page.getByRole('button', { name: 'Lưu vào bộ sưu tập', exact: true }).waitFor();
      if (await page.getByRole('button', { name: 'Bỏ lưu bài viết' }).count()) {
        throw new Error('Dismissing the guest prompt saved a post');
      }
      await click(/Thu Hà.*Phố cổ Hội An/);
      await page.waitForURL(url => url.hash === '#/profile/thu.ha');
      await guestPrompt('Nhắn tin', /Đăng nhập bằng tài khoản TripMate để nhắn tin/);
      await click('Để sau');
      await page.waitForURL(url => url.hash === '#/profile/thu.ha');
      await guestPrompt('Nhắn tin', /Đăng nhập bằng tài khoản TripMate để nhắn tin/);
      await click('Đăng nhập (@phuc)');
      await page.waitForURL(url => url.hash === '#/inbox?conversation=conv_thuha');
      await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).waitFor();
    });

    await check('J-deleted-post-saved-inbox-search', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await click('Tuỳ chọn bài viết');
      const postMenu = page.getByRole('menu', { name: 'Popup menu' });
      await postMenu.waitFor();
      if (await postMenu.getByRole('menuitem', { name: 'Xoá bài viết', exact: true }).count()) {
        throw new Error('Non-author can delete this post');
      }
      await postMenu.getByRole('menuitem', { name: 'Chia sẻ bài viết', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Thu Hà' }).click();
      await click('Gửi (1)');
      await click('Đóng bài viết');
      await click('Tin nhắn (Inbox)');
      await click(/Thu Hà/);
      await page.getByRole('group', { name: /Đã chia sẻ một bài viết/ })
        .getByRole('button', { name: 'Mở bài viết' }).click();
      await page.waitForURL(url => url.hash === '#/post/post_hoian');
      await click('Trả lời');
      await waitForText(/Đang trả lời @minhduc/);
      await typeInto('Viết bình luận', 'v71-thong-bao-truoc-khi-xoa');
      await click('Gửi bình luận');
      await waitForText(/v71-thong-bao-truoc-khi-xoa/);
      await label(/Đang gửi…/).waitFor({ state: 'hidden' });
      await account('Editor (@minhduc)');
      await click('Thông báo');
      await waitForText(/đã trả lời trong cuộc thảo luận/);
      await click('Đóng thông báo');
      await account('Viewer (@thu.ha)');
      await click('Tuỳ chọn bài viết');
      await click('Xoá bài viết');
      await click('Xoá bài viết');
      await waitForText('Bài viết không còn khả dụng');
      await account('Editor (@minhduc)');
      await click('Thông báo');
      if ((await page.getByRole('dialog').ariaSnapshot()).includes('đã trả lời trong cuộc thảo luận')) {
        throw new Error('Deleted post still has an actionable notification');
      }
      await click('Đóng thông báo');
      await account('Owner (@phuc)');
      await waitForText('Bài viết không còn khả dụng');
      await navigate('Community', '/community');
      if ((await page.locator('body').ariaSnapshot()).includes('Hội An lúc hoàng hôn thật sự')) {
        throw new Error('Deleted post remains discoverable in feed');
      }
      await navigate('Saved', '/saved');
      await click(/Di sản/);
      await page.getByRole('checkbox', { name: /Di sản/, checked: true }).waitFor();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('flt-semantics[role="img"]'))
        .filter(node => node.getAttribute('aria-label')?.includes('Nội dung không còn khả dụng')).length === 1);
      await page.getByRole('img', { name: /Nội dung không còn khả dụng/ }).waitFor();
      await click('Tin nhắn (Inbox)');
      await click(/Thu Hà/);
      await waitForText('Bài viết không còn khả dụng');
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await typeInto('Tìm kiếm', 'Hội An lúc hoàng hôn thật sự rất bình yên');
      await page.keyboard.press('Enter');
      await page.getByRole('group', { name: /Không tìm thấy kết quả phù hợp/ }).waitFor();
    });

    await check('J-revoked-publication-post-inbox-saved', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await click('Mở lịch trình');
      await page.waitForURL(url => url.hash === '#/publication/pub_hoian_3n2d');
      await account('Viewer (@thu.ha)');
      await click('Thu hồi bản xuất bản');
      await waitForText('Bản xuất bản đã bị thu hồi hoặc không tồn tại');
      await account('Owner (@phuc)');
      await page.goBack();
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await waitForText(/Lịch trình đính kèm không còn khả dụng/);
      await click('Đóng bài viết');
      await navigate('Saved', '/saved');
      await click(/Di sản/);
      await page.getByRole('img', { name: /Nội dung không còn khả dụng/ }).waitFor();
      await click('Tin nhắn (Inbox)');
      await click(/Thu Hà/);
      await waitForText(/Lịch trình đính kèm không còn khả dụng/);
    });

    await check('J-notifications-respect-comment-and-post-takedowns', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      for (const text of ['v71-notice-kept', 'v71-notice-removed']) {
        await typeInto('Viết bình luận', text);
        await click('Gửi bình luận');
        await waitForText(new RegExp(text));
        await label(/Đang gửi…/).waitFor({ state: 'hidden' });
      }
      await click('Đóng bài viết');
      const openNotices = () => click(/^Thông báo(?: \d+)?$/);
      const commentNotice = /Phúc Nguyễn đã bình luận về bài viết của bạn/;
      const countNotices = async () => {
        const tree = await page.getByRole('dialog').ariaSnapshot();
        return (tree.match(new RegExp(commentNotice.source, 'g')) ?? []).length;
      };
      const openOperations = async () => {
        await account('Moderator');
        await click(/Tài khoản @/);
        await navigate('Hàng đợi Kiểm duyệt (Ops)', '/ops');
      };

      await account('Viewer (@thu.ha)');
      await openNotices();
      await waitForText(commentNotice);
      if (await countNotices() !== 2) throw new Error('Expected two comment notifications');
      await click(commentNotice);
      await page.waitForURL(url => /#\/post\/post_hoian\?comment=/.test(url.hash));
      await waitForText(/v71-notice-removed/);
      await click('Tuỳ chọn bình luận');
      await click('Báo cáo');
      await openOperations();
      await waitForText(/v71-notice-removed/);
      await click('Gỡ bình luận');

      await account('Viewer (@thu.ha)');
      await openNotices();
      if (await countNotices() !== 1) {
        throw new Error('Comment takedown left a notification for the removed comment');
      }
      await click(commentNotice);
      await page.waitForURL(url => /#\/post\/post_hoian\?comment=/.test(url.hash));
      await waitForText(/v71-notice-kept/);
      if ((await page.locator('body').ariaSnapshot()).includes('v71-notice-removed')) {
        throw new Error('Removed comment still appeared next to the retained one');
      }
      await account('Owner (@phuc)');
      await click('Tuỳ chọn bài viết');
      await click('Báo cáo bài viết');
      await openOperations();
      await click('Gỡ bài (Takedown)');

      await account('Viewer (@thu.ha)');
      await openNotices();
      if (await countNotices() !== 0) {
        throw new Error('Post takedown left a notification for the unavailable post');
      }
      await page.screenshot({ path: path.join(dest, 'notifications-after-takedown.png') });
    });

    await check('BR17-reports-takedowns-and-role-isolation', async () => {
      await reset();
      await page.goto(`${origin}/#/ops`);
      await enableSemantics();
      await waitForText(/Khu vực giới hạn quyền Điều phối/);
      if (await label(/Chuyển sang tài khoản Moderator|Operations & Moderation Queue/).count()) {
        throw new Error('Restricted Operations route exposed a shortcut or queue');
      }

      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await waitForText(/Ánh sáng đẹp quá!/);
      await click('Tuỳ chọn bình luận');
      await click('Báo cáo');
      await waitForText('Đã ghi nhận báo cáo trong bản thử nghiệm.');
      await click('Tuỳ chọn bài viết');
      await click('Báo cáo bài viết');
      await click('Tuỳ chọn bài viết');
      await click('Báo cáo bài viết');
      await waitForText('Bạn đã báo cáo nội dung này.');
      await waitForText(/Ánh sáng đẹp quá!/);
      await click('Đóng bài viết');
      await account('Moderator');
      await page.getByRole('button', { name: /Tài khoản @mod_tripmate/ }).waitFor();
      if ((await page.locator('body').ariaSnapshot()).includes('Bạn đã báo cáo nội dung này.')) {
        throw new Error('Previous account feedback remained visible to the moderator');
      }
      await waitForText('Đã chuyển tài khoản sang @mod_tripmate');
      await click(/Tài khoản @/);
      await navigate('Hàng đợi Kiểm duyệt (Ops)', '/ops');
      await waitForText('Operations & Moderation Queue');
      await waitForText(/Ánh sáng đẹp quá!/);
      if (await page.getByText(/Hội An lúc hoàng hôn thật sự/).count() !== 1) {
        throw new Error('Repeated report produced a duplicate moderation row');
      }
      await click('Gỡ bình luận');
      await waitForText(/Đã gỡ nội dung/);
      await page.screenshot({ path: path.join(dest, 'moderation-comment-removed.png') });

      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/post_hoian'));
      await waitForText(/Cho mình xin lịch trình Hội An/);
      if ((await page.locator('body').ariaSnapshot()).match(/Ánh sáng đẹp quá|Khoảng 17:20/)) {
        throw new Error('Removed comment or its reply remained in the thread');
      }
      await click('Đóng bài viết');
      await click(/Tài khoản @/);
      await navigate('Hàng đợi Kiểm duyệt (Ops)', '/ops');
      // New reports appear above the existing fixture queue.
      await click('Gỡ bài (Takedown)');
      await account('Owner (@phuc)');
      await waitForText(/Khu vực giới hạn quyền Điều phối/);
      await page.evaluate(() => { window.location.hash = '/post/post_hoian'; });
      await waitForText('Bài viết không còn khả dụng');
      await navigate('Saved', '/saved');
      await click(/Di sản/);
      await page.getByRole('img', { name: /Nội dung không còn khả dụng/ }).waitFor();
      await page.screenshot({ path: path.join(dest, 'moderation-saved-tombstone.png') });
    });

    await check('operations-appeal-restores-and-rejection-keeps-post-hidden', async () => {
      await reset();
      const pathTo = async hash => {
        await page.evaluate(hash => { window.location.hash = hash; }, hash);
        await page.waitForURL(url => url.hash === `#${hash}`);
      };
      const openOperations = async () => {
        await account('Moderator');
        await page.getByRole('button', { name: /Tài khoản @mod_tripmate/ }).waitFor();
        await click(/Tài khoản @/);
        await navigate('Hàng đợi Kiểm duyệt (Ops)', '/ops');
      };
      const confirm = name => page.getByRole('alertdialog').getByRole('button', { name }).click();

      await pathTo('/post/post_appeal_dalat');
      await waitForText(/Bài viết không còn khả dụng/);
      if (await page.getByRole('button', { name: 'Gửi khiếu nại' }).count()) {
        throw new Error('A visitor can appeal someone else’s post');
      }
      await openOperations();
      await click('Chấp nhận khiếu nại');
      await confirm('Huỷ');
      await click('Chấp nhận khiếu nại');
      await confirm('Khôi phục bài viết');
      await waitForText(/Đã chấp nhận/);
      await account('Owner (@phuc)');
      await pathTo('/post/post_appeal_dalat');
      await waitForText(/một buổi sáng đi bộ quanh hồ Xuân Hương/);

      await pathTo('/post/post_hoian');
      await click('Tuỳ chọn bài viết');
      await click('Báo cáo bài viết');
      await openOperations();
      await click('Gỡ bài (Takedown)');
      await account('Viewer (@thu.ha)');
      await click(/^Thông báo(?: \d+)?$/);
      await click(/Bài viết của bạn đã bị gỡ/);
      await page.waitForURL(url => url.hash === '#/post/post_hoian');
      await click('Gửi khiếu nại');
      await typeInto('Lý do', 'Ảnh trong bài do tôi chụp.');
      await confirm('Gửi khiếu nại');
      await waitForText(/Khiếu nại của bạn đang chờ xử lý/);
      await openOperations();
      await waitForText(/Ảnh trong bài do tôi chụp/);
      await click('Từ chối khiếu nại');
      await waitForText(/Đã từ chối/);
      await account('Viewer (@thu.ha)');
      await click(/^Thông báo(?: \d+)?$/);
      await waitForText(/Khiếu nại về bài viết đã bị từ chối/);
      await page.keyboard.press('Escape');
      await account('Owner (@phuc)');
      await click(/^Thông báo(?: \d+)?$/);
      if (await page.getByRole('dialog').getByText(/Khiếu nại về bài viết đã bị từ chối/).count()) {
        throw new Error('A moderation decision appeared in another account’s notifications');
      }
      await page.keyboard.press('Escape');
      await pathTo('/post/post_hoian');
      await waitForText(/Bài viết không còn khả dụng/);
    });

    await check('operations-catalog-correction-applies-to-place-only-after-approval', async () => {
      await reset();
      const openPlace = async () => {
        await page.evaluate(() => { window.location.hash = '/place/pl_hoian'; });
        await page.waitForURL(url => url.hash === '#/place/pl_hoian');
        await waitForText(/Phố cổ Hội An/);
      };
      const approvedHours = /Tuỳ điểm tham quan\. Kiểm tra giờ mở cửa tại điểm đến\./;
      const proposedPrice = 'Kiểm tra bảng giá tại quầy vé.';
      await openPlace();
      if (await label(approvedHours).count()) throw new Error('Pending correction is visible on the Place');
      await click('Đề xuất hiệu chỉnh');
      await typeInto('Chi phí đề xuất', proposedPrice);
      await typeInto('Lý do', 'Đề xuất thêm ghi chú tại quầy vé.');
      await click('Gửi đề xuất');
      await waitForText(/Đã gửi đề xuất hiệu chỉnh/);
      if (await label(proposedPrice).count()) throw new Error('New proposal mutated the Place without approval');
      await account('Moderator');
      await page.getByRole('button', { name: /Tài khoản @mod_tripmate/ }).waitFor();
      await click(/Tài khoản @/);
      await navigate('Hàng đợi Kiểm duyệt (Ops)', '/ops');
      await waitForText(/Chi phí đề xuất: Kiểm tra bảng giá tại quầy vé/);
      await click('Từ chối hiệu chỉnh');
      await waitForText(/Đã từ chối/);
      await click('Duyệt hiệu chỉnh');
      await page.getByRole('alertdialog').getByRole('button', { name: 'Áp dụng hiệu chỉnh' }).click();
      await waitForText(/Đã chấp nhận/);
      await page.screenshot({ path: path.join(dest, 'operations-catalog-decisions.png') });
      await account('Visitor (@lananh)');
      await waitForText(/Khu vực giới hạn quyền Điều phối/);
      await openPlace();
      await waitForText(approvedHours);
      await waitForText(/120\.000đ vé tham quan phố cổ/);
      if (await label(proposedPrice).count()) throw new Error('Rejected correction altered canonical price');
      await page.setViewportSize({ width: 360, height: 800 });
      await page.mouse.move(190, 550);
      await page.mouse.wheel(0, 500);
      await page.waitForFunction(fact => {
        const bounds = fact.getBoundingClientRect();
        return bounds.top >= 55 && bounds.bottom <= window.innerHeight - 70;
      }, await label(approvedHours).elementHandle());
      await page.screenshot({ path: path.join(dest, 'place-catalog-approved-360.png') });
    });

    await check('profile-long-name-reflows-with-enlarged-text', async () => {
      await page.setViewportSize({ width: 360, height: 800 });
      const mobile = new URL('?ui-text-scale=2', origin);
      mobile.hash = '/profile/me';
      await page.goto(mobile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await click('Chỉnh sửa hồ sơ');
      await page.getByRole('textbox', { name: 'Tên hiển thị' }).click();
      await page.keyboard.press('Control+A');
      const displayName = 'Nguyễn Hoàng Phúc Thanh Hà Minh Anh Trần Bảo Ngọc';
      await page.keyboard.insertText(displayName);
      await click('Lưu hồ sơ');
      await waitForText(/Nguyễn Hoàng Phúc Thanh Hà Minh Anh Trần Bảo Ngọc/);
      const header = page.getByText(displayName, { exact: false }).first();
      const bounds = await header.boundingBox();
      if (!bounds || bounds.x >= 100 || bounds.width <= 200 || bounds.x + bounds.width > 360) {
        throw new Error(`The profile header does not have room to wrap at 200%: ${JSON.stringify(bounds)}`);
      }
      await page.locator('flt-semantics-host').getByText('Đã lưu cập nhật hồ sơ.', { exact: true })
        .first().waitFor({ state: 'hidden' });
      await page.mouse.move(220, 300);
      await page.mouse.wheel(0, -1600);
      await page.waitForFunction(element => element.getBoundingClientRect().top >= 56, await header.elementHandle());
      await page.screenshot({ path: path.join(dest, 'profile-long-name-360-200.png') });
    });

    await check('profile-avatar-syncs-across-surfaces-and-respects-account-boundaries', async () => {
      await reset();
      const pathTo = async hash => {
        await page.evaluate(hash => { window.location.hash = hash; }, hash);
        await page.waitForURL(url => url.hash === `#${hash}`);
      };
      const avatarPixels = async clip => {
        const png = await page.screenshot({ clip });
        return page.evaluate(async encoded => {
          const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
          const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
          const canvas = new OffscreenCanvas(image.width, image.height);
          const painter = canvas.getContext('2d');
          painter.drawImage(image, 0, 0);
          image.close();
          const { data } = painter.getImageData(0, 0, canvas.width, canvas.height);
          let matching = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i] === 225 && data[i + 1] === 20 && data[i + 2] === 205) matching++;
          }
          return matching;
        }, png.toString('base64'));
      };
      const assertAvatar = async (surface, clip, minimum = 150) => {
        let count = 0;
        for (let frame = 0; frame < 9; frame++) {
          count = await avatarPixels(clip);
          if (count >= minimum) return;
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        }
        throw new Error(`${surface} rendered only ${count} uploaded-avatar pixels`);
      };
      const content = { x: 0, y: 66, width: 1440, height: 834 };

      await pathTo('/profile/me');
      await click('Chỉnh sửa hồ sơ');
      const chooser = page.waitForEvent('filechooser');
      await click('Chọn ảnh đại diện');
      await (await chooser).setFiles(path.join(fixtures, 'avatar-audit-fixture.png'));
      await page.getByRole('button', { name: 'Chọn ảnh đại diện', disabled: false }).waitFor();
      await click('Lưu hồ sơ');
      await waitForText(/Đã lưu cập nhật hồ sơ/);
      await assertAvatar('Profile', content);
      await click(/Tài khoản @phuc/);
      await page.getByRole('dialog').waitFor();
      await assertAvatar('Account menu', { x: 787, y: 72, width: 66, height: 55 });
      await page.screenshot({ path: path.join(dest, 'account-menu-uploaded-avatar.png') });
      await page.keyboard.press('Escape');

      await navigate('Community', '/community');
      const story = page.getByRole('button', { name: 'Story @phuc', exact: true });
      await story.waitFor();
      await assertAvatar('Story tray', await story.boundingBox());
      await story.click();
      await page.getByRole('button', { name: 'Tạm dừng Story' }).waitFor();
      const storyDialog = page.getByRole('dialog');
      await assertAvatar('Story viewer', await storyDialog.boundingBox());
      await click('Đóng Story');

      await pathTo('/post/post_hoian');
      await typeInto('Viết bình luận', 'Ảnh đại diện trong bình luận');
      await click('Gửi bình luận');
      const comment = page.getByRole('group', { name: /Phúc Nguyễn.*Ảnh đại diện trong bình luận/ });
      await comment.waitFor();
      await assertAvatar('Comment', await comment.boundingBox());

      await account('Viewer (@thu.ha)');
      await page.getByRole('button', { name: /Tài khoản @thu\.ha/ }).waitFor();
      if (await avatarPixels({ x: 1100, y: 0, width: 94, height: 65 }) !== 0) {
        throw new Error('The active account button kept the previous user’s avatar');
      }
      await click(/^Thông báo(?: \d+)?$/);
      const noticeDialog = page.getByRole('dialog');
      await waitForText(/Phúc Nguyễn đã bình luận về bài viết của bạn/);
      await assertAvatar('Notification', await noticeDialog.boundingBox());
      await page.screenshot({ path: path.join(dest, 'notification-uploaded-avatar.png') });
      await click('Đóng thông báo');
      await pathTo('/inbox?conversation=conv_thuha');
      await waitForText(/Phúc Nguyễn/);
      await assertAvatar('Inbox row and conversation header', content, 1800);

      await pathTo('/profile/phuc');
      await click('Chặn');
      await waitForText(/Bạn đã chặn @phuc/);
      await click(/^Thông báo(?: \d+)?$/);
      if ((await page.getByRole('dialog').ariaSnapshot()).includes('Phúc Nguyễn đã bình luận')) {
        throw new Error('A blocked user’s notification remained visible');
      }
    });

    await check('settings-personal-export-produces-an-account-file', async () => {
      await reset();
      await settings();
      const downloadData = async handle => {
        const downloaded = page.waitForEvent('download');
        await click(/Xuất dữ liệu cá nhân/);
        const file = await downloaded;
        if (file.suggestedFilename() !== `tripmate-${handle}.json`) {
          throw new Error(`Unexpected export filename ${file.suggestedFilename()}`);
        }
        return JSON.parse(await readFile(await file.path(), 'utf8'));
      };
      const ownerFile = await downloadData('phuc');
      const ownerTrip = ownerFile.ownedTrips.find(trip => trip.id === 'trip_danang');
      if (ownerFile.account.handle !== 'phuc' || !ownerTrip?.privateDocuments.some(note => note.includes('SGN–DAD')) ||
          !ownerFile.collections.some(collection => collection.id === 'col_heritage') ||
          ownerFile.sentMessages.some(message => /Mình gửi bạn bản snapshot/.test(message.body))) {
        throw new Error('Owner export did not contain the expected data boundaries');
      }
      await account('Editor (@minhduc)');
      await page.getByRole('button', { name: /Tài khoản @minhduc/ }).waitFor();
      const editorFile = await downloadData('minhduc');
      if (editorFile.account.handle !== 'minhduc' || editorFile.ownedTrips.some(trip => trip.id === 'trip_danang') ||
          editorFile.collections.some(collection => collection.id === 'col_heritage') ||
          JSON.stringify(editorFile).includes('SGN–DAD')) {
        throw new Error('Editor export exposed the owner’s private data');
      }
      await account('Guest');
      await waitForText(/Đăng nhập để quản lý dữ liệu tài khoản/);
      if (await page.getByRole('button', { name: /Xuất dữ liệu cá nhân/ }).count()) {
        throw new Error('Guest can export personal data');
      }
    });

    await check('settings-account-deletion-has-a-request-state', async () => {
      await reset();
      await settings();
      const pending = /Yêu cầu xoá tài khoản đang chờ xử lý/;
      const dialog = page.getByRole('alertdialog');
      const confirm = async () => {
        await click('Yêu cầu xoá tài khoản');
        await dialog.getByRole('button', { name: 'Gửi yêu cầu' }).click();
      };
      await click('Yêu cầu xoá tài khoản');
      await dialog.getByRole('button', { name: 'Huỷ' }).click();
      await dialog.waitFor({ state: 'hidden' });
      if (await label(pending).count()) throw new Error('Cancelled request was recorded');
      await click(/Mô phỏng lỗi gửi/);
      await confirm();
      await waitForText(/Chưa ghi được yêu cầu\. Hãy thử lại/);
      if (await label(pending).count()) throw new Error('Failed request was recorded');
      await click(/Mô phỏng lỗi gửi/);
      await confirm();
      await waitForText(pending);
      await page.screenshot({ path: path.join(dest, 'account-deletion-pending.png') });
      await navigate('Today', '/today');
      await settings();
      await waitForText(pending);
      await account('Visitor (@lananh)');
      await page.getByRole('button', { name: 'Yêu cầu xoá tài khoản' }).waitFor();
      if (await label(pending).count()) throw new Error('Another account inherited the request');
      await account('Owner (@phuc)');
      await waitForText(pending);
      if (await page.getByRole('button', { name: 'Yêu cầu xoá tài khoản' }).count()) {
        throw new Error('An already pending request can be submitted again');
      }

      await page.setViewportSize({ width: 360, height: 800 });
      const mobile = new URL('?ui-text-scale=2', origin);
      mobile.hash = '/settings';
      await page.goto(mobile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await waitForText(/Cài đặt & Trải nghiệm/);
      await page.mouse.move(190, 600);
      await page.mouse.wheel(0, 4000);
      await confirm();
      await waitForText(pending);
      await page.mouse.move(190, 600);
      await page.mouse.wheel(0, 1000);
      await page.waitForFunction(status => {
        const bounds = status.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 56 && bounds.bottom <= innerHeight - 90;
      }, await label(pending).elementHandle());
      await page.screenshot({ path: path.join(dest, 'account-deletion-pending-mobile-200.png') });
      await page.mouse.wheel(0, -500);
      const chooserCaption = label(/Đổi vai trò để kiểm tra quyền và dữ liệu riêng/);
      await chooserCaption.waitFor();
      const chooserBounds = await chooserCaption.boundingBox();
      if (!chooserBounds || chooserBounds.width < 160 || chooserBounds.height > 230) {
        throw new Error('Account switcher squeezes the description at 200% text size');
      }
      await page.screenshot({ path: path.join(dest, 'settings-account-switcher-mobile-200.png') });
    });

    await check('trip-wizard-restores-an-account-draft-and-creates-an-undated-trip', async () => {
      await reset();
      await navigate('Trips', '/trips');
      await navigate('Tạo hành trình', '/trips/new');
      await page.getByRole('button', { name: 'Tiếp tục →', disabled: true }).waitFor();
      await click('Singapore');
      await click('Tiếp tục →');
      await waitForText(/Chưa chọn ngày/);
      await click('Tăng số ngày');
      await click('Tăng số ngày');
      await click('Tiếp tục →');
      await click('Gia đình');
      await click('Tiếp tục →');
      await click('Chụp ảnh');
      await click('Tiếp tục →');
      await typeInto('Tên chuyến đi (tuỳ chọn)', 'Kỳ nghỉ Singapore chưa chọn ngày');
      await page.keyboard.press('Tab');
      await navigate('Trips', '/trips');
      await navigate('Tạo hành trình', '/trips/new');
      await waitForText(/Đã khôi phục bản nháp/);
      await waitForText(/Điểm đến: Singapore/);
      await waitForText(/Thời gian: Chưa chọn ngày \(3 ngày\)/);
      await waitForText(/Đồng hành: Gia đình/);
      await waitForText(/Phong cách: Chụp ảnh/);

      await account('Visitor (@lananh)');
      await page.getByRole('textbox', { name: 'Điểm đến chính' }).waitFor();
      if (await label(/Đã khôi phục bản nháp|Kỳ nghỉ Singapore chưa chọn ngày/).count()) {
        throw new Error('Trip draft appeared in another account');
      }
      await account('Owner (@phuc)');
      await waitForText(/Đã khôi phục bản nháp/);
      await click('Quay lại');
      await page.getByRole('checkbox', { name: 'Chụp ảnh', checked: true }).waitFor();
      await click('Tiếp tục →');
      await click('Huỷ tạo chuyến đi');
      await click('Tiếp tục chỉnh sửa');
      await waitForText(/Xác nhận & đặt tên chuyến đi/);
      await click('Huỷ tạo chuyến đi');
      await click('Lưu nháp');
      await page.waitForURL(url => url.hash === '#/trips');
      await navigate('Tạo hành trình', '/trips/new');
      await waitForText(/Đã khôi phục bản nháp/);
      await page.screenshot({ path: path.join(dest, 'trip-wizard-restored.png') });
      await click('Tạo & mở Day Planner');
      await page.waitForURL(url => /#\/trips\/trip_\d+\/planner/.test(url.hash));
      await waitForText(/Lập kế hoạch: Kỳ nghỉ Singapore chưa chọn ngày/);
      await waitForText(/Chưa chọn ngày/);
      await waitForText(/3 ngày · 0 hoạt động/);
      const detailUrl = page.url().replace(/\/planner$/, '');
      await navigate('Trips', '/trips');
      await click(/Kỳ nghỉ Singapore chưa chọn ngày/);
      await page.waitForURL(detailUrl);
      await waitForText(/Dự định đi cùng: Gia đình/);
      await waitForText(/Sở thích: Chụp ảnh/);
      await navigate('Trips', '/trips');
      await navigate('Tạo hành trình', '/trips/new');
      await page.getByRole('textbox', { name: 'Điểm đến chính' }).waitFor();
      if (await label(/Đã khôi phục bản nháp/).count()) throw new Error('Created trip left a stale draft');
      await click('Đà Lạt');
      await click('Huỷ tạo chuyến đi');
      await click('Bỏ thay đổi');
      await page.waitForURL(url => url.hash === '#/trips');
      await navigate('Tạo hành trình', '/trips/new');
      await page.getByRole('button', { name: 'Tiếp tục →', disabled: true }).waitFor();
    });

    await check('trip-wizard-selected-date-drives-planner-day-labels', async () => {
      await reset();
      await navigate('Trips', '/trips');
      await navigate('Tạo hành trình', '/trips/new');
      await click('Vịnh Hạ Long');
      await click('Tiếp tục →');
      await click('Chọn ngày khởi hành');
      await click('Switch to input');
      const date = page.getByRole('textbox', { name: 'Enter Date' }).first();
      const setDate = async value => {
        await date.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.insertText(value);
      };
      await setDate('2/30/2027');
      await click('OK');
      await waitForText('Invalid format.');
      await setDate('1/31/2027');
      await click('OK');
      await click('Tăng số ngày');
      await waitForText(/31\/1\/2027 – 1\/2\/2027/);
      await click('Tiếp tục →');
      await click('Tiếp tục →');
      await click('Tiếp tục →');
      await click('Tạo & mở Day Planner');
      await page.waitForURL(url => /#\/trips\/trip_\d+\/planner/.test(url.hash));
      await waitForText(/31\/1\/2027 – 1\/2\/2027/);
      await click(/Ngày 2.*hoạt động/);
      await waitForText(/1\/2\/2027/);
      await click('Ngày chuyến đi');
      await click('Để chuyến đi chưa có ngày');
      await waitForText(/Chưa chọn ngày/);
      await waitForText(/Chưa xác định ngày/);

      await page.setViewportSize({ width: 360, height: 800 });
      const mobile = new URL('?ui-text-scale=2', origin);
      mobile.hash = '/trips/new';
      await page.goto(mobile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await click('Singapore');
      await click('Tiếp tục →');
      await waitForText(/Chưa chọn ngày/);
      const dateAction = await page.getByRole('button', { name: 'Chọn ngày khởi hành' }).boundingBox();
      if (!dateAction || dateAction.x < 0 || dateAction.x + dateAction.width > 360 ||
          dateAction.y < 56 || dateAction.y + dateAction.height > 705) {
        throw new Error('The date action does not fit above the mobile dock at 200%');
      }
      await page.screenshot({ path: path.join(dest, 'trip-wizard-date-mobile-200.png') });
    });

    await check('planner-map-follows-day-moves-and-trip-permissions', async () => {
      await reset();
      await navigate('Trips', '/trips');
      await click(/Đà Nẵng – Hội An/);
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
      await click('Mở Day Planner');
      await page.waitForURL(url => url.hash === '#/trips/trip_danang/planner');
      await click('Bản đồ ngày');
      await waitForText(/Bản đồ ngày 1/);
      await waitForText(/1\/3 hoạt động có tọa độ/);
      await waitForText(/16\.1066, 108\.2624/);
      await click(/Ngày 2.*hoạt động/);
      await waitForText(/Bản đồ ngày 2/);
      await waitForText(/15\.8801, 108\.3380/);
      await click(/Ngày 3.*hoạt động/);
      await waitForText(/Ngày này chưa có hoạt động gắn địa điểm có tọa độ/);
      if (await page.getByRole('button', { name: 'Mở Google Maps' }).count()) {
        throw new Error('Empty map offered an external location');
      }

      await click(/Ngày 1.*hoạt động/);
      await click('Tuỳ chọn hoạt động: Bán đảo Sơn Trà');
      await click('Chỉnh sửa hoặc đổi ngày');
      await click(/Ngày trong hành trình/);
      await click(/Ngày 2 · CN/);
      await page.getByRole('textbox', { name: 'Khung giờ' }).click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText('14:30 – 15:30');
      await click('Lưu hoạt động');
      await waitForText(/2\/5 hoạt động có tọa độ/);
      const sonTra = page.getByRole('checkbox', { name: /Bán đảo Sơn Trà/ });
      await sonTra.click();
      await waitForText(/16\.1066, 108\.2624/);
      await page.screenshot({ path: path.join(dest, 'planner-day-map-moved-stop.png') });

      await page.evaluate(() => {
        window.open = (url, target, features) => {
          window.tripMateMapLink = { url: String(url), target, features };
          return null;
        };
      });
      await click('Mở Google Maps');
      const destination = await page.evaluate(() => window.tripMateMapLink);
      if (!destination) throw new Error('Map action did not open a URL');
      const external = new URL(destination.url);
      if (external.origin !== 'https://www.google.com' || external.pathname !== '/maps/search/' ||
          external.searchParams.get('api') !== '1' || external.searchParams.get('query') !== '16.1066,108.2624' ||
          destination.target !== '_blank' || !destination.features.includes('noopener')) {
        throw new Error('Map action did not send only the selected public coordinates');
      }
      await click('Mở địa điểm');
      await page.waitForURL(url => url.hash === '#/place/pl_danang');
      await page.goBack();
      await page.waitForURL(url => url.hash === '#/trips/trip_danang/planner');
      const mapToggle = page.getByRole('button', { name: 'Bản đồ ngày', exact: true });
      if (await mapToggle.count()) await mapToggle.click();
      await click(/Ngày 2.*hoạt động/);
      await waitForText(/2\/5 hoạt động có tọa độ/);
      await account('Visitor (@lananh)');
      await waitForText(/Không thể mở Day Planner/);
      if (await page.getByRole('button', { name: /Bản đồ ngày|Mở Google Maps/ }).count()) {
        throw new Error('An account without trip access can still open the map');
      }
      await page.setViewportSize({ width: 360, height: 800 });
      const mobile = new URL('?ui-text-scale=2', origin);
      mobile.hash = '/trips/trip_danang/planner';
      await page.goto(mobile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await click('Bản đồ ngày');
      const plot = page.getByRole('img', { name: 'Sơ đồ vị trí, hướng Bắc ở trên' });
      await plot.waitFor();
      const bounds = await plot.boundingBox();
      if (!bounds || bounds.x < 0 || bounds.x + bounds.width > 360) {
        throw new Error('The map exceeds the 360 px viewport at 200% text size');
      }
      await page.mouse.move(175, 520);
      await page.mouse.wheel(0, Math.max(0, bounds.y - 245));
      await page.waitForFunction(element => {
        const rect = element.getBoundingClientRect();
        return rect.top >= 56 && rect.bottom <= innerHeight - 90;
      }, await plot.elementHandle());
      await page.screenshot({ path: path.join(dest, 'planner-day-map-mobile-200.png') });
    });

    await check('guide-dalat-separates-lake-and-tea-hill-pins', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await click('Đọc cẩm nang nổi bật');
      await page.waitForURL(url => url.hash === '#/guide/gd_dalat_3n2d');
      await click('Bản đồ cẩm nang');
      await waitForText(/Địa điểm trong cẩm nang/);
      await waitForText(/11\.9451, 108\.4487/);
      await page.getByRole('checkbox', { name: /Hồ Xuân Hương/ }).waitFor();
      const teaHill = page.getByRole('checkbox', { name: /Đồi chè Cầu Đất/ });
      if (!(await teaHill.count())) {
        throw new Error('The lake and tea hill share one Place pin in the Da Lat guide');
      }
      await teaHill.click();
      await waitForText(/11\.8778, 108\.5603/);
      await page.mouse.move(760, 750);
      await page.mouse.wheel(0, 440);
      const plot = page.getByRole('img', { name: 'Sơ đồ vị trí, hướng Bắc ở trên' });
      await page.waitForFunction(element => {
        const bounds = element.getBoundingClientRect();
        return bounds.top >= 70 && bounds.bottom <= innerHeight - 115;
      }, await plot.elementHandle());
      await page.screenshot({ path: path.join(dest, 'guide-cau-dat-two-pins.png') });
      await click('Mở địa điểm');
      await page.waitForURL(url => url.hash === '#/place/pl_caudat');
      await waitForText(/Đồi chè Cầu Đất/);
    });

    await check('search-and-guide-coordinate-maps-open-the-canonical-place', async () => {
      await reset();
      await navigate('Explore', '/explore');
      await click('Tìm kiếm nâng cao');
      await typeInto('Tìm kiếm', 'Hoi An');
      await click('Bản đồ địa điểm');
      await waitForText(/15\.8801, 108\.3380/);
      await click('Mở địa điểm');
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await page.goBack();
      await page.waitForURL(url => url.hash.startsWith('#/search'));
      const mapToggle = page.getByRole('button', { name: 'Bản đồ địa điểm', exact: true });
      if (await mapToggle.count()) await mapToggle.click();
      await page.getByRole('textbox', { name: 'Tìm kiếm' }).first().click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText('v71-khong-co-toa-do');
      await waitForText(/Kết quả hiện tại chưa có địa điểm có tọa độ/);
      await navigate('Explore', '/explore');
      await click('Đọc cẩm nang nổi bật');
      await page.waitForURL(url => url.hash === '#/guide/gd_dalat_3n2d');
      await waitForText(/2 ngày · 4 hoạt động/);
      await click('Bản đồ cẩm nang');
      await waitForText(/Địa điểm trong cẩm nang/);
      if ((await page.locator('body').ariaSnapshot()).includes('Sapa & Bản Cát Cát')) {
        throw new Error('The Da Lat guide plots Sapa, which is absent from its itinerary');
      }
      await click('Mở địa điểm');
      await page.waitForURL(url => url.hash === '#/place/pl_dalat');
    });


    await check('composer-metadata-and-draft-at-200-percent', async () => {
      await page.setViewportSize({ width: 360, height: 800 });
      const mobile = new URL('?ui-text-scale=2', origin);
      mobile.hash = '/compose';
      const draftCaption = 'Nháp lịch trình Hội An với địa điểm và cẩm nang';
      const guide = 'Đà Lạt 2 ngày cho người đi lần đầu';
      await page.goto(mobile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await waitForText('Bài viết mới');
      await page.getByRole('checkbox', { name: /Bản nháp: Tổng hợp quán cà phê sáng ở Hội An/ }).waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({ path: path.join(dest, 'composer-draft-list-200.png') });
      await typeInto('Nội dung bài viết', draftCaption);
      await page.mouse.move(170, 585);
      await page.mouse.wheel(0, 510);
      await click(/Không gắn địa điểm/);
      await click('Phố cổ Hội An');
      await click(/Không đính kèm/);
      await click(guide);
      await label('Không đính kèm').waitFor({ state: 'hidden' });
      await waitForText(/Đà Lạt 2 ngày cho người đi lần đầu/);
      await page.screenshot({ path: path.join(dest, 'composer-metadata-selected-200.png') });
      await click('Lưu nháp');
      await click('Quay lại Cộng đồng');
      await page.waitForURL(url => url.hash === '#/community');
      await click('Đăng bài');
      await page.waitForURL(url => url.hash === '#/compose');
      await page.getByRole('checkbox', { name: draftCaption }).click();
      const editor = page.getByRole('textbox', { name: 'Nội dung bài viết' });
      await editor.click();
      await waitForFocusedValue(draftCaption);
      await page.mouse.move(172, 585);
      await page.mouse.wheel(0, 520);
      await waitForText(/Phố cổ Hội An/);
      await waitForText(/Đà Lạt 2 ngày cho người đi lần đầu/);
      await label(/Đã lưu bản nháp vào tài khoản của bạn/).waitFor({ state: 'hidden' });
      await page.screenshot({ path: path.join(dest, 'composer-draft-restored-200.png') });
      await reset();
    });

    await check('composer-attachment-picker-hides-blocked-guide', async () => {
      await reset();
      const blockedGuide = 'Đà Lạt 2 ngày cho người đi lần đầu';
      const draftCaption = 'v71-ban-nhap-mat-quyen-dinh-kem';
      await navigate('Community', '/community');
      await click('Đăng bài');
      await page.waitForURL(url => url.hash === '#/compose');
      await typeInto('Nội dung bài viết', draftCaption);
      await click(/Đính kèm lịch trình hoặc cẩm nang/);
      await click(blockedGuide);
      await click('Lưu nháp');

      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.getByRole('button', { name: /Thu Hà.*Hội An/ }).first().click();
      await page.waitForURL(url => url.hash === '#/profile/thu.ha');
      await click('Chặn');
      await waitForText(/Bạn đã chặn @thu\.ha/);
      await navigate('Community', '/community');
      await click('Đăng bài');
      await page.waitForURL(url => url.hash === '#/compose');
      await page.getByRole('checkbox', { name: draftCaption }).click();
      await waitForText(/Đính kèm trong bản nháp không còn khả dụng/);
      await page.getByRole('button', { name: 'Xem trước', disabled: true }).waitFor();
      await page.getByRole('button', { name: 'Gỡ đính kèm' }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(dest, 'composer-unavailable-attachment.png') });
      await click(/Đính kèm lịch trình hoặc cẩm nang/);
      await waitForText(/Đà Nẵng – Hội An 2 ngày/);
      if ((await page.locator('body').ariaSnapshot()).includes(blockedGuide)) {
        throw new Error('Composer leaks the title of a blocked guide author');
      }
      await page.keyboard.press('Escape');
      await click('Gỡ đính kèm');
      await page.getByRole('button', { name: 'Xem trước', disabled: false }).waitFor();
      await click('Xem trước');
      await waitForText(new RegExp(draftCaption));
      await click('Đăng bài');
      await page.waitForURL(url => /^#\/post\/post_\d+$/.test(url.hash));
      await waitForText(new RegExp(draftCaption));
      if ((await page.locator('body').ariaSnapshot()).includes(blockedGuide)) {
        throw new Error('The cleaned draft still published the forbidden attachment');
      }
      await page.screenshot({ path: path.join(dest, 'composer-draft-after-detach.png') });
    });

    await check('K-composer-local-media-and-publish', async () => {
      await reset();
      await navigate('Community', '/community');
      await click('Đăng bài');
      await page.waitForURL(url => url.hash === '#/compose');
      const chooser = page.waitForEvent('filechooser');
      await click('Chọn ảnh hoặc video từ thiết bị');
      await (await chooser).setFiles([
        'app/assets/v71/hoi-an-thumb.webp', 'app/assets/v71/da-lat-thumb.webp',
      ]);
      await waitForText('Tệp 2');
      await click(/Địa điểm tệp 1/);
      await click('Phố cổ Hội An');
      await click(/Địa điểm tệp 2/);
      await click('Hồ Xuân Hương');
      await click('Đưa xuống sau');
      await click('Cắt ảnh');
      await click('Áp dụng');
      await click(/Đính kèm lịch trình hoặc cẩm nang/);
      await click('Đà Nẵng – Hội An 3 ngày 2 đêm');
      await typeInto('Nội dung bài viết', 'v71-local-media-post #HoiAn @thu.ha');
      await click('Xem trước');
      await click('Đăng bài');
      await page.waitForURL(url => /#\/post\/post_\d+/.test(url.hash));
      await waitForText(/v71-local-media-post/);
      const postUrl = page.url();
      await click(/Tài khoản @/);
      await click('Hồ sơ của tôi');
      await page.waitForURL(url => url.hash === '#/profile/phuc');
      const tile = page.getByRole('button', { name: /Mở bài viết · v71-local-media-post/ });
      await tile.waitFor();
      await page.screenshot({ path: path.join(dest, 'profile-local-photo.png') });
      await tile.press('Enter');
      await page.waitForURL(postUrl);
      await waitForText(/v71-local-media-post/);
      await page.getByRole('button', { name: 'Hồ Xuân Hương', exact: true }).waitFor();
      await click('Ảnh tiếp theo');
      await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).waitFor();
      await page.screenshot({ path: path.join(dest, 'composer-published-media-place.png') });
      await click('Mở lịch trình');
      await page.waitForURL(url => url.hash === '#/publication/pub_hoian_3n2d');
    });

    await check('K-composer-video-and-native-playback', async () => {
      await reset();
      await navigate('Community', '/community');
      await click('Đăng bài');
      const chooser = page.waitForEvent('filechooser');
      await click('Chọn ảnh hoặc video từ thiết bị');
      await (await chooser).setFiles(path.join(fixtures, 'local-composer-video.mp4'));
      await waitForText(/Tệp 1/);
      const caption = page.getByRole('textbox', { name: 'Nội dung bài viết' }).first();
      await caption.click();
      const editor = page.locator('textarea:focus').first();
      await editor.waitFor({ state: 'attached' });
      await page.waitForFunction(element => {
        const bounds = element.getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0 && element === document.activeElement;
      }, await editor.elementHandle());
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.keyboard.insertText('v71-local-video-post');
      await waitForFocusedValue('v71-local-video-post');
      await click('Xem trước');
      await waitForText(/v71-local-video-post/);
      await click('Đăng bài');
      await page.waitForURL(url => /#\/post\/post_\d+/.test(url.hash));
      const postUrl = page.url();
      await click(/Tài khoản @/);
      await click('Hồ sơ của tôi');
      await page.waitForURL(url => url.hash === '#/profile/phuc');
      const tile = page.getByRole('button', { name: /Mở bài viết · v71-local-video-post · Video/ });
      await tile.waitFor();
      await page.screenshot({ path: path.join(dest, 'profile-local-video.png') });
      await tile.click();
      await page.waitForURL(postUrl);
      await click('Phát video');
      const video = page.locator('video').first();
      await video.waitFor({ state: 'attached' });
      await page.waitForFunction(element => element.readyState >= 1, await video.elementHandle());
      const playback = await video.evaluate(element => ({
        controls: element.controls, paused: element.paused, duration: element.duration,
      }));
      if (!playback.controls || !playback.paused || playback.duration <= 0) {
        throw new Error(`Unexpected video state ${JSON.stringify(playback)}`);
      }
      await page.screenshot({ path: path.join(dest, 'composer-local-video.png') });
      await click('Đóng trình xem');
      await video.waitFor({ state: 'detached' });
    });

    await check('dark-reduced-motion-social', async () => {
      await reset();
      await settings();
      await click('Tối');
      const reduced = page.getByRole('switch', { name: /Giảm chuyển động/ });
      await reduced.click();
      if (await reduced.getAttribute('aria-checked') !== 'true') {
        throw new Error('Reduced Motion is not active');
      }
      await navigate('Community', '/community');
      await waitForHoiAnPhoto();
      await page.screenshot({ path: path.join(dest, 'community-dark-reduced-motion.png') });
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/'));
      await page.getByRole('textbox', { name: 'Viết bình luận' }).first().click();
      await page.screenshot({ path: path.join(dest, 'comments-dark-reduced-motion.png') });
      await click('Đóng bài viết');
      await click(/Story @thu\.ha/);
      await page.getByRole('textbox').last().click();
      await page.screenshot({ path: path.join(dest, 'story-dark-reduced-motion.png') });
      await click('Đóng Story');
    });

    await check('desktop-saved-tab-visible-at-1024', async () => {
      await reset();
      await page.setViewportSize({ width: 1024, height: 768 });
      await navigate('Community', '/community');
      const saved = page.getByRole('button', { name: 'Saved', exact: true });
      await saved.waitFor({ state: 'attached' });
      const bounds = await saved.boundingBox();
      const search = await page.getByRole('button', { name: /Tìm địa điểm, chuyến đi/ }).boundingBox();
      if (!bounds || !search || bounds.width < 66 || bounds.x + bounds.width >= search.x - 4) {
        throw new Error(`Saved lacks room before the search pill at 1024 px: ${JSON.stringify({ saved: bounds, search })}`);
      }
      await page.screenshot({ path: path.join(dest, 'desktop-saved-tab-1024.png') });
      await click('Saved');
      await page.waitForURL(url => url.hash === '#/saved');
      await waitForText(/Đã lưu & Bộ sưu tập/);
      for (const [name, closeName, file] of [
        [/^Tạo mới$/, 'Đóng', 'create'],
        [/^Thông báo$/, 'Đóng thông báo', 'notifications'],
        [/Tài khoản @phuc/, 'Đóng menu tài khoản', 'account'],
      ]) {
        const trigger = page.getByRole('button', { name }).first();
        const anchor = await trigger.boundingBox();
        if (!anchor) throw new Error(`Missing toolbar button ${name}`);
        await trigger.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog').first();
        const close = dialog.getByRole('button', { name: closeName, exact: true });
        await close.waitFor();
        const bounds = await close.boundingBox();
        if (!bounds || bounds.y < anchor.y + anchor.height - 8 ||
            bounds.y > anchor.y + anchor.height + 80 ||
            Math.abs(bounds.x + bounds.width - anchor.x - anchor.width) > 44) {
          throw new Error(`The ${file} menu is not anchored: ${JSON.stringify({ anchor, close: bounds })}`);
        }
        await page.screenshot({ path: path.join(dest, `toolbar-${file}-1024.png`) });
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await page.waitForURL(url => url.hash === '#/saved');
      }
    });

    await check('desktop-cross-module-visuals', async () => {
      await reset();
      const capture = name => page.screenshot({ path: path.join(dest, `${name}-1440x900.png`) });
      await navigate('Today', '/today');
      await waitForText(/Gợi ý cho bạn/);
      await capture('today');
      await navigate('Explore', '/explore');
      await page.getByRole('button', { name: /Phố cổ Hội An ★/ }).waitFor();
      await capture('explore');
      await click('Đọc cẩm nang nổi bật');
      await page.waitForURL(url => url.hash === '#/guide/gd_dalat_3n2d');
      await capture('living-guide');
      await navigate('Trips', '/trips');
      await capture('trips');
      await click(/Đà Nẵng – Hội An/);
      await page.waitForURL(url => url.hash === '#/trips/trip_danang');
      await capture('trip-detail');
      await click('Mở Day Planner');
      await waitForText(/Lập kế hoạch: Đà Nẵng – Hội An/);
      await capture('planner');
      await navigate('Saved', '/saved');
      await waitForText(/Đã lưu & Bộ sưu tập/);
      await capture('saved');
      await click('Tin nhắn (Inbox)');
      await click(/Thu Hà/);
      await waitForText(/Trò chuyện trực tiếp/);
      await capture('inbox');
      await click(/Tài khoản @/);
      await click('Hồ sơ của tôi');
      await page.waitForURL(url => url.hash === '#/profile/phuc');
      await capture('profile');
      await settings();
      await capture('settings');
    });


    await check('guide-saved-and-inbox-readable-at-200-percent', async () => {
      await page.setViewportSize({ width: 360, height: 800 });
      const mobile = new URL('?ui-text-scale=2', origin);
      mobile.hash = '/guide/gd_dalat_3n2d';
      await page.goto(mobile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      const heading = page.getByRole('heading', { name: 'Đà Lạt 2 ngày cho người đi lần đầu' });
      const author = page.getByText(/Bởi Thu Hà.*Cập nhật/).first();
      await heading.waitFor();
      const titleBounds = await heading.boundingBox();
      const authorBounds = await author.boundingBox();
      if (!titleBounds || !authorBounds || titleBounds.y < 85 ||
          titleBounds.y + titleBounds.height > authorBounds.y ||
          authorBounds.y + authorBounds.height > 700) {
        throw new Error(`Guide cover content is clipped: ${JSON.stringify({ titleBounds, authorBounds })}`);
      }
      await page.screenshot({ path: path.join(dest, 'guide-readable-360-200.png') });

      await navigate('Đã lưu', '/saved');
      await waitForText(/Đà Lạt 2 ngày cho người đi lần đầu/);
      if ((await page.locator('body').ariaSnapshot()).includes('Đà Lạt 3N2Đ')) {
        throw new Error('Saved shows an earlier title for the guide');
      }
      const saved = page.getByRole('checkbox', { name: /Chọn Phố cổ Hội An/ }).first();
      await saved.waitFor();
      await saved.click();
      await page.getByRole('checkbox', { name: /Chọn Phố cổ Hội An/, checked: true }).waitFor();
      await page.screenshot({ path: path.join(dest, 'saved-readable-360-200.png') });
      await page.getByRole('button', { name: 'Mở >', exact: true }).first().click();
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');

      await click('Tin nhắn');
      await page.waitForURL(url => url.hash === '#/inbox');
      const conversation = page.getByRole('button', { name: /Chuyến Đà Nẵng – Hội An/ });
      await conversation.waitFor();
      await page.screenshot({ path: path.join(dest, 'inbox-readable-360-200.png') });
      await conversation.click();
      await page.waitForURL(url => url.hash === '#/inbox?conversation=conv_trip_danang');
    });


    await check('phone-picker-dialog-has-an-accessible-name-and-return-focus', async () => {
      await reset();
      await page.setViewportSize({ width: 390, height: 844 });
      await navigate('Khám phá', '/explore');
      await click('Tìm kiếm nâng cao');
      await typeInto('Tìm kiếm', 'Hoi An');
      await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).first().click();
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      const opener = page.getByRole('button', { name: 'Thêm vào chuyến đi', exact: true });
      await opener.focus();
      await page.keyboard.press('Enter');
      const picker = page.getByRole('dialog');
      await picker.waitFor();
      await page.keyboard.press('Tab');
      await page.screenshot({ path: path.join(dest, 'phone-picker-keyboard-focus.png') });
      await writeFile(path.join(dest, 'phone-picker.aria.txt'), await picker.ariaSnapshot());
      await page.keyboard.press('Escape');
      await picker.waitFor({ state: 'hidden' });
      await page.keyboard.press('Enter');
      await picker.waitFor();
      await page.getByRole('dialog', { name: 'Thêm vào chuyến đi' }).waitFor({ timeout: 2000 });
    });


    await check('phone-social-dialog-names-and-escape-dismissal', async () => {
      await reset();
      await page.setViewportSize({ width: 390, height: 844 });
      await navigate('Cộng đồng', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/'));
      const detailUrl = page.url();
      const comments = page.getByRole('dialog', { name: 'Bình luận', exact: true });
      await click(/Bình luận/);
      await comments.waitFor();
      await writeFile(path.join(dest, 'phone-comments.aria.txt'), await comments.ariaSnapshot());
      await page.keyboard.press('Escape');
      await comments.waitFor({ state: 'hidden' });
      if (page.url() !== detailUrl) throw new Error('Escape closed the post along with the comments');

      const share = page.getByRole('dialog', { name: 'Chia sẻ bài viết', exact: true });
      await click('Chia sẻ');
      await share.waitFor();
      await writeFile(path.join(dest, 'phone-share.aria.txt'), await share.ariaSnapshot());
      await page.keyboard.press('Escape');
      await share.waitFor({ state: 'hidden' });
      if (page.url() !== detailUrl) throw new Error('Escape closed the post along with the share sheet');
    });

    await check('escape-only-closes-active-comment-overlay', async () => {
      await reset();
      await page.setViewportSize({ width: 390, height: 844 });
      await navigate('Cộng đồng', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/'));
      const detailUrl = page.url();
      await click(/Bình luận/);
      const comments = page.getByRole('dialog', { name: 'Bình luận', exact: true });
      await comments.waitFor();
      await typeInto('Viết bình luận', 'Thử Escape trong hộp sửa');
      await click('Gửi bình luận');
      const row = comments.getByRole('group', { name: /Thử Escape trong hộp sửa/ });
      await row.getByRole('button', { name: 'Tuỳ chọn bình luận' }).click();
      await click('Chỉnh sửa');
      await waitForText('Chỉnh sửa bình luận');
      await page.keyboard.press('Escape');
      await label('Chỉnh sửa bình luận').waitFor({ state: 'hidden', timeout: 3000 });
      await comments.waitFor();
      if (detailUrl !== page.url()) throw new Error('Closing the editor changed the post route');
      await row.waitFor();

      await row.getByRole('button', { name: 'Tuỳ chọn bình luận' }).click();
      await click('Xoá');
      await waitForText('Xoá bình luận?');
      await page.keyboard.press('Escape');
      await label('Xoá bình luận?').waitFor({ state: 'hidden', timeout: 3000 });
      await row.waitFor();
      await page.keyboard.press('Escape');
      await comments.waitFor({ state: 'hidden' });
    });

    await check('phone-profile-saved-shortcut-is-owner-only', async () => {
      await reset();
      const profile = new URL('/#/profile/phuc', origin);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(profile.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      const shortcut = page.getByRole('button', { name: 'Đã lưu', exact: true });
      const globalTab = page.getByRole('tab', { name: 'Đã lưu', exact: true });
      const capture = async name => {
        // Allow Flutter's compositor to present the confirmed route before recording it.
        await page.waitForTimeout(400);
        const deadline = Date.now() + 5000;
        while (Date.now() < deadline) {
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
          const png = await page.screenshot();
          // The fixture includes a cover photograph, while the pre-paint canvas is blank.
          if (png.length < 12_000) continue;
          await writeFile(path.join(dest, name), png);
          return;
        }
        throw new Error(`Canvas did not paint ${name}`);
      };
      await shortcut.waitFor();
      await globalTab.waitFor();
      await page.waitForFunction(() => performance.getEntriesByType('resource')
        .some(resource => resource.name.endsWith('/singapore-cover.jpg')));
      await shortcut.press('Enter');
      await page.waitForURL(url => url.hash === '#/saved');
      await waitForText(/Đã lưu & Bộ sưu tập \(50\)/);
      await page.goBack();
      await page.waitForURL(url => url.hash === '#/profile/phuc');
      await shortcut.waitFor();
      await page.mouse.move(10, 700);
      await capture('owner-profile-saved-390.png');
      await account('Visitor (@lananh)');
      await page.getByRole('button', { name: /Tài khoản @lananh/ }).waitFor();
      await shortcut.waitFor({ state: 'hidden' });
      await globalTab.waitFor();
      await label(/Đã chuyển tài khoản sang @lananh/).waitFor({ state: 'hidden' });
      await capture('visitor-profile-390.png');

      await page.setViewportSize({ width: 360, height: 800 });
      const publication = new URL('?ui-text-scale=2#/publication/pub_hoian_3n2d', origin);
      await page.goto(publication.href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await waitForText(/SNAPSHOT CÔNG KHAI ĐÃ LỌC DỮ LIỆU RIÊNG TƯ/);
      await waitForText('Đà Nẵng – Hội An 3 ngày 2 đêm');
      await capture('publication-hero-360-200.png');
      await reset();
    });

    await check('keyboard-post-overlay-returns-focus', async () => {
      await reset();
      await navigate('Community', '/community');
      const opener = page.getByRole('button', { name: 'Mở bài viết', exact: true }).first();
      const close = page.getByRole('button', { name: 'Đóng bài viết', exact: true });
      const explore = page.getByRole('button', { name: 'Explore', exact: true });
      const exploreBounds = await explore.boundingBox();
      if (!exploreBounds) throw new Error('Desktop navigation is missing');
      await opener.focus();
      await page.keyboard.press('Enter');
      await page.waitForURL(url => url.hash.startsWith('#/community/post/'));
      const postUrl = page.url();
      await close.waitFor();
      const dialog = page.getByRole('dialog', { name: 'Bài viết', exact: true });
      await dialog.waitFor();
      await explore.waitFor({ state: 'hidden' });
      await page.keyboard.press('Tab');
      await page.keyboard.press('Escape');
      await page.waitForURL(url => url.hash.split('?')[0] === '#/community');
      await close.waitFor({ state: 'hidden' });
      await explore.waitFor();
      await page.keyboard.press('Enter');
      await page.waitForURL(url => url.href === postUrl);
      const composer = page.getByRole('textbox', { name: 'Viết bình luận', exact: true });
      await composer.first().waitFor();
      await page.getByRole('group', { name: /Ánh sáng đẹp quá/ }).waitFor();
      await page.mouse.click(
        exploreBounds.x + exploreBounds.width / 2,
        exploreBounds.y + exploreBounds.height / 4,
      );
      await page.waitForURL(url => url.hash.split('?')[0] === '#/community');
      await dialog.waitFor({ state: 'hidden' });
    });

    await check('live-resize-switches-to-phone-layout-and-keeps-working-state', async () => {
      await reset();
      await navigate('Community', '/community');
      await click(/Mở bài viết/);
      await page.waitForURL(url => url.hash.startsWith('#/community/post/'));
      const postUrl = page.url();
      await page.getByRole('textbox', { name: /Viết bình luận/ }).waitFor();

      await page.setViewportSize({ width: 1023, height: 800 });
      await page.getByRole('dialog', { name: 'Bài viết', exact: true }).waitFor({ state: 'hidden' });
      await page.setViewportSize({ width: 860, height: 800 });
      if (page.url() !== postUrl) throw new Error('Narrowing changed the open post');
      await page.getByRole('textbox', { name: /Viết bình luận/ }).waitFor({ state: 'hidden' });
      await click(/Bình luận/);
      await page.getByRole('textbox', { name: /Viết bình luận/ }).waitFor();
      await page.screenshot({ path: path.join(dest, 'phone-resize-comments-860.png') });
      await click('Đóng bình luận');
      await click('Chia sẻ');
      await waitForText(/Sao chép liên kết bài viết/);
      await page.screenshot({ path: path.join(dest, 'phone-resize-share-860.png') });
      await click('Đóng chia sẻ');
      await page.setViewportSize({ width: 1024, height: 800 });
      if (page.url() !== postUrl) throw new Error('Widening changed the open post');
      await page.getByRole('dialog', { name: 'Bài viết', exact: true }).waitFor();
      await page.getByRole('textbox', { name: /Viết bình luận/ }).waitFor();
      await page.getByRole('button', { name: 'Explore', exact: true }).waitFor({ state: 'hidden' });
      await page.setViewportSize({ width: 860, height: 800 });
      await click('Đóng bài viết');
      await page.waitForURL(url => url.hash.split('?')[0] === '#/community');
      await page.getByRole('button', { name: 'Đóng bài viết' }).waitFor({ state: 'hidden' });
      const phoneNav = page.getByRole('tab', { name: 'Đã lưu', exact: true });
      await phoneNav.waitFor();
      if (await page.getByRole('button', { name: 'Community', exact: true }).count()) {
        throw new Error('The desktop toolbar remained at 860 px');
      }
      await page.mouse.move(18, 420);
      await waitForHoiAnPhoto();
      await page.screenshot({ path: path.join(dest, 'phone-resize-feed-860.png') });

      await navigate('Khám phá', '/explore');
      await click('Tìm kiếm nâng cao');
      await typeInto('Tìm kiếm', 'Hoi An');
      await page.getByRole('button', { name: 'Phố cổ Hội An', exact: true }).first().click();
      await page.waitForURL(url => url.hash === '#/place/pl_hoian');
      await click('Thêm vào chuyến đi');
      const add = page.getByRole('button', { name: 'Thêm & mở Planner' });
      await add.waitFor();
      const action = await add.boundingBox();
      if (!action || action.y + action.height < 695) {
        throw new Error('The phone trip picker is not anchored to the bottom');
      }
      await page.screenshot({ path: path.join(dest, 'phone-resize-add-to-trip-860.png') });
      await click('Huỷ');

      await page.setViewportSize({ width: 390, height: 844 });
      await navigate('Chuyến đi', '/trips');
      await click(/Đà Nẵng – Hội An/);
      await click('Mở Day Planner');
      await page.waitForURL(url => url.hash === '#/trips/trip_danang/planner');
      if (await label('Tổng quan kế hoạch').count()) {
        throw new Error('The desktop sidebar is still stacked above the phone timeline');
      }
      await click(/Ngày 2.*hoạt động/);
      await waitForText(/Ngày 2: Hội An/);
      await click('Bản đồ ngày');
      await waitForText(/Bản đồ ngày 2/);
      await page.screenshot({ path: path.join(dest, 'phone-resize-planner-390.png') });

      await navigate('Cộng đồng', '/community');
      await click('Đăng bài');
      await page.waitForURL(url => url.hash === '#/compose');
      await typeInto('Nội dung bài viết', 'resize keeps this draft');
      for (const width of [800, 1280, 390]) {
        await page.setViewportSize({ width, height: 777 });
        await page.getByRole('textbox', { name: 'Nội dung bài viết' }).first().click();
        await waitForFocusedValue('resize keeps this draft');
      }
      await page.keyboard.press('Tab');
      const preview = await page.getByRole('button', { name: 'Xem trước', exact: true }).boundingBox();
      if (!preview || preview.y + preview.height > 777 || preview.y < 640) {
        throw new Error('The phone composer action is outside its bottom action bar');
      }
      await page.screenshot({ path: path.join(dest, 'phone-resize-composer-390.png') });
      await click('Lưu nháp');
      await click('Quay lại Cộng đồng');
      await navigate('Hồ sơ', '/profile/phuc');
      await waitForText(/Chỉnh sửa hồ sơ/);
      await page.screenshot({ path: path.join(dest, 'phone-resize-profile-390.png') });
      await page.getByRole('button', { name: 'Cẩm nang', exact: true }).click();
      await waitForText(/Chưa có cẩm nang nào/);
      for (const width of [1024, 860, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await waitForText(/Chưa có cẩm nang nào/);
        if (new URL(page.url()).hash !== '#/profile/phuc') {
          throw new Error(`Profile route changed at ${width} px`);
        }
      }
    });

    await check('text-scale-200-mobile', async () => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(new URL('?ui-text-scale=2', origin).href, { waitUntil: 'domcontentloaded' });
      await enableSemantics();
      await click('Cộng đồng');
      await page.waitForURL(url => url.hash === '#/community');
      await page.screenshot({ path: path.join(dest, 'community-360-text-200.png') });
      await click(/Mở bài viết/);
      await click('Bình luận');
      await typeInto('Viết bình luận', 'v71-200-phan-tram');
      await verifyFocusedEditorFitsViewport();
      await page.screenshot({ path: path.join(dest, 'comments-360-text-200.png') });
    });

    for (const [width, height] of [
      [1920, 1080], [1440, 900], [1280, 800], [1024, 768],
      [768, 1024], [390, 844], [360, 800],
    ]) {
      await check(`viewport-${width}x${height}`, async () => {
        await page.setViewportSize({ width, height });
        await page.goto(origin, { waitUntil: 'domcontentloaded' });
        await enableSemantics();
        const mobile = width < 1024;
        await navigate(mobile ? 'Cộng đồng' : 'Community', '/community');
        await waitForText('Dành cho bạn');
        await waitForHoiAnPhoto();
        await page.screenshot({ path: path.join(dest, `community-${width}x${height}.png`) });
        await click(/Mở bài viết/);
        await page.waitForURL(url => url.hash.startsWith('#/community/post/'));
        if (width < 1024) await click('Bình luận');
        const composer = page.getByRole('textbox', { name: 'Viết bình luận' }).first();
        await composer.waitFor({ timeout: 5000 });
        await composer.click(); // Wait for Flutter's overlay transition and keyboard focus.
        await verifyFocusedEditorFitsViewport();
        await page.screenshot({ path: path.join(dest, `comments-${width}x${height}.png`) });
      });
    }

    await check('story-expiry-removes-open-media-and-reply', async () => {
      await page.clock.install();
      await reset();
      await navigate('Community', '/community');
      await click(/Story @thu\.ha/);
      await click('Tạm dừng Story');
      await page.getByRole('dialog').getByRole('textbox', { name: 'Trả lời Story' }).waitFor();
      await page.clock.fastForward(23 * 60 * 60 * 1000);
      await waitForText('Story không còn khả dụng');
      const dialog = page.getByRole('dialog');
      if (await dialog.getByRole('img').count() || await dialog.getByRole('textbox').count()) {
        throw new Error('Expired Story still exposes media or its reply field');
      }
      await page.screenshot({ path: path.join(dest, 'story-expires-in-viewer.png') });
      await click('Đóng Story');
      if (await page.getByRole('button', { name: /Story @thu\.ha/ }).count()) {
        throw new Error('Expired Story remains in the tray');
      }
    });
  }
} finally {
  await context.close();
  await browser.close();
  await writeFile(path.join(dest, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  if (receipt.checks.some(check => check.outcome === 'fail') || receipt.pageErrors.length ||
      receipt.consoleErrors.length || receipt.externalRequests.length) {
    process.exitCode = 1;
  }
}
