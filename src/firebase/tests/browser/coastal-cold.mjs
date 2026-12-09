import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright-core';

const origin = process.env.TRIPMATE_COASTAL_URL ?? 'http://127.0.0.1:7382';
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const comparison = process.env.TRIPMATE_COASTAL_COMPARE_URL;
if (comparison) assert.match(comparison, /^http:\/\/127\.0\.0\.1:\d+$/);
const evidence = resolve(process.argv[2] ?? '../report/docs/evidence/coastal-web-implementation');
const viewport = {width: 1440, height: 900};
const conditions = ['normal', 'low-cost-image', 'visual-only'];
// The Coast Club desktop navigation is fixed at these points at this viewport.
// Using the same physical click also permits measuring without the AX overlay.
const paths = [['explore', 350], ['community', 554]];
const transparentPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=', 'base64');
await mkdir(evidence, {recursive: true});

const targets = comparison
  ? [['baseline', origin], ['candidate', comparison]]
  : [['preview', origin]];
const releases = Object.fromEntries(await Promise.all(targets.map(async ([label, url]) => {
  const response = await fetch(`${url}/main.dart.js`, {method: 'HEAD'});
  assert(response.ok, `Missing release at ${url}`);
  return [label, Number(response.headers.get('content-length'))];
})));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE,
  args: ['--disable-background-networking', '--proxy-server=http://127.0.0.1:1'],
});
const results = [];

async function armMeasurement(page) {
  await page.evaluate(() => {
    window.coldNavigation = new Promise(resolve => {
      const tasks = [];
      const observer = new PerformanceObserver(list => tasks.push(...list.getEntries()));
      observer.observe({entryTypes: ['longtask']});
      window.addEventListener('pointerdown', () => {
        const start = performance.now();
        let previous;
        let first;
        const intervals = [];
        function frame(timestamp) {
          const elapsed = performance.now() - start;
          if (previous === undefined) first = elapsed;
          else intervals.push(timestamp - previous);
          previous = timestamp;
          if (elapsed < 460) {
            requestAnimationFrame(frame);
            return;
          }
          tasks.push(...observer.takeRecords());
          observer.disconnect();
          resolve({
            firstFrameMs: Math.round(first),
            maxGapMs: Math.round(Math.max(...intervals)),
            tasks: tasks.filter(task => task.startTime + task.duration > start).map(task => ({
              startMs: Math.round(task.startTime - start), ms: Math.round(task.duration),
            })),
            photos: performance.getEntriesByType('resource')
              .filter(entry => entry.name.endsWith('.webp') && entry.startTime >= start)
              .map(entry => ({file: entry.name.split('/').at(-1),
                startMs: Math.round(entry.startTime - start), ms: Math.round(entry.duration)})),
          });
        }
        requestAnimationFrame(frame);
      }, {capture: true, once: true});
    });
  });
}

async function measure(url, condition, path, x) {
  const context = await browser.newContext({viewport, serviceWorkers: 'block'});
  try {
    if (condition === 'low-cost-image') {
      await context.route('**/*.webp', route => route.fulfill({body: transparentPng, contentType: 'image/png'}));
    }
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(url);
    const placeholder = page.locator('flt-semantics-placeholder').first();
    await placeholder.waitFor({state: 'attached', timeout: 20000});
    if (condition !== 'visual-only') {
      await placeholder.evaluate(node => node.click());
      await page.getByRole('button', {name: 'Today', exact: true}).first().waitFor();
    }
    await page.mouse.move(x, 37);
    await page.waitForTimeout(365);
    await armMeasurement(page);
    await page.mouse.click(x, 37);
    await page.waitForURL(`**/#/${path}`, {timeout: 4500});
    const timing = await page.evaluate(() => window.coldNavigation);
    assert.deepEqual(errors, [], `${condition} ${path}`);
    assert(Number.isFinite(timing.maxGapMs), `${condition} ${path} produced no frame intervals`);
    return timing;
  } finally {
    await context.close();
  }
}

try {
  for (let repeat = 0; repeat < 3; repeat++) {
    const order = repeat % 2 === 0 ? targets : [...targets].reverse();
    for (const condition of conditions) {
      for (const [path, x] of paths) {
        for (const [target, url] of order) {
          const timing = await measure(url, condition, path, x);
          results.push({target, condition, path, repeat, ...timing});
          console.log(`${target} ${condition} ${path} ${repeat + 1}: ${timing.maxGapMs}ms`);
        }
      }
    }
  }
} finally {
  await writeFile(join(evidence, 'browser-motion-cold.json'), JSON.stringify({
    browser: browser.version(), viewport,
    releaseBytes: releases[targets[0][0]], releases, results,
  }, null, 2) + '\n');
  await browser.close();
}
