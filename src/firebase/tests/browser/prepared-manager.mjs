import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { chromium } from 'playwright-core';

const [port, authPort, dbPort, fixtureFile, evidence] = process.argv.slice(2);
for (const value of [port, authPort, dbPort]) assert.match(value ?? '', /^\d{4,5}$/);
assert.ok(authPort !== '9099' && dbPort !== '8080', 'Use isolated Firebase emulators');
const projectId = 'demo-tripmate-foundation';
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, `127.0.0.1:${authPort}`);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, `127.0.0.1:${dbPort}`);
const preview = `http://127.0.0.1:${port}`;
const { manifest, plan, places } = JSON.parse(await readFile(fixtureFile, 'utf8'));
const preparedTitle = 'Previously prepared itinerary';
const candidateTitle = 'New offline itinerary';
const otherId = 'AnotherTrip000000001';
const completedId = 'CompletedTrip0000001';
const completedTitle = 'Completed offline fixture';
const fixtureEmail = 'owner@tripmate.test';
const fixturePassword = 'TripMateFixtureOnly-2026';
const passphrase = 'offline manager synthetic fixture passphrase';
await mkdir(evidence, { recursive: true });

const auth = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: fixtureEmail, password: fixturePassword, returnSecureToken: true }),
});
assert.ok(auth.ok, `Could not create isolated synthetic account: HTTP ${auth.status}`);
const { localId: owner } = await auth.json();
assert.ok(owner);
const emulators = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: Number(dbPort) } });

async function seed() {
  await emulators.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, `members/${owner}`), { enabled: true, profileId: 'mira' });
    batch.set(doc(db, 'catalog/current'), {
      schema: 1, releaseId: manifest.catalog, synthetic: true, digest: manifest.policyDigest,
      sources: {
        editorial: {
          version: '1', attribution: 'Original synthetic fixture',
          preparedPlaceFields: ['name', 'address', 'facts'], placeTextCopy: ['name', 'address'],
        },
      },
    });
    const place = places.quay;
    batch.set(doc(db, `catalogReleases/${manifest.catalog}/places/quay`), {
      schema: 1, sourceId: 'editorial', name: place.name, address: place.address, facts: place.facts,
    });
    for (const [id, title] of [[manifest.tripId, preparedTitle], [otherId, candidateTitle], [completedId, completedTitle]]) {
      const startDay = id === manifest.tripId ? Math.floor(Date.now() / 86400000) + 10 : plan.trip.startDay;
      const replaceId = row => ({
        ...row, id: row.id.replace(manifest.tripId, id),
        ...(row.checkStart == null ? {} : { checkStart: row.checkStart + (startDay - plan.trip.startDay) * 1440 }),
      });
      const days = plan.days.map(day => ({ ...replaceId(day), stops: day.stops.map(replaceId) }));
      const unscheduled = plan.unscheduled.map(replaceId);
      batch.set(doc(db, `tripMeta/${id}`), {
        ...plan.trip, ownerId: owner, title, schema: 1, planRevision: 1,
        state: id === completedId ? 'CLOSED' : 'OPEN',
        destinationName: id === completedId ? 'Singapore' : plan.trip.destinationName,
        startDay,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, `tripPlans/${id}`), { schema: 1, tripId: id, revision: 1, days, unscheduled });
    }
    await batch.commit();
  });
}

