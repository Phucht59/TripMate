import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const [port, evidence, fixturePath] = process.argv.slice(2);
assert.match(port ?? '', /^\d{4,5}$/);
assert.ok(evidence, 'Provide an evidence directory');
const origin = `http://127.0.0.1:${port}`;
const shellURL = `${origin}/#/trips`;
await mkdir(evidence, { recursive: true });
const browserProfile = join(evidence, 'browser-profile');
const requestLog = [];
const errors = [];
const passphrase = 'synthetic offline trip test passphrase';
const fixture = fixturePath ? JSON.parse(await readFile(fixturePath, 'utf8')) : null;
let context;

async function launch() {
  context = await chromium.launchPersistentContext(browserProfile, {
    executablePath: process.env.CHROME_EXECUTABLE,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    args: ['--disable-background-networking'],
  });
  const [page] = context.pages();
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requestLog.push(new URL(request.url())));
  return page;
}

async function loginGate(page) {
  const enable = page.locator('flt-semantics-placeholder').first();
  await enable.waitFor({ state: 'attached' });
  await enable.evaluate(node => node.click());
  const openPrepared = page.getByRole('button', { name: 'Open prepared trips' });
  await openPrepared.waitFor();
  return openPrepared;
}

async function installOfflineFixture(page) {
  await page.evaluate(async ({ fixture, passphrase }) => {
    const environment = 'LOCAL_FIXTURE/demo-tripmate-foundation';
    const vault = await window.tripMateOpenPreparedVault(environment);
    try {
      const canonical = value => JSON.stringify(value, (_, child) => (
        child && typeof child === 'object' && !Array.isArray(child)
          ? Object.fromEntries(Object.keys(child).sort().map(key => [key, child[key]])) : child
      ));
      const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest(
        'SHA-256', new TextEncoder().encode(canonical(value)),
      )), byte => byte.toString(16).padStart(2, '0')).join('');
      const scope = { environment, principal: fixture.manifest.principal, device: vault.id };
      const now = Date.now();
      const { plan, places } = fixture;
      const manifest = { ...fixture.manifest, ...scope, preparedAt: now };
      const body = { manifest, plan, places };
      const tag = await digest(scope);
      const saved = await vault.snapshot();
      await vault.unlock(passphrase);
      const grant = await vault.seal(`${tag}/grant`, JSON.stringify({ schema: 1, ...scope, issued: now }));
      const trip = await vault.seal(`${tag}/trip/${manifest.tripId}`, JSON.stringify({ ...body, digest: await digest(body) }));
      await vault.promote(saved.revision, manifest.tripId, tag, grant, trip);
    } finally {
      vault.close();
    }
  }, { fixture, passphrase });
}

