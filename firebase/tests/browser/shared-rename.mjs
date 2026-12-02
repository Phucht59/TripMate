import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getFirestore,
  Timestamp, writeBatch } from 'firebase/firestore';
import { chromium } from 'playwright-core';
import { publishB04 } from '../../publish-b04.mjs';
import { projectViewerItinerary } from '../../share-b10.mjs';
import { accounts as pilotAccounts, dataset, project as pilotProject, review as pilotReview,
  titles as pilotTitles, trip as pilotTrip, view as pilotView } from '../../b13c/pilot.mjs';
import { envelope } from '../../b13e/accounting.mjs';
import { startGateway } from '../../b13f/gateway.mjs';
import { listenPath } from '../../b13f/webchannel.mjs';
import { followupFlutter } from '../../b13g/contract.mjs';
import { liveOrigins, redirectFirebase } from '../../b13g/live-transport.mjs';
import { browserDiagnostics, confirmedSnapshot } from './pilot-diagnostics.mjs';

export async function runBrowserPilot(live) {
const b13c = live || process.argv.includes('--b13c');
const b13f = live || process.argv.includes('--b13f');
assert.ok(!b13f || b13c);
const projectId = b13c ? pilotProject : 'tripmate-unprovisioned-test';
const home = live?.gateway.origin ?? 'http://127.0.0.1:7358';
const authOrigin = 'http://127.0.0.1:9099';
const firestoreOrigin = 'http://127.0.0.1:8080';
const output = live?.output ?? process.env.TRIPMATE_SHARED_SMOKE_DIR;
assert.ok(output, 'Run scripts/verify-shared-rename.ps1.');
const closed = !live && process.argv.includes('--closed');
if (!closed && !live) {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
}
const allowed = new Set(closed || live ? [home] : [home, authOrigin, firestoreOrigin]);
const origins = new Set();
const errors = [];
const commits = [];
const network = {firestoreHttpAttempts:0, authHttpAttempts:0, blocked:0, budgetStops:0,
  sdkCommitWriteAttempts:0, sdkCommitVerifyAttempts:0, batchGetDocumentAttempts:0, queryAttempts:0, channelHttpAttempts:0,
  browserEncodedResponseBodyBytes:0, browserNetworkFailures:0, forwardedFirestoreCommitResponseBodyBytes:0,
  browserFailureCodes:{}};
let loss = 'idle';
let stage = 'startup';
const diagnostics = browserDiagnostics(output);
const checkpoint = (id,expected,page,assertion,action) => {
  stage = id;
  return diagnostics.checkpoint(id,expected,page,assertion,action);
};
const signal = (page, area, state) => live && diagnostics.wait(page, row => row.area === area && row.state === state);
const snapshot = (page, area, revision) => live && diagnostics.wait(page, row => confirmedSnapshot(row,area,revision));
const browserOptions = {
  executablePath: live?.chrome ?? process.env.CHROME_EXECUTABLE,
  args: ['--disable-background-networking', '--proxy-server=http://127.0.0.1:1'],
};
const browser = await chromium.launch(browserOptions);
let viewerBrowser;
const gateway = live?.gateway ?? (b13f ? await startGateway({firestore:firestoreOrigin, auth:authOrigin}).catch(async error => {
  await browser.close();
  throw error;
}) : null);

async function newPage(width, owner = false, role = 'other') {
  // The foreground Viewer runs on another device in the pilot model.
  const instance = role === 'viewer' && b13c && !live?.diagnosticR1 ?
    (viewerBrowser ??= await chromium.launch(browserOptions)) : browser;
  const context = await instance.newContext({viewport:{width, height:980}, serviceWorkers:'block'});
  if (live) await context.addInitScript(redirectFirebase,{home,mount:gateway.mount,origins:liveOrigins,role,listenPath});
  const page = await context.newPage();
  diagnostics.attach(page,role);
  if (b13c) {
    const cdp = await context.newCDPSession(page);
    const requests = new Set();
    await cdp.send('Network.enable');
    cdp.on('Network.requestWillBeSent', event => {
      const origin = new URL(event.request.url).origin;
      if (live ? event.request.url.startsWith(home + gateway.mount + '/') : [authOrigin, firestoreOrigin].includes(origin)) {
        requests.add(event.requestId);
      }
    });
    cdp.on('Network.dataReceived', event => {
      if (requests.has(event.requestId)) network.browserEncodedResponseBodyBytes += event.encodedDataLength;
    });
    cdp.on('Network.loadingFinished', event => requests.delete(event.requestId));
    cdp.on('Network.loadingFailed', event => {
      if (requests.delete(event.requestId)) network.browserNetworkFailures += 1;
    });
  }
  page.on('pageerror', () => errors.push('PAGE_ERROR'));
  if (live) page.on('requestfailed',request => {
    const raw = request.failure()?.errorText;
    const code = /^net::[A-Z0-9_]+$/.test(raw ?? '') ? raw : 'UNCLASSIFIED_BROWSER_REQUEST_FAILURE';
    network.browserFailureCodes[code] = (network.browserFailureCodes[code] ?? 0) + 1;
  });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['http:', 'https:'].includes(url.protocol)) return route.continue();
    origins.add(url.origin);
    if (!allowed.has(url.origin)) { network.blocked += 1; return route.abort(); }
    const firestore = live ? url.pathname.startsWith(gateway.mount + '/firestore/') : url.origin === firestoreOrigin;
    const auth = live ? [gateway.mount + '/auth/',gateway.mount + '/token/'].some(prefix => url.pathname.startsWith(prefix)) :
      url.origin === authOrigin;
    if (auth) network.authHttpAttempts += 1;
    if (firestore) network.firestoreHttpAttempts += 1;
    if (b13c && network.authHttpAttempts + network.firestoreHttpAttempts > envelope.flutter.requests) {
      network.budgetStops += 1;
      return route.abort();
    }
    if (firestore && url.pathname.endsWith('documents:batchGet')) {
      network.batchGetDocumentAttempts += request.postDataJSON()?.documents?.length ?? 0;
    }
    if (firestore && url.pathname.endsWith(':runQuery')) network.queryAttempts += 1;
    const listen = firestore && url.pathname.endsWith('/channel');
    if (listen) network.channelHttpAttempts += 1;
    if (owner && firestore && loss === 'dropped') return route.abort();
    const forwarded = gateway && !live && url.origin !== home ?
      {url:gateway.routeUrl(url.origin === firestoreOrigin ? 'firestore' : 'auth', url)} : {};
    if (!firestore || !url.pathname.endsWith('documents:commit')) {
      return route.continue(forwarded);
    }
    const writes = request.postDataJSON()?.writes ?? [];
    network.sdkCommitVerifyAttempts += writes.filter(write => write.verify).length;
    network.sdkCommitWriteAttempts += writes.filter(write => !write.verify).length;
    if (b13c && (network.sdkCommitWriteAttempts > envelope.flutter.writes || writes.some(write => write.delete))) {
      network.budgetStops += 1;
      return route.abort();
    }
    const docs = writes.flatMap(write =>
      write.update?.name ? [write.update.name.split('/documents/')[1]] : []);
    if (!docs.some(path => path.includes('/tripOperations/'))) return route.continue(forwarded);
    const response = await route.fetch({...forwarded, maxRetries:0, maxRedirects:0});
    network.forwardedFirestoreCommitResponseBodyBytes += (await response.body()).byteLength;
    commits.push({stage, status:response.status(), docs});
    if (owner && loss === 'armed' && response.ok()) {
      loss = 'dropped';
      return route.abort();
    }
    return route.fulfill({response});
  });
  return page;
}

