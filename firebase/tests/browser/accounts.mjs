import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const evidence = process.env.TRIPMATE_B17_EVIDENCE;
assert.ok(evidence && process.env.TRIPMATE_B17_COMMIT && process.env.CHROME_EXECUTABLE);
assert.equal(process.env.GCLOUD_PROJECT, 'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
execFileSync(process.execPath, ['seed-ui.mjs'], {stdio:'inherit', windowsHide:true});

const home = 'http://127.0.0.1:7358';
const allowed = new Set([home, 'http://127.0.0.1:9099', 'http://127.0.0.1:8080']);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE,
  args: ['--disable-background-networking', '--proxy-server=http://127.0.0.1:1'],
});
const context = await browser.newContext({viewport:{width:390,height:850}, serviceWorkers:'block', reducedMotion:'reduce'});
const page = await context.newPage();
const checks = [];
const timingsMs = {};
let coverBytes = 0;
let pageErrors = 0;
let externalRequests = 0;
page.on('pageerror', () => { pageErrors++; });
page.on('response', response => {
  if (new URL(response.url()).pathname.endsWith('/assets/trips/singapore-cover.jpg') && response.ok()) {
    coverBytes = Number(response.headers()['content-length'] ?? 0);
  }
});
await context.route('**/*', route => {
  const url = new URL(route.request().url());
  if (!['http:','https:'].includes(url.protocol) || allowed.has(url.origin)) return route.continue();
  externalRequests++;
  return route.abort();
});

const exact = label => typeof label === 'string';
const button = label => page.getByRole('button',{name:label,exact:exact(label)}).first();
const text = value => page.getByText(value,{exact:exact(value)}).first();
async function show(value) {
  const part = exact(value) ? new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : value;
  const group = page.getByRole('group',{name:part}).first();
  await Promise.any([button(value), text(value), group].map(locator => locator.waitFor({timeout:12000})))
    .catch(() => { throw new Error(`Could not find ${value}`); });
}
async function press(label) {
  const options = {name:label,exact:exact(label)};
  const selector = button(label).or(page.getByRole('tab',options))
    .or(page.getByRole('menuitem',options)).or(text(label));
  await selector.first().click({timeout:12000});
}
async function enter(label, value) {
  const field = page.getByRole('textbox',{name:label,exact:true}).first();
  await field.click();
  await page.keyboard.insertText(value);
  await page.keyboard.press('Tab');
}
async function replaceField(label,value) {
  const field = page.getByRole('textbox',{name:label,exact:true});
  await field.click();
  await page.keyboard.press('Control+A');
  if (value) await page.keyboard.insertText(value);
  else await page.keyboard.press('Backspace');
  await page.keyboard.press('Tab');
}
async function enableSemantics() {
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const semantics = page.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(semantics).first().waitFor({state:'attached',timeout:30000});
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await semantics.waitFor({state:'attached'});
}
async function session(role, handle, name) {
  await press(`Fixture ${role}`);
  await press('Account');
  await show(handle);
  await show(name);
}
async function switchAccount() {
  await press('Sign out and switch');
  await show('Sign out and switch accounts?');
  await press('Sign out');
  await show('Sandbox sign-in');
  assert.equal(await button('Account').count(),0);
}
const ownerTrip = 'B17 private owner itinerary';
const ownerDraft = 'B17 unsaved owner activity';
const webV1 = process.argv.includes('--web-v1');
const visual = process.argv.includes('--visual');
const singapore = process.env.TRIPMATE_CATALOG === 'SingaporeWebV1';
const placeName = singapore ? 'National Gallery Singapore' : 'Amber Quay';
const secondPlace = singapore ? 'ArtScience Museum' : 'Lantern Court';
const placeHeading = new RegExp(`^${placeName}`, 'i');
const placeMention = new RegExp(placeName, 'i');
const placeCompleted = new RegExp(`${placeName}.*Completed`, 'i');
const destinationName = singapore ? 'Singapore' : 'Porto Vela';
const zoneName = singapore ? 'Asia/Singapore' : 'Etc/UTC';
const guideTitle = 'Web V1 · Coastal walk';
const guideHeading = /^Web V1 · Coastal walk/i;
const viewports = [[1920,1080],[1440,900],[1366,768],[1024,768],
  [768,1024],[430,932],[390,844],[360,800]];
let worker;

async function guideLibrary() {
  await press(/^Community(?:$|,)/i);
  await press('Living Guides');
}

async function reopenAs(role, handle, name) {
  await page.reload();
  await enableSemantics();
  await session(role, handle, name);
  await press('Close');
}

async function coldOpen(fragment) {
  await page.goto('about:blank');
  await page.goto(home + '/' + fragment);
  await enableSemantics();
  await show('Sandbox sign-in');
  assert.equal(new URL(page.url()).hash,fragment);
  assert.equal(await button('Account').count(),0);
}