const python = process.env.TRIPMATE_STATIC_PYTHON ?? 'python';
const server = spawn(python,
  ['-m', 'http.server', port, '--bind', '127.0.0.1', '--directory', 'app/build/afterglow-offline'],
  { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
const stopped = once(server, 'exit');
let serverOutput = '';
server.stderr.setEncoding('utf8').on('data', chunk => { serverOutput += chunk; });

try {
  let preview;
  for (let attempt = 0; attempt < 40 && server.exitCode === null; attempt++) {
    preview = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(500) })
      .then(response => response.ok ? response.text() : null, () => null);
    if (preview) break;
    await delay(200);
  }
  assert.match(preview ?? '', /tripmate-prepared-web/, serverOutput);
  assert.equal(server.exitCode, null);
  const online = await launch();
  await online.goto(shellURL);
  await loginGate(online);
  await online.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cachePaths = await online.evaluate(async () => {
    const shell = (await caches.keys()).find(name => name.startsWith('tripmate-afterglow-shell-'));
    if (!shell) return null;
    const cache = await caches.open(shell);
    return (await cache.keys()).map(request => new URL(request.url).pathname).sort();
  });
  assert.ok(cachePaths?.includes('/afterglow/prepared-vault.js'));
  assert.ok(cachePaths.every(path => /^\/(?:index\.html|main\.dart\.js|flutter_bootstrap\.js|firebase-sdk\/|afterglow\/|canvaskit\/|assets\/)/.test(path)));
  assert.ok(cachePaths.every(path => !/^\/assets\/assets\/(coastal|travel|trips)\//.test(path)));
  if (fixture) await installOfflineFixture(online);
  await online.screenshot({ path: join(evidence, 'prepared-login-online.png') });
  await context.close();
  server.kill();
  await stopped;
  await assert.rejects(fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(1500) }));

  const offline = await launch();
  const response = await offline.goto(shellURL);
  assert.equal(response?.fromServiceWorker(), true);
  const openPrepared = await loginGate(offline);
  await openPrepared.click();
  const copy = text => offline.getByText(text, { exact: true })
    .or(offline.getByRole('group', { name: new RegExp(`^${text}`) })).first();
  let unlockedFixture = false;
  if (fixture) {
    const unlock = async password => {
      const field = offline.getByRole('textbox', { name: 'Offline passphrase', exact: true });
      await field.click();
      await offline.keyboard.insertText(password);
      await offline.getByRole('button', { name: 'Unlock', exact: true }).click();
    };
    await unlock('intentionally incorrect fixture passphrase');
    await copy('Enter the offline passphrase to open these downloads.').waitFor();
    await openPrepared.click();
    await unlock(passphrase);
    const trips = offline.getByRole('button', { name: 'Trips', exact: true });
    await trips.click();
    await copy('Prepared trips').waitFor();
    await offline.getByRole('button', { name: 'Offline and downloads', exact: true }).click();
    await offline.waitForURL('**/#/trips/offline');
    await copy('Offline mode is on. Prepared itineraries are read-only.').waitFor();
    const itinerary = offline.getByRole('button', { name: /^Prepared harbor/ }).first();
    await itinerary.waitFor();
    await offline.screenshot({ path: join(evidence, 'prepared-manager-server-stopped.png') });
    await itinerary.click();
    await offline.getByRole('group', { name: /Prepared harbor.*Available offline/ }).first().waitFor();
    await offline.getByRole('button', { name: /^Quayside stop/ }).first().waitFor();
    assert.equal(await offline.getByRole('button', { name: 'Edit itinerary' }).count(), 0);
    const semantics = await offline.locator('body').ariaSnapshot();
    assert.ok(!semantics.includes(passphrase));
    assert.ok(!semantics.includes('intentionally incorrect fixture passphrase'));
    const lingeringPassphrase = await offline.evaluate(expected =>
      Array.from(document.querySelectorAll('input, textarea')).some(input => expected.includes(input.value)),
    [passphrase, 'intentionally incorrect fixture passphrase']);
    assert.equal(lingeringPassphrase, false);
    await offline.screenshot({ path: join(evidence, 'prepared-trip-server-stopped.png') });
    await offline.getByRole('checkbox', { name: 'Day 2', exact: true }).click();
    await offline.getByRole('button', { name: /^Terrace walk/ }).first().waitFor();
    await offline.getByRole('button', { name: 'Remove download', exact: true }).click();
    const confirmation = offline.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Remove download', exact: true }).click();
    await confirmation.waitFor({ state: 'hidden' });
    await offline.getByRole('button', { name: 'Lock downloads', exact: true }).click();
    await openPrepared.click();
    await unlock(passphrase);
    await copy('No prepared trips on this device.').waitFor();
    unlockedFixture = true;
  } else {
    await copy('No prepared trips on this device.').waitFor();
    await offline.screenshot({ path: join(evidence, 'prepared-login-server-stopped.png') });
  }
  assert.deepEqual(errors, []);
  assert.equal(requestLog.filter(url => url.origin !== origin && url.protocol.startsWith('http')).length, 0);
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({
    navigationServedByWorker: true,
    launcherRestarted: true,
    staticServerConfirmedStopped: true,
    emptyStateRendered: !fixture,
    unlockedFixture,
    removedFixtureWhileOffline: unlockedFixture,
    firebaseRequestsBeforeSignIn: 0,
    cachePaths,
  }, null, 2));
} catch (error) {
  const page = context?.pages().find(candidate => !candidate.isClosed());
  if (page) {
    await page.screenshot({ path: join(evidence, 'failure.png') }).catch(() => {});
    await writeFile(join(evidence, 'failure.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
  }
  throw error;
} finally {
  await context?.close();
  if (server.exitCode === null && server.signalCode === null) {
    server.kill();
    await stopped;
  }
}