const escaped = value => value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
const exact = text => new RegExp('^' + escaped(text) + '$', 'i');
async function show(page, label, timeout = 15000) {
  const match = label instanceof RegExp ? label : new RegExp(escaped(label), 'i');
  await Promise.any([
    page.getByLabel(match).first().waitFor({timeout}),
    page.locator('flt-semantics').filter({hasText:match}).last().waitFor({timeout}),
    page.getByText(match).first().waitFor({timeout}),
  ]);
}
async function press(page, label) {
  const match = label instanceof RegExp ? label : exact(label);
  const candidates = ['button', 'tab', 'checkbox'].map(role =>
    page.getByRole(role, {name:match}).first());
  candidates.push(page.getByLabel(match).first(), page.getByText(match).last());
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    for (const item of candidates) {
      if (!await item.isVisible()) continue;
      try { await item.click({timeout:800}); return; } catch {}
    }
    await page.waitForTimeout(110);
  }
  throw new Error('Cannot activate ' + label);
}
async function fill(page, label, value) {
  await page.getByRole('textbox', {name:exact(label)}).first().click();
  const editing = page.locator('input.flt-text-editing, textarea.flt-text-editing').last();
  if (await editing.count()) await editing.fill(value);
  else {
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(value);
  }
  await page.keyboard.press('Tab');
}
async function open(page) {
  diagnostics.select(page);
  await page.bringToFront();
  await page.goto(home);
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const semantics = page.locator('flt-semantics-host flt-semantics').first();
  const deadline = Date.now() + 25000;
  await placeholder.or(semantics).first().waitFor({state:'attached',timeout:25000});
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await semantics.waitFor({state:'attached',timeout:Math.max(1,deadline-Date.now())});
}
async function submitLogin(page, account) {
  await fill(page, 'Synthetic email', account.email);
  await fill(page, 'Password', account.password);
  await press(page, 'Sign in');
}
async function signIn(page, account, expected = 'Cloud sandbox') {
  await open(page);
  await submitLogin(page,account);
  await show(page, expected, 24000);
}
const trips = /^Trips(?:$|,|\b Tab)/i;
const today = /^Today(?:$|,|\b Tab)/i;
const tripTitle = b13c ? 'B13C fictional itinerary' : 'Synthetic harbor day';
async function openTrip(page) {
  await page.bringToFront();
  await press(page, trips);
  await press(page, new RegExp('^' + tripTitle, 'i'));
}
async function draft(page, before, after) {
  await page.bringToFront();
  await press(page, 'Edit title for ' + before);
  await fill(page, 'Activity title', after);
  await press(page, 'Apply to draft');
  await show(page, '1 draft change');
}
async function save(page, revision) {
  stage = `R${revision} submit Owner edit`;
  await press(page, 'Save changes');
  const confirmed = async () => {
    stage = `R${revision} wait for Owner save acknowledgement`;
    await show(page, 'Changes saved.', 24000);
    stage = `R${revision} wait for confirmed revision in Owner UI`;
    await show(page, 'Synced · Confirmed revision ' + revision);
  };
  if (revision === 3) await checkpoint('R3.01','Owner UI shows confirmed revision 3',page,
    'visible: Changes saved.; then Synced · Confirmed revision 3',confirmed);
  else await confirmed();
}
async function reopenDeniedView(page, hash, checkpoint) {
  stage = `${checkpoint} open Viewer shared list`;
  await page.bringToFront();
  await page.evaluate(() => { location.hash = '#/trips/shared'; });
  await show(page, 'Shared with me');
  stage = `${checkpoint} open old Viewer link and verify denial`;
  await page.evaluate(value => { location.hash = value; }, hash);
  await show(page, 'Shared access unavailable');
}
function safeFailureKind(error) {
  if (error instanceof assert.AssertionError) return 'ASSERTION';
  if (error?.name === 'TimeoutError' || error instanceof AggregateError &&
      error.errors.length > 0 && error.errors.every(item => item?.name === 'TimeoutError')) {
    return 'BROWSER_TIMEOUT';
  }
  return 'CHECK_FAILED';
}
const apps = [];
async function account(role) {
  if (live) return live.account(role);
  const app = initializeApp({projectId, apiKey:'emulator-only'}, role);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, authOrigin, {disableWarnings:true});
  const email = b13c ? pilotAccounts[role].email : role + '@b13b.example.test';
  const password = randomUUID();
  if (b13c) {
    const reply = await fetch(`${authOrigin}/identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts`, {
      method:'POST', headers:{authorization:'Bearer owner', 'content-type':'application/json'},
      body:JSON.stringify({localId:pilotAccounts[role].uid, email, password}), signal:AbortSignal.timeout(5000),
    });
    assert.equal(reply.status, 200, 'Auth Emulator fixed-UID provisioning');
    await reply.body?.cancel();
  }
  const {user} = b13c ? await signInWithEmailAndPassword(auth, email, password) :
    await createUserWithEmailAndPassword(auth, email, password);
  if (b13c) assert.equal(user.uid, pilotAccounts[role].uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  return {email, password, uid:user.uid, db};
}
const read = live ? live.read : async (db, path) => (await getDocFromServer(doc(db, path))).data();

