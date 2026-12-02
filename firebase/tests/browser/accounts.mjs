import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
const context = await browser.newContext({viewport:{width:390,height:850}, serviceWorkers:'block'});
const page = await context.newPage();
const checks = [];
let pageErrors = 0;
let externalRequests = 0;
page.on('pageerror', () => { pageErrors++; });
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

try {
  await page.goto(home);
  await enableSemantics();
  await show('Sandbox sign-in');
  await session('owner','@mira','Mira Vale');
  await press('Community profile');
  await show('Mira Vale');
  await show(/Read /i);
  await press('Close');
  await press('Privacy & Data');
  await show('Local demo account · @mira');
  await press('Close');
  await press('Close');
  checks.push('Owner sign-in, Account, Community profile and privacy binding');

  await press(/^Trips(?:$|,)/i);
  await press('New trip');
  await enter('Trip name',ownerTrip);
  await press(/^Destination/i);
  await press('Porto Vela');
  await press(/^Trip timezone/i);
  await press('Etc/UTC');
  await press('Create private trip');
  await show(new RegExp(ownerTrip,'i'));
  const privateRoute = new URL(page.url()).hash;
  assert.match(privateRoute,/^#\/trips\/[A-Za-z0-9]+$/);

  await press(/^Explore(?:$|,)/i);
  await enter('Search places, guides and posts','Amber Quay');
  await press(/^Amber Quay/i);
  await press('Save');
  await show('Unsave');
  await press('Close');
  await press('Saved');
  await show(/Amber Quay/i);
  await press('Close');
  await press(/^Trips(?:$|,)/i);
  await press('Add activity');
  await enter('Activity title',ownerDraft);
  await press('Apply to draft');
  await show(/unsaved owner activity/i);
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
  for (const privateValue of [ownerTrip, ownerDraft, 'Amber Quay']) {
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
  await show(/Amber Quay/i);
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
  assert.equal(pageErrors,0);
  assert.equal(externalRequests,0);
  const result = {result:'PASS', commit:process.env.TRIPMATE_B17_COMMIT,
    mode:'LOCAL_FIXTURE', checks, pageErrors, externalRequests};
  await writeFile(join(evidence,'receipt.json'), JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
} catch (error) {
  await page.screenshot({path:join(evidence,'failure.png')}).catch(() => {});
  await writeFile(join(evidence,'failure.json'), JSON.stringify({checks,error:String(error),
    semantics:await page.locator('body').ariaSnapshot({timeout:3000}).catch(() => '')},null,2)+'\n');
  throw error;
} finally {
  await browser.close();
}
