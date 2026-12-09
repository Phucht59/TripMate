import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

const [port, evidence, version] = process.argv.slice(2);
assert.match(port, /^\d{4,5}$/);
assert.ok(evidence);
assert.ok(['baseline', 'afterglow'].includes(version));
const origin = `http://127.0.0.1:${port}`;
await mkdir(evidence, { recursive: true });
const full = process.argv.includes('--workflows');
const coldOnly = process.argv.includes('--cold-only');
const longPageOnly = process.argv.includes('--long-page-only');
const engine = process.env.TRIPMATE_QA_BROWSER ?? 'chromium';
const browserType = { chromium, firefox, webkit }[engine];
assert.ok(browserType, `Unknown browser engine: ${engine}`);
const browser = await browserType.launch(engine === 'chromium' ? {
  executablePath: process.env.CHROME_EXECUTABLE,
  args: ['--disable-background-networking'],
} : {});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: 'block',
  reducedMotion: 'reduce',
  ...(process.argv.includes('--today-next-stop') ? { timezoneId: 'Asia/Singapore' } : {}),
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
const errors = [];
const diagnostics = [];
const responses = [];
const checkpoints = [];
let cleanupFollowingWindow;
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
  if (message.type() === 'error') diagnostics.push(message.text());
});
page.on('requestfailed', request => {
  const url = new URL(request.url());
  diagnostics.push(`${request.method()} ${url.origin}${url.pathname} ${request.failure()?.errorText}`);
});
page.on('response', response => {
  const url = new URL(response.url());
  responses.push({
    origin: url.origin,
    path: url.origin === origin ? url.pathname : undefined,
    status: response.status(),
    contentLength: Number(response.headers()['content-length'] || 0),
  });
});
const named = name => page.getByRole('button', { name, exact: true })
  .or(page.getByRole('tab', { name, exact: true }))
  .or(page.getByRole('menuitem', { name, exact: true })).first();
const quickCreate = named('Quick Create')
  .or(page.getByRole('group', { name: 'Quick Create', exact: true }).getByRole('button')).first();
const visibleCopy = name => page.getByText(name, { exact: true })
  .or(page.getByRole('group', { name: new RegExp(`^${name}`) }))
  .or(named(name)).first();
async function enter(name, text) {
  await page.getByRole('textbox', { name: new RegExp(`^${name}`) }).click();
  await page.keyboard.insertText(text);
  await page.keyboard.press('Tab');
}
async function paint() {
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function recordMotion(action) {
  if (engine !== 'chromium' || !process.argv.includes('--trace-motion')) return action();
  const cdp = await context.newCDPSession(page);
  const completed = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.start', {
    categories: 'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.frame',
    transferMode: 'ReturnAsStream',
  });
  try {
    await page.evaluate(() => performance.mark('tripmate-quick-create-start'));
    await action();
  } finally {
    await page.evaluate(() => performance.mark('tripmate-quick-create-end')).catch(() => {});
    await cdp.send('Tracing.end');
    const { stream } = await completed;
    const parts = [];
    try {
      for (;;) {
        const chunk = await cdp.send('IO.read', { handle: stream });
        parts.push(Buffer.from(chunk.data, chunk.base64Encoded ? 'base64' : 'utf8'));
        if (chunk.eof) break;
      }
      await writeFile(join(evidence, 'quick-create-trace.json'), Buffer.concat(parts));
    } finally {
      await cdp.send('IO.close', { handle: stream });
      await cdp.detach();
    }
  }
}
async function pixels(png) {
  return page.evaluate(async base64 => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, image.width, image.height).data;
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest)).join(',');
  }, png.toString('base64'));
}
async function enableSemantics(target = page) {
  const placeholder = target.locator('flt-semantics-placeholder').first();
  const semantics = target.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(semantics).first().waitFor({ state: 'attached' });
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await semantics.waitFor({ state: 'attached' });
}