async function scenario() {
  const owner = await account('owner'), viewer = await account('viewer');
  const trip = b13c ? pilotTrip : 'b13bTrip123456789012', view = b13c ? pilotView : 'b13bView123456789012';
  const destination = b13c ? 'Lumen Harbor' : 'Porto Vela';
  const place = b13c ? 'Signal Quay' : 'Amber Quay';
  const metaPath = 'tripMeta/' + trip, planPath = 'tripPlans/' + trip;
  const viewPath = 'tripShareViews/' + view;
  const statePath = 'tripShareStates/' + trip;
  const grantPath = 'tripGrants/' + view + '/recipients/' + viewer.uid;
  const indexPath = 'users/' + viewer.uid + '/sharedTripIndex/' + view;
  const receiptPath = op => 'users/' + owner.uid + '/tripOperations/' + op;
  const [originalTitle, titleAt2, titleAt3, titleAt4, titleAt5] = b13c ? pilotTitles :
    ['Synthetic morning activity','Private harbor meeting point','Private harbor revision three',
      'Private harbor revision four','Private harbor revision five'];
  const staleTitle = 'Synthetic stale harbor draft';
  const env = live ? null : await initializeTestEnvironment({projectId,
    firestore:{host:'127.0.0.1', port:8080, ...(b13c ?
      {rules:await readFile(new URL('../../b13c/firestore.rules', import.meta.url), 'utf8')} : {})}});
  const setup = task => env.withSecurityRulesDisabled(ctx => task(ctx.firestore()));
  try {
    stage = 'seed pre-shared R1';
    if (!live) await setup(async db => {
      if (b13c) {
        const seed = writeBatch(db);
        for (const [path, data] of Object.entries(dataset(new Date().toISOString().slice(0,10)).documents)) {
          seed.set(doc(db, path), data);
        }
        seed.set(doc(db, 'runtimeAdmission/current'), {project:projectId, sparkApproved:true,
          review:pilotReview, expiresAt:Timestamp.fromMillis(Date.now() + 15 * 60_000)});
        await seed.commit();
        return;
      }
      await publishB04(db);
      const stamp = Timestamp.now(), day = Math.floor(Date.now() / 86400000);
      const meta = {schema:1, ownerId:owner.uid, state:'OPEN', revision:1, planRevision:1,
        title:tripTitle, destinationId:'porto-vela', destinationName:'Porto Vela',
        zone:'Etc/UTC', startDay:day, origin:null, createdAt:stamp, updatedAt:stamp};
      const plan = {schema:2, tripId:trip, revision:1, unscheduled:[],
        used:[trip + ':d0', trip + ':d0:i0'], days:[{id:trip + ':d0', label:'Harbor',
          stops:[{id:trip + ':d0:i0', title:originalTitle, placeId:'amber-quay',
            mode:'FLEXIBLE_LOCAL', minute:540, duration:60, instant:null, anchorDay:null,
            anchorZone:null, displayMinute:540, checkStart:day * 1440 + 540}]}]};
      const projection = await projectViewerItinerary(path => read(db, path), meta, plan);
      assert.equal(projection.days[0].stops[0].name, 'Amber Quay');
      const seed = writeBatch(db);
      for (const [path, data] of Object.entries({
        'runtimeAdmission/current':{project:projectId, sparkApproved:true, review:'B13B-EMULATOR-ONLY'},
        ['members/' + owner.uid]:{enabled:true, sandboxSynthetic:true},
        ['members/' + viewer.uid]:{enabled:true, sandboxSynthetic:true},
        [metaPath]:meta, [planPath]:plan, ['tripShareBindings/' + view]:{trip},
        [statePath]:{viewId:view, revision:1,
          entries:[{uid:viewer.uid, handle:'theo', state:'ACTIVE', accessRevision:1}]},
        [grantPath]:{role:'VIEW', state:'ACTIVE', expiresAt:null, accessRevision:1},
        [indexPath]:{schema:1}, [viewPath]:projection,
      })) seed.set(doc(db, path), data);
      await seed.commit();
    });
    const originalView = await read(viewer.db, viewPath);
    assert.equal(originalView.revision, 1);
    let ownerPage;
    await checkpoint('R1.01','Owner browser initialized',null,'isolated Chrome context and Flutter semantics attached',async () => {
      ownerPage = await newPage(1440,true,'owner');
      await open(ownerPage);
      return signal(ownerPage,'flutter','ready');
    });
    await checkpoint('R1.02','Owner authentication completed',ownerPage,'auth.completed',async () => {
      await submitLogin(ownerPage,owner);
      return signal(ownerPage,'auth','completed');
    });
    await checkpoint('R1.03','Owner membership and admission verified',ownerPage,
      'current member and admission snapshots; admitted UI visible',async () => {
      await show(ownerPage,'Cloud sandbox');
      await snapshot(ownerPage,'membership');
      await snapshot(ownerPage,'admission');
      return signal(ownerPage,'gate','admitted');
    });
    const ownerTrip = new RegExp('^' + tripTitle, 'i');
    await checkpoint('R1.04','Owner trip list received',ownerPage,'current tripList snapshot and expected trip visible',async () => {
      await press(ownerPage,trips);
      await show(ownerPage,ownerTrip);
      return snapshot(ownerPage,'tripList');
    });
    await checkpoint('R1.05','Owner itinerary received',ownerPage,
      'tripPlan confirmed after header reread; owner itinerary route',async () => {
      await press(ownerPage,ownerTrip);
      if (live) await ownerPage.waitForURL(url => url.hash === '#/trips/'+trip,{timeout:15000});
      return live && diagnostics.wait(ownerPage,row => row.area === 'tripPlan' && row.state === 'confirmed' && row.revision === 1);
    });
    await checkpoint('R1.06','Owner revision 1 visible',ownerPage,'visible: Synced · Confirmed revision 1',
      () => show(ownerPage,'Synced · Confirmed revision 1'));
    let viewerPage;
    await checkpoint('R1.07','Viewer browser initialized',null,'isolated Chrome context and Flutter semantics attached',async () => {
      viewerPage = await newPage(768,false,'viewer');
      await open(viewerPage);
      return signal(viewerPage,'flutter','ready');
    });
    await checkpoint('R1.08','Viewer authentication completed',viewerPage,'auth.completed',async () => {
      await submitLogin(viewerPage,viewer);
      return signal(viewerPage,'auth','completed');
    });
    await checkpoint('R1.09','Viewer membership and admission verified',viewerPage,
      'current member and admission snapshots; admitted UI visible',async () => {
      await show(viewerPage,'Cloud sandbox');
      await snapshot(viewerPage,'membership');
      await snapshot(viewerPage,'admission');
      return signal(viewerPage,'gate','admitted');
    });
    await checkpoint('R1.10','Viewer opened shared itinerary link',viewerPage,
      'shared-list item opens exact fixture route',async () => {
      await press(viewerPage,trips);
      await press(viewerPage,'Shared with me');
      await press(viewerPage,new RegExp('^' + destination,'i'));
      if (live) {
        await viewerPage.waitForURL(url => url.hash === '#/trips/shared/'+view,{timeout:15000});
        return signal(viewerPage,'route','viewerItinerary');
      }
    });
    await checkpoint('R1.11','Viewer itinerary projection received',viewerPage,
      'current viewerProjection snapshot at revision 1',() => snapshot(viewerPage,'viewerProjection',1));
    await checkpoint('R1.12','Viewer revision 1 visible',viewerPage,
      'visible revision 1 and eligible place; exact fixture hash',async () => {
      await show(viewerPage,'Last server check, revision 1');
      await show(viewerPage,place);
      assert.equal(new URL(viewerPage.url()).hash,'#/trips/shared/'+view);
    });
    const viewerHash = new URL(viewerPage.url()).hash;
    if (live?.diagnosticR1) return {scope:'R1_DIAGNOSTIC_ONLY',trip,view,revision:1,target:live.target};
    const stalePage = await newPage(768,false,'staleOwner');
    await checkpoint('R1.13','Stale Owner draft based on R1',stalePage,'draft contains one change before R2',async () => {
      await signIn(stalePage,owner);
      await openTrip(stalePage);
      await draft(stalePage,originalTitle,staleTitle);
    });

    console.log(stage = 'commit R2, drop the response and check the Viewer');
    await draft(ownerPage, originalTitle, titleAt2);
    loss = 'armed';
    await press(ownerPage, 'Save changes');
    await show(ownerPage, /Connection unconfirmed|Confirmation unavailable/i, 26000);
    assert.equal(loss, 'dropped');
    const metaAt2 = await read(owner.db, metaPath);
    assert.equal(metaAt2.revision, 2);
    const receiptAt2 = await read(owner.db, receiptPath(metaAt2.lastOperationId));
    assert.equal(receiptAt2.revision, 2);
    assert.deepEqual(await read(viewer.db, viewPath), {...originalView, revision:2});
    await viewerPage.bringToFront();
    await press(viewerPage, 'Refresh shared access');
    await show(viewerPage, 'Last server check, revision 2');
    await show(viewerPage, place);
    assert.equal(await viewerPage.getByText(titleAt2, {exact:true}).count(), 0);

    console.log(stage = 'replay the same Flutter submission');
    loss = 'idle';
    await ownerPage.bringToFront();
    if (await ownerPage.getByText('Retry', {exact:true}).last().isVisible()) {
      await press(ownerPage, 'Retry');
    }
    await press(ownerPage, 'Check and retry');
    await show(ownerPage, 'Changes saved.', 24000);
    await show(ownerPage, 'Synced · Confirmed revision 2');
    await show(ownerPage, titleAt2);
    const replay = await read(owner.db, metaPath);
    assert.equal(replay.lastOperationId, metaAt2.lastOperationId);
    assert.deepEqual(await read(owner.db, receiptPath(replay.lastOperationId)), receiptAt2);
    if (!live) assert.deepEqual(await read(viewer.db, viewPath), {...originalView, revision:2});
    await press(ownerPage, today);
    await show(ownerPage, titleAt2);

    console.log(stage = 'stale owner draft conflicts and survives');
    await stalePage.bringToFront();
    await show(stalePage, 'Synced · Confirmed revision 2');
    await press(stalePage, 'Save changes');
    await show(stalePage, 'The trip changed elsewhere');
    await press(stalePage, 'Review and reapply');
    await show(stalePage, staleTitle);
    await press(stalePage, 'Cancel');
    assert.equal((await read(owner.db, metaPath)).revision, 2);
    if (live) await stalePage.context().close();

    if (b13c) {
      console.log(stage = 'restart Flutter and reconcile the existing receipt');
      await ownerPage.context().close();
      ownerPage = await newPage(1440,true,'restartedOwner');
      await signIn(ownerPage, owner);
      await press(ownerPage, 'Privacy & Data');
      await show(ownerPage, 'Trip edit · confirmed');
      const same = await read(owner.db, metaPath);
      assert.equal(same.lastOperationId, metaAt2.lastOperationId);
      await press(ownerPage, 'Close');
      await openTrip(ownerPage);
    }

    console.log(stage = 'test operator revokes the grant before R3');
    if (live) await live.operate('revoke');
    else await setup(async db => {
      const batch = writeBatch(db);
      batch.update(doc(db, grantPath), {state:'REVOKED', accessRevision:2});
      batch.update(doc(db, statePath), {revision:2,
        entries:[{uid:viewer.uid, handle:'theo', state:'REVOKED', accessRevision:2}]});
      batch.delete(doc(db, indexPath));
      await batch.commit();
    });
    await ownerPage.bringToFront();
    await press(ownerPage, trips);
    await draft(ownerPage, titleAt2, titleAt3);
    await save(ownerPage, 3);
    const metaAt3 = await checkpoint('R3.02','Owner server returns revision 3',ownerPage,
      'meta revision equals 3',async () => {
      const meta = await read(owner.db,metaPath);
      assert.equal(meta.revision,3);
      return meta;
    });
    const viewerDenialAfter = after => live && diagnostics.wait(viewerPage,row => row.ms > after &&
      row.area === 'viewerProjection' && row.state === 'error' && row.code === 'permission-denied');
    await checkpoint('R3.03','Viewer receives revocation on the open itinerary',viewerPage,
      'refresh on the same link shows Shared access unavailable and server rejects projection',async () => {
        assert.equal(new URL(viewerPage.url()).hash,viewerHash);
        const after = diagnostics.summary().events.at(-1)?.ms ?? -1;
        await viewerPage.bringToFront();
        await press(viewerPage,/^(Refresh shared access|Check again)$/i);
        await show(viewerPage,'Shared access unavailable');
        assert.equal(new URL(viewerPage.url()).hash,viewerHash);
        await assert.rejects(read(viewer.db,viewPath),{code:'permission-denied'});
        return viewerDenialAfter(after);
      });
    await checkpoint('R3.04','Viewer reopens the old link and is denied',viewerPage,
      'new navigation to the same link shows Shared access unavailable after server denial',async () => {
        const after = diagnostics.summary().events.at(-1)?.ms ?? -1;
        await reopenDeniedView(viewerPage,viewerHash,'R3');
        assert.equal(new URL(viewerPage.url()).hash,viewerHash);
        return viewerDenialAfter(after);
      });

    console.log(stage = 'test operator removes the projection before R4');
    if (live) await live.operate('remove-projection');
    else await setup(db => deleteDoc(doc(db, viewPath)));
    await draft(ownerPage, titleAt3, titleAt4);
    await save(ownerPage, 4);
    const metaAt4 = await read(owner.db, metaPath);
    assert.equal(metaAt4.revision, 4);
    if (live) await assert.rejects(read(viewer.db,viewPath), {code:'permission-denied'});
    else await setup(async db => assert.equal(await read(db, viewPath), undefined));

    console.log(stage = 'active grant with an already stale projection');
    if (live) await live.operate('restore-stale-projection');
    else await setup(async db => {
      const batch = writeBatch(db);
      batch.update(doc(db, grantPath), {state:'ACTIVE', accessRevision:3});
      batch.update(doc(db, statePath), {revision:3,
        entries:[{uid:viewer.uid, handle:'theo', state:'ACTIVE', accessRevision:3}]});
      batch.set(doc(db, viewPath), {...originalView, revision:2});
      batch.set(doc(db, indexPath), {schema:1});
      await batch.commit();
    });
    await assert.rejects(read(viewer.db, viewPath), {code:'permission-denied'});
    await draft(ownerPage, titleAt4, titleAt5);
    await save(ownerPage, 5);
    const metaAt5 = await read(owner.db, metaPath);
    assert.equal(metaAt5.revision, 5);
    if (!live) await setup(async db => {
      assert.deepEqual(await read(db, viewPath), {...originalView, revision:3});
    });
    stage = 'R5 verify stale projection server read is denied';
    await assert.rejects(read(viewer.db, viewPath), {code:'permission-denied'});
    await reopenDeniedView(viewerPage, viewerHash, 'R5');
    const accepted = commits.filter(commit => commit.status === 200);
    assert.deepEqual(accepted.map(commit => commit.docs.filter(path => path.includes('/tripOperations/'))),
      [metaAt2, metaAt3, metaAt4, metaAt5].map(meta => [receiptPath(meta.lastOperationId)]));
    assert.deepEqual(accepted.map(commit => commit.docs.includes(viewPath)), [true, true, false, true]);
    if (b13c) {
      console.log(stage = 'wrong account and admission closure deny existing clients');
      const outsider = await account('outsider');
      const outsiderPage = await newPage(768,false,'outsider');
      await signIn(outsiderPage, outsider, 'Sandbox access unavailable');
      await assert.rejects(read(outsider.db, metaPath), {code:'permission-denied'});
      if (live) await live.operate('close-admission');
      else await setup(async db => {
        const batch = writeBatch(db);
        batch.update(doc(db, 'runtimeAdmission/current'), {sparkApproved:false});
        await batch.commit();
      });
      await assert.rejects(read(owner.db, planPath), {code:'permission-denied'});
      await signIn(ownerPage, owner, 'Sandbox access unavailable');
      await reopenDeniedView(viewerPage, viewerHash, 'Admission closure');
    }
    return {
      trip, view, revisions:[metaAt2, metaAt3, metaAt4, metaAt5]
        .map(meta => ({revision:meta.revision, operationId:meta.lastOperationId})),
      ...(live?.flutterScenario === followupFlutter ? {scope:followupFlutter} : {}),
      viewer:'R2 unchanged apart from revision; R3 revoked; R4 projection absent; R5 stale projection denied',
      replay:'same receipt and revision; stale draft retained for selective reapply',
      revocation:live ? 'GUARDED_B13G_OPERATOR' : 'privileged loopback test setup (fixture worker stopped)',
      receiptDigestAt2:receiptAt2.digest, ...(b13c ? {rules:'B13C', target:live ? live.target : 'LOOPBACK_EMULATOR',
        restartReconciliation:'confirmed', wrongAccount:'denied', admissionClosure:'denied'} : {}),
    };
  } finally {
    await env?.cleanup();
  }
}