async function captureAt(name, label, width, height) {
  await page.setViewportSize({width,height});
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await show(label);
  assert.ok(await page.evaluate(({width,height}) => innerWidth === width && innerHeight === height &&
    document.documentElement.scrollWidth <= innerWidth, {width,height}));
  await page.screenshot({path:join(evidence,`${name}-${width}.png`)});
}

async function checkControlBounds(label, width, height) {
  const options = {name:label,exact:exact(label)};
  const control = page.getByRole('button',options).or(page.getByRole('tab',options)).first();
  await control.scrollIntoViewIfNeeded({timeout:12000});
  const bounds = await control.boundingBox();
  assert.ok(bounds && bounds.width > 0 && bounds.height > 0 &&
    bounds.x >= -1 && bounds.x + bounds.width <= width + 1 &&
    bounds.y >= -1 && bounds.y + bounds.height <= height + 1,
  `${label} should fit at ${width}×${height}: ${JSON.stringify(bounds)}`);
}

async function captureSurface(name, anchor, {open, close} = {}) {
  const initial = page.viewportSize();
  for (const [width,height] of viewports) {
    await page.setViewportSize({width,height});
    await open?.();
    await checkControlBounds(anchor,width,height);
    await captureAt(name,anchor,width,height);
    await close?.();
  }
  await page.setViewportSize(initial);
}

async function verifyGuideLayouts() {
  const open = () => press('Living Guides');
  const close = () => press('Close');
  await press(/^Community(?:$|,)/i);
  await captureSurface('guide-library','Create or resume guide',{open,close});
  await captureSurface('guide-detail','Use this guide',{
    open:async () => { await open(); await press(guideHeading); },
    close:async () => { await close(); await close(); },
  });
  await captureSurface('guide-editor','Review guide',{
    open:async () => { await open(); await press('Create or resume guide'); },
    close:async () => { await close(); await close(); },
  });
  checks.push('Living Guide library, published detail, and editor fit their primary controls at all eight viewports');
}

