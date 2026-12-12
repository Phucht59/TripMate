import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const origin = process.env.TRIPMATE_TRAVEL_URL ?? 'http://127.0.0.1:7364';
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const evidence = resolve(process.argv[2] ?? '../report/docs/evidence/tripmate-web');
const auditLayout = process.argv.includes('--layout');
await mkdir(evidence, {recursive: true});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE,
  args: ['--disable-background-networking'],
});
const context = await browser.newContext({viewport: {width: 1440, height: 900},
  serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write']});
const errors = [], checks = [], external = new Set(), failures = [];
const cloud = new Map();
let compiledBytes = null;
const page = await context.newPage();
page.setDefaultTimeout(9000);
const isPhoto = url => url.origin === 'https://thumb.wikimedia.org' &&
  url.pathname.startsWith('/wikipedia/commons/thumb/');
await context.route('**/*', route => {
  const url = new URL(route.request().url());
  if (url.origin === origin || !['http:', 'https:'].includes(url.protocol) || isPhoto(url)) return route.continue();
  external.add(url.origin);
  return route.abort();
});
page.on('pageerror', error => errors.push(String(error)));
page.on('console', message => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('requestfailed', request => {
  if (isPhoto(new URL(request.url()))) failures.push(request.failure().errorText + ' ' + request.url());
});
page.on('response', response => {
  const url = new URL(response.url());
  if (url.origin === origin && url.pathname === '/main.dart.js') {
    compiledBytes = Number(response.headers()['content-length']);
  }
  if (isPhoto(url)) cloud.set(response.url(), {
    status: response.status(), type: response.headers()['content-type'],
  });
});
async function semantics() {
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const tree = page.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(tree).first().waitFor({state: 'attached', timeout: 25000});
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await tree.waitFor({state: 'attached'});
}
const literal = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exact = value => new RegExp('^' + literal(value) + '(?:$|\\s)', 'i');
function action(text) {
  const name = exact(text);
  return page.getByRole('button', {name}).or(page.getByRole('checkbox', {name}))
    .or(page.getByRole('menuitem', {name})).or(page.getByRole('switch', {name}))
    .or(page.getByRole('tab', {name})).first();
}
async function press(text) {
  await action(text).click();
}
async function see(text) {
  const name = new RegExp(literal(text), 'i');
  await page.getByText(name).or(page.getByRole('banner', {name})).or(page.getByRole('heading', {name}))
    .or(page.getByRole('group', {name})).or(page.getByRole('button', {name})).first().waitFor();
}
async function fill(label, value, submit = false) {
  await page.getByRole('textbox', {name: exact(label)}).first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(value);
  await page.keyboard.press(submit ? 'Enter' : 'Tab');
}
async function visit(path) {
  await page.goto(origin + '/#' + path);
  await semantics();
}
async function snap(name) {
  await page.waitForTimeout(375);
  await page.screenshot({path: join(evidence, name + '.png')});
}
async function layoutRecord(name, path, title, width, height) {
  await page.setViewportSize({width, height});
  const drawer = /[?](add|edit)=/.test(path);
  if (drawer) await page.goto('about:blank');
  await visit(path);
  await see(title);
  await page.waitForTimeout(425);
  let tripNameField;
  if (name === '09-create' && width === 390) {
    tripNameField = await page.getByRole('textbox', {name: exact('Trip name')}).boundingBox();
    assert.ok(tripNameField && tripNameField.y + tripNameField.height < height - 62,
      'Trip name falls below the mobile fold');
  }
  await page.mouse.move(0, 0);
  const record = await page.evaluate(() => {
    const precise = value => Math.round(value * 10) / 10;
    const nodes = [...document.querySelectorAll('flt-semantics-host flt-semantics')];
    return nodes.flatMap(node => {
      const role = node.getAttribute('role');
      const label = (node.getAttribute('aria-label') || node.innerText || '').trim();
      const rect = node.getBoundingClientRect();
      if (!label || !rect.width || !rect.height || rect.bottom < 0 || rect.top >= innerHeight ||
          !['img','button','heading','textbox','banner','tab','alertdialog'].includes(role)) return [];
      return [{role, label: label.slice(0,110), x: precise(rect.x), y: precise(rect.y),
        w: precise(rect.width), h: precise(rect.height), inViewport: rect.bottom <= innerHeight}];
    });
  });
  assert.ok(record.length > 0, 'No visible geometry for ' + name);
  await snap(`layout/${width}/${name}`);
  if (drawer) {
    await press('Close activity panel');
    await action('Close activity panel').waitFor({state:'hidden'});
  }
  return {name, path, viewport: [width,height], tripNameField, elements: record};
}
async function run(name, callback) {
  try {
    await callback();
    checks.push({name, status:'PASS'});
    console.log('PASS', name);
  } catch (error) {
    checks.push({name, status:'FAIL', error: String(error)});
    throw error;
  }
}

try {
  await run('Open a blank personal workspace with real photography', async () => {
    const response = page.waitForResponse(response => isPhoto(new URL(response.url())) && response.ok());
    await visit('/');
    await see('Your travel space');
    await see('Go where you’re curious.');
    await response;
    assert.equal(await action('Switch account').count(), 0);
    await snap('01-today');
  });
  await run('Search STB, inspect source credits, and save a real place', async () => {
    await press('Find a place');
    await see('Singapore, at your pace.');
    await snap('02-explore');
    await fill('Search places, guides and stories', 'National Gallery', true);
    await see('Results for “National Gallery”');
    await press('View National Gallery Singapore');
    await see("1 St Andrew's Road");
    await see('Singapore Tourism Board');
    await snap('03-place');
    await press('Photo credits');
    await see('National Gallery looking side-on from Padang.jpg');
    await press('Close');
    await press('Save place');
    await press('Saved');
    await see('National Gallery Singapore');
  });
  await run('Create a trip, add the place, save and reload the itinerary', async () => {
    await press('Trips');
    await press('New trip');
    await fill('Trip name', 'Singapore on my terms');
    await press('Review trip');
    await press('Create trip');
    await see('Singapore on my terms');
    await press('Add activity');
    await press('Saved');
    await press('National Gallery Singapore');
    await press('Add to itinerary');
    await press('Save changes');
    await page.reload();
    await semantics();
    await see('Singapore on my terms');
    await see('National Gallery Singapore');
    await see('Your saved places are already on this day.');
    await snap('04-itinerary');
    await press('Hide saved places');
    await press('Show saved places');
    await press('Calendar');
    await press('Hide calendar');
    await press('Today');
    await see('Singapore on my terms');
    await snap('05-today-returning');
  });
  await run('Keep a personal journal entry across reload and revisit saved catalog', async () => {
    await press('Journal');
    await press('New entry');
    await fill('Title', 'The quiet side of the city');
    await fill('Caption', 'Leave enough time to walk around the Civic District.');
    await press('Preview entry');
    await press('Save entry');
    await see('The quiet side of the city');
    await page.reload();
    await semantics();
    await see('The quiet side of the city');
    await snap('06-journal');
    await press('Saved');
    await see('National Gallery Singapore');
  });
  await run('Desktop and phone viewport, sidebar, and copy itinerary', async () => {
    await press('Compact navigation');
    await press('Expand navigation');
    await visit('/downloads');
    await see('Trip copies');
    await press('Copy Singapore on my terms');
    await see('Itinerary copied');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(copied.includes('National Gallery Singapore'));
    await page.reload();
    await semantics();
    for (const [width,height] of [[1280,800],[1536,864],[1920,1080],[390,844]]) {
      await page.setViewportSize({width,height});
      await visit('/');
      await see('Singapore on my terms');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await snap('today-' + width);
    }
  });
  if (auditLayout) {
    await run('Pixel audit for the 20 principal screens at desktop and mobile sizes', async () => {
      const sheets = [];
      const surfaces = [
        ['01-today','/','Your travel space'], ['02-explore','/explore','Singapore, at your pace.'],
        ['03-search','/search?q=National%20Gallery','Results for “National Gallery”'],
        ['04-destination','/destination','Singapore'],
        ['05-place','/place/stb-1001','National Gallery Singapore'],
        ['06-place-text','/place/stb-1004','Armenian Church'],
        ['07-route','/guide/singapore-river-and-bay','Singapore by the river and bay'],
        ['08-trips','/trips','My trips'], ['09-create','/create-trip','Create a trip'],
        ['10-planner','/trip/trip-1','Day 1 · Itinerary'],
        ['11-add','/trip/trip-1?add=stb-1027','Close activity panel'],
        ['12-edit','/trip/trip-1?edit=activity-2','Apply to draft'],
        ['13-trip-settings','/trip/trip-1/settings','Trip notes'], ['14-saved','/saved','Saved'],
        ['15-journal','/profile','Travel journal'], ['16-compose','/post/new','New journal entry'],
        ['17-entry','/post/post-3','The quiet side of the city'],
        ['18-edit-profile','/profile/edit','Edit profile'],
        ['19-preferences','/preferences','Account & preferences'], ['20-copies','/downloads','Trip copies'],
      ];
      for (const [width,height] of [[1440,900],[390,844]]) {
        await mkdir(join(evidence,'layout',String(width)), {recursive: true});
        for (const [name,path,title] of surfaces) sheets.push(await layoutRecord(name,path,title,width,height));
      }
      await writeFile(join(evidence,'layout','geometry.json'), JSON.stringify(sheets,null,2)+'\n');
    });
  }
  await run('Only licensed cloud photos are requested and decoded as images', async () => {
    assert.ok(cloud.size >= 5, 'Expected several live Wikimedia image requests');
    assert.equal(external.size, 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    for (const {status,type} of cloud.values()) {
      assert.ok(status === 200 || status === 304);
      assert.ok(type?.startsWith('image/'));
    }
  });
} catch (error) {
  console.error(error);
  process.exitCode = 1;
  await snap('failure').catch(() => {});
  await writeFile(join(evidence, 'failure-aria.yml'),
    await page.locator('body').ariaSnapshot({timeout:2500}).catch(()=>''));
} finally {
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({
    browser: browser.version(), compiledBytes, checks, errors, failures, external: [...external],
    cloud: Object.fromEntries(cloud),
  }, null, 2) + '\n');
  await browser.close();
}