const checks = [];
let browser;
let page;
try {
  await seed();
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  let interrupt = false;
  let failedReads = 0;
  const authRequests = [];
  const pageErrors = [];
  await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
    const endpoint = new URL(route.request().url());
    if (endpoint.port === '8080' && interrupt) {
      failedReads++;
      await route.abort('internetdisconnected');
      return;
    }
    if (endpoint.port === '9099') authRequests.push(endpoint.pathname);
    endpoint.port = endpoint.port === '8080' ? dbPort : authPort;
    await route.continue({ url: endpoint.href });
  });
  page = await context.newPage();
  page.setDefaultTimeout(25000);
  page.on('pageerror', error => pageErrors.push(error.message));
  const btn = name => page.getByRole('button', { name, exact: true }).first();
  const heading = text => page.getByText(text, { exact: true })
    .or(page.getByRole('group', { name: new RegExp(text) })).first();
  const signIn = async () => {
    const placeholder = page.locator('flt-semantics-placeholder').first();
    const gate = btn('Fixture owner');
    await placeholder.or(gate).first().waitFor({ state: 'attached' });
    if (await placeholder.count()) await placeholder.evaluate(node => node.click());
    await gate.click();
    await btn('Trips').waitFor();
  };
  const enterPassphrase = async initial => {
    const names = initial ? ['Offline passphrase', 'Confirm passphrase'] : ['Offline passphrase'];
    for (const name of names) {
      await page.getByRole('textbox', { name, exact: true }).click();
      await page.keyboard.insertText(passphrase);
    }
    await btn(initial ? 'Continue' : 'Unlock').click();
  };
  const openPrepared = title => page.getByRole('button', { name: new RegExp(`^${title} Available offline`) }).first();

  await page.goto(preview);
  await signIn();
  assert.ok(authRequests.some(path => path.includes('signInWithPassword')));
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await btn('Trips').click();
  const filter = name => page.getByRole('checkbox', { name, exact: true });
  await filter('Upcoming').click();
  await page.getByRole('button', { name: new RegExp(`^${preparedTitle}`) }).waitFor();
  assert.equal(await page.getByRole('button', { name: new RegExp(`^${candidateTitle}`) }).count(), 0);
  await page.screenshot({ path: join(evidence, 'trips-upcoming-1440.png') });
  await filter('Completed').click();
  await page.waitForURL('**/#/trips?filter=completed');
  await page.getByRole('button', { name: new RegExp(`^${completedTitle}`) }).waitFor();
  assert.equal(await page.getByRole('button', { name: new RegExp(`^${preparedTitle}`) }).count(), 0);
  await btn('Matti Blume · CC BY-SA 4.0').click();
  await page.getByRole('alertdialog').waitFor();
  await btn('Close').click();
  await page.screenshot({ path: join(evidence, 'trips-completed-1440.png') });
  await filter('All trips').click();
  await page.waitForURL('**/#/trips');
  await page.getByRole('button', { name: new RegExp(`^${preparedTitle}`) }).waitFor();
  const tiles = () => page.getByRole('button', { name: /^(?:Previously prepared itinerary|New offline itinerary|Completed offline fixture) ·/ });
  assert.equal(await tiles().count(), 3);
  let boxes = await Promise.all((await tiles().all()).map(tile => tile.boundingBox()));
  assert.ok(boxes.every(box => Math.abs(box.y - boxes[0].y) < 2), 'Desktop trips should share a three-column row');
  await page.screenshot({ path: join(evidence, 'trips-gallery-1440.png') });
  await page.setViewportSize({ width: 900, height: 900 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  boxes = await Promise.all((await tiles().all()).map(tile => tile.boundingBox()));
  assert.ok(Math.abs(boxes[0].y - boxes[1].y) < 2);
  assert.ok(boxes[2].y > boxes[0].y + boxes[0].height);
  await page.screenshot({ path: join(evidence, 'trips-gallery-900.png') });
  await page.setViewportSize({ width: 512, height: 900 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  boxes = await Promise.all((await tiles().all()).map(tile => tile.boundingBox()));
  assert.ok(boxes.every(box => box.x >= 0 && box.x + box.width <= 512));
  assert.ok(boxes[1].y > boxes[0].y + boxes[0].height);
  await page.screenshot({ path: join(evidence, 'trips-gallery-512.png') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: new RegExp(`^${completedTitle} ·`) }).click();
  await page.waitForURL(`**/#/trips/${completedId}`);
  await page.getByRole('group', { name: new RegExp(`^${completedTitle} Singapore.*Closed`) }).first().waitFor();
  await btn('All trips').click();
  checks.push('trip filters separated a future open itinerary and a server-confirmed closed itinerary');
  checks.push('trip gallery used three desktop columns, one narrow column, photo attribution and an authorized itinerary route');
  await btn('Offline and downloads').click();
  await page.waitForURL('**/#/trips/offline');
  await btn(`Prepare ${preparedTitle} offline`).click();
  await enterPassphrase(true);
  await openPrepared(preparedTitle).waitFor();
  await btn(`Prepare ${candidateTitle} offline`).waitFor();
  await page.screenshot({ path: join(evidence, 'downloads-manager-1440.png') });
  await btn('Manage storage').click();
  const usage = page.getByRole('alertdialog');
  await usage.getByText('1 of 6 download slots', { exact: true })
    .or(usage.getByRole('group', { name: /^1 of 6 download slots/ })).first().waitFor();
  await usage.getByRole('button', { name: 'Done', exact: true }).click();
  for (const width of [1024, 512]) {
    await page.setViewportSize({ width, height: 900 });
    for (const label of ['Manage storage', `Prepare ${candidateTitle} offline`]) {
      const box = await btn(label).boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width, `${label} must fit at ${width}px`);
    }
    await page.screenshot({ path: join(evidence, `downloads-manager-${width}.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  checks.push('owner prepared a server-confirmed trip using the encrypted browser store');

  await btn(`Prepare ${candidateTitle} offline`).click();
  interrupt = true;
  await enterPassphrase(false);
  await page.getByRole('progressbar', { name: `Preparing ${candidateTitle}` }).waitFor();
  await page.screenshot({ path: join(evidence, 'downloads-progress-1440.png') });
  const retry = btn(`Retry ${candidateTitle} download`);
  await retry.waitFor({ timeout: 36000 });
  assert.ok(failedReads > 0, 'At least one authoritative Firestore read was interrupted');
  await heading('Download interrupted. Try again.').waitFor();
  await openPrepared(preparedTitle).waitFor();
  await page.screenshot({ path: join(evidence, 'downloads-interrupted-1440.png') });
  interrupt = false;
  let recoveryAttempts = 0;
  recoveryAttempts++;
  await retry.click();
  await enterPassphrase(false);
  await openPrepared(candidateTitle).or(retry).first().waitFor({ timeout: 36000 });
  assert.ok(
    await openPrepared(candidateTitle).isVisible(),
    'One user retry must recover the confirmed download after transport reconnects',
  );
  await page.screenshot({ path: join(evidence, 'downloads-retried-1440.png') });
  checks.push('connection loss preserved the previous download and retry promoted the second itinerary');

  const modeSwitch = page.getByRole('switch', { name: /^Offline mode/ });
  await modeSwitch.click();
  await enterPassphrase(false);
  await heading('Offline mode is on. Prepared itineraries are read-only.').waitFor();
  await page.screenshot({ path: join(evidence, 'downloads-offline-mode-1440.png') });
  await openPrepared(candidateTitle).click();
  await page.getByRole('button', { name: /Quayside stop/ }).waitFor();
  assert.equal(await btn('Edit itinerary').count(), 0);
  checks.push('switch opened the local read-only shell and the newly prepared itinerary');

  await emulators.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), `tripMeta/${otherId}`), { state: 'DELETED' });
  });
  await btn('All trips').click();
  await btn('Offline and downloads').click();
  await btn('Reconnect and verify downloads').click();
  await signIn();
  await page.waitForURL('**/#/trips/offline');
  const readBack = page.getByRole('group', { name: /Offline access restricted/ });
  await readBack.or(page.getByText('Offline access restricted', { exact: true })).first().waitFor();
  assert.equal(await openPrepared(candidateTitle).count(), 0);
  const revoked = await page.evaluate(async ({ projectId, otherId }) => {
    const vault = await window.tripMateOpenPreparedVault(`LOCAL_FIXTURE/${projectId}`);
    try {
      const snapshot = await vault.snapshot();
      const row = snapshot.downloads.find(row => row.id === otherId);
      return row && { status: row.status, hasPayload: row.bytes !== null };
    } finally {
      vault.close();
    }
  }, { projectId, otherId });
  assert.deepEqual(revoked, { status: 2, hasPayload: false });
  await page.screenshot({ path: join(evidence, 'downloads-reconciled-1440.png') });
  checks.push('reconnected owner could no longer read the deleted trip and local ciphertext was cleared');

  await btn('Remove download').click();
  const removal = page.getByRole('alertdialog');
  await removal.getByRole('button', { name: 'Cancel', exact: true }).click();
  await readBack.or(page.getByText('Offline access restricted', { exact: true })).first().waitFor();
  await btn('Remove download').click();
  await removal.getByRole('button', { name: 'Remove download', exact: true }).click();
  await readBack.or(page.getByText('Offline access restricted', { exact: true })).first().waitFor({ state: 'hidden' });
  await openPrepared(preparedTitle).waitFor();
  checks.push('storage controls reflected real usage, fit narrower viewports, and confirmed removal without changing the other download');
  assert.deepEqual(pageErrors, []);
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ browser: browser.version(), checks, failedReads, recoveryAttempts }, null, 2));
} catch (error) {
  if (page) {
    await page.screenshot({ path: join(evidence, 'failure.png') }).catch(() => {});
    await writeFile(join(evidence, 'failure.txt'), `${error.stack}\n${page.url()}\n${await page.locator('body').ariaSnapshot()}`);
  }
  throw error;
} finally {
  await browser?.close();
  await emulators.cleanup();
}
