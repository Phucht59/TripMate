import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { cpus, release, totalmem } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.TRIPMATE_PLAYWRIGHT_MODULE || 'playwright-core');
const [origin = 'http://127.0.0.1:4177', output = '.local/v71-benchmark', mode = 'full'] =
  process.argv.slice(2);
const repetitions = Number(process.env.TRIPMATE_REPETITIONS ?? 3);
const traceEnabled = process.env.TRIPMATE_TRACE === '1';
const viewport = { width: 1440, height: 900 };
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const entryAsset = process.env.TRIPMATE_WEB_RUNTIME === 'wasm' ? '/main.dart.wasm' : '/main.dart.js';
const response = await fetch(new URL(entryAsset, origin));
if (!response.ok) throw new Error(`Bundle request returned ${response.status}`);
const cacheControl = response.headers.get('cache-control');
const bundleSha256 = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');
if (process.env.TRIPMATE_BUNDLE_SHA256 &&
    bundleSha256 !== process.env.TRIPMATE_BUNDLE_SHA256.toLowerCase()) {
  throw new Error(`Unexpected bundle SHA-256 ${bundleSha256}`);
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: chrome, headless: false });
const systemInfo = await browser.newBrowserCDPSession();
const { gpu } = await systemInfo.send('SystemInfo.getInfo');
const receipt = {
  startedAt: new Date().toISOString(), origin, mode, repetitions, viewport, entryAsset, bundleSha256, cacheControl,
  browser: browser.version(), os: release(), cpu: cpus()[0].model,
  logicalCores: cpus().length, memoryGiB: totalmem() / 1024 ** 3,
  screenRefreshHz: Number(process.env.TRIPMATE_DISPLAY_HZ) || null,
  headed: true, recorded: false, screenshotCount: 0, traceEnabled,
  gpuDevices: gpu.devices, gpuStatus: gpu.featureStatus, cases: [],
};

function installMeasurement() {
  const state = { intervals: [], longTasks: [], events: [] };
  let previous = 0;
  function tick(timestamp) {
    if (state.start && previous >= state.start) state.intervals.push(timestamp - previous);
    previous = timestamp;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) state.longTasks.push(entry.toJSON());
  }).observe({ type: 'longtask', buffered: true });
  if (PerformanceObserver.supportedEntryTypes.includes('event')) {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) state.events.push(entry.toJSON());
    }).observe({ type: 'event', durationThreshold: 16 });
  }
  window.tripMateMeasurement = state;
}

async function accessibilitySnapshot(page) {
  return page.locator('body').ariaSnapshot().catch(() => '');
}

async function enableSemantics(page) {
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const semantics = page.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(semantics).first().waitFor({ state: 'attached', timeout: 35_000 });
  if (await placeholder.count()) await placeholder.evaluate(element => element.click());
  await semantics.waitFor({ state: 'attached', timeout: 15_000 });
}

async function metrics(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  const names = new Set(['JSHeapUsedSize', 'JSHeapTotalSize', 'LayoutCount', 'LayoutDuration',
    'ScriptDuration', 'TaskDuration']);
  return {
    ...Object.fromEntries(metrics.filter(metric => names.has(metric.name))
      .map(metric => [metric.name, metric.value])),
    ...await cdp.send('Memory.getDOMCounters'),
  };
}

