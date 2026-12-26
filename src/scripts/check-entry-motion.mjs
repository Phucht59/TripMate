// Read-only checks on a deployed web origin or a local copy of its static files.
// node scripts/check-entry-motion.mjs https://heytripmate.me [public-directory]
import { chromium, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const [, , origin, folder] = process.argv;
const browser = process.env.BROWSER_CHANNEL === 'webkit' ? await webkit.launch()
  : await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
async function check(reducedMotion) {
  const page = await browser.newPage({
    baseURL: origin, locale:'vi-VN', viewport:{width:390,height:844},
    deviceScaleFactor:3, hasTouch:true, isMobile:true, reducedMotion,
  });
  const issues = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => issues.push(e.message));
  page.on('response', r => { if (r.status() >= 400) issues.push([new URL(r.url()).pathname,r.status()]); });
  if (folder) await page.route(origin+'/**', route => {
    const { pathname } = new URL(route.request().url());
    const file = pathname.startsWith('/assets/') ? pathname :
      ['/', '/auth'].includes(pathname) ? 'index.html' : 'workspace.html';
    return route.fulfill({path:join(folder,file)});
  });
  await page.addInitScript(() => {
    window.motionLog = [];
    document.addEventListener('animationstart', e => window.motionLog.push(e.animationName));
    const animate = Element.prototype.animate;
    Element.prototype.animate = function(frames, options) {
      const result = animate.call(this, frames, options);
      if (result.id) window.motionLog.push(result.id);
      return result;
    };
  });
  await page.goto('/');
  await page.locator('.tm-auth-form').waitFor();
  await page.waitForLoadState('networkidle');
  const initial = await page.evaluate(() => performance.getEntriesByType('resource').map(r => new URL(r.name).pathname));
  assert.equal(initial.filter(s => /hoi-an-evening.*webp/.test(s)).length,1);
  assert(!initial.some(s => /\.(woff2|ttf)$|son-tra-thumb|\/index-[\w-]+\.css/.test(s)));
  const entry = page.locator('.tm-guest-start a[href="/explore"]');
  const position = await entry.boundingBox();
  // Cancel a press. Loading the full styles must leave the form exactly in place.
  await entry.dispatchEvent('pointerdown',{isPrimary:true,button:0,pointerType:'touch'});
  await page.waitForFunction(() => !document.querySelector('link[data-workspace-css]'));
  assert.deepEqual(await entry.boundingBox(), position);
  await page.locator('.tm-route-menu summary').click();
  await page.locator('.tm-route-menu[open] button').first().waitFor();
  await page.keyboard.press('Escape');
  await entry.click();
  await page.locator('.tm-moment').first().waitFor();
  const chips = page.locator('.tm-explore-filters button');
  await chips.nth(2).click();
  await chips.first().click();
  await page.locator('.tm-moment a[href^="/places/"]').first().click();
  await page.locator('.tm-place-intro').waitFor();
  await page.goBack();
  await page.locator('.tm-moment').first().waitFor();
  await page.waitForTimeout(520);
  assert.equal(await page.locator('.tm-mobile-bottom nav [aria-current]').count(),1);
  await page.locator('.tm-mobile-bottom a[href^="/community"]').first().click();
  await page.locator('.tm-community,.tm-sparse-feed').first().waitFor();
  await page.waitForTimeout(400);
  const nav = await page.evaluate(() => window.motionLog);
  const moving = reducedMotion === 'no-preference';
  for (const name of ['tm-selection','tm-arrival-fade']) assert.equal(nav.includes(name),moving,JSON.stringify(nav));
  await page.goto('/places/ha-long');
  const angles = page.locator('.tm-angle-switch button');
  await page.locator('.tm-photo-launch img').evaluate(img => img.decode());
  await angles.nth(2).click();
  await page.locator('.tm-photo-launch img').evaluate(img => img.decode());
  await page.waitForFunction(() => document.querySelector('.tm-photo-launch img')?.dataset.angle === '2');
  await angles.nth(1).click();
  await angles.first().click();
  await page.waitForTimeout(450);
  assert.equal(await angles.first().getAttribute('aria-pressed'),'true');
  const photo = await page.evaluate(() => window.motionLog);
  for (const name of ['tm-selection','tm-angle']) assert.equal(photo.includes(name),moving,JSON.stringify(photo));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth-innerWidth),0);
  assert.deepEqual(issues,[]);
  console.log(JSON.stringify({ reducedMotion, nav:[...new Set(nav)], photo:[...new Set(photo)], issues }));
  await page.close();
}
try {
  await check('no-preference');
  await check('reduce');
} finally {
  await browser.close();
}
