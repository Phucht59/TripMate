// Fresh browser per run. First interaction per route, without CPU or GPU tracing.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const baseURL = process.env.TRIPMATE_TEST_WEB_URL || 'http://127.0.0.1:4173';
assert.equal(new URL(baseURL).hostname, '127.0.0.1');
const fixture = JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE, 'utf8'));
const dir = process.argv[2];
const repeat = Number(process.argv[3] || 3);
await mkdir(dir, { recursive: true });
const data = [];
for (let i = 0; i < repeat; i++) {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const p = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 },
      locale: 'vi-VN', colorScheme: 'dark', reducedMotion: 'no-preference' });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.setDefaultTimeout(15000);
    await p.goto('/auth');
    await p.getByLabel('Email', { exact: true }).fill(fixture.accounts[0]);
    await p.getByLabel('Mật khẩu').fill(fixture.password);
    await p.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await p.locator('.tm-shell').waitFor();

    for (const [name, route, selector, ready] of [
      ['drawer', '/community', '.tm-desktop-nav [aria-label="Thông báo"]', '.tm-notice-row'],
      ['sheet', '/trips/' + fixture.tripId + '/expenses', 'button:has-text("Ghi nhanh chi phí")', '.tm-expense-sheet'],
      ['today', '/today', 'button:has-text("Ghi chi phí")', '.tm-expense-sheet'],
    ]) {
      if (name === 'sheet') await p.setViewportSize({ width: 390, height: 844 });
      await p.goto(route);
      const trigger = p.locator(selector).first();
      await trigger.waitFor();
      await p.waitForLoadState('networkidle');
      await p.evaluate(() => document.fonts.ready);
      await p.evaluate(ready => {
        const probe = window.openProbe = { frames: [] };
        document.addEventListener('click', () => { probe.click = performance.now(); }, { capture: true, once: true });
        function tick(t) {
          probe.frames.push([t, performance.now()]);
          if (probe.click) {
            if (!probe.dialog && document.querySelector('dialog[open]')) probe.dialog = performance.now();
            if (!probe.content && document.querySelector(ready)) probe.content = performance.now();
          }
          if (!probe.stop) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }, ready);
      await p.waitForTimeout(90);
      await trigger.click();
      await p.locator(ready).first().waitFor();
      await p.waitForTimeout(750);
      const result = await p.evaluate(() => {
        const probe = window.openProbe;
        probe.stop = true;
        const { frames, click, dialog, content } = probe;
        const gaps = frames.slice(1).map(([t, wall], i) => [t - frames[i][0], wall - click])
          .filter(([, time]) => time >= 0).sort((a, b) => a[0] - b[0]);
        const round = n => Math.round(n * 10) / 10;
        return { dialog: round(dialog - click), content: round(content - click),
          max: round(gaps.at(-1)[0]), p95: round(gaps[Math.floor(gaps.length * .95)][0]),
          slow: gaps.filter(([gap]) => gap > 33.4).map(row => row.map(round)), samples: gaps.length };
      });
      assert(Number.isFinite(result.content) && result.dialog >= 0 && result.samples > 10);
      const sample = { i, name, ...result };
      console.log(JSON.stringify(sample));
      data.push(sample);
      await writeFile(dir + '/timing.json', JSON.stringify(data, null, 2));
      if (i === 0) await p.screenshot({ path: dir + '/' + name + '.png' });
      if (name === 'drawer') {
        await p.locator('.tm-notice-mode button').last().click();
        await p.locator('.tm-notice-row').first().waitFor();
      } else {
        const amount = p.locator('input[name="vnd-display"]');
        assert(await amount.evaluate(el => el === document.activeElement));
        await amount.fill('480000');
        assert.equal(await amount.inputValue(), '480.000');
        await p.locator('.tm-expense-private input').check();
        await p.locator('.tm-expense-sheet summary').click();
        await p.locator('.tm-expense-sheet input[name=note]').fill('Kiểm tra');
        assert.equal(await amount.inputValue(), '480.000');
      }
      await p.keyboard.press('Escape');
      await p.locator('dialog[open]').waitFor({ state: 'hidden' });
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}