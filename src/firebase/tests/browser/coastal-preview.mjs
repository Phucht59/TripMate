import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright-core';

const origin = process.env.TRIPMATE_COASTAL_URL ?? 'http://127.0.0.1:7361';
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const evidence = resolve(process.argv[2] ?? '../../../../report/docs/evidence/coastal-v3');
const mode = process.argv[3] ?? 'all';
const runVisual = mode === 'all' || mode === 'functional';
const runFunctional = runVisual || mode === 'regression';
const engineName = process.env.TRIPMATE_BROWSER ?? 'chromium';
const engines = new Map([['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]);
assert(engines.has(engineName), `Unsupported browser engine: ${engineName}`);
const isChromium = engineName === 'chromium';
await mkdir(evidence, { recursive: true });
const browser = await engines.get(engineName).launch({
  ...(isChromium && {
    executablePath: process.env.CHROME_EXECUTABLE,
    args: ['--disable-background-networking', '--proxy-server=http://127.0.0.1:1'],
  }),
  slowMo: mode === 'journeys' ? 75 : 0,
});
const errors = [];
const failures = [];
const checks = [];
const resources = new Map();
const statistics = {};
const defaultViewport = { width: 1440, height: 900 };

async function testContext(options = {}) {
  const context = await browser.newContext({viewport: defaultViewport, serviceWorkers: 'block',
    ...(isChromium && {permissions: ['clipboard-read', 'clipboard-write']}), ...options});
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin || !['http:', 'https:'].includes(url.protocol)) return route.continue();
    failures.push(`External request: ${url.origin}${url.pathname}`);
    return route.abort();
  });
  return context;
}
async function newPage(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response', response => {
    const path = new URL(response.url()).pathname;
    if (!response.ok() && response.status() !== 304) failures.push(`${response.status()} ${path}`);
    if (response.ok()) resources.set(path, Number(response.headers()['content-length'] ?? 0));
  });
  return page;
}
async function sem(page) {
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const enabled = page.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(enabled).first().waitFor({state: 'attached', timeout: 30000});
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await enabled.waitFor({state: 'attached', timeout: 15000});
}
const match = text => text instanceof RegExp ? text : new RegExp(
  '^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
function byLabel(page, label) {
  const name = label instanceof RegExp ? label : new RegExp(match(label).source.slice(0, -1) + '(?:$|\\s)', 'i');
  return page.getByRole('button', {name})
    .or(page.getByRole('tab', {name}))
    .or(page.getByRole('checkbox', {name}))
    .or(page.getByRole('switch', {name}))
    .or(page.getByRole('menuitem', {name}))
    .or(page.getByRole('menuitemcheckbox', {name}))
    .or(page.getByRole('option', {name}))
    .or(page.getByText(match(label)));
}
async function see(page, label) {
  const name = label instanceof RegExp ? label : new RegExp(match(label).source.slice(1, -1), 'i');
  await byLabel(page, label)
    .or(page.getByRole('heading', {name}))
    .or(page.getByRole('banner', {name}))
    .or(page.getByRole('group', {name}))
    .or(page.getByLabel(name))
    .or(page.getByText(name)).first().waitFor({timeout: 9500});
}
async function act(page, label) {
  await byLabel(page, label).first().click();
}
async function byTooltip(page, value) {
  const name = new RegExp(match(value).source.slice(0, -1) + '(?:$|\\s)', 'i');
  const title = page.getByRole('button', {name}).or(page.getByLabel(name));
  await title.first().click();
}
async function input(page, label, value, submit = false) {
  const find = page.getByRole('textbox', {name: match(label)}).or(page.getByLabel(match(label)));
  await find.first().click();
  await page.keyboard.press('Control+A');
  if (value) await page.keyboard.insertText(value);
  else await page.keyboard.press('Backspace');
  if (submit) await page.keyboard.press('Enter');
  else await page.keyboard.press('Tab');
}
async function verifyField(page, field, value, readOnly = false) {
  await field.click();
  await page.waitForFunction(expected => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return ['INPUT', 'TEXTAREA'].includes(active?.tagName)
      && active.value === expected.value
      && active.readOnly === expected.readOnly;
  }, {value, readOnly});
}
async function jump(page, path, title) {
  await page.goto(origin + '/#' + path, {waitUntil: 'domcontentloaded'});
  await sem(page);
  if (title) await see(page, title);
}
async function update(page, id) {
  await page.screenshot({path: join(evidence, id + '.png')});
}
function frameCadence(page, durationMs) {
  return page.evaluate(durationMs => new Promise(resolve => {
    const intervals = [];
    let last;
    let start;
    function frame(stamp) {
      start ??= stamp;
      if (last !== undefined) intervals.push(stamp - last);
      last = stamp;
      if (stamp - start < durationMs) return requestAnimationFrame(frame);
      intervals.sort((a, b) => a - b);
      resolve({frames: intervals.length, sampledMs: stamp - start,
        p50Ms: intervals[Math.floor(intervals.length * .5)],
        p95Ms: intervals[Math.floor(intervals.length * .95)],
        longestMs: intervals.at(-1), over33Ms: intervals.filter(value => value > 33.4).length});
    }
    requestAnimationFrame(frame);
  }), durationMs);
}
async function measureClick(page, target, durationMs = 300) {
  const box = await target.boundingBox();
  assert(box, 'Measured control has no screen bounds');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.evaluate(duration => {
    window.tripMateMotionSample = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Measured click never reached the page')), 6000);
      window.addEventListener('pointerdown', () => {
        clearTimeout(timeout);
        const start = performance.now();
        let last;
        let firstCallbackMs;
        const intervals = [];
        function sample(stamp) {
          if (last === undefined) firstCallbackMs = performance.now() - start;
          else intervals.push(stamp - last);
          last = stamp;
          if (stamp - start < duration) requestAnimationFrame(sample);
          else resolve({intervals, firstCallbackMs});
        }
        requestAnimationFrame(sample);
      }, {capture: true, once: true});
    });
  }, durationMs);
  await page.mouse.click(x, y);
  return page.evaluate(() => window.tripMateMotionSample);
}

function summarizeCadence(samples) {
  const round = value => Number(value.toFixed(1));
  const intervals = samples.flatMap(sample => sample.intervals).sort((a, b) => a - b);
  assert(intervals.length > 0, 'No frame callbacks were recorded');
  return {
    frames: intervals.length,
    p95Ms: round(intervals[Math.floor(intervals.length * .95)]),
    longestMs: round(intervals.at(-1)),
    over33Ms: intervals.filter(interval => interval > 33.4).length,
    longestByRunMs: samples.map(sample => round(Math.max(...sample.intervals))),
    firstCallbackByRunMs: samples.map(sample => round(sample.firstCallbackMs)),
  };
}
async function signOut(page) {
  await act(page, 'Switch account');
  await see(page, 'Sign out of this demo account?');
  await page.getByRole('button', {name: match('Sign out')}).last().click();
  await see(page, 'Welcome back.');
}
async function login(page, user, expected) {
  const name = new RegExp(match(user).source.slice(1, -1), 'i');
  await page.getByRole('button', {name}).or(page.getByText(name)).first().click();
  await see(page, expected);
}
async function viaAccount(page, name) {
  await byTooltip(page, 'Account menu');
  await act(page, name);
}
async function run(name, action) {
  const start = performance.now();
  try {
    await action();
    checks.push({name, status: 'PASS', ms: Math.round(performance.now() - start)});
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    checks.push({name, status: 'FAIL', error: String(error)});
    process.stdout.write(`FAIL ${name}: ${error.stack ?? error}\n`);
    if (current && !current.isClosed()) {
      await update(current, `failure-${mode}`).catch(() => {});
      const snapshot = await current.locator('body').ariaSnapshot({timeout: 2500}).catch(() => '');
      await writeFile(join(evidence, `failure-${mode}-aria.yml`), snapshot);
    }
    throw error;
  }
}

const screens = [
  ['01-today-active', '/', 'Your day in Singapore.'],
  ['02-today-new', '/signin', 'Welcome to TripMate.', async page => login(page, 'Jun Lee', 'Welcome to TripMate.')],
  ['03-explore-discovery', '/explore', 'Explore'],
  ['04-explore-search', '/search?q=National%20Gallery', 'Results for “National Gallery”'],
  ['05-destination-detail', '/destination', 'Singapore'],
  ['06-place-detail', '/place/gallery', 'National Gallery Singapore'],
  ['07-guide-detail', '/guide/three-days', 'Three days in Singapore'],
  ['08-my-trips', '/trips', 'My trips'],
  ['09-create-trip', '/create-trip', 'Create a trip'],
  ['10-trip-planner', '/trip/city-break', 'Singapore City Break'],
  ['11-add-activity', '/trip/city-break?add=mosque', 'Add activity'],
  ['12-edit-activity', '/trip/city-break?edit=gallery-stop', 'Edit activity'],
  ['13-trip-notes-settings', '/trip/city-break/settings', 'Trip notes'],
  ['14-community-feed', '/community', 'New post'],
  ['15-post-detail', '/post/supertrees', 'A morning under the Supertrees'],
  ['16-create-post', '/post/new', 'Share a travel moment', async page => {
    await act(page, 'Select photos');
    await act(page, 'Chinatown');
    await act(page, 'Hawker lunch');
    await act(page, 'Use selected photos');
    await input(page, 'Title', 'An afternoon in Chinatown');
    await input(page, 'Caption', 'Shophouses, side streets and a long lunch.');
    await page.mouse.move(800, 280);
    await page.mouse.wheel(0, -700);
  }],
  ['17-find-this-place', '/post/supertrees/find', 'Possible match'],
  ['18-saved-library', '/saved', 'Saved'],
  ['19-user-profile', '/profile', 'Travel journal'],
  ['20-edit-profile', '/profile/edit', 'Edit profile'],
  ['21-account-preferences', '/preferences', 'Account & preferences'],
  ['22-offline-downloads', '/downloads', 'Offline & downloads'],
  ['23-trip-sharing-access', '/trip/city-break/sharing', 'Sharing & access'],
  ['24-sign-in-switch-account', '/signin', 'Welcome back.'],
];