const framesSettled = page => page.evaluate(() =>
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function runVisit(context, repetition, cache) {
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const problems = [];
  const imageResponses = [];
  const runtimeResources = new Set();
  page.on('pageerror', error => problems.push(String(error)));
  page.on('console', entry => {
    if (entry.type() === 'error') problems.push(entry.text());
  });
  page.on('response', response => {
    const url = new URL(response.url());
    if (/^\/main\.dart\.(m?js|wasm)$|\/(skwasm(?:_st|_heavy)?|canvaskit)\.(js|wasm)$/.test(url.pathname)) {
      runtimeResources.add(url.pathname);
    }
    if (/\.(jpg|jpeg|png|webp)(\?|$)/i.test(response.url())) {
      imageResponses.push(response.url());
    }
  });
  await page.addInitScript(installMeasurement);
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const label = name => page.getByText(name, { exact: typeof name === 'string' }).first();
  const route = hash => page.waitForURL(url => typeof hash === 'string'
    ? url.hash === hash : hash.test(url.hash));
  const nav = async (name, hash) => {
    await button(name).click();
    await route(hash);
  };
  const results = [];
  const entry = { repetition, cache, results, problems };
  receipt.cases.push(entry);

  async function record(name, action, activityMs = 220) {
    const before = await metrics(cdp);
    await page.evaluate(name => {
      const state = window.tripMateMeasurement;
      state.intervals = [];
      state.start = performance.now();
      performance.mark(`${name}-start`);
    }, name);
    try {
      await action();
      // Include the transition and its first settled frames in the sample.
      if (activityMs) await page.waitForTimeout(activityMs);
      await framesSettled(page);
      const timings = await page.evaluate(name => {
        const state = window.tripMateMeasurement;
        const end = performance.now();
        performance.mark(`${name}-end`);
        performance.measure(name, { start: state.start, end });
        const sorted = [...state.intervals].sort((a, b) => a - b);
        const within = entry => entry.startTime >= state.start && entry.startTime < end;
        const values = {
          durationMs: end - state.start,
          frameCount: sorted.length,
          frameP50Ms: sorted[Math.ceil(sorted.length * 0.5) - 1] ?? null,
          frameP95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1] ?? null,
          maxIntervalMs: sorted.at(-1) ?? null,
          over16_7Percent: sorted.length
            ? 100 * sorted.filter(interval => interval > 16.7).length / sorted.length : null,
          longTasks: state.longTasks.filter(within),
          slowEventTiming: state.events.filter(within),
        };
        state.start = 0;
        return values;
      }, name);
      results.push({ name, ...timings, before, after: await metrics(cdp) });
    } catch (error) {
      results.push({ name, error: String(error), url: page.url() });
      await writeFile(path.join(output, `${repetition}-${cache}-${name}.aria.txt`),
        await accessibilitySnapshot(page));
    }
  }

  try {
    if (traceEnabled) {
      await cdp.send('Tracing.start', {
        categories: 'devtools.timeline,disabled-by-default-devtools.timeline.frame,blink.user_timing,cc,viz',
        transferMode: 'ReturnAsStream',
      });
    }
    const launchedAt = performance.now();
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await enableSemantics(page);
    await button('Today').waitFor();
    entry.firstUsableMs = performance.now() - launchedAt;
    entry.runtime = {
      resources: [...runtimeResources],
      crossOriginIsolated: await page.evaluate(() => crossOriginIsolated),
    };
    if (!runtimeResources.has(entryAsset) ||
        (process.env.TRIPMATE_WEB_RUNTIME === 'wasm' &&
          ![...runtimeResources].some(asset => /skwasm/.test(asset)))) {
      throw new Error(`Unexpected Flutter runtime: ${JSON.stringify(entry.runtime)}`);
    }
    entry.screen = await page.evaluate(() => ({
      width: screen.width, height: screen.height, dpr: devicePixelRatio,
      documentVisible: document.visibilityState === 'visible',
    }));
    entry.navigationTiming = await page.evaluate(() => performance.getEntriesByType('navigation')[0].toJSON());
    await record('idle', async () => {}, 1000);
    await nav('Trips', '#/trips');
    await nav('Explore', '#/explore');
    await framesSettled(page);
    const trips = await button('Trips').boundingBox();
    const explore = await button('Explore').boundingBox();
    await record('rapid-navigation', async () => {
      for (let index = 0; index < 24; index++) {
        const rect = index % 2 ? explore : trips;
        await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
        await page.waitForTimeout(60);
      }
      await route('#/explore');
    });
    if (mode === 'full') {
      await record('feed-open', async () => {
        await nav('Community', '#/community');
        await button(/Mở bài viết/).waitFor();
        await page.getByRole('img', { name: /Đèn lồng trên phố cổ Hội An|Góc tường vàng/ }).first().waitFor();
      });
      await record('feed-scroll', async () => {
        await page.mouse.move(600, 700);
        for (const distance of [450, 450, 450, -450, -450, -450]) {
          await page.mouse.wheel(0, distance);
          await framesSettled(page);
        }
      });
      await nav('Community', '#/community');
      await record('post-detail-open', async () => {
        await button(/Mở bài viết/).click();
        await route(/#\/community\/post\//);
      });
      await record('comments-scroll-and-input', async () => {
        await page.mouse.move(1080, 600);
        await page.mouse.wheel(0, 560);
        const input = page.getByRole('textbox', { name: 'Viết bình luận' }).first();
        await input.click();
        await page.keyboard.type('TripMate V7.1 benchmark', { delay: 35 });
      });
      await record('post-detail-close', async () => {
        await button('Đóng bài viết').click();
        await route(/^#\/community(?:\?|$)/);
      });
      await record('story-playback', async () => {
        await button(/Story @thu\.ha/).click();
        await button('Tạm dừng Story').waitFor();
      }, 650);
      await record('story-input-and-close', async () => {
        await page.getByRole('textbox').last().click();
        await page.keyboard.type('TripMate story', { delay: 35 });
        await button('Đóng Story').click();
      });
      await nav('Explore', '#/explore');
      await button('Tìm kiếm nâng cao').click();
      await route(/#\/search/);
      await record('search-type-and-results', async () => {
        await page.getByRole('textbox', { name: 'Tìm kiếm' }).first().click();
        for (const syllable of ['Hội', ' An']) {
          await page.keyboard.insertText(syllable);
          await framesSettled(page);
        }
        await page.keyboard.press('Enter');
        await button('Phố cổ Hội An').waitFor();
      });
      await nav('Trips', '#/trips');
      await page.getByRole('group', { name: /Sắp tới Đà Nẵng – Hội An/ }).click();
      await route('#/trips/trip_danang');
      await record('planner-open', async () => {
        await button('Mở Day Planner').click();
        await route('#/trips/trip_danang/planner');
        await button('Thêm hoạt động').waitFor();
      });
      await record('planner-drag', async () => {
        const source = 'Kéo để sắp xếp Đến sân bay Đà Nẵng & ăn sáng Mì Quảng';
        const destination = 'Kéo để sắp xếp Bán đảo Sơn Trà';
        const [from, to] = await Promise.all([
          label(source).boundingBox(), label(destination).boundingBox(),
        ]);
        if (!from || !to || from.y >= to.y) throw new Error('Unexpected planner starting order');
        await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
        await page.mouse.down();
        await page.mouse.move(to.x + to.width + 24, to.y + to.height / 2, { steps: 16 });
        await page.mouse.up();
        await page.waitForFunction(([source, destination]) => {
          const nodes = Array.from(document.querySelectorAll('flt-semantics'));
          const first = nodes.find(node => node.textContent === source)?.getBoundingClientRect();
          const second = nodes.find(node => node.textContent === destination)?.getBoundingClientRect();
          return first && second && first.y > second.y;
        }, [source, destination]);
      });
      await record('planner-overlay', async () => {
        await button('Thêm hoạt động').click();
        await page.getByRole('textbox', { name: 'Tên hoạt động' }).first().waitFor();
        await page.keyboard.press('Escape');
        await label('Thêm hoạt động cho Ngày 1').waitFor({ state: 'hidden' });
      });
      await nav('Trips', '#/trips');
      await record('dense-planner', async () => {
        await page.getByRole('group', { name: /Xuyên Việt 14 ngày/ })
          .getByRole('button', { name: 'Mở Planner >' }).click();
        await route('#/trips/trip_xuyenviet_14d/planner');
        await label(/14 ngày · 42 hoạt động/).waitFor();
        await page.mouse.move(160, 470);
        await page.mouse.wheel(0, 920);
        await button(/Ngày 14.*hoạt động/).click();
        await label(/Chặng 14 — Hành trình Xuyên Việt/).waitFor();
      });
      await record('saved-dense', async () => {
        await nav('Saved', '#/saved');
        await page.mouse.move(700, 650);
        await page.mouse.wheel(0, 900);
        await framesSettled(page);
        await page.mouse.wheel(0, -900);
      });
    }
    entry.runtime.resources = [...runtimeResources];
    entry.imageRequests = [...new Set(imageResponses)];
    entry.imageResourceTiming = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(entry => /\.(jpg|jpeg|png|webp)(\?|$)/i.test(entry.name))
      .map(entry => ({ name: entry.name, duration: entry.duration, transferSize: entry.transferSize,
        encodedBodySize: entry.encodedBodySize })));
  } catch (error) {
    entry.error = String(error);
    entry.url = page.url();
    await writeFile(path.join(output, `${repetition}-${cache}.aria.txt`),
      await accessibilitySnapshot(page));
  } finally {
    if (traceEnabled) {
      const completed = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
      await cdp.send('Tracing.end');
      const { stream } = await completed;
      const buffers = [];
      for (;;) {
        const chunk = await cdp.send('IO.read', { handle: stream });
        buffers.push(Buffer.from(chunk.data, chunk.base64Encoded ? 'base64' : 'utf8'));
        if (chunk.eof) break;
      }
      await cdp.send('IO.close', { handle: stream });
      const trace = Buffer.concat(buffers);
      const eventCounts = {};
      for (const { name } of JSON.parse(trace).traceEvents) {
        if (/DroppedFrame|DrawFrame|FramePresented|PresentationFeedback|Decode Image|ImageDecode/.test(name)) {
          eventCounts[name] = (eventCounts[name] ?? 0) + 1;
        }
      }
      entry.traceEventCounts = eventCounts;
      await writeFile(path.join(output, `${repetition}-${cache}.trace.json.gz`), gzipSync(trace));
    }
    await page.close();
  }
}

try {
  for (let repetition = 1; repetition <= repetitions; repetition++) {
    const context = await browser.newContext({ viewport });
    try {
      await runVisit(context, repetition, 'cold-context');
      await runVisit(context, repetition, 'warm-context');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(path.join(output, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  const failures = receipt.cases.flatMap(entry => [
    ...(entry.error ? [entry.error] : []),
    ...entry.results.filter(result => result.error).map(result => `${result.name}: ${result.error}`),
  ]);
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
  }
}
