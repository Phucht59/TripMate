import assert from 'node:assert/strict';
import { chromium, webkit, devices } from 'playwright-core';

const url = process.env.TRIPMATE_TEST_WEB_URL ?? 'http://127.0.0.1:4173';
const ignoreHTTPSErrors=url==='https://127.0.0.1:4173';
const desktop = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];
try {
  const page = await desktop.newPage({ ignoreHTTPSErrors, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForURL('**/auth');
  await page.locator('.tm-guest-entry').click();
  await page.getByRole('heading', { name: 'Cộng đồng' }).waitFor();
  assert.equal(await page.locator('.tm-topbar>div .tm-nav-link').count(),5);
  for (const width of [1440, 1280, 1024, 1023, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.locator('.tm-topbar').isVisible(), width >= 1024);
    assert.equal(await page.locator('.tm-mobile-bottom').isVisible(), width < 1024);
    assert.equal(await page.locator('.tm-mobile-bottom canvas').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const visibleNav = page.getByRole('navigation', { name: 'Điều hướng chính' });
    assert.deepEqual((await visibleNav.getByRole('link').all()).length, 5);
    assert.equal(await visibleNav.locator('a').first().getAttribute('aria-label'), 'Cộng đồng');
    assert.deepEqual(await visibleNav.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('aria-label'))),
      width>=1024 ? ['Cộng đồng','Khám phá','Chuyến đi','Hôm nay','Đã lưu'] : ['Cộng đồng','Khám phá','Tạo','Chuyến đi','Hồ sơ']);
    if (width<1024) assert.ok(await visibleNav.locator('a').evaluateAll(links=>links.every(a=>a.clientHeight>=44 && !!a.querySelector('svg'))));
  }
  await page.goto(url + '/settings');
  await page.getByRole('heading', { name: 'Cài đặt' }).waitFor();
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  for (const [label, theme] of [['Sáng', 'light'], ['Tối', 'dark']]) {
    await page.getByRole('button', { name: label, exact: true }).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
    const contrasts = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      const linear = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      function luminance(token) {
        const color = style.getPropertyValue('--tm-' + token).trim();
        const swatch = document.createElement('span');
        if (!color || !CSS.supports('color',color)) throw Error('Missing color '+token);
        swatch.style.color=color;
        document.body.appendChild(swatch);
        const rgb=getComputedStyle(swatch).color;
        swatch.remove();
        const colors=rgb.match(/\d+/g).slice(0,3).map(channel=>linear(Number(channel)/255));
        return colors[0] * 0.2126 + colors[1] * 0.7152 + colors[2] * 0.0722;
      }
      return [['ink-primary', 'bg-canvas'], ['ink-secondary', 'surface-base'],
        ['ink-muted', 'surface-elevated'], ['on-accent', 'accent'], ['accent-ink', 'bg-canvas']]
        .map(pair => {
          const values = pair.map(luminance);
          return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
        });
    });
    assert(contrasts.every(value => value >= 4.5), `${theme}: ${contrasts.join(', ')}`);
    console.log(theme, 'contrast ratios', contrasts.map(value => value.toFixed(2)).join(', '));
  }
  assert.deepEqual(errors, []);
  console.log('Edge: 1440, 1280, 1024, 1023, 768, 390 and 320 px, 200% text, navigation and CSS fallback verified');
} finally {
  await desktop.close();
}

const mobile = await webkit.launch({ headless: true });
try {
  const page = await mobile.newPage({ ignoreHTTPSErrors, ...devices['iPhone 13'] });
  await page.goto(url + '/community');
  await page.getByRole('heading', { name: 'Cộng đồng' }).waitFor();
  assert.equal(await page.locator('meta[name="viewport"]').getAttribute('content'),
    'width=device-width, initial-scale=1, viewport-fit=cover');
  const capsule = page.locator('.tm-mobile-bottom');
  await capsule.waitFor();
  assert.equal(await capsule.locator('canvas').count(), 0);
  const position = await capsule.evaluate(el => ({
    bottom: getComputedStyle(el).bottom, backdrop: getComputedStyle(el).backdropFilter,
    fits: el.getBoundingClientRect().right <= window.innerWidth,
  }));
  assert(position.fits && parseFloat(position.bottom) === 0);
  assert.equal(position.backdrop,'none');
  assert.deepEqual(await capsule.locator('.tm-nav-label').allTextContents(), ['Cộng đồng','Khám phá','Tạo','Chuyến đi','Hồ sơ']);
  console.log('Mobile WebKit: viewport-fit, anchored navigation and labels verified');
} finally {
  await mobile.close();
}