let current;
try {
  const longScreens = { 'full-compose': [[15, 1450]], 'full-profile': [[18, 1350], [19, 1200]], 'full-offline': [[21, 1350]] }[mode];
  if (runVisual || mode === 'full' || longScreens) {
    const sizes = longScreens ?? [[0,1800],[1,1400],[2,2100],[4,1900],
      [5,1500],[6,1250],[7,1600],[9,1450],[13,4900],[14,1320],
      [17,1500],[18,1350],[19,1200],[20,1500],[21,1350]];
    await run('Full-height captures of long screens at desktop width', async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        const folder = join(evidence, 'full-page');
        await mkdir(folder, {recursive: true});
        for (const [index, height] of sizes) {
          const [name, path, title, setup] = screens[index];
          await current.setViewportSize({width: 1440, height});
          await current.goto('about:blank');
          await jump(current, path);
          if (setup) await setup(current);
          await see(current, title);
          await current.waitForTimeout(400);
          await current.screenshot({path: join(folder, name + '.png')});
        }
      } finally { await context.close(); }
    });
  }

  const responsiveScreens = {
    'responsive-feed': {screens: ['14-community-feed'], label: 'Community captures at all five viewports'},
    'responsive-compose': {screens: ['16-create-post'], label: 'Composer captures at all five viewports'},
    'responsive-profile': {screens: ['19-user-profile', '20-edit-profile'], label: 'Profile captures at all five viewports'},
    'responsive-offline': {screens: ['22-offline-downloads'], label: 'Offline downloads captures at all five viewports'},
    'responsive-social': {screens: ['04-explore-search', '14-community-feed', '15-post-detail', '16-create-post', '18-saved-library', '22-offline-downloads'], label: 'Updated social and library screens at all five viewports'},
  }[mode];
  if (runVisual || mode === 'visual' || mode === 'visual-mobile' || responsiveScreens) {
    const visualScreens = responsiveScreens ? screens.filter(([name]) => responsiveScreens.screens.includes(name)) : screens;
    const viewports = mode === 'visual-mobile' ? [[390,844]] : [[1440,900],[1280,800],[1536,864],[1920,1080],[390,844]];
    const label = mode === 'visual-mobile' ? '24 screen captures at 390px' : '24 screen captures and responsive browser matrix';
    await run(responsiveScreens?.label ?? label, async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        for (const [width, height] of viewports) {
          const folder = join(evidence, width === 1440 ? 'desktop-1440' : `responsive-${width}`);
          await mkdir(folder, {recursive: true});
          await current.setViewportSize({width, height});
          for (const [name, path, title, setup] of visualScreens) {
            process.stdout.write(`Capture ${width} ${name}\n`);
            await current.goto('about:blank');
            await jump(current, path);
            if (setup) await setup(current);
            await see(current, title);
            await current.waitForTimeout(name === '04-explore-search' ? 350 : 135);
            assert.equal(await current.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
            await current.screenshot({path: join(folder, name + '.png')});
          }
        }
      } finally { await context.close(); }
    });
  }

  if (mode === 'responsive-inbox') {
    await run('Inbox list and conversation at all five viewports', async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        for (const [width, height] of [[1440,900],[1280,800],[1536,864],[1920,1080],[390,844]]) {
          await current.setViewportSize({width, height});
          await jump(current, '/inbox', 'Inbox');
          const daniel = current.getByRole('button', {name: /Daniel Tan/});
          await daniel.click();
          const message = current.getByRole('textbox', {name: 'Message'});
          await message.waitFor();
          const fieldBounds = await message.boundingBox();
          assert(fieldBounds && fieldBounds.x >= 0 && fieldBounds.x + fieldBounds.width <= width);
          await update(current, `inbox-${width}`);
          await byTooltip(current, 'Back to inbox');
          await daniel.waitFor();
        }
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'journeys') {
    const context = await testContext({recordVideo: {dir: evidence, size: {width: 1280, height: 800}},
      viewport: {width: 1280, height: 800}});
    current = await newPage(context);
    const video = current.video();
    const measured = performance.now();
    try {
      await jump(current, '/', 'Your day in Singapore.');
      statistics.firstSemanticsMs = Math.round(performance.now() - measured);
      await run('01 Discover, save, add to itinerary, and return to Today', async () => {
        await act(current, 'Explore');
        await act(current, 'Explore Singapore');
        await act(current, 'Gardens by the Bay');
        await act(current, 'Save place');
        await act(current, 'Saved');
        await act(current, 'Gardens by the Bay');
        await act(current, 'Add to trip');
        await act(current, 'Singapore City Break');
        await see(current, 'Add activity');
        await act(current, 'Add to itinerary');
        await see(current, 'This activity is already on this day');
        await act(current, 'Add anyway');
        await act(current, 'Save changes');
        await act(current, 'Today');
        await see(current, 'Your day in Singapore.');
      });
      await run('02 Create, add, edit and save a new itinerary', async () => {
        await act(current, 'Trips');
        await act(current, 'New trip');
        await act(current, 'Review trip');
        await see(current, 'Enter a value to continue.');
        await input(current, 'Trip name', 'Coastal QA trip');
        await act(current, 'Review trip');
        await act(current, 'Create demo trip');
        await act(current, 'Add activity');
        await act(current, 'Custom');
        await input(current, 'Activity title', 'Harbor breakfast');
        await act(current, 'Add to itinerary');
        await see(current, 'Unsaved itinerary changes');
        await byTooltip(current, 'Actions for Harbor breakfast');
        await act(current, 'Edit or move to another day');
        await input(current, 'Activity title', 'Breakfast by the harbor');
        await act(current, 'Apply to draft');
        await act(current, 'Save changes');
        await act(current, 'Today');
        await see(current, /Day 1 of Coastal QA trip/i);
      });
      await run('03 Copy a guide to a separate trip and change its draft', async () => {
        await act(current, 'Explore');
        await act(current, 'Start with a three-day guide');
        await act(current, 'Use this itinerary');
        await act(current, 'Review trip');
        await see(current, 'From Three days in Singapore');
        await act(current, 'Create demo trip');
        await byTooltip(current, 'Actions for National Gallery Singapore');
        await act(current, 'Move down');
        await see(current, 'Unsaved itinerary changes');
        await act(current, 'Save changes');
        await act(current, 'Day 2');
        await see(current, 'Sultan Mosque');
      });
      await run('04 Community story, recognition, confirm, and plan', async () => {
        await act(current, 'Community');
        await act(current, 'A morning under the Supertrees');
        await act(current, 'Find this place');
        await see(current, 'Possible match');
        await act(current, 'Confirm location');
        await act(current, 'Explore place');
        await act(current, 'Add to trip');
        await act(current, 'Coastal QA trip');
        await act(current, 'Add to itinerary');
        await act(current, 'Save changes');
        await see(current, 'Gardens by the Bay');
      });
      await run('05 Compose, tag, preview and publish to profile', async () => {
        await act(current, 'Community');
        await current.mouse.move(700, 483);
        await current.mouse.wheel(0, -5500);
        await act(current, 'New post');
        await act(current, 'Select photos');
        await act(current, 'Chinatown');
        await act(current, 'Hawker lunch');
        await act(current, 'Use selected photos');
        await input(current, 'Title', 'A coastal afternoon');
        await input(current, 'Caption', 'Taking the long route back through Chinatown.');
        await act(current, 'Tag a place');
        await act(current, 'Chinatown');
        await current.mouse.move(640, 620);
        await current.mouse.wheel(0, 900);
        await act(current, 'Preview post');
        await act(current, 'Publish demo');
        await see(current, 'Travel journal');
        await see(current, 'A coastal afternoon');
      });
      await run('06 Profile edit, preferences, offline retry, sharing and switch', async () => {
        await act(current, 'Edit profile');
        await input(current, 'Display name', 'Theo Coastal');
        await act(current, 'Save profile');
        await see(current, 'Theo Coastal');
        await act(current, 'Preferences');
        await act(current, 'Reduce motion');
        await act(current, 'Offline & downloads');
        await act(current, 'Prepare offline');
        await see(current, 'Demo download interrupted');
        await act(current, 'Retry');
        await current.getByRole('button', {name: /A culture weekend.*Available offline in the demo/i}).waitFor();
        await act(current, 'My trips');
        await act(current, 'Open itinerary');
        await act(current, 'Share trip');
        await input(current, 'Demo username or email', 'daniel');
        await act(current, 'Invite viewer');
        await act(current, 'Confirm view access');
        await see(current, 'Daniel Tan');
        await viaAccount(current, 'Account & preferences');
        await signOut(current);
        await login(current, 'Jun Lee', 'Welcome to TripMate.');
        await jump(current, '/trip/city-break/sharing', 'Only the trip owner can manage access');
      });
      await update(current, 'access-denied');
    } finally {
      await context.close();
      await video?.saveAs(join(evidence, 'journeys.webm')).catch(error => failures.push(String(error)));
      await video?.delete().catch(() => {});
    }
  }

  if (runFunctional || mode === 'edges') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Empty search, retry offline and retain filters after detail', async () => {
        await jump(current, '/search?q=unobtainium', 'No results found');
        await byTooltip(current, 'Clear search');
        await act(current, 'Places');
        await act(current, 'View National Gallery Singapore');
        await act(current, 'Explore');
        await see(current, 'Places in Singapore');
        await jump(current, '/downloads', 'Offline & downloads');
        await act(current, 'Simulate offline');
        await see(current, 'New downloads are unavailable offline');
        await jump(current, '/search?q=Gallery', 'Search is unavailable offline');
        await act(current, 'Reconnect and retry');
        await see(current, 'National Gallery Singapore');
      });
      await run('Discard guards and edit panel cancel', async () => {
        await jump(current, '/trip/city-break', 'Singapore City Break');
        await act(current, 'Add activity');
        await act(current, 'Custom');
        await input(current, 'Activity title', 'Unapplied changes sample');
        await act(current, 'Add to itinerary');
        await act(current, 'Today');
        await see(current, 'Discard itinerary edits?');
        await act(current, 'Cancel');
        await see(current, 'Unsaved itinerary changes');
        await act(current, 'Discard');
        await act(current, 'Discard changes');
        await current.getByText(/Unapplied changes sample/).waitFor({state: 'hidden'});
        await byTooltip(current, 'Actions for National Gallery Singapore');
        await act(current, 'Edit or move to another day');
        await act(current, 'Remove');
        await see(current, 'Remove this activity?');
        await act(current, 'Cancel');
        await current.getByText('Remove this activity?', {exact: true}).waitFor({state: 'hidden'});
        await input(current, 'Activity title', 'Uncommitted gallery title');
        await current.getByRole('button', {name: 'Apply to draft', disabled: false}).waitFor();
        await current.keyboard.press('Escape');
        await see(current, 'Discard activity edits?');
        await act(current, 'Discard changes');
        await see(current, 'National Gallery Singapore');
        await byTooltip(current, 'Actions for National Gallery Singapore');
        await act(current, 'Edit or move to another day');
        await byTooltip(current, 'Close activity panel');
        await see(current, 'National Gallery Singapore');
      });
      await run('Create from saved places and open the unscheduled plan', async () => {
        await jump(current, '/create-trip?saved=1', 'Create a trip');
        await input(current, 'Trip name', 'Saved stops in Singapore');
        await act(current, 'Review trip');
        await see(current, 'Saved places');
        await act(current, 'Create demo trip');
        await see(current, 'Unscheduled activities');
        assert.equal(await current.evaluate(() => location.hash.split('?')[1]), 'day=unscheduled');
      });
      await run('Unknown recognition and sign-in errors', async () => {
        await jump(current, '/post/supertrees/find', 'Possible match');
        await act(current, 'Not this place');
        await see(current, 'No confident match');
        await act(current, 'Search manually');
        await see(current, 'Find a place');
        await current.keyboard.press('Escape');
        await see(current, 'No confident match');
        await jump(current, '/signin', 'Welcome back.');
        await act(current, 'Use demo sign-in form');
        await input(current, 'Email', 'owner@tripmate.test');
        await input(current, 'Password', 'incorrect');
        await act(current, 'Sign in to demo');
        await see(current, 'Those details don’t match a demo account.');
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'search-navigation') {
    const context = await testContext({viewport: {width: 390, height: 640}, reducedMotion: 'reduce'});
    const query = () => new URL(current.url().split('#')[1], origin).searchParams;
    try {
      current = await newPage(context);
      await run('Browser Back restores the committed search, filter and scroll', async () => {
        await jump(current, '/search?q=unobtainium', 'No results found');
        const entries = await current.evaluate(() => history.length);
        await input(current, 'Search Singapore', 'Singapore', true);
        await see(current, 'Results for “Singapore”');
        await current.getByRole('tab', {name: 'Places'}).click();
        await current.waitForURL('**/search?q=Singapore&category=Places');
        assert.equal(await current.evaluate(() => history.length), entries);
        const result = current.getByRole('button', {name: 'View Sultan Mosque'});
        await result.waitFor({state: 'attached'});
        const original = await result.boundingBox();
        assert(original);
        await current.mouse.move(195, 465);
        await current.mouse.wheel(0, 245);
        await current.waitForTimeout(220);
        const scrolled = await result.boundingBox();
        assert(scrolled && scrolled.y < original.y - 65, 'The results actually scrolled');
        await result.click();
        await current.waitForURL('**/place/mosque');
        await see(current, 'Sultan Mosque');
        await current.goBack();
        await current.waitForURL('**/search?q=Singapore&category=Places');
        await result.waitFor({state: 'attached'});
        await current.getByRole('tab', {name: 'Places', selected: true}).waitFor({state: 'attached'});
        const returned = await result.boundingBox();
        assert(returned && Math.abs(returned.y - scrolled.y) < 3,
          `Returned search row should keep its Y position (${scrolled.y} to ${returned?.y})`);
        statistics.searchScroll = {scrolledPx: original.y - scrolled.y,
          backDifferencePx: Math.abs(returned.y - scrolled.y)};
        await update(current, 'search-back-390');

        await current.reload({waitUntil: 'domcontentloaded'});
        await sem(current);
        await see(current, 'Results for “Singapore”');
        await current.getByRole('tab', {name: 'Places', selected: true}).waitFor();
        assert.equal(query().get('q'), 'Singapore');
      });

      await run('Keyboard suggestions and retry recover the same demo search', async () => {
        await jump(current, '/search?q=unobtainium', 'No results found');
        const field = current.getByRole('textbox', {name: 'Search Singapore', exact: true});
        await field.click();
        await current.keyboard.press('Control+A');
        await current.keyboard.insertText('Kámp');
        await see(current, 'Search for “Kámp”');
        await current.keyboard.press('ArrowDown');
        await current.keyboard.press('Enter');
        await see(current, 'Results for “Sultan Mosque”');

        await jump(current, '/search?q=Gallery&category=Places&demo=unavailable', 'Search couldn’t load');
        await update(current, 'search-demo-error-390');
        await act(current, 'Retry search');
        await see(current, 'National Gallery Singapore');
        await current.getByRole('tab', {name: 'Places', selected: true}).waitFor();
        assert.equal(query().get('q'), 'Gallery');
        assert.equal(query().get('category'), 'Places');
        assert.equal(query().get('demo'), null);
      });
    } finally {
      await context.close();
    }
  }

  if (runFunctional || mode === 'recognition') {
    await run('Desktop compares different demo landmarks before confirming', async () => {
      const context = await testContext();
      try {
        current = await newPage(context);
        await jump(current, '/post/supertrees/find?photo=1', 'Possible match');
        await see(current, 'Comparison photo for Gardens by the Bay');
        await act(current, 'Marina Bay');
        await see(current, 'Comparison photo for Marina Bay');
        await current.waitForTimeout(250);
        await update(current, 'recognition-alternative-1440');
        await act(current, 'Gardens by the Bay');
        await see(current, 'Comparison photo for Gardens by the Bay');
        await act(current, 'Confirm location');
        await see(current, 'Location confirmed in this demo');
        await act(current, 'Explore place');
        await current.waitForURL('**/place/gardens');
      } finally {
        await context.close();
      }
    });
    await run('Unmatched photo can be resolved manually, saved and added to a trip', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}});
      try {
        current = await newPage(context);
        await jump(current, '/downloads', 'Offline & downloads');
        await act(current, 'Simulate offline');
        await see(current, 'New downloads are unavailable offline');
        await jump(current, '/post/pagoda', 'Find this place');
        await byTooltip(current, 'Next photo');
        await see(current, 'Photo 2 of 2');
        await act(current, 'Find this place');
        await current.waitForURL('**/post/pagoda/find?photo=1');
        await see(current, 'No confident match');
        await update(current, 'recognition-unmatched-390');
        await act(current, 'Search manually');
        await see(current, 'Search is unavailable offline');
        await act(current, 'Reconnect and retry');
        await current.getByRole('textbox', {name: 'Find a place', exact: true}).waitFor();
        await current.mouse.move(18, 140);
        await current.waitForTimeout(250);
        await update(current, 'recognition-manual-picker-390');
        await input(current, 'Find a place', 'oblivion');
        await see(current, 'No matching places');
        await input(current, 'Find a place', 'Maxwell');
        await act(current, 'Maxwell Food Centre');
        await see(current, 'Selected from the catalog');
        await see(current, 'Photo from An afternoon in Chinatown');
        await see(current, 'This preview has one photo of this place.');
        await act(current, 'Confirm location');
        await see(current, 'Location confirmed in this demo');
        await current.getByRole('button', {name: 'Add to trip', exact: true}).scrollIntoViewIfNeeded();
        await current.waitForTimeout(250);
        await update(current, 'recognition-confirmed-390');
        await act(current, 'Save place');
        await see(current, 'Saved to your library');
        await current.getByRole('button', {name: 'Saved', exact: true}).waitFor();
        await act(current, 'Add to trip');
        await act(current, 'A culture weekend');
        await current.waitForURL('**/trip/culture-weekend?add=food');
        await act(current, 'Add to itinerary');
        await see(current, 'Unsaved itinerary changes');
        await act(current, 'Save changes');
        await see(current, 'Maxwell Food Centre');
        await see(current, 'Itinerary saved');
      } finally {
        await context.close();
      }
    });
  }

  if (runFunctional || mode === 'planner-drag') {
    await run('Drag planner stops and save the new order', async () => {
      const context = await testContext();
      try {
        current = await newPage(context);
        await jump(current, '/trip/city-break', 'Day 1 · Itinerary');
        const row = (label) => current.getByRole('button', {name: new RegExp('^Actions for '+label+'$','i')});
        const first = await row('National Gallery Singapore').boundingBox();
        const second = await row('Lunch in Chinatown').boundingBox();
        assert(first && second && first.y < second.y);
        const handleX = first.x + first.width + 18;
        await current.mouse.move(handleX, first.y + first.height / 2);
        await current.mouse.down();
        await current.mouse.move(handleX, second.y + second.height / 2 + 14, {steps:15});
        await update(current, 'planner-drag-active');
        await current.mouse.up();
        await see(current, 'Unsaved itinerary changes');
        const beforeSave = await row('National Gallery Singapore').boundingBox();
        const beforeSaveSecond = await row('Lunch in Chinatown').boundingBox();
        assert(beforeSave && beforeSaveSecond && beforeSave.y > beforeSaveSecond.y);
        await act(current, 'Save changes');
        await see(current, 'Itinerary saved');
        await update(current, 'planner-drag-saved');
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'planner-vietnamese') {
    for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
      await run(`Vietnamese trip creation and activity draft at ${viewport.width}px`, async () => {
        const context = await testContext({viewport, reducedMotion: 'reduce'});
        try {
          current = await newPage(context);
          await jump(current, '/preferences', 'Account & preferences');
          await act(current, 'Preferred language');
          await act(current, 'Tiếng Việt');
          await act(current, 'Chuyến đi');
          await act(current, 'Tạo chuyến mới');
          await see(current, 'Tạo chuyến đi');
          await act(current, 'Kiểm tra chuyến đi');
          await see(current, 'Nhập thông tin để tiếp tục.');
          await input(current, 'Tên chuyến đi', 'Một ngày ở Singapore');
          await act(current, 'Ngày đi');
          await see(current, 'Chọn ngày');
          await act(current, 'Huỷ');
          await act(current, 'Kiểm tra chuyến đi');
          await act(current, 'Tạo chuyến mẫu');
          await see(current, 'Ngày 1 · Lịch trình');

          await act(current, 'Thêm hoạt động');
          await input(current, 'Tìm địa điểm', 'Kámpong');
          await act(current, 'Sultan Mosque');
          await act(current, 'Giờ bắt đầu');
          await byTooltip(current, 'Chuyển sang chế độ nhập văn bản');
          await input(current, 'Giờ', '14');
          await input(current, 'Phút', '30');
          await act(current, 'OK');
          await act(current, 'Thêm vào lịch trình');
          await see(current, '14:30');
          await see(current, 'Lịch trình có thay đổi chưa lưu');
          await act(current, 'Lưu thay đổi');
          await byTooltip(current, 'Thao tác với Sultan Mosque');
          await act(current, 'Sửa hoặc chuyển sang ngày khác');
          await input(current, 'Tên hoạt động', 'Ghé nhà thờ Sultan lúc sáng');
          await byTooltip(current, 'Đóng bảng hoạt động');
          await see(current, 'Bỏ chỉnh sửa hoạt động?');
          await current.getByRole('button', {name: /^Hủy$/i}).last().click();
          await update(current, `vietnamese-activity-${viewport.width}`);
          await act(current, 'Áp dụng vào bản nháp');
          await see(current, 'Ghé nhà thờ Sultan lúc sáng');

          await byTooltip(current, 'Thao tác với chuyến đi');
          await act(current, 'Ghi chú và cài đặt');
          await see(current, 'Bỏ các thay đổi trong lịch trình?');
          await act(current, 'Hủy');
          await see(current, 'Ghé nhà thờ Sultan lúc sáng');
          await act(current, 'Lưu thay đổi');
          await see(current, 'Đã lưu lịch trình');
          await update(current, `vietnamese-planner-${viewport.width}`);
          await byTooltip(current, 'Thao tác với chuyến đi');
          await act(current, 'Ghi chú và cài đặt');
          await see(current, 'Ghi chú chuyến đi');
        } finally { await context.close(); }
      });
    }
  }

  if (runFunctional || mode === 'locale-preferences') {
    const context = await testContext({reducedMotion: 'reduce'});
    try {
      current = await newPage(context);
      await run('Vietnamese trip discovery and explicit date and clock preferences', async () => {
        await jump(current, '/preferences', 'Account & preferences');
        await act(current, 'Preferred language');
        await act(current, 'Tiếng Việt');
        await act(current, 'Định dạng giờ');
        await act(current, '12 giờ');
        await act(current, 'Định dạng ngày');
        await act(current, 'Năm-tháng-ngày');

        await act(current, 'Hôm nay');
        await see(current, 'Một ngày của bạn tại Singapore.');
        await see(current, '2026-12-03');
        await see(current, '10:00 SA');
        await see(current, 'Lịch trình hôm nay');
        await update(current, 'vietnamese-today-12-hour');
        await act(current, 'Khám phá Singapore');
        await see(current, 'Lên lịch đi Singapore');
        await see(current, 'Lịch trình gợi ý');
        await jump(current, '/place/gallery', 'Thời gian nên dành');
        await see(current, '120 phút · gợi ý tham quan');
        await see(current, 'Civic District · Văn hóa');
        await jump(current, '/guide/three-days', 'Dùng lịch trình này');
        await see(current, 'Lịch trình Singapore 3 ngày');
        await act(current, 'Dùng lịch trình này');
        await see(current, 'Tạo chuyến đi');

        await current.setViewportSize({width: 390, height: 844});
        await jump(current, '/trip/city-break?edit=lunch-stop', 'Sửa hoạt động');
        await see(current, '12:30 CH');
        await act(current, 'Giờ bắt đầu');
        await see(current, 'SA');
        await see(current, 'CH');
        await update(current, 'vietnamese-time-picker-12-hour');
        await byTooltip(current, 'Chuyển sang chế độ nhập văn bản');
        await input(current, 'Giờ', '1');
        await input(current, 'Phút', '45');
        await act(current, 'OK');
        await see(current, '1:45 CH');
        await byTooltip(current, 'Xóa giờ bắt đầu');
        await see(current, 'Chưa đặt giờ');
        await byTooltip(current, 'Đóng bảng hoạt động');
        await see(current, 'Bỏ chỉnh sửa hoạt động?');
        await act(current, 'Bỏ thay đổi');
        await jump(current, '/preferences', 'Tài khoản và tùy chọn');
        await act(current, 'Định dạng giờ');
        await act(current, '24 giờ');
        await act(current, 'Định dạng ngày');
        await act(current, 'Theo ngôn ngữ');
        await jump(current, '/trip/city-break', '15:00');
        await see(current, '3 thg 12');

        await jump(current, '/preferences', 'Tài khoản và tùy chọn');
        await act(current, 'Giao diện');
        await act(current, 'Tối');
        await jump(current, '/trip/city-break?edit=lunch-stop', 'Sửa hoạt động');
        await act(current, 'Giờ bắt đầu');
        await see(current, 'Chọn thời gian');
        assert.equal(await byLabel(current, 'SA').count(), 0);
        assert.equal(await byLabel(current, 'CH').count(), 0);
        await update(current, 'vietnamese-time-picker-dark');
      });
    } finally {
      await context.close();
    }
  }

  if (runFunctional || mode === 'reviewed-access') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Review, grant and revoke the recipient’s sanitized itinerary', async () => {
        await jump(current, '/trip/city-break/sharing', 'Sharing & access');
        await act(current, 'Copy demo link');
        await see(current, 'Demo link copied. Existing access still applies.');
        assert.equal(await current.evaluate(() => navigator.clipboard.readText()), origin + '/#/trip/city-break');
        await input(current, 'Demo username or email', 'daniel');
        await act(current, 'Invite viewer');
        await see(current, 'Review view access');
        await see(current, 'National Gallery Singapore');
        await update(current, 'share-recipient-preview');
        await current.setViewportSize({width:390,height:844});
        await see(current, 'Review view access');
        await update(current, 'share-recipient-preview-mobile');
        await act(current, 'Cancel access review');
        await current.setViewportSize(defaultViewport);
        assert.equal(await current.getByText('Daniel Tan', {exact: true}).count(), 0);
        await act(current, 'Invite viewer');
        await act(current, 'Confirm view access');
        await see(current, 'Daniel Tan');

        await viaAccount(current, 'Account & preferences');
        await signOut(current);
        await login(current, 'Daniel Tan', 'Welcome to TripMate.');
        await jump(current, '/trip/city-break?day=unscheduled', 'Singapore itinerary');
        await see(current, 'National Gallery Singapore');
        await see(current, '1 St Andrew’s Road, Singapore');
        assert.equal(await current.getByText('Singapore City Break', {exact:true}).count(), 0);
        assert.equal(await byLabel(current, 'Add activity').count(), 0);
        assert.equal(await byLabel(current, 'Unscheduled').count(), 0);
        assert.equal(await current.getByText('View access added in this demo session', {exact:true}).count(), 0);
        await update(current, 'shared-itinerary-viewer');

        await viaAccount(current, 'Account & preferences');
        await signOut(current);
        await login(current, 'Theo Nguyen', 'Your day in Singapore.');
        await jump(current, '/trip/city-break/sharing', 'Daniel Tan');
        await current.getByRole('button', {name: /^Remove access$/i}).last().click();
        await see(current, 'Remove access for Daniel Tan?');
        await act(current, 'Revoke access');
        await viaAccount(current, 'Account & preferences');
        await signOut(current);
        await login(current, 'Daniel Tan', 'Welcome to TripMate.');
        await jump(current, '/trip/city-break', 'You don’t have access to this trip');
        await update(current, 'shared-itinerary-revoked');
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'offline-controls') {
    await run('Removing completed offline copies preserves an active preparation and the original trip', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/downloads', 'Offline & downloads');
        const prepare = current.getByRole('button', {name: 'Prepare offline', exact: true}).nth(1);
        const progress = current.getByRole('progressbar', {name: /^Demo download progress/});
        await current.mouse.move(235, 650);
        await current.mouse.wheel(0, 170);
        await prepare.click();
        await progress.waitFor();
        await current.getByRole('progressbar', {name: /Demo download progress [1-9][0-9]?%/}).waitFor();
        await update(current, 'offline-preparing-progress-mobile');
        await act(current, 'Remove all downloads');
        await see(current, 'Remove all prepared copies?');
        await current.getByRole('button', {name: 'Remove all', exact: true}).press('Enter');
        const preparedTrip = name => current.getByRole('button', {name: new RegExp(`${name}.*Available offline in the demo`, 'i')});
        await preparedTrip('Singapore City Break').waitFor({state: 'hidden'});
        await preparedTrip('A green city escape').waitFor();
        await current.getByRole('tab', {name: 'Trips', selected: true}).waitFor();
        await preparedTrip('A green city escape').press('Enter');
        await see(current, 'Prepared copy · view only');
        await jump(current, '/trip/city-break', 'Singapore City Break');
        await see(current, 'Add activity');
      } finally { await context.close(); }
    });

    await run('Bulk removal stays disabled when only unfinished preparations exist', async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/downloads', 'Offline & downloads');
        await byTooltip(current, 'Remove download');
        await current.getByRole('button', {name: 'Remove download', exact: true}).last().press('Enter');
        await see(current, 'No prepared trips yet');
        const bulk = current.getByRole('button', {name: 'Remove all downloads', exact: true});
        await bulk.waitFor();
        assert.equal(await bulk.isDisabled(), true);
        await current.getByRole('button', {name: 'Prepare offline', exact: true}).nth(1).click();
        await see(current, 'Demo download interrupted');
        assert.equal(await bulk.isDisabled(), true);
        await act(current, 'Retry');
        await current.getByRole('button', {name: /A culture weekend.*Available offline in the demo/i}).waitFor();
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'offline-sharing') {
    const context = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Vietnamese private trip selection and cancelled access review', async () => {
        await jump(current, '/preferences', 'Account & preferences');
        await act(current, 'Preferred language');
        await act(current, 'Tiếng Việt');
        await act(current, 'Kiểm tra quyền chia sẻ');
        await see(current, 'Chọn chuyến để quản lý quyền xem');
        await act(current, 'A culture weekend');
        await see(current, 'Riêng tư · chỉ bạn có quyền xem');
        await act(current, 'Sao chép liên kết mẫu');
        assert.equal(await current.evaluate(() => navigator.clipboard.readText()), origin + '/#/trip/culture-weekend');
        await input(current, 'Tên người dùng hoặc email mẫu', 'daniel');
        await act(current, 'Mời người xem');
        await see(current, 'Thêm một địa điểm trong danh mục trước khi chia sẻ.');
        await jump(current, '/trip/culture-weekend?add=mosque', 'Thêm hoạt động');
        await act(current, 'Thêm vào lịch trình');
        await act(current, 'Lưu thay đổi');
        await jump(current, '/trip/culture-weekend/sharing', 'Chia sẻ và quyền truy cập');
        await input(current, 'Tên người dùng hoặc email mẫu', 'daniel');
        await act(current, 'Mời người xem');
        await see(current, 'Kiểm tra quyền xem');
        await see(current, 'Nội dung người này có thể xem');
        await update(current, 'vietnamese-access-review-390');
        await byTooltip(current, 'Đóng bảng xem trước quyền');
        await see(current, 'Riêng tư · chỉ bạn có quyền xem');
      });

      await run('Prepared copies stay read-only and keep their saved itinerary offline', async () => {
        await jump(current, '/trip/city-break?edit=gallery-stop', 'Sửa hoạt động');
        await input(current, 'Tên hoạt động', 'Điểm dừng chỉ có ở bản trực tuyến');
        await act(current, 'Áp dụng vào bản nháp');
        await act(current, 'Lưu thay đổi');
        await see(current, 'Điểm dừng chỉ có ở bản trực tuyến');

        await jump(current, '/downloads', 'Ngoại tuyến và tải xuống');
        await current.getByRole('button', {name: /Singapore City Break.*Xem ngoại tuyến trong bản mẫu/i}).click();
        await see(current, 'Bản sao đã chuẩn bị · chỉ xem');
        await see(current, 'National Gallery Singapore');
        assert.equal(await byLabel(current, 'Thêm hoạt động').count(), 0);
        assert.equal(await current.getByText('Điểm dừng chỉ có ở bản trực tuyến', {exact: true}).count(), 0);

        await jump(current, '/downloads', 'Ngoại tuyến và tải xuống');
        await act(current, 'Mô phỏng ngoại tuyến');
        await see(current, 'Chưa thể chuẩn bị thêm chuyến khi ngoại tuyến');
        await jump(current, '/trip/city-break?edit=gallery-stop', 'Bản sao đã chuẩn bị · chỉ xem');
        assert.equal(await byLabel(current, 'Đóng bảng hoạt động').count(), 0);
        await update(current, 'vietnamese-prepared-copy-390');
        await jump(current, '/trip/culture-weekend', 'Lịch trình này chưa có bản ngoại tuyến');
        await jump(current, '/trip/mira-weekend', 'Lịch trình này chưa có bản ngoại tuyến');

        await act(current, 'Xem chuyến đã chuẩn bị');
        await byTooltip(current, 'Xóa bản sao');
        await see(current, 'Xóa bản sao đã chuẩn bị?');
        await act(current, 'Xóa bản sao');
        await see(current, 'Chưa chuẩn bị chuyến nào');
        await jump(current, '/trip/city-break', 'Lịch trình này chưa có bản ngoại tuyến');
        await act(current, 'Xem chuyến đã chuẩn bị');
        await act(current, 'Kết nối lại trong bản mẫu');
        await jump(current, '/trip/city-break', 'Điểm dừng chỉ có ở bản trực tuyến');
        await act(current, 'Thêm hoạt động');
        await byTooltip(current, 'Đóng bảng hoạt động');
      });

      await run('Download cancellation, interruption, and retry at 390px', async () => {
        await jump(current, '/downloads', 'Ngoại tuyến và tải xuống');
        await act(current, 'Chuẩn bị ngoại tuyến');
        const progress = current.getByRole('progressbar', {name: 'Tiến độ chuẩn bị bản sao mẫu'});
        await progress.waitFor();
        await update(current, 'vietnamese-download-progress-390');
        await act(current, 'Hủy tải xuống');
        await progress.waitFor({state: 'hidden'});
        await act(current, 'Chuẩn bị ngoại tuyến');
        await act(current, 'Mô phỏng ngoại tuyến');
        await see(current, 'Quá trình chuẩn bị bản sao mẫu bị gián đoạn');
        const retry = current.getByRole('button', {name: /^Thử lại$/i}).first();
        assert.equal(await retry.isEnabled(), false);
        await act(current, 'Kết nối lại trong bản mẫu');
        await retry.click();
        await current.getByRole('button', {name: /Singapore City Break.*Xem ngoại tuyến trong bản mẫu/i}).waitFor();
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'trip-lifecycle') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Cancel archive, confirm read-only, restore, and delete a demo trip', async () => {
        await jump(current, '/trip/city-break/settings', 'Trip notes');
        await act(current, 'Archive trip');
        await see(current, 'Archive this trip?');
        await act(current, 'Cancel');
        await act(current, 'Back to itinerary');
        await see(current, 'Add activity');

        await jump(current, '/trip/city-break/settings', 'Trip notes');
        await act(current, 'Archive trip');
        await current.getByRole('alertdialog').getByRole('button', {name: /^Archive trip$/i}).click();
        await see(current, 'Demo trip archived');
        await act(current, 'Back to itinerary');
        await see(current, 'Archived');
        assert.equal(await byLabel(current, 'Add activity').count(), 0);
        await update(current, 'planner-archived-read-only');
        await jump(current, '/downloads', 'Offline & downloads');
        await see(current, 'No prepared trips yet');

        await jump(current, '/trip/city-break/settings', 'Trip notes');
        await act(current, 'Restore trip');
        await current.getByRole('alertdialog').getByRole('button', {name: /^Restore trip$/i}).click();
        await see(current, 'Demo trip restored');
        await jump(current, '/trip/city-break/sharing', 'Private · only you have access');
        await jump(current, '/trip/city-break/settings', 'Trip notes');
        await act(current, 'Delete trip');
        await see(current, 'Delete this demo trip?');
        await act(current, 'Cancel');
        await see(current, 'Trip notes');
        await act(current, 'Delete trip');
        await current.getByRole('alertdialog').getByRole('button', {name: /^Delete trip$/i}).click();
        await see(current, 'Demo trip deleted');
        await jump(current, '/trip/city-break', 'You don’t have access to this trip');
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'create-trip-draft') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Trip review preserves form data and leaving a changed draft asks for confirmation', async () => {
        await jump(current, '/trips', 'My trips');
        const name = current.getByRole('textbox', {name: 'Trip name', exact: true});
        const destination = current.getByRole('textbox', {name: 'Destination', exact: true});
        const discard = current.getByRole('alertdialog').filter({hasText: 'Discard this trip draft?'});
        await act(current, 'New trip');
        await see(current, 'Create a trip');
        await act(current, 'Cancel');
        await current.waitForURL('**/#/trips');
        await act(current, 'New trip');
        await input(current, 'Trip name', 'Penang Street Art Walk');
        await input(current, 'Destination', 'George Town');
        await act(current, 'Time zone');
        await act(current, 'Asia/Bangkok');
        await act(current, 'Review trip');
        await see(current, 'Review your trip');
        await act(current, 'Edit details');
        await verifyField(current, name, 'Penang Street Art Walk');
        await verifyField(current, destination, 'George Town');
        await current.getByRole('button', {name: /Time zone Asia\/Bangkok/}).waitFor();
        await act(current, 'Explore');
        await discard.waitFor();
        await update(current, 'create-trip-discard-confirmation');
        await discard.getByRole('button', {name: 'Cancel', exact: true}).click();
        await verifyField(current, name, 'Penang Street Art Walk');
        await act(current, 'Review trip');
        await see(current, 'Review your trip');
        await act(current, 'Cancel');
        await discard.getByRole('button', {name: 'Discard changes', exact: true}).click();
        await current.waitForURL('**/#/trips');
        assert.equal(await byLabel(current, 'Penang Street Art Walk').count(), 0);
        await act(current, 'New trip');
        await verifyField(current, name, '');
        await verifyField(current, destination, 'Singapore');
        await input(current, 'Trip name', 'Singapore Design Weekend');
        await act(current, 'Review trip');
        await act(current, 'Create demo trip');
        await current.waitForURL('**/#/trip/*');
        await see(current, 'Singapore Design Weekend');
        assert.equal(await discard.count(), 0);
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'archived-settings') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Archived settings are read-only and restore the last saved notes and details', async () => {
        await jump(current, '/trip/city-break/settings', 'Trip notes');
        const notes = current.getByRole('textbox', {name: 'Notes', exact: true});
        const tripName = current.getByRole('textbox', {name: 'Trip name', exact: true});
        const archiveDialog = current.getByRole('alertdialog').filter({hasText: 'Archive this trip?'});
        const archiveNotice = 'This trip is archived. Restore it to edit notes and details.';
        await input(current, 'Notes', 'Saved archive note');
        await act(current, 'Save notes');
        await see(current, 'Notes saved');
        await input(current, 'Notes', 'Temporary draft note');
        await input(current, 'Trip name', 'Temporary draft name');
        await act(current, 'Archive trip');
        await archiveDialog.getByText(/Unsaved edits will be discarded/).waitFor();
        await archiveDialog.getByRole('button', {name: 'Cancel', exact: true}).click();
        await verifyField(current, tripName, 'Temporary draft name');
        await verifyField(current, notes, 'Temporary draft note');
        await act(current, 'Archive trip');
        await archiveDialog.getByRole('button', {name: 'Archive trip', exact: true}).click();
        await see(current, archiveNotice);
        await verifyField(current, tripName, 'Singapore City Break', true);
        await verifyField(current, notes, 'Saved archive note', true);
        await current.keyboard.type(' must stay unchanged');
        await verifyField(current, notes, 'Saved archive note', true);
        if (isChromium) {
          await current.keyboard.press('Control+A');
          await current.keyboard.press('Control+C');
          await current.waitForFunction(async () => (await navigator.clipboard.readText()) === 'Saved archive note');
          await current.evaluate(() => navigator.clipboard.writeText(''));
        }
        for (const control of ['Start date', 'End date', 'Trip time zone', 'Travel pace']) {
          assert.equal(await current.getByRole('button', {name: new RegExp(`^${control}`), disabled: false}).count(), 0,
            `${control} remains enabled in an archived trip`);
        }
        await current.getByRole('button', {name: 'Save notes', exact: true, disabled: true}).waitFor();
        await current.getByRole('button', {name: 'Save details', exact: true, disabled: true}).waitFor();
        await update(current, 'archived-settings-read-only');
        await act(current, 'Restore trip');
        await current.getByRole('alertdialog').getByRole('button', {name: 'Restore trip', exact: true}).click();
        await see(current, 'Demo trip restored');
        await verifyField(current, tripName, 'Singapore City Break');
        await verifyField(current, notes, 'Saved archive note');
        await act(current, 'Back to itinerary');
        await see(current, 'Day 1 · Itinerary');
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'trip-settings-draft') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Saving trip details and notes separately protects each draft', async () => {
        await jump(current, '/trip/city-break/settings', 'Trip notes');
        const notes = current.getByRole('textbox', {name: 'Notes', exact: true});
        const name = current.getByRole('textbox', {name: 'Trip name', exact: true});
        const draftNotice = current.getByRole('alertdialog')
          .filter({hasText: 'Discard unsaved trip settings?'});
        await input(current, 'Notes', 'Book the museum after breakfast');
        await input(current, 'Trip name', 'Singapore Museum Weekend');
        await act(current, 'Save details');
        await see(current, 'Trip settings saved');
        await act(current, 'Back to itinerary');
        await draftNotice.waitFor();
        await update(current, 'settings-discard-unsaved');
        await draftNotice.getByRole('button', {name: 'Cancel', exact: true}).click();
        await verifyField(current, notes, 'Book the museum after breakfast');
        await act(current, 'Back to itinerary');
        await draftNotice.getByRole('button', {name: 'Discard changes', exact: true}).click();
        await see(current, 'Singapore Museum Weekend');
        await act(current, 'Trip actions');
        await act(current, 'Notes & settings');
        await see(current, 'Trip notes');
        await verifyField(current, notes, '');
        await input(current, 'Notes', 'Bring the museum passes');
        await input(current, 'Trip name', 'An unsaved name');
        await act(current, 'Save notes');
        await see(current, 'Notes saved');
        await act(current, 'Explore');
        await draftNotice.getByRole('button', {name: 'Discard changes', exact: true}).click();
        await see(current, 'A city to explore');
        await act(current, 'Trips');
        await see(current, 'Singapore Museum Weekend');
        await act(current, 'Open itinerary');
        await act(current, 'Trip actions');
        await act(current, 'Notes & settings');
        await see(current, 'Trip notes');
        await verifyField(current, name, 'Singapore Museum Weekend');
        await verifyField(current, notes, 'Bring the museum passes');
      });
      await run('Shortening a trip preserves removed activities after schedule confirmation', async () => {
        await jump(current, '/trip/city-break/settings', 'Trip notes');
        await act(current, 'End date');
        await current.getByRole('button', {name: /^3, Thursday, December 3, 2026\b/i}).click();
        await act(current, 'OK');
        await act(current, 'Save details');
        const confirmation = current.getByRole('alertdialog')
          .filter({hasText: 'Update the trip schedule?'});
        await confirmation.getByText('3 activities from removed days will move to Unscheduled.').waitFor();
        await confirmation.getByRole('button', {name: 'Cancel', exact: true}).click();
        await current.getByRole('banner', {name: /Sun, Dec 6/}).waitFor();
        await act(current, 'Save details');
        await confirmation.getByRole('button', {name: 'Update schedule', exact: true}).click();
        await see(current, 'Trip settings saved');
        await act(current, 'Back to itinerary');
        await see(current, 'Day 1 · Itinerary');
        await act(current, 'Unscheduled');
        for (const stop of ['Sultan Mosque', 'Pagoda Street walk', 'Marina Bay waterfront walk']) {
          await current.getByRole('button', {name: `Actions for ${stop}`, exact: true}).waitFor();
        }
        await update(current, 'settings-shortened-trip-unscheduled');
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'reviewed-publication') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Review selected catalog stops before publishing a community post', async () => {
        await jump(current, '/post/new', 'Share a travel moment');
        await input(current, 'Title', 'A gallery stop for the weekend');
        await input(current, 'Caption', 'One place to start a walk.');
        await act(current, 'Select photos');
        await act(current, 'National Gallery');
        await act(current, 'Use selected photos');
        await current.mouse.move(680, 620);
        await current.mouse.wheel(0, 675);
        await act(current, 'Attach itinerary');
        await act(current, 'Singapore City Break');
        await act(current, 'Choose shared stops');
        const checked = current.getByRole('checkbox', {checked:true});
        await checked.first().waitFor();
        for (let count = await checked.count(); count > 1; count--) {
          const last = checked.nth(count - 1);
          await last.click();
          await last.waitFor({state: 'hidden'});
        }
        await act(current, 'Use selected stops');
        await act(current, 'Preview post');
        await see(current, 'Attached itinerary');
        await see(current, 'National Gallery Singapore');
        assert.equal(await current.getByText('Maxwell Food Centre', {exact: true}).count(), 0);
        await update(current, 'publication-selected-stops');
        await act(current, 'Publish demo');
        await see(current, 'A gallery stop for the weekend');
        await act(current, 'A gallery stop for the weekend');
        await see(current, 'Travel itinerary');
        await see(current, 'National Gallery Singapore');
      });
      await run('Only the author can open a private demo post', async () => {
        await jump(current, '/post/new', 'Share a travel moment');
        await input(current, 'Title', 'My private travel note');
        await input(current, 'Caption', 'Remember this on the next visit.');
        await act(current, 'Select photos');
        await act(current, 'Marina Bay');
        await act(current, 'Use selected photos');
        await current.mouse.move(680, 620);
        await current.mouse.wheel(0, 650);
        await act(current, 'Audience');
        await act(current, 'Only me');
        await act(current, 'Preview post');
        await see(current, 'Only me');
        await act(current, 'Publish demo');
        await act(current, 'My private travel note');
        await see(current, 'Private journal entry');
        const path = await current.evaluate(() => location.hash.slice(1));
        await viaAccount(current, 'Account & preferences');
        await signOut(current);
        await login(current, 'Daniel Tan', 'Welcome to TripMate.');
        await jump(current, path, 'This item isn’t available');
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'community-layout') {
    await run('Keyboard moments, desktop photo discussion, mobile replies and searchable inbox', async () => {
      const context = await testContext();
      try {
        current = await newPage(context);
        await jump(current, '/community', 'New post');
        await current.getByRole('button', {name: 'View moments', exact: true}).press('Enter');
        await see(current, 'Close moments');
        await byTooltip(current, 'Next moment');
        await see(current, 'A lunch worth slowing down for');
        await byTooltip(current, 'Close moments');
        await byTooltip(current, 'Next photo');
        await see(current, 'Photo 2 of 2');
        await byTooltip(current, 'Comments');
        await see(current, 'Close comments');
        await current.getByRole('button', {name: /^Close comments$/i}).waitFor();
        await update(current, 'community-comment-idle-desktop');
        await current.getByRole('textbox', {name: 'Write a comment'}).click();
        await update(current, 'community-comment-focus-desktop');
        await input(current, 'Write a comment', 'I will start from Bayfront too.');
        await act(current, 'Post comment');
        await see(current, 'I will start from Bayfront too.');
        await update(current, 'community-desktop-discussion');
        await byTooltip(current, 'Close comments');
        await see(current, 'New post');
        await jump(current, '/inbox', 'Choose a conversation');
        await input(current, 'Find a traveler', 'unmatched');
        await see(current, 'No travelers match your search.');
        await input(current, 'Find a traveler', 'daniel');
        await act(current, /Daniel Tan/i);
        await see(current, 'Start the conversation');
        await update(current, 'community-desktop-inbox');

        await current.setViewportSize({width: 390, height: 844});
        await jump(current, '/community', 'New post');
        await byTooltip(current, 'Comments');
        await input(current, 'Write a comment', 'Saved this for the weekend.');
        await act(current, 'Post comment');
        await see(current, 'Saved this for the weekend.');
        await update(current, 'community-mobile-discussion');
        await current.getByRole('button', {name: /Daniel Tan[\s\S]*Early mornings/i})
          .or(current.getByText('Daniel Tan', {exact: true})).first().click();
        await see(current, 'Traveler profile');
        await act(current, 'Message');
        await see(current, 'Start the conversation');
        await jump(current, '/profile', 'Travel journal');
        await act(current, 'Saved posts');
        await update(current, 'community-mobile-profile');
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'messages') {
    await run('Send a post and a message to a traveler in the same demo session', async () => {
      const context = await testContext();
      try {
        current = await newPage(context);
        await jump(current, '/community', 'Moments');
        await byTooltip(current, 'Send to a traveler');
        await current.getByRole('dialog').getByRole('button', {name: /Daniel Tan/}).click();
        await input(current, 'Message', 'Meet here after lunch?');
        const message = current.getByRole('textbox', {name: 'Message', exact: true});
        await verifyField(current, message, 'Meet here after lunch?');
        await byTooltip(current, 'Back to inbox');
        await act(current, /Mira Vale/i);
        await byTooltip(current, 'Back to inbox');
        await act(current, /Daniel Tan/i);
        await byTooltip(current, 'Send message');
        await see(current, 'Meet here after lunch?');
        await update(current, 'conversation');
        await act(current, 'A morning under the Supertrees');
        await see(current, 'Find this place');
        await byTooltip(current, 'Inbox');
        await current.getByRole('button', {name: /Daniel Tan/}).click();
        await see(current, 'Meet here after lunch?');
        await see(current, 'Recent conversations');
        await input(current, 'Message', 'Draft for Daniel');
        await verifyField(current, message, 'Draft for Daniel');
        await byTooltip(current, 'Back to inbox');
        await act(current, /Mira Vale/i);
        await input(current, 'Message', 'Draft for Mira');
        await verifyField(current, message, 'Draft for Mira');
        await byTooltip(current, 'Back to inbox');
        await input(current, 'Find a traveler', 'Dániel');
        await act(current, /Daniel Tan/i);
        await verifyField(current, message, 'Draft for Daniel');
        await byTooltip(current, 'Send message');
        await see(current, 'Draft for Daniel');
        await byTooltip(current, 'Back to inbox');
        await act(current, /Mira Vale/i);
        await verifyField(current, message, 'Draft for Mira');
        await byTooltip(current, 'Send message');
        await see(current, 'Draft for Mira');
      } finally { await context.close(); }
    });
    await run('Mobile inbox removes an attachment and sends a text-only draft', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}});
      try {
        current = await newPage(context);
        await jump(current, '/inbox', 'Inbox');
        await update(current, 'inbox-mobile-list');
        await jump(current, '/community', 'Moments');
        await byTooltip(current, 'Send to a traveler');
        await current.getByRole('dialog').getByRole('button', {name: /Daniel Tan/}).click();
        await input(current, 'Message', 'I will send the route separately.');
        const removal = current.getByRole('button', {name: 'Remove attachment'});
        await removal.waitFor();
        await update(current, 'inbox-mobile-attachment');
        await removal.click();
        await removal.waitFor({state: 'hidden'});
        await verifyField(current, current.getByRole('textbox', {name: 'Message', exact: true}), 'I will send the route separately.');
        await byTooltip(current, 'Send message');
        await see(current, 'I will send the route separately.');
        await current.getByRole('button', {name: /A morning under the Supertrees/}).waitFor({state: 'hidden'});
        await update(current, 'inbox-mobile-conversation');
        await byTooltip(current, 'Back to inbox');
        await see(current, 'Recent conversations');
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'community-drafts') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Composer keeps edits on cancel and restores only the saved draft', async () => {
        await jump(current, '/preferences', 'Account & preferences');
        await act(current, 'Preferred language');
        await act(current, 'Tiếng Việt');
        await act(current, 'Cộng đồng');
        await act(current, 'Đăng bài');
        await input(current, 'Tiêu đề', 'Buổi sáng ở khu vườn');
        await input(current, 'Nội dung', 'Một vòng dạo qua Supertrees.');
        await act(current, 'Chọn ảnh');
        await act(current, 'Supertrees');
        await act(current, 'Dùng ảnh đã chọn');
        await act(current, 'Lưu nháp');
        await input(current, 'Tiêu đề', 'Một buổi sáng khác');
        await act(current, 'Hôm nay');
        await see(current, 'Bỏ các chỉnh sửa bài đăng?');
        await act(current, 'Hủy');
        await act(current, 'Xem trước bài đăng');
        await see(current, 'Một buổi sáng khác');
        await update(current, 'vietnamese-community-compose');
        await act(current, 'Tiếp tục chỉnh sửa');
        await act(current, 'Hôm nay');
        await act(current, 'Bỏ chỉnh sửa');
        await act(current, 'Cộng đồng');
        await act(current, 'Đăng bài');
        await act(current, 'Xem trước bài đăng');
        await see(current, 'Buổi sáng ở khu vườn');
        await act(current, 'Đăng bản mẫu');
        await see(current, 'Nhật ký du lịch');
        await see(current, 'Buổi sáng ở khu vườn');
      });
    } finally { await context.close(); }

    const mobile = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
    current = await newPage(mobile);
    try {
      await run('A post starts a trip with just the selected place and preserves bookmarks', async () => {
        await jump(current, '/post/supertrees', 'Find this place');
        await act(current, 'Add to trip');
        await act(current, 'Create a trip with this place');
        await input(current, 'Trip name', 'One garden stop');
        await act(current, 'Review trip');
        await see(current, 'Places to plan');
        await act(current, 'Create demo trip');
        await see(current, 'Unscheduled activities');
        await byLabel(current, 'Actions for Gardens by the Bay').first().waitFor();
        assert.equal(await current.getByRole('button', {name: /^Actions for (Sultan Mosque|National Gallery Singapore)/i}).count(), 0);
        await jump(current, '/place/gardens', 'Gardens by the Bay');
        await current.getByRole('button', {name: /^Save place$/i}).first().waitFor();
        await update(current, 'community-to-trip-bookmark-unchanged');
      });
      await run('Vietnamese comments, traveler profile, and inbox at 390px', async () => {
        await jump(current, '/preferences', 'Account & preferences');
        await act(current, 'Preferred language');
        await act(current, 'Tiếng Việt');
        await act(current, 'Cộng đồng');
        await byTooltip(current, 'Bình luận');
        await input(current, 'Viết bình luận', 'Mình muốn thử ghé lúc sáng sớm.');
        await act(current, 'Đăng bình luận');
        await see(current, 'Mình muốn thử ghé lúc sáng sớm.');
        await update(current, 'vietnamese-community-comments-390');
        await current.getByRole('button', {name: /Daniel Tan[\s\S]*Early mornings/i})
          .or(current.getByText('Daniel Tan', {exact: true})).first().click();
        await see(current, 'Hồ sơ người dùng');
        await act(current, 'Tin nhắn');
        await input(current, 'Tin nhắn', 'Bạn đi vườn vào giờ nào?');
        await byTooltip(current, 'Gửi tin nhắn');
        await see(current, 'Bạn đi vườn vào giờ nào?');
        await update(current, 'vietnamese-inbox-390');
        await byTooltip(current, 'Về hộp thư');
        await see(current, 'Trò chuyện gần đây');
      });
    } finally { await mobile.close(); }
  }

  if (mode === 'social-motion') {
    await run('Carousel moves through neighboring images with mouse and touch gestures', async () => {
      const context = await testContext({recordVideo: {dir: evidence, size: {width: 1280, height: 800}}});
      let recording;
      try {
        current = await newPage(context);
        recording = current.video();
        await jump(current, '/post/supertrees', 'A morning under the Supertrees');
        const image = index => current.getByRole('img', {name: new RegExp(`Supertrees, photo ${index}`, 'i')});
        async function dragPhoto(from, sign) {
          await image(from).waitFor();
          const bounds = await image(from).boundingBox();
          assert.ok(bounds && bounds.width > 300);
          const [x, y] = [bounds.x + bounds.width / 2, bounds.y + bounds.height / 2];
          await current.mouse.move(x, y);
          await current.mouse.down();
          await current.mouse.move(x + sign * bounds.width * .38, y, {steps: 15});
          await update(current, `carousel-swipe-from-${from}`);
          await current.mouse.up();
        }
        await dragPhoto(1, -1);
        await image(2).waitFor();
        await dragPhoto(2, 1);
        await image(1).waitFor();
        await current.getByRole('button', {name: 'Next photo', exact: true}).press('Enter');
        await image(2).waitFor();
      } finally {
        await context.close();
        if (recording) {
          await recording.saveAs(join(evidence, 'social-photo-motion.webm'));
          await recording.delete();
        }
      }

      const mobile = await testContext({viewport: {width: 390, height: 844}, hasTouch: true, reducedMotion: 'reduce'});
      try {
        current = await newPage(mobile);
        await jump(current, '/post/supertrees', 'A morning under the Supertrees');
        const first = current.getByRole('img', {name: /Supertrees, photo 1/i});
        await first.waitFor();
        const bounds = await first.boundingBox();
        assert.ok(bounds && bounds.width > 200);
        const client = await mobile.newCDPSession(current);
        const x = Math.round(bounds.x + bounds.width * .76);
        const y = Math.round(bounds.y + bounds.height * .5);
        await client.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]});
        for (let step = 1; step <= 5; step++) {
          await client.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x - step * 32, y}]});
        }
        await client.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
        await current.getByRole('img', {name: /Supertrees, photo 2/i}).waitFor();
      } finally { await mobile.close(); }
    });

    await run('Inbox, search, and Saved use the updated navigation with independent state', async () => {
      const context = await testContext();
      try {
        current = await newPage(context);
        await jump(current, '/inbox/member', 'Mira Vale');
        await input(current, 'Message', 'Draft for Mira');
        await act(current, /Daniel Tan/i);
        await see(current, 'Start the conversation');
        await update(current, 'inbox-desktop-redesign');
        await input(current, 'Message', 'Draft for Daniel');
        await act(current, /Mira Vale/i);
        await verifyField(current, current.getByRole('textbox', {name: 'Message', exact: true}), 'Draft for Mira');
        await act(current, 'Saved');
        await current.getByRole('tab', {name: 'Guides', exact: true}).press('Enter');
        await input(current, 'Search saved items', 'no such place');
        await see(current, 'No matching saved items');
        await current.getByRole('button', {name: 'Clear saved search', exact: true}).first().press('Enter');
        await see(current, 'Three days in Singapore');
        await act(current, 'Explore');
        await act(current, 'Saved');
        await current.getByRole('tab', {name: 'Guides', selected: true}).waitFor();
        await update(current, 'saved-desktop-redesign');
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'carousel-semantics') {
    await run('Photo selection announces its position and keeps keyboard focus', async () => {
      for (const compact of [false, true]) {
        const context = await testContext(compact
          ? {viewport: {width: 390, height: 844}, reducedMotion: 'reduce'}
          : {});
        try {
          current = await newPage(context);
          if (compact) {
            await jump(current, '/preferences', 'Account & preferences');
            await act(current, 'Preferred language');
            await act(current, 'Tiếng Việt');
            await see(current, 'Tài khoản và tùy chọn');
          }
          await jump(current, '/post/supertrees', 'A morning under the Supertrees');
          const next = current.getByRole('button', {
            name: compact ? 'Ảnh sau' : 'Next photo',
            exact: true,
          });
          const announcement = current.locator('flt-announcement-polite');
          for (const number of [2, 1]) {
            await next.press('Enter');
            const position = compact ? `Ảnh ${number} trên 2` : `Photo ${number} of 2`;
            await announcement.filter({hasText: position}).waitFor();
            await current.waitForFunction(node => node === document.activeElement, await next.elementHandle());
          }
          await writeFile(join(evidence, `carousel-${compact ? 'vi' : 'en'}-ax.yml`),
            await current.locator('body').ariaSnapshot());
        } finally { await context.close(); }
      }
    });
  }

  if (runFunctional || mode === 'profile-editor') {
    await run('Profile draft can be kept or discarded from navigation without changing the saved profile', async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/profile', 'Travel journal');
        await act(current, 'Edit profile');
        const name = current.getByRole('textbox', {name: 'Display name', exact: true});
        await input(current, 'Display name', 'Draft Theo');
        await act(current, 'Explore');
        await see(current, 'Discard profile changes?');
        await current.getByRole('button', {name: 'Cancel', exact: true}).last().press('Enter');
        await verifyField(current, name, 'Draft Theo');
        await current.getByRole('heading', {name: 'Draft Theo', exact: true}).waitFor();
        await act(current, 'Travel journal');
        await see(current, 'Discard profile changes?');
        await act(current, 'Discard changes');
        await current.waitForURL('**/#/profile');
        await see(current, 'Theo Nguyen');

        await act(current, 'Edit profile');
        await verifyField(current, name, 'Theo Nguyen');
        await input(current, 'Display name', 'Changed again');
        await input(current, 'Display name', 'Theo Nguyen');
        await act(current, 'Travel journal');
        await current.waitForURL('**/#/profile');
        assert.equal(await current.getByText('Discard profile changes?', {exact: true}).count(), 0);
      } finally { await context.close(); }
    });

    await run('Live profile preview reflects media and city visibility before the mobile save', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/profile/edit', 'Edit profile');
        await current.getByRole('tab', {name: 'Community', selected: true}).waitFor();
        await act(current, 'Profile photo');
        await act(current, 'Chinatown');
        await act(current, 'Cover photo');
        await act(current, 'Marina Bay');
        await input(current, 'Display name', 'Theo Coastal');
        await current.mouse.move(235, 620);
        await current.mouse.wheel(0, 410);
        await input(current, 'Username', 'mira');
        const invalidProfile = await current.locator('body').ariaSnapshot();
        assert.match(invalidProfile, /textbox "Username" \[invalid\]: mira/);
        assert.match(invalidProfile, /This username is already in use\./);
        await writeFile(join(evidence, 'profile-invalid-username-ax.yml'), invalidProfile);
        await update(current, 'profile-invalid-username-mobile');
        await current.mouse.move(235, 620);
        await current.mouse.wheel(0, 950);
        await act(current, 'Save profile');
        assert.equal(new URL(current.url()).hash, '#/profile/edit');
        await current.mouse.wheel(0, -300);
        await input(current, 'Username', 'theocoastal');
        await input(current, 'Bio', 'Finding quiet spots near the waterfront.');
        await current.mouse.move(235, 620);
        await current.mouse.wheel(0, 650);
        await input(current, 'Home city', 'Deer Bay');
        await current.mouse.wheel(0, -2000);
        await current.getByRole('img', {name: 'Cover preview · Marina Bay', exact: true}).waitFor();
        await current.getByRole('img', {name: 'Profile photo · Chinatown', exact: true}).waitFor();
        await see(current, 'Theo Coastal');
        await see(current, '@theocoastal · Deer Bay');
        await current.mouse.wheel(0, 1250);
        await act(current, 'Show home city on profile');
        await current.getByRole('switch', {name: 'Show home city on profile', checked: false}).waitFor();
        await current.mouse.wheel(0, -2000);
        await see(current, '@theocoastal');
        assert.doesNotMatch(await current.locator('body').ariaSnapshot(), /@theocoastal · Deer Bay/);
        await update(current, 'profile-edit-preview-mobile');
        await current.mouse.wheel(0, 1400);
        await act(current, 'Save profile');
        await current.waitForURL('**/#/profile');
        await see(current, 'Theo Coastal');
        await see(current, 'Finding quiet spots near the waterfront.');

        await byTooltip(current, 'Account menu');
        await signOut(current);
        await login(current, 'Daniel Tan', 'Welcome to TripMate.');
        await jump(current, '/people/owner', 'Theo Coastal');
        await see(current, '@theocoastal');
        assert.doesNotMatch(await current.locator('body').ariaSnapshot(), /Deer Bay/);
        await update(current, 'profile-edited-viewer-mobile');
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'compose-photos') {
    await run('Keyboard photo order becomes the saved draft, preview, and published album', async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/post/new', 'Share a travel moment');
        await input(current, 'Title', 'Three stops in order');
        await input(current, 'Caption', 'A short walk through three neighborhoods.');
        await act(current, 'Select photos');
        const picker = current.getByRole('dialog', {name: 'Choose catalog photos', exact: true});
        for (const photo of ['Supertrees', 'Chinatown', 'Hawker lunch']) {
          await picker.getByRole('checkbox', {name: photo, exact: true}).press('Space');
        }
        await act(current, 'Use selected photos');
        const actions = photo => current.getByRole('button', {name: `Photo actions for ${photo}`, exact: true});
        const cover = photo => current.getByRole('img', {name: `Post cover preview · ${photo}`, exact: true});
        await actions('Supertrees').press('Enter');
        assert.equal(await current.getByRole('menuitem', {name: 'Move photo earlier'}).count(), 0);
        await current.getByRole('menuitem', {name: 'Move photo later', exact: true}).press('Enter');
        await cover('Chinatown').waitFor();
        await current.waitForFunction(node => node === document.activeElement, await actions('Supertrees').elementHandle());

        await actions('Hawker lunch').press('Enter');
        assert.equal(await current.getByRole('menuitem', {name: 'Move photo later'}).count(), 0);
        await current.getByRole('menuitem', {name: 'Move photo earlier', exact: true}).press('Enter');
        await current.waitForFunction(node => node === document.activeElement, await actions('Hawker lunch').elementHandle());
        await current.keyboard.press('PageDown');
        await act(current, 'Save draft');
        await see(current, 'Draft saved');
        await act(current, 'Today');
        await act(current, 'Community');
        await act(current, 'New post');
        await cover('Chinatown').waitFor();

        async function verifyAlbum() {
          for (const [index, photo] of ['Chinatown', 'Hawker lunch', 'Supertrees'].entries()) {
            if (index > 0) await current.getByRole('button', {name: 'Next photo', exact: true}).press('Enter');
            await current.getByRole('img', {name: `Three stops in order, photo ${index + 1} · ${photo}`, exact: true}).waitFor();
          }
        }
        await current.mouse.move(700, 680);
        await current.mouse.wheel(0, 900);
        await act(current, 'Preview post');
        await verifyAlbum();
        await update(current, 'compose-photo-order-preview');
        await act(current, 'Publish demo');
        await see(current, 'Travel journal');
        await act(current, 'Three stops in order');
        await current.waitForURL('**/#/post/*');
        await verifyAlbum();
      } finally { await context.close(); }
    });

    await run('Mobile photo picker shows its limit and Cancel preserves the selected cover', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/post/new', 'Share a travel moment');
        await act(current, 'Select photos');
        const picker = current.getByRole('dialog', {name: 'Choose catalog photos', exact: true});
        const choice = name => picker.getByRole('checkbox', {name, exact: true});
        for (const photo of ['Supertrees', 'Supertree Grove', 'National Gallery', 'Chinatown', 'Kampong Glam']) {
          await choice(photo).press('Space');
        }
        await see(current, '5 of 5 photos selected');
        assert.equal(await choice('Hawker lunch').isDisabled(), true);
        await act(current, 'Use selected photos');
        const cover = current.getByRole('img', {name: 'Post cover preview · Supertrees', exact: true});
        await cover.waitFor();

        await act(current, 'Select photos');
        await choice('Supertrees').press('Space');
        await see(current, '4 of 5 photos selected');
        assert.equal(await choice('Hawker lunch').isEnabled(), true);
        await choice('Hawker lunch').press('Space');
        await update(current, 'compose-photo-limit-mobile');
        await act(current, 'Cancel');
        await cover.waitFor();
        await current.getByRole('button', {name: 'Photo actions for Supertrees', exact: true}).press('Enter');
        await current.getByRole('menuitem', {name: 'Remove photo', exact: true}).press('Enter');
        await current.getByRole('img', {name: 'Post cover preview · Supertree Grove', exact: true}).waitFor();
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'keyboard') {
    const context = await testContext({reducedMotion: 'reduce'});
    current = await newPage(context);
    try {
      await run('Keyboard opens a named activity dialog and returns to Planner', async () => {
        await jump(current, '/trip/city-break', 'Day 1 · Itinerary');
        const opener = current.getByRole('button', {name: /^Add activity$/i});
        await opener.press('Enter');
        const dialog = current.getByRole('dialog', {name: /^Add activity$/i});
        await dialog.waitFor();
        await dialog.getByRole('button', {name: /^Close activity panel$/i}).waitFor();
        await update(current, 'keyboard-prompt-activity');
        await current.keyboard.press('Escape');
        await dialog.waitFor({state: 'hidden'});
        await opener.waitFor();
      });

      await run('Keyboard navigates and selects Community tabs', async () => {
        await jump(current, '/community', 'New post');
        const discover = current.getByRole('tab', {name: 'Discover'});
        await discover.press('ArrowRight');
        await current.keyboard.press('Enter');
        await current.getByRole('tab', {name: 'Following', selected: true}).waitFor();
        await update(current, 'keyboard-community-following');
        await current.keyboard.press('Home');
        await current.keyboard.press('Enter');
        await current.getByRole('tab', {name: 'Discover', selected: true}).waitFor();
      });
    } finally { await context.close(); }
  }

  if (runFunctional || mode === 'accessibility') {
    await run('Named comment dialog restores keyboard focus at three viewport widths', async () => {
      for (const viewport of [{width: 320, height: 568}, {width: 720, height: 450}, defaultViewport]) {
        const context = await testContext({viewport, reducedMotion: 'reduce'});
        try {
          current = await newPage(context);
          await jump(current, '/community', 'New post');
          const opener = current.getByRole('button', {name: /^Comments$/i}).first();
          const postLink = current.getByRole('button', {name: 'Open post'}).first();
          if (!(await opener.isVisible())) {
            await postLink.press('PageDown');
          }
          await opener.waitFor();
          await postLink.focus();
          for (const label of ['Previous photo', 'Next photo', 'Like post', 'Comments']) {
            const next = current.getByRole('button', {name: label, exact: true}).first();
            await current.keyboard.press('Tab');
            await current.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            assert(await next.evaluate(node => node === document.activeElement),
              `At ${viewport.width}px, Tab should reach ${label} within the current post`);
          }
          await current.keyboard.press('Enter');
          const dialog = current.getByRole('dialog', {name: /^Comments$/i});
          const close = dialog.getByRole('button', {name: 'Close comments'});
          await close.waitFor();
          const composer = dialog.getByRole('textbox', {name: 'Write a comment'});
          await composer.waitFor();
          if (viewport.width === 320) {
            assert((await composer.boundingBox()).width >= 210,
              'The compact send control must leave room for the full comment field label');
          }
          await dialog.getByRole('button', {name: 'Post comment', disabled: true}).waitFor();
          await current.waitForFunction(node => node === document.activeElement, await close.elementHandle());
          await update(current, `a11y-comments-${viewport.width}`);
          await current.keyboard.press('Shift+Tab');
          await current.waitForFunction(node => {
            const active = document.activeElement;
            return node.contains(active) && active.getAttribute('aria-label') === 'Write a comment';
          }, await dialog.elementHandle());
          await current.keyboard.press('Tab');
          await current.waitForFunction(node => node === document.activeElement, await close.elementHandle());
          await current.keyboard.press('Escape');
          await dialog.waitFor({state: 'hidden'});
          await current.waitForFunction(node => node === document.activeElement, await opener.elementHandle());
          await current.keyboard.press('Shift+Tab');
          const like = current.getByRole('button', {name: 'Like post', exact: true}).first();
          await current.waitForFunction(node => node === document.activeElement, await like.elementHandle());
          if (viewport.width === 1440) {
            for (const label of [
              'Comments', 'Send to a traveler', 'Share demo story', 'Save post',
              'A morning under the Supertrees', 'Gardens by the Bay', 'Add to trip',
              'View moments', 'Your moment',
            ]) {
              const next = current.getByRole('button', {name: label, exact: true}).first();
              await current.keyboard.press('Tab');
              await current.waitForFunction(node => node === document.activeElement, await next.elementHandle());
            }
          }
        } catch (error) {
          await update(current, `failure-a11y-comments-${viewport.width}`).catch(() => {});
          const snapshot = await current.locator('body').ariaSnapshot({timeout: 2500}).catch(() => '');
          await writeFile(join(evidence, `failure-a11y-comments-${viewport.width}-aria.yml`), snapshot);
          throw error;
        } finally { await context.close(); }
      }
    });

    await run('Planner moves and saves an activity using the keyboard at 390px', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/trip/city-break', 'Day 1 · Itinerary');
        const gallery = current.getByRole('button', {name: 'Actions for National Gallery Singapore'});
        const lunch = current.getByRole('button', {name: 'Actions for Lunch in Chinatown'});
        assert((await gallery.boundingBox()).y < (await lunch.boundingBox()).y);
        await gallery.press('Enter');
        await current.getByRole('menuitem', {name: 'Move down'}).waitFor();
        for (let step = 0; step < 2; step++) {
          await current.keyboard.press('Tab');
          await current.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        }
        await current.keyboard.press('Enter');
        await see(current, 'Unsaved itinerary changes');
        assert((await gallery.boundingBox()).y > (await lunch.boundingBox()).y);
        await byLabel(current, 'Save changes').first().press('Enter');
        await see(current, 'Itinerary saved');
        await update(current, 'a11y-planner-reordered-390');
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'modal-semantics') {
    await run('Moments exposes a named dialog, restores focus, and announces the new photo', async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/community', 'New post');
        const trigger = current.getByRole('button', {name: 'View moments', exact: true});
        await trigger.press('Enter');
        const dialog = current.getByRole('dialog', {name: 'Moments', exact: true});
        const close = dialog.getByRole('button', {name: 'Close moments', exact: true});
        await close.waitFor();
        await current.waitForFunction(node => node === document.activeElement, await close.elementHandle());

        const announcement = current.locator('flt-announcement-polite');
        assert.match(await dialog.ariaSnapshot(), /Moment 1 of 5/);
        await dialog.getByRole('button', {name: 'Next moment', exact: true}).press('Enter');
        await announcement.filter({hasText: /Moment 2 of 5.*A lunch worth slowing down for/})
          .waitFor({state: 'attached'});

        await writeFile(join(evidence, 'a11y-moments-ax.yml'), await dialog.ariaSnapshot());
        await update(current, 'a11y-moments');
        await current.keyboard.press('Escape');
        await dialog.waitFor({state: 'hidden'});
        await current.waitForFunction(node => node === document.activeElement, await trigger.elementHandle());
      } finally { await context.close(); }
    });

    await run('Landmark search and the planner expose distinct named dialogs and focused controls', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/post/hawker/find', 'No confident match');
        const manualSearch = current.getByRole('button', {name: 'Search manually', exact: true});
        await manualSearch.press('Enter');
        const picker = current.getByRole('dialog', {name: 'Search manually', exact: true});
        await picker.getByRole('textbox', {name: 'Find a place', exact: true}).waitFor();
        await writeFile(join(evidence, 'a11y-manual-search-ax.yml'), await picker.ariaSnapshot());
        await current.keyboard.press('Escape');
        await picker.waitFor({state: 'hidden'});

        await jump(current, '/trip/city-break', 'Day 1 · Itinerary');
        const trigger = current.getByRole('button', {name: 'Add activity', exact: true});
        await trigger.press('Enter');
        const planner = current.getByRole('dialog', {name: 'Add activity', exact: true});
        const close = planner.getByRole('button', {name: 'Close activity panel', exact: true});
        await close.waitFor();
        await current.waitForFunction(node => node === document.activeElement, await close.elementHandle());
        await writeFile(join(evidence, 'a11y-activity-panel-ax.yml'), await planner.ariaSnapshot());
        await update(current, 'a11y-activity-panel');
        await current.keyboard.press('Escape');
        await planner.waitFor({state: 'hidden'});
        await current.waitForFunction(node => node === document.activeElement, await trigger.elementHandle());
      } finally { await context.close(); }
    });
  }

  if (runFunctional || mode === 'appearance') {
    await run('Desktop search and account use the full header width', async () => {
      const context = await testContext({reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/trip/city-break', 'Singapore City Break');
        const account = byLabel(current, 'Account menu').first();
        const search = current.getByRole('textbox').first();
        const accountBox = await account.boundingBox();
        const searchBox = await search.boundingBox();
        assert.ok(accountBox && accountBox.x + accountBox.width > defaultViewport.width - 90);
        assert.ok(searchBox && searchBox.width >= 270);
        await update(current, 'appearance-light-desktop');
        await current.setViewportSize({width: 1200, height: 780});
        await current.getByRole('button', {name: 'Today', exact: true}).waitFor();
        await current.getByRole('button', {name: 'Community', exact: true}).waitFor();
        const compactAccount = await account.boundingBox();
        assert.ok(compactAccount && compactAccount.x + compactAccount.width <= 1200);
        assert.equal(await current.getByRole('button', {name: 'Compact navigation'}).count(), 0);
        await update(current, 'appearance-compact-desktop');
      } finally { await context.close(); }
    });

    await run('Travel palette, Vietnamese search, and mobile tab navigation', async () => {
      const context = await testContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
      try {
        current = await newPage(context);
        await jump(current, '/preferences', 'Account & preferences');
        await act(current, 'Preferred language');
        await act(current, 'Tiếng Việt');
        await see(current, 'Tài khoản và tùy chọn');
        await act(current, 'Giao diện');
        await act(current, 'Tối');
        await act(current, 'Khám phá');
        await current.keyboard.press('Control+k');
        await current.waitForFunction(() => {
          let active = document.activeElement;
          while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
          return active?.tagName === 'INPUT' && active.getAttribute('aria-label') === 'Tìm kiếm';
        });
        await current.keyboard.insertText('Kámpong');
        await current.keyboard.press('Enter');
        await see(current, 'Kết quả cho “Kámpong”');
        await act(current, 'Địa điểm');
        await see(current, 'Sultan Mosque');
        const places = current.getByRole('tab', {name: 'Địa điểm', selected: true});
        await places.waitFor();
        await update(current, 'appearance-dark-vietnamese-mobile');
        await current.setViewportSize({width: 360, height: 780});
        const posts = current.getByRole('tab', {name: 'Bài viết', exact: true});
        await posts.waitFor();
        const all = current.getByRole('tab', {name: 'Tất cả', exact: true});
        const allBefore = await all.boundingBox();
        const postsBox = await posts.boundingBox();
        assert.ok(postsBox && postsBox.x + postsBox.width <= 345,
          'All four search filters should fit within the 360px content column');
        await posts.click();
        await current.getByRole('tab', {name: 'Bài viết', selected: true}).waitFor();
        await see(current, 'Wandering Kampong Glam');
        const allAfter = await all.boundingBox();
        assert.ok(
          allBefore && allAfter && Math.abs(allAfter.x - allBefore.x) < .5 &&
            Math.abs(allAfter.width - allBefore.width) < .5,
          'Selection should not push the first filter out of view',
        );
        await update(current, 'appearance-search-filters-360');
      } finally { await context.close(); }
    });
  }

  if (mode === 'all' || mode === 'motion-states') {
    const context = await testContext(mode === 'motion-states' ? {
      recordVideo: {dir: evidence, size: {width: 1280, height: 800}},
    } : {});
    current = await newPage(context);
    const video = current.video();
    try {
      await run('Carousel keeps the current photo visible while its replacement loads', async () => {
        let release, started;
        const blocked = new Promise(resolve => { release = resolve; });
        const requested = new Promise(resolve => { started = resolve; });
        await current.route('**/assets/assets/coastal/grove.webp', async route => {
          started();
          await blocked;
          await route.continue();
        }, {times: 1});
        try {
          await jump(current, '/post/supertrees', 'A morning under the Supertrees');
          const first = current.getByRole('img', {name: /A morning under the Supertrees, photo 1/i});
          await first.waitFor();
          await first.scrollIntoViewIfNeeded();
          const box = await first.boundingBox();
          assert(box && box.width > 192 && box.height > 192);
          const clip = {
            x: Math.round(box.x + box.width / 2 - 96),
            y: Math.round(box.y + box.height / 2 - 96),
            width: 192, height: 192,
          };
          const visiblePhoto = await current.screenshot({clip});
          await act(current, 'Next photo');
          await Promise.race([
            requested,
            current.waitForTimeout(4000).then(() => { throw Error('The next photo request did not start'); }),
          ]);
          assert.equal(await first.isVisible(), true);
          assert.deepEqual(await current.screenshot({clip}), visiblePhoto);
          await see(current, 'Photo 1 of 2');
          await update(current, 'motion-carousel-waiting');
        } finally {
          release();
        }
        await current.getByRole('img', {name: /A morning under the Supertrees, photo 2/i}).waitFor();
        await see(current, 'Photo 2 of 2');
      });
      await run('Guide expansion and recognition loading transition to a comparison', async () => {
        await jump(current, '/guide/three-days', 'Three days in Singapore');
        const day = /^Day 2 · Sultan Mosque/i;
        await act(current, day);
        await see(current, 'Pagoda Street walk');
        await act(current, day);
        await current.getByText('Pagoda Street walk', {exact: true}).waitFor({state: 'hidden'});

        await jump(current, '/post/supertrees', 'Find this place');
        await act(current, 'Find this place');
        await see(current, 'Checking the demo photo catalog…');
        const loadingShot = await current.screenshot({path: join(evidence, 'motion-recognition-loading.png')});
        // The post photo starts at x=148. The incoming recognition image starts at x=228.
        const [red, green, blue] = await current.evaluate(async encoded => {
          const bitmap = await createImageBitmap(new Blob([
            Uint8Array.from(atob(encoded), character => character.charCodeAt(0)),
          ], {type: 'image/png'}));
          try {
            const canvas = new OffscreenCanvas(1, 1);
            const context = canvas.getContext('2d');
            context.drawImage(bitmap, 170, 406, 1, 1, 0, 0, 1, 1);
            return [...context.getImageData(0, 0, 1, 1).data];
          } finally { bitmap.close(); }
        }, loadingShot.toString('base64'));
        assert.ok(red > 244 && green > 243 && blue > 240, `Prior photo shows behind loading content: ${red}, ${green}, ${blue}`);
        statistics.recognitionTransitionBackground = [red, green, blue];
        await see(current, 'Possible match');
        await act(current, 'Not this place');
        await see(current, 'No confident match');
      });
      await run('Planner validates, inserts, and removes an activity before saving', async () => {
        await jump(current, '/trip/city-break', 'Day 1 · Itinerary');
        await act(current, 'Add activity');
        await act(current, 'Custom');
        await act(current, 'Add to itinerary');
        await see(current, 'Enter a value to continue.');
        await update(current, 'motion-form-validation');
        await input(current, 'Activity title', 'Walk by the river');
        await act(current, 'Add to itinerary');
        await see(current, 'Walk by the river');
        await see(current, 'Activity added to your draft');
        await byTooltip(current, 'Actions for Walk by the river');
        await act(current, 'Edit or move to another day');
        await act(current, 'Remove');
        await act(current, 'Remove activity');
        await current.getByText('Walk by the river', {exact: true}).waitFor({state: 'hidden'});
        await act(current, 'Save changes');
        await see(current, 'Itinerary saved');
      });
    } finally {
      await context.close();
      if (video) {
        try { await video.saveAs(join(evidence, 'motion-states.webm')); }
        finally { await video.delete(); }
      }
    }
  }

  if (mode === 'all' || mode === 'motion' || mode === 'motion-video') {
    await run('Release frame cadence, keyboard search, and reduced motion', async () => {
      const context = await testContext(mode === 'motion-video' ? {
        recordVideo: {dir: evidence, size: {width: 1280, height: 800}},
      } : {});
      let video;
      try {
        current = await newPage(context);
        video = current.video();
        const startup = performance.now();
        await jump(current, '/explore', 'Explore');
        statistics.exploreFirstSemanticsMs = Math.round(performance.now() - startup);
        await byTooltip(current, 'Compact navigation');
        await current.waitForTimeout(150);
        await byTooltip(current, 'Expand navigation');
        await current.keyboard.press('Control+k');
        await current.keyboard.insertText('National Gallery');
        await current.keyboard.press('Enter');
        await see(current, 'Results for “National Gallery”');
        await jump(current, '/community', 'Moments');
        await act(current, 'Following');
        await current.getByRole('tab', {name: 'Following', selected: true}).waitFor();
        await act(current, 'Discover');
        await current.getByRole('tab', {name: 'Discover', selected: true}).waitFor();
        const sample = frameCadence(current, 4200);
        await current.mouse.move(707, 660);
        await current.mouse.wheel(0, 490);
        await current.waitForTimeout(320);
        await current.mouse.wheel(0, -490);
        await current.waitForTimeout(320);
        await byTooltip(current, 'Next photo');
        await byTooltip(current, 'Like post');
        await current.mouse.wheel(0, 450);
        statistics.communityFrameCadence = await sample;
        await update(current, 'motion-carousel-liked');
        await current.emulateMedia({reducedMotion: 'reduce'});
        assert.equal(await current.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
        await jump(current, '/trip/city-break?edit=gallery-stop', 'Edit activity');
        await update(current, 'reduced-motion-panel');
        await byTooltip(current, 'Close activity panel');
        await act(current, 'Day 2');
        await see(current, 'Day 2');
      } finally {
        await context.close();
        if (video) {
          try {
            await video.saveAs(join(evidence, 'motion.webm'));
          } finally {
            await video.delete();
          }
        }
      }
    });
  }

  if (mode === 'motion-probe') {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      await run(`Frame intervals by navigation action with motion ${reducedMotion}`, async () => {
        const context = await testContext({reducedMotion});
        try {
          current = await newPage(context);
          await jump(current, '/', 'Your day in Singapore.');
          const samples = new Map();
          async function measure(name, target, settled) {
            const result = await measureClick(current, target);
            if (typeof settled === 'string') await see(current, settled);
            else await settled.waitFor();
            if (!samples.has(name)) samples.set(name, []);
            samples.get(name).push(result);
          }
          const control = name => byLabel(current, name).first();
          const tab = (name, selected) => current.getByRole('tab', {name, selected});
          for (let repeat = 0; repeat < 5; repeat++) {
            await measure('Today to Explore', control('Explore'), 'A city to explore');
            await measure('Explore to Trips', control('Trips'), 'My trips');
            await measure('Trips to Completed', tab('Completed'), tab('Completed', true));
            await tab('All trips').click();
            await tab('All trips', true).waitFor();
            await current.waitForTimeout(200);
            await measure('Trips to Community', control('Community'), 'A morning under the Supertrees');
            for (const name of ['Following', 'Discover']) {
              await measure(`Community to ${name}`, tab(name), tab(name, true));
            }
            await measure('Community to Today', control('Today'), 'Your day in Singapore.');
          }
          statistics[reducedMotion] = Object.fromEntries(
            [...samples].map(([name, intervals]) => [name, summarizeCadence(intervals)]));
        } finally { await context.close(); }
      });
    }
  }

  if (mode === 'navigation-memory') {
    await run('Record heap and DOM after repeated visits to five sections', async () => {
      const context = await testContext();
      try {
        current = await newPage(context);
        await jump(current, '/', 'Your day in Singapore.');
        const cdp = await context.newCDPSession(current);
        async function sample() {
          await current.waitForTimeout(250);
          await cdp.send('HeapProfiler.collectGarbage');
          const {usedSize: jsHeapUsedBytes} = await cdp.send('Runtime.getHeapUsage');
          const {documents, nodes, jsEventListeners} = await cdp.send('Memory.getDOMCounters');
          return {jsHeapUsedBytes, documents, nodes, jsEventListeners};
        }
        async function cycle() {
          for (const [tab, heading] of [
            ['Explore', 'A city to explore'], ['Trips', 'My trips'],
            ['Community', 'A morning under the Supertrees'],
            ['Saved', 'Good ideas for the next time you travel.'],
            ['Today', 'Your day in Singapore.'],
          ]) {
            await act(current, tab);
            await see(current, heading);
          }
        }
        await cycle();
        const observations = [];
        for (let round = 0; round <= 10; round++) {
          if (round % 5 === 0) observations.push({round, ...await sample()});
          if (round < 10) await cycle();
        }
        statistics.navigationMemory = observations;
      } finally { await context.close(); }
    });
  }

  if (mode === 'all' || mode === 'motion-navigation') {
    await run('Bundled typography and consecutive desktop navigation and feed tabs', async () => {
      const context = await testContext({recordVideo: {dir: evidence, size: {width: 1280, height: 800}}});
      let video;
      try {
        current = await newPage(context);
        video = current.video();
        await jump(current, '/', 'Your day in Singapore.');
        const manifest = await (await current.request.get(origin + '/assets/FontManifest.json')).json();
        statistics.bundledFonts = Object.fromEntries(manifest
          .filter(font => ['CoastalInter', 'Newsreader'].includes(font.family))
          .map(font => [font.family, font.fonts[0].asset]));
        assert.deepEqual(statistics.bundledFonts, {
          CoastalInter: 'assets/coastal/Inter.ttf', Newsreader: 'assets/fonts/Newsreader.ttf',
        });
        for (const asset of Object.values(statistics.bundledFonts)) {
          const request = await current.request.get(origin + '/assets/' + asset);
          assert(request.ok(), `Missing bundled font ${asset}`);
          assert((await request.body()).length > 100_000);
        }

        await act(current, 'Explore');
        await current.getByRole('tab', {name: 'Places'}).click();
        await current.waitForURL('**/search?*');
        await see(current, 'Places in Singapore');
        await current.goBack();
        await current.waitForURL('**/#/explore');
        await current.getByRole('tab', {name: 'Discover', selected: true}).waitFor();
        await act(current, 'Today');
        await see(current, 'Your day in Singapore.');

        const sample = frameCadence(current, 4200);
        await act(current, 'Explore');
        await see(current, 'A city to explore');
        await act(current, 'Trips');
        await see(current, 'My trips');
        await act(current, 'Completed');
        await current.getByRole('tab', {name: 'Completed', selected: true}).waitFor();
        await act(current, 'Community');
        await see(current, 'A morning under the Supertrees');
        const tabCenter = async name => {
          const box = await current.getByRole('tab', {name}).boundingBox();
          assert(box, `Tab ${name} has a box`);
          return [box.x + box.width / 2, box.y + box.height / 2];
        };
        const discover = await tabCenter('Discover');
        const following = await tabCenter('Following');
        await current.mouse.click(...following);
        await current.mouse.click(...discover);
        await current.mouse.click(...following);
        await current.getByRole('tab', {name: 'Following', selected: true}).waitFor();
        await see(current, 'A morning under the Supertrees');
        await current.mouse.click(...discover);
        await current.getByRole('tab', {name: 'Discover', selected: true}).waitFor();
        await see(current, 'A morning under the Supertrees');
        statistics.navigationAndTabCadence = await sample;
        await update(current, 'motion-navigation-desktop');
      } finally {
        await context.close();
        if (video) {
          try { await video.saveAs(join(evidence, 'motion-navigation.webm')); }
          finally { await video.delete(); }
        }
      }
    });
  }
} catch (error) {
  if (!checks.some(check => check.status === 'FAIL')) {
    failures.push(String(error));
    console.error(error);
  }
  if (current && !current.isClosed()) {
    await update(current, 'failure').catch(() => {});
    const snapshot = await current.locator('body').ariaSnapshot({timeout: 2500}).catch(() => '');
    await writeFile(join(evidence, 'failure-aria.yml'), snapshot);
  }
  process.exitCode = 1;
} finally {
  await writeFile(join(evidence, `browser-${mode}.json`), JSON.stringify({
    browser: browser.version(), engine: engineName, mode, checks, errors, failures, statistics,
    resources: Object.fromEntries(resources),
  }, null, 2) + '\n');
  if (errors.length || failures.length) process.exitCode = 1;
  await browser.close();
}