try {
  const start = performance.now();
  await page.goto(origin);
  await enableSemantics();
  await named('Fixture owner').waitFor();
  checkpoints.push({ state: 'fixture sign-in available', elapsedMs: performance.now() - start });
  await page.screenshot({ path: join(evidence, 'login-1440.png') });
  if (process.argv.includes('--auth')) {
    await named('Sign in with email').click();
    await enter('Synthetic email', 'owner@tripmate.test');
    await enter('Password', 'invalid-fixture-password');
    await named('Sign in').click();
    await visibleCopy('The email or password is incorrect.').waitFor();
    await page.screenshot({ path: join(evidence, 'auth-invalid-1440.png') });
    assert.equal(await named('Account').count(), 0);
    await named('Hide email sign-in').click();
    checkpoints.push({ state: 'invalid email sign-in returns to the local login gate' });
  }
  const signIn = performance.now();
  await named(process.argv.includes('--first-trip') || process.argv.includes('--follow-smoke') ? 'Fixture member' : 'Fixture owner').click();
  await page.getByRole('button', { name: 'Refresh Today', disabled: false }).waitFor();
  checkpoints.push({ state: 'Today rendered', elapsedMs: performance.now() - signIn });
  await page.screenshot({ path: join(evidence, 'today-1440.png') });

  if (process.argv.includes('--trip-list-older-live')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const token = createHash('sha256').update(`${Date.now()}-${Math.random()}`).digest('hex').slice(0, 8);
    const ids = Array.from({ length: 24 }, (_, i) => `Qa${token}${String(i).padStart(10, '0')}`);
    const titles = ids.map((_, i) => `Page listener ${token} ${String(i).padStart(2, '0')}`);
    const createdAt = Date.now() + 86400000;
    const tripTargets = new Map();
    let tripTargetAdds = 0;
    let tripTargetRemoves = 0;
    let peakTripTargets = 0;
    const observeTripTargets = request => {
      const url = new URL(request.url());
      if (url.port !== '8080' || !url.pathname.includes('Firestore/Listen/channel') || request.method() !== 'POST') return;
      for (const [, value] of new URLSearchParams(request.postData() || '')) {
        let message;
        try { message = JSON.parse(value); } catch { continue; }
        const target = message.addTarget;
        const from = target?.query?.structuredQuery?.from ?? [];
        if (target && from.some(row => row.collectionId === 'tripMeta')) {
          tripTargets.set(target.targetId, true);
          tripTargetAdds++;
          peakTripTargets = Math.max(peakTripTargets, tripTargets.size);
        }
        if (message.removeTarget != null && tripTargets.delete(message.removeTarget)) tripTargetRemoves++;
      }
    };
    const waitForTripTargets = async expected => {
      for (let attempt = 0; attempt < 50 && tripTargets.size !== expected; attempt++) await page.waitForTimeout(100);
      assert.equal(tripTargets.size, expected, `expected ${expected} active trip-list targets`);
      return tripTargets.size;
    };
    let seeded = false;
    try {
      let ownerUid;
      let otherUid;
      await admin.withSecurityRulesDisabled(async c => {
        const db = c.firestore();
        ownerUid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        otherUid = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
        const batch = writeBatch(db);
        for (const [i, id] of ids.entries()) {
          assert.equal((await getDoc(doc(db, 'tripMeta', id))).exists(), false, 'test requires unused synthetic trip IDs');
          batch.set(doc(db, 'tripMeta', id), {
            ownerId: ownerUid,
            title: titles[i],
            state: 'OPEN',
            revision: 1,
            planRevision: 1,
            destinationId: 'singapore',
            destinationName: 'Singapore',
            zone: 'Asia/Singapore',
            startDay: Math.floor(Date.now() / 86400000) + 40,
            createdAt: Timestamp.fromMillis(createdAt - i * 1000),
            updatedAt: Timestamp.fromMillis(createdAt - i * 1000),
          });
        }
        await batch.commit();
      });
      seeded = true;

      page.on('request', observeTripTargets);
      await named('Trips').click();
      await page.waitForURL('**/#/trips');
      await page.mouse.move(700, 800);
      await page.mouse.wheel(0, 16000);
      await page.waitForTimeout(250);
      const more = named('More trips');
      await more.waitFor();
      const afterFirstPage = await waitForTripTargets(1);
      const olderTrip = page.getByRole('button', { name: new RegExp(`^${titles[23]}`) });
      assert.equal(await olderTrip.count(), 0, 'the last synthetic trip must start beyond the first page');
      await more.click();
      await page.waitForTimeout(500);
      await page.mouse.move(700, 800);
      await page.mouse.wheel(0, 16000);
      await olderTrip.waitFor({ timeout: 20000 });
      const afterSecondPage = await waitForTripTargets(2);
      await page.screenshot({ path: join(evidence, 'trip-older-page-loaded.png') });
      await page.waitForTimeout(700);

      await admin.withSecurityRulesDisabled(async c => {
        await updateDoc(doc(c.firestore(), 'tripMeta', ids[23]), { ownerId: otherUid });
      });
      await olderTrip.waitFor({ state: 'hidden', timeout: 20000 });
      await page.mouse.move(700, 800);
      await page.mouse.wheel(0, 16000);
      await more.waitFor({ timeout: 20000 });
      const afterChangedPage = await waitForTripTargets(1);
      await page.screenshot({ path: join(evidence, 'trip-older-page-reconciled.png') });
      await named('Today').click();
      const afterLeavingTrips = await waitForTripTargets(0);
      checkpoints.push({ state: 'a server change to a trip on the loaded second page removed the stale item and refreshed the first page without manual refresh', pageSize: 20, seededTrips: ids.length, tripListWatchTargets: { afterFirstPage, afterSecondPage, afterChangedPage, afterLeavingTrips, additions: tripTargetAdds, removals: tripTargetRemoves, peak: peakTripTargets } });
    } finally {
      try {
        if (seeded) await admin.withSecurityRulesDisabled(async c => {
          const batch = writeBatch(c.firestore());
          for (const id of ids) batch.delete(doc(c.firestore(), 'tripMeta', id));
          await batch.commit();
        });
      } finally { await admin.cleanup(); }
    }
  }

  if (process.argv.includes('--full-page-14-01')) {
    await page.evaluate(() => {
      localStorage.setItem('tripmate.afterglow.language.v1', 'vi');
      location.hash = '#/community';
    });
    await page.reload();
    await enableSemantics();
    const fixtureOwner = named('Fixture owner');
    const newStory = named('Viết bài mới');
    await fixtureOwner.or(newStory).first().waitFor();
    if (await fixtureOwner.count()) await fixtureOwner.click();
    await newStory.waitFor();
    await page.setViewportSize({ width: 1440, height: 1560 });
    await named('Đọc Planning a day by the river').waitFor({ timeout: 20000 });
    await paint();
    await page.screenshot({ path: join(evidence, 'full-page-14-01-community.png'), scale: 'css' });
    checkpoints.push({ state: 'frame 14.01 Vietnamese Community captured', viewport: { width: 1440, height: 1560 } });
  }

  if (process.argv.includes('--full-page-21-01')) {
    await page.evaluate(() => {
      localStorage.setItem('tripmate.afterglow.language.v1', 'vi');
      location.hash = '#/today';
    });
    await page.reload();
    await enableSemantics();
    const fixtureOwner = named('Fixture owner');
    const refreshToday = page.getByRole('button', { name: 'Làm mới Hôm nay', exact: true });
    await fixtureOwner.or(refreshToday).first().waitFor();
    if (await fixtureOwner.count()) await fixtureOwner.click();
    await refreshToday.waitFor();
    await page.setViewportSize({ width: 1440, height: 1211 });
    await named('Tài khoản').click();
    await page.getByText('Tài khoản và tùy chọn', { exact: true }).waitFor();
    await named('Chỉnh sửa hồ sơ').waitFor();
    await paint();
    await page.screenshot({ path: join(evidence, 'full-page-21-01-account.png'), scale: 'css' });
    checkpoints.push({ state: 'frame 21.01 Vietnamese account and preferences captured', viewport: { width: 1440, height: 1211 } });
    if (process.argv.includes('--account-settings-persistence')) {
      await named('Asia/Singapore').click();
      await named('Asia/Tokyo').click();
      await named('Ngày / Tháng / Năm').click();
      await named('Năm / Tháng / Ngày').click();
      const reduceMotion = page.getByRole('switch', { name: 'Giảm chuyển động' });
      const reminders = page.getByRole('switch', { name: 'Nhắc nhở chuyến đi' });
      assert.equal(await reduceMotion.isChecked(), false);
      assert.equal(await reminders.isChecked(), true);
      await reduceMotion.click();
      await reminders.click();
      assert.equal(await reduceMotion.isChecked(), true);
      assert.equal(await reminders.isChecked(), false);
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').waitFor();
      await named('Fixture owner').click();
      await page.waitForURL('**/#/account');
      await page.getByText('Tài khoản và tùy chọn', { exact: true }).waitFor();
      await named('Asia/Tokyo').waitFor();
      await named('Năm / Tháng / Ngày').waitFor();
      assert.equal(await page.getByRole('switch', { name: 'Giảm chuyển động' }).isChecked(), true);
      assert.equal(await page.getByRole('switch', { name: 'Nhắc nhở chuyến đi' }).isChecked(), false);
      checkpoints.push({ state: 'account timezone, date format and both switches persist through a browser reload' });

      await named('Chuyến đi').click();
      await named('Tạo chuyến đi').click();
      const tripTimezone = page.getByRole('button', { name: /^Múi giờ chuyến đi/i }).first();
      await tripTimezone.waitFor();
      assert.match(await tripTimezone.innerText(), /Asia\/Tokyo/);
      checkpoints.push({ state: 'saved account timezone is the default for new trip creation' });

      await named('Hủy').click();
      await named('Tài khoản').click();
      await named('Tiếng Việt').click();
      await named('English').click();
      await named('Trips').click();
      await named('New trip').click();
      await page.getByRole('switch', { name: /Set trip dates/ }).click();
      await named('Choose start date').click();
      const currentDate = await page.evaluate(() => {
        const now = new Date();
        return {
          day: now.getDate(),
          label: `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`,
        };
      });
      await page.getByRole('button', { name: new RegExp(`^${currentDate.day},`) }).click();
      await named('Select date').click();
      await page.getByRole('button', { name: currentDate.label, exact: true }).waitFor();
      checkpoints.push({ state: `selected date appears in saved year-month-day format (${currentDate.label})` });
      await named('Cancel').click();
      await named('Discard changes').click();
      await named('Account').click();

      await named('Asia/Tokyo').click();
      await named('Asia/Singapore').click();
      await named('Year / Month / Day').click();
      await named('Day / Month / Year').click();
      await page.getByRole('switch', { name: 'Reduce motion' }).click();
      await page.getByRole('switch', { name: 'Trip reminders' }).click();
    }
  }

  if (process.argv.includes('--full-page-08-01')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const ids = ['QaActiveTrip00000001', 'QaFutureTrip00000001', 'QaClosedTrip00000001'];
    try {
      await admin.withSecurityRulesDisabled(async c => {
        const db = c.firestore();
        const uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        const day = Math.floor(Date.now() / 86400000);
        const batch = writeBatch(db);
        for (const [i, id] of ids.entries()) {
          assert.equal((await getDoc(doc(db, 'tripMeta', id))).exists(), false);
          batch.set(doc(db, 'tripMeta', id), { ownerId: uid, title: ['Singapore City Break', 'Future Singapore trip', 'Past Singapore trip'][i], state: i === 2 ? 'CLOSED' : 'OPEN', revision: 1, planRevision: 1, destinationName: 'Singapore', destinationId: 'singapore', zone: 'Asia/Singapore', startDay: day + [-1, 12, -12][i], initialDayCount: 3, updatedAt: Timestamp.fromMillis(Date.now() - i * 1000), createdAt: Timestamp.fromMillis(Date.now() - i * 1000) });
          batch.set(doc(db, 'tripPlans', id), { revision: 1, days: [{id: 'd1', stops: []}, {id: 'd2', stops: []}, {id: 'd3', stops: []}], unscheduled: [] });
        }
        await batch.commit();
      });
    await page.evaluate(() => {
      localStorage.setItem('tripmate.afterglow.language.v1', 'vi');
      location.hash = '#/trips';
    });
    await page.reload();
    await enableSemantics();
    const fixtureOwner = named('Fixture owner');
    const newTrip = named('Tạo chuyến đi');
    await fixtureOwner.or(newTrip).first().waitFor();
    if (await fixtureOwner.count()) await fixtureOwner.click();
    await newTrip.waitFor();
    await page.setViewportSize({ width: 1440, height: 1371 });
    await named('Mở lịch trình').waitFor();
    await paint();
    await page.screenshot({ path: join(evidence, 'full-page-08-01-trips.png'), scale: 'css' });
    checkpoints.push({ state: 'frame 08.01 Vietnamese trips captured', viewport: { width: 1440, height: 1371 } });
    await admin.withSecurityRulesDisabled(async c => {
      const db = c.firestore();
      const batch = writeBatch(db);
      batch.update(doc(db, 'tripMeta', ids[0]), { revision: 2, planRevision: 2 });
      batch.update(doc(db, 'tripPlans', ids[0]), { revision: 2, days: [{id: 'd1', stops: []}] });
      await batch.commit();
    });
    await named('Mở lịch trình').waitFor({ state: 'hidden', timeout: 20000 });
    await page.getByRole('button', { name: /^Singapore City Break/ }).waitFor();
    if (process.argv.includes('--trip-list-reconnect')) {
      await context.setOffline(true);
      assert.equal(await page.evaluate(async () => {
        try { await fetch('http://127.0.0.1:8080/', { cache: 'no-store' }); return false; }
        catch { return true; }
      }), true, 'browser must be unable to reach the emulator while offline');
    }
    await admin.withSecurityRulesDisabled(async c => {
      const db = c.firestore();
      const other = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
      await updateDoc(doc(db, 'tripMeta', ids[0]), { ownerId: other });
    });
    if (process.argv.includes('--trip-list-reconnect')) await context.setOffline(false);
    await page.getByRole('button', { name: /^Singapore City Break/ }).waitFor({ state: 'hidden', timeout: 20000 });
    checkpoints.push({ state: process.argv.includes('--trip-list-reconnect') ? 'owner change while disconnected removes the trip after reconnection without manual refresh' : 'live itinerary revision removes elapsed active banner and owner change removes the trip without manual refresh' });
    } finally {
      await context.setOffline(false);
      await admin.withSecurityRulesDisabled(async c => { const batch = writeBatch(c.firestore()); for (const id of ids) { batch.delete(doc(c.firestore(), 'tripMeta', id)); batch.delete(doc(c.firestore(), 'tripPlans', id)); } await batch.commit(); });
      await admin.cleanup();
    }
  }

  if (process.argv.includes('--place-story-paging')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const ids = Array.from({ length: 12 }, (_, i) => `qa-place-page-${suffix}-${i}`);
    try {
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        const original = doc(db, 'posts', 'sandbox-singapore-river-plan', 'versions', 'v1');
        const originalData = (await getDoc(original)).data();
        const headerData = (await getDoc(doc(db, 'posts', 'sandbox-singapore-river-plan'))).data();
        assert.ok(originalData && headerData);
        try {
          await updateDoc(original, { attachment: { kind: 'place', id: 'stb-1001', version: '' } });
          const batch = writeBatch(db);
          for (const [i, id] of ids.entries()) {
            const title = `Paging fixture ${suffix} ${i}`;
            batch.set(doc(db, 'posts', id), { ...headerData, title, publishedAt: Timestamp.fromMillis(Date.now() + i * 1000), attachment: i === 11 ? { kind: 'place', id: 'stb-1001', version: '' } : null });
            batch.set(doc(db, 'posts', id, 'versions', 'v1'), { ...originalData, title, attachment: i === 11 ? { kind: 'place', id: 'stb-1001', version: '' } : null });
          }
          await batch.commit();
          await page.evaluate(() => { location.hash = '#/explore/place/stb-1001'; });
          await named('Add to trip').waitFor();
          await page.setViewportSize({ width: 1440, height: 1800 });
          const visible = named(`Paging fixture ${suffix} 11`);
          await visible.waitFor({ timeout: 20000 });
          await named('Load more stories').waitFor();
          await context.setOffline(true);
          await named('Load more stories').click();
          await named('Retry loading more stories').waitFor({ timeout: 25000 });
          await named('Retry story').waitFor({ timeout: 20000 });
          await context.setOffline(false);
          await named('Retry story').click();
          await visible.waitFor({ timeout: 20000 });
          await named('Retry loading more stories').click();
          await named('Planning a day by the river').waitFor({ timeout: 25000 });
          await visible.waitFor();
          await page.screenshot({ path: join(evidence, 'place-paging-recovered.png') });
          checkpoints.push({ state: 'place story pagination retains earlier content offline and retries the older page after reconnecting' });
        } finally {
          await context.setOffline(false);
          await setDoc(original, originalData);
          const cleanup = writeBatch(db);
          for (const id of ids) { cleanup.delete(doc(db, 'posts', id, 'versions', 'v1')); cleanup.delete(doc(db, 'posts', id)); }
          await cleanup.commit();
        }
      });
    } finally { await admin.cleanup(); }
  }

  if (process.argv.includes('--place-story-live')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    try {
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        const header = doc(db, 'posts', 'sandbox-singapore-river-plan');
        const version = doc(db, 'posts', 'sandbox-singapore-river-plan', 'versions', 'v1');
        const oldHeader = (await getDoc(header)).data();
        const oldVersion = (await getDoc(version)).data();
        assert.ok(oldHeader && oldVersion);
        try {
          await updateDoc(version, { attachment: { kind: 'place', id: 'stb-1001', version: '' } });
          await updateDoc(header, { attachment: { kind: 'place', id: 'stb-1001', version: '' } });
          await page.evaluate(() => { location.hash = '#/explore/place/stb-1001'; });
          await named('Add to trip').waitFor();
          await page.setViewportSize({ width: 1440, height: 1800 });
          const story = named('Planning a day by the river');
          await story.waitFor({ timeout: 20000 });
          await page.screenshot({ path: join(evidence, 'place-story-visible.png') });
          await updateDoc(header, { audience: 'private' });
          await page.getByRole('group', { name: 'Unavailable story sandbox-singapore-river-plan' }).waitFor({ timeout: 20000 });
          assert.equal(await story.count(), 0);
          checkpoints.push({ state: 'place story with exact attachment displays and is hidden after audience withdrawal' });
        } finally {
          await setDoc(header, oldHeader);
          await setDoc(version, oldVersion);
        }
      });
    } finally { await admin.cleanup(); }
  }

  if (process.argv.includes('--full-page-06-01')) {
    await page.evaluate(() => {
      localStorage.setItem('tripmate.afterglow.language.v1', 'vi');
      location.hash = '#/explore/place/stb-1001';
    });
    await page.reload();
    await enableSemantics();
    const fixtureOwner = named('Fixture owner');
    const add = named('Thêm vào chuyến đi');
    await fixtureOwner.or(add).first().waitFor();
    if (await fixtureOwner.count()) await fixtureOwner.click();
    await add.waitFor();
    await page.setViewportSize({ width: 1440, height: 1660 });
    await named('Xem cẩm nang').waitFor();
    await named('Xem địa điểm').waitFor();
    await paint();
    await page.screenshot({ path: join(evidence, 'full-page-06-01-gallery.png'), scale: 'css' });
    checkpoints.push({ state: 'frame 06.01 Vietnamese place captured', viewport: { width: 1440, height: 1660 } });
  }

  if (process.argv.includes('--full-page-05-01')) {
    await page.evaluate(() => {
      localStorage.setItem('tripmate.afterglow.language.v1', 'vi');
      location.hash = '#/explore/destination/singapore';
    });
    await page.reload();
    await enableSemantics();
    const fixtureOwner = named('Fixture owner');
    const plan = named('Lên lịch đi Singapore');
    await fixtureOwner.or(plan).first().waitFor();
    if (await fixtureOwner.count()) await fixtureOwner.click();
    await plan.waitFor();
    await page.setViewportSize({ width: 1440, height: 2003 });
    await named('Planning a day by the river').waitFor();
    await paint();
    await page.screenshot({ path: join(evidence, 'full-page-05-01-singapore.png'), scale: 'css' });
    checkpoints.push({ state: 'frame 05.01 Vietnamese destination captured', viewport: { width: 1440, height: 2003 } });
  }

  if (process.argv.includes('--full-page-03-01')) {
    await page.evaluate(() => {
      localStorage.setItem('tripmate.afterglow.language.v1', 'vi');
      location.hash = '#/explore';
    });
    await page.reload();
    await enableSemantics();
    const fixtureOwner = named('Fixture owner');
    const exploreDestination = named('Khám phá Singapore');
    await fixtureOwner.or(exploreDestination).first().waitFor();
    if (await fixtureOwner.count()) await fixtureOwner.click();
    await exploreDestination.waitFor();
    await page.setViewportSize({ width: 1440, height: 2084 });
    await named('Planning a day by the river').waitFor();
    await paint();
    await page.screenshot({ path: join(evidence, 'full-page-03-01-explore.png'), scale: 'css' });
    checkpoints.push({ state: 'frame 03.01 Vietnamese Explore captured', viewport: { width: 1440, height: 2084 } });
  }

  if (process.argv.includes('--story-unload')) {
    const title = `Story unload QA ${Date.now()}`;
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    let draftUid;
    let attemptedSave = false;
    try {
      await page.reload();
      await enableSemantics();
      await named('Fixture other').click();
      await page.getByRole('button', { name: 'Refresh Today', disabled: false }).waitFor();
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        draftUid = (await getDoc(doc(db, 'shareRecipients', 'jun'))).data().uid;
        assert.equal((await getDoc(doc(db, 'users', draftUid, 'storyDrafts', 'current'))).exists(), false, 'test requires an unused fixture story draft');
      });
      const openStory = async () => {
        await named('Community').click();
        await named('New story').click();
        await page.getByRole('button', { name: 'Save draft', exact: true, disabled: false }).waitFor();
      };
      await openStory();
      await enter('Post title', title);
      await enter('Travel story', 'Synthetic story retained after a canceled reload.');
      const requested = page.waitForEvent('dialog', { timeout: 10000 });
      const reload = page.reload({ waitUntil: 'commit', timeout: 10000 }).catch(() => null);
      const prompt = await requested;
      assert.equal(prompt.type(), 'beforeunload');
      await prompt.dismiss();
      await reload;
      await page.getByRole('textbox', { name: /^Post title/ }).waitFor();
      await named('Preview for members').click();
      await page.getByRole('group', { name: new RegExp(`^Jun Lark ${title}`) }).waitFor();
      await named('Back to draft').click();
      attemptedSave = true;
      await named('Save draft').click();
      await visibleCopy('Private draft saved.').waitFor();
      let warned = false;
      const onDialog = dialog => { warned = true; return dialog.dismiss(); };
      page.on('dialog', onDialog);
      try {
        await page.reload({ waitUntil: 'commit', timeout: 15000 });
        await enableSemantics();
        await named('Fixture other').click();
        await named('New story').waitFor();
        assert.equal(warned, false, 'a saved story should reload without an unsaved warning');
      } finally { page.off('dialog', onDialog); }
      await openStory();
      await named('Restore saved draft').click();
      await named('Open draft').click();
      await visibleCopy('Saved draft opened.').waitFor();
      await named('Preview for members').click();
      await page.getByRole('group', { name: new RegExp(`^Jun Lark ${title}`) }).waitFor();
      await named('Back to draft').click();
      await named('Discard saved draft').click();
      await named('Discard saved copy').click();
      await visibleCopy('Saved copy discarded.').waitFor();
      await named('Cancel draft').click();
      await named('Close editor').click();
      await page.getByRole('textbox', { name: /^Post title/ }).waitFor({ state: 'hidden' });
      checkpoints.push({ state: 'unsaved story reload prompts and can be canceled; a confirmed saved story reloads without warning and restores' });
    } finally {
      try {
        if (attemptedSave && draftUid) await admin.withSecurityRulesDisabled(async adminContext => {
          const db = adminContext.firestore();
          const reference = doc(db, 'users', draftUid, 'storyDrafts', 'current');
          const data = (await getDoc(reference)).data();
          if (data && ((data.draft == null && data.revision === 2) || data.draft?.title === title)) {
            await deleteDoc(reference);
          }
        });
      } finally { await admin.cleanup(); }
    }
  }

  if (process.argv.includes('--guide-dirty')) {
    const draftTitle = `Guide draft QA ${Date.now()}`;
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    let draftUid;
    let attemptedSave = false;
    try {
      await page.reload();
      await enableSemantics();
      await named('Fixture other').click();
      await page.getByRole('button', { name: 'Refresh Today', disabled: false }).waitFor();
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        draftUid = (await getDoc(doc(db, 'shareRecipients', 'jun'))).data().uid;
        assert.equal((await getDoc(doc(db, 'users', draftUid, 'guideDrafts', 'current'))).exists(), false, 'test requires an unused fixture guide draft');
      });
      const openGuide = async () => { await quickCreate.click(); await named('Travel tip').click(); };
      await openGuide();
      await enter('Guide title', 'Unsaved guide to retain');
      await enter('Guide description', 'Temporary unsaved guide.');
      if (process.argv.includes('--guide-unload')) {
        const requested = page.waitForEvent('dialog', { timeout: 10000 });
        const reload = page.reload({ waitUntil: 'commit', timeout: 10000 }).catch(() => null);
        const prompt = await requested;
        assert.equal(prompt.type(), 'beforeunload');
        await prompt.dismiss();
        await reload;
        await page.getByRole('textbox', { name: /^Guide title/ }).waitFor();
      }
      await named('Close').click();
      const dialog = page.getByRole('alertdialog');
      await dialog.getByText('Discard guide changes?', { exact: true }).waitFor();
      await dialog.getByRole('button', { name: 'Keep editing', exact: true }).click();
      await named('Add a place').click();
      await named('Gardens by the Bay').last().click();
      await named('Review guide').click();
      await visibleCopy('Review guide v1').waitFor();
      await visibleCopy('Unsaved guide to retain · Singapore').waitFor();
      await named('Close').click();
      await dialog.getByRole('button', { name: 'Discard changes', exact: true }).click();
      await page.getByRole('textbox', { name: /^Guide title/ }).waitFor({ state: 'hidden', timeout: 20000 });

      await openGuide();
      await enter('Guide title', draftTitle);
      await enter('Guide description', 'Synthetic private draft for close recovery.');
      await named('Add a place').click();
      await named('Gardens by the Bay').last().click();
      attemptedSave = true;
      await named('Save private draft').click();
      await visibleCopy('Private guide draft saved.').waitFor();
      if (process.argv.includes('--guide-unload')) {
        let warned = false;
        const onDialog = dialog => { warned = true; return dialog.dismiss(); };
        page.on('dialog', onDialog);
        try {
          await page.reload({ waitUntil: 'commit', timeout: 15000 });
          await enableSemantics();
          await named('Fixture other').click();
          await page.getByRole('button', { name: 'Refresh Today', disabled: false }).waitFor();
          assert.equal(warned, false, 'a confirmed saved guide should reload without an unsaved warning');
        } finally { page.off('dialog', onDialog); }
        await openGuide();
        checkpoints.push({ state: 'unsaved guide reload prompts and can be canceled; a confirmed saved draft reloads without warning and reopens' });
      }
      const field = page.getByRole('textbox', { name: /^Guide title/ });
      await field.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText(`${draftTitle} edited`);
      await page.keyboard.press('Tab');
      await named('Close').click();
      await dialog.getByText('Your unsaved changes will be lost. The saved private draft remains.', { exact: true }).waitFor();
      await dialog.getByRole('button', { name: 'Discard changes', exact: true }).click();
      await openGuide();
      await named('Review guide').click();
      await visibleCopy(`${draftTitle} · Singapore`).waitFor();
      await named('Back to draft').click();
      await named('Remove saved draft').click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Continue', exact: true }).click();
      await visibleCopy('Saved draft removed.').waitFor();
      await named('Close').click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes', exact: true }).click();
      await page.getByRole('textbox', { name: /^Guide title/ }).waitFor({ state: 'hidden' });
      checkpoints.push({ state: 'guide close keeps edits on cancel, cancels a reviewed draft before leaving, and preserves a confirmed saved draft after discarding later edits' });
    } finally {
      try {
        if (attemptedSave && draftUid) await admin.withSecurityRulesDisabled(async adminContext => {
          const db = adminContext.firestore();
          const reference = doc(db, 'users', draftUid, 'guideDrafts', 'current');
          const snapshot = await getDoc(reference);
          const data = snapshot.data();
          if (data && ((data.draft == null && data.revision === 2) || data.draft?.title === draftTitle)) {
            await deleteDoc(reference);
          }
        });
      } finally { await admin.cleanup(); }
    }
  }

  if (process.argv.includes('--guide-session-change')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    try {
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        const uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        assert.equal((await getDoc(doc(db, 'users', uid, 'guideDrafts', 'current'))).exists(), false, 'test requires no existing guide draft');
      });
      await quickCreate.click();
      await named('Travel tip').click();
      await enter('Guide title', 'Private prior account guide');
      await enter('Guide description', 'Private prior account draft text.');
      await page.evaluate(async () => {
        const app = window.firebase_core.getApps().find(candidate => window.firebase_auth.getAuth(candidate).currentUser);
        if (!app) throw new Error('Expected signed-in fixture owner');
        await window.firebase_auth.signOut(window.firebase_auth.getAuth(app));
      });
      await named('Fixture other').waitFor({ timeout: 20000 });
      assert.equal(await page.getByRole('textbox', { name: /^Guide title/ }).count(), 0);
      assert.equal(await page.getByText('Private prior account guide', { exact: true }).count(), 0);
      await named('Fixture other').click();
      await page.getByRole('button', { name: 'Refresh Today', disabled: false }).waitFor({ timeout: 20000 });
      assert.equal(await page.getByRole('textbox', { name: /^Guide title/ }).count(), 0);
      checkpoints.push({ state: 'signing out closes the old guide draft and a different account does not inherit its editor' });
    } finally { await admin.cleanup(); }
  }

  if (process.argv.includes('--profile-guides-paging')) {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const ids = Array.from({ length: 13 }, (_, i) => `qa-profile-guide-${suffix}-${i}`);
    const otherId = `qa-profile-guide-other-${suffix}`;
    const title = i => `Synthetic paged guide ${suffix} ${i}`;
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    let seeded = false;
    try {
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        const releaseId = (await getDoc(doc(db, 'catalog/current'))).data().releaseId;
        const batch = writeBatch(db);
        for (let i = 0; i < ids.length; i++) {
          batch.set(doc(db, 'posts', ids[i]), {
            title: title(i), authorId: 'mira', authorName: 'Mira Vale', releaseId,
            publishedAt: Timestamp.fromMillis(Date.now() + i * 1000), status: 'published',
            audience: 'members', synthetic: true, version: 'v1', publicationKind: 'guide',
          });
        }
        batch.set(doc(db, 'posts', otherId), {
          title: `Other author guide ${suffix}`, authorId: 'jun', authorName: 'Jun Lark', releaseId,
          publishedAt: Timestamp.fromMillis(Date.now() + 30000), status: 'published',
          audience: 'members', synthetic: true, version: 'v1', publicationKind: 'guide',
        });
        await batch.commit();
        seeded = true;
      });
      await page.evaluate(() => { location.hash = '#/community/profile/mira?tab=guides'; });
      await named(title(12)).waitFor({ timeout: 20000 });
      assert.equal(await named(`Other author guide ${suffix}`).count(), 0);
      assert.equal(await named(title(0)).count(), 0);
      await page.mouse.move(1100, 700);
      for (let i = 0; i < 12 && !await named('Load more guides').isVisible(); i++) {
        await page.mouse.wheel(0, 650);
        await page.waitForTimeout(150);
      }
      await named('Load more guides').click();
      for (let i = 0; i < 12 && !await named(title(0)).isVisible(); i++) {
        await page.mouse.wheel(0, 650);
        await page.waitForTimeout(150);
      }
      await named(title(0)).waitFor({ timeout: 20000 });
      assert.equal(await named(`Other author guide ${suffix}`).count(), 0);
      await page.screenshot({ path: join(evidence, 'profile-guides-second-page.png') });
      checkpoints.push({ state: '13 synthetic author guides span two pages without including a different author' });
    } finally {
      try {
        if (seeded) await admin.withSecurityRulesDisabled(async adminContext => {
          const db = adminContext.firestore();
          const batch = writeBatch(db);
          for (const id of [...ids, otherId]) batch.delete(doc(db, 'posts', id));
          await batch.commit();
        });
      } finally { await admin.cleanup(); }
    }
  }

  if (process.argv.includes('--profile-guides')) {
    const title = `Profile guide QA ${Date.now()}`;
    let published = false;
    let postUrl;
    let memberContext;
    let existingGuideTitles = [];
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    try {
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        const uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        assert.equal((await getDoc(doc(db, 'users', uid, 'guideDrafts', 'current'))).exists(), false, 'test requires no existing guide draft');
        const current = await getDocs(query(collection(db, 'posts'), where('authorId', '==', 'mira'), where('publicationKind', '==', 'guide'), where('status', '==', 'published')));
        existingGuideTitles = current.docs.map(row => row.data().title);
      });
      await quickCreate.click();
      await named('Travel tip').click();
      await enter('Guide title', title);
      await enter('Guide description', 'Synthetic guide for testing an author profile.');
      await named('Add a place').click();
      await named('Gardens by the Bay').last().click();
      await named('Review guide').click();
      await visibleCopy('Review guide v1').waitFor();
      await named('Publish guide').click();
      await page.getByRole('textbox', { name: /^Guide title/ }).waitFor({ state: 'hidden', timeout: 20000 });
      published = true;
      await page.evaluate(() => { location.hash = '#/community/profile/mira?tab=guides'; });
      await page.getByRole('checkbox', { name: 'Guides', exact: true }).waitFor();
      await named(title).waitFor({ timeout: 20000 });
      await page.getByRole('button', { name: 'Refresh profile', exact: true }).click();
      await named(title).waitFor({ timeout: 20000 });
      await page.screenshot({ path: join(evidence, 'profile-guide-owner.png') });
      await named(title).click();
      await page.waitForURL('**/#/community/post/*');
      postUrl = page.url();

      memberContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
      const member = await memberContext.newPage();
      await member.goto(`${origin}/#/community/profile/mira?tab=guides`);
      await enableSemantics(member);
      await member.getByRole('button', { name: 'Fixture member', exact: true }).click();
      await member.getByRole('button', { name: title, exact: true }).waitFor({ timeout: 20000 });
      await member.evaluate(() => { location.hash = '#/community/profile/theo?tab=guides'; });
      await member.getByText('No published guides yet', { exact: true }).waitFor();
      assert.equal(await member.getByRole('button', { name: title, exact: true }).count(), 0);
      await member.evaluate(() => { location.hash = '#/community/profile/mira?tab=guides'; });
      await member.getByRole('button', { name: title, exact: true }).waitFor({ timeout: 20000 });
      await page.getByRole('button', { name: 'Manage post', exact: true }).click();
      await page.getByRole('button', { name: 'Unpublish guide', exact: true }).click();
      const confirmation = page.getByRole('alertdialog');
      await confirmation.getByRole('button', { name: 'Unpublish guide', exact: true }).click();
      for (let attempt = 0; attempt < 3; attempt++) {
        try { await confirmation.waitFor({ state: 'hidden', timeout: 14000 }); break; }
        catch (error) {
          const retry = confirmation.getByRole('button', { name: 'Check same request', exact: true });
          if (!await retry.isVisible()) throw error;
          await retry.click();
        }
      }
      await confirmation.waitFor({ state: 'hidden', timeout: 15000 });
      published = false;
      const postId = new URL(postUrl).hash.split('/').at(-1);
      try {
        await member.getByRole('group', { name: `Unavailable story ${postId}` }).waitFor({ timeout: 20000 });
      } catch (error) {
        await writeFile(join(evidence, 'profile-guides-member-error.txt'), `${member.url()}\n${await member.locator('body').ariaSnapshot()}`);
        throw error;
      }
      assert.equal(await member.getByRole('button', { name: title, exact: true }).count(), 0);
      await member.reload();
      await enableSemantics(member);
      await member.getByRole('button', { name: 'Fixture member', exact: true }).click();
      if (existingGuideTitles.length === 0) {
        await member.getByText('No published guides yet', { exact: true }).waitFor({ timeout: 20000 });
      } else {
        await member.getByRole('button', { name: existingGuideTitles[0], exact: true }).waitFor({ timeout: 20000 });
      }
      await member.getByRole('button', { name: title, exact: true }).waitFor({ state: 'hidden', timeout: 20000 });
      checkpoints.push({ state: 'authored guide appears on its owner profile for another member, is absent on another profile, and disappears live and after reload when unpublished' });
    } finally {
      await memberContext?.close();
      await admin.cleanup();
      if (published) {
        await writeFile(join(evidence, 'guide-cleanup-needed.txt'), `Synthetic guide: ${title}\nPost page: ${postUrl ?? 'not captured'}\n`);
      }
    }
  }

  if (process.argv.includes('--community-vi')) {
    let vietnamese = false;
    try {
      await named('Account').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      vietnamese = true;
      await named('Đóng').click();
      await named('Cộng đồng').click();
      await named('Viết bài mới').waitFor();
      await page.getByRole('checkbox', { name: 'Dành cho bạn', exact: true }).waitFor();
      await page.getByRole('checkbox', { name: 'Đang theo dõi', exact: true }).click();
      await page.screenshot({ path: join(evidence, 'community-vi.png') });
      await page.evaluate(() => { location.hash = '#/community/profile/mira'; });
      await page.getByRole('button', { name: 'Chỉnh sửa hồ sơ', exact: true }).waitFor();
      await page.getByRole('checkbox', { name: 'Bài viết', exact: true }).waitFor();
      await page.getByRole('checkbox', { name: 'Bài viết đã lưu', exact: true }).click();
      await page.screenshot({ path: join(evidence, 'profile-saved-vi.png') });
      await page.evaluate(() => { location.hash = '#/community/profile/theo'; });
      await page.getByRole('button', { name: 'Theo dõi', exact: true })
        .or(page.getByRole('button', { name: 'Bỏ theo dõi', exact: true })).first().waitFor();
      checkpoints.push({ state: 'Vietnamese Community filters, own profile tabs and follow controls render and navigate' });
    } finally {
      if (vietnamese) {
        await named('Tài khoản').click();
        await named('Tiếng Việt').click();
        await named('English').click();
        await named('Close').click();
      }
    }
  }

  if (process.argv.includes('--profile-page')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    let original, directory;
    try {
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        original = (await getDoc(doc(db, 'profiles', 'jun'))).data();
        directory = (await getDoc(doc(db, 'recipientDirectory', 'jun'))).data();
        assert.equal(original.status, 'active');
      });
      await page.reload();
      await enableSemantics();
      await named('Fixture other').click();
      await named('Account').click();
      await named('Edit profile').click();
      await page.waitForURL('**/#/community/profile/edit');
      await page.getByRole('textbox', { name: /^Display name/ }).waitFor();
      for (const width of [1024, 1280, 1440, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({ path: join(evidence, `profile-edit-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      const replace = async (label, value) => {
        await page.getByRole('textbox', { name: new RegExp(`^${label}`) }).click();
        await page.keyboard.press('Control+A');
        await page.keyboard.insertText(value);
        await page.keyboard.press('Tab');
      };
      const editedName = `Profile QA ${Date.now()}`;
      const editedBio = 'Synthetic profile change for the desktop flow.';
      await replace('Display name', editedName);
      await replace('Bio', editedBio);
      await page.evaluate(() => history.back());
      await visibleCopy('Discard profile changes?').waitFor();
      await named('Keep editing').click();
      await page.getByRole('textbox', { name: /^Display name/ }).waitFor();
      await named('Today').click();
      await visibleCopy('Discard profile changes?').waitFor();
      await named('Keep editing').click();
      await page.waitForURL('**/#/community/profile/edit');
      const unloadDialog = page.waitForEvent('dialog', { timeout: 10000 });
      const reload = page.reload({ timeout: 10000 }).catch(() => null);
      const warning = await unloadDialog;
      assert.equal(warning.type(), 'beforeunload');
      await warning.dismiss();
      await reload;
      await page.getByRole('textbox', { name: /^Display name/ }).waitFor();
      await named('Account').click();
      await named('Sign out and switch').click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Sign out', exact: true }).click();
      await visibleCopy('Discard profile changes?').waitFor();
      await named('Keep editing').click();
      await named('Close').click();
      await page.getByRole('textbox', { name: /^Display name/ }).waitFor();
      assert.match(await page.locator('body').ariaSnapshot(), new RegExp(editedName));
      await named('Account').click();
      await named('Sign out and switch').click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Sign out', exact: true }).click();
      await visibleCopy('Discard profile changes?').waitFor();
      await named('Discard changes').click();
      await named('Fixture other').waitFor();
      await named('Fixture other').click();
      await named('Account').click();
      await named('Edit profile').click();
      await page.getByRole('textbox', { name: /^Display name/ }).waitFor();
      await replace('Display name', editedName);
      await replace('Bio', editedBio);
      await named('Cancel').click();
      await visibleCopy('Discard profile changes?').waitFor();
      await named('Keep editing').click();
      await page.getByRole('textbox', { name: /^Display name/ }).waitFor();
      await named('Cancel').click();
      await named('Discard changes').click();
      await page.waitForURL(url => !url.hash.includes('/profile/edit'));
      await admin.withSecurityRulesDisabled(async context => {
        assert.equal((await getDoc(doc(context.firestore(), 'profiles', 'jun'))).data().name, original.name);
      });
      await named('Account').click();
      await named('Edit profile').click();
      await page.waitForURL('**/#/community/profile/edit');
      await replace('Display name', editedName);
      await replace('Bio', editedBio);
      await named('Choose cover photo').click();
      await page.screenshot({ path: join(evidence, 'profile-cover-chooser.png') });
      await page.getByRole('button', { name: /Marina Bay, Singapore/ }).click();
      await named('Choose avatar').click();
      await page.screenshot({ path: join(evidence, 'profile-avatar-chooser.png') });
      await page.getByRole('button', { name: /Supertree Grove, Singapore/ }).click();
      await page.screenshot({ path: join(evidence, 'profile-edit-changes.png') });
      await named('Save profile').click();
      await page.waitForURL(url => !url.hash.includes('/profile/edit'));
      await page.reload();
      await enableSemantics();
      await named('Fixture other').click();
      await named('Account').click();
      await page.waitForFunction(name => document.body.innerText.includes(name) || Array.from(document.querySelectorAll('flt-semantics')).some(node => (node.getAttribute('aria-label') || '').includes(name)), editedName);
      await page.getByRole('img', { name: /Marina Bay, Singapore/ }).waitFor();
      await page.getByRole('img', { name: /Supertree Grove, Singapore/ }).waitFor();
      await page.screenshot({ path: join(evidence, 'profile-edit-saved.png') });
      await named('Sign out and switch').click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Sign out', exact: true }).click();
      await named('Fixture other').waitFor();
      checkpoints.push({ state: 'desktop profile editor keeps a draft after back, navigation, reload and rejected sign-out; confirmed discard signs out, and later changes save and reload' });
    } finally {
      if (original) await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const restored = {};
        for (const key of ['name', 'bio', 'coverAsset', 'avatarAsset']) restored[key] = Object.hasOwn(original, key) ? original[key] : deleteField();
        await updateDoc(doc(db, 'profiles', 'jun'), restored);
        if (directory) await updateDoc(doc(db, 'recipientDirectory', 'jun'), {
          name: directory.name,
          lookupName: Object.hasOwn(directory, 'lookupName') ? directory.lookupName : deleteField(),
        });
      });
      await admin.cleanup();
    }
  }

  if (process.argv.includes('--profile-conflict')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const other = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    let original, directory;
    const second = await other.newPage();
    second.setDefaultTimeout(15000);
    const button = (target, name) => target.getByRole('button', { name, exact: true }).first();
    const replace = async (target, label, value) => {
      await target.getByRole('textbox', { name: new RegExp(`^${label}`) }).click();
      await target.keyboard.press('Control+A');
      await target.keyboard.insertText(value);
      await target.keyboard.press('Tab');
    };
    const openEditor = async target => {
      await button(target, 'Account').click();
      await button(target, 'Edit profile').click();
      await target.waitForURL('**/#/community/profile/edit');
      await target.getByRole('textbox', { name: /^Display name/ }).waitFor();
    };
    try {
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        original = (await getDoc(doc(db, 'profiles', 'jun'))).data();
        directory = (await getDoc(doc(db, 'recipientDirectory', 'jun'))).data();
        assert.equal(original.status, 'active');
        assert.equal(directory.name, original.name);
        assert.equal(directory.lookupName, original.name.toLowerCase());
      });
      await page.reload();
      await enableSemantics();
      await named('Fixture other').click();
      await openEditor(page);
      await second.goto(origin);
      await enableSemantics(second);
      await button(second, 'Fixture other').click();
      await openEditor(second);
      const stamp = Date.now();
      const mergedName = `Profile merge ${stamp}`;
      const mergedBio = `Concurrent bio ${stamp}`;
      await replace(page, 'Bio', mergedBio);
      await replace(second, 'Display name', mergedName);
      await button(page, 'Save profile').click();
      await page.waitForURL(url => !url.hash.includes('/profile/edit'));
      await button(second, 'Save profile').click();
      await second.waitForURL(url => !url.hash.includes('/profile/edit'));
      await admin.withSecurityRulesDisabled(async context => {
        const current = (await getDoc(doc(context.firestore(), 'profiles', 'jun'))).data();
        assert.equal(current.name, mergedName);
        assert.equal(current.bio, mergedBio);
      });
      await openEditor(page);
      await openEditor(second);
      const winningName = `Profile winner ${stamp}`;
      const losingName = `Profile draft ${stamp}`;
      const winningBio = `Newer bio ${stamp}`;
      await replace(page, 'Display name', winningName);
      await replace(page, 'Bio', winningBio);
      await replace(second, 'Display name', losingName);
      await button(page, 'Save profile').click();
      await page.waitForURL(url => !url.hash.includes('/profile/edit'));
      await button(second, 'Save profile').click();
      await second.getByText('This profile changed elsewhere. Review the latest profile before saving your draft.').first().waitFor();
      assert.match(await second.locator('body').ariaSnapshot(), new RegExp(losingName));
      await second.screenshot({ path: join(evidence, 'profile-conflict.png') });
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const current = (await getDoc(doc(db, 'profiles', 'jun'))).data();
        const entry = (await getDoc(doc(db, 'recipientDirectory', 'jun'))).data();
        assert.equal(current.name, winningName);
        assert.equal(current.bio, winningBio);
        assert.equal(entry.name, winningName);
        assert.equal(entry.lookupName, winningName.toLowerCase());
      });
      if (process.argv.includes('--profile-conflict-offline')) {
        try {
          await other.setOffline(true);
          await button(second, 'Review latest profile').click();
          await second.getByText('Could not load the latest profile. Check your connection and try again.').first().waitFor({ timeout: 12000 });
          assert.match(await second.locator('body').ariaSnapshot(), new RegExp(losingName));
          await second.screenshot({ path: join(evidence, 'profile-conflict-offline.png') });
        } finally {
          await other.setOffline(false);
        }
      }
      await button(second, 'Review latest profile').click();
      await second.getByText('Latest profile loaded. Review your retained edits before saving.').first().waitFor();
      assert.match(await second.locator('body').ariaSnapshot(), new RegExp(losingName));
      assert.match(await second.locator('body').ariaSnapshot(), new RegExp(`Latest display name: ${winningName}`));
      await openEditor(page);
      const laterName = `Profile later ${stamp}`;
      await replace(page, 'Display name', laterName);
      await button(page, 'Save profile').click();
      await page.waitForURL(url => !url.hash.includes('/profile/edit'));
      await button(second, 'Save profile').click();
      await second.getByText('This profile changed elsewhere. Review the latest profile before saving your draft.').first().waitFor();
      await admin.withSecurityRulesDisabled(async context => {
        assert.equal((await getDoc(doc(context.firestore(), 'profiles', 'jun'))).data().name, laterName);
      });
      await button(second, 'Review latest profile').click();
      await second.getByText('Latest profile loaded. Review your retained edits before saving.').first().waitFor();
      assert.match(await second.locator('body').ariaSnapshot(), new RegExp(`Latest display name: ${laterName}`));
      await second.screenshot({ path: join(evidence, 'profile-conflict-review.png') });
      await button(second, 'Save profile').click();
      await second.waitForURL(url => !url.hash.includes('/profile/edit'));
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const current = (await getDoc(doc(db, 'profiles', 'jun'))).data();
        const entry = (await getDoc(doc(db, 'recipientDirectory', 'jun'))).data();
        assert.equal(current.name, losingName);
        assert.equal(current.bio, winningBio);
        assert.equal(entry.name, losingName);
        assert.equal(entry.lookupName, losingName.toLowerCase());
      });
      if (process.argv.includes('--profile-photo-conflict')) {
        assert.notEqual(original.coverAsset, 'bay');
        assert.notEqual(original.coverAsset, 'gardens');
        await openEditor(page);
        await openEditor(second);
        await button(page, 'Choose cover photo').click();
        await page.getByRole('button', { name: /Marina Bay, Singapore/ }).click();
        await button(second, 'Choose cover photo').click();
        await second.getByRole('button', { name: /Supertree Grove, Singapore/ }).click();
        await button(second, 'Choose avatar').click();
        await second.getByRole('button', { name: /Sultan Mosque, Singapore/ }).click();
        await button(page, 'Save profile').click();
        await page.waitForURL(url => !url.hash.includes('/profile/edit'));
        await button(second, 'Save profile').click();
        await second.getByText('This profile changed elsewhere. Review the latest profile before saving your draft.').first().waitFor();
        await admin.withSecurityRulesDisabled(async context => {
          const current = (await getDoc(doc(context.firestore(), 'profiles', 'jun'))).data();
          assert.equal(current.coverAsset, 'bay');
          assert.notEqual(current.avatarAsset, 'kampong');
        });
        await button(second, 'Review latest profile').click();
        await second.getByText('Latest profile loaded. Review your retained edits before saving.').first().waitFor();
        assert.match(await second.locator('body').ariaSnapshot(), /Latest cover: Marina Bay, Singapore/);
        await second.getByRole('img', { name: /Supertree Grove, Singapore/ }).waitFor();
        await second.screenshot({ path: join(evidence, 'profile-photo-conflict-review.png') });
        await button(second, 'Save profile').click();
        await second.waitForURL(url => !url.hash.includes('/profile/edit'));
        await admin.withSecurityRulesDisabled(async context => {
          const current = (await getDoc(doc(context.firestore(), 'profiles', 'jun'))).data();
          assert.equal(current.coverAsset, 'gardens');
          assert.equal(current.avatarAsset, 'kampong');
          assert.equal(current.name, losingName);
          assert.equal(current.bio, winningBio);
        });
        checkpoints.push({ state: 'competing cover changes are reviewed before saving the chosen cover and avatar without reverting text' });
      }
      checkpoints.push({ state: 'two sessions merge independent edits; conflicting edits do not overwrite, and a reviewed draft can be saved against the latest profile' });
    } finally {
      await other.close();
      if (original) await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const restored = {};
        for (const key of ['name', 'bio', 'coverAsset', 'avatarAsset']) restored[key] = Object.hasOwn(original, key) ? original[key] : deleteField();
        await updateDoc(doc(db, 'profiles', 'jun'), restored);
        if (directory) await updateDoc(doc(db, 'recipientDirectory', 'jun'), {
          name: directory.name,
          lookupName: Object.hasOwn(directory, 'lookupName') ? directory.lookupName : deleteField(),
        });
      });
      await admin.cleanup();
    }
  }

  if (process.argv.includes('--community-profile-page')) {
    await named('Account').click();
    await named('Community profile').click();
    await page.waitForURL('**/#/community/profile/mira');
    await named('Edit profile').waitFor();
    await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).waitFor();
    await page.getByRole('group', { name: /@mira/ }).first().waitFor();
    await named('Refresh profile').waitFor();
    const storyTitle = 'Planning a day by the river';
    const saveStory = named(`Save story ${storyTitle}`);
    const removeStory = named(`Remove saved story ${storyTitle}`);
    await saveStory.or(removeStory).first().waitFor();
    const initiallySaved = await removeStory.isVisible();
    try {
      await (initiallySaved ? removeStory : saveStory).click();
      await (initiallySaved ? saveStory : removeStory).waitFor();
    } finally {
      await (initiallySaved ? saveStory : removeStory).click();
      await (initiallySaved ? removeStory : saveStory).waitFor();
    }
    await named(storyTitle).click();
    await page.waitForURL('**/#/community/post/*');
    await page.goBack();
    await page.waitForURL('**/#/community/profile/mira');
    await named(storyTitle).waitFor();
    for (const width of [512, 1024, 1280, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      await paint();
      const edit = await named('Edit profile').boundingBox();
      const tabs = await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).boundingBox();
      assert.ok(edit && edit.x >= 0 && edit.x + edit.width <= width);
      assert.ok(tabs && tabs.x >= 0 && tabs.x + tabs.width <= width);
      await page.screenshot({ path: join(evidence, `own-profile-${width}.png`) });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).click();
    await page.waitForURL('**/#/community/profile/mira?tab=saved');
    await page.goBack();
    await page.waitForURL('**/#/community/profile/mira');
    await named('Edit profile').waitFor();
    await page.evaluate(() => { location.hash = '#/community/profile/theo'; });
    await page.waitForURL('**/#/community/profile/theo');
    await page.getByRole('group', { name: /@theo/ }).first().waitFor();
    assert.equal(await named('Edit profile').count(), 0);
    assert.equal(await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).count(), 0);
    const follow = named('Follow');
    const unfollow = named('Unfollow');
    await follow.or(unfollow).first().waitFor();
    const wasFollowing = await unfollow.isVisible();
    try {
      await (wasFollowing ? unfollow : follow).click();
      await (wasFollowing ? follow : unfollow).waitFor();
      await page.screenshot({ path: join(evidence, 'public-profile-follow.png') });
    } finally {
      await (wasFollowing ? follow : unfollow).click();
      await (wasFollowing ? unfollow : follow).waitFor();
    }
    await page.reload();
    await enableSemantics();
    await named('Fixture owner').click();
    await page.getByRole('group', { name: /@theo/ }).first().waitFor();
    await (wasFollowing ? unfollow : follow).waitFor();
    await page.evaluate(() => { location.hash = '#/community/profile/not-a-member'; });
    await visibleCopy('Profile unavailable').waitFor();
    checkpoints.push({ state: 'own profile links to Saved and edit, public profile supports follow without exposing owner controls, and a missing profile is unavailable' });
  }

  if (process.argv.includes('--profile-saved-tab')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const missing = `v5-missing-saved-${Date.now()}`;
    const title = 'Planning a day by the river';
    let uid, original;
    try {
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        const existing = await getDoc(doc(db, 'users', uid, 'bookmarks', 'post:sandbox-singapore-river-plan'));
        original = existing.exists() ? existing.data() : null;
        await setDoc(doc(db, 'users', uid, 'bookmarks', `post:${missing}`), {
          schema: 1, kind: 'post', targetId: missing, versionId: '', savedAt: serverTimestamp(),
        });
      });
      await named('Account').click();
      await named('Community profile').click();
      await page.waitForURL('**/#/community/profile/mira');
      const save = named(`Save story ${title}`);
      const unsave = named(`Remove saved story ${title}`);
      await save.or(unsave).first().waitFor();
      if (await save.isVisible()) {
        await save.click();
        await unsave.waitFor();
      }
      await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).click();
      await page.waitForURL('**/#/community/profile/mira?tab=saved');
      await named(title).waitFor();
      const missingRow = page.getByRole('group', { name: new RegExp(`Unavailable saved story ${missing}`) });
      await missingRow.getByRole('button', { name: 'Remove unavailable story', exact: true }).click();
      await missingRow.waitFor({ state: 'hidden' });
      await named(title).waitFor();
      await page.screenshot({ path: join(evidence, 'profile-saved-stories.png') });
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await page.getByRole('checkbox', { name: 'Saved stories', exact: true, checked: true }).waitFor();
      await named(title).waitFor();
      await unsave.click();
      await named(title).waitFor({ state: 'hidden' });
      await page.getByRole('checkbox', { name: 'Posts', exact: true }).click();
      await save.waitFor();
      await page.evaluate(() => { location.hash = '#/community/profile/theo?tab=saved'; });
      await page.getByRole('group', { name: /@theo/ }).first().waitFor();
      assert.equal(await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).count(), 0);
      assert.equal(await named(title).count(), 0);
      const memberContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
      try {
        const member = await memberContext.newPage();
        await member.goto(`${origin}/#/community/profile/mira?tab=saved`);
        await enableSemantics(member);
        await member.getByRole('button', { name: 'Fixture member', exact: true }).click();
        await member.getByRole('group', { name: /@mira/ }).first().waitFor();
        assert.equal(await member.getByRole('checkbox', { name: 'Saved stories', exact: true }).count(), 0);
        assert.equal(await member.getByRole('button', { name: 'Edit profile', exact: true }).count(), 0);
      } finally { await memberContext.close(); }
      checkpoints.push({ state: 'owner saved stories persist across reload, unavailable items can be removed, unsaving updates the grid, and another profile exposes no saved tab' });
    } finally {
      if (uid) await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const ref = doc(db, 'users', uid, 'bookmarks', 'post:sandbox-singapore-river-plan');
        if (original) await setDoc(ref, original);
        else await deleteDoc(ref);
        await deleteDoc(doc(db, 'users', uid, 'bookmarks', `post:${missing}`));
      });
      await admin.cleanup();
    }
  }

  if (process.argv.includes('--library-saved-pagination')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const prefix = `v5-library-page-${Date.now()}-`;
    const ids = Array.from({ length: 21 }, (_, i) => `${prefix}${String(i).padStart(2, '0')}`);
    let uid;
    try {
      await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        const batch = writeBatch(db);
        for (const id of ids) batch.set(doc(db, 'users', uid, 'bookmarks', `post:${id}`), {
          schema: 1, kind: 'post', targetId: id, versionId: '', savedAt: serverTimestamp(),
        });
        await batch.commit();
      });
      await named('Saved').click();
      await page.getByRole('checkbox', { name: 'Post', exact: true }).click();
      const unavailable = page.getByRole('group', { name: /Saved target unavailable/ });
      await unavailable.first().waitFor({ timeout: 30000 });
      await page.mouse.move(800, 700);
      for (let step = 0; step < 15 && !await named('Next saved page').isVisible(); step++) {
        await page.mouse.wheel(0, 650);
        await page.waitForTimeout(100);
      }
      await named('Next saved page').click();
      await named('Previous saved page').waitFor({ timeout: 30000 });
      await unavailable.first().waitFor({ timeout: 30000 });
      const before = ((await unavailable.first().getAttribute('aria-label'))?.match(/Saved target unavailable/g) ?? []).length;
      assert.ok(before > 0);
      await admin.withSecurityRulesDisabled(async adminContext => {
        await deleteDoc(doc(adminContext.firestore(), 'users', uid, 'bookmarks', `post:${ids[0]}`));
      });
      await page.waitForFunction(({ count }) => Array.from(document.querySelectorAll('flt-semantics')).some(node =>
        ((node.getAttribute('aria-label') || '').match(/Saved target unavailable/g) || []).length === count - 1),
      { count: before }, { timeout: 30000 });
      await page.screenshot({ path: join(evidence, 'saved-page-two-after-remote-removal.png') });
      await named('Previous saved page').click();
      await unavailable.first().waitFor({ timeout: 30000 });
      await page.getByRole('checkbox', { name: 'Place', exact: true }).click();
      await named('Previous saved page').waitFor({ state: 'hidden' });
      await page.getByRole('checkbox', { name: 'Post', exact: true }).click();
      await unavailable.first().waitFor({ timeout: 30000 });
      assert.equal(await named('Previous saved page').count(), 0);
      checkpoints.push({ state: 'saved second page updates after remote deletion; previous and filter changes return to the first page' });
    } catch (error) {
      await writeFile(join(evidence, 'saved-page-error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
      throw error;
    } finally {
      if (uid) await admin.withSecurityRulesDisabled(async adminContext => {
        const db = adminContext.firestore();
        const batch = writeBatch(db);
        for (const id of ids) batch.delete(doc(db, 'users', uid, 'bookmarks', `post:${id}`));
        await batch.commit();
      });
      await admin.cleanup();
    }
    await named('Today').click();
  }

  if (process.argv.includes('--profile-saved-pagination')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const prefix = `v5-page-${Date.now()}-`;
    const ids = Array.from({ length: 21 }, (_, i) => `${prefix}${String(i).padStart(2, '0')}`);
    let uid;
    try {
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        const batch = writeBatch(db);
        for (const id of ids) batch.set(doc(db, 'users', uid, 'bookmarks', `post:${id}`), {
          schema: 1, kind: 'post', targetId: id, versionId: '', savedAt: serverTimestamp(),
        });
        await batch.commit();
      });
      await named('Account').click();
      await named('Community profile').click();
      await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).click();
      const seededRows = page.getByRole('group', { name: new RegExp(`Unavailable saved story ${prefix}`) });
      await seededRows.first().waitFor({ timeout: 30000 });
      assert.match(await page.locator('body').ariaSnapshot(), new RegExp(`${prefix}20`));
      await page.mouse.move(800, 700);
      for (let step = 0; step < 12 && !await named('Next saved page').isVisible(); step++) {
        await page.mouse.wheel(0, 650);
        await page.waitForTimeout(100);
      }
      await named('Next saved page').waitFor();
      assert.match(await page.locator('body').ariaSnapshot(), new RegExp(`${prefix}01`));
      await named('Next saved page').click();
      await named('Previous saved page').waitFor({ timeout: 30000 });
      assert.match(await page.locator('body').ariaSnapshot(), new RegExp(`${prefix}00`));
      assert.doesNotMatch(await page.locator('body').ariaSnapshot(), new RegExp(`${prefix}20`));
      await named('Previous saved page').click();
      await seededRows.first().waitFor({ timeout: 30000 });
      for (let step = 0; step < 12 && !await named('Next saved page').isVisible(); step++) {
        await page.mouse.wheel(0, 650);
        await page.waitForTimeout(100);
      }
      await named('Next saved page').waitFor();
      assert.match(await page.locator('body').ariaSnapshot(), new RegExp(`${prefix}01`));
      checkpoints.push({ state: 'saved story pagination reads the next page and returns to the prior page with 21 synthetic unavailable targets' });
    } finally {
      if (uid) await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const batch = writeBatch(db);
        for (const id of ids) batch.delete(doc(db, 'users', uid, 'bookmarks', `post:${id}`));
        await batch.commit();
      });
      await admin.cleanup();
    }
  }

  if (process.argv.includes('--profile-saved-cross-tab') || process.argv.includes('--library-saved-cross-tab')) {
    const librarySaved = process.argv.includes('--library-saved-cross-tab');
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const other = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const second = await other.newPage();
    second.setDefaultTimeout(15000);
    const title = 'Planning a day by the river';
    let uid, original;
    try {
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        const ref = doc(db, 'users', uid, 'bookmarks', 'post:sandbox-singapore-river-plan');
        const snapshot = await getDoc(ref);
        original = snapshot.exists() ? snapshot.data() : null;
        await deleteDoc(ref);
      });
      if (librarySaved) {
        await named('Saved').click();
        await page.getByRole('checkbox', { name: 'Post', exact: true }).click();
        await named('Refresh Saved').waitFor();
      } else {
        await named('Account').click();
        await named('Community profile').click();
        await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).click();
        await page.waitForFunction(() => Array.from(document.querySelectorAll('flt-semantics')).some(node =>
          (node.getAttribute('aria-label') || '').includes('Saved stories list') || (node.textContent || '').includes('Saved stories list')));
      }
      assert.equal(await named(title).count(), 0);
      await second.goto(origin);
      await enableSemantics(second);
      await second.getByRole('button', { name: 'Fixture owner', exact: true }).click();
      await second.getByRole('button', { name: 'Account', exact: true }).click();
      await second.getByRole('button', { name: 'Community profile', exact: true }).click();
      const save = second.getByRole('button', { name: `Save story ${title}`, exact: true });
      const unsave = second.getByRole('button', { name: `Remove saved story ${title}`, exact: true });
      await save.click();
      await unsave.waitFor();
      await named(title).waitFor({ timeout: 20000 });
      if (process.argv.includes('--profile-saved-offline')) {
        try {
          await context.setOffline(true);
          await named(title).waitFor({ state: 'hidden', timeout: 20000 });
          await visibleCopy('Could not load content').waitFor({ timeout: 20000 });
          await unsave.click();
          await save.waitFor();
          await named('Retry').click();
        } catch (error) {
          await writeFile(join(evidence, 'offline-saved-error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
          throw error;
        } finally {
          await context.setOffline(false);
        }
        if (librarySaved) {
          await named('Retry').waitFor({ state: 'hidden', timeout: 30000 });
        } else {
          await page.waitForFunction(() => Array.from(document.querySelectorAll('flt-semantics')).some(node =>
            (node.getAttribute('aria-label') || '').includes('Saved stories list') || (node.textContent || '').includes('Saved stories list')),
          null, { timeout: 30000 });
        }
        assert.equal(await named(title).count(), 0);
        await save.click();
        await unsave.waitFor();
        await named(title).waitFor({ timeout: 20000 });
        checkpoints.push({ state: 'offline saved grid hides stale contents, offers retry, and reflects a change made in another tab after reconnecting' });
      }
      if (process.argv.includes('--profile-saved-revoke')) {
        await admin.withSecurityRulesDisabled(async adminContext => {
          const member = doc(adminContext.firestore(), 'members', uid);
          const originalMember = (await getDoc(member)).data();
          assert.equal(originalMember.enabled, true);
          try {
            await updateDoc(member, { enabled: false });
            await named(title).waitFor({ state: 'hidden', timeout: 20000 });
            await visibleCopy('Could not load content').waitFor({ timeout: 20000 });
            await page.screenshot({ path: join(evidence, 'saved-membership-revoked.png') });
          } finally {
            await updateDoc(member, { enabled: originalMember.enabled });
          }
        });
        await named('Retry').click();
        await named(title).waitFor({ timeout: 20000 });
        checkpoints.push({ state: 'revoked membership hides the saved grid and restoring membership permits a fresh retry' });
      }
      await unsave.click();
      await save.waitFor();
      await named(title).waitFor({ state: 'hidden', timeout: 20000 });
      await named('Today').click();
      await save.click();
      await unsave.waitFor();
      await named(librarySaved ? 'Saved' : 'Community').click();
      await named(title).waitFor({ timeout: 20000 });
      await unsave.click();
      await save.waitFor();
      await named(title).waitFor({ state: 'hidden', timeout: 20000 });
      checkpoints.push({ state: 'another tab saving and unsaving updates the owner saved grid; a change while Community is hidden appears on return' });
    } finally {
      await other.close();
      if (uid) await admin.withSecurityRulesDisabled(async context => {
        const ref = doc(context.firestore(), 'users', uid, 'bookmarks', 'post:sandbox-singapore-river-plan');
        if (original) await setDoc(ref, original);
        else await deleteDoc(ref);
      });
      await admin.cleanup();
    }
  }

  if (process.argv.includes('--profile-saved-load')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const stamp = Date.now();
    const prefix = `v5-perf-${stamp}-`;
    const ids = Array.from({ length: 20 }, (_, i) => `${prefix}${String(i).padStart(2, '0')}`);
    const manyAuthors = process.argv.includes('--profile-saved-many-authors');
    const authors = ids.map(id => `${id}-author`);
    const titles = ids.map((_, i) => `Saved load ${stamp} ${String(i).padStart(2, '0')}`);
    let uid, version;
    const activeTargets = new Map();
    const activePaths = new Map();
    const uniqueDocs = new Set();
    let adds = 0, removes = 0, maxTargets = 0;
    const category = path => path.includes('/posts/') ? 'post' : path.includes('/profiles/') ? 'profile' : path.includes('/members/') ? 'member' : path.includes('/catalog/') ? 'catalog' : 'other';
    const observe = request => {
      const url = new URL(request.url());
      if (url.port !== '8080' || !url.pathname.includes('Firestore/Listen/channel') || request.method() !== 'POST') return;
      for (const [, value] of new URLSearchParams(request.postData() || '')) {
        let message;
        try { message = JSON.parse(value); } catch { continue; }
        if (message.addTarget) {
          const target = message.addTarget;
          const paths = target.documents?.documents || [];
          for (const path of paths) uniqueDocs.add(path);
          activeTargets.set(target.targetId, paths.length ? category(paths[0]) : 'query');
          activePaths.set(target.targetId, paths[0] || '');
          adds++;
          maxTargets = Math.max(maxTargets, activeTargets.size);
        }
        if (message.removeTarget != null) { activeTargets.delete(message.removeTarget); activePaths.delete(message.removeTarget); removes++; }
      }
    };
    try {
      await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
        const source = (await getDoc(doc(db, 'posts', 'sandbox-singapore-river-plan'))).data();
        version = source.version;
        const body = (await getDoc(doc(db, 'posts', 'sandbox-singapore-river-plan', 'versions', version))).data();
        assert.equal(source.status, 'published');
        const batch = writeBatch(db);
        for (let i = 0; i < ids.length; i++) {
          const ref = doc(db, 'posts', ids[i]);
          if (manyAuthors) batch.set(doc(db, 'profiles', authors[i]), {
            status: 'active', releaseId: source.releaseId, name: `Fixture author ${i}`,
          });
          batch.set(ref, { ...source, title: titles[i], authorId: manyAuthors ? authors[i] : source.authorId });
          batch.set(doc(ref, 'versions', version), { ...body, title: titles[i] });
          batch.set(doc(db, 'users', uid, 'bookmarks', `post:${ids[i]}`), {
            schema: 1, kind: 'post', targetId: ids[i], versionId: '', savedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      });
      await named('Account').click();
      await named('Community profile').click();
      await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).waitFor();
      page.on('request', observe);
      const start = performance.now();
      await page.getByRole('checkbox', { name: 'Saved stories', exact: true }).click();
      await named(titles[19]).waitFor({ timeout: 60000 });
      const firstMs = performance.now() - start;
      if (process.argv.includes('--profile-saved-keyboard')) {
        await named(titles[19]).focus();
        let placeholdersActivated = 0;
        let reachedLast = false;
        for (let i = 0; i < 120 && !reachedLast; i++) {
          await page.keyboard.press('Tab');
          const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
          if (label.includes('Check saved story')) {
            await page.keyboard.press('Enter');
            placeholdersActivated++;
          }
          await page.waitForTimeout(50);
          if (await named(titles[0]).isVisible()) {
            reachedLast = await named(titles[0]).evaluate(node => node === document.activeElement);
          }
        }
        assert.ok(reachedLast, 'Keyboard focus did not reach the final saved story');
        checkpoints.push({ state: 'keyboard focus traverses the saved grid to the final story', placeholdersActivated });
      }
      await page.mouse.move(800, 700);
      for (let step = 0; step < 20 && !await named(titles[0]).isVisible(); step++) {
        await page.mouse.wheel(0, 650);
        await page.waitForTimeout(100);
      }
      await named(titles[0]).waitFor({ timeout: 30000 });
      const lastMs = performance.now() - start;
      await page.screenshot({ path: join(evidence, 'saved-load-last.png') });
      if (process.argv.includes('--profile-saved-lazy')) await page.waitForTimeout(1000);
      const atCheckpoint = Object.fromEntries([...activeTargets.values()].reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map()));
      const countsAtCheckpoint = { addTargets: adds, removeTargets: removes, maxTargets, uniqueDocumentTargets: uniqueDocs.size };
      if (process.argv.includes('--profile-saved-rapid')) {
        await page.mouse.move(800, 450);
        for (let i = 0; i < 12; i++) {
          await page.mouse.wheel(0, i % 2 === 0 ? -2400 : 2400);
          await page.waitForTimeout(40);
        }
        for (let i = 0; i < 20 && !await named(titles[19]).isVisible(); i++) {
          await page.mouse.wheel(0, -700);
          await page.waitForTimeout(80);
        }
        await named(titles[19]).waitFor({ timeout: 20000 });
        for (let i = 0; i < 20 && !await named(titles[0]).isVisible(); i++) {
          await page.mouse.wheel(0, 700);
          await page.waitForTimeout(80);
        }
        await named(titles[0]).waitFor({ timeout: 20000 });
        assert.equal(await page.getByText('Could not verify saved story', { exact: true }).count(), 0);
        checkpoints.push({ state: 'saved cards recover after twelve rapid scroll reversals and remain navigable at both ends' });
      }
      if (process.argv.includes('--profile-saved-offscreen')) {
        for (let i = 0; i < 50 && [...activePaths.values()].some(path => path.endsWith(`/posts/${ids[19]}`)); i++) await page.waitForTimeout(100);
        assert.equal([...activePaths.values()].some(path => path.endsWith(`/posts/${ids[19]}`)), false);
        await admin.withSecurityRulesDisabled(async context => {
          await updateDoc(doc(context.firestore(), 'posts', ids[19]), { status: 'deletion-pending' });
        });
        await page.mouse.move(800, 350);
        const row = page.getByRole('group', { name: new RegExp(`Unavailable saved story ${ids[19]}`) });
        for (let step = 0; step < 20 && !await row.isVisible(); step++) {
          await page.mouse.wheel(0, -650);
          await page.waitForTimeout(100);
        }
        await row.waitFor({ timeout: 20000 });
        assert.equal(await named(titles[19]).count(), 0);
        checkpoints.push({ state: 'a story withdrawn while offscreen is rechecked before appearing after scrolling back' });
      }
      if (process.argv.includes('--profile-saved-teardown')) {
        const syntheticActive = () => [...activePaths.values()].filter(path => path.includes(prefix)).length;
        const before = syntheticActive();
        if (process.argv.includes('--profile-saved-lazy')) {
          assert.ok(before > 0 && before < (manyAuthors ? 40 : 20), `Unexpected active synthetic targets: ${before}`);
        } else {
          assert.equal(before, manyAuthors ? 40 : 20);
        }
        await named('Today').click();
        for (let i = 0; i < 100 && syntheticActive() > 0; i++) await page.waitForTimeout(100);
        const after = syntheticActive();
        assert.equal(after, 0, `Synthetic post/profile targets still active: ${after}`);
        checkpoints.push({ state: 'synthetic post and author targets are removed after leaving Community', before, after });
      }
      page.off('request', observe);
      checkpoints.push({ state: '20 synthetic available saved stories on a local fixture', authors: manyAuthors ? 20 : 1, firstMs, lastMs, ...countsAtCheckpoint, activeByCategory: atCheckpoint });
    } finally {
      page.off('request', observe);
      if (uid && version) await admin.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        const batch = writeBatch(db);
        for (let i = 0; i < ids.length; i++) {
          const id = ids[i];
          const ref = doc(db, 'posts', id);
          batch.delete(doc(ref, 'versions', version));
          batch.delete(ref);
          batch.delete(doc(db, 'users', uid, 'bookmarks', `post:${id}`));
          if (manyAuthors) batch.delete(doc(db, 'profiles', authors[i]));
        }
        await batch.commit();
      });
      await admin.cleanup();
    }
  }

  if (process.argv.includes('--follow-smoke')) {
    await page.goto(`${origin}/#/community`);
    await page.reload();
    await enableSemantics();
    await named('Fixture member').click();
    await named('New story').waitFor();
    await named('Mira Vale').click();
    const follow = named('Follow');
    const unfollow = named('Unfollow');
    await follow.or(unfollow).first().waitFor();
    const originallyFollowed = await unfollow.isVisible();
    let changed = false;
    try {
      await (originallyFollowed ? unfollow : follow).click();
      await (originallyFollowed ? follow : unfollow).waitFor();
      changed = true;
      await page.screenshot({ path: join(evidence, 'profile-follow-1440.png') });
    } finally {
      if (changed) {
        await (originallyFollowed ? follow : unfollow).click();
        await (originallyFollowed ? unfollow : follow).waitFor();
      }
    }
    checkpoints.push({ state: 'profile follow toggles and the original follow state is restored' });
  }

  if (process.argv.includes('--explore-interest')) {
    await named('Explore').click();
    const all = page.getByRole('checkbox', { name: 'All interests', exact: true });
    const culture = page.getByRole('checkbox', { name: 'Culture', exact: true });
    await culture.click();
    await page.getByRole('checkbox', { name: 'Culture', exact: true, checked: true }).waitFor();
    await named('Save place ArtScience Museum').or(named('Remove saved place ArtScience Museum')).first().waitFor();
    assert.equal(await named('Gardens by the Bay').count(), 0);
    const save = named('Save place ArtScience Museum');
    const remove = named('Remove saved place ArtScience Museum');
    const originallySaved = await remove.isVisible();
    let changed = false;
    try {
      await (originallySaved ? remove : save).click();
      await (originallySaved ? save : remove).waitFor();
      changed = true;
      await page.screenshot({ path: join(evidence, 'interest-culture-1440.png') });
    } finally {
      if (changed) {
        await (originallySaved ? save : remove).click();
        await (originallySaved ? remove : save).waitFor();
      }
    }
    await all.click();
    await page.getByRole('checkbox', { name: 'All interests', exact: true, checked: true }).waitFor();
    await named('Gardens by the Bay').waitFor();
    await page.screenshot({ path: join(evidence, 'interest-all-1440.png') });
    checkpoints.push({ state: 'interest filtering preserves Explore; saved state toggles and is restored; All interests returns the full list' });
  }

  if (process.argv.includes('--explore-editorial')) {
    await named('Explore').click();
    const findGuides = async () => {
      await page.mouse.move(1100, 700);
      for (let i = 0; i < 12 && !(await named('View guides').isVisible()); i++) {
        await page.mouse.wheel(0, 550);
        await paint();
      }
      await named('View guides').waitFor();
    };
    await findGuides();
    await named('View guides').scrollIntoViewIfNeeded();
    await paint();
    await page.screenshot({ path: join(evidence, 'explore-guides-1440.png') });
    await named('Arts in the Civic District').click();
    await page.waitForURL('**/#/explore/guide/singapore-civic-district-arts/v1');
    await named('Use this guide').waitFor();
    await page.goBack();
    await findGuides();
    await page.mouse.move(1100, 700);
    await page.mouse.wheel(0, 1100);
    await paint();
    await named('Planning a day by the river').waitFor();
    await page.screenshot({ path: join(evidence, 'explore-stories-1440.png') });
    await named('Planning a day by the river').click();
    await page.waitForURL('**/#/community/post/*');
    await page.goBack();
    await page.waitForURL('**/#/explore');
    await page.getByRole('button', { name: 'Community', exact: true }).last().click();
    await page.waitForURL('**/#/community');
    await named('New story').waitFor();
    checkpoints.push({ state: 'featured guide opens its exact version, Back returns to Explore, a published story opens, and Community opens the real feed' });
  }

  if (process.argv.includes('--discussion-draft')) {
    const body = `Private comment draft ${Date.now()}`;
    let sent = false;
    let member;
    try {
      await named('Community').click();
      await named('Discussion').click();
      await enter('Write a comment', body);
      await page.screenshot({ path: join(evidence, 'comment-draft-1440.png') });
      await named('Close').click();
      member = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
      const other = await member.newPage();
      await other.goto(`${origin}/#/community`);
      await enableSemantics(other);
      await other.getByRole('button', { name: 'Fixture member', exact: true }).click();
      await other.getByRole('button', { name: 'Discussion', exact: true }).first().click();
      await other.getByRole('textbox', { name: /^Write a comment/ }).waitFor();
      assert.equal((await other.locator('body').ariaSnapshot()).includes(body), false);
      await member.close();
      member = null;
      await named('Discussion').click();
      const input = page.getByRole('textbox', { name: /^Write a comment/ });
      await input.waitFor();
      await input.click();
      assert.ok((await page.locator('body').ariaSnapshot()).includes(body));
      await page.screenshot({ path: join(evidence, 'comment-draft-restored-1440.png') });
      await named('Send comment').click();
      await visibleCopy(body).waitFor();
      sent = true;
      await page.screenshot({ path: join(evidence, 'comment-sent-1440.png') });
      await named('Delete comment').click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Delete comment', exact: true }).click();
      await visibleCopy(body).waitFor({ state: 'hidden' });
      sent = false;
      checkpoints.push({ state: 'unsent comment survives closing its discussion, stays absent from another account, and the synthetic sent comment is deleted' });
    } finally {
      await member?.close();
      if (sent) {
        await named('Delete comment').click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Delete comment', exact: true }).click();
        await visibleCopy(body).waitFor({ state: 'hidden' });
      }
    }
  }

  if (process.argv.includes('--review-vi-save')) {
    const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
    const path = 'placeReviews/stb-1001/placeReviewEntries/mira';
    const text = `Đánh giá kiểm thử ${Date.now()}`;
    let initiallyAbsent = false;
    let vietnamese = false;
    const pickReview = async () => {
      await named('Quick Create').click();
      await named('Đánh giá địa điểm').click();
      await enter('Tìm địa điểm', 'National Gallery');
      await page.getByRole('button', { name: /National Gallery Singapore/ }).first().click();
      await page.getByRole('textbox', { name: /Nhận xét của bạn/ }).waitFor();
    };
    try {
      await admin.withSecurityRulesDisabled(async adminContext => {
        const snapshot = await getDoc(doc(adminContext.firestore(), path));
        assert.equal(snapshot.exists(), false, 'The selected fixture must not contain a prior review');
        initiallyAbsent = true;
      });
      await named('Account').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      vietnamese = true;
      await named('Đóng').click();
      await pickReview();
      await page.getByRole('checkbox', { name: '5 sao', exact: true }).click();
      await enter('Nhận xét của bạn', text);
      await named('Lưu đánh giá').click();
      await page.getByRole('heading', { name: 'Đánh giá địa điểm', exact: true }).waitFor({ state: 'hidden' });
      await pickReview();
      const body = page.getByRole('textbox', { name: /Nhận xét của bạn/ });
      await body.click();
      assert.equal(await page.evaluate(() => {
        let element = document.activeElement;
        while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
        return element?.value;
      }), text);
      await page.getByRole('checkbox', { name: '2 sao', exact: true }).click();
      await body.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText(`${text} đã sửa`);
      await page.keyboard.press('Tab');
      await named('Lưu đánh giá').click();
      await page.getByRole('heading', { name: 'Đánh giá địa điểm', exact: true }).waitFor({ state: 'hidden' });
      await pickReview();
      await page.getByRole('checkbox', { name: '2 sao', exact: true, checked: true }).waitFor();
      await body.click();
      assert.equal(await page.evaluate(() => {
        let element = document.activeElement;
        while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
        return element?.value;
      }), `${text} đã sửa`);
      await page.screenshot({ path: join(evidence, 'review-updated-vi.png') });
      await named('Xóa đánh giá').click();
      await named('Xóa đánh giá').last().click();
      await page.getByRole('heading', { name: 'Đánh giá địa điểm', exact: true }).waitFor({ state: 'hidden' });
      await admin.withSecurityRulesDisabled(async adminContext => {
        assert.equal((await getDoc(doc(adminContext.firestore(), path))).exists(), false);
      });
      checkpoints.push({ state: 'Vietnamese review saves five stars, reopens, updates to two stars and deletes the synthetic review' });
    } finally {
      if (initiallyAbsent) await admin.withSecurityRulesDisabled(async adminContext => {
        const ref = doc(adminContext.firestore(), path);
        const snapshot = await getDoc(ref);
        if (snapshot.exists() && String(snapshot.data().body).startsWith(text)) await deleteDoc(ref);
      });
      await admin.cleanup();
      if (vietnamese) {
        await named('Tài khoản').click();
        await named('Tiếng Việt').click();
        await named('English').click();
        await named('Close').click();
      }
    }
  }

  if (process.argv.includes('--review-vi')) {
    try {
      await named('Account').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      await named('Đóng').click();
      await named('Quick Create').click();
      await named('Đánh giá địa điểm').click();
      await enter('Tìm địa điểm', 'National Gallery');
      await page.getByRole('button', { name: /National Gallery Singapore/ }).first().click();
      await named('Lưu đánh giá').click();
      await page.getByRole('textbox', { name: /Chọn từ 1 đến 5 sao/ }).waitFor();
      await page.getByRole('checkbox', { name: '4 sao', exact: true }).click();
      await named('Lưu đánh giá').click();
      await page.getByRole('textbox', { name: /Viết nhận xét trước khi lưu/ }).waitFor();
      await enter('Nhận xét của bạn', 'Nội dung kiểm thử không được lưu.');
      await page.screenshot({ path: join(evidence, 'review-draft-vi.png') });
      await named('Đóng').click();
      await named('Bỏ thay đổi').click();
      await page.getByRole('heading', { name: 'Đánh giá địa điểm', exact: true }).waitFor({ state: 'hidden' });
      checkpoints.push({ state: 'Vietnamese review validates rating and comment, and discards an unsaved draft' });
    } finally {
      await named('Tài khoản').click();
      await named('Tiếng Việt').click();
      await named('English').click();
      await named('Close').click();
    }
  }

  if (process.argv.includes('--story-source-picker')) {
    await named('Community').click();
    await named('New story').click();
    await named('Choose source trip').click();
    await page.getByRole('alertdialog').waitFor();
    await page.screenshot({ path: join(evidence, 'story-source-picker-1440.png') });
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel', exact: true }).click();
    await named('Cancel draft').click();
    await named('New story').waitFor();
    await named('Today').click();
    checkpoints.push({ state: 'story source picker opens and cancels without publishing or changing a trip' });
  }

  if (process.argv.includes('--story-catalog-retry')) {
    try {
      await named('Community').click();
      await named('New story').waitFor();
      await context.setOffline(true);
      await named('New story').click();
      await enter('Post title', 'Catalog retry draft');
      await enter('Travel story', 'This draft survives a connection failure.');
      await named('Retry catalog').waitFor({ timeout: 30000 });
      await page.screenshot({ path: join(evidence, 'story-catalog-error.png') });
      await context.setOffline(false);
      await named('Retry catalog').click();
      await named('Choose a place or guide').waitFor({ timeout: 30000 });
      assert.match(await page.locator('body').ariaSnapshot(), /Catalog retry draft/);
      await named('Cancel draft').click();
      await named('Close editor').click();
      await named('New story').waitFor();
      checkpoints.push({ state: 'catalog retry after offline recovery keeps the unposted story text' });
    } finally {
      await context.setOffline(false);
    }
    await named('Today').click();
  }

  if (process.argv.includes('--story-preview-vi')) {
    try {
      await named('Account').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      await named('Đóng').click();
      await named('Cộng đồng').click();
      await named('Viết bài mới').click();
      await named('Xem trước cho thành viên').click();
      await visibleCopy('Hãy nhập tiêu đề và nội dung chuyến đi của bạn.').waitFor();
      await enter('Tiêu đề bài viết', 'Bản nháp thử nghiệm');
      await enter('Câu chuyện của bạn', 'Một câu chuyện kiểm thử riêng tư.');
      await named('Chọn địa điểm hoặc cẩm nang').click();
      await enter('Tìm địa điểm và cẩm nang', 'không có kết quả zzz');
      await visibleCopy('Không tìm thấy nội dung phù hợp').waitFor();
      assert.equal(await named('Gắn mục đã chọn').isEnabled(), false);
      const searchAttachment = page.getByRole('textbox', { name: /^Tìm địa điểm và cẩm nang/ });
      await searchAttachment.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText('Singapore by the river');
      await page.keyboard.press('Tab');
      const guideOption = page.getByRole('button', { name: /Singapore by the river and bay/ });
      await guideOption.waitFor();
      await guideOption.focus();
      await page.keyboard.press('Enter');
      await named('Gắn mục đã chọn').click();
      await named('Singapore by the river and bay').waitFor();
      await named('Xem trước cho thành viên').click();
      await named('Đăng cho thành viên').waitFor();
      assert.match(await page.locator('body').ariaSnapshot(), /Singapore by the river and bay/);
      assert.equal(await named('Đăng cho thành viên').isEnabled(), false);
      await page.screenshot({ path: join(evidence, 'story-preview-vi-1440.png') });
      await named('Quay lại bản nháp').click();
      const title = page.getByRole('textbox', { name: /^Tiêu đề bài viết/ });
      await title.waitFor();
      assert.match(await page.locator('body').ariaSnapshot(), /Bản nháp thử nghiệm/);
      await named('Hủy bản nháp').click();
      await visibleCopy('Đóng khi còn thay đổi chưa lưu?').waitFor();
      await named('Tiếp tục chỉnh sửa').click();
      assert.match(await page.locator('body').ariaSnapshot(), /Bản nháp thử nghiệm/);
      await named('Hủy bản nháp').click();
      await named('Đóng cửa sổ soạn').click();
      await named('Viết bài mới').waitFor();
      checkpoints.push({ state: 'Vietnamese story preview returns to its unposted draft with text intact and publishing requires acknowledgment' });
    } catch (error) {
      await writeFile(join(evidence, 'story-preview-vi-error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
      await page.screenshot({ path: join(evidence, 'story-preview-vi-error.png') });
      throw error;
    } finally {
      if (await named('Tài khoản').isVisible()) {
        await named('Tài khoản').click();
        await named('Tiếng Việt').click();
        await named('English').click();
        await named('Close').click();
      }
    }
    await named('Today').click();
  }

  if (process.argv.includes('--post-page-media')) {
    const title = `Post page photos QA ${Date.now()}`;
    let postUrl;
    let published = false;
    let authorContext;
    let authorPage;
    let savedContext;
    let savedPage;
    let profileContext;
    let profilePage;
    let feedContext;
    let feedPage;
    let createdFollowing = false;
    let followingMemberId;
    let sparseMomentIds = [];
    let discoveryContext;
    let todayPage;
    let destinationPage;
    const sharp = createRequire(new URL('../../afterglow-media/package.json', import.meta.url))('sharp');
    const visiblePhoto = async () => {
      const photo = page.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).first();
      await photo.waitFor();
      await photo.scrollIntoViewIfNeeded();
      const box = await photo.boundingBox();
      assert.ok(box && box.width > 100 && box.height > 100);
      for (let attempt = 0; attempt < 30; attempt++) {
        const pixels = await page.screenshot({ clip: { x: box.x + 4, y: box.y + 4, width: box.width - 8, height: box.height - 8 } });
        const stats = await sharp(pixels).stats();
        if (stats.channels.slice(0, 3).some(channel => channel.stdev > 12)) return;
        await page.waitForTimeout(200);
      }
      throw new Error('Photo did not render visible image pixels');
    };
    try {
      await named('Community').click();
      if (process.argv.includes('--quick-photo-profile')) {
        await named('Quick Create').click();
        await named('Photo / Video').click();
      } else {
        await named('New story').click();
      }
      await named('Add photos or videos').or(named('Add photos')).first().waitFor();
      await page.screenshot({ path: join(evidence, 'story-editor-empty-media-1440.png') });
      await enter('Post title', title);
      await enter('Travel story', 'Synthetic two-photo story for the local desktop detail test.');
      const ids = [];
      for (const file of ['bay.webp', 'gardens.webp']) {
        const chooser = page.waitForEvent('filechooser');
        await named('Add photos or videos').or(named('Add photos')).first().click();
        const uploaded = page.waitForResponse(response => new URL(response.url()).port === '7416' && response.request().method() === 'POST');
        await (await chooser).setFiles(fileURLToPath(new URL(`../../../app/assets/coastal/${file}`, import.meta.url)));
        const response = await uploaded;
        assert.equal(response.status(), 200);
        ids.push((await response.json()).id);
        await page.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).nth(ids.length - 1).waitFor();
      }
      if (process.argv.includes('--story-photo-unload')) {
        const requested = page.waitForEvent('dialog', { timeout: 10000 });
        const reload = page.reload({ waitUntil: 'commit', timeout: 10000 }).catch(() => null);
        const prompt = await requested;
        assert.equal(prompt.type(), 'beforeunload');
        await prompt.dismiss();
        await reload;
        await page.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).nth(1).waitFor();
        checkpoints.push({ state: 'a canceled reload retains both uploaded photos in the unsaved story' });
      }
      await named('Photo 2 options').click();
      await named('Use as cover').click();
      ids.reverse();
      await page.screenshot({ path: join(evidence, 'story-cover-reordered-1440.png') });
      await named('Choose a place or guide').click();
      await enter('Search places and guides', 'Gardens');
      await page.getByRole('button', { name: /Gardens by the Bay/ }).click();
      await page.screenshot({ path: join(evidence, 'story-attachment-search-1440.png') });
      await named('Attach selected').click();
      await named('Gardens by the Bay').click();
      await named('Cancel').click();
      await named('Gardens by the Bay').click();
      await named('Remove attachment').click();
      await named('Choose a place or guide').click();
      await enter('Search places and guides', 'Gardens');
      await page.getByRole('button', { name: /Gardens by the Bay/ }).click();
      await named('Attach selected').click();
      await named('Preview for members').click();
      await named('Publish to members').waitFor();
      await page.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).first().waitFor();
      const previewSnapshot = await page.locator('body').ariaSnapshot();
      assert.match(previewSnapshot, /Sharing details/);
      assert.match(previewSnapshot, /Sandbox members/);
      assert.match(previewSnapshot, /2 media selected/);
      assert.equal(await named('Publish to members').isEnabled(), false);
      await page.screenshot({ path: join(evidence, 'story-preview-1440.png') });
      await page.getByRole('checkbox', { name: /I reviewed this story/ }).click();
      await named('Publish to members').click();
      published = true;
      await page.waitForURL('**/#/community/profile/mira');
      await named(title).waitFor();
      await visiblePhoto();
      await page.screenshot({ path: join(evidence, 'published-story-profile-1440.png') });
      await named(title).click();
      await page.waitForURL('**/#/community/post/*');
      postUrl = page.url();
      const mediaAdmin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
      try {
        await mediaAdmin.withSecurityRulesDisabled(async adminContext => {
          const postId = new URL(postUrl).hash.split('/').at(-1);
          const postData = (await getDoc(doc(adminContext.firestore(), 'posts', postId))).data();
          assert.deepEqual(postData.media.map(item => item.id), ids);
        });
      } finally { await mediaAdmin.cleanup(); }
      await page.reload();
      await enableSemantics();
      await named('Fixture member').click();
      await named('Gardens by the Bay').click();
      await page.waitForURL('**/#/explore/place/stb-1016');
      await named('Add to trip').waitFor();
      await page.goBack();
      await page.waitForURL(postUrl);
      await visiblePhoto();
      await page.screenshot({ path: join(evidence, 'post-photo-one-1440.png') });
      const [second] = await Promise.all([
        page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`/${ids[1]}/display`)),
        page.getByRole('checkbox', { name: 'Photo 2', exact: true }).click(),
      ]);
      assert.equal(second.status(), 200);
      await visiblePhoto();
      await page.screenshot({ path: join(evidence, 'post-photo-two-1440.png') });
      await named('Like · 0').click();
      await named('Unlike · 1').waitFor();
      await named('Unlike · 1').click();
      await named('Like · 0').waitFor();
      if (process.argv.includes('--profile-access-live')) {
        await page.evaluate(() => { location.hash = '#/community/profile/mira'; });
        await page.waitForURL('**/#/community/profile/mira');
        await named(title).waitFor();
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async adminContext => {
            const db = adminContext.firestore();
            const profile = doc(db, 'profiles', 'mira');
            const profileData = (await getDoc(profile)).data();
            const memberId = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
            const member = doc(db, 'members', memberId);
            const memberData = (await getDoc(member)).data();
            assert.equal(profileData.status, 'active');
            assert.equal(memberData.enabled, true);
            assert.equal(memberData.profileId, 'theo');
            try {
              const changedName = `Synthetic profile ${Date.now()}`;
              await updateDoc(profile, { name: changedName });
              await visibleCopy(changedName).waitFor({ timeout: 20000 });
              await updateDoc(profile, { name: profileData.name, status: 'disabled' });
              await visibleCopy('Profile unavailable').waitFor({ timeout: 20000 });
              assert.equal(await named(title).count(), 0);
              await updateDoc(profile, { status: profileData.status });
              await named('Retry').click();
              await named(title).waitFor({ timeout: 20000 });
              await updateDoc(member, { enabled: false });
              await visibleCopy('Profile unavailable').waitFor({ timeout: 20000 });
              assert.equal(await named(title).count(), 0);
              await updateDoc(member, { enabled: memberData.enabled });
              await named('Retry').click();
              await named(title).waitFor({ timeout: 20000 });
              checkpoints.push({ state: 'an open profile updates its name, hides stories after author deactivation or viewer membership revocation, and reopens after restoration' });
            } finally {
              await updateDoc(profile, { status: profileData.status, name: profileData.name });
              await updateDoc(member, { enabled: memberData.enabled });
            }
          });
        } finally { await admin.cleanup(); }
        await page.evaluate(url => { location.hash = new URL(url).hash; }, postUrl);
        await page.waitForURL(postUrl);
        await visiblePhoto();
      }
      if (process.argv.includes('--post-access-live')) {
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async context => {
            const db = context.firestore();
            const id = new URL(postUrl).hash.split('/').at(-1);
            const post = (await getDoc(doc(db, 'posts', id))).data();
            assert.equal(post.title, title);
            const profile = doc(db, 'profiles', post.authorId);
            const profileData = (await getDoc(profile)).data();
            assert.equal(profileData.status, 'active');
            const memberId = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
            const member = doc(db, 'members', memberId);
            const memberData = (await getDoc(member)).data();
            assert.equal(memberData.enabled, true);
            assert.equal(memberData.profileId, 'theo');
            try {
              const changedName = `Synthetic author ${Date.now()}`;
              await updateDoc(profile, { name: changedName });
              await named(changedName).waitFor({ timeout: 20000 });
              await updateDoc(profile, { name: profileData.name });
              await named(profileData.name).waitFor({ timeout: 20000 });
              await updateDoc(profile, { status: 'disabled' });
              await visibleCopy('Post unavailable').waitFor({ timeout: 20000 });
              assert.equal(await page.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).count(), 0);
              await updateDoc(profile, { status: profileData.status });
              await named('Retry').click();
              await visiblePhoto();
              await updateDoc(member, { enabled: false });
              await visibleCopy('Post unavailable').waitFor({ timeout: 20000 });
              assert.equal(await page.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).count(), 0);
              await updateDoc(member, { enabled: memberData.enabled });
              await named('Retry').click();
              await visiblePhoto();
              checkpoints.push({ state: 'an open photo post updates its author name, removes its content after author deactivation or viewer membership revocation, and reopens after restoration' });
            } finally {
              await updateDoc(profile, { status: profileData.status, name: profileData.name });
              await updateDoc(member, { enabled: memberData.enabled });
            }
          });
        } finally { await admin.cleanup(); }
      }
      const { authorization } = await second.request().allHeaders();
      assert.ok(authorization?.startsWith('Bearer '));
      if (process.argv.includes('--moments-sparse-pages')) {
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async adminContext => {
            const db = adminContext.firestore();
            const releaseId = (await getDoc(doc(db, 'catalog/current'))).data().releaseId;
            const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
            const refs = Array.from({ length: 12 }, (_, i) => doc(db, 'posts', `qa-moments-text-${suffix}-${i}`));
            for (const ref of refs) assert.equal((await getDoc(ref)).exists(), false);
            sparseMomentIds = refs.map(ref => ref.id);
            const batch = writeBatch(db);
            for (const [i, ref] of refs.entries()) batch.set(ref, {
              title: `Synthetic text only ${suffix} ${i}`, authorId: 'mira', authorName: 'Mira Vale', releaseId,
              publishedAt: Timestamp.fromMillis(Date.now() + 10000 + i * 1000), status: 'published',
              audience: 'members', synthetic: true, version: 'v1',
            });
            await batch.commit();
          });
        } finally { await admin.cleanup(); }
      }
      if (process.argv.includes('--profile-grid-withdrawal') || process.argv.includes('--profile-moments')) {
        profileContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
        profilePage = await profileContext.newPage();
        const moments = process.argv.includes('--profile-moments');
        await profilePage.goto(`${origin}/#/community/profile/mira${moments ? '?tab=moments' : ''}`);
        await enableSemantics(profilePage);
        await profilePage.getByRole('button', { name: 'Fixture member', exact: true }).click();
        if (moments) {
          if (process.argv.includes('--moments-sparse-pages')) {
            await profilePage.getByRole('group', { name: 'No moments in the loaded posts' }).waitFor();
            await profilePage.getByRole('button', { name: 'Load more moments', exact: true }).click();
          }
          const open = profilePage.getByRole('button', { name: `Open moment ${title}` }).first();
          await open.waitFor();
          if (process.argv.includes('--moments-sparse-pages')) {
            checkpoints.push({ state: 'an empty first page of text-only posts retains pagination and reaches the older published photo moment' });
          }
          assert.equal(await profilePage.getByRole('button', { name: 'Open moment Planning a day by the river' }).count(), 0);
          await open.click();
          await profilePage.getByRole('button', { name: 'Close moment', exact: true }).waitFor();
          await profilePage.getByRole('heading', { name: 'Moment · Mira Vale', exact: true }).waitFor();
          await profilePage.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).last().waitFor();
          await profilePage.screenshot({ path: join(evidence, 'profile-moment-viewer.png') });
          if (process.argv.includes('--moment-session-change')) {
            await profilePage.evaluate(async () => {
              const app = window.firebase_core.getApps().find(candidate => window.firebase_auth.getAuth(candidate).currentUser);
              if (!app) throw new Error('Expected signed-in fixture member');
              const auth = window.firebase_auth.getAuth(app);
              await window.firebase_auth.signOut(auth);
            });
            await profilePage.getByRole('button', { name: 'Fixture other', exact: true }).waitFor({ timeout: 20000 });
            assert.equal(await profilePage.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).count(), 0);
            assert.equal(await profilePage.getByRole('button', { name: 'Close moment', exact: true }).count(), 0);
            await profilePage.getByRole('button', { name: 'Fixture other', exact: true }).click();
            await profilePage.getByRole('button', { name: 'Refresh Today', disabled: false }).waitFor({ timeout: 20000 });
            assert.equal(await profilePage.getByRole('button', { name: 'Close moment', exact: true }).count(), 0);
            checkpoints.push({ state: 'signing out the active member closes the open moment and a different account opens without the previous viewer' });
            await profilePage.close();
            profilePage = null;
          }
          if (process.argv.includes('--moment-member-revoke')) {
            const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
            try {
              await admin.withSecurityRulesDisabled(async adminContext => {
                const db = adminContext.firestore();
                const uid = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
                const membership = doc(db, 'members', uid);
                const original = (await getDoc(membership)).data();
                assert.equal(original.enabled, true);
                assert.equal(original.profileId, 'theo');
                try {
                  await updateDoc(membership, { enabled: false });
                  await profilePage.getByText('Moment unavailable', { exact: true }).first().waitFor({ timeout: 20000 });
                  await profilePage.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).first().waitFor({ state: 'hidden', timeout: 20000 });
                  assert.equal(await profilePage.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).count(), 0);
                  await updateDoc(membership, { enabled: original.enabled });
                  await profilePage.getByRole('button', { name: 'Retry', exact: true }).last().click();
                  await profilePage.getByRole('heading', { name: 'Moment · Mira Vale', exact: true }).waitFor({ timeout: 20000 });
                  await profilePage.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).last().waitFor();
                  checkpoints.push({ state: 'an open moment hides its image on membership revocation and rechecks access after restoration' });
                } finally { await updateDoc(membership, { enabled: original.enabled }); }
              });
            } finally { await admin.cleanup(); }
          }
          if (profilePage && !process.argv.includes('--moment-live-withdrawal')) {
            await profilePage.getByRole('button', { name: 'Close moment', exact: true }).click();
            await profilePage.getByRole('button', { name: 'Close moment', exact: true }).waitFor({ state: 'hidden' });
            await profilePage.waitForTimeout(250);
            await profilePage.screenshot({ path: join(evidence, 'profile-moments.png') });
          }
        } else {
          await profilePage.getByRole('button', { name: title, exact: true }).waitFor();
        }
      }
      if (process.argv.includes('--community-feed-withdrawal') || process.argv.includes('--community-following-withdrawal')) {
        feedContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
        feedPage = await feedContext.newPage();
        const following = process.argv.includes('--community-following-withdrawal');
        await feedPage.goto(`${origin}/#/${following ? 'community/profile/mira' : 'community'}`);
        await enableSemantics(feedPage);
        await feedPage.getByRole('button', { name: 'Fixture member', exact: true }).click();
        if (following) {
          const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
          try {
            await admin.withSecurityRulesDisabled(async adminContext => {
              const db = adminContext.firestore();
              followingMemberId = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
              createdFollowing = !(await getDoc(doc(db, 'users', followingMemberId, 'followingProfiles', 'mira'))).exists();
            });
          } finally { await admin.cleanup(); }
          const follow = feedPage.getByRole('button', { name: 'Follow', exact: true });
          const unfollow = feedPage.getByRole('button', { name: 'Unfollow', exact: true });
          await follow.or(unfollow).first().waitFor();
          if (createdFollowing) await follow.click();
          await unfollow.waitFor();
          await feedPage.getByRole('button', { name: 'Community', exact: true }).last().click();
          await feedPage.getByRole('checkbox', { name: 'Following', exact: true }).click();
        }
        await feedPage.getByRole('button', { name: `Read ${title}`, exact: true }).waitFor();
        await feedPage.getByRole('button', { name: `Read ${title}`, exact: true }).scrollIntoViewIfNeeded();
      }
      if (process.argv.includes('--discovery-stories-withdrawal')) {
        discoveryContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
        async function openStorySurface(path) {
          const viewer = await discoveryContext.newPage();
          await viewer.goto(`${origin}/#/${path}`);
          await enableSemantics(viewer);
          await viewer.getByRole('button', { name: 'Fixture member', exact: true }).click();
          await viewer.mouse.move(1100, 700);
          for (let i = 0; i < 12 && !await viewer.getByRole('button', { name: title, exact: true }).isVisible(); i++) {
            await viewer.mouse.wheel(0, 600);
            await viewer.waitForTimeout(250);
          }
          await viewer.getByRole('button', { name: title, exact: true }).waitFor({ timeout: 20000 });
          await viewer.getByRole('button', { name: title, exact: true }).scrollIntoViewIfNeeded();
          return viewer;
        }
        todayPage = await openStorySurface('today');
        destinationPage = await openStorySurface('explore/destination/singapore');
      }
      if (process.argv.includes('--profile-saved-withdrawal') || process.argv.includes('--library-saved-withdrawal')) {
        savedContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
        savedPage = await savedContext.newPage();
        await savedPage.goto(postUrl);
        await enableSemantics(savedPage);
        await savedPage.getByRole('button', { name: 'Fixture member', exact: true }).click();
        await savedPage.getByRole('button', { name: 'Save', exact: true }).click();
        await savedPage.getByRole('button', { name: 'Unsave', exact: true }).waitFor();
        if (process.argv.includes('--library-saved-withdrawal')) {
          await savedPage.getByRole('button', { name: 'Saved', exact: true }).click();
          await savedPage.getByRole('checkbox', { name: 'Post', exact: true }).click();
        } else {
          await savedPage.getByRole('button', { name: 'Account', exact: true }).click();
          await savedPage.getByRole('button', { name: 'Community profile', exact: true }).click();
          await savedPage.getByRole('checkbox', { name: 'Saved stories', exact: true }).click();
        }
        await savedPage.getByRole('button', { name: title, exact: true }).waitFor();
        if (process.argv.includes('--profile-saved-author')) {
          const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
          try {
            await admin.withSecurityRulesDisabled(async adminContext => {
              const db = adminContext.firestore();
              const id = new URL(postUrl).hash.split('/').at(-1);
              const post = (await getDoc(doc(db, 'posts', id))).data();
              const authorProfile = doc(db, 'profiles', post.authorId);
              const originalProfile = (await getDoc(authorProfile)).data();
              assert.equal(originalProfile.status, 'active');
              try {
                await updateDoc(authorProfile, { status: 'disabled' });
                await savedPage.getByRole('group', { name: new RegExp(`Unavailable saved story ${id}`) }).waitFor({ timeout: 20000 });
                assert.equal(await savedPage.getByRole('button', { name: title, exact: true }).count(), 0);
                await visibleCopy('Post unavailable').waitFor({ timeout: 20000 });
              } finally {
                await updateDoc(authorProfile, { status: originalProfile.status });
              }
            });
          } finally { await admin.cleanup(); }
          await savedPage.getByRole('button', { name: process.argv.includes('--library-saved-withdrawal') ? 'Refresh Saved' : 'Refresh profile', exact: true }).click();
          await savedPage.getByRole('button', { name: title, exact: true }).waitFor();
          await named('Retry').click();
          await visiblePhoto();
          checkpoints.push({ state: 'saved story disappears when its author becomes unavailable and reappears after restoration and refresh' });
        }
      }
      authorContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
      authorPage = await authorContext.newPage();
      await authorPage.goto(postUrl);
      await enableSemantics(authorPage);
      await authorPage.getByRole('button', { name: 'Fixture owner', exact: true }).click();
      await authorPage.getByRole('button', { name: 'Manage post', exact: true }).click();
      await authorPage.getByRole('button', { name: 'Remove post', exact: true }).click();
      const confirmation = authorPage.getByRole('alertdialog');
      await confirmation.getByRole('button', { name: 'Remove post', exact: true }).click();
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await confirmation.waitFor({ state: 'hidden', timeout: 14000 });
          break;
        } catch (error) {
          const retry = confirmation.getByRole('button', { name: 'Check same request', exact: true });
          if (!await retry.isVisible()) throw error;
          await retry.click();
        }
      }
      await confirmation.waitFor({ state: 'hidden', timeout: 15000 });
      published = false;
      await visibleCopy('Post unavailable').waitFor({ timeout: 20000 });
      if (profilePage) {
        const id = new URL(postUrl).hash.split('/').at(-1);
        if (process.argv.includes('--moment-live-withdrawal')) {
          await profilePage.getByText('Moment unavailable', { exact: true }).first().waitFor({ timeout: 20000 });
          await profilePage.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).first().waitFor({ state: 'hidden', timeout: 20000 });
          assert.equal(await profilePage.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).count(), 0);
          await profilePage.screenshot({ path: join(evidence, 'moment-live-withdrawn.png') });
          await profilePage.getByRole('button', { name: 'Close moment', exact: true }).click();
          await profilePage.getByRole('button', { name: 'Close moment', exact: true }).waitFor({ state: 'hidden' });
          checkpoints.push({ state: 'an open moment hides its image when the author withdraws the story' });
        }
        if (process.argv.includes('--moment-member-revoke')) {
          const unavailableProfile = profilePage.getByText('Profile unavailable', { exact: true }).first();
          await unavailableProfile.or(profilePage.getByRole('checkbox', { name: 'Moments', exact: true })).first().waitFor({ timeout: 20000 });
          if (await unavailableProfile.isVisible()) {
            await profilePage.getByRole('button', { name: 'Retry', exact: true }).first().click();
          }
          await profilePage.getByText('No moments in the loaded posts', { exact: true }).waitFor({ timeout: 20000 });
        } else {
          await profilePage.getByRole('group', { name: `Unavailable story ${id}` }).waitFor({ timeout: 20000 });
        }
        const expectedName = process.argv.includes('--profile-moments') ? `Open moment ${title}` : title;
        assert.equal(await profilePage.getByRole('button', { name: expectedName }).count(), 0);
        await profilePage.screenshot({ path: join(evidence, 'profile-story-withdrawn.png') });
        checkpoints.push({ state: process.argv.includes('--profile-moments') ? 'a published photo appears as an author moment, opens its viewer and disappears after withdrawal' : 'an open author profile hides its story after withdrawal in another session' });
      }
      if (feedPage) {
        const id = new URL(postUrl).hash.split('/').at(-1);
        await feedPage.getByRole('group', { name: `Unavailable story ${id}` }).waitFor({ timeout: 20000 });
        assert.equal(await feedPage.getByRole('button', { name: `Read ${title}`, exact: true }).count(), 0);
        await feedPage.screenshot({ path: join(evidence, 'community-story-withdrawn.png') });
        checkpoints.push({ state: `an open ${process.argv.includes('--community-following-withdrawal') ? 'Following' : 'Community'} feed hides its story after withdrawal in another session` });
      }
      if (todayPage && destinationPage) {
        const id = new URL(postUrl).hash.split('/').at(-1);
        for (const viewer of [todayPage, destinationPage]) {
          await viewer.getByRole('group', { name: `Unavailable story ${id}` }).waitFor({ timeout: 20000 });
          assert.equal(await viewer.getByRole('button', { name: title, exact: true }).count(), 0);
        }
        await todayPage.screenshot({ path: join(evidence, 'today-story-withdrawn.png') });
        await destinationPage.screenshot({ path: join(evidence, 'destination-story-withdrawn.png') });
        checkpoints.push({ state: 'open Today and destination story grids hide their story after withdrawal in another session' });
      }
      if (savedPage) {
        const id = new URL(postUrl).hash.split('/').at(-1);
        const row = savedPage.getByRole('group', { name: new RegExp(`Unavailable saved story ${id}`) });
        await row.waitFor({ timeout: 20000 });
        assert.equal(await savedPage.getByRole('button', { name: title, exact: true }).count(), 0);
        await savedPage.screenshot({ path: join(evidence, 'saved-story-withdrawn-live.png') });
        await row.getByRole('button', { name: 'Remove unavailable story', exact: true }).click();
        await row.waitFor({ state: 'hidden' });
        checkpoints.push({ state: 'an open saved story grid hides a withdrawn post and lets the member remove its unavailable bookmark' });
      }
      assert.equal(await page.getByRole('img', { name: 'Photo attached to the travel story', exact: true }).count(), 0);
      await page.screenshot({ path: join(evidence, 'post-withdrawn-live-1440.png') });
      const revoked = await context.request.get(second.url(), { headers: { origin, authorization } });
      assert.ok([403, 404].includes(revoked.status()), `Withdrawn media returned ${revoked.status()}`);
      await page.reload();
      await enableSemantics();
      await named('Fixture member').click();
      await visibleCopy('Post unavailable').waitFor();
      checkpoints.push({ state: 'another member opens the attached place, views both uploaded photos, toggles a reaction and loses access live after withdrawal' });
    } catch (error) {
      await writeFile(join(evidence, 'withdrawal-error.txt'), `${error.stack}\nVIEWER\n${await page.locator('body').ariaSnapshot()}\nAUTHOR\n${authorPage ? await authorPage.locator('body').ariaSnapshot() : 'unavailable'}\nPROFILE\n${profilePage ? await profilePage.locator('body').ariaSnapshot() : 'unavailable'}`);
      throw error;
    } finally {
      await discoveryContext?.close();
      await feedContext?.close();
      if (sparseMomentIds.length) {
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async adminContext => {
            const db = adminContext.firestore();
            const batch = writeBatch(db);
            for (const id of sparseMomentIds) batch.delete(doc(db, 'posts', id));
            await batch.commit();
          });
        } finally { await admin.cleanup(); }
      }
      if (createdFollowing && followingMemberId) {
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async adminContext => {
            await deleteDoc(doc(adminContext.firestore(), 'users', followingMemberId, 'followingProfiles', 'mira'));
          });
        } finally { await admin.cleanup(); }
      }
      await profileContext?.close();
      await savedContext?.close();
      if ((process.argv.includes('--profile-saved-withdrawal') || process.argv.includes('--library-saved-withdrawal')) && postUrl) {
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async context => {
            const db = context.firestore();
            const memberId = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
            const id = new URL(postUrl).hash.split('/').at(-1);
            await deleteDoc(doc(db, 'users', memberId, 'bookmarks', `post:${id}`));
          });
        } finally { await admin.cleanup(); }
      }
      await authorContext?.close();
      if (published) {
        if (postUrl) await page.goto(postUrl);
        else await page.goto(`${origin}/#/community`);
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        if (!postUrl) {
          await named(`Read ${title}`).click();
          await page.waitForURL('**/#/community/post/*');
        }
        await named('Manage post').or(visibleCopy('Post unavailable')).first().waitFor();
        if (await named('Manage post').isVisible()) {
          await named('Manage post').click();
          await named('Remove post').click();
          const confirmation = page.getByRole('alertdialog');
          await confirmation.getByRole('button', { name: 'Remove post', exact: true }).click();
          for (let attempt = 0; attempt < 3; attempt++) {
            try { await confirmation.waitFor({ state: 'hidden', timeout: 14000 }); break; }
            catch (error) {
              const retry = confirmation.getByRole('button', { name: 'Check same request', exact: true });
              if (!await retry.isVisible()) throw error;
              await retry.click();
            }
          }
          await confirmation.waitFor({ state: 'hidden' });
          await visibleCopy('Post unavailable').waitFor();
        }
      }
    }
  }

  if (process.argv.includes('--post-page-video')) {
    const title = `Post page video QA ${Date.now()}`;
    const encoder = process.env.TRIPMATE_FFMPEG_PATH;
    assert.ok(encoder, 'Set TRIPMATE_FFMPEG_PATH to the local encoder');
    const buffer = execFileSync(encoder, ['-v', 'error', '-f', 'lavfi', '-i',
      'testsrc2=size=432x256:rate=24', '-t', '1.5', '-c:v', 'libx264',
      '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1'],
    { windowsHide: true, timeout: 5000 });
    let postUrl;
    let published = false;
    let authorContext;
    try {
      await named('Community').click();
      await named('New story').click();
      await enter('Post title', title);
      await enter('Travel story', 'Synthetic motion test pattern for the local desktop post page.');
      const chooser = page.waitForEvent('filechooser');
      await named('Add photos or videos').click();
      await (await chooser).setFiles({ name: 'post-page-qa.mp4', mimeType: 'video/mp4', buffer });
      await page.getByRole('img', { name: 'Video poster for the travel story' }).waitFor({ timeout: 65000 });
      await named('Preview for members').click();
      await page.getByRole('checkbox', { name: /I reviewed this story/ }).click();
      await named('Publish to members').click();
      await page.waitForURL('**/#/community/profile/*');
      await named(title).waitFor();
      published = true;
      await named(title).click();
      await page.waitForURL('**/#/community/post/*');
      postUrl = page.url();
      await page.reload();
      await enableSemantics();
      await named('Fixture member').click();
      await page.getByRole('img', { name: 'Video poster for the travel story' }).waitFor();
      const video = page.locator('video[aria-label="Travel story video"]');
      assert.equal(await video.count(), 0);
      const [response] = await Promise.all([
        page.waitForResponse(response => response.headers()['content-type'] === 'video/mp4' && new URL(response.url()).port === '7416'),
        named('Load video').click(),
      ]);
      assert.equal(response.status(), 200);
      const renditionBytes = (await response.body()).length;
      await video.waitFor();
      await video.evaluate(async player => { player.muted = true; player.loop = true; await player.play(); });
      await page.waitForFunction(() => document.querySelector('video[aria-label="Travel story video"]')?.currentTime > 0.1);
      await page.screenshot({ path: join(evidence, 'post-video-playing-1440.png') });
      const { authorization } = await response.request().allHeaders();
      assert.ok(authorization?.startsWith('Bearer '));
      if (process.argv.includes('--post-video-reconnect')) {
        try {
          await context.setOffline(true);
          await visibleCopy('Could not verify post access').waitFor({ timeout: 20000 });
          await video.waitFor({ state: 'detached' });
          await named('Retry').click();
        } finally {
          await context.setOffline(false);
        }
        await named('Load video').waitFor({ timeout: 20000 });
        await named('Load video').click();
        await video.waitFor();
        await video.evaluate(async player => { player.muted = true; player.loop = true; await player.play(); });
        await page.waitForFunction(() => document.querySelector('video[aria-label="Travel story video"]')?.currentTime > 0.1);
        checkpoints.push({ state: 'an authorized viewer retries after a simulated disconnection and can play video again after reconnecting' });
      }
      if (process.argv.includes('--post-video-membership')) {
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async adminContext => {
            const db = adminContext.firestore();
            const memberId = (await getDoc(doc(db, 'shareRecipients', 'theo'))).data().uid;
            const member = doc(db, 'members', memberId);
            const original = (await getDoc(member)).data();
            assert.equal(original.enabled, true);
            assert.equal(original.profileId, 'theo');
            try {
              const disconnected = process.argv.includes('--post-video-offline');
              if (disconnected) await context.setOffline(true);
              await updateDoc(member, { enabled: false });
              if (disconnected) {
                await visibleCopy('Could not verify post access').waitFor({ timeout: 20000 });
                const playerPresent = await video.count() > 0;
                const playerPlaying = playerPresent && !await video.evaluate(player => player.paused);
                assert.equal(playerPresent, false);
                await page.screenshot({ path: join(evidence, 'post-video-disconnected.png') });
                checkpoints.push({ state: 'video is removed and a retryable error appears after simulated disconnection', playerPresent, playerPlaying });
                await named('Retry').click();
                await context.setOffline(false);
              }
              await visibleCopy('Post unavailable').waitFor({ timeout: 20000 });
              await video.waitFor({ state: 'detached' });
              const denied = await context.request.get(response.url(), { headers: { origin, authorization } });
              assert.ok([403, 404].includes(denied.status()), `Revoked member video returned ${denied.status()}`);
            } finally {
              await context.setOffline(false);
              await updateDoc(member, { enabled: original.enabled });
            }
          });
        } finally { await admin.cleanup(); }
        await named('Retry').click();
        await named('Load video').click();
        await video.waitFor();
        await video.evaluate(async player => { player.muted = true; player.loop = true; await player.play(); });
        await page.waitForFunction(() => document.querySelector('video[aria-label="Travel story video"]')?.currentTime > 0.1);
        checkpoints.push({ state: 'membership revocation stops and removes the playing video, denies a fresh media request, and playback resumes after restoring access' });
      }
      authorContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
      const author = await authorContext.newPage();
      await author.goto(postUrl);
      await enableSemantics(author);
      await author.getByRole('button', { name: 'Fixture owner', exact: true }).click();
      await author.getByRole('button', { name: 'Manage post', exact: true }).click();
      await author.getByRole('button', { name: 'Remove post', exact: true }).click();
      const confirmation = author.getByRole('alertdialog');
      assert.equal(await video.count(), 1);
      assert.equal(await video.evaluate(player => player.paused), false);
      await confirmation.getByRole('button', { name: 'Remove post', exact: true }).click();
      await visibleCopy('Post unavailable').waitFor({ timeout: 20000 });
      await video.waitFor({ state: 'detached' });
      const revoked = await context.request.get(response.url(), { headers: { origin, authorization } });
      assert.ok([403, 404].includes(revoked.status()), `Withdrawn video returned ${revoked.status()}`);
      for (let attempt = 0; attempt < 3; attempt++) {
        try { await confirmation.waitFor({ state: 'hidden', timeout: 14000 }); break; }
        catch (error) {
          const retry = confirmation.getByRole('button', { name: 'Check same request', exact: true });
          if (!await retry.isVisible()) throw error;
          await retry.click();
        }
      }
      await confirmation.waitFor({ state: 'hidden', timeout: 15000 });
      published = false;
      await page.screenshot({ path: join(evidence, 'post-video-withdrawn-1440.png') });
      checkpoints.push({ state: 'another member played the video until author withdrawal detached the player and denied a new video request', renditionBytes });
    } finally {
      await authorContext?.close();
      if (published) {
        await page.goto(postUrl || `${origin}/#/community`);
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        if (!postUrl) await named(`Read ${title}`).click();
        await named('Manage post').or(visibleCopy('Post unavailable')).first().waitFor();
        if (!await visibleCopy('Post unavailable').isVisible()) {
          await named('Manage post').click();
          await named('Remove post').click();
          const confirmation = page.getByRole('alertdialog');
          await confirmation.getByRole('button', { name: 'Remove post', exact: true }).click();
          for (let attempt = 0; attempt < 3; attempt++) {
            try { await confirmation.waitFor({ state: 'hidden', timeout: 14000 }); break; }
            catch (error) {
              const retry = confirmation.getByRole('button', { name: 'Check same request', exact: true });
              if (!await retry.isVisible()) throw error;
              await retry.click();
            }
          }
          await confirmation.waitFor({ state: 'hidden', timeout: 15000 });
          await visibleCopy('Post unavailable').waitFor();
        }
      }
    }
  }

  if (process.argv.includes('--post-saved')) {
    let postUrl;
    let originallySaved;
    let mixedAdmin;
    const mixedOriginals = [];
    try {
      await named('Community').click();
      await named('Read Planning a day by the river').click();
      await page.waitForURL('**/#/community/post/*');
      postUrl = page.url();
      await named('Save').or(named('Unsave')).first().waitFor();
      originallySaved = await named('Unsave').isVisible();
      if (!originallySaved) {
        await named('Save').click();
        await named('Unsave').waitFor();
      }
      if (process.argv.includes('--saved-mixed')) {
        mixedAdmin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        await mixedAdmin.withSecurityRulesDisabled(async adminContext => {
          const db = adminContext.firestore();
          const uid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
          for (const [key, kind, targetId, versionId] of [
            ['place:stb-1001', 'place', 'stb-1001', ''],
            ['guide:singapore-river-and-bay:v1', 'guide', 'singapore-river-and-bay', 'v1'],
          ]) {
            const ref = doc(db, 'users', uid, 'bookmarks', key);
            const previous = await getDoc(ref);
            mixedOriginals.push({ path: ref.path, data: previous.exists() ? previous.data() : null });
            await setDoc(ref, { schema: 1, kind, targetId, versionId, savedAt: serverTimestamp() });
          }
        });
      }
      await named('Saved').click();
      if (process.argv.includes('--saved-mixed')) {
        await named('National Gallery Singapore').waitFor();
        await named('Singapore by the river and bay').waitFor();
        await named('Planning a day by the river').waitFor();
        await page.screenshot({ path: join(evidence, 'saved-mixed-1440.png') });
        checkpoints.push({ state: 'All Saved displays place, guide and authorized story cards together' });
      }
      await page.getByRole('checkbox', { name: 'Post', exact: true }).click();
      await enter('Search this saved page', 'Planning a day by the river');
      await named('Planning a day by the river').waitFor();
      await page.screenshot({ path: join(evidence, 'saved-post-1440.png') });
      await named('Planning a day by the river').click();
      await page.waitForURL(postUrl);
      await page.getByRole('textbox', { name: /^Write a comment/ }).waitFor();
      await page.goBack();
      await page.waitForURL('**/#/saved');
      checkpoints.push({ state: 'Saved opens the desktop post route and browser Back returns to Saved' });
    } finally {
      if (mixedAdmin) {
        await mixedAdmin.withSecurityRulesDisabled(async adminContext => {
          const db = adminContext.firestore();
          for (const { path, data } of mixedOriginals) {
            const ref = doc(db, path);
            if (data) await setDoc(ref, data); else await deleteDoc(ref);
          }
        });
        await mixedAdmin.cleanup();
      }
      if (postUrl && originallySaved !== undefined) {
        await page.evaluate(url => { location.hash = new URL(url).hash; }, postUrl);
        await named('Save').or(named('Unsave')).first().waitFor();
        const current = await named('Unsave').isVisible();
        if (current !== originallySaved) {
          await named(current ? 'Unsave' : 'Save').click();
          await named(originallySaved ? 'Unsave' : 'Save').waitFor();
        }
      }
    }
  }

  if (process.argv.includes('--post-page')) {
    const body = `Post page QA ${Date.now()}`;
    let sent = false;
    try {
      await page.evaluate(() => { location.hash = '#/community'; });
      await page.waitForURL('**/#/community');
      await named('Read Planning a day by the river').click();
      await page.waitForURL('**/#/community/post/*');
      const postUrl = page.url();
      await page.getByRole('textbox', { name: /^Write a comment/ }).waitFor();
      await named('Singapore by the river and bay').waitFor();
      await page.screenshot({ path: join(evidence, 'post-page-1440.png') });
      for (const width of [1024, 1280, 1920, 2560, 512]) {
        await page.setViewportSize({ width, height: 900 });
        const field = page.getByRole('textbox', { name: /^Write a comment/ });
        await paint();
        await field.waitFor();
        await field.scrollIntoViewIfNeeded().catch(async () => {
          await paint();
          await field.waitFor();
          await field.scrollIntoViewIfNeeded();
        });
        const box = await field.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width, `comment field outside ${width}px viewport`);
        await page.screenshot({ path: join(evidence, `post-page-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await enter('Write a comment', body);
      await named('Send comment').click();
      await visibleCopy(body).waitFor();
      sent = true;
      await page.screenshot({ path: join(evidence, 'post-page-comment-1440.png') });
      await named('Delete comment').click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Delete comment', exact: true }).click();
      await visibleCopy(body).waitFor({ state: 'hidden' });
      sent = false;
      await page.goBack();
      await page.waitForURL('**/#/community');
      await named('Read Planning a day by the river').waitFor();
      await page.goForward();
      await page.waitForURL(postUrl);
      await page.reload();
      await enableSemantics();
      await named('Fixture member').click();
      await page.getByRole('textbox', { name: /^Write a comment/ }).waitFor();
      await named('Singapore by the river and bay').click();
      await page.waitForURL('**/#/explore/guide/singapore-river-and-bay/v1');
      await named('Use this guide').waitFor();
      checkpoints.push({ state: 'community post page supports comments, browser navigation, member reload and the exact attached guide' });
    } finally {
      if (sent) {
        await named('Delete comment').click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Delete comment', exact: true }).click();
        await visibleCopy(body).waitFor({ state: 'hidden' });
      }
    }
  }

  if (process.argv.includes('--search-place-page')) {
    await named('Trips').click();
    await named('Search places, guides and posts').click();
    await enter('Search TripMate', 'National Gallery');
    await named('National Gallery Singapore').click();
    await page.waitForURL('**/#/explore/place/stb-1001');
    await named('Add to trip').waitFor();
    await page.getByRole('textbox', { name: /^Search TripMate/ }).waitFor({ state: 'hidden' });
    await page.screenshot({ path: join(evidence, 'search-place-page-1440.png') });
    await page.goBack();
    await page.waitForURL('**/#/trips');
    await named('Today').click();
    checkpoints.push({ state: 'global search opens a routable place page, closes its menu, and browser Back returns to Trips' });
  }

  if (process.argv.includes('--destination-create')) {
    const name = `Destination QA ${Date.now()}`;
    let createdUrl;
    try {
      await page.evaluate(() => { location.hash = '#/explore/destination/singapore'; });
      await named('Plan a trip to Singapore').click();
      await page.getByRole('button', { name: /^Destination.*Singapore/ }).waitFor();
      for (const width of [1024, 1280, 1440, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(250);
        await paint();
        const cancel = await named('Cancel').boundingBox();
        const review = await named('Review trip').boundingBox();
        assert.ok(cancel && review && cancel.x >= 0 && review.x + review.width <= width);
        assert.ok(cancel.x + cancel.width <= review.x, 'Trip form actions should remain side by side');
        await page.screenshot({ path: join(evidence, `destination-trip-form-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await named('Review trip').click();
      await visibleCopy('Enter a trip name.').waitFor();
      await enter('Trip name', name);
      await named('Cancel').click();
      await visibleCopy('Discard trip details?').waitFor();
      await named('Keep editing').click();
      await page.getByRole('button', { name: /^Trip timezone/i }).first().click();
      await named('Asia/Singapore').or(visibleCopy('Asia/Singapore')).first().click();
      if (process.argv.includes('--trip-range')) {
        await page.getByRole('switch', { name: /Set trip dates/ }).click();
        await named('Choose start date').click();
        await page.getByRole('button', { name: /^15,/ }).click();
        await named('Select date').click();
        await page.getByRole('button', { name: /^End date ·/ }).click();
        await page.getByRole('button', { name: /^17,/ }).click();
        await named('Select date').click();
        const startLabel = await page.evaluate(() => {
          const now = new Date();
          return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
            .format(new Date(now.getFullYear(), now.getMonth(), 15));
        });
        await named(startLabel).click();
        await page.getByRole('button', { name: /^22,/ }).click();
        await named('Select date').click();
        const labels = await page.evaluate(() => {
          const now = new Date();
          const format = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
          return Object.fromEntries([14, 20, 22].map(day => [day, format.format(new Date(now.getFullYear(), now.getMonth(), day))]));
        });
        await named(`End date · ${labels[22]}`).waitFor();
        await named(labels[22]).click();
        await page.getByRole('button', { name: /^14,/ }).click();
        await named('Select date').click();
        await named(`End date · ${labels[20]}`).click();
        await page.getByRole('button', { name: /^17,/ }).click();
        await named('Select date').click();
      }
      await named('Review trip').click();
      if (process.argv.includes('--trip-range')) {
        await visibleCopy('Review your trip').waitFor();
        assert.match(await page.locator('body').ariaSnapshot(), /Start date .* 14 End date .* 17/);
      }
      await page.screenshot({ path: join(evidence, 'destination-trip-review.png') });
      await named('Create private trip').click();
      await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash));
      createdUrl = page.url();
      await visibleCopy(name).waitFor();
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await visibleCopy(name).waitFor();
      for (let attempt = 0; attempt < 30; attempt++) {
        if (/Singapore/.test(await page.locator('body').ariaSnapshot())) break;
        await page.waitForTimeout(100);
      }
      assert.match(await page.locator('body').ariaSnapshot(), /Singapore/);
      if (process.argv.includes('--trip-workspace-vi')) {
        await named('Account').click();
        await named('English').click();
        await named('Tiếng Việt').click();
        await named('Đóng').click();
        await named('Thêm ngày').click();
        await named('Thêm hoạt động').click();
        await page.getByRole('checkbox', { name: 'Hoạt động tự tạo', exact: true }).click();
        await enter('Tên hoạt động', 'Hoạt động thử');
        await named('Áp dụng vào bản nháp').click();
        await named('Lưu thay đổi').waitFor();
        await page.screenshot({ path: join(evidence, 'vietnamese-trip-draft.png') });
        await named('Lưu thay đổi').click();
        await visibleCopy('Đã lưu thay đổi.').waitFor();
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await page.getByRole('checkbox', { name: 'Ngày 2', exact: true }).click();
        await named('Tác vụ cho Hoạt động thử').click();
        await page.getByRole('menuitem', { name: 'Xóa hoạt động', exact: true }).click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Hủy', exact: true }).click();
        await named('Tác vụ cho Hoạt động thử').click();
        await page.getByRole('menuitem', { name: 'Xóa hoạt động', exact: true }).click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa hoạt động', exact: true }).click();
        await named('Lưu thay đổi').click();
        await visibleCopy('Đã lưu thay đổi.').waitFor();
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await page.getByRole('checkbox', { name: 'Ngày 2', exact: true }).click();
        await page.waitForFunction(() => Array.from(document.querySelectorAll('flt-semantics')).some(node =>
          (node.textContent || '').includes('Chưa có điểm dừng') || (node.getAttribute('aria-label') || '').includes('Chưa có điểm dừng')));
        assert.equal(await named('Tác vụ cho Hoạt động thử').count(), 0);
        await named('Tài khoản').click();
        await named('Tiếng Việt').click();
        await named('English').click();
        await named('Close').click();
        checkpoints.push({ state: 'Vietnamese itinerary adds a day and activity, saves, cancels removal, removes it and verifies persistence' });
      }
      if (process.argv.includes('--check-creation-recovery')) {
        const memberContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
        try {
          const member = await memberContext.newPage();
          await member.goto(`${origin}/#/trips`);
          await enableSemantics(member);
          await member.getByRole('button', { name: 'Fixture member', exact: true }).click();
          await member.getByRole('button', { name: 'Check recent creations', exact: true }).click();
          await member.getByRole('button', { name: 'Recheck requests', exact: true }).waitFor({ timeout: 30000 });
          assert.equal(await member.getByRole('button', { name: `Open ${name}`, exact: true }).count(), 0);
          assert.doesNotMatch(await member.locator('body').ariaSnapshot(), new RegExp(name));
        } finally { await memberContext.close(); }
        if (process.argv.includes('--trip-recovery-vi')) {
          await named('Account').click();
          await named('English').click();
          await named('Tiếng Việt').click();
          await named('Đóng').click();
        }
        await named(process.argv.includes('--trip-recovery-vi') ? 'Tất cả chuyến đi' : 'All trips').click();
        await page.waitForURL('**/#/trips');
        if (process.argv.includes('--trip-recovery-vi')) {
          await page.getByRole('checkbox', { name: 'Sắp tới', exact: true }).click();
          await page.waitForFunction(() => Array.from(document.querySelectorAll('flt-semantics')).some(node =>
            (node.textContent || '').includes('Không có chuyến đi phù hợp với bộ lọc.')));
          await page.getByRole('checkbox', { name: 'Tất cả chuyến đi', exact: true }).click();
        }
        await named(process.argv.includes('--trip-recovery-vi') ? 'Kiểm tra yêu cầu tạo chuyến gần đây' : 'Check recent creations').click();
        const openLabel = `${process.argv.includes('--trip-recovery-vi') ? 'Mở' : 'Open'} ${name}`;
        await named(openLabel).waitFor({ timeout: 30000 });
        await page.screenshot({ path: join(evidence, 'recent-creation-confirmed.png') });
        await named(openLabel).click();
        await page.waitForURL(createdUrl);
        await visibleCopy(name).waitFor();
        if (process.argv.includes('--trip-recovery-vi')) {
          await named('Tài khoản').click();
          await named('Tiếng Việt').click();
          await named('English').click();
          await named('Close').click();
        }
        checkpoints.push({ state: 'another member could not see the owner request; after reload the owner checked its confirmed binding and opened the same trip' });
      }
      if (process.argv.includes('--trip-range')) {
        await named('Day 4').or(page.getByRole('checkbox', { name: 'Day 4', exact: true })).first().waitFor();
        await page.screenshot({ path: join(evidence, 'destination-trip-range-reloaded.png') });
        await named('Day 3').or(page.getByRole('checkbox', { name: 'Day 3', exact: true })).first().click();
        await named('Add activity').click();
        await page.getByRole('checkbox', { name: 'Custom activity', exact: true }).click();
        await enter('Activity title', 'Synthetic range activity');
        await named('Apply to draft').click();
        await named('Save changes').click();
        await visibleCopy('Changes saved.').waitFor();
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await named('Day 3').or(page.getByRole('checkbox', { name: 'Day 3', exact: true })).first().click();
        await named('Actions for Synthetic range activity').waitFor();
        const tripId = new URL(createdUrl).hash.split('/').at(-1);
        assert.match(tripId, /^[A-Za-z0-9]{20}$/);
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async context => {
            const db = context.firestore();
            const meta = (await getDoc(doc(db, 'tripMeta', tripId))).data();
            assert.equal(meta.title, name);
            assert.equal(meta.creationIntent.initialDayCount, 4);
            const original = meta.creationIntent;
            const hash = value => createHash('sha256').update(String(value)).digest('hex');
            const digest = hash(['create-v1', original.destinationId, original.zone, original.startDay ?? '-',
              original.origin?.digest ?? '-', hash(original.title), hash(original.destinationName ?? ''), original.initialDayCount].join('|'));
            const journal = (await getDoc(doc(db, 'users', meta.ownerId, 'recoveryJournal', meta.createOperationId))).data();
            assert.equal(journal.digest, digest);
          });
        } finally { await admin.cleanup(); }
        checkpoints.push({ state: 'changing the start retained the end; editing day three preserved its activity and the original four-day creation binding' });
      }
      await page.screenshot({ path: join(evidence, 'destination-trip-reloaded.png') });
      checkpoints.push({ state: 'destination prefill, five desktop action layouts, validation and keeping a dirty form lead to a Singapore trip that survives reload' });
    } catch (error) {
      await writeFile(join(evidence, 'destination-error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
      await page.screenshot({ path: join(evidence, 'destination-error.png') });
      throw error;
    } finally {
      if (createdUrl) {
        await page.goto(createdUrl);
        await page.reload();
        await enableSemantics();
        if (await named('Fixture owner').count()) await named('Fixture owner').click();
        const actions = named('Trip actions').or(named('Tác vụ chuyến đi')).first();
        await actions.waitFor();
        const vietnamese = await named('Tác vụ chuyến đi').isVisible();
        await actions.click();
        const deleteLabel = vietnamese ? 'Xóa chuyến đi' : 'Delete trip';
        await page.getByRole('menuitem', { name: deleteLabel, exact: true }).click();
        await page.getByRole('alertdialog').getByRole('button', { name: deleteLabel, exact: true }).click();
        await page.waitForURL('**/#/trips');
        if (vietnamese) {
          await named('Tài khoản').click();
          await named('Tiếng Việt').click();
          await named('English').click();
          await named('Close').click();
        }
      }
    }
    await named('Today').click();
  }

  if (process.argv.includes('--saved-guide-page')) {
    let originalSaved;
    const guideUrl = '#/explore/guide/singapore-river-and-bay/v1';
    try {
      await page.evaluate(hash => { location.hash = hash; }, guideUrl);
      await named('Save').or(named('Unsave')).first().waitFor();
      originalSaved = await named('Unsave').count() > 0;
      if (!originalSaved) {
        await named('Save').click();
        await named('Unsave').waitFor();
      }
      await named('Saved').click();
      await page.waitForURL('**/#/saved');
      if (await named('Clear search').count()) await named('Clear search').click();
      await page.getByRole('checkbox', { name: 'Guide', exact: true }).click();
      await named('Singapore by the river and bay').waitFor();
      await page.getByRole('img', { name: /Marina Bay, Singapore.*Matti Blume.*CC BY-SA 4.0/ }).waitFor();
      await page.screenshot({ path: join(evidence, 'saved-guide-1440.png') });
      await enter('Search this saved page', 'zzzz-no-saved-guide');
      await visibleCopy('No matches on this page').waitFor();
      await page.screenshot({ path: join(evidence, 'saved-search-empty-1440.png') });
      await named('Clear search').last().click();
      await named('Singapore by the river and bay').waitFor();
      for (const width of [1024, 1280, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({ path: join(evidence, `saved-guide-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await named('Account').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      await named('Đóng').click();
      await page.getByRole('checkbox', { name: 'Cẩm nang', exact: true }).waitFor();
      await page.getByRole('textbox', { name: /^Tìm trong trang đã lưu này/ }).waitFor();
      await page.screenshot({ path: join(evidence, 'saved-guide-vi-1440.png') });
      await named('Tài khoản').click();
      await named('Tiếng Việt').click();
      await named('English').click();
      await named('Close').click();
      await page.getByRole('button', { name: /^Remove saved guide Singapore by the river and bay/ }).click();
      await visibleCopy('No matches on this page').or(visibleCopy('Nothing saved here yet')).first().waitFor();
      checkpoints.push({ state: 'saved guides show a real cover, page-scoped search and immediate removal' });
    } finally {
      if (originalSaved !== undefined) {
        await page.evaluate(hash => { location.hash = hash; }, guideUrl);
        await named('Save').or(named('Unsave')).first().waitFor();
        const currentSaved = await named('Unsave').count() > 0;
        if (currentSaved !== originalSaved) {
          await named(originalSaved ? 'Save' : 'Unsave').click();
          await named(originalSaved ? 'Unsave' : 'Save').waitFor();
        }
      }
    }
    await named('Today').click();
  }

  if (process.argv.includes('--saved-place-page')) {
    let originalSaved;
    try {
      await page.evaluate(() => { location.hash = '#/explore/place/stb-1001'; });
      await named('Save').or(named('Unsave')).first().waitFor();
      originalSaved = await named('Unsave').count() > 0;
      if (!originalSaved) {
        await named('Save').click();
        await named('Unsave').waitFor();
      }
      await named('Saved').click();
      await page.waitForURL('**/#/saved');
      if (await named('Clear search').count()) await named('Clear search').click();
      await page.getByRole('checkbox', { name: 'Place', exact: true }).click();
      await enter('Search this saved page', 'National Gallery');
      await page.getByRole('img', { name: /National Gallery from the Padang.*Orderinchaos.*CC BY-SA 4.0/ }).waitFor();
      await page.screenshot({ path: join(evidence, 'saved-place-1440.png') });
      await named('National Gallery Singapore').click();
      await page.waitForURL('**/#/explore/place/stb-1001');
      await named('Unsave').click();
      await named('Save').waitFor();
      await page.goBack();
      await page.waitForURL('**/#/saved');
      await visibleCopy('No matches on this page').or(visibleCopy('Nothing saved here yet')).first().waitFor();
      assert.equal(await named('Open').count(), 0);
      await page.screenshot({ path: join(evidence, 'saved-after-place-unsave.png') });
      checkpoints.push({ state: 'Saved opens the desktop place page and refreshes after unsaving and browser Back' });
    } finally {
      if (originalSaved !== undefined) {
        await page.evaluate(() => { location.hash = '#/explore/place/stb-1001'; });
        await named('Save').or(named('Unsave')).first().waitFor();
        const currentSaved = await named('Unsave').count() > 0;
        if (currentSaved !== originalSaved) {
          await named(originalSaved ? 'Save' : 'Unsave').click();
          await named(originalSaved ? 'Unsave' : 'Save').waitFor();
        }
      }
    }
    await named('Today').click();
  }

  if (process.argv.includes('--search-guide-page')) {
    await named('Trips').click();
    await named('Search places, guides and posts').click();
    await enter('Search TripMate', 'Singapore by the river');
    await named('Singapore by the river and bay').click();
    await page.waitForURL('**/#/explore/guide/singapore-river-and-bay/v1');
    await named('Use this guide').waitFor();
    await page.getByRole('textbox', { name: /^Search TripMate/ }).waitFor({ state: 'hidden' });
    await named('Place · National Gallery Singapore').waitFor();
    await page.getByRole('img', { name: /National Gallery from the Padang.*Orderinchaos.*CC BY-SA 4.0/ }).waitFor();
    await page.screenshot({ path: join(evidence, 'search-guide-page-1440.png') });
    await named('Place · National Gallery Singapore').click();
    await page.waitForURL('**/#/explore/place/stb-1001');
    await named('Add to trip').waitFor();
    await page.goBack();
    await page.waitForURL('**/#/explore/guide/singapore-river-and-bay/v1');
    await named('Use this guide').waitFor();
    await named('Today').click();
    checkpoints.push({ state: 'search opens a desktop guide and a linked place returns to that guide' });
  }

  if (process.argv.includes('--today-no-next')) {
    await page.getByRole('button', { name: /Choose a trip/ }).click();
    await page.getByRole('menuitem', { name: / · Active$/ }).first().click();
    await named('Open Trip Editor').waitFor();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('flt-semantics')).some(node =>
      (node.textContent || '').includes('No timed activity ahead in the confirmed plan.')));
    await named('My trips').waitFor();
    assert.equal(await named('View itinerary').count(), 0);
    await page.screenshot({ path: join(evidence, 'today-no-next.png') });
    checkpoints.push({ state: 'active trip without a timed next stop retains its empty state and editor action' });
  }

  if (process.argv.includes('--today-next-stop')) {
    const title = 'Singapore City Break';
    let tripUrl;
    let clockAdjusted = false;
    try {
      await quickCreate.click();
      await named('Trip').click();
      await enter('Trip name', title);
      await page.getByRole('button', { name: /^Destination/i }).first().click();
      await named('Singapore').or(visibleCopy('Singapore')).first().click();
      await page.getByRole('button', { name: /^Trip timezone/i }).first().click();
      await named('Asia/Singapore').or(visibleCopy('Asia/Singapore')).first().click();
      await page.getByRole('switch', { name: /Set trip dates/ }).click();
      await named('Choose start date').click();
      const day = await page.evaluate(() => new Date().getDate());
      await page.getByRole('button', { name: new RegExp(`^${day},`) }).click();
      await named('Select date').click();
      await named('Review trip').click();
      await named('Create private trip').click();
      await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash));
      tripUrl = page.url();
      await named('Add activity').click();
      await page.getByRole('checkbox', { name: 'Place', exact: true }).click();
      await enter('Find a place', 'National Gallery Singapore');
      await page.getByRole('button', { name: /^National Gallery Singapore/ }).click();
      await page.getByRole('button', { name: /^Timing/ }).click();
      await page.getByRole('menuitem', { name: 'Fixed local', exact: true }).click();
      await enter('Local time', '10:00');
      await enter('Duration in minutes', '120');
      await named('Apply to draft').click();
      await named('Save changes').click();
      await named('Save changes').waitFor({ state: 'hidden' });
      const localToday = await page.evaluate(() => {
        const today = new Date();
        return [today.getFullYear(), today.getMonth(), today.getDate()];
      });
      await page.clock.setFixedTime(
        new Date(Date.UTC(localToday[0], localToday[1], localToday[2], 1)),
      );
      clockAdjusted = true;
      await named('Today').click();
      await page.waitForURL('**/#/today');
      {
        await named('Refresh Today').waitFor();
        const chooser = page.getByRole('button', { name: /Trip context/ });
        if (await chooser.count()) {
          await chooser.click();
          await writeFile(join(evidence, 'trip-picker-open-aria.txt'), await page.locator('body').ariaSnapshot());
          await page.getByRole('menuitem', { name: new RegExp(`^${title}`) }).click();
          await writeFile(join(evidence, 'trip-picker-selected-aria.txt'), await page.locator('body').ariaSnapshot());
        }
        await named('View itinerary').waitFor();
        const todayState = await page.locator('body').ariaSnapshot();
        assert.ok(todayState.includes(title) && todayState.includes('10:00 NEXT · TODAY National Gallery Singapore'));
      }
      if (process.argv.includes('--today-next-stop-vi')) {
        const language = await page.evaluate(() => localStorage.getItem('tripmate.afterglow.language.v1') || 'en');
        if (language !== 'vi') {
          await named('Account').click();
          await named('English').click();
          await named('Tiếng Việt').click();
          await named('Hôm nay').click();
          await page.waitForURL('**/#/today');
        }
        await named('Refresh Today').or(named('Làm mới Hôm nay')).waitFor();
        await named('Xem lịch trình').waitFor();
        await visibleCopy('Một ngày của bạn tại Singapore.').waitFor();
        if (process.argv.includes('--full-page-01-01')) {
          await page.setViewportSize({ width: 1440, height: 900 });
          await paint();
          await page.screenshot({ path: join(evidence, 'today-active-1440.png') });
          await page.setViewportSize({ width: 1440, height: 1994 });
          await paint();
          await page.screenshot({ path: join(evidence, 'full-page-01-01-today.png'), scale: 'css' });
          checkpoints.push({ state: 'frame 01.01 Vietnamese active Today captured', viewport: { width: 1440, height: 1994 } });
          await page.setViewportSize({ width: 1440, height: 900 });
        }
        await page.mouse.move(1100, 700);
        await page.mouse.wheel(0, 1000);
        const activityVi = page.getByRole('button', { name: /^10:00 National Gallery Singapore/ }).first();
        await activityVi.waitFor();
        await activityVi.click();
        await named('Đánh dấu hoàn thành').click();
        const completedVi = page.getByRole('button', { name: /^10:00 National Gallery Singapore.*Đã hoàn thành/ }).first();
        await completedVi.waitFor();
        await completedVi.click();
        await named('Hoàn tác tiến độ').click();
        await completedVi.waitFor({ state: 'hidden' });
        await page.screenshot({ path: join(evidence, 'vietnamese-today-active.png') });
        await named('Tài khoản').click();
        await named('Tiếng Việt').click();
        await named('English').click();
        await named('Today').click();
        await page.waitForURL('**/#/today');
        await named('Refresh Today').waitFor();
        await named('View itinerary').waitFor();
        checkpoints.push({ state: 'Vietnamese active Today shows the next stop and can complete and undo its activity' });
      }
      await visibleCopy('Your day in Singapore').waitFor();
      if (!process.argv.includes('--full-page-01-01')) {
      await named('My trips').click();
      await page.waitForURL('**/#/trips');
      await named('Today').click();
      await named('View itinerary').waitFor();
      await named('Explore Singapore').waitFor();
      await page.getByRole('img', { name: 'Marina Bay, Singapore', exact: true }).waitFor();
      for (const width of [512, 1024, 1280, 1440, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await named('View itinerary').waitFor();
        const box = await named('View itinerary').boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width);
        await page.screenshot({ path: join(evidence, `today-next-stop-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, 850);
      await paint();
      await page.screenshot({ path: join(evidence, 'today-content-1440.png') });
      await writeFile(join(evidence, 'today-content-aria.txt'), await page.locator('body').ariaSnapshot());
      const activity = page.getByRole('button', { name: /^10:00 National Gallery Singapore/ }).first();
      await activity.click();
      await page.getByRole('button', { name: /^10:00 National Gallery Singapore.*Planned duration · 120 min/ }).waitFor();
      await named('Mark complete').waitFor();
      await page.screenshot({ path: join(evidence, 'today-activity-expanded.png') });
      await named('Mark complete').click();
      const completedActivity = page.getByRole('button', { name: /^10:00 National Gallery Singapore.*Completed/ }).first();
      await completedActivity.waitFor();
      await paint();
      const completedBox = await completedActivity.boundingBox();
      assert.ok(completedBox && completedBox.y >= 64 && completedBox.y < 900, 'The updated activity stays in view');
      await completedActivity.click();
      await named('Undo progress').click();
      await page.getByRole('button', { name: /^10:00 National Gallery Singapore.*Completed/ }).waitFor({ state: 'hidden' });
      const restoredActivity = page.getByRole('button', { name: /^10:00 National Gallery Singapore.*120 min/ }).first();
      await restoredActivity.waitFor();
      await paint();
      const restoredBox = await restoredActivity.boundingBox();
      assert.ok(restoredBox && restoredBox.y >= 64 && restoredBox.y < 900, 'The restored activity stays in view');
      const placeSaved = page.getByRole('button', { name: 'Remove saved place National Gallery Singapore', exact: true });
      const placeUnsaved = page.getByRole('button', { name: 'Save place National Gallery Singapore', exact: true });
      await placeSaved.or(placeUnsaved).first().waitFor();
      const placeWasSaved = await placeSaved.count() > 0;
      let placeChanged = false;
      try {
        await (placeWasSaved ? placeSaved : placeUnsaved).click();
        placeChanged = true;
        await (placeWasSaved ? placeUnsaved : placeSaved).waitFor();
        await (placeWasSaved ? placeUnsaved : placeSaved).click();
        placeChanged = false;
        await (placeWasSaved ? placeSaved : placeUnsaved).waitFor();
      } finally {
        if (placeChanged) await (placeWasSaved ? placeUnsaved : placeSaved).click();
      }
      await named('National Gallery Singapore').click();
      await page.waitForURL('**/#/explore/place/stb-1001');
      await named('Add to trip').waitFor();
      let detailChanged = false;
      try {
        await named(placeWasSaved ? 'Unsave' : 'Save').click();
        detailChanged = true;
        await named(placeWasSaved ? 'Save' : 'Unsave').waitFor();
        await page.goBack();
        await (placeWasSaved ? placeUnsaved : placeSaved).waitFor();
      } finally {
        if (detailChanged) {
          if (!page.url().includes('/explore/place/stb-1001')) await page.goForward();
          await named(placeWasSaved ? 'Save' : 'Unsave').click();
          await named(placeWasSaved ? 'Unsave' : 'Save').waitFor();
        }
      }
      await page.getByRole('img', { name: /National Gallery from the Padang.*Orderinchaos.*CC BY-SA 4.0/ }).first().waitFor();
      await named('Arts in the Civic District').waitFor();
      await named('Singapore by the river and bay').waitFor();
      await page.screenshot({ path: join(evidence, 'place-page-1440.png') });
      await named('Arts in the Civic District').click();
      await page.waitForURL('**/#/explore/guide/singapore-civic-district-arts/v1');
      await named('Use this guide').waitFor();
      await page.screenshot({ path: join(evidence, 'guide-page-1440.png') });
      await page.goBack();
      await page.waitForURL('**/#/explore/place/stb-1001');
      await named('Arts in the Civic District').waitFor();
      await page.getByRole('button', { name: /^(Save guide|Remove saved guide) Arts in the Civic District$/ }).waitFor();
      await page.mouse.move(1100, 700);
      for (let i = 0; i < 4 && !(await named('Sultan Mosque').isVisible()); i++) {
        await page.mouse.wheel(0, 500);
        await page.waitForTimeout(150);
      }
      await named('Sultan Mosque').waitFor();
      await page.screenshot({ path: join(evidence, 'place-related-1440.png') });
      await named('Sultan Mosque').click();
      await page.waitForURL('**/#/explore/place/stb-1002');
      await named('Add to trip').waitFor();
      await page.goBack();
      await page.waitForURL('**/#/explore/place/stb-1001');
      await page.goBack();
      await named('National Gallery Singapore').waitFor();
      await page.goForward();
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, -1500);
      await named('Add to trip').waitFor();
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await named('Add to trip').waitFor();
      assert.match(page.url(), /#\/explore\/place\/stb-1001$/);
      await named('Arts in the Civic District').waitFor();
      await page.getByRole('button', { name: /^(Save guide|Remove saved guide) Arts in the Civic District$/ }).waitFor();
      const outsideChooser = { x: 0, y: 80, width: 880, height: 600 };
      await paint();
      const chooserBackground = await page.screenshot({ clip: outsideChooser });
      await named('Add to trip').click();
      await named('Close trip chooser').waitFor();
      await named('Continue').waitFor();
      assert.equal(await named('Continue').isDisabled(), true);
      await paint();
      assert.equal(await pixels(await page.screenshot({ clip: outsideChooser })), await pixels(chooserBackground), 'The trip chooser must not dim the surrounding page');
      await page.screenshot({ path: join(evidence, 'place-trip-chooser-1440.png') });
      for (const width of [1024, 1280, 1920, 2560]) {
        await named('Close trip chooser').click();
        await named('Close trip chooser').waitFor({ state: 'hidden' });
        await page.setViewportSize({ width, height: 900 });
        await named('Add to trip').click();
        await named('Close trip chooser').waitFor();
        const closeBox = await named('Close trip chooser').boundingBox();
        const continueBox = await named('Continue').boundingBox();
        assert.ok(closeBox && continueBox && closeBox.x >= 0 && closeBox.x + closeBox.width <= width && continueBox.y + continueBox.height <= 900);
        await page.screenshot({ path: join(evidence, `place-trip-chooser-${width}.png`) });
      }
      await named('Close trip chooser').click();
      await named('Close trip chooser').waitFor({ state: 'hidden' });
      await page.setViewportSize({ width: 1440, height: 900 });
      await named('Add to trip').click();
      await named('Close trip chooser').waitFor();
      await page.keyboard.press('Escape');
      await named('Close trip chooser').waitFor({ state: 'hidden' });
      await page.keyboard.press('Enter');
      await named('Close trip chooser').waitFor();
      await page.getByRole('button', { name: new RegExp(`^${title} Singapore`) }).click();
      await named('Continue').click();
      await page.waitForURL(url => url.hash.startsWith(new URL(tripUrl).hash));
      await named('Add National Gallery Singapore').click();
      await named('Apply to draft').click();
      await named('Save changes').click();
      await visibleCopy('Changes saved.').waitFor();
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await named('Today').click();
      await named('View itinerary').waitFor();
      {
        const chooser = page.getByRole('button', { name: /Choose a trip/ });
        if (await chooser.count()) {
          await chooser.click();
          await page.getByRole('menuitem', { name: new RegExp(`^${title}`) }).click();
        }
      }

      await named('Explore Singapore').waitFor();
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, 850);
      const linkedPlace = page.getByRole('button', { name: /National Gallery Singapore.*Duration unknown/ });
      await linkedPlace.waitFor();
      await linkedPlace.getByRole('img', { name: /National Gallery from the Padang.*Orderinchaos.*CC BY-SA 4.0/ }).waitFor();
      await page.screenshot({ path: join(evidence, 'today-place-linked-1440.png') });
      await named('View places').click();
      await page.getByRole('checkbox', { name: 'Places', checked: true }).waitFor();
      assert.match(page.url(), /destination=singapore/);
      await named('Today').click();
      await named('Explore Singapore').waitFor();
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, 850);
      await page.mouse.wheel(0, 800);
      await named('View guides').waitFor();
      const saved = page.getByRole('button', { name: 'Remove saved guide Arts in the Civic District', exact: true });
      const unsaved = page.getByRole('button', { name: 'Save guide Arts in the Civic District', exact: true });
      await saved.or(unsaved).first().waitFor();
      const wasSaved = await saved.count() > 0;
      let changed = false;
      try {
        await (wasSaved ? saved : unsaved).click();
        changed = true;
        await (wasSaved ? unsaved : saved).waitFor();
        await (wasSaved ? unsaved : saved).click();
        changed = false;
        await (wasSaved ? saved : unsaved).waitFor();
      } finally {
        if (changed) await (wasSaved ? unsaved : saved).click();
      }
      await page.screenshot({ path: join(evidence, 'today-suggested-guides-1440.png') });
      await named('Arts in the Civic District').click();
      await page.waitForURL('**/#/explore/guide/singapore-civic-district-arts/v1');
      await named('Use this guide').waitFor();
      await page.goBack();
      await page.waitForURL('**/#/today');
      await named('Explore Singapore').waitFor();
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, 1600);
      await named('View guides').click();
      await page.getByRole('checkbox', { name: 'Guides', checked: true }).waitFor();
      assert.match(page.url(), /destination=singapore/);
      await named('Today').click();
      await page.getByRole('button', { name: 'Refresh Today', disabled: false }).waitFor();
      await named('Explore Singapore').waitFor();
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, 1600);
      await named('View guides').waitFor();
      await page.mouse.wheel(0, 900);
      await paint();
      const storyTitle = 'Planning a day by the river';
      const storySaved = page.getByRole('button', { name: `Remove saved story ${storyTitle}`, exact: true });
      const storyUnsaved = page.getByRole('button', { name: `Save story ${storyTitle}`, exact: true });
      await storySaved.or(storyUnsaved).first().waitFor();
      const storyWasSaved = await storySaved.count() > 0;
      let storyChanged = false;
      try {
        await (storyWasSaved ? storySaved : storyUnsaved).click();
        storyChanged = true;
        await (storyWasSaved ? storyUnsaved : storySaved).waitFor();
        await (storyWasSaved ? storyUnsaved : storySaved).click();
        storyChanged = false;
        await (storyWasSaved ? storySaved : storyUnsaved).waitFor();
      } finally {
        if (storyChanged) await (storyWasSaved ? storyUnsaved : storySaved).click();
      }
      await page.screenshot({ path: join(evidence, 'today-community-1440.png') });
      await named(storyTitle).click();
      await page.waitForURL('**/#/community/post/*');
      await page.goBack();
      await page.waitForURL('**/#/today');
      await page.evaluate(() => { location.hash = '#/community'; });
      await named('New story').waitFor();
      await named('Today').click();
      await page.mouse.wheel(0, -3000);
      await named('Explore Singapore').click();
      await page.waitForURL('**/#/explore/destination/singapore');
      await named('Plan a trip to Singapore').waitFor();
      await page.getByRole('img', { name: /Marina Bay, Singapore.*Matti Blume.*CC BY-SA 4.0/ }).first().waitFor();
      await page.getByRole('img', { name: /Pagoda Street.*kallerna.*CC BY-SA 4.0/ }).first().waitFor();
      await page.getByRole('img', { name: /Supertree Grove.*Mustang Joe.*CC0 1.0/ }).first().waitFor();
      await paint();
      await page.screenshot({ path: join(evidence, 'destination-page-1440.png') });
      for (const width of [1024, 1280, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await paint();
        const actionBox = await named('Plan a trip to Singapore').boundingBox();
        assert.ok(actionBox && actionBox.x >= 0 && actionBox.x + actionBox.width <= width);
        await page.screenshot({ path: join(evidence, `destination-page-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await named('Plan a trip to Singapore').click();
      await page.getByRole('textbox', { name: /^Trip name/ }).waitFor();
      await page.getByRole('button', { name: /^Destination.*Singapore/ }).waitFor();
      await named('Cancel creation').click();
      await named('Plan a trip to Singapore').waitFor();
      await page.screenshot({ path: join(evidence, 'destination-return-1440.png') });
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, 650);
      await named('National Gallery Singapore').waitFor();
      await page.screenshot({ path: join(evidence, 'destination-places-1440.png') });
      await page.mouse.wheel(0, 450);
      await named('ArtScience Museum').waitFor();
      await page.getByRole('img', { name: /ArtScience Museum.*Basile Morin.*CC BY-SA 4.0/ }).first().waitFor();
      await page.screenshot({ path: join(evidence, 'destination-six-places-1440.png') });
      await named('ArtScience Museum').click();
      await page.waitForURL('**/#/explore/place/stb-1027');
      await page.getByRole('button', { name: 'Basile Morin · CC BY-SA 4.0', exact: true }).click();
      await page.getByRole('alertdialog').getByRole('textbox', { name: /330 px source thumbnail/ }).waitFor();
      await named('Close').click();
      await page.goBack();
      await page.waitForURL('**/#/explore/destination/singapore');
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, -550);
      await named('National Gallery Singapore').click();
      await page.waitForURL('**/#/explore/place/stb-1001');
      await named('Add to trip').waitFor();
      await page.goBack();
      await page.waitForURL('**/#/explore/destination/singapore');
      await page.getByRole('group', { name: /^Singapore Southeast Asia/ }).waitFor();
      await paint();
      await page.mouse.move(1100, 700);
      for (let i = 0; i < 5 && !(await named('Planning a day by the river').isVisible()); i++) {
        await page.mouse.wheel(0, 900);
        await page.waitForTimeout(150);
      }
      await named('Planning a day by the river').waitFor();
      await page.mouse.wheel(0, 600);
      await paint();
      await page.screenshot({ path: join(evidence, 'destination-stories-1440.png') });
      await named('Planning a day by the river').click();
      await page.waitForURL('**/#/community/post/*');
      await page.goBack();
      await page.waitForURL('**/#/explore/destination/singapore');
      await named('Today').click();
      await named('View itinerary').waitFor();
      await named('View itinerary').click();
      await page.waitForURL(url => url.hash.includes('/trips/') && url.hash.includes('day=0'));
      await writeFile(join(evidence, 'itinerary-aria.txt'), await page.locator('body').ariaSnapshot());
      await page.getByRole('group', { name: /10:00.*National Gallery Singapore/ }).or(page.getByRole('button', { name: /^10:00 National Gallery Singapore/ })).first().waitFor();
      checkpoints.push({ state: 'active Singapore trip opens its next stop, destination, place, guide and story; activity completion and undo are confirmed, filtered routes work and Saved states are restored' });
      }
    } catch (error) {
      await page.screenshot({ path: join(evidence, 'today-next-error.png') }).catch(() => {});
      await writeFile(join(evidence, 'today-next-error.txt'), `${page.url()}\nERROR: ${error.stack || error}\n${await page.locator('body').ariaSnapshot()}`).catch(() => {});
      throw error;
    } finally {
      if (clockAdjusted) await page.clock.setFixedTime(new Date());
      if (tripUrl) {
        try {
          const itemCancel = page.getByRole('button', { name: /^(Cancel|Hủy)$/ }).last();
          if (await itemCancel.isVisible()) await itemCancel.click();
          const discard = page.getByRole('alertdialog').getByRole('button', {
            name: /Discard changes|Bỏ thay đổi/,
          });
          if (await discard.count()) await discard.click();
          await page.goto(`${origin}/#/today`);
          await enableSemantics();
          if (await named('Fixture owner').count()) {
            await named('Fixture owner').click();
            await named('Refresh Today').or(named('Làm mới Hôm nay')).waitFor();
          }
          await page.goto(tripUrl);
          await enableSemantics();
          const tripActions = named('Trip actions').or(named('Tác vụ chuyến đi')).first();
          await tripActions.waitFor();
          await tripActions.click();
          await page.getByRole('menuitem', { name: /Delete trip|Xóa chuyến đi/ }).click();
          await page.getByRole('alertdialog').getByRole('button', { name: /Delete trip|Xóa chuyến đi/ }).click();
          await page.waitForURL('**/#/trips');
        } catch (error) {
          await writeFile(join(evidence, 'cleanup-error.txt'), `${error.stack || error}\n${await page.locator('body').ariaSnapshot()}`).catch(() => {});
          process.exitCode = 1;
        }
      }
    }
  }

  if (process.argv.includes('--first-trip-photo')) {
    const title = `First trip photo QA ${Date.now()}`;
    let published = false;
    let memberContext;
    let postUrl;
    const removePost = async () => {
      const confirm = page.getByRole('alertdialog');
      if (!await confirm.isVisible()) {
        if (postUrl) await page.evaluate(url => { location.hash = new URL(url).hash; }, postUrl);
        else {
          await page.evaluate(() => { location.hash = '#/community'; });
          await named(`Read ${title}`).click();
          await page.waitForURL('**/#/community/post/*');
          postUrl = page.url();
        }
        await named('Manage post').click();
        await named('Remove post').click();
        await confirm.getByRole('button', { name: 'Remove post', exact: true }).click();
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await confirm.waitFor({ state: 'hidden', timeout: 14000 });
          break;
        } catch (error) {
          const retry = confirm.getByRole('button', { name: 'Check same request', exact: true });
          if (!await retry.isVisible()) throw error;
          await retry.click();
        }
      }
      await confirm.waitFor({ state: 'hidden', timeout: 15000 });
      published = false;
      await visibleCopy('Post unavailable').waitFor();
      await page.evaluate(() => { location.hash = '#/community'; });
      await named(`Read ${title}`).waitFor({ state: 'hidden' });
    };
    try {
      await named('Community').click();
      await named('New story').click();
      await enter('Post title', title);
      await enter('Travel story', 'Supertree Grove by Mustang Joe, CC0 1.0.');
      const chooser = page.waitForEvent('filechooser');
      await named('Add photos or videos').click();
      const uploadResponse = page.waitForResponse(response =>
        new URL(response.url()).port === '7416' && response.request().method() === 'POST');
      await (await chooser).setFiles(fileURLToPath(new URL('../../../app/assets/coastal/gardens.webp', import.meta.url)));
      const uploaded = await uploadResponse;
      assert.equal(uploaded.status(), 200);
      const { id: photoId } = await uploaded.json();
      await page.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
      await named('Preview for members').click();
      await page.getByRole('checkbox', { name: /I reviewed this story/ }).click();
      await named('Publish to members').click();
      await page.waitForURL('**/#/community/profile/*');
      await named(title).waitFor();
      published = true;
      await named('Community').click();

      memberContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
      const member = await memberContext.newPage();
      member.setDefaultTimeout(15000);
      await member.goto(origin);
      await enableSemantics(member);
      const thumbnail = member.waitForResponse(response => new URL(response.url()).pathname.endsWith(`/${photoId}/thumb`));
      await member.getByRole('button', { name: 'Fixture member', exact: true }).click();
      await member.mouse.move(1100, 700);
      await member.mouse.wheel(0, 620);
      await member.getByRole('button', { name: title, exact: true }).waitFor();
      const photo = await thumbnail;
      assert.equal(photo.status(), 200);
      const { authorization } = await photo.request().allHeaders();
      assert.ok(authorization);
      await member.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
      assert.equal((await memberContext.request.get(photo.url(), { headers: { origin } })).status(), 401);
      await member.mouse.move(1100, 700);
      await member.mouse.wheel(0, 620);
      await member.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await member.screenshot({ path: join(evidence, 'first-trip-published-photo.png') });
      await removePost();
      const withdrawn = await memberContext.request.get(photo.url(), { headers: { origin, authorization } });
      assert.ok([403, 404].includes(withdrawn.status()), `Withdrawn photo returned ${withdrawn.status()}`);
      await member.mouse.wheel(0, -1600);
      await member.getByRole('button', { name: 'Refresh Today', exact: true }).click();
      await member.getByRole('button', { name: 'View guides', exact: true }).waitFor();
      await member.mouse.wheel(0, 620);
      await member.getByRole('button', { name: 'Planning a day by the river', exact: true }).waitFor();
      await member.getByRole('button', { name: title, exact: true }).waitFor({ state: 'hidden' });
      checkpoints.push({ state: 'another member loaded a published photo thumbnail on first-trip Today; anonymous and withdrawn media access were denied and withdrawal removed it after refresh' });
    } finally {
      if (published) await removePost();
      await memberContext?.close();
    }
  }

  if (process.argv.includes('--first-trip')) {
    await named('Create a trip').waitFor();
    await page.getByRole('img', { name: /Sultan Mosque, Singapore.*Ypsilon from Finland.*CC0 1.0/ }).first().waitFor();
    await named('View guides').waitFor();
    const bookmark = page.getByRole('button', { name: /^(?:Save guide|Remove saved guide) / }).first();
    await bookmark.waitFor();
    await page.screenshot({ path: join(evidence, 'first-trip-1440.png') });
    await named('Create a trip').click();
    await page.getByRole('textbox', { name: /^Trip name/ }).waitFor();
    await named('Cancel creation').click();
    await named('Create a trip').waitFor();
    await page.setViewportSize({ width: 512, height: 900 });
    await page.screenshot({ path: join(evidence, 'first-trip-512.png') });
    await page.setViewportSize({ width: 1440, height: 900 });
    const title = 'Arts in the Civic District';
    const saved = page.getByRole('button', { name: `Remove saved guide ${title}`, exact: true });
    const unsaved = page.getByRole('button', { name: `Save guide ${title}`, exact: true });
    const wasSaved = await saved.count() > 0;
    await (wasSaved ? saved : unsaved).click();
    await (wasSaved ? unsaved : saved).waitFor();
    await (wasSaved ? unsaved : saved).click();
    await (wasSaved ? saved : unsaved).waitFor();
    if (wasSaved && process.argv.includes('--guide-cleanup')) {
      await saved.click();
      await unsaved.waitFor();
    }
    await named(title).click();
    await named('Use this guide').waitFor();
    await page.goBack();
    await named('View guides').waitFor();
    if (process.argv.includes('--first-trip-stories')) {
      const firstStory = page.getByRole('button', { name: /^(?:Save story|Remove saved story) / }).first();
      await firstStory.waitFor();
      await page.mouse.move(1100, 700);
      await page.mouse.wheel(0, 620);
      await paint();
      await page.screenshot({ path: join(evidence, 'first-trip-stories-1440.png') });
      const match = (await firstStory.ariaSnapshot()).match(/^- button "(.+)"/);
      assert.ok(match, 'A first-trip story has an accessible bookmark label');
      const storyTitle = match[1].replace(/^(?:Save story|Remove saved story) /, '');
      const storySaved = page.getByRole('button', { name: `Remove saved story ${storyTitle}`, exact: true });
      const storyUnsaved = page.getByRole('button', { name: `Save story ${storyTitle}`, exact: true });
      const storyWasSaved = await storySaved.count() > 0;
      await (storyWasSaved ? storySaved : storyUnsaved).click();
      await (storyWasSaved ? storyUnsaved : storySaved).waitFor();
      await (storyWasSaved ? storyUnsaved : storySaved).click();
      await (storyWasSaved ? storySaved : storyUnsaved).waitFor();
      await named(storyTitle).click();
      await page.waitForURL('**/#/community/post/*');
      await page.goBack();
      await page.waitForURL('**/#/today');
      await page.evaluate(() => { location.hash = '#/community'; });
      await named('New story').waitFor();
      await named('Today').click();
      await named('View guides').waitFor();
      checkpoints.push({ state: 'first-trip published story opens, toggles and restores Saved, and links to Community' });
    }
    await named('View guides').click();
    await page.getByRole('checkbox', { name: 'Guides', checked: true }).waitFor();
    await named('Today').click();
    await page.waitForURL(url => url.hash.split('?')[0].replace(/\/+$/, '') === '#/today');
    await named('Create a trip').waitFor();
    if (process.argv.includes('--full-page-02-01')) {
      await page.evaluate(() => localStorage.setItem('tripmate.afterglow.language.v1', 'vi'));
      await page.reload();
      await enableSemantics();
      const signedIn = named('Tạo chuyến đi');
      const fixture = named('Fixture member');
      await signedIn.or(fixture).first().waitFor();
      if (await fixture.count()) await fixture.click();
      await named('Tạo chuyến đi').waitFor();
      await named('Xem cẩm nang').waitFor();
      await page.getByRole('img', { name: /Sultan Mosque, Singapore.*Ypsilon from Finland.*CC0 1.0/ }).first().waitFor();
      for (const title of ['Arts in the Civic District', 'Chinatown heritage stops', 'Green spaces and the coast']) {
        await named(title).waitFor();
      }
      await named('Planning a day by the river').waitFor();
      await page.setViewportSize({ width: 1440, height: 1233 });
      await paint();
      const viewport = await page.evaluate(() => ({
        width: innerWidth,
        height: innerHeight,
        devicePixelRatio,
        documentWidth: document.documentElement.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
        bodyWidth: document.body.scrollWidth,
        wideElements: [...document.body.querySelectorAll('*')]
          .map(element => {
            const rect = element.getBoundingClientRect();
            return {
              tag: element.tagName,
              id: element.id,
              className: typeof element.className === 'string' ? element.className : '',
              right: Math.round(rect.right),
              width: Math.round(rect.width),
              text: (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 72),
            };
          })
          .filter(element => element.right > innerWidth + 2)
          .sort((a, b) => b.right - a.right)
          .slice(0, 12),
      }));
      await page.screenshot({
        path: join(evidence, 'full-page-02-01-first-trip.png'),
        clip: { x: 0, y: 0, width: viewport.width, height: viewport.documentHeight },
        scale: 'css',
      });
      checkpoints.push({ state: 'frame 02.01 full-page first-trip view captured in Vietnamese', viewport });
    }
    checkpoints.push({ state: 'first-trip guide cards open details, toggle and restore Saved state, and View guides opens filtered Explore' });
    checkpoints.push({ state: 'first-trip welcome opens the real trip form and returns without creating a trip' });
  }

  if (process.argv.includes('--guide-offline')) {
    await named('Explore').click();
    await visibleCopy('Featured destination').waitFor();
    const retry = page.getByRole('button', { name: /Retry saved status for Arts in the Civic District/ });
    await context.setOffline(true);
    try {
      await page.getByRole('checkbox', { name: 'Guides', exact: true }).click();
      await retry.waitFor({ timeout: 20000 });
      await page.getByRole('group', { name: /Browse catalog Could not load saved status/ }).waitFor();
      await page.screenshot({ path: join(evidence, 'guide-status-offline.png') });
    } finally {
      await context.setOffline(false);
    }
    await named('Retry saved status').click();
    await page.getByRole('button', { name: /(?:Save guide|Remove saved guide) Arts in the Civic District/ }).waitFor({ timeout: 45000 });
    await page.getByRole('button', { name: /(?:Save guide|Remove saved guide) Singapore by the river and bay/ }).waitFor({ timeout: 45000 });
    await page.getByRole('group', { name: /Browse catalog Could not load saved status/ }).waitFor({ state: 'hidden' });
    await page.screenshot({ path: join(evidence, 'guide-status-recovered.png') });
    checkpoints.push({ state: 'offline guide bookmark status exposes retry and recovers for multiple guides after reconnection' });
  }

  if (process.argv.includes('--guide-images')) {
    await named('Explore').click();
    await page.getByRole('checkbox', { name: 'Guides', exact: true }).click();
    const field = page.getByRole('textbox', { name: /^Search places, guides and posts/ });
    for (const [title, attribution, source] of [
      ['Museums and design', /ArtScience Museum.*Basile Morin.*CC BY-SA 4.0/, 'Basile Morin'],
      ['Singapore gardens and parks', /Swan Lake Gazebo.*Hugh Llewelyn.*CC BY-SA 2.0/, 'Hugh Llewelyn'],
      ['Green spaces and the coast', /Henderson Waves.*Schristia.*CC BY 2.0/, 'Schristia'],
    ]) {
      await field.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.insertText(title);
      await page.keyboard.press('Tab');
      await page.getByRole('img', { name: attribution }).waitFor();
      await named('Guide photo credits').click();
      await page.getByRole('textbox', { name: new RegExp(source) }).or(
        page.getByRole('group', { name: new RegExp(source) })).first().waitFor();
      await named('Close').click();
    }
    await page.screenshot({ path: join(evidence, 'guide-thumbnail-final.png') });
    checkpoints.push({ state: 'three additional Singapore guide thumbnails load with author and licence information' });
  }

  if (process.argv.includes('--guide-save')) {
    const title = 'Singapore by the river and bay';
    const searchGuide = async () => {
      await named('Explore').click();
      await page.getByRole('checkbox', { name: 'Guides', exact: true }).click();
      await page.getByRole('button', { name: /(?:Save guide|Remove saved guide) Arts in the Civic District/ }).waitFor();
      await page.getByRole('button', { name: /(?:Save guide|Remove saved guide) Singapore by the river and bay/ }).waitFor();
      await enter('Search places, guides and posts', title);
    };
    const save = () => page.getByRole('button', { name: /^Save guide Singapore by the river and bay/ }).first();
    const unsave = () => page.getByRole('button', { name: /^Remove saved guide Singapore by the river and bay/ }).first();
    await searchGuide();
    await save().or(unsave()).first().waitFor();
    await page.getByRole('img', { name: /Marina Bay, Singapore.*Matti Blume.*CC BY-SA 4.0/ }).waitFor();
    await named('Guide photo credits').click();
    await visibleCopy('Guide photo credits').waitFor();
    await page.screenshot({ path: join(evidence, 'guide-photo-credits.png') });
    await named('Close').click();
    const wasSaved = await unsave().count() > 0;
    await (wasSaved ? unsave() : save()).click();
    await (wasSaved ? save() : unsave()).waitFor();
    await page.reload();
    await enableSemantics();
    await named('Fixture owner').click();
    await searchGuide();
    await (wasSaved ? save() : unsave()).waitFor();
    await page.screenshot({ path: join(evidence, 'guide-saved-reload.png') });
    await (wasSaved ? save() : unsave()).click();
    await (wasSaved ? unsave() : save()).waitFor();
    if (wasSaved && process.argv.includes('--guide-cleanup')) {
      await unsave().click();
      await save().waitFor();
    }
    checkpoints.push({ state: 'inline guide bookmark persists across reload and the initial fixture state is restored' });
  }

  if (process.argv.includes('--manual-place-finder')) {
    await named('Explore').click();
    await named('Find a place manually').click();
    await named('Open selected place').waitFor();
    assert.equal(await named('Open selected place').isEnabled(), false);
    const search = page.getByRole('textbox', { name: /^Search places/ });
    await search.fill('zzzz-no-place');
    await visibleCopy('No matching places').waitFor();
    assert.equal(await named('Open selected place').isEnabled(), false);
    await search.fill('National Gallery');
    await page.getByRole('button', { name: /National Gallery Singapore/ }).click();
    await page.screenshot({ path: join(evidence, 'manual-place-selected.png') });
    await named('Open selected place').click();
    await page.waitForURL('**/#/explore/place/stb-1001');
    await named('Add to trip').waitFor();
    await page.goBack();
    await page.waitForURL('**/#/explore');
    await named('Today').click();
    checkpoints.push({ state: 'manual catalog search filters places, selects National Gallery Singapore and opens its details' });
  }

  if (process.argv.includes('--search-vi')) {
    try {
      await named('Account').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      await named('Đóng').click();
      await named('Khám phá').click();
      await page.getByRole('checkbox', { name: 'Địa điểm', exact: true }).click();
      await enter('Tìm địa điểm, cẩm nang và bài viết', 'zzzz-no-tripmate-match');
      await named('Xóa bộ lọc').waitFor();
      assert.match(await page.locator('body').ariaSnapshot(), /Không tìm thấy nội dung phù hợp/);
      await page.screenshot({ path: join(evidence, 'search-empty-vi-1440.png') });
      await named('Xóa bộ lọc').click();
      await page.getByRole('checkbox', { name: 'Tất cả', exact: true, checked: true }).waitFor();
      await named('Hôm nay').click();
      await context.setOffline(true);
      await named('Khám phá').click();
      await named('Làm mới Khám phá').click();
      await enter('Tìm địa điểm, cẩm nang và bài viết', 'National Gallery');
      await page.getByRole('group', { name: /Chưa tải được kết quả/ }).waitFor({ timeout: 30000 });
      await page.getByRole('checkbox', { name: 'Địa điểm', exact: true }).click();
      await named('Thử lại').waitFor();
      await page.screenshot({ path: join(evidence, 'search-error-vi-1440.png') });
      await context.setOffline(false);
      await named('Thử lại').click();
      await page.getByRole('group', { name: /^National Gallery Singapore Place/ }).waitFor({ timeout: 30000 });
      await page.getByRole('checkbox', { name: 'Địa điểm', exact: true, checked: true }).waitFor();
      checkpoints.push({ state: 'Vietnamese search filters, no-match, offline error and retry retain the query and selected type' });
    } finally {
      await context.setOffline(false);
      await named('Tài khoản').click();
      await named('Tiếng Việt').click();
      await named('English').click();
      await named('Close').click();
    }
    await named('Today').click();
  }

  if (process.argv.includes('--search-catalog-error')) {
    try {
      await context.setOffline(true);
      await named('Explore').click();
      await enter('Search places, guides and posts', 'National Gallery');
      await page.getByRole('group', { name: /Could not load content/ }).waitFor({ timeout: 30000 });
      await page.getByRole('textbox', { name: /^Search places, guides and posts/ }).waitFor();
      await page.getByRole('checkbox', { name: 'Places', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Places', exact: true, checked: true }).waitFor();
      await page.screenshot({ path: join(evidence, 'search-error-1440.png') });
    } finally {
      await context.setOffline(false);
    }
    await named('Retry').click();
    await page.getByRole('group', { name: /^National Gallery Singapore Place/ }).waitFor({ timeout: 30000 });
    await page.getByRole('checkbox', { name: 'Places', exact: true, checked: true }).waitFor();
    await page.screenshot({ path: join(evidence, 'search-recovered-1440.png') });
    checkpoints.push({ state: 'search remains editable while catalog load fails and the retained query succeeds after reconnect and retry' });
    await named('Today').click();
  }

  if (process.argv.includes('--search-empty')) {
    await named('Explore').click();
    await page.getByRole('checkbox', { name: 'Guides', exact: true }).click();
    await enter('Search places, guides and posts', 'Singapore');
    await page.getByRole('button', { name: /^Singapore by the river and bay/ }).first().waitFor();
    await page.screenshot({ path: join(evidence, 'guide-filter-1440.png') });
    const field = page.getByRole('textbox', { name: /^Search places, guides and posts/ });
    await field.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText('zzzz-no-matching-tripmate-place');
    await page.keyboard.press('Tab');
    await page.getByRole('group', { name: /No matching content/ }).waitFor();
    await page.screenshot({ path: join(evidence, 'search-empty-1440.png') });
    await page.setViewportSize({ width: 512, height: 900 });
    await page.screenshot({ path: join(evidence, 'search-empty-512.png') });
    await named('Clear filters').click();
    await visibleCopy('Featured destination').waitFor();
    await page.getByRole('checkbox', { name: 'All types', checked: true }).waitFor();
    checkpoints.push({ state: 'guide filter and empty search are displayed, and Clear filters restores Explore' });
  }

  if (process.argv.includes('--place-page-vi')) {
    let changed = false;
    let originalSaved = false;
    try {
      await named('Account').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      await named('Đóng').click();
      await page.evaluate(() => { location.hash = '#/explore/place/stb-1001'; });
      await named('Thêm vào chuyến đi').waitFor();
      await named('Arts in the Civic District').waitFor();
      const detail = await page.locator('body').ariaSnapshot();
      for (const label of ['Giới thiệu địa điểm', 'Địa chỉ', 'Cẩm nang có địa điểm này', 'Thông tin hữu ích']) assert.ok(detail.includes(label), label);
      const save = named('Lưu');
      const unsave = named('Bỏ lưu');
      await save.or(unsave).first().waitFor();
      originalSaved = await unsave.isVisible();
      await (originalSaved ? unsave : save).click();
      changed = true;
      await (originalSaved ? save : unsave).waitFor();
      await (originalSaved ? save : unsave).click();
      changed = false;
      await (originalSaved ? unsave : save).waitFor();
      await named('Thêm vào chuyến đi').click();
      await visibleCopy('Chọn chuyến đi').waitFor();
      await named('Tạo chuyến đi').waitFor();
      assert.equal(await named('Tiếp tục').isDisabled(), true);
      await page.screenshot({ path: join(evidence, 'place-chooser-vi-1440.png') });
      await named('Đóng chọn chuyến đi').click();
      await named('Kiểm tra lại').click();
      await named('Kiểm tra lại').waitFor();
      await page.screenshot({ path: join(evidence, 'place-page-vi-1440.png') });
      checkpoints.push({ state: 'Vietnamese place detail renders, saves and restores its prior bookmark, opens its trip chooser and refreshes' });
    } catch (error) {
      await writeFile(join(evidence, 'place-page-vi-error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
      await page.screenshot({ path: join(evidence, 'place-page-vi-error.png') });
      throw error;
    } finally {
      if (changed) await named(originalSaved ? 'Lưu' : 'Bỏ lưu').click();
    }
  }

  if (process.argv.includes('--language-vi')) {
    try {
      await named('Account').click();
      await named('English').click();
      await page.screenshot({ path: join(evidence, 'language-menu-1440.png') });
      await named('Tiếng Việt').click();
      await page.getByRole('group', { name: /Một số màn hình vẫn hiển thị tiếng Anh/ }).waitFor();
      await named('Đóng').click();
      for (const width of [1024, 1280, 1440, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(250);
        await paint();
        for (const label of ['Hôm nay', 'Khám phá', 'Chuyến đi', 'Cộng đồng', 'Đã lưu']) {
          const box = await named(label).boundingBox();
          assert.ok(box && box.x >= 0 && box.x + box.width <= width, `${label} outside ${width}px`);
        }
        await page.screenshot({ path: join(evidence, `vietnamese-nav-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await visibleCopy('Chào mừng đến với TripMate').waitFor();
      await named('Tạo chuyến đi').waitFor();
      await named('Xem cẩm nang').waitFor();
      const guideTitle = 'Arts in the Civic District';
      const savedGuide = named(`Bỏ lưu cẩm nang ${guideTitle}`);
      const unsavedGuide = named(`Lưu cẩm nang ${guideTitle}`);
      await savedGuide.or(unsavedGuide).first().waitFor();
      const wasSaved = await savedGuide.count() > 0;
      let changed = false;
      try {
        await (wasSaved ? savedGuide : unsavedGuide).click();
        changed = true;
        await (wasSaved ? unsavedGuide : savedGuide).waitFor();
        await (wasSaved ? unsavedGuide : savedGuide).click();
        changed = false;
        await (wasSaved ? savedGuide : unsavedGuide).waitFor();
      } finally {
        if (changed) await (wasSaved ? unsavedGuide : savedGuide).click();
      }
      await page.screenshot({ path: join(evidence, 'vietnamese-today-first-trip.png') });
      await named('Tìm địa điểm, cẩm nang và bài viết').click();
      await enter('Tìm trong TripMate', 'National Gallery');
      await named('National Gallery Singapore').click();
      await page.waitForURL('**/#/explore/place/stb-1001');
      await named('Chuyến đi').click();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('flt-semantics')).some(node =>
        (node.textContent || '').includes('Chưa có chuyến đi')));
      await page.getByRole('checkbox', { name: 'Sắp tới', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Tất cả chuyến đi', exact: true }).click();
      await named('Tạo chuyến đi').click();
      await page.getByRole('textbox', { name: /^Tên chuyến đi/ }).waitFor();
      await named('Kiểm tra chuyến đi').click();
      await visibleCopy('Nhập tên chuyến đi.').waitFor();
      await enter('Tên chuyến đi', 'Chuyến đi thử');
      await page.getByRole('button', { name: /^Điểm đến/ }).first().click();
      await named('Singapore').or(visibleCopy('Singapore')).first().click();
      await page.getByRole('button', { name: /^Múi giờ chuyến đi/ }).first().click();
      await named('Asia/Singapore').or(visibleCopy('Asia/Singapore')).first().click();
      await page.getByRole('switch', { name: /Đặt ngày chuyến đi/ }).click();
      await named('Chọn ngày đi').click();
      await named('Chọn ngày').click();
      await page.getByRole('button', { name: /^Ngày về ·/ }).waitFor();
      await named('Kiểm tra chuyến đi').click();
      await visibleCopy('Kiểm tra chuyến đi').waitFor();
      await page.screenshot({ path: join(evidence, 'vietnamese-trip-review.png') });
      await named('Quay lại thông tin chuyến').click();
      await named('Tài khoản').click();
      await named('Tiếng Việt').click();
      await named('English').click();
      await named('English').click();
      await named('Tiếng Việt').click();
      await named('Đóng').click();
      await page.getByRole('textbox', { name: /^Tên chuyến đi/ }).click();
      assert.equal(await page.evaluate(() => document.activeElement?.value), 'Chuyến đi thử');
      await page.keyboard.press('Tab');
      await named('Hủy').click();
      await named('Bỏ thay đổi').click();
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await named('Chuyến đi').waitFor();
      checkpoints.push({ state: 'Vietnamese navigation and trip creation review work at desktop widths and the selected language survives reload' });
    } catch (error) {
      await writeFile(join(evidence, 'language-error.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}`);
      await page.screenshot({ path: join(evidence, 'language-error.png') });
      throw error;
    } finally {
      await page.goto(`${origin}/#/today`);
      await page.reload();
      await enableSemantics();
      if (await named('Fixture owner').count()) await named('Fixture owner').click();
      if (await named('Tài khoản').count()) {
        await named('Tài khoản').click();
        await named('Tiếng Việt').click();
        await named('English').click();
        await named('Close').click();
      }
    }
  }

  if (process.argv.includes('--trip-offline-retry')) {
    const title = `Offline creation QA ${Date.now()}`;
    let createdUrl;
    try {
      await named('Explore').click();
      await quickCreate.click();
      await named('Trip').click();
      await enter('Trip name', title);
      await page.getByRole('button', { name: /^Destination/i }).first().click();
      await named('Singapore').or(visibleCopy('Singapore')).first().click();
      await page.getByRole('button', { name: /^Trip timezone/i }).first().click();
      await named('Asia/Singapore').or(visibleCopy('Asia/Singapore')).first().click();
      await named('Review trip').click();
      await visibleCopy('Review your trip').waitFor();
      await context.setOffline(true);
      await named('Create private trip').click();
      await visibleCopy('Confirmation unavailable').waitFor({ timeout: 45000 });
      await visibleCopy('Trip request').waitFor();
      for (const label of ['Today', 'Explore', 'Trips', 'Community', 'Saved', 'Search places, guides and posts', 'Inbox', 'Account']) {
        assert.equal(await named(label).isDisabled(), true, `${label} should be disabled during uncertain creation`);
      }
      await page.screenshot({ path: join(evidence, 'trip-confirmation-unknown.png') });
      await named('Leave and check Trips').click();
      await page.waitForURL('**/#/trips');
      await named('Review pending creation').waitFor();
      await context.setOffline(false);
      await named('Review pending creation').click();
      await named('Check and retry').click();
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash), { timeout: 18000 });
          break;
        } catch (error) {
          if (!await named('Check and retry').isVisible()) throw error;
          await named('Check and retry').click();
        }
      }
      await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash));
      createdUrl = page.url();
      await visibleCopy(title).waitFor();
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await visibleCopy(title).waitFor();
      checkpoints.push({ state: 'offline creation becomes uncertain, locks navigation, returns to Trips and retries the retained request after reconnect' });
    } finally {
      await context.setOffline(false);
      if (createdUrl) {
        await page.goto(createdUrl);
        await page.reload();
        await enableSemantics();
        if (await named('Fixture owner').count()) await named('Fixture owner').click();
        await named('Trip actions').click();
        await page.getByRole('menuitem', { name: 'Delete trip', exact: true }).click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Delete trip', exact: true }).click();
        await page.waitForURL('**/#/trips');
      }
    }
  }

  if (process.argv.includes('--trip-header-nav')) {
    await named('Trips').click();
    await named('New trip').click();
    await page.getByRole('textbox', { name: /^Trip name/ }).waitFor();
    for (const width of [1024, 1280, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(250);
      await paint();
      for (const label of ['Today', 'Explore', 'Trips', 'Community', 'Saved']) {
        const box = await named(label).boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width, `${label} outside viewport ${width}`);
      }
      await page.screenshot({ path: join(evidence, `trip-header-${width}.png`) });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await enter('Trip name', 'Synthetic header draft');
    await named('Explore').click();
    await visibleCopy('Discard trip details?').waitFor();
    await named('Keep editing').click();
    await page.getByRole('textbox', { name: /^Trip name/ }).click();
    assert.equal(await page.evaluate(() => document.activeElement?.value), 'Synthetic header draft');
    await page.keyboard.press('Tab');
    await named('Explore').click();
    await named('Discard changes').click();
    await page.waitForURL('**/#/explore');
    await visibleCopy('Featured destination').waitFor();
    await quickCreate.click();
    await named('Trip').click();
    await enter('Trip name', 'Synthetic search draft');
    await named('Search places, guides and posts').click();
    await enter('Search TripMate', 'National Gallery');
    await named('National Gallery Singapore').click();
    await visibleCopy('Discard trip details?').waitFor();
    await named('Keep editing').click();
    await page.getByRole('textbox', { name: /^Trip name/ }).click();
    assert.equal(await page.evaluate(() => document.activeElement?.value), 'Synthetic search draft');
    await page.keyboard.press('Tab');
    await named('Search places, guides and posts').click();
    await named('National Gallery Singapore').click();
    await named('Discard changes').click();
    await page.waitForURL('**/#/explore/place/stb-1001');
    await named('Add to trip').waitFor();
    checkpoints.push({ state: 'trip creation navigation and global search protect an edited draft, retain it on Keep and open the requested route after Discard' });
    await named('Trips').click();
    await named('New trip').click();
    await enter('Trip name', 'Synthetic account draft');
    await named('Account').click();
    await named('Sign out and switch').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Sign out', exact: true }).click();
    await visibleCopy('Discard trip details?').waitFor();
    await named('Keep editing').click();
    await named('Close').click();
    await page.getByRole('textbox', { name: /^Trip name/ }).click();
    assert.equal(await page.evaluate(() => document.activeElement?.value), 'Synthetic account draft');
    await page.keyboard.press('Tab');
    await named('Account').click();
    await named('Sign out and switch').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Sign out', exact: true }).click();
    await named('Discard changes').click();
    await named('Fixture owner').waitFor();
    await named('Fixture owner').click();
    await page.evaluate(() => { location.hash = '#/explore/guide/singapore-river-and-bay/v1'; });
    await named('Use this guide').click();
    await named('Set up private trip').click();
    await page.getByRole('textbox', { name: /^Trip name/ }).click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText('Synthetic guide draft');
    await page.keyboard.press('Tab');
    await named('Today').click();
    await named('Keep editing').click();
    await named('Today').click();
    await named('Discard changes').click();
    await page.waitForURL('**/#/today');
    await visibleCopy('Today').or(visibleCopy('No active trip')).first().waitFor();
    assert.equal(await named('Set up private trip').count(), 0);
    checkpoints.push({ state: 'account sign-out confirms a dirty form, and navigation from a guide copy closes its source panel after discard' });
  }

  if (process.argv.includes('--dirty-history')) {
    await named('Trips').click();
    const originalRoute = page.url();
    await named('New trip').click();
    await enter('Trip name', 'History draft');
    const reloadDialog = page.waitForEvent('dialog', { timeout: 10000 });
    const reload = page.reload({ waitUntil: 'commit' }).catch(() => null);
    const prompt = await reloadDialog;
    assert.equal(prompt.type(), 'beforeunload');
    await prompt.dismiss();
    await reload;
    await page.getByRole('textbox', { name: /^Trip name/ }).waitFor();
    await page.goBack({ waitUntil: 'commit' }).catch(() => null);
    await visibleCopy('Discard trip details?').waitFor();
    await named('Keep editing').click();
    await page.waitForURL(originalRoute);
    await page.getByRole('textbox', { name: /^Trip name/ }).waitFor();
    await page.screenshot({ path: join(evidence, 'history-kept.png') });
    await page.goBack({ waitUntil: 'commit' }).catch(() => null);
    await visibleCopy('Discard trip details?').waitFor();
    await named('Discard changes').click();
    let unexpectedUnload = false;
    const unexpectedDialog = async dialog => { unexpectedUnload = true; await dialog.dismiss(); };
    page.on('dialog', unexpectedDialog);
    await page.reload();
    page.off('dialog', unexpectedDialog);
    assert.equal(unexpectedUnload, false, 'Discarded trip must remove the unload warning');
    checkpoints.push({ state: 'reload and browser back protect edited trip details; keeping restores the original route and discarding removes the warning' });
  }

  if (process.argv.includes('--guide-version-check')) {
    await page.evaluate(() => { location.hash = '#/explore/guide/singapore-river-and-bay/v999'; });
    await named('Open current preview').click();
    await page.waitForURL('**/#/explore/guide/singapore-river-and-bay/v1');
    await named('Use this guide').waitFor();
    await page.evaluate(() => { location.hash = '#/explore/guide/singapore-river-and-bay/v0'; });
    await visibleCopy('Guide unavailable').waitFor();
    await named('Today').click();
    checkpoints.push({ state: 'superseded and malformed guide versions are handled without opening stale content' });
  }

  if (process.argv.includes('--guide-copy')) {
    let copiedTrip;
    let sourceDraftUid;
    let sourceDraftAttempted = false;
    const sourceStoryTitle = `Unpublished itinerary verification ${Date.now()}`;
    try {
    await page.evaluate(() => { location.hash = '#/explore'; });
    await page.getByRole('checkbox', { name: 'Guides', exact: true }).click();
    await page.getByRole('button', { name: /^Singapore by the river and bay/ }).click();
    await page.waitForURL('**/#/explore/guide/singapore-river-and-bay/v1');
    await named('Use this guide').waitFor();
    await page.screenshot({ path: join(evidence, 'guide-page-1440.png') });
    for (const width of [1024, 1280, 1920, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      await paint();
      const actionBox = await named('Use this guide').boundingBox();
      assert.ok(actionBox && actionBox.x >= 0 && actionBox.x + actionBox.width <= width);
      await page.screenshot({ path: join(evidence, `guide-page-${width}.png`) });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /Day 2.*Space by the bay/ }).click();
    await named('Place · Gardens by the Bay').waitFor();
    await page.screenshot({ path: join(evidence, 'guide-day-two-1440.png') });
    await page.reload();
    await enableSemantics();
    await named('Fixture owner').click();
    await named('Use this guide').waitFor();
    assert.match(page.url(), /#\/explore\/guide\/singapore-river-and-bay\/v1$/);
    await named('Use this guide').click();
    await named('Set up private trip').click();
    const destinationField = page.getByRole('button', { name: /^Destination/i }).first();
    await destinationField.waitFor();
    assert.match(await destinationField.innerText(), /Singapore/);
    await page.getByRole('button', { name: /^Trip timezone/i }).first().click();
    await named('Asia/Singapore').or(visibleCopy('Asia/Singapore')).first().click();
    if (process.argv.includes('--guide-range')) {
      await page.getByRole('switch', { name: /Set trip dates/ }).click();
      await named('Choose start date').click();
      await page.getByRole('button', { name: /^15,/ }).click();
      await named('Select date').click();
      assert.match(await page.locator('body').ariaSnapshot(), /End · .* 16 · 2 days from source/);
    }
    await named('Review trip').click();
    await visibleCopy('Review your trip').waitFor();
    if (process.argv.includes('--guide-range')) {
      assert.match(await page.locator('body').ariaSnapshot(), /Start date .* 15 End date .* 16/);
    }
    await page.screenshot({ path: join(evidence, 'guide-copy-review.png') });
    await named('Back to trip details').click();
    assert.match(await destinationField.innerText(), /Singapore/);
    await named('Review trip').click();
    await named('Create private trip').click();
    await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash));
    copiedTrip = page.url();
    await named('Actions for National Gallery Singapore').waitFor();
    await page.reload();
    await enableSemantics();
    await named('Fixture owner').click();
    await named('Actions for National Gallery Singapore').waitFor();
    if (process.argv.includes('--guide-story-source')) {
      const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
      let sourceTitle;
      try {
        await admin.withSecurityRulesDisabled(async adminContext => {
          const db = adminContext.firestore();
          const tripId = new URL(copiedTrip).hash.split('/').at(-1);
          sourceTitle = (await getDoc(doc(db, 'tripMeta', tripId))).data().title;
          if (process.argv.includes('--story-source-unsaved')) {
            sourceDraftUid = (await getDoc(doc(db, 'shareRecipients', 'mira'))).data().uid;
            assert.equal((await getDoc(doc(db, 'users', sourceDraftUid, 'storyDrafts', 'current'))).exists(), false, 'test requires an unused fixture story draft');
          }
        });
      } finally { await admin.cleanup(); }
      await named('Community').click();
      await named('New story').click();
      await enter('Post title', sourceStoryTitle);
      await enter('Travel story', 'A local test of selected places.');
      await named('Choose source trip').click();
      await page.getByRole('alertdialog').getByRole('button', { name: sourceTitle, exact: true }).click();
      if (process.argv.includes('--story-source-unsaved')) {
        sourceDraftAttempted = true;
        await named('Save draft').click();
        await visibleCopy('Private draft saved. Choose stops to retain the source trip in the saved draft.').waitFor();
        await named('Cancel draft').click();
        await visibleCopy('Close with unsaved changes?').waitFor();
        await named('Keep editing').click();
        await named('Remove source trip').click();
        await named('Cancel draft').click();
        await named('New story').waitFor();
        assert.equal(await visibleCopy('Close with unsaved changes?').count(), 0, 'removing the unsaved source returns to the saved baseline');
        await named('New story').click();
        await named('Restore saved draft').click();
        await named('Open draft').click();
        await visibleCopy('Saved draft opened.').waitFor();
        await named('Choose source trip').click();
        await page.getByRole('alertdialog').getByRole('button', { name: sourceTitle, exact: true }).click();
        await named('Discard saved draft').click();
        await named('Discard saved copy').click();
        await visibleCopy('Saved copy discarded.').waitFor();
        checkpoints.push({ state: 'saving a story without source stops warns that the selected trip is not in the saved draft and still guards closing' });
      }
      await page.getByRole('checkbox', { name: /National Gallery Singapore/ }).click();
      await named('Preview for members').click();
      await named('Publish to members').waitFor();
      const previewSnapshot = await page.locator('body').ariaSnapshot();
      assert.match(previewSnapshot, /Itinerary.*Singapore/);
      assert.match(previewSnapshot, /National Gallery Singapore/);
      assert.ok(!previewSnapshot.includes(sourceTitle), 'Private source trip title must not appear in the review');
      assert.ok(!previewSnapshot.includes(new URL(copiedTrip).hash.split('/').at(-1)), 'Private trip ID must not appear in the review');
      await page.screenshot({ path: join(evidence, 'story-source-preview.png') });
      await named('Back to draft').click();
      await named('Remove source trip').click();
      await named('Preview for members').click();
      await named('Publish to members').waitFor();
      assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Itinerary · Singapore/);
      await named('Back to draft').click();
      await named('Cancel draft').click();
      await named('Close editor').click();
      await page.evaluate(url => { location.hash = new URL(url).hash; }, copiedTrip);
      await named('Actions for National Gallery Singapore').waitFor();
      checkpoints.push({ state: 'a real copied trip supplies one selected place to a story preview and removal clears it before a second preview' });
    }
    if (process.argv.includes('--guide-range')) {
      await named('Day 2').or(page.getByRole('checkbox', { name: 'Day 2', exact: true })).first().click();
      await named('Actions for Gardens by the Bay').waitFor();
      assert.match(await page.locator('body').ariaSnapshot(), /16/);
      await page.screenshot({ path: join(evidence, 'guide-range-day-two.png') });
      await named('Day 1').or(page.getByRole('checkbox', { name: 'Day 1', exact: true })).first().click();
      checkpoints.push({ state: 'a dated guide copy retained both source days and its second-day activity after reload' });
    }
    await page.screenshot({ path: join(evidence, 'guide-copy-reloaded.png') });
    if (process.argv.includes('--trip-timeline')) {
      await page.getByRole('img', { name: 'National Gallery from the Padang · Orderinchaos · CC BY-SA 4.0', exact: true }).waitFor();
      await page.screenshot({ path: join(evidence, 'timeline-day-one-1440.png') });
      await named('Trip actions').click();
      for (const action of ['Edit trip details', 'Duplicate trip', 'Close trip', 'Delete trip']) {
        await page.getByRole('menuitem', { name: action, exact: true }).waitFor();
      }
      await page.screenshot({ path: join(evidence, 'timeline-trip-actions-1440.png') });
      const menu = page.getByRole('menu', { name: 'Popup menu' });
      await page.mouse.click(90, 300);
      await menu.waitFor({ state: 'hidden' });
      await named('Trip actions').click();
      await page.getByRole('menuitem', { name: 'Edit trip details', exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'hidden' });
      await page.keyboard.press('Enter');
      await page.getByRole('menuitem', { name: 'Edit trip details', exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'hidden' });
      checkpoints.push({ state: 'trip actions close with Escape and reopen with Enter after focus restoration' });
      await named('Day 2').or(page.getByRole('checkbox', { name: 'Day 2', exact: true })).first().click();
      await named('Actions for Gardens by the Bay').waitFor();
      await page.getByRole('img', { name: 'Supertree Grove, Singapore · Mustang Joe · CC0 1.0', exact: true }).waitFor();
      await page.screenshot({ path: join(evidence, 'timeline-day-two-1440.png') });
      await page.getByRole('checkbox', { name: 'Unscheduled', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Unscheduled', exact: true, checked: true }).waitFor();
      await paint();
      const unscheduledSnapshot = await page.locator('body').ariaSnapshot();
      assert.match(unscheduledSnapshot, /Unscheduled activities No stops planned/);
      await writeFile(join(evidence, 'timeline-unscheduled-aria.txt'), unscheduledSnapshot);
      await page.screenshot({ path: join(evidence, 'timeline-unscheduled-1440.png') });
      await named('Day 1').or(page.getByRole('checkbox', { name: 'Day 1', exact: true })).first().click();
      await named('Actions for National Gallery Singapore').click();
      await page.getByRole('menuitem', { name: 'Move down', exact: true }).waitFor();
      await page.screenshot({ path: join(evidence, 'timeline-action-menu-1440.png') });
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'hidden' });
      await page.keyboard.press('Enter');
      await page.getByRole('menuitem', { name: 'Move down', exact: true }).click();
      await named('Save changes').waitFor();
      const gallery = named('Actions for National Gallery Singapore');
      const museum = named('Actions for Asian Civilisations Museum');
      assert.ok((await gallery.boundingBox()).y > (await museum.boundingBox()).y);
      await page.screenshot({ path: join(evidence, 'timeline-reordered-draft-1440.png') });
      await named('Save changes').click();
      await visibleCopy('Changes saved.').waitFor();
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await gallery.waitFor();
      assert.ok((await gallery.boundingBox()).y > (await museum.boundingBox()).y);
      for (const width of [1024, 1280, 1440, 1920, 2560, 512, 360]) {
        await page.setViewportSize({ width, height: 900 });
        await paint();
        const box = await gallery.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width, `activity menu outside ${width}px viewport`);
        await page.screenshot({ path: join(evidence, `timeline-reordered-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      if (process.argv.includes('--trip-activity-editor')) {
        await named('Add activity').click();
        await page.getByRole('checkbox', { name: 'Place', exact: true, checked: true }).waitFor();
        await page.getByRole('button', { name: /^(ArtScience Museum|Gardens by the Bay|National Gallery Singapore|Sultan Mosque)/ }).first().waitFor();
        await page.screenshot({ path: join(evidence, 'activity-place-1440.png') });
        await enter('Find a place', 'National Gallery Singapore');
        await page.getByRole('button', { name: /^National Gallery Singapore/ }).first().click();
        const duplicate = page.getByRole('checkbox', { name: /Add a separate visit/ });
        await duplicate.waitFor();
        await page.screenshot({ path: join(evidence, 'activity-duplicate-1440.png') });
        await named('Apply to draft').click();
        await visibleCopy('Confirm the separate visit.').waitFor();
        await duplicate.click();
        await named('Apply to draft').click();
        await named('Cancel draft').waitFor();
        await page.screenshot({ path: join(evidence, 'activity-duplicate-draft-1440.png') });
        await named('Cancel draft').click();
        await named('Add activity').click();
        await enter('Find a place', 'Sultan Mosque');
        await page.getByRole('button', { name: /^Sultan Mosque/ }).first().click();
        assert.equal(await page.getByRole('checkbox', { name: /Add a separate visit/ }).count(), 0);
        await named('Apply to draft').click();
        await named('Save changes').click();
        await visibleCopy('Changes saved.').waitFor();
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await named('Actions for Sultan Mosque').waitFor();
        await page.screenshot({ path: join(evidence, 'activity-place-saved-1440.png') });
        await named('Add activity').click();
        await page.getByRole('checkbox', { name: 'Custom activity', exact: true }).click();
        await enter('Activity title', 'Timeline custom test');
        await page.screenshot({ path: join(evidence, 'activity-custom-1440.png') });
        await page.getByRole('checkbox', { name: 'Place', exact: true }).click();
        await page.getByRole('checkbox', { name: 'Custom activity', exact: true }).click();
        assert.equal(await page.getByRole('textbox', { name: /^Activity title/ }).inputValue(), 'Timeline custom test');
        await page.getByRole('button', { name: /^Timing/ }).click();
        await page.getByRole('menuitem', { name: 'Flexible local', exact: true }).click();
        await enter('Local time', '09:30');
        await enter('Duration in minutes', '30');
        await page.screenshot({ path: join(evidence, 'activity-custom-timing-1440.png') });
        await named('Apply to draft').click();
        await named('Save changes').waitFor();
        await named('Save changes').click();
        await visibleCopy('Changes saved.').waitFor();
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await named('Actions for Timeline custom test').waitFor();
        if (process.argv.includes('--trip-edit-activity')) {
          await named('Actions for Timeline custom test').click();
          await page.getByRole('menuitem', { name: 'Edit activity', exact: true }).click();
          await page.getByRole('textbox', { name: /^Activity title/ }).waitFor();
          await page.screenshot({ path: join(evidence, 'activity-edit-1440.png') });
          await page.getByRole('textbox', { name: /^Activity title/ }).click();
          await page.keyboard.press('Control+A');
          await page.keyboard.insertText('Timeline edited test');
          await page.keyboard.press('Tab');
          await named('Apply to draft').click();
          await named('Save changes').waitFor();
          await page.screenshot({ path: join(evidence, 'activity-edit-draft-1440.png') });
          await named('Review draft').click();
          await page.getByRole('checkbox', { name: /Edit activity · Timeline edited test/ }).waitFor();
          await page.screenshot({ path: join(evidence, 'activity-review-draft-1440.png') });
          await named('Update draft').click();
          await named('Save changes').click();
          await visibleCopy('Changes saved.').waitFor();
          await page.reload();
          await enableSemantics();
          await named('Fixture owner').click();
          await named('Actions for Timeline edited test').waitFor();
          await named('Actions for Timeline edited test').click();
          await page.getByRole('menuitem', { name: 'Remove activity', exact: true }).click();
          const dialog = page.getByRole('alertdialog');
          await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
          await named('Actions for Timeline edited test').waitFor();
          await named('Actions for Timeline edited test').click();
          await page.getByRole('menuitem', { name: 'Remove activity', exact: true }).click();
          await dialog.getByRole('button', { name: 'Remove activity', exact: true }).waitFor();
          await page.screenshot({ path: join(evidence, 'activity-remove-confirm-1440.png') });
          await dialog.getByRole('button', { name: 'Remove activity', exact: true }).click();
          await named('Save changes').click();
          await visibleCopy('Changes saved.').waitFor();
          await page.reload();
          await enableSemantics();
          await named('Fixture owner').click();
          await named('Actions for Sultan Mosque').waitFor();
          assert.equal(await named('Actions for Timeline edited test').count(), 0);
          checkpoints.push({ state: 'edited activity is reviewed and persisted; canceling removal retains it and confirmed removal persists after reload' });
        }
        checkpoints.push({ state: 'catalog duplicate requires confirmation, a new place and timed custom activity persist after reload, and changing entry modes preserves the custom draft' });
      }
      checkpoints.push({ state: 'timeline displays mapped thumbnails, day two and empty unscheduled state; reordered activities persist after reload across viewport checks' });
    }
    if (process.argv.includes('--trip-notes-settings')) {
      await named('Notes').click();
      await page.waitForURL(url => url.hash.includes('view=settings'));
      await page.getByRole('textbox', { name: /^Private note/ }).waitFor();
      await page.screenshot({ path: join(evidence, 'trip-settings-1440.png') });
      await enter('Private note', 'Bring the local transit card');
      await page.screenshot({ path: join(evidence, 'trip-note-compose-1440.png') });
      const cancelReload = async () => {
        const requested = page.waitForEvent('dialog', { timeout: 10000 });
        const reload = page.reload({ waitUntil: 'commit', timeout: 4000 }).catch(() => null);
        const prompt = await requested;
        assert.equal(prompt.type(), 'beforeunload');
        await prompt.dismiss();
        await reload;
      };
      await cancelReload();
      await page.getByRole('textbox', { name: /^Private note/ }).click();
      assert.match(await page.locator('body').ariaSnapshot(), /textbox(?: "Private note")?: Bring the local transit card/);
      await named('Close trip').click();
      const noteGuard = page.getByRole('alertdialog');
      await noteGuard.getByRole('button', { name: 'OK', exact: true }).click();
      await named('Itinerary').click();
      await named('All trips').click();
      await named('New trip').waitFor();
      await cancelReload();
      await page.evaluate(url => { location.hash = new URL(url).hash; }, copiedTrip);
      await named('Notes').click();
      await page.waitForURL(url => url.hash.includes('view=settings'));
      const noteField = page.getByRole('textbox', { name: /^Private note/ });
      await noteField.waitFor();
      await page.screenshot({ path: join(evidence, 'trip-note-return-1440.png') });
      await writeFile(join(evidence, 'trip-note-return-aria.txt'), await page.locator('body').ariaSnapshot());
      await noteField.click();
      assert.match(await page.locator('body').ariaSnapshot(), /textbox(?: "Private note")?: Bring the local transit card/);
      await page.goBack();
      await named('Notes').waitFor();
      await page.goForward();
      await noteField.waitFor();
      await noteField.click();
      assert.match(await page.locator('body').ariaSnapshot(), /textbox(?: "Private note")?: Bring the local transit card/);
      await named('Apply to draft').click();
      await named('Save changes').waitFor();
      await cancelReload();
      await named('Save changes').click();
      await page.getByRole('group', { name: /Changes saved\./ }).waitFor().catch(async error => {
        await page.screenshot({ path: join(evidence, 'trip-note-save-error.png') });
        await writeFile(join(evidence, 'trip-note-save-error.txt'), await page.locator('body').ariaSnapshot());
        throw error;
      });
      await page.reload();
      await enableSemantics();
      await named('Fixture owner').click();
      await noteField.waitFor();
      await noteField.click();
      assert.match(await page.locator('body').ariaSnapshot(), /textbox(?: "Private note")?: Bring the local transit card/);
      await named('Close trip').click();
      const closeDialog = page.getByRole('alertdialog');
      await closeDialog.getByRole('button', { name: 'Cancel', exact: true }).waitFor();
      await page.screenshot({ path: join(evidence, 'trip-close-confirm-1440.png') });
      await closeDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
      await named('Itinerary').click();
      await named('Actions for National Gallery Singapore').waitFor();
      checkpoints.push({ state: 'trip notes warn before reload while unsubmitted or in a draft, survive navigation, persist after save and reload, and block or cancel trip closure' });
    }
    await page.reload();
    await enableSemantics();
    await named('Fixture member').click();
    await page.evaluate(url => { location.hash = new URL(url).hash; }, copiedTrip);
    await visibleCopy('Trip unavailable').waitFor();
    assert.equal(await named('Actions for National Gallery Singapore').count(), 0);
    checkpoints.push({ state: 'copied guide destination and itinerary persisted through review and owner reload, and another member was denied' });
    } finally {
      if (sourceDraftAttempted && sourceDraftUid) {
        const admin = await initializeTestEnvironment({ projectId: 'demo-tripmate-foundation', firestore: { host: '127.0.0.1', port: 8080 } });
        try {
          await admin.withSecurityRulesDisabled(async adminContext => {
            const reference = doc(adminContext.firestore(), 'users', sourceDraftUid, 'storyDrafts', 'current');
            const data = (await getDoc(reference)).data();
            if (data && ((data.draft == null && data.revision === 2) || data.draft?.title === sourceStoryTitle)) {
              await deleteDoc(reference);
            }
          });
        } finally { await admin.cleanup(); }
      }
      if (copiedTrip) {
        const acceptCleanupUnload = dialog => dialog.type() === 'beforeunload' ? dialog.accept() : dialog.dismiss();
        page.on('dialog', acceptCleanupUnload);
        try {
          await page.goto(copiedTrip);
          await page.reload();
        } finally {
          page.off('dialog', acceptCleanupUnload);
        }
        await enableSemantics();
        if (await named('Fixture owner').count()) await named('Fixture owner').click();
        await named('Trip actions').click();
        await page.getByRole('menuitem', { name: 'Delete trip', exact: true }).click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Delete trip', exact: true }).click();
        await page.waitForURL('**/#/trips');
      }
    }
  }

  if (!coldOnly && !longPageOnly) {
    for (const [label, route, ready] of [
      ['Explore', 'explore', 'Featured destination'],
      ['Trips', 'trips', 'New trip'],
      ['Community', 'community', 'Living Guides'],
      ['Saved', 'saved', 'Saved library'],
    ]) {
      const routePath = `#/${route}`;
      const currentRoutePath = () => new URL(page.url()).hash.split('?')[0].replace(/\/+$/, '');
      const alreadyOnRoute = version === 'afterglow' && currentRoutePath() === routePath;
      if (!alreadyOnRoute) await named(label).click();
      if (!alreadyOnRoute && (label !== 'Saved' || version === 'afterglow')) {
        await page.waitForURL(url => url.hash.split('?')[0].replace(/\/+$/, '') === routePath);
      }
      await visibleCopy(ready).waitFor({ timeout: 20000 });
      if (version === 'afterglow' && label === 'Explore') {
        await page.getByRole('img', { name: 'Supertree Grove, Singapore', exact: true }).waitFor();
        if (!responses.some(response => response.path === '/assets/assets/coastal/gardens.webp' && response.status === 200)) {
          await page.waitForResponse(response => new URL(response.url()).pathname === '/assets/assets/coastal/gardens.webp' && response.ok());
        }
        await paint();
      }
      await page.screenshot({ path: join(evidence, `${route}-1440.png`) });
    }

    if (version === 'afterglow') {
      assert.equal(await page.getByRole('button', {
        name: 'Search places, guides and posts', exact: true,
      }).count(), 1);
      await page.goBack();
      await page.waitForURL('**/#/community');
      await page.goForward();
      await page.waitForURL('**/#/saved');
      await named('Community').click();
      for (const width of [1024, 1280, 1440, 1920, 2560, 512]) {
        await page.setViewportSize({ width, height: 900 });
        await paint();
        const control = quickCreate;
        const unaffected = width === 1440 ? { x: 15, y: 110, width: 275, height: 200 } : null;
        const before = unaffected && await page.screenshot({
          clip: unaffected, path: join(evidence, 'menu-background-before.png'),
        });
        await control.click();
        for (const label of ['Photo / Video', 'Trip', 'Travel tip', 'Place review']) {
          const name = new RegExp(`${label}$`);
          const item = page.getByRole('menuitem', { name })
            .or(page.getByRole('button', { name })).first();
          await item.waitFor();
          const bounds = await item.boundingBox();
          assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= width + 1);
        }
        if (unaffected) {
          await paint();
          const after = await page.screenshot({
            clip: unaffected, path: join(evidence, 'menu-background-after.png'),
          });
          assert.equal(await pixels(after), await pixels(before), 'Quick Create must leave the surrounding page unchanged');
        }
        await page.screenshot({ path: join(evidence, `quick-create-${width}.png`) });
        await page.keyboard.press('Escape');
        await named('Travel tip').waitFor({ state: 'hidden' });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await quickCreate.click();
      await named('Travel tip').click();
      await page.getByRole('textbox', { name: 'Guide title' }).waitFor();
      await page.screenshot({ path: join(evidence, 'travel-tip-editor-1440.png') });
      await named('Close').click();
      await quickCreate.click();
      await named('Trip').click();
      await page.getByRole('textbox', { name: 'Trip name' }).waitFor();
      await page.screenshot({ path: join(evidence, 'trip-create-1440.png') });
      for (const width of [1024, 512]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({ path: join(evidence, `trip-create-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      checkpoints.push({ state: 'five desktop widths plus 512 CSS px, browser history, no scrim, Escape, trip and guide composers' });

      if (full) {
        const tripName = `Afterglow QA trip ${Date.now()}`;
        await named('Review trip').click();
        await page.getByText('Enter a trip name.', { exact: true }).or(page.getByRole('group', { name: /Enter a trip name/ })).first().waitFor();
        await page.screenshot({ path: join(evidence, 'trip-name-required-1440.png') });
        await enter('Trip name', tripName);
        await named('Cancel creation').click();
        await visibleCopy('Discard trip details?').waitFor();
        await page.screenshot({ path: join(evidence, 'trip-unsaved-confirmation.png') });
        await named('Keep editing').click();
        await page.getByRole('button', { name: /^Destination/i }).first().click();
        await named('Singapore').or(visibleCopy('Singapore')).first().click();
        await page.getByRole('button', { name: /^Trip timezone/i }).first().click();
        await named('Asia/Singapore').or(visibleCopy('Asia/Singapore')).first().click();
        await page.getByText('Enter a trip name.', { exact: true }).waitFor({ state: 'hidden' });
        await page.getByRole('switch', { name: /Set trip dates/ }).click();
        await named('Review trip').click();
        await visibleCopy('Choose a start date.').waitFor();
        const outsideCalendar = { x: 0, y: 80, width: 600, height: 600 };
        await paint();
        const calendarBackground = await page.screenshot({ clip: outsideCalendar });
        await named('Choose start date').click();
        await named('Select date').waitFor();
        await paint();
        assert.equal(await pixels(await page.screenshot({ clip: outsideCalendar })), await pixels(calendarBackground), 'Date calendar must not dim the surrounding page');
        const dateChoice = await page.evaluate(() => {
          const today = new Date();
          const day = today.getDate() === 15 ? 14 : 15;
          const date = new Date(today.getFullYear(), today.getMonth(), day);
          return { day, label: new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(date) };
        });
        await page.getByRole('button', { name: new RegExp(`^${dateChoice.day},`) }).click();
        await page.screenshot({ path: join(evidence, 'trip-date-menu-1440.png') });
        await named('Cancel date').click();
        await named('Choose start date').click();
        await page.keyboard.press('Escape');
        await named('Select date').waitFor({ state: 'hidden' });
        await named('Choose start date').click();
        await page.getByRole('button', { name: new RegExp(`^${dateChoice.day},`) }).click();
        await named('Select date').click();
        await visibleCopy('Choose a start date.').waitFor({ state: 'hidden' });
        await named('Review trip').click();
        await visibleCopy('Review your trip').waitFor();
        await page.screenshot({ path: join(evidence, 'trip-review-selected.png') });
        await page.locator('flt-semantics').filter({ hasText: `Start date\n${dateChoice.label}` }).last().waitFor();
        await named('Back to trip details').click();
        await named('Review trip').click();
        await page.locator('flt-semantics').filter({ hasText: `Start date\n${dateChoice.label}` }).last().waitFor();
        await page.screenshot({ path: join(evidence, 'trip-review-1440.png') });
        for (const width of [1024, 512]) {
          await page.setViewportSize({ width, height: 900 });
          await page.screenshot({ path: join(evidence, `trip-review-${width}.png`) });
        }
        await page.setViewportSize({ width: 1440, height: 900 });
        await named('Create private trip').click();
        await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash));
        const privateTrip = page.url();
        await visibleCopy(tripName).waitFor();
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await visibleCopy(tripName).waitFor();
        await page.waitForFunction(label => Array.from(document.querySelectorAll('flt-semantics'))
          .some(node => node.getAttribute('aria-label')?.includes(label)), dateChoice.label);
        await page.screenshot({ path: join(evidence, 'trip-owner-readback-1440.png') });
        await named('Community').click();

        const body = `Afterglow QA comment ${Date.now()}`;
        await named('Discussion').click();
        await visibleCopy('No comments yet').or(named('Send comment')).first().waitFor();
        await enter('Write a comment', body);
        await named('Send comment').click();
        await visibleCopy(body).waitFor();
        await page.screenshot({ path: join(evidence, 'discussion-owner-confirmed.png') });
        await page.reload();
        await enableSemantics();
        await named('Fixture member').click();
        await named('Discussion').click();
        await visibleCopy(body).waitFor();
        assert.equal(await named('Delete comment').count(), 0);
        await page.screenshot({ path: join(evidence, 'discussion-member-readback.png') });
        checkpoints.push({ state: 'comment persisted across reload and member sign-in, author controls scoped' });
        await named('Close').click();
        await page.evaluate(url => { location.hash = new URL(url).hash; }, privateTrip);
        await visibleCopy('Trip unavailable').waitFor();
        assert.equal(await visibleCopy(tripName).count(), 0);
        await page.screenshot({ path: join(evidence, 'trip-member-denied-1440.png') });
        checkpoints.push({ state: 'selected a non-default date, retained it after review back and owner reload, and denied the trip to another member' });
      } else {
        await named('Cancel').click();
      }
      if (process.argv.includes('--sharing')) {
        const tripName = `Afterglow sharing QA ${Date.now()}`;
        const fixtureAt = async (role, path = '/today') => {
          await page.goto(`${origin}/#${path}`);
          await page.reload();
          await enableSemantics();
          await named(`Fixture ${role}`).click();
        };
        const ownerAccess = async capture => {
          await named('Account').click();
          await named('Choose trip').click();
          const trip = named(tripName).or(page.getByText(tripName, { exact: true })).first();
          await trip.waitFor();
          if (capture) await page.screenshot({ path: join(evidence, 'account-sharing-chooser-1440.png') });
          await trip.click();
          await visibleCopy('Grant view access').waitFor();
        };
        await fixtureAt('owner');
        await quickCreate.click();
        await named('Trip').click();
        await enter('Trip name', tripName);
        await page.getByRole('button', { name: /^Destination/i }).first().click();
        await named('Singapore').or(visibleCopy('Singapore')).first().click();
        await page.getByRole('button', { name: /^Trip timezone/i }).first().click();
        await named('Asia/Singapore').or(visibleCopy('Asia/Singapore')).first().click();
        await named('Review trip').click();
        await named('Create private trip').click();
        await page.waitForURL(url => /^#\/trips\/[A-Za-z0-9]{20}$/.test(url.hash));
        await visibleCopy(tripName).waitFor();
        await ownerAccess(true);
        await page.screenshot({ path: join(evidence, 'sharing-owner-access-1440.png') });
        await enter('Recipient handle', 'theo');
        await page.getByRole('button', { name: /^Expiry policy/i }).first().click();
        await named('No expiry').or(visibleCopy('No expiry')).first().click();
        await named('Preview view access').click();
        await visibleCopy('Viewer preview').waitFor();
        assert.equal(await visibleCopy(tripName).count(), 0);
        await page.screenshot({ path: join(evidence, 'sharing-viewer-preview-1440.png') });
        await named('Confirm view grant').click();
        await visibleCopy('View access granted.').waitFor();
        await named('Revoke').waitFor();
        await page.screenshot({ path: join(evidence, 'sharing-granted-1440.png') });
        await fixtureAt('member', '/trips/shared');
        await visibleCopy('Shared with me').waitFor();
        await page.getByRole('button', { name: /^Singapore.*View only/i }).first().waitFor();
        await page.screenshot({ path: join(evidence, 'sharing-list-1440.png') });
        await page.getByRole('button', { name: 'Upcoming', exact: true }).or(page.getByRole('checkbox', { name: 'Upcoming', exact: true })).first().click();
        await page.waitForURL('**/#/trips?filter=upcoming');
        await page.getByRole('checkbox', { name: 'Upcoming', exact: true, checked: true }).waitFor();
        await page.reload();
        await enableSemantics();
        await named('Fixture member').click();
        await page.getByRole('checkbox', { name: 'Upcoming', exact: true, checked: true }).waitFor();
        await named('Shared with me').or(page.getByRole('checkbox', { name: 'Shared with me', exact: true })).first().click();
        await page.waitForURL('**/#/trips/shared');
        await page.setViewportSize({ width: 512, height: 900 });
        await page.screenshot({ path: join(evidence, 'sharing-list-512.png') });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.getByRole('button', { name: /^Singapore.*View only/i }).first().click();
        await page.waitForURL(url => /^#\/trips\/shared\/[A-Za-z0-9]{20}$/.test(url.hash));
        const viewRoute = new URL(page.url()).hash.slice(1);
        await page.getByText(/View only · Confirmed revision/).first().waitFor();
        assert.equal(await named('Share trip').count(), 0);
        assert.equal(await named('Add activity').count(), 0);
        await page.screenshot({ path: join(evidence, 'sharing-view-only-1440.png') });
        const managerContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
        try {
          const manager = await managerContext.newPage();
          await manager.goto(origin);
          await manager.locator('flt-semantics-placeholder').first().evaluate(node => node.click());
          const button = label => manager.getByRole('button', { name: label, exact: true }).first();
          await button('Fixture owner').click();
          await button('Account').click();
          await button('Choose trip').click();
          await manager.getByText(tripName, { exact: true }).click();
          await button('Revoke').click();
          await button('Revoke access').click();
          await manager.getByText('Access revoked.', { exact: true }).first().waitFor();
          await page.bringToFront();
          await visibleCopy('Shared access unavailable').waitFor();
          await page.screenshot({ path: join(evidence, 'sharing-view-live-revoked-1440.png') });
          await named('Back').click();
          await page.waitForURL('**/#/trips/shared');
          await page.getByText(/No shared itineraries available/).first().waitFor();
          assert.equal(await page.getByRole('button', { name: /^Singapore.*View only/i }).count(), 0);
        } finally {
          await managerContext.close();
        }
        await fixtureAt('member', viewRoute);
        await visibleCopy('Shared access unavailable').waitFor();
        await page.screenshot({ path: join(evidence, 'sharing-view-revoked-1440.png') });
        checkpoints.push({ state: 'Account chooser opened an owned trip, verified a redacted preview, granted view-only access, and revoked the open viewer and member deep link' });
      }
      if (process.argv.includes('--theme')) {
        await named('Explore').click();
        await visibleCopy('Featured destination').waitFor();
        const clip = { x: 3, y: 105, width: 70, height: 70 };
        const before = await page.screenshot({ clip });
        await named('Account').click();
        await named('Device setting').click();
        await named('Dark').click();
        await named('Close').click();
        assert.notDeepEqual(await page.screenshot({ clip }), before);
        await page.screenshot({ path: join(evidence, 'dark-1440.png') });
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await named('Account').click();
        await named('Dark').waitFor();
        await named('Dark').click();
        await named('Device setting').click();
        await named('Close').click();
        checkpoints.push({ state: 'dark appearance changes the live app and persists across reload' });
      }
      if (process.argv.includes('--switch-account')) {
        await page.goto(`${origin}/#/today`);
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await named('Account').click();
        await visibleCopy('Mira Vale').waitFor();
        await page.screenshot({ path: join(evidence, 'account-settings-1440.png') });
        const signOut = () => named('Sign out and switch').or(visibleCopy('Sign out and switch')).first().click();
        await signOut();
        await visibleCopy('Sign out and switch accounts?').waitFor();
        await page.screenshot({ path: join(evidence, 'account-signout-confirm-1440.png') });
        await named('Cancel').click();
        await visibleCopy('Mira Vale').waitFor();
        await signOut();
        await named('Sign out').click();
        await named('Fixture member').waitFor();
        await named('Fixture member').click();
        await named('Account').click();
        await visibleCopy('Theo Rowan').waitFor();
        assert.equal(await visibleCopy('Mira Vale').count(), 0);
        await named('Close').click();
        checkpoints.push({ state: 'account switch confirmation can be canceled and a confirmed switch mounts only the next member profile' });
      }
      if (process.argv.includes('--search')) {
        await named('Trips').click();
        await named('Search places, guides and posts').click();
        const query = page.getByRole('textbox', { name: /^Search TripMate/ });
        await query.waitFor();
        await query.click();
        await page.keyboard.insertText('National Gallery');
        await named('National Gallery Singapore').waitFor();
        await page.screenshot({ path: join(evidence, 'search-suggestions-1440.png') });
        await page.keyboard.press('Enter');
        await page.waitForURL(url => url.hash.startsWith('#/explore?') &&
          new URLSearchParams(url.hash.split('?')[1]).get('q') === 'National Gallery');
        await visibleCopy('Search results').waitFor();
        await page.screenshot({ path: join(evidence, 'search-results-1440.png') });
        await page.goBack();
        await page.waitForURL('**/#/trips');
        checkpoints.push({ state: 'global search suggests a Singapore place and Enter navigates to real results' });
      }
      if (process.argv.includes('--reviews')) {
        const review = `Afterglow QA review ${Date.now()}`;
        const revised = `${review} edited`;
        const pick = async () => {
          await quickCreate.click();
          await named('Place review').click();
          await enter('Search places', 'National Gallery');
          await page.getByRole('button', { name: /National Gallery Singapore/ })
            .or(visibleCopy('National Gallery Singapore')).first().click();
        };
        const signIn = async role => {
          await page.reload();
          await enableSemantics();
          await named(`Fixture ${role}`).click();
        };
        await signIn('owner');
        await pick();
        const body = page.getByRole('textbox', { name: /Your review/ });
        await body.waitFor();
      await body.click();
        if (await named('Delete review').count()) {
        const previous = await page.evaluate(() => {
          let element = document.activeElement;
          while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
          return typeof element?.value === 'string' ? element.value : '';
        });
          assert.ok(previous.startsWith('Afterglow QA review '), 'Use a fixture place without a manually written review');
        }
        if (!(await named('Delete review').count())) {
          await named('Save review').click();
          await page.getByText('Choose a rating from 1 to 5 stars.').or(
            page.getByRole('textbox', { name: /Choose a rating from 1 to 5 stars/ })).first().waitFor();
        }
        const stars = named('4 stars').or(page.getByRole('checkbox', { name: '4 stars' })).first();
        await stars.click();
        if (!(await named('Delete review').count())) {
          assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Choose a rating from 1 to 5 stars\./);
          await named('Save review').click();
          await page.getByText('Write a review before saving.').or(
            page.getByRole('textbox', { name: /Write a review before saving/ })).first().waitFor();
          await body.click();
          await page.keyboard.insertText('😀'.repeat(601));
          await page.keyboard.press('Tab');
          await page.getByRole('textbox', { name: /Write a review before saving/ }).waitFor({ state: 'hidden' });
          assert.doesNotMatch(await page.locator('body').ariaSnapshot(), /Write a review before saving\./);
          await named('Save review').click();
          await page.getByText('Your review is too long. Shorten it and try again.').or(
            page.getByRole('textbox', { name: /Your review is too long/ })).first().waitFor();
        }
        await body.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.insertText(review);
        await page.keyboard.press('Tab');
        await page.screenshot({ path: join(evidence, 'place-review-draft-1440.png') });
        await named('Save review').click();
      await page.getByRole('heading', { name: 'Place review', exact: true }).waitFor({ state: 'hidden' });
        await signIn('owner');
        await pick();
        await body.waitFor();
        const otherContext = await browser.newContext({
          viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce',
        });
        const other = await otherContext.newPage();
        const otherButton = name => other.getByRole('button', { name, exact: true }).first();
        try {
          await other.goto(origin);
          await enableSemantics(other);
          await otherButton('Fixture owner').click();
          await otherButton('Quick Create').click();
          await otherButton('Place review').click();
          const search = other.getByRole('textbox', { name: /Search places/ });
          await search.click();
          await other.keyboard.insertText('National Gallery');
          await other.getByRole('button', { name: /National Gallery Singapore/ }).first().click();
          const otherBody = other.getByRole('textbox', { name: /Your review/ });
          await otherBody.click();
          await other.keyboard.press('Control+A');
          await other.keyboard.insertText(`${review} concurrent`);
          await other.keyboard.press('Tab');
          await otherButton('Save review').click();
          await other.getByRole('heading', { name: 'Place review', exact: true }).waitFor({ state: 'hidden' });
          await named('Delete review').click();
          await named('Delete review').click();
          await page.getByRole('textbox', { name: /Your review changed elsewhere\. Reopen it before deleting/ }).waitFor();
          await page.screenshot({ path: join(evidence, 'place-review-delete-conflict.png') });
          await body.click();
          await page.keyboard.press('Control+A');
          await page.keyboard.insertText(`${review} stale`);
          await page.keyboard.press('Tab');
          await page.getByRole('textbox', { name: /Your review changed elsewhere\. Reopen it before deleting/ }).waitFor();
          await named('Save review').click();
          await page.getByRole('textbox', { name: /Your review changed elsewhere/ }).waitFor();
          await page.screenshot({ path: join(evidence, 'place-review-conflict.png') });
          await named('Close').click();
          await named('Discard changes').click();
          await page.getByRole('heading', { name: 'Place review', exact: true }).waitFor({ state: 'hidden' });
        } finally {
          await otherContext.close();
        }
        await pick();
        await body.waitFor();
        await body.click();
        const latest = await page.evaluate(() => {
          let element = document.activeElement;
          while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
          return typeof element?.value === 'string' ? element.value : '';
        });
        assert.equal(latest, `${review} concurrent`, 'stale save must not overwrite the later review');
        await named('2 stars').or(page.getByRole('checkbox', { name: '2 stars' })).first().click();
        await body.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.insertText(revised);
        await page.keyboard.press('Tab');
        await named('Save review').click();
        await page.getByRole('heading', { name: 'Place review', exact: true }).waitFor({ state: 'hidden' });
        await signIn('member');
        await named('Search places, guides and posts').click();
        await enter('Search TripMate', 'National Gallery');
        await named('National Gallery Singapore').click();
        await page.waitForURL('**/#/explore/place/stb-1001');
        await named('Arts in the Civic District').waitFor();
        await page.getByRole('button', { name: /^(Save guide|Remove saved guide) Arts in the Civic District$/ }).waitFor();
        await page.mouse.move(1100, 700);
        await page.mouse.wheel(0, 1800);
        await named('TripMate reviews').or(visibleCopy('TripMate reviews')).first().click();
        await visibleCopy(revised).or(page.getByRole('group', { name: new RegExp(revised) })).first().waitFor();
        await page.getByText(/2 out of 5/).or(page.getByRole('group', { name: /2 out of 5/ })).first().waitFor();
        assert.equal(await named('Delete review').count(), 0);
        await page.screenshot({ path: join(evidence, 'place-review-member-readback-1440.png') });
        await signIn('owner');
        await pick();
        await named('Delete review').click();
        await named('Delete review').click();
      await page.getByRole('heading', { name: 'Place review', exact: true }).waitFor({ state: 'hidden' });
        await signIn('member');
        await named('Search places, guides and posts').click();
        await enter('Search TripMate', 'National Gallery');
        await named('National Gallery Singapore').click();
        await page.waitForURL('**/#/explore/place/stb-1001');
        await named('Arts in the Civic District').waitFor();
        await page.getByRole('button', { name: /^(Save guide|Remove saved guide) Arts in the Civic District$/ }).waitFor();
        await page.mouse.move(1100, 700);
        await page.mouse.wheel(0, 1800);
        await named('TripMate reviews').or(visibleCopy('TripMate reviews')).first().click();
        await page.getByText('No reviews on this page', { exact: true })
          .or(page.getByRole('group', { name: /No reviews on this page/ })).first().waitFor();
        assert.equal(await visibleCopy(revised).count(), 0);
        checkpoints.push({ state: 'review validates UTF-8 size, rejects stale concurrent edits and deletions, supports updates and author-only deletion' });
      }
      if (process.argv.includes('--inbox')) {
        const reopen = async role => {
          await page.reload();
          await enableSemantics();
          await named(`Fixture ${role}`).click();
        };
        const text = `Afterglow QA message ${Date.now()}`;
        await reopen('owner');
        if (process.argv.includes('--directory')) {
          await named('Inbox').click();
          await visibleCopy('Choose a conversation').waitFor();
          await enter('Find people', 'tHeO Ro');
          const contact = page.getByRole('button', { name: /Theo Rowan.*@theo/ });
          await contact.waitFor();
          await page.screenshot({ path: join(evidence, 'inbox-directory-name-search.png') });
          await page.setViewportSize({ width: 720, height: 900 });
          await contact.focus();
          await page.keyboard.press('Enter');
          await page.getByRole('textbox', { name: 'Write a message' }).waitFor();
          await page.screenshot({ path: join(evidence, 'inbox-directory-narrow-conversation.png') });
          await page.setViewportSize({ width: 1440, height: 900 });
          await reopen('owner');
        }
        await named('Community').click();
        const fixturePost = named('Read Planning a day by the river');
        await page.mouse.move(520, 500);
        for (let step = 0; step < 25 && !(await fixturePost.isVisible()); step++) {
          if (await named('Load more posts').isVisible()) {
            await named('Load more posts').click();
          } else {
            await page.mouse.wheel(0, 600);
          }
          await paint();
        }
        await fixturePost.click();
        await named('Send post in a message').click();
        await page.waitForURL('**/#/inbox?post=sandbox-singapore-river-plan');
        if (process.argv.includes('--directory')) {
          await enter('Find people', 'tHeO Ro');
          const result = page.getByRole('button', { name: /Theo Rowan.*@theo/ });
          await result.waitFor();
          await page.screenshot({ path: join(evidence, 'inbox-directory-by-name.png') });
          await named('Clear people search').click();
          await enter('Find people', '@th');
          await result.click();
          await page.screenshot({ path: join(evidence, 'inbox-directory-selected.png') });
          await named('Clear people search').click();
          await enter('Find people', 'No recipient matches this name');
          await visibleCopy('No matching members').waitFor();
          await named('Clear people search').click();
          checkpoints.push({ state: 'Inbox directory resolves case-insensitive name and handle prefixes and renders an empty search state' });
        } else {
          await named('New message').click();
          await enter('TripMate handle', 'theo');
          await named('Open conversation').click();
        }
        await enter('Write a message', text);
        if (process.argv.includes('--directory')) {
          await visibleCopy('TripMate post attached').waitFor();
          await visibleCopy('Planning a day by the river').waitFor();
          await page.screenshot({ path: join(evidence, 'inbox-directory-composer.png') });
        }
        await named('Send message').click();
        await visibleCopy(text).waitFor();
        await page.waitForURL('**/#/inbox');
        await page.screenshot({ path: join(evidence, 'inbox-sender-1440.png') });
        await reopen('member');
        await page.getByRole('button', { name: /@mira/ })
          .or(page.getByRole('group', { name: /^@mira/ })).first().click();
        await visibleCopy(text).waitFor();
        assert.equal(await visibleCopy('TripMate post attached').count(), 0);
        await page.screenshot({ path: join(evidence, 'inbox-recipient-1440.png') });
        await page.getByRole('group', { name: /^@mira ·/ })
          .filter({ has: page.getByText(text, { exact: true }) })
          .getByRole('button', { name: 'Open shared post', exact: true }).click();
        await visibleCopy('Planning a day by the river').waitFor();
        await named('Close').click();
        await reopen('other');
        await visibleCopy('No conversations yet').waitFor();
        checkpoints.push({ state: 'post sent through Inbox, visible on recipient reload and absent from another member’s inbox' });
        if (process.argv.includes('--directory')) {
          await page.goto(`${origin}/#/inbox?post=v5-unavailable-post`);
          await reopen('owner');
          await enter('Find people', '@th');
          await page.getByRole('button', { name: /Theo Rowan.*@theo/ }).click();
          await visibleCopy('Attached post unavailable').waitFor();
          assert.ok(await named('Send message').isDisabled());
          await named('Remove attachment').click();
          await page.waitForURL('**/#/inbox');
          await visibleCopy('Attached post unavailable').waitFor({ state: 'hidden' });
          checkpoints.push({ state: 'the composer previews the current shared story and prevents sending an unavailable attachment until removed' });
        }
      }
      if (process.argv.includes('--profile')) {
        const openAccount = async () => {
          await page.reload();
          await enableSemantics();
          await named('Fixture other').click();
          await named('Account').click();
        };
        await openAccount();
        assert.equal(await page.getByRole('img').count(), 0, 'Use a fixture profile without manually selected photos');
        await named('Edit profile').click();
        await named('Choose cover photo').click();
        const presetNames = [
          'Marina Bay, Singapore',
          'Supertree Grove, Singapore',
          'National Gallery from the Padang',
          'Pagoda Street, Chinatown, Singapore',
          'Sultan Mosque, Singapore',
          'Tian Tian Hainanese Chicken Rice, Maxwell Food Centre, Singapore',
        ];
        for (const preset of presetNames) {
          await page.getByRole('radio', { name: preset, exact: true }).waitFor();
        }
        const groveCover = page.getByRole('radio', { name: 'Supertree Grove, Singapore', exact: true });
        await groveCover.focus();
        await page.keyboard.press('Space');
        await page.getByRole('radio', { name: 'Supertree Grove, Singapore', checked: true }).waitFor();
        await page.screenshot({ path: join(evidence, 'profile-cover-chooser-1440.png') });
        await named('Cancel').click();
        assert.equal(await page.getByRole('img', { name: /Supertree Grove/ }).count(), 0);
        await named('Choose cover photo').click();
        await page.getByRole('radio', { name: /Marina Bay, Singapore/ }).click();
        await named('Choose photo').click();
        await named('Choose avatar').click();
        await page.getByRole('radio', { name: 'Supertree Grove, Singapore', exact: true }).click();
        await page.getByRole('radio', { name: 'Supertree Grove, Singapore', checked: true }).waitFor();
        await page.screenshot({ path: join(evidence, 'profile-avatar-chooser-1440.png') });
        await named('Choose photo').click();
        await page.screenshot({ path: join(evidence, 'profile-photo-preview-1440.png') });
        await named('Save profile').click();
        await page.waitForURL(url => !url.hash.includes('/profile/edit'));
        await openAccount();
        await page.getByRole('img', { name: /Marina Bay, Singapore/ }).waitFor();
        await page.getByRole('img', { name: /Supertree Grove, Singapore/ }).waitFor();
        await page.screenshot({ path: join(evidence, 'profile-photos-readback-1440.png') });
        await named('Edit profile').click();
        await named('Choose cover photo').click();
        await named('Remove photo').click();
        await named('Choose avatar').click();
        await named('Remove photo').click();
        await named('Save profile').click();
        await page.waitForURL(url => !url.hash.includes('/profile/edit'));
        checkpoints.push({ state: 'licensed profile cover and avatar persist across reload and can be cleared' });
      }
      if (process.argv.includes('--following')) {
        const widerFollowList = process.argv.includes('--following-wide');
        if (widerFollowList) {
          const { stageFollowingWindow } = await import('./following-fixture.mjs');
          cleanupFollowingWindow = await stageFollowingWindow();
        }
        const stamp = Date.now();
        const followedPost = `Afterglow following QA ${stamp}`;
        const otherPost = `Afterglow general QA ${stamp}`;
        const inCommunity = async role => {
          await page.goto(`${origin}/#/community`);
          await page.reload();
          await enableSemantics();
          await named(`Fixture ${role}`).click();
          await named('New story').waitFor();
        };
        const publish = async (role, title) => {
          await inCommunity(role);
          await named('New story').click();
          await enter('Post title', title);
          const addMedia = named('Add photos or videos').or(named('Add photos')).first();
          const withPhoto = role === 'owner' && await addMedia.isVisible();
          let asset;
          if (withPhoto) {
            await enter('Travel story', 'Singapore follow-feed fixture. Supertree Grove (54147550238) by Mustang Joe, CC0 1.0.');
            const chooser = page.waitForEvent('filechooser');
            await addMedia.click();
            const uploaded = page.waitForResponse(response => new URL(response.url()).port === '7416' && response.request().method() === 'POST');
            await (await chooser).setFiles(fileURLToPath(new URL('../../../app/assets/coastal/gardens.webp', import.meta.url)));
            asset = (await (await uploaded).json()).id;
            await page.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
          } else {
            await enter('Travel story', 'Fictional Singapore catalog story created for the following-feed integration check.');
          }
          await named('Preview for members').click();
          await page.getByRole('checkbox', { name: /I reviewed this story/ }).click();
          await named('Publish to members').click();
          await page.waitForURL('**/#/community/profile/*');
          await named(title).waitFor();
          await named('Community').click();
          return asset;
        };
        const choice = name => page.getByRole('checkbox', { name, exact: true });
        const closePanel = () => page.getByRole('button', { name: /^Close(?: Close)?$/ }).first().click();
        const photoId = await publish('owner', followedPost);
        await publish('other', otherPost);
        await inCommunity('member');
        await named(`Read ${otherPost}`).waitFor();
        await named('Mira Vale').click();
        await named('Follow').click();
        await named('Unfollow').waitFor();
        await page.screenshot({ path: join(evidence, 'following-public-profile-1440.png') });
        await closePanel();
        await choice('Following').click();
        await named(`Read ${followedPost}`).waitFor();
        assert.equal(await named(`Read ${otherPost}`).count(), 0);
        const cover = page.getByRole('img', { name: 'Photo attached to the travel story' }).first();
        if (photoId) await cover.waitFor();
        await paint();
        await page.screenshot({ path: join(evidence, 'following-feed-1440.png') });
        if (process.argv.includes('--feed-media')) {
          assert.ok(photoId, 'Enable Storage for the responsive-cover test');
          const [thumbnail] = await Promise.all([
            page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`/${photoId}/thumb`)),
            page.setViewportSize({ width: 512, height: 900 }),
          ]);
          assert.equal(thumbnail.status(), 200);
          await cover.waitFor();
          await paint();
          await page.screenshot({ path: join(evidence, 'following-feed-512.png') });
          const [display] = await Promise.all([
            page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`/${photoId}/display`)),
            page.setViewportSize({ width: 1440, height: 900 }),
          ]);
          assert.equal(display.status(), 200);
          await cover.waitFor();
          checkpoints.push({ state: 'switching the feed from 512 to 1440 CSS px replaced its confirmed thumbnail with the display rendition',
            thumbnailBytes: (await thumbnail.body()).length, displayBytes: (await display.body()).length });
        }
        if (widerFollowList) {
          const more = named('Load more posts');
          await page.mouse.move(600, 570);
          for (let step = 0; step < 20 && !(await more.isVisible()); step++) {
            await page.mouse.wheel(0, 560);
            await paint();
          }
          await more.click();
          await paint();
          assert.equal(await page.getByRole('button', { name: /^Read Fixture sparse-window story/ }).count(), 0);
          checkpoints.push({ state: 'following pagination advanced the general-feed cursor without displaying the seeded unrelated posts' });
        }
        await inCommunity('other');
        await choice('Following').click();
        await visibleCopy('No stories from followed people yet').waitFor();
        await inCommunity('member');
        await choice('Following').click();
        await named(`Read ${followedPost}`).click();
        await named('Mira Vale').click();
        await named('Unfollow').click();
        await named('Follow').waitFor();
        await closePanel();
        await closePanel();
        await visibleCopy('No stories from followed people yet').waitFor();
        assert.equal(await named(`Read ${followedPost}`).count(), 0);
        checkpoints.push({
          state: 'follow persisted after sign-in, filtered out another author, stayed private to its account, and removed the author after unfollow',
          followedAuthorsAtPeak: widerFollowList ? 13 : 1,
        });
      }
      if (process.argv.includes('--community-create')) {
        await named('Community').click();
        await named('Share a travel moment').waitFor();
        assert.equal(await page.getByRole('button', { name: 'Quick Create', exact: true }).count(), 1);
        const anchor = await quickCreate.boundingBox();
        assert.ok(anchor.y >= 64, 'Quick Create is anchored inside the feed');
        const unchanged = { x: 18, y: 90, width: 220, height: 120 };
        const before = await page.screenshot({ clip: unchanged });
        await quickCreate.click();
        for (const action of ['Photo / Video', 'Trip', 'Travel tip', 'Place review']) {
          await named(action).waitFor();
        }
        await paint();
        assert.equal(await pixels(await page.screenshot({ clip: unchanged })), await pixels(before));
        await page.screenshot({ path: join(evidence, 'community-create-1440.png') });
        await page.keyboard.press('Escape');
        await named('Travel tip').waitFor({ state: 'hidden' });
        await page.keyboard.press('Enter');
        await named('Travel tip').waitFor();
        await page.keyboard.press('Escape');
        await named('Travel tip').waitFor({ state: 'hidden' });
        await page.setViewportSize({ width: 512, height: 900 });
        await quickCreate.click();
        await named('Place review').waitFor();
        for (const action of ['Photo / Video', 'Place review']) {
          const box = await named(action).boundingBox();
          assert.ok(box && box.x >= 0 && box.x + box.width <= 512);
        }
        await page.screenshot({ path: join(evidence, 'community-create-512.png') });
        await named('Today').click();
        await page.waitForURL('**/#/today');
        await named('Place review').waitFor({ state: 'hidden' });
        await page.goBack();
        await page.waitForURL('**/#/community');
        await named('Share a travel moment').waitFor();
        assert.equal(await named('Place review').count(), 0);
        await page.setViewportSize({ width: 1440, height: 900 });
        await quickCreate.click();
        await named('Trip').click();
        await page.getByRole('textbox', { name: 'Trip name' }).waitFor();
        await named('Cancel').click();
        await named('Share a travel moment').click();
        await page.getByRole('textbox', { name: /^Post title/ }).waitFor();
        await named('Cancel draft').click();
        await named('Start a photo or video story').click();
        await named('Add photos or videos').waitFor();
        await named('Cancel draft').click();
        checkpoints.push({ state: 'Community anchored one Quick Create to the in-feed composer without a scrim, retained keyboard access, opened real editors, and cleared the menu on route changes' });
      }
      if (process.argv.includes('--moments')) {
        const stamp = Date.now();
        const ownerPost = `Singapore gardens ${stamp}`;
        const otherPost = `Singapore Chinatown ${stamp}`;
        const communityAs = async role => {
          await page.goto(`${origin}/#/community`);
          await page.reload();
          await enableSemantics();
          await named(`Fixture ${role}`).click();
          await named('New story').waitFor();
        };
        const publish = async (role, title, file, credit) => {
          await communityAs(role);
          await named('New story').click();
          await enter('Post title', title);
          await enter('Travel story', credit);
          const chooser = page.waitForEvent('filechooser');
          await named('Add photos or videos').click();
          const uploaded = page.waitForResponse(response =>
            new URL(response.url()).port === '7416' && response.request().method() === 'POST');
          await (await chooser).setFiles(fileURLToPath(new URL(`../../../app/assets/coastal/${file}`, import.meta.url)));
          const upload = await uploaded;
          assert.ok(upload.ok());
          await page.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
          await named('Preview for members').click();
          await page.getByRole('checkbox', { name: /I reviewed this story/ }).click();
          await named('Publish to members').click();
          await page.waitForURL('**/#/community/profile/*');
          await named(title).waitFor();
          await named('Community').click();
          return (await upload.json()).id;
        };
        const [ownerPhoto, otherPhoto] = [
          await publish('owner', ownerPost, 'gardens.webp', 'Supertree Grove (54147550238) by Mustang Joe, CC0 1.0.'),
          await publish('other', otherPost, 'chinatown.webp', 'Pagoda Street Chinatown Singapore by kallerna, CC BY-SA 4.0.'),
        ];
        await communityAs('member');
        const viewer = page.getByRole('dialog');
        const caption = title => viewer.getByRole('group', { name: new RegExp(`^${title} `) }).first();
        const openOther = () => named('Open moment from Jun Lark').click();
        await openOther();
        await caption(otherPost).waitFor();
        assert.equal(await named('Pause moments').count(), 0);
        await paint();
        await page.screenshot({ path: join(evidence, 'moment-open-1440.png') });
        await named('Next moment').click();
        await caption(ownerPost).waitFor();
        await paint();
        await page.screenshot({ path: join(evidence, 'moment-next-1440.png') });
        await page.keyboard.press('ArrowLeft');
        await caption(otherPost).waitFor();
        await page.keyboard.press('Escape');
        await viewer.waitFor({ state: 'hidden' });
        checkpoints.push({ state: 'member opened two published media moments, used next and previous, and dismissed with Escape under reduced motion' });
        await page.setViewportSize({ width: 512, height: 900 });
        await openOther();
        await caption(otherPost).waitFor();
        await paint();
        await page.screenshot({ path: join(evidence, 'moment-512.png') });
        await named('Close moment').click();
        await viewer.waitFor({ state: 'hidden' });
        checkpoints.push({ state: 'moment rail and viewer stayed usable at 512 pixels wide' });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await openOther();
        await caption(otherPost).waitFor();
        await named('Pause moments').click();
        const resume = viewer.getByRole('button', { name: /^Resume moments(?: Resume moments)?$/ });
        await resume.waitFor();
        await assert.rejects(caption(ownerPost).waitFor({ timeout: 7600 }), { name: 'TimeoutError' });
        await caption(otherPost).waitFor();
        await resume.click();
        await caption(ownerPost).waitFor({ timeout: 12000 });
        for (const mediaId of [ownerPhoto, otherPhoto]) {
          const requests = await page.evaluate(id => performance.getEntriesByType('resource')
            .some(entry => new URL(entry.name).pathname.endsWith(`/${id}/display`)), mediaId);
          assert.ok(requests, `Viewer loaded the display rendition for ${mediaId}`);
        }
        checkpoints.push({ state: 'normal motion paused through one slide interval and advanced after resume with authorized display images' });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await named('Previous moment').click();
        await caption(otherPost).waitFor();
        const authorContext = await browser.newContext({
          viewport: { width: 1440, height: 1600 },
          serviceWorkers: 'block',
          reducedMotion: 'reduce',
        });
        try {
          const authorPage = await authorContext.newPage();
          authorPage.setDefaultTimeout(15000);
          const authorButton = (name, within = authorPage) => within.getByRole('button', { name, exact: true }).first();
          await authorPage.goto(origin);
          await enableSemantics(authorPage);
          await authorButton('Fixture owner').click();
          await authorButton('Community').or(authorPage.getByRole('tab', { name: 'Community', exact: true })).first().click();
          await authorPage.waitForURL('**/#/community');
          await authorButton(`Read ${ownerPost}`).click();
          await authorButton('Remove post').click();
          const confirmation = authorPage.getByRole('alertdialog');
          await authorButton('Remove post', confirmation).click();
          await confirmation.waitFor({ state: 'hidden' });
          await authorButton(`Read ${ownerPost}`).waitFor({ state: 'hidden' });
        } catch (error) {
          const [authorPage] = authorContext.pages();
          await writeFile(join(evidence, 'moment-author-failure.txt'), `${authorPage.url()}\n${await authorPage.locator('body').ariaSnapshot()}`);
          throw error;
        } finally {
          await authorContext.close();
        }
        await page.bringToFront();
        await caption(otherPost).waitFor();
        await named('Next moment').click();
        await visibleCopy('Moment unavailable').waitFor();
        assert.equal(await caption(ownerPost).count(), 0);
        await page.screenshot({ path: join(evidence, 'moment-withdrawn-1440.png') });
        await named('Close moment').click();
        checkpoints.push({ state: 'an author removed the scoped test story in another browser context and the open member viewer denied it on the next slide' });
      }
      if (process.argv.includes('--media')) {
        const addMedia = named('Add photos').or(named('Add photos or videos')).first();
        const post = `Afterglow QA photo ${Date.now()}`;
        const source = fileURLToPath(new URL('../../../app/assets/coastal/bay.webp', import.meta.url));
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await named('Community').click();
        await quickCreate.click();
        await named('Photo / Video').click();
        await enter('Post title', post);
        await enter('Travel story', 'Marina Bay (P1110047) by Matti Blume, CC BY-SA 4.0. Supertree Grove (54147550238) by Mustang Joe, CC0 1.0. Sources and licenses are in the bundled Singapore photo credits.');
        let uploaded;
        for (let attempt = 0; attempt < 2; attempt++) {
          const chooser = page.waitForEvent('filechooser');
          await addMedia.click();
          const confirmed = page.waitForResponse(response => new URL(response.url()).port === '7416' && response.request().method() === 'POST');
          await (await chooser).setFiles(source);
          const response = await confirmed;
          assert.equal(response.status(), 200);
          const asset = await response.json();
          if (uploaded) assert.deepEqual(uploaded, asset);
          uploaded = asset;
          await addMedia.waitFor();
        }
        await page.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
        assert.equal(await page.getByRole('img', { name: 'Photo attached to the travel story' }).count(), 1);
        let cover = uploaded;
        if (process.argv.includes('--reactions')) {
          const second = fileURLToPath(new URL('../../../app/assets/coastal/gardens.webp', import.meta.url));
          const chooser = page.waitForEvent('filechooser');
          await addMedia.click();
          const confirmed = page.waitForResponse(response => new URL(response.url()).port === '7416' && response.request().method() === 'POST');
          await (await chooser).setFiles(second);
          const secondUpload = await (await confirmed).json();
          await page.getByRole('img', { name: 'Photo attached to the travel story' }).nth(1).waitFor();
          if (process.argv.includes('--reorder')) {
            const options = named('Photo 2 options');
            await options.click();
            await named('Use as cover').waitFor();
            await page.screenshot({ path: join(evidence, 'photo-order-menu-1440.png') });
            await named('Use as cover').click();
            await named('Use as cover').waitFor({ state: 'hidden' });
            cover = secondUpload;
            await page.screenshot({ path: join(evidence, 'photo-cover-reordered-1440.png') });
          }
        }
        await page.screenshot({ path: join(evidence, 'photo-upload-draft-1440.png') });
        await named('Preview for members').click();
        await page.getByRole('checkbox', { name: /I reviewed this story/ }).click();
        await named('Publish to members').click();
        await page.waitForURL('**/#/community/profile/*');
        await named(post).waitFor();
        await named('Community').click();
        await page.reload();
        await enableSemantics();
        await named('Fixture member').click();
        const memberMedia = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`/${cover.id}/display`));
        await named(`Read ${post}`).click();
        await page.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
        const published = await memberMedia;
        const draft = `http://127.0.0.1:7416/v5/media/drafts/${cover.id}/display`;
        const { authorization } = await published.request().allHeaders();
        assert.ok(authorization?.startsWith('Bearer '));
        assert.equal((await context.request.get(draft, { headers: { origin, authorization } })).status(), 404);
        assert.equal((await context.request.get(published.url(), { headers: { origin } })).status(), 401);
        await page.screenshot({ path: join(evidence, 'photo-published-member-1440.png') });
        if (process.argv.includes('--reactions')) {
          const secondPhoto = page.getByRole('checkbox', { name: 'Photo 2', exact: true });
          const [otherPhoto] = await Promise.all([
            page.waitForResponse(response => {
              const uri = new URL(response.url());
              return uri.port === '7416' && uri.pathname.endsWith('/display') && !uri.pathname.includes(cover.id);
            }),
            secondPhoto.click(),
          ]);
          assert.equal(otherPhoto.status(), 200);
          await named('Like · 0').click();
          await named('Unlike · 1').waitFor();
          await page.screenshot({ path: join(evidence, 'photo-second-liked-1440.png') });
          await page.reload();
          await enableSemantics();
          await named('Fixture member').click();
          await named(`Read ${post}`).click();
          await named('Unlike · 1').click();
          await named('Like · 0').waitFor();
          checkpoints.push({ state: 'liked while viewing the second photo, confirmed after a reload, and removed with a consistent count' });
        }
        await named('Close').click();
        checkpoints.push({
          state: 'retry kept one rendition pair, authorized member fetched the published photo, private draft and anonymous reads were denied',
          displayBytes: uploaded.displayBytes,
          thumbnailBytes: uploaded.thumbBytes,
        });
        if (cover.id !== uploaded.id) checkpoints.push({ state: 'the anchored reorder menu moved the second photo to the cover; the next member loaded that photo first' });
      }
      if (process.argv.includes('--video')) {
        const post = `Afterglow QA video ${Date.now()}`;
        const FFmpeg = process.env.TRIPMATE_FFMPEG_PATH;
        assert.ok(FFmpeg, 'Use the same local FFmpeg path as the media gateway');
        const buffer = execFileSync(FFmpeg, ['-v', 'error', '-f', 'lavfi', '-i',
          'testsrc2=size=432x256:rate=24', '-t', '1.5', '-c:v', 'libx264',
          '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1'],
        { windowsHide: true, timeout: 5000 });
        await page.reload();
        await enableSemantics();
        await named('Fixture owner').click();
        await named('Community').click();
        await quickCreate.click();
        await named('Photo / Video').click();
        await enter('Post title', post);
        await enter('Travel story', 'Synthetic motion test pattern for the local video playback check.');
        const chooser = page.waitForEvent('filechooser');
        await named('Add photos or videos').click();
        await (await chooser).setFiles({ name: 'tripmate-qa.mp4', mimeType: 'video/mp4', buffer });
        await page.getByRole('img', { name: 'Video poster for the travel story' }).waitFor({ timeout: 65000 });
        await named('Preview for members').click();
        await page.getByRole('checkbox', { name: /I reviewed this story/ }).click();
        await named('Publish to members').click();
        await page.waitForURL('**/#/community/profile/*');
        await named(post).waitFor();
        await named('Community').click();
        await page.reload();
        await enableSemantics();
        await named('Fixture member').click();
        await named(`Read ${post}`).click();
        assert.equal(await page.locator('video[aria-label="Travel story video"]').count(), 0);
        const [videoResponse] = await Promise.all([
          page.waitForResponse(response => response.headers()['content-type'] === 'video/mp4' && new URL(response.url()).port === '7416'),
          named('Load video').click(),
        ]);
        assert.equal(videoResponse.status(), 200);
        const video = page.locator('video[aria-label="Travel story video"]');
        await video.waitFor();
        await video.evaluate(async player => {
          player.muted = true;
          await player.play();
        });
        await page.waitForFunction(() => document.querySelector('video[aria-label="Travel story video"]')?.currentTime > 0.1);
        await page.screenshot({ path: join(evidence, 'video-playback-1440.png') });
        await named('Close').click();
        await video.waitFor({ state: 'detached' });
        checkpoints.push({ state: 'video poster loaded first, member decoded and played the stored MP4 on demand, player detached on close', renditionBytes: (await videoResponse.body()).length });
      }
      if (process.argv.includes('--drafts')) {
        const title = `Afterglow QA draft ${Date.now()}`;
        const readTitle = async () => {
          await page.getByRole('textbox', { name: /^Post title/ }).click();
          const text = await page.evaluate(() => document.activeElement?.value);
          await page.keyboard.press('Tab');
          return text;
        };
        const draftComposer = async role => {
          await page.reload();
          await enableSemantics();
          await named(`Fixture ${role}`).click();
          await named('Community').click();
          await named('New story').click();
          await page.getByRole('button', { name: 'Save draft', exact: true, disabled: false }).waitFor();
        };
        await draftComposer('owner');
        if (process.env.TRIPMATE_QA_DISCARD_DRAFT && await named('Restore saved draft').isVisible()) {
          await named('Restore saved draft').click();
          await named('Open draft').click();
          await visibleCopy('Saved draft opened.').waitFor();
          assert.equal(await readTitle(), process.env.TRIPMATE_QA_DISCARD_DRAFT);
          await named('Discard saved draft').click();
          await named('Discard saved copy').click();
          await visibleCopy('Saved copy discarded.').waitFor();
          await named('Cancel draft').click();
          await named('Close editor').click();
          await draftComposer('owner');
        }
        assert.equal(await named('Restore saved draft').count(), 0, 'Use a fixture owner without an existing saved draft');
        await enter('Post title', title);
        await enter('Travel story', 'A synthetic travel draft kept private until the author reviews it.');
        const chooser = page.waitForEvent('filechooser');
        await named('Add photos or videos').click();
        await (await chooser).setFiles(fileURLToPath(new URL('../../../app/assets/coastal/gardens.webp', import.meta.url)));
        await page.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
        await named('Cancel draft').click();
        await named('Keep editing').click();
        await named('Save draft').click();
        await visibleCopy('Private draft saved.').waitFor();
        await page.screenshot({ path: join(evidence, 'story-draft-saved-1440.png') });
        await named('Cancel draft').click();
        await draftComposer('member');
        assert.equal(await named('Restore saved draft').count(), 0);
        await draftComposer('owner');
        await named('Restore saved draft').click();
        await named('Open draft').click();
        await page.getByRole('img', { name: 'Photo attached to the travel story' }).waitFor();
        assert.equal(await readTitle(), title);
        await page.screenshot({ path: join(evidence, 'story-draft-restored-1440.png') });
        await named('Discard saved draft').click();
        await named('Discard saved copy').click();
        await visibleCopy('Saved copy discarded.').waitFor();
        await named('Cancel draft').click();
        await named('Close editor').click();
        await draftComposer('owner');
        assert.equal(await named('Restore saved draft').count(), 0);
        await named('Cancel draft').click();
        checkpoints.push({ state: 'dirty close was guarded, private story and photo restored after reauthentication, another member had no access, and the saved copy could be discarded' });
      }
      if (process.argv.includes('--motion')) {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const anchor = await quickCreate.boundingBox();
        assert.ok(anchor);
        const x = anchor.x + anchor.width / 2;
        const y = anchor.y + anchor.height / 2;
        await recordMotion(async () => {
          await page.mouse.click(x, y);
          await page.mouse.click(x, y);
          await page.mouse.click(x, y);
          await named('Travel tip').waitFor();
          await page.mouse.move(x - 30, y + 48);
          await page.locator('body').evaluate(() => new Promise(resolve => {
            const last = performance.now() + 260;
            const frame = time => time < last ? requestAnimationFrame(frame) : resolve();
            requestAnimationFrame(frame);
          }));
        });
        await page.screenshot({ path: join(evidence, 'quick-create-interrupted-1440.png') });
        await page.mouse.click(12, 160);
        await named('Travel tip').waitFor({ state: 'hidden' });
        checkpoints.push({ state: 'Quick Create reverses a rapid close and reopen, then dismisses on outside click' });
      }
      if (process.argv.includes('--keyboard')) {
        await quickCreate.click();
        await named('Travel tip').waitFor();
        await page.keyboard.press('Escape');
        await named('Travel tip').waitFor({ state: 'hidden' });
        await page.keyboard.press('Enter');
        await named('Travel tip').waitFor();
        await page.keyboard.press('End');
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Enter');
        await page.getByRole('textbox', { name: 'Guide title' }).waitFor();
        await page.screenshot({ path: join(evidence, 'keyboard-open-editor-1440.png') });
        await named('Close').click();
        checkpoints.push({ state: 'Escape restored the Quick Create anchor, Enter reopened it, End and Arrow Up chose the travel-tip editor' });
      }
      if (process.argv.includes('--brand')) {
        const icon = await context.newPage();
        await icon.setViewportSize({ width: 190, height: 112 });
        await icon.setContent(`<body style="margin:16px;background:#fff8f3;font:12px Arial">
          <div style="display:flex;gap:18px;align-items:flex-end">
            ${[16, 32, 48].map(size => `<div><img src="${origin}/afterglow/app-icon.svg"
              width="${size}" height="${size}" alt="TripMate ${size} pixels"><p>${size}px</p></div>`).join('')}
          </div></body>`);
        await icon.locator('img').last().evaluate(image => image.decode());
        assert.deepEqual(await icon.locator('img').evaluateAll(images => images.map(image => image.naturalWidth > 0)), [true, true, true]);
        await icon.screenshot({ path: join(evidence, 'app-icon-sizes.png') });
        await icon.close();
      }
    }
  }
  assert.deepEqual(errors, []);
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify({
    version, engine, browser: browser.version(), checkpoints, responses, errors,
  }, null, 2));
} catch (error) {
  await page.screenshot({ path: join(evidence, 'failure.png') }).catch(() => {});
  await writeFile(join(evidence, 'failure.txt'), `${error.stack}\n${await page.locator('body').ariaSnapshot()}\n${JSON.stringify({ errors, diagnostics, responses: responses.slice(-20) }, null, 2)}`);
  throw error;
} finally {
  try {
    await cleanupFollowingWindow?.();
  } finally {
    await browser.close();
  }
}