async function verifyLivingGuide() {
  await page.setViewportSize({width:390,height:844});
  await session('owner','@mira','Mira Vale');
  await press('Close');
  await guideLibrary();
  await press('Create or resume guide');
  await enter('Guide title',guideTitle);
  await enter('Guide description','Ghé bến cảng và đi bộ trong khu phố.');
  await press(/^Add a place/i);
  await press(placeName);
  await press('Add guide day');
  await page.getByRole('button',{name:/^Add a place/i}).last().click({timeout:12000});
  await press(secondPlace);
  await press('Save private draft');
  await show('Private guide draft saved.');
  await page.screenshot({path:join(evidence,'living-guide-editor-390.png')});
  await press('Close');
  await show('No matching guides');
  await press('Create or resume guide');
  await press('Review guide');
  await show(/Review guide v1/i);
  await show(/Coastal walk/i);
  await press('Publish guide');
  await show(guideHeading);
  checks.push('Authored guide draft reopens, previews and publishes with a catalog reference');

  const library = page.getByRole('heading',{name:'Living Guides',exact:true});
  const closeLibrary = page.getByRole('button',{name:/^Close(?: Close)?$/}).first();
  await library.waitFor();
  await closeLibrary.click();
  await library.waitFor({state:'hidden',timeout:2000}).catch(async () => {
    await closeLibrary.click();
    await library.waitFor({state:'hidden',timeout:3000});
  });
  await press('Account');
  await switchAccount();
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await guideLibrary();
  await enter('Search published guides','Coastal walk');
  await page.screenshot({path:join(evidence,'living-guide-library-390.png')});
  await press(guideHeading);
  await show('Use this guide');
  await page.screenshot({path:join(evidence,'living-guide-detail-390.png')});
  await press('Use this guide');
  await show(/Template version v1/i);
  await press('Set up private trip');
  await press(/^Destination/i);
  await press(destinationName);
  await press(/^Trip timezone/i);
  await press(zoneName);
  await page.getByRole('switch',{name:/Set trip dates/i}).click({timeout:12000});
  await press('Choose start date');
  await press(/^OK$/i);
  await press('Create private trip');
  await show(placeMention);
  const independentTripUrl = page.url();
  assert.match(new URL(independentTripUrl).hash,/^#\/trips\/[A-Za-z0-9]+$/);
  checks.push('Another member discovers the published guide and copies the exact v1 itinerary');
  await press(`Actions for ${placeName}`);
  await press('Edit activity');
  await press(/^Timing/i);
  await press('Flexible local');
  await enter('Local time','09:30');
  await press('Apply to draft');
  await press('Save changes');
  await show('Changes saved.');
  await show(/09:30/i);
  await press(`Actions for ${placeName}`);
  await press('Private note');
  await enter('Private note','Private reminder for this activity');
  await press('Apply to draft');
  await press('Save changes');
  await show('Changes saved.');

  await press(/^Today(?:$|,)/i);
  await press(placeHeading);
  const progressStarted = performance.now();
  await press('Mark complete');
  await show(placeCompleted);
  timingsMs.completeAndReadBack = Math.round(performance.now() - progressStarted);
  await reopenAs('member','@theo','Theo Rowan');
  await show(placeCompleted);
  await press('Open Trip Editor');
  await show('1 of 2 completed');
  await press(`Actions for ${placeName}`);
  await press('Private note');
  const note = page.getByRole('textbox',{name:'Private note',exact:true});
  await note.click();
  await page.waitForFunction(value => {
    let input = document.activeElement;
    while (input?.shadowRoot?.activeElement) input = input.shadowRoot.activeElement;
    return input?.value === value;
  }, 'Private reminder for this activity', {timeout:5000});
  await page.screenshot({path:join(evidence,'private-notes-390.png')});
  await press('Cancel');
  checks.push('An activity note follows the Trip draft and survives a new owner session');
  await press('Next trip day');
  await show(new RegExp(secondPlace,'i'));
  await press('Previous trip day');
  await show(/09:30/i);
  for (const [width,height] of viewports) {
    await captureAt('trip-workspace','1 of 2 completed',width,height);
  }
  await page.setViewportSize({width:1440,height:900});
  await show('Travel Stories');
  await show(guideHeading);
  await button(guideTitle).click({timeout:12000});
  await show('Use this guide');
  await press('Close');
  if (singapore) assert.ok(coverBytes > 0 && coverBytes < 180_000);
  checks.push('Trip workspace reflects confirmed progress, renders at eight widths, and opens a published guide from the stories column');
  await page.setViewportSize({width:390,height:844});
  await press(/^Today(?:$|,)/i);
  await press(placeCompleted);
  await press('Undo progress');
  await show('Activity progress saved.');
  await show(placeHeading);
  checks.push('Today commits activity progress, restores it after reload, and undoes it');

  for (const [width,height] of viewports) {
    await captureAt('today',/^Today/i,width,height);
  }
  checks.push('Today renders without document horizontal overflow at all eight Web V1 viewports');

  await page.setViewportSize({width:390,height:844});
  const privateStop = 'Nghỉ cà phê sau bảo tàng';
  await press('Open Trip Editor');
  await press('Add activity');
  await enter('Activity title',privateStop);
  await press('Apply to draft');
  await press('Save changes');
  await show('Changes saved.');
  await show(privateStop);

  await reopenAs('owner','@mira','Mira Vale');
  await press('Saved');
  await show(placeMention);
  await press('Close');
  checks.push('Owner bookmark survives a browser reload and a fresh fixture sign-in');
  await guideLibrary();
  await press(guideHeading);
  await press('Use this guide');
  await show('Template version v1');
  await show(placeName);
  await show(secondPlace);
  assert.equal(await text(privateStop).count(),0);
  await page.screenshot({path:join(evidence,'guide-v1-after-copy-edit-390.png')});
  checks.push('Editing a copied Trip leaves the original v1 guide and both source places unchanged');
  await press('Close');
  await press('Edit guide');
  await page.getByRole('button',{name:'Remove place',exact:true}).first().click({timeout:12000});
  await press('Remove empty day');
  await press('Review guide');
  await show('Review guide v2');
  await show(secondPlace);
  assert.equal(await text(placeName).count(),0);
  await press('Publish guide');
  await show(/Living Guide · v2/i);
  await press('Use this guide');
  await show('Template version v2');
  await show(secondPlace);
  await show('Day 1');
  assert.equal(await text('Day 1 · Day 2').count(),0);
  assert.equal(await text(placeName).count(),0);
  await page.screenshot({path:join(evidence,'guide-v2-removed-source-stop-390.png')});

  await page.goto(home,{waitUntil:'domcontentloaded'});
  await reopenAs('member','@theo','Theo Rowan');
  await press('Open Trip Editor');
  const reopenedRoute = new URL(new URL(page.url()).hash.slice(1),home);
  assert.equal(reopenedRoute.pathname,new URL(independentTripUrl).hash.slice(1));
  assert.equal(reopenedRoute.searchParams.get('day'),'0');
  await show(placeMention);
  await show(privateStop);
  await show(/09:30/i);
  await press('Next trip day');
  await show(new RegExp(secondPlace,'i'));
  await page.screenshot({path:join(evidence,'guide-copy-unchanged-after-v2-390.png')});
  checks.push('Publishing guide v2 leaves the existing v1 Trip with both source places and saved personal edits');

  await page.goto(home,{waitUntil:'domcontentloaded'});
  await reopenAs('owner','@mira','Mira Vale');
  if (visual) await verifyGuideLayouts();
  await guideLibrary();
  await press(guideHeading);
  await show(/Living Guide · v2/i);
  await press('Unpublish guide');
  await show('Unpublish this guide?');
  await page.getByRole('alertdialog').getByRole('button',{name:'Unpublish guide',exact:true}).click({timeout:12000});
  await show('No matching guides');
  await reopenAs('member','@theo','Theo Rowan');
  await guideLibrary();
  await show('No matching guides');
  assert.equal(await button(guideHeading).count(),0);
  await reopenAs('member','@theo','Theo Rowan');
  await press(/^Today(?:$|,)/i);
  await show(placeMention);
  checks.push('Unpublished guide disappears for another member and their independent trip retains its activity');
}

async function openOwnerAccess() {
  await page.goto(home,{waitUntil:'domcontentloaded'});
  await reopenAs('owner','@mira','Mira Vale');
  await press(/^Trips(?:$|,)/i);
  await press(new RegExp(`^${ownerTrip}`,'i'));
  await press('Share trip');
  await show('Grant view access');
}

async function verifyViewerGrant() {
  await openOwnerAccess();
  await enter('Recipient handle','theo');
  await press(/^Expiry policy/i);
  await press('No expiry');
  await press('Preview view access');
  await show('Viewer preview');
  await page.screenshot({path:join(evidence,'sharing-preview-390.png')});
  await press('Confirm view grant');
  await show('View access granted.');

  await coldOpen('#/trips/shared');
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await press(new RegExp(`^${destinationName}.*View only`,'i'));
  await show('Shared itinerary');
  await show(/View only · Confirmed revision/i);
  const sharedRoute = new URL(page.url()).hash;
  assert.match(sharedRoute,/^#\/trips\/shared\/[A-Za-z0-9_-]+$/);
  assert.equal(await button('Add activity').count(),0);
  assert.equal(await button('Save changes').count(),0);
  await page.reload();
  await enableSemantics();
  await show('Sandbox sign-in');
  assert.equal(new URL(page.url()).hash,sharedRoute);
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await show('Shared itinerary');
  await show(/View only · Confirmed revision/i);
  assert.equal(new URL(page.url()).hash,sharedRoute);

  await openOwnerAccess();
  await press('Revoke');
  await show('Revoke view access?');
  await press('Revoke access');
  await show('Access revoked.');

  await coldOpen('#/trips/shared');
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await show(/No shared itineraries available|Shared access unavailable/);
  assert.equal(await button(new RegExp(`^${destinationName}.*View only`,'i')).count(),0);
  await coldOpen(sharedRoute);
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await show('Shared itinerary');
  await show('Shared access unavailable');
  checks.push('A recipient reopens a shared link after sign-in and loses list and cold deep-link access after revoke');
}

async function verifyProfileEdit() {
  await page.setViewportSize({width:390,height:844});
  await page.goto(home,{waitUntil:'domcontentloaded'});
  await reopenAs('owner','@mira','Mira Vale');
  await press('Account');
  await press('Edit profile');
  const name = page.getByRole('textbox',{name:'Display name',exact:true});
  const bio = page.getByRole('textbox',{name:'Bio (optional)',exact:true});
  const replace = async (field,value) => {
    await field.click();
    await page.keyboard.press('Control+A');
    if (value) await page.keyboard.insertText(value);
    else await page.keyboard.press('Backspace');
    await page.keyboard.press('Tab');
  };
  await replace(name,'');
  await press('Save profile');
  await show(/Enter a display name/i);
  await replace(name,'Canceled name');
  await press('Cancel');
  await show('Mira Vale');

  const displayName = 'Mira Nguyễn';
  const description = 'Đi bộ quanh vịnh và ghé bảo tàng.';
  await press('Edit profile');
  await replace(name,displayName);
  await replace(bio,description);
  await page.screenshot({path:join(evidence,'profile-editor-390.png')});
  await press('Save profile');
  await show('Profile saved.');
  await show(displayName);
  await show(description);
  await press('Community profile');
  await show(displayName);
  await show(description);
  assert.equal(await button('Edit profile').count(),0);
  await reopenAs('member','@theo','Theo Rowan');
  await press('Account');
  await show('Theo Rowan');
  assert.equal(await text(description).count(),0);
  await page.setViewportSize({width:1440,height:900});
  await reopenAs('owner','@mira',displayName);
  await press('Account');
  await show(description);
  await page.screenshot({path:join(evidence,'profile-saved-1440.png')});
  checks.push('Profile rejects a blank name, honors Cancel, updates Community, and persists for the same account');
}

async function verifyPrivacyDeletion() {
  await page.setViewportSize({width:390,height:844});
  await press('Close');
  await press(/^Trips(?:$|,)/i);
  await press('New trip');
  const disposable = 'Disposable Privacy & Data trip';
  await enter('Trip name',disposable);
  await press(/^Destination/i);
  await press(destinationName);
  await press(/^Trip timezone/i);
  await press(zoneName);
  await press('Create private trip');
  await show(disposable);
  const deletedRoute = new URL(page.url()).hash;
  assert.match(deletedRoute,/^#\/trips\/[A-Za-z0-9]+$/);

  await press('Trip actions');
  await press('Delete trip');
  await show('Delete this trip?');
  await page.getByRole('alertdialog').getByRole('button',{name:'Cancel',exact:true}).click();
  await show(disposable);
  assert.equal(new URL(page.url()).hash,deletedRoute);
  await press('Trip actions');
  await press('Delete trip');
  await page.getByRole('alertdialog').getByRole('button',{name:'Delete trip',exact:true}).click();
  await page.waitForURL(url => url.hash === '#/trips');
  await show(new RegExp(ownerTrip,'i'));
  assert.equal(await button(new RegExp(disposable,'i')).count(),0);

  await press('Account');
  await press('Privacy & Data');
  await show('Local demo account · @mira');
  const cleanup = page.getByText('Cleanup complete',{exact:true})
    .or(page.getByRole('group',{name:/Cleanup complete/i})).first();
  for (let attempt = 0; attempt < 4; attempt++) {
    if (await cleanup.waitFor({timeout:2000}).then(() => true, () => false)) break;
    await press('Recheck operations and deletions');
  }
  await cleanup.waitFor({timeout:8000});
  await page.screenshot({path:join(evidence,'privacy-cleanup-390.png')});
  await press('Close');
  await press('Close');
  await page.evaluate(fragment => { location.hash = fragment; },deletedRoute);
  await show('Trip unavailable');

  await reopenAs('member','@theo','Theo Rowan');
  await press('Account');
  await press('Privacy & Data');
  await show('Local demo account · @theo');
  await show('No Trip deletions to show.');
  checks.push('Privacy reports cleanup only for the owner after confirmed deletion of a disposable Trip, and its direct link is unavailable');
}

async function verifyColdNavigation(privateRoute) {
  const route = privateRoute + '?day=0';
  await coldOpen(route);
  await session('owner','@mira','Mira Nguyễn');
  await press('Close');
  await show(new RegExp(ownerTrip,'i'));
  await show('No stops planned');
  assert.equal(new URL(page.url()).hash,route);
  assert.equal(await text(ownerDraft).count(),0);
  await page.screenshot({path:join(evidence,'owner-deep-link-390.png')});
  await press('Account');
  await switchAccount();
  await page.waitForURL(url => url.hash === '' || url.hash === '#/');
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await page.waitForURL(url => url.hash === '#/today');

  await coldOpen(route);
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await show('Trip unavailable');
  assert.equal(new URL(page.url()).hash,route);
  assert.equal(await text(ownerTrip).count(),0);
  checks.push('A cold private Trip link preserves the day query through sign-in, checks membership, and clears on sign-out');

  await coldOpen('#/missing-fixture-page');
  await press('Fixture owner');
  await show('Page unavailable');
  await page.screenshot({path:join(evidence,'unknown-route-390.png')});
  await press('Back to Today');
  await page.waitForURL(url => url.hash === '#/today');
  await show('Account');

  await coldOpen('#//example.invalid');
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await page.waitForURL(url => url.hash === '#/today');
  assert.equal(new URL(page.url()).origin,home);
  checks.push('An unknown local URL offers a route back to Today, and a non-local fragment is ignored');
}

async function verifyResponsiveSurfaces() {
  const close = () => press('Close');
  await page.goto('about:blank');
  await page.goto(home);
  await enableSemantics();
  await captureSurface('onboarding','Fixture owner');
  await session('owner','@mira','Mira Nguyễn');
  await close();

  await press(/^Explore(?:$|,)/i);
  await enter('Search places, guides and posts',placeName);
  await captureSurface('explore',placeHeading);
  await captureSurface('place','Unsave',{open:() => press(placeHeading),close});
  await captureSurface('saved','Open',{open:() => press('Saved'),close});
  await press(/^Community(?:$|,)/i);
  await captureSurface('community','Living Guides');
  await captureSurface('account','Edit profile',{open:() => press('Account'),close});
  await captureSurface('privacy','Recheck operations and deletions',{
    open:async () => { await press('Account'); await press('Privacy & Data'); },
    close:async () => { await close(); await close(); },
  });

  await press(/^Trips(?:$|,)/i);
  await captureSurface('trips','New trip');
  await press(new RegExp(`^${ownerTrip}`,'i'));
  await captureSurface('sharing','Preview view access',{
    open:() => press('Share trip'),
    close:() => press('Close access panel'),
  });
  const longTitle = 'Tham quan bảo tàng và đi bộ ven vịnh để ngắm thành phố, ghé thăm không gian nghệ thuật rồi quay lại bến tàu cuối ngày';
  assert.ok(longTitle.length > 100 && longTitle.length <= 120);
  const openActivity = async () => {
    await press('Add activity');
    await enter('Activity title',longTitle);
  };
  await captureSurface('activity-editor','Apply to draft',{open:openActivity,close:() => press('Cancel')});
  await page.setViewportSize({width:360,height:800});
  await openActivity();
  await page.getByRole('textbox',{name:'Activity title',exact:true}).click();
  await page.setViewportSize({width:360,height:520});
  await page.waitForFunction(expected => {
    let input = document.activeElement;
    while (input?.shadowRoot?.activeElement) input = input.shadowRoot.activeElement;
    return input?.value === expected;
  },longTitle);
  await checkControlBounds('Apply to draft',360,520);
  await page.screenshot({path:join(evidence,'activity-editor-short-viewport.png')});
  await press('Cancel');
  await show('No stops planned');
  await page.setViewportSize({width:1440,height:900});
  await openActivity();
  await press('Apply to draft');
  await press('Save changes');
  await show('Changes saved.');
  await captureSurface('activity-timeline-long',`Actions for ${longTitle}`);
  await page.setViewportSize({width:360,height:800});
  await page.mouse.move(190,675);
  await page.mouse.wheel(0,480);
  await press(`Actions for ${longTitle}`);
  await page.getByRole('menuitem',{name:'Edit activity',exact:true}).waitFor();
  await page.screenshot({path:join(evidence,'activity-timeline-actions-360.png')});
  await press('Edit activity');
  await show('Apply to draft');
  await press('Cancel');
  checks.push('Onboarding, Explore, Place, Saved, Community, Account, Privacy, Trips, Sharing, and the activity editor fit controls at eight viewports');
  checks.push('A long Unicode title stays editable when the viewport shrinks, Cancel preserves the plan, and scrolling reveals working row actions on mobile');
}

async function verifyTripDetailsAndDuplicate() {
  await page.setViewportSize({width:390,height:844});
  await coldOpen('#/trips');
  await session('owner','@mira','Mira Nguyễn');
  await press('Close');
  await press('New trip');
  await enter('Trip name','Metadata fixture trip');
  await press(/^Destination/i);
  await press(destinationName);
  await press(/^Trip timezone/i);
  await press(zoneName);
  await press('Create private trip');
  await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]+$/.test(url.hash));
  const source = new URL(page.url()).hash;
  assert.match(source,/^#\/trips\/[A-Za-z0-9]+$/);
  await press('Trip actions');
  await press('Edit trip details');
  await replaceField('Trip name','');
  await press('Apply to draft');
  await show(/Enter a trip name/i);
  await replaceField('Trip name','Discarded trip name');
  await press('Apply to draft');
  await show('Discarded trip name');
  await press('Cancel draft');
  await show('Metadata fixture trip');

  const renamed = 'Đi chơi cuối tuần';
  const description = 'Dành buổi sáng ở bảo tàng, chiều đi bộ ven vịnh.';
  await press('Trip actions');
  await press('Edit trip details');
  await replaceField('Trip name',renamed);
  await enter('Description (optional)',description);
  await page.screenshot({path:join(evidence,'trip-details-form-390.png')});
  await press('Apply to draft');
  await press('Add activity');
  const activity = 'Visit the waterfront';
  await enter('Activity title',activity);
  await press(/^Timing/i);
  await press('Flexible local');
  await enter('Local time','09:30');
  await press('Apply to draft');
  await press('Save changes');
  await show('Changes saved.');
  await show(renamed);
  await show(description);
  await press(`Actions for ${activity}`);
  await press('Private note');
  await enter('Private note','Only in the original fixture trip');
  await press('Apply to draft');
  await press('Save changes');
  await show('Changes saved.');
  checks.push('Trip details validate and honor Cancel, then save the Unicode name and description with activity changes');

  await press('Trip actions');
  await press('Duplicate trip');
  await press('Cancel');
  assert.equal(new URL(page.url()).hash,source);
  await press('Trip actions');
  await press('Duplicate trip');
  const title = 'Bản sao lịch trình ven vịnh';
  await replaceField('Trip name',title);
  await page.screenshot({path:join(evidence,'trip-duplicate-dialog-390.png')});
  await press('Create private copy');
  await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]+$/.test(url.hash) && url.hash !== source);
  await show(title);
  const copy = new URL(page.url()).hash;
  assert.match(copy,/^#\/trips\/[A-Za-z0-9]+$/);
  assert.notEqual(copy,source);
  await show(description);
  await show(/09:30/i);
  await press(`Actions for ${activity}`);
  await press('Private note');
  const note = page.getByRole('textbox',{name:'Private note',exact:true});
  await note.click();
  await page.waitForFunction(() => {
    let input = document.activeElement;
    while (input?.shadowRoot?.activeElement) input = input.shadowRoot.activeElement;
    return input?.value === '';
  });
  await press('Cancel');
  await press(`Actions for ${activity}`);
  await press('Edit activity');
  await replaceField('Activity title','Only in the duplicate');
  await press('Apply to draft');
  await press('Save changes');
  await show('Changes saved.');
  await reopenAs('owner','@mira','Mira Nguyễn');
  await show(title);
  await show(/Only in the duplicate/i);
  await page.screenshot({path:join(evidence,'trip-duplicate-saved-390.png')});
  await page.evaluate(fragment => { location.hash = fragment; },source);
  await show(renamed);
  await show(description);
  await show(new RegExp(activity,'i'));
  assert.equal(await button('Actions for Only in the duplicate').count(),0);
  await press('Account');
  await press('Privacy & Data');
  await press('Recheck operations and deletions');
  await show(/Trip duplication · confirmed/i);
  await coldOpen(copy);
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await show('Trip unavailable');
  checks.push('A private Trip duplicate keeps details and flexible time, omits private notes, can be edited independently, and is unavailable to another account');
  return {source, renamed, activity};
}

async function verifyTripClosure({source, renamed, activity}) {
  await coldOpen(source);
  await session('owner','@mira','Mira Nguyễn');
  await press('Close');
  await press('Share trip');
  await enter('Recipient handle','theo');
  await press(/^Expiry policy/i);
  await press('No expiry');
  await press('Preview view access');
  await press('Confirm view grant');
  await show('View access granted.');

  await coldOpen('#/trips/shared');
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await press(new RegExp(`^${destinationName}.*View only`,'i'));
  await show(/View only · Confirmed revision/i);
  await show(new RegExp(activity,'i'));
  const sharedRoute = new URL(page.url()).hash;

  await coldOpen(source);
  await session('owner','@mira','Mira Nguyễn');
  await press('Close');
  await press('Trip actions');
  await press('Close trip');
  await show('Close this trip?');
  await press('Cancel');
  await show('Add activity');
  await press('Trip actions');
  await press('Close trip');
  await press('Close trip');
  await show('Closed · private');
  await show(new RegExp(activity,'i'));
  assert.equal(await button('Add activity').count(),0);
  assert.equal(await button('Change dates and timezone').count(),0);
  await page.screenshot({path:join(evidence,'trip-closed-390.png')});

  await press(/^Today(?:$|,)/i);
  await press(/^Trip context/i);
  await press(renamed);
  await show('Closed trip · Read-only');
  await show('Open trip details');
  assert.equal(await button('Mark complete').count(),0);
  assert.equal(await page.getByText('Next planned',{exact:true}).count(),0);
  await press('Open trip details');
  await show('Closed · private');

  await coldOpen(sharedRoute);
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await show('Shared access unavailable');
  checks.push('Closing cancels safely, preserves owner read-only access in Trips and Today, and ends VIEW access');
}

try {
  if (webV1) worker = spawn(process.execPath, ['editor-b06.mjs'], {windowsHide:true,stdio:'ignore'});
  const started = performance.now();
  await page.goto(home);
  await enableSemantics();
  await show('Sandbox sign-in');
  const startupMs = Math.round(performance.now() - started);
  if (webV1) await page.screenshot({path:join(evidence,'onboarding-390.png')});
  await session('owner','@mira','Mira Vale');
  await press('Community profile');
  await show('Mira Vale');
  await show(/Read /i);
  await press('Close');
  await press('Privacy & Data');
  await show('Local demo account · @mira');
  if (webV1) await page.screenshot({path:join(evidence,'privacy-390.png')});
  await press('Close');
  await press('Close');
  checks.push('Owner sign-in, Account, Community profile and privacy binding');

  await press(/^Trips(?:$|,)/i);
  await press('New trip');
  await enter('Trip name',ownerTrip);
  await press(/^Destination/i);
  await press(destinationName);
  await press(/^Trip timezone/i);
  await press(zoneName);
  await press('Create private trip');
  await show(new RegExp(ownerTrip,'i'));
  const privateRoute = new URL(page.url()).hash;
  assert.match(privateRoute,/^#\/trips\/[A-Za-z0-9]+$/);

  await press(/^Explore(?:$|,)/i);
  const searchStarted = performance.now();
  await enter('Search places, guides and posts', placeName);
  await press(placeHeading);
  if (singapore) {
    await show(/Tourist Attractions/i);
    await page.screenshot({path:join(evidence,'place-detail-390.png')});
    checks.push('Singapore Explore opens a reviewed real venue and displays Tourist Attractions attribution');
  }
  timingsMs.searchThroughPlaceDetail = Math.round(performance.now() - searchStarted);
  await press('Save');
  await show('Unsave');
  await press('Close');
  await press('Saved');
  await show(placeMention);
  if (webV1) await page.screenshot({path:join(evidence,'saved-390.png')});
  await press('Close');
  await press(/^Trips(?:$|,)/i);
  await press('Add activity');
  await enter('Activity title',ownerDraft);
  await press('Apply to draft');
  await show(/unsaved owner activity/i);
  if (webV1) {
    await press('All trips');
    await show('Discard this draft?');
    await press('Keep editing');
    await show(/unsaved owner activity/i);
    await press(/^Explore(?:$|,)/i);
    await page.waitForURL(url => url.hash === '#/explore');
    await page.goBack({waitUntil:'commit'});
    await show(/unsaved owner activity/i);
    assert.equal(new URL(page.url()).hash, privateRoute);
    await page.goForward({waitUntil:'commit'});
    await page.waitForURL(url => url.hash === '#/explore');
    await page.goBack({waitUntil:'commit'});
    await show(/unsaved owner activity/i);
    assert.equal(new URL(page.url()).hash,privateRoute);
    checks.push('Leaving a draft via All trips asks for confirmation, and browser Back and Forward retain the draft across tabs');
  }
  await press('Account');
  await press('Sign out and switch');
  await press('Cancel');
  await press('Close');
  await show(/unsaved owner activity/i);
  checks.push('Private trip and Saved creation, canceling account switch retains draft');

  await press('Account');
  await switchAccount();
  const retainedInput = await page.locator('input,textarea').evaluateAll(
    fields => fields.map(field => field.value),
  );
  for (const privateValue of [ownerTrip, ownerDraft, placeName]) {
    assert.ok(!retainedInput.includes(privateValue),'Previous session left a value in a browser input');
  }
  await session('member','@theo','Theo Rowan');
  await press('Close');
  await press(/^Trips(?:$|,)/i);
  await show(/No trips yet/i);
  await press('Saved');
  await show('Nothing saved here yet');
  await press('Close');
  await page.evaluate(fragment => { location.hash = fragment; }, privateRoute);
  await show('Trip unavailable');
  assert.equal(await text(ownerTrip).count(),0);
  assert.equal(await text(ownerDraft).count(),0);
  checks.push('Account switch isolates trips, bookmarks, draft, browser inputs and direct route');

  await press('Account');
  await switchAccount();
  await press('Fixture outsider');
  await show('This account is not an enabled sandbox member.');
  assert.equal(await button('Account').count(),0);
  checks.push('Auth account without sandbox membership is denied');

  await session('owner','@mira','Mira Vale');
  await press('Close');
  await press(/^Trips(?:$|,)/i);
  await press(new RegExp(`^${ownerTrip}`,'i'));
  await show('No stops planned');
  assert.equal(await text(ownerDraft).count(),0);
  await press('Saved');
  await show(placeMention);
  await press('Close');
  checks.push('Returning account retains confirmed trip and bookmark only');

  await page.setViewportSize({width:1440,height:900});
  await press('Account');
  await show('@mira');
  await page.screenshot({path:join(evidence,'account-desktop.png')});
  await press('Close');
  await page.reload();
  await enableSemantics();
  await show('Sandbox sign-in');
  assert.equal(await button('Account').count(),0);
  checks.push('Desktop Account opens and browser reload starts signed out');
  if (webV1) {
    await verifyLivingGuide();
    await verifyViewerGrant();
    await verifyProfileEdit();
    await verifyPrivacyDeletion();
    await verifyColdNavigation(privateRoute);
    if (visual) await verifyResponsiveSurfaces();
    await verifyTripClosure(await verifyTripDetailsAndDuplicate());
  }
  assert.equal(pageErrors,0);
  assert.equal(externalRequests,0);
  const result = {result:'PASS', commit:process.env.TRIPMATE_B17_COMMIT,
    dirty:process.env.TRIPMATE_B17_DIRTY ? process.env.TRIPMATE_B17_DIRTY === 'True' : null,
    mode:'LOCAL_FIXTURE', catalog:process.env.TRIPMATE_CATALOG, checks, pageErrors, externalRequests, startupMs, timingsMs, coverBytes};
  await writeFile(join(evidence,'receipt.json'), JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
} catch (error) {
  await page.screenshot({path:join(evidence,'failure.png')}).catch(() => {});
  await writeFile(join(evidence,'failure.json'), JSON.stringify({checks,error:String(error),
    semantics:await page.locator('body').ariaSnapshot({timeout:3000}).catch(() => '')},null,2)+'\n');
  throw error;
} finally {
  await browser.close();
  if (worker && worker.exitCode == null) worker.kill();
}
