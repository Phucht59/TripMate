const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../firebase/tests/browser/node_modules/playwright-core');

const chrome = process.env.CHROME_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const frame = pathToFileURL(path.join(__dirname, 'frame.html')).href;

function luminance(hex) {
  const rgb = hex.match(/[0-9a-f]{2}/gi).map(pair => parseInt(pair, 16) / 255);
  const linear = rgb.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
}

async function contrast(page, mode) {
  const pairs = [['--ink','--canvas'],['--muted','--canvas'],['--on','--brand'],['--brand','--sage'],['--focus','--base'],['--error','--tint']];
  for (const [text, background] of pairs) {
    const colors = await page.evaluate(pair => pair.map(variable => getComputedStyle(document.body).getPropertyValue(variable).trim()), [text, background]);
    const levels = colors.map(luminance);
    const ratio = (Math.max(...levels) + .05) / (Math.min(...levels) + .05);
    assert(ratio >= (text === '--focus' ? 3 : 4.5), mode + ' ' + text + ' insufficient contrast');
    console.log(mode, text, background, ratio.toFixed(2) + ':1');
  }
}

async function waitForFrame(page, id) {
  await page.waitForFunction(id => document.body.dataset.screen === id, id);
}

async function animateTo(page, route, expected, seconds) {
  await page.evaluate(route => location.hash = route, route);
  await waitForFrame(page, route);
  const area = page.locator('.wrap');
  await area.and(page.locator('.frame-enter')).waitFor({state:'attached'});
  assert.equal(await area.evaluate(element => getComputedStyle(element).animationName), expected);
  assert.equal(await area.evaluate(element => getComputedStyle(element).animationDuration), seconds);
}

async function main() {
  const browser = await chromium.launch({executablePath:chrome});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(frame+'#today');
    const nav = await page.locator('.club-nav').elementHandle();
    await page.evaluate(() => document.fonts.ready);
    assert(await page.evaluate(() => ['Newsreader', 'Inter'].every(family =>
      [...document.fonts].some(font => font.family === family && font.status === 'loaded'))));
    await contrast(page,'light');
    await animateTo(page, 'explore', 'page-in', '0.2s');
    await animateTo(page, 'feed', 'page-in', '0.2s');
    await animateTo(page, 'following', 'page-in', '0.17s');
    assert(await nav.evaluate(element => element.isConnected));
    assert.equal(await page.locator('.primary-nav [aria-current]').getAttribute('data-nav'),'community');

    // A new selection can interrupt the active transition.
    for (const route of ['today','trips','explore','following']) {
      await page.evaluate(route => location.hash = route, route);
      await waitForFrame(page, route);
    }
    assert.equal(await page.locator('.wrap').count(), 1);
    const first = page.locator('[data-post=gardens]');
    await first.getByRole('button',{name:'Bình luận'}).click();
    const dialog = page.getByRole('dialog');
    assert.equal(await dialog.evaluate(node => getComputedStyle(node).animationDuration), '0.22s');
    await dialog.getByRole('button',{name:'Đóng'}).click();
    await dialog.and(page.locator('.is-closing')).waitFor({state:'attached'});
    await dialog.waitFor({state:'detached'});
    assert(await first.getByRole('button',{name:'Bình luận'}).evaluate(element => element === document.activeElement));

    await page.evaluate(() => location.hash = 'add');
    await waitForFrame(page,'add');
    assert.equal(await page.locator('.sheet').evaluate(node => getComputedStyle(node).animationDuration), '0.25s');

    await page.evaluate(() => location.hash = 'settings');
    await waitForFrame(page,'settings');
    await page.getByRole('button',{name:'Giảm chuyển động'}).click();
    await animateTo(page, 'feed', 'none', '0s');
    assert.equal(await page.locator('.feed-photo img').first().evaluate(node => getComputedStyle(node).animationName),'none');
    await page.reload();
    assert(await page.locator('body').evaluate(body => body.classList.contains('reduce-motion')));

    await page.locator('summary').click();
    await page.getByRole('button',{name:'Giao diện tối'}).click();
    await contrast(page,'dark');
    await page.locator('summary').click();
    await page.evaluate(() => location.hash = 'settings');
    await waitForFrame(page,'settings');
    await page.getByRole('button',{name:'Giảm chuyển động'}).click();
    await page.emulateMedia({reducedMotion:'reduce'});
    await animateTo(page, 'planner', 'none', '0s');
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await animateTo(page, 'feed', 'page-in', '0.2s');
    await first.getByRole('button',{name:'Bình luận'}).click();
    assert.equal(await dialog.evaluate(node => getComputedStyle(node).animationName), 'sheet-up');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    assert.deepEqual(errors, []);
    console.log('PASS tiered animations, persistent navigation, dialog focus, dark theme and both reduced-motion controls.');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