try {
  let result;
  if (closed) {
    const page = await newPage(390);
    await open(page);
    await show(page, 'Cloud sandbox admission is closed.');
    const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    assert.doesNotMatch(policy, /127\.0\.0\.1:(8080|9099)/);
    result = {admission:'closed'};
  } else {
    result = await scenario();
  }
  assert.deepEqual(errors, []);
  assert.equal(diagnostics.summary().flutterErrors,0,'Flutter reported a runtime error');
  assert.equal(network.budgetStops, 0);
  if (live) assert.equal(network.blocked, 0);
  assert.deepEqual([...origins].sort(), [...allowed].sort());
  const controls = gateway?.snapshot();
  if (controls) {
    assert.equal(controls.stopped, null);
    assert.equal(controls.deniedByGateway, 0);
    assert.ok(controls.addTargets > 0 && controls.documentEvents > 0 && controls.forwardedBodyBytes > 0);
    if (live?.diagnosticR1) assert.equal(controls.writes,0);
    else assert.ok(controls.multiCommandRequests > 0 && controls.resumeTargets > 0);
    assert.equal(controls.writes, network.sdkCommitWriteAttempts);
  }
  const transportDiagnostics = gateway?.diagnostics?.();
  if (live) {
    for (const role of ['owner','viewer']) assert.ok(transportDiagnostics.handshakeContexts.includes(role), 'missing isolated Listen context');
  }
  await writeFile(join(output, 'receipt.json'), JSON.stringify({
    result:'PASS', ...result, origins:[...origins], commits, network, controls, transportDiagnostics,
    diagnostics:diagnostics.summary(),
  }, null, 2) + '\n');
  return {result:'PASS', ...result, controls};
} catch (error) {
  await writeFile(join(output, 'failure.json'), JSON.stringify({
    stage, message:live ? 'BROWSER_CHECK_STOPPED' : String(error), origins:[...origins], commits, network,
    checkpoint:diagnostics.summary().checkpoints.findLast(row => row.result === 'FAIL')?.id ?? null,
    failureKind:safeFailureKind(error),
    controls:gateway?.snapshot(), transportDiagnostics:gateway?.diagnostics?.(),
    diagnostics:diagnostics.summary(), observed:await diagnostics.failure(),
  }, null, 2) + '\n');
  throw error;
} finally {
  await Promise.all([browser.close(),viewerBrowser?.close()]);
  await gateway?.close();
  await Promise.all(apps.map(deleteApp));
}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await runBrowserPilot();
