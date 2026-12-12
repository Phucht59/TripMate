import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:4312');
assert.equal(origin.hostname, '127.0.0.1');
assert.equal(origin.protocol, 'http:');
assert.equal(origin.origin + '/', origin.href);
const authOrigin = 'http://127.0.0.1:9099';
const project = 'demo-tripmate-v71-accounts';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.TRIPMATE_PLAYWRIGHT_MODULE || 'playwright-core');
const suffix = randomBytes(5).toString('hex');
const email = `browser-${suffix}@tripmate.test`;
const handle = `browser-${suffix}`;
const password = 'TripMate-QA-Password-2026!';
const changedPassword = 'TripMate-QA-Reset-2026!';

async function emailAction(type, newPassword) {
  const response = await fetch(`${authOrigin}/emulator/v1/projects/${project}/oobCodes`);
  assert.equal(response.status, 200);
  const { oobCodes } = await response.json();
  const actions = oobCodes.filter(row => row.email === email && row.requestType === type);
  const code = actions.at(-1)?.oobCode;
  assert.ok(code, `Auth Emulator captured ${type}`);
  const endpoint = newPassword ? 'accounts:resetPassword' : 'accounts:update';
  const applied = await fetch(`${authOrigin}/identitytoolkit.googleapis.com/v1/${endpoint}?key=emulator-only-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oobCode: code, ...(newPassword && { newPassword }) }),
  });
  assert.equal(applied.status, 200, `Apply ${type}`);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await context.route('**/*', route => {
  const destination = new URL(route.request().url());
  const local = destination.origin === origin.origin ||
    ['http://127.0.0.1:8080', authOrigin].includes(destination.origin);
  return local ? route.continue() : route.abort();
});
const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
const label = name => page.getByText(name, { exact: typeof name === 'string' }).first();
const passwordField = () => page.getByLabel('Password', { exact: true });
page.setDefaultTimeout(12000);

async function enableSemantics() {
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const semantics = page.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(semantics).first().waitFor({ state: 'attached' });
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await semantics.waitFor({ state: 'attached' });
}

async function fill(field, value) {
  await field.click();
  await page.locator('input:focus,textarea:focus').first().waitFor({ state: 'attached' });
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(value);
}

async function signIn(secret) {
  await fill(page.getByRole('textbox', { name: 'Email', exact: true }), email);
  await fill(passwordField(), secret);
  await button('Sign in').last().click();
}

try {
  await page.goto(new URL('/#/profile/me', origin).href);
  await enableSemantics();
  await label('Welcome back').waitFor();
  await label('Create account').first().click();
  await label('Create your TripMate account').waitFor();
  await fill(page.getByRole('textbox', { name: /Display name/ }), 'Browser QA');
  await fill(page.getByRole('textbox', { name: /Unique handle/ }), handle);
  await fill(page.getByRole('textbox', { name: 'Email', exact: true }), email);
  await fill(passwordField(), password);
  await button('Create account').last().click();
  await label(/Check your email to verify the account/).waitFor();
  await signIn(password);
  await label(/Verify your email, then sign in again/).waitFor();
  await emailAction('VERIFY_EMAIL');

  await signIn(password);
  await label('Complete your TripMate profile').waitFor();
  await fill(page.getByRole('textbox', { name: /Display name/ }), 'Browser QA');
  await fill(page.getByRole('textbox', { name: /Unique handle/ }), handle);
  await button('Finish setup').click();
  await button(new RegExp(`Tài khoản @${handle}`)).waitFor();
  assert.equal(new URL(page.url()).hash, '#/profile/me');

  await page.reload();
  await enableSemantics();
  const account = button(new RegExp(`Tài khoản @${handle}`));
  await account.waitFor();
  await account.click();
  await button('Đăng xuất').click();
  await label('Welcome back').waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await button('Forgot password?').click();
  await fill(page.getByRole('textbox', { name: 'Email', exact: true }), email);
  await button('Send reset link').click();
  await label(/a reset link will arrive shortly/).waitFor();
  await emailAction('PASSWORD_RESET', changedPassword);
  await signIn(password);
  await label(/email or password is incorrect/i).waitFor();
  await signIn(changedPassword);
  await page.getByRole('tab', { name: 'Hồ sơ' }).click();
  await label(new RegExp(`@${handle}`)).first().waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS registration, verification gate, enrollment, deep link, reload, sign-out and password reset');
} catch (error) {
  console.error(await page.locator('body').ariaSnapshot());
  throw error;
} finally {
  await browser.close();
}
