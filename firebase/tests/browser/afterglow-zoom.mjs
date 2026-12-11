import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const [port, evidencePath] = process.argv.slice(2);
assert.match(port, /^\d{4,5}$/);
const evidence = resolve(evidencePath);
const origin = `http://127.0.0.1:${port}`;
await mkdir(evidence, { recursive: true });
const results = [];
for (const percent of [100, 125, 150, 200]) {
  // Set actual Chrome page zoom in a fresh testing profile.
  const profile = await mkdtemp(join(evidence, 'chrome-profile-'));
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROME_EXECUTABLE,
    viewport: null,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    args: ['--window-size=1440,900', '--force-device-scale-factor=1', '--disable-background-networking'],
  });
  const page = context.pages()[0];
  try {
    await page.goto('chrome://settings/appearance');
    await page.evaluate(factor => chrome.settingsPrivate.setDefaultZoom(factor), percent / 100);
    await page.goto(origin);
    const measured = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }));
    assert.ok(Math.abs(measured.dpr - percent / 100) < .02, JSON.stringify(measured));
    await page.locator('flt-semantics-placeholder').first().evaluate(node => node.click());
    await page.getByRole('button', { name: 'Fixture owner' }).click();
    await page.getByRole('button', { name: 'Refresh Today' }).waitFor();
    const quick = page.getByRole('button', { name: 'Quick Create', exact: true })
      .or(page.getByRole('group', { name: 'Quick Create', exact: true }).getByRole('button')).first();
    await quick.click();
    for (const label of ['Photo / Video', 'Trip', 'Travel tip', 'Place review']) {
      const choice = page.getByRole('button', { name: label, exact: true });
      await choice.waitFor();
      const rect = await choice.boundingBox();
      assert.ok(rect.x >= 0 && rect.x + rect.width <= measured.width &&
        rect.y >= 0 && rect.y + rect.height <= measured.height, `${label} at ${percent}%`);
    }
    await page.screenshot({ path: join(evidence, `quick-create-zoom-${percent}.png`) });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Travel tip', exact: true }).waitFor({ state: 'hidden' });
    results.push({ percent, ...measured, browser: await page.evaluate(() => navigator.userAgent) });
  } finally {
    await context.close();
  }
}
await writeFile(join(evidence, 'zoom-receipt.json'), JSON.stringify(results, null, 2));
