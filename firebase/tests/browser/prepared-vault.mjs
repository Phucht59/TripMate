import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const [out] = process.argv.slice(2);
assert.ok(out, 'Provide an evidence directory');
await mkdir(out, { recursive: true });
const profile = join(out, 'browser-profile');
const origin = 'http://127.0.0.1:17426';
const modulePath = fileURLToPath(new URL('../../../app/web/afterglow/prepared-vault.js', import.meta.url));
const checks = [];
let context;

async function start() {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROME_EXECUTABLE,
    serviceWorkers: 'block',
    args: ['--disable-background-networking'],
  });
  const [page] = context.pages();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(`${origin}/**`, route => new URL(route.request().url()).pathname === '/prepared-vault.js'
    ? route.fulfill({ path: modulePath, contentType: 'text/javascript' })
    : route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Prepared vault checks</title>' }));
  await page.goto(origin);
  return { page, errors };
}

try {
  const first = await start();
  const stored = await first.page.evaluate(async () => {
    const { openPreparedVault } = await import('/prepared-vault.js');
    const vault = await openPreparedVault('LOCAL_FIXTURE/test-owner');
    const competing = await openPreparedVault('LOCAL_FIXTURE/test-owner');
    const environment = await openPreparedVault('LOCAL_FIXTURE/other-environment');
    const secret = 'checks use a synthetic offline passphrase only';
    const id = 'PreparedTrip00000001';
    const tag = 'f'.repeat(64);
    const purpose = `${tag}/trip/${id}`;
    const grantText = 'fixture owner authorization';
    const plan = 'Private fixture itinerary revision one';
    const rejected = async action => {
      try { await action(); } catch (error) { return error.message; }
      return null;
    };

    try {
      const empty = await vault.snapshot();
      const deniedWhileLocked = await rejected(() => vault.seal(purpose, plan));
      await vault.unlock(secret);
      const grant = await vault.seal(`${tag}/grant`, grantText);
      const sealed = await vault.seal(purpose, plan);
      const again = await vault.seal(purpose, plan);
      const failedAuthority = await vault.snapshot();
      await competing.unlock('a competing first setup cannot overwrite the admitted key');
      await vault.promote(empty.revision, id, tag, grant, sealed);
      const duplicate = await rejected(() => vault.promote(empty.revision, id, tag, grant, again));
      const current = await competing.snapshot();
      const wrongGrant = await competing.seal(`${tag}/grant`, grantText);
      const wrongKey = await rejected(() => competing.promote(current.revision, id, tag, wrongGrant, sealed));
      const tampered = sealed.slice();
      tampered[tampered.length - 1] ^= 1;
      const tamperError = (await rejected(() => vault.unseal(purpose, tampered))) !== null;
      const wrongScope = (await rejected(() => vault.unseal(`${tag}/grant`, sealed))) !== null;
      const saved = await vault.snapshot();
      const binary = new TextDecoder().decode(saved.downloads[0].bytes);
      return {
        deniedWhileLocked,
        duplicate,
        wrongKey,
        tamperError,
        wrongScope,
        samePlaintextDifferentCiphertext: sealed.some((byte, index) => byte !== again[index]),
        noWritesBeforePromotion: failedAuthority.grant === null && failedAuthority.downloads.length === 0,
        encryptedGrantBytes: saved.grant.bytes.length,
        encryptedPlanBytes: saved.downloads[0].bytes.length,
        planBytes: new TextEncoder().encode(plan).length,
        ciphertextOnly: !binary.includes(plan),
        exactRead: await vault.unseal(purpose, saved.downloads[0].bytes) === plan,
        environmentEmpty: (await environment.snapshot()).downloads.length === 0,
        byteIdenticalAfterFailedCommit: saved.downloads[0].bytes.every((byte, index) => byte === sealed[index]),
      };
    } finally {
      environment.close();
      competing.close();
      vault.close();
    }
  });
  assert.deepEqual(first.errors, []);
  assert.equal(stored.deniedWhileLocked, 'locked');
  assert.equal(stored.duplicate, 'changed');
  assert.equal(stored.wrongKey, 'changed');
  for (const result of ['tamperError', 'wrongScope', 'samePlaintextDifferentCiphertext', 'noWritesBeforePromotion', 'ciphertextOnly', 'exactRead', 'environmentEmpty', 'byteIdenticalAfterFailedCommit']) {
    assert.equal(stored[result], true, result);
  }
  assert.equal(stored.encryptedPlanBytes, stored.planBytes + 28);
  checks.push({ state: 'stored two encrypted envelopes atomically and denied stale promotion, corrupt ciphertext and scope changes', ...stored });
  await context.close();

  const cold = await start();
  const restored = await cold.page.evaluate(async () => {
    const { openPreparedVault } = await import('/prepared-vault.js');
    const reader = await openPreparedVault('LOCAL_FIXTURE/test-owner');
    const secondTab = await openPreparedVault('LOCAL_FIXTURE/test-owner');
    const rejected = async action => {
      try { await action(); } catch (error) { return error.message; }
      return null;
    };
    try {
      const saved = await reader.snapshot();
      const record = saved.downloads[0];
      const purpose = `${saved.grant.tag}/trip/${record.id}`;
      const wasLocked = await rejected(() => reader.unseal(purpose, record.bytes));
      const invalid = await rejected(() => reader.unlock('intentional incorrect test passphrase'));
      const unlockStart = performance.now();
      await reader.unlock('checks use a synthetic offline passphrase only');
      const unlockMs = performance.now() - unlockStart;
      const text = await reader.unseal(purpose, record.bytes);
      await secondTab.unlock('checks use a synthetic offline passphrase only');
      const wrongTag = await rejected(() => secondTab.remove('a'.repeat(64), record.id));
      await reader.mark(saved.grant.tag, record.id, record.bytes, 2);
      const denied = (await secondTab.snapshot()).downloads[0];
      const formerInstallation = reader.id;
      await reader.clear();
      const revokedHandle = await rejected(() => secondTab.snapshot());
      const empty = await reader.snapshot();
      return {
        wasLocked, invalid, wrongTag, revokedHandle, unlockMs,
        recovered: text === 'Private fixture itinerary revision one',
        restrictedDroppedBytes: denied.status === 2 && denied.bytes === null,
        clearedAndRotated: reader.id !== formerInstallation && empty.grant === null && empty.downloads.length === 0,
      };
    } finally {
      secondTab.close();
      reader.close();
    }
  });
  assert.deepEqual(cold.errors, []);
  assert.equal(restored.wasLocked, 'locked');
  assert.equal(restored.invalid, 'passphrase');
  assert.equal(restored.wrongTag, 'restricted');
  assert.equal(restored.revokedHandle, 'restricted');
  assert.equal(restored.recovered, true);
  assert.equal(restored.restrictedDroppedBytes, true);
  assert.equal(restored.clearedAndRotated, true);
  checks.push({ state: 'a new browser process required the correct passphrase, recovered the encrypted plan, and confirmed restriction and removal', ...restored });
  await writeFile(join(out, 'receipt.json'), JSON.stringify({ checks }, null, 2));
} finally {
  await context?.close();
}
