import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, Timestamp, writeBatch, updateDoc } from 'firebase/firestore';
import { chromium } from 'playwright-core';
import { safeViewerItinerary } from '../../share-b10.mjs';

const [port, authPort, dbPort, evidence] = process.argv.slice(2);
const expiryMode = process.argv.includes('--expiry-view') ? 'view' : process.argv.includes('--expiry-list') ? 'list' : null;
const mixed = process.argv.includes('--mixed');
const revokeOwner = process.argv.includes('--revoke-owner');
const policyChange = process.argv.includes('--policy-change');
const accountSwitch = process.argv.includes('--account-switch');
assert.ok(!revokeOwner || mixed, 'owner revocation scenario requires both downloads');
assert.ok(!(accountSwitch && (mixed || policyChange || expiryMode)), 'account switch uses its own isolated scenario');
for (const value of [port, authPort, dbPort]) assert.match(value ?? '', /^\d{4,5}$/);
assert.ok(authPort !== '9099' && dbPort !== '8080', 'Use isolated emulators');
await mkdir(evidence, { recursive: true });
const projectId = 'demo-tripmate-foundation';
const email = 'owner@tripmate.test', password = 'TripMateFixtureOnly-2026';
const response = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password, returnSecureToken: true }),
});
assert.ok(response.ok);
const { localId: viewer } = await response.json();
let otherViewer;
if (accountSwitch) {
  const otherResponse = await fetch(`http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'member@tripmate.test', password, returnSecureToken: true }),
  });
  assert.ok(otherResponse.ok);
  otherViewer = (await otherResponse.json()).localId;
}
const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: Number(dbPort) } });
const trip = 'SharedOwnerTrip00001', view = 'SharedView0000000001', owner = 'synthetic-owner';
const owned = 'OwnedTrip00000000001', ownedTitle = 'Synthetic owner trip';
const source = { attribution: 'Original synthetic source', preparedDestinationFields: ['name'], preparedPlaceFields: ['name', 'address'] };
const catalog = { schema: 1, releaseId: 'fixture', synthetic: true, digest: 'a'.repeat(64), sources: { source },
  viewerSources: { source: { destination: true, place: true, address: true } } };
const meta = { ownerId: owner, state: 'OPEN', revision: 1, destinationId: 'demo', zone: 'Etc/UTC', startDay: null };
const destination = { name: 'Synthetic shared harbor', sourceId: 'source' };
const place = { sourceId: 'source', destinationId: 'demo', category: 'Culture', name: 'Synthetic Quay', address: '1 Fictional Lane' };
const projection = safeViewerItinerary(meta, { days: [{ stops: [{ placeId: 'quay', mode: 'UNSCHEDULED' }] }] }, catalog, destination, new Map([['quay', place]]));
assert.equal(projection.offlineAllowed, true);
const expiresAt = Date.now() + (expiryMode ? 30000 : 3600000);
await env.withSecurityRulesDisabled(async ctx => {
  const db = ctx.firestore(), batch = writeBatch(db);
  batch.set(doc(db, `members/${viewer}`), { enabled: true, profileId: 'mira' });
  batch.set(doc(db, `members/${owner}`), { enabled: true });
  if (otherViewer) batch.set(doc(db, `members/${otherViewer}`), { enabled: true, profileId: 'theo' });
  batch.set(doc(db, 'catalog/current'), catalog);
  batch.set(doc(db, `tripMeta/${trip}`), meta);
  batch.set(doc(db, `tripShareBindings/${view}`), { trip });
  batch.set(doc(db, `tripShareViews/${view}`), projection);
  batch.set(doc(db, `tripGrants/${view}/recipients/${viewer}`), { role: 'VIEW', state: 'ACTIVE', accessRevision: 1, expiresAt: Timestamp.fromMillis(expiresAt) });
  batch.set(doc(db, `users/${viewer}/sharedTripIndex/${view}`), { schema: 1 });
  if (mixed) {
    batch.set(doc(db, `tripMeta/${owned}`), { schema: 1, ownerId: viewer, title: ownedTitle, state: 'OPEN', revision: 1,
      planRevision: 1, destinationName: 'Synthetic destination', zone: 'Etc/UTC', startDay: null, createdAt: Timestamp.now() });
    batch.set(doc(db, `tripPlans/${owned}`), { schema: 2, tripId: owned, revision: 1,
      days: [{ id: `${owned}:d0`, label: 'Day one', stops: [] }], unscheduled: [] });
  }
  await batch.commit();
});
const checks = [], passphrase = 'shared offline synthetic passphrase';
let context, page;
try {
  async function launch() {
    context = await chromium.launchPersistentContext(join(evidence, 'browser-profile'), {
      executablePath: process.env.CHROME_EXECUTABLE,
      viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce',
    });
    await context.route(/^http:\/\/127\.0\.0\.1:(?:8080|9099)\//, async route => {
      const url = new URL(route.request().url());
      url.port = url.port === '8080' ? dbPort : authPort;
      await route.continue({ url: url.href });
    });
    [page] = context.pages();
    page.setDefaultTimeout(25000);
  }
  await launch();
  const button = name => page.getByRole('button', { name, exact: true }).first();
  const group = name => page.getByRole('group', { name: new RegExp(name) }).first();
  async function enable() {
    const placeholder = page.locator('flt-semantics-placeholder').first();
    await placeholder.or(button('Fixture owner')).or(button('Open prepared trips')).first().waitFor({ state: 'attached' });
    if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  }
  async function enterPassphrase(initial, value = passphrase) {
    for (const name of initial ? ['Offline passphrase', 'Confirm passphrase'] : ['Offline passphrase']) {
      await page.getByRole('textbox', { name, exact: true }).click();
      await page.keyboard.insertText(value);
    }
    await button(initial ? 'Continue' : 'Unlock').click();
  }
  await page.goto(`http://127.0.0.1:${port}/`);
  await enable();
  await button('Fixture owner').click();
  await button('Trips').waitFor();
  await page.evaluate(id => { location.hash = `#/trips/shared/${id}`; }, view);
  await button('Prepare shared trip offline').waitFor();
  assert.match(await page.locator('body').ariaSnapshot(), /Offline download not prepared/);
  await page.screenshot({ path: join(evidence, 'shared-not-prepared.png') });
  await button('Prepare shared trip offline').click();
  await enterPassphrase(true);
  await button('Refresh shared download').waitFor({ timeout: 40000 });
  const vaultState = (id = view) => page.evaluate(async id => {
    const vault = await window.tripMateOpenPreparedVault('LOCAL_FIXTURE/demo-tripmate-foundation');
    try {
      const row = (await vault.snapshot()).downloads.find(item => item.id === id);
      return row ? { status: row.status, hasBytes: row.bytes != null } : null;
    } finally { vault.close(); }
  }, id);
  assert.deepEqual(await vaultState(), { status: 0, hasBytes: true });
  await page.screenshot({ path: join(evidence, 'shared-online-saved.png') });
  await page.evaluate(() => { location.hash = '#/trips/offline'; });
  if (mixed) {
    await button(`Prepare ${ownedTitle} offline`).click();
    await enterPassphrase(false);
    await page.getByRole('button', { name: new RegExp(`^${ownedTitle} Available offline`) }).first().waitFor({ timeout: 40000 });
    assert.deepEqual(await vaultState(owned), { status: 0, hasBytes: true });
  }
  const offlineSwitch = page.getByRole('switch', { name: /Offline mode/ });
  await offlineSwitch.waitFor();
  await offlineSwitch.click();
  await enterPassphrase(false);
  await page.getByText('Offline mode is on. Prepared itineraries are read-only.', { exact: true }).or(group('Offline mode is on')).first().waitFor({ timeout: 40000 });
  await context.setOffline(true);
  const sharedRow = page.getByRole('button', { name: /^Synthetic shared harbor Available offline/ }).first();
  await sharedRow.waitFor();
  if (expiryMode) {
    if (expiryMode === 'view') {
      await sharedRow.click();
      await group('Synthetic shared harbor').waitFor();
    }
    assert.ok(expiresAt > Date.now(), 'grant must still be valid before waiting for expiry');
    await page.waitForTimeout(Math.max(0, expiresAt - Date.now() + 1200));
    const expected = expiryMode === 'view' ? 'Shared download expired or unavailable' : 'Download expired or invalid';
    let snapshot = '';
    for (let attempt = 0; attempt < 50; attempt++) {
      snapshot = await page.locator('body').ariaSnapshot();
      if (snapshot.includes(expected)) break;
      await page.waitForTimeout(200);
    }
    assert.ok(snapshot.includes(expected), `Expected expiry state: ${expected}`);
    assert.doesNotMatch(snapshot, /Synthetic shared harbor|Synthetic Quay/);
    await page.screenshot({ path: join(evidence, `shared-expired-${expiryMode}.png`) });
    checks.push(`an open ${expiryMode} hides shared content at the actual grant expiry while offline`);
  } else {
  await sharedRow.click();
  await group('Synthetic shared harbor').waitFor();
  assert.match(await page.locator('body').ariaSnapshot(), /Synthetic Quay/);
  await page.screenshot({ path: join(evidence, 'shared-offline.png') });
  checks.push('recipient prepares an eligible shared projection and opens it read-only offline');
  await context.close();
  await launch();
  await context.setOffline(true);
  const response = await page.goto(`http://127.0.0.1:${port}/`);
  assert.equal(response?.fromServiceWorker(), true, 'cold offline launch must use the cached shell');
  await enable();
  await button('Open prepared trips').click();
  await enterPassphrase(false, 'incorrect synthetic passphrase');
  await page.getByText('Enter the offline passphrase to open these downloads.', { exact: true }).or(group('Enter the offline passphrase')).first().waitFor();
  assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Synthetic shared harbor|Synthetic Quay/);
  await button('Open prepared trips').click();
  await enterPassphrase(false);
  await button('Trips').click();
  await button('Offline and downloads').click();
  const coldRow = page.getByRole('button', { name: /^Synthetic shared harbor Available offline/ }).first();
  await coldRow.waitFor();
  if (mixed) {
    await page.getByRole('button', { name: new RegExp(`^${ownedTitle} Available offline`) }).first().click();
    await group(ownedTitle).waitFor();
    await page.evaluate(() => { location.hash = '#/trips/offline'; });
    await coldRow.waitFor();
    checks.push('owner and shared downloads both survive a cold offline restart');
  }
  await coldRow.click();
  await group('Synthetic shared harbor').waitFor();
  assert.match(await page.locator('body').ariaSnapshot(), /Synthetic Quay/);
  await page.screenshot({ path: join(evidence, 'shared-cold-offline.png') });
  checks.push('a restarted browser opens the cached shell and shared itinerary without network access');
  await context.setOffline(false);
  // Reconnect and sign in after revocation; the ciphertext must be cleared.
  await button('Offline downloads').click();
  await page.getByRole('switch', { name: /Offline mode/ }).click();
  if (!accountSwitch) await env.withSecurityRulesDisabled(ctx => revokeOwner
    ? updateDoc(doc(ctx.firestore(), `tripMeta/${owned}`), { state: 'DELETION_PENDING' })
    : policyChange ? updateDoc(doc(ctx.firestore(), 'catalog/current'), { digest: 'b'.repeat(64) })
    : updateDoc(doc(ctx.firestore(), `tripGrants/${view}/recipients/${viewer}`), { state: 'REVOKED' }));
  await button(accountSwitch ? 'Fixture member' : 'Fixture owner').waitFor();
  await button(accountSwitch ? 'Fixture member' : 'Fixture owner').click();
  await button('Trips').waitFor();
  if (accountSwitch) {
    assert.equal(await vaultState(), null, 'switching accounts must clear the previous principal vault');
    await page.evaluate(id => { location.hash = `#/trips/shared/${id}`; }, view);
    await group('Shared access unavailable').waitFor({ timeout: 30000 });
    assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Synthetic shared harbor|Synthetic Quay/);
    checks.push('signing in as another member clears the prior vault and denies the old view');
  } else {
  await page.evaluate(() => { location.hash = '#/trips/offline'; });
  await group('Offline access restricted').waitFor({ timeout: 40000 });
  if (revokeOwner) {
    assert.deepEqual(await vaultState(owned), { status: 2, hasBytes: false });
    assert.deepEqual(await vaultState(), { status: 0, hasBytes: true });
    await page.getByRole('button', { name: /^Synthetic shared harbor Available offline/ }).first().waitFor();
    checks.push('deleting the owner trip preserves the separately authorized shared download');
  } else {
    assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Synthetic Quay/);
    assert.deepEqual(await vaultState(), { status: 2, hasBytes: false });
  }
  if (mixed && !revokeOwner) {
    assert.deepEqual(await vaultState(owned), { status: 0, hasBytes: true });
    await page.getByRole('button', { name: new RegExp(`^${ownedTitle} Available offline`) }).first().waitFor();
    checks.push('revoking the shared grant preserves the separate owner download');
  }
  checks.push(revokeOwner ? 'reconnecting after deletion suppresses the saved owner trip' : policyChange ? 'reconnecting after a policy change suppresses the stale shared itinerary' : 'reconnecting after revocation suppresses the saved shared itinerary');
  await group('Restricted download').getByRole('button', { name: 'Remove download', exact: true }).click();
  await button('Cancel').click();
  assert.deepEqual(await vaultState(revokeOwner ? owned : view), { status: 2, hasBytes: false });
  await group('Restricted download').getByRole('button', { name: 'Remove download', exact: true }).click();
  await page.screenshot({ path: join(evidence, 'shared-remove-confirm.png') });
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove download', exact: true }).click();
  await group('Offline access restricted').waitFor({ state: 'hidden' });
  assert.equal(await vaultState(revokeOwner ? owned : view), null);
  if (mixed) assert.deepEqual(await vaultState(revokeOwner ? view : owned), { status: 0, hasBytes: true });
  checks.push('removal can be canceled or confirmed and clears only the local record');
  }
  }
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({ checks }, null, 2));
} catch (error) {
  if (page) {
    await writeFile(join(evidence, 'error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
    await page.screenshot({ path: join(evidence, 'error.png') });
  }
  throw error;
} finally {
  await context?.close();
  await env.cleanup();
}
