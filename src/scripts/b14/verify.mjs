import assert from 'node:assert/strict';
import { createHash, X509Certificate } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../firebase/tests/browser/node_modules/playwright-core/index.mjs';

const [build, tls, evidence, executablePath, commit, baselineBuild] = process.argv.slice(2);
assert.ok(build && tls && evidence && executablePath && commit);
const artifact = JSON.parse(await readFile(join(build,'b14-build.json'),'utf8'));
const workflow = artifact.files.includes('/catalog.json');
const origin = 'https://127.0.0.1:8743';
const serverFile = fileURLToPath(new URL('./serve.mjs', import.meta.url));
const publicCa = new X509Certificate(await readFile(join(tls,'tripmate-b14-ca.cer'))).toString();
const leaf = new X509Certificate(await readFile(join(tls,'server.crt')));
const spki = createHash('sha256').update(leaf.publicKey.export({format:'der',type:'spki'})).digest('base64');
const profile = await mkdtemp(join(tmpdir(),'tripmate-b14-browser-'));
let upgradeProfile;
let server, context;
const browserErrors = [];
const foreignRequests = [];
const completed = [];
const startup = [];

function probe(path) {
  return new Promise((resolve,reject) => {
    const req = request(origin + path, {ca:publicCa, method:'HEAD', timeout:2000}, res => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error',reject);
    req.on('timeout',() => req.destroy(new Error('Probe timed out')));
    req.end();
  });
}

async function startServer(directory = build) {
  server = spawn(process.execPath,[serverFile,'127.0.0.1','8',directory,tls],{stdio:['ignore','ignore','inherit'],windowsHide:true});
  for (let n=0; n<40; n++) {
    if (server.exitCode !== null) throw new Error('HTTPS test server stopped');
    try { if (await probe('/') === 200) return; } catch {}
    await delay(100);
  }
  throw new Error('HTTPS test server never became available');
}

async function stopServer() {
  if (server && server.exitCode === null) {
    const exited = once(server,'exit');
    server.kill();
    await exited;
  }
  server = null;
}

async function launch(offline, directory = profile, label = offline ? 'warm offline' : 'cold online') {
  context = await chromium.launchPersistentContext(directory,{
    executablePath, viewport:{width:390,height:664}, isMobile:true, hasTouch:true,
    deviceScaleFactor:2, args:['--disable-background-networking',
      '--ignore-certificate-errors-spki-list=' + spki],
  });
  await context.setOffline(offline);
  context.on('request',req => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin!==origin) foreignRequests.push(new URL(req.url()).origin);
  });
  const page = context.pages()[0] ?? await context.newPage();
  page.on('pageerror',error => browserErrors.push(String(error)));
  const started = performance.now();
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await enableSemantics(page);
  startup.push({label, millisecondsToSemantics: Math.round(performance.now() - started)});
  return page;
}

async function enableSemantics(page) {
  const placeholder = page.locator('flt-semantics-placeholder').first();
  const semantics = page.locator('flt-semantics-host flt-semantics').first();
  await placeholder.or(semantics).first().waitFor({state:'attached',timeout:35000});
  if (await placeholder.count()) await placeholder.evaluate(node => node.click());
  await semantics.waitFor({state:'attached',timeout:15000});
}

const literal = text => new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '$','i');
function locators(page, label) {
  const match = label instanceof RegExp ? label : literal(label);
  return [
    ...['button','tab','checkbox'].map(role => page.getByRole(role,{name:match}).first()),
    page.getByLabel(match).first(), page.getByText(match).first(),
  ];
}
async function show(page,label) {
  try {
    return await Promise.any(locators(page,label).map(item => item.waitFor({timeout:15000})));
  } catch (error) {
    throw new Error('Could not find ' + label, {cause:error});
  }
}
async function press(page,label) {
  await show(page,label);
  for (const item of locators(page,label)) {
    if (!await item.isVisible()) continue;
    try { await item.tap({timeout:1500}); return; } catch {}
  }
  throw new Error('Could not activate ' + label);
}
async function openTrip(page) {
  await press(page,/^Trips(?:$|,|\b Tab)/i);
  await page.waitForURL(url => url.hash.startsWith('#/trips'));
  if (!new URL(page.url()).hash.startsWith('#/trips/')) await press(page,/^Lumen Harbor demo/i);
}
async function enter(page,label,value) {
  const field = page.getByRole('textbox',{name:literal(label)}).first();
  await field.tap();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(value);
  await page.keyboard.press('Tab');
}
async function focusNote(page, expected) {
  await page.getByRole('textbox',{name:'Private note',exact:true}).tap();
  await page.waitForFunction(value => {
    let input = document.activeElement;
    while (input?.shadowRoot?.activeElement) input = input.shadowRoot.activeElement;
    return input?.value === value;
  }, expected, {timeout:5000});
}
async function navigate(page, label) {
  await press(page, new RegExp(`^${label}(?:$|,|\\b Tab)`, 'i'));
}
async function deviceState(page) {
  return page.evaluate(async () => JSON.parse(await window.tripMateB14.read()));
}

async function interceptPlannerWrite(page, failure) {
  await page.evaluate(mode => {
    if (mode === 'after-commit') {
      const nativeTransaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        const transaction = nativeTransaction.apply(this,args);
        if (this.name === 'tripmate-b14' && args[0] === 'pilot' && args[1] === 'readwrite') {
          IDBDatabase.prototype.transaction = nativeTransaction;
          // Commit the real transaction and replace only its completion handler.
          Object.defineProperty(transaction, 'oncomplete', {
            set() {
              transaction.addEventListener('complete', () => transaction.onabort(), {once:true});
            },
          });
        }
        return transaction;
      };
      return;
    }
    const nativePut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.transaction.db.name !== 'tripmate-b14' || this.name !== 'pilot') {
        return nativePut.apply(this,args);
      }
      IDBObjectStore.prototype.put = nativePut;
      throw new DOMException('Fixture rejects this write', 'QuotaExceededError');
    };
  },failure);
}

async function verifyRetry(page, id) {
  await page.setViewportSize({width:1440,height:950});
  const before = await deviceState(page);
  assert.deepEqual(Object.keys(before.bookmarks),['place:stb-1001']);
  const unknown = page.getByRole('group',{name:/Confirmation unavailable\. Check the same submission/i});
  const found = (state, title) => {
    const plan = state.trips[id].plan;
    return [...plan.days.flatMap(day => day.stops),...plan.unscheduled].filter(stop => stop.title === title);
  };
  const first = 'Nghỉ ngắn ở bảo tàng';
  await press(page,'Add activity');
  await press(page,'Apply to draft');
  await show(page,/Enter a title and valid timing/i);
  assert.deepEqual(await deviceState(page),before);
  await enter(page,'Activity title',first);
  await press(page,'Apply to draft');
  await interceptPlannerWrite(page,'before-commit');
  await page.getByRole('button',{name:'Save changes',exact:true}).dblclick();
  await unknown.waitFor();
  assert.deepEqual(await deviceState(page),before);
  await page.screenshot({path:join(evidence,'planner-save-unconfirmed.png')});
  await press(page,'Check and retry');
  await show(page,/Saved on this device\./i);
  const afterRetry = await deviceState(page);
  assert.equal(afterRetry.trips[id].meta.revision,before.trips[id].meta.revision + 1);
  assert.equal(Object.keys(afterRetry.receipts).length,Object.keys(before.receipts).length + 1);
  assert.equal(found(afterRetry,first).length,1);
  completed.push('Planner validates a blank activity, preserves the confirmed plan after an aborted write, and recovers on retry');

  const second = 'Đi bộ ven vịnh';
  await press(page,'Add activity');
  await enter(page,'Activity title',second);
  await press(page,'Apply to draft');
  await interceptPlannerWrite(page,'after-commit');
  await press(page,'Save changes');
  await unknown.waitFor();
  const lostAcknowledgement = await deviceState(page);
  assert.equal(lostAcknowledgement.trips[id].meta.revision,afterRetry.trips[id].meta.revision + 1);
  assert.equal(Object.keys(lostAcknowledgement.receipts).length,Object.keys(afterRetry.receipts).length + 1);
  assert.equal(found(lostAcknowledgement,second).length,1);
  await press(page,'Check and retry');
  await show(page,/Saved on this device\./i);
  assert.deepEqual(await deviceState(page),lostAcknowledgement);
  completed.push('Repeated click and replay after losing a committed acknowledgement keep one activity and receipt per edit');

  await assert.rejects(probe('/'));
  await startServer();
  await context.setOffline(false);
  await page.reload({waitUntil:'domcontentloaded'});
  await enableSemantics(page);
  await show(page,'Local only');
  assert.deepEqual(await deviceState(page),lostAcknowledgement);
  await press(page,'Saved');
  await page.getByRole('group',{name:'National Gallery Singapore Place',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Unsave',exact:true}).count(),1);
  await page.screenshot({path:join(evidence,'saved-after-reconnect.png')});
  await press(page,'Close');
  completed.push('Reconnect and reload preserve exactly one typed bookmark, one of each offline activity, and the existing receipts');
}

async function verifyOfflineDuplicate(page, id) {
  const before = await deviceState(page);
  await press(page,'Trip actions');
  await page.getByRole('menuitem',{name:'Edit trip details',exact:true}).tap();
  await enter(page,'Trip name','Lịch trình cuối tuần');
  await enter(page,'Description (optional)','Tản bộ bên vịnh và ghé thăm bảo tàng.');
  await press(page,'Apply to draft');
  assert.deepEqual(await deviceState(page),before);
  await press(page,'Save changes');
  await show(page,/Saved on this device\./i);
  const saved = await deviceState(page);
  assert.equal(saved.trips[id].meta.revision,before.trips[id].meta.revision + 1);
  assert.equal(saved.trips[id].meta.description,'Tản bộ bên vịnh và ghé thăm bảo tàng.');
  await press(page,'Trip actions');
  await page.getByRole('menuitem',{name:'Duplicate trip',exact:true}).tap();
  await enter(page,'Trip name','Bản sao offline');
  await interceptPlannerWrite(page,'after-commit');
  await press(page,'Create private copy');
  await show(page,/Confirmation unavailable. Check the same copy request/i);
  const written = await deviceState(page);
  const copies = Object.entries(written.trips).filter(([,trip]) => trip.meta.title === 'Bản sao offline');
  assert.equal(copies.length,1);
  const [[copyId,copy]] = copies;
  assert.notEqual(copyId,id);
  assert.equal(copy.meta.revision,1);
  assert.equal(copy.meta.description,saved.trips[id].meta.description);
  assert.equal(copy.notes,undefined);
  assert.deepEqual(written.trips[id],saved.trips[id]);
  assert.equal(copy.plan.days[1].stops[0].minute,570);
  assert.notEqual(copy.plan.days[1].stops[0].id,saved.trips[id].plan.days[1].stops[0].id);
  assert.equal(Object.keys(written.receipts).length,Object.keys(saved.receipts).length + 1);
  await press(page,'Return to trip');
  await press(page,'Trip actions');
  await page.getByRole('menuitem',{name:'Check copy request',exact:true}).tap();
  await press(page,'Check and retry');
  await page.waitForURL(url => url.hash === `#/trips/${copyId}`);
  assert.deepEqual(await deviceState(page),written);
  await page.screenshot({path:join(evidence,'offline-trip-copy.png')});
  completed.push('Offline Trip details and independent copy survive lost acknowledgement and reuse a single receipt');
}

async function chooseDate(page, button, value) {
  await press(page,button);
  await press(page,'Switch to input');
  await enter(page,'Enter Date',value);
  await press(page,'OK');
}

async function verifyDateRange(page, id) {
  const first = Date.UTC(2026,11,1) / 86400000;
  const before = (await deviceState(page)).trips[id];
  assert.equal(before.meta.startDay,null);
  assert.equal(before.plan.days.length,2);
  await press(page,'Change dates and timezone');
  await chooseDate(page,'Choose start date','12/01/2026');
  await chooseDate(page,/^End ·/i,'12/03/2026');
  await press(page,'Apply to draft');
  assert.deepEqual((await deviceState(page)).trips[id],before);
  await press(page,'Save changes');
  await show(page,new RegExp(`Local revision ${before.meta.revision + 1}`,'i'));
  const dated = (await deviceState(page)).trips[id];
  assert.equal(dated.meta.startDay,first);
  assert.equal(dated.plan.days.length,3);
  assert.deepEqual(dated.plan.days.slice(0,2),before.plan.days);
  assert.match(dated.plan.days[2].id,new RegExp(`^${id}:d:[a-f0-9]{24}$`));
  assert.equal(dated.plan.days[2].stops.length,0);

  await press(page,'Change dates and timezone');
  await chooseDate(page,/^End ·/i,'12/01/2026');
  await show(page,'Keep 1 activity in Unscheduled');
  assert.equal(await page.getByRole('button',{name:'Apply to draft',exact:true}).isDisabled(),true);
  await page.screenshot({path:join(evidence,'trip-date-range-keep.png')});
  await press(page,'Keep 1 activity in Unscheduled');
  await press(page,'Apply to draft');
  assert.deepEqual((await deviceState(page)).trips[id],dated);
  await press(page,'Save changes');
  await show(page,new RegExp(`Local revision ${dated.meta.revision + 1}`,'i'));
  const shortened = (await deviceState(page)).trips[id];
  assert.equal(shortened.meta.startDay,first);
  assert.deepEqual(shortened.plan.days,[dated.plan.days[0]]);
  assert.deepEqual(shortened.plan.unscheduled,[...dated.plan.unscheduled,...dated.plan.days[1].stops]);
  assert.deepEqual(shortened.notes,dated.notes);
  await page.reload({waitUntil:'domcontentloaded'});
  await enableSemantics(page);
  await show(page,'Local only');
  assert.deepEqual((await deviceState(page)).trips[id],shortened);
  completed.push('Date range extends with fresh days, preserves activities with explicit confirmation on shrink, and reopens the saved itinerary');
}

async function verifyWorkflow(page) {
  await page.setViewportSize({width:1440,height:950});
  await navigate(page,'Explore');
  const before = Object.keys((await deviceState(page)).trips);
  await enter(page,'Search places and guides','no venue in this catalog');
  await show(page,/no matching content/i);
  assert.deepEqual(Object.keys((await deviceState(page)).trips),before);
  await enter(page,'Search places and guides','national gallery');
  await press(page,/^National Gallery Singapore/i);
  await show(page,/1 St Andrew.s Road/i);
  await show(page,/Historical catalog record/i);
  await press(page,'Save');
  await show(page,'Unsave');
  assert.deepEqual(Object.keys((await deviceState(page)).trips),before);
  await press(page,'Close');
  await press(page,'Saved');
  await press(page,'Open');
  await press(page,'Add to trip');
  await press(page,'Cancel');
  assert.deepEqual(Object.keys((await deviceState(page)).trips),before);
  completed.push('B16 Explore search, historical detail, typed Saved, canceled add');
  await press(page,'Close');
  await press(page,'Close');
  await navigate(page,'Trips');
  await press(page,'All trips');
  await press(page,'New trip');
  await press(page,'Create private trip');
  await show(page,'Enter a trip name.');
  await enter(page,'Trip name','Singapore gallery trip');
  await press(page,/^Destination/i);
  await press(page,'Singapore');
  await press(page,/^Trip timezone/i);
  await press(page,'Asia/Singapore');
  await press(page,'Create private trip');
  await show(page,/Singapore gallery trip/i);
  const id = new URL(page.url()).hash.split('/').at(-1);
  assert.equal((await deviceState(page)).trips[id].meta.startDay,null);
  await press(page,'Saved');
  await press(page,'Open');
  await press(page,'Add to trip');
  await press(page,'Singapore gallery trip');
  await press(page,'Add National Gallery Singapore');
  await press(page,'Apply to draft');
  assert.equal((await deviceState(page)).trips[id].plan.days[0].stops.length,0);
  await press(page,'Save changes');
  await show(page,/Saved on this device\./i);
  assert.equal((await deviceState(page)).trips[id].plan.days[0].stops[0].placeId,'stb-1001');
  await press(page,'Actions for National Gallery Singapore');
  await press(page,'Edit activity');
  await enter(page,'Activity title','Gallery visit');
  await press(page,/^Timing/i);
  await press(page,'Flexible local');
  await enter(page,'Local time','09:30');
  await press(page,'Apply to draft');
  await press(page,'Save changes');
  await show(page,/Local revision 3/i);
  assert.equal((await deviceState(page)).trips[id].plan.days[0].stops[0].minute,570);
  await page.screenshot({path:join(evidence,'b16-desktop-trip.png')});
  completed.push('B16 blank undated trip, linked activity, draft and edit commit');

  await navigate(page,'Today');
  await press(page,/^Trip context/i);
  await press(page,'Singapore gallery trip');
  await show(page,/Gallery visit/i);
  await show(page,/Suggested 09:30/i);
  await show(page,/Undated/i);
  for (const width of [1440,1024,768,390]) {
    await page.setViewportSize({width,height:width === 390 ? 664 : 900});
    await show(page,'Open Trip Editor');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({path:join(evidence,`b16-today-${width}.png`)});
  }
  await context.close();
  context = null;
  await stopServer();
  page = await launch(true);
  await show(page,'Local only');
  await navigate(page,'Trips');
  await press(page,/^Singapore gallery trip/i);
  await show(page,/Gallery visit/i);
  assert.equal((await deviceState(page)).trips[id].meta.revision,3);
  completed.push('B16 Today reads confirmed trip, responsive widths and offline cold reopen');

  await page.setViewportSize({width:1440,height:950});
  const beforePlanner = (await deviceState(page)).trips[id];
  const originalStop = beforePlanner.plan.days[0].stops[0];
  await press(page,'Add activity');
  await enter(page,'Activity title','Discard this stop');
  await press(page,'Apply to draft');
  assert.deepEqual((await deviceState(page)).trips[id],beforePlanner);
  await press(page,'Cancel draft');
  await page.getByRole('button',{name:'Cancel draft',exact:true}).waitFor({state:'hidden'});
  assert.deepEqual((await deviceState(page)).trips[id],beforePlanner);
  completed.push('Planner Apply and Cancel never change the persisted itinerary');

  await press(page,'Add day');
  await press(page,'Day 1');
  await press(page,'Add activity');
  await enter(page,'Activity title','Lunch break');
  await press(page,'Apply to draft');
  await press(page,'Actions for Lunch break');
  await press(page,'Move up');
  await press(page,'Save changes');
  await show(page,/Local revision 4/i);
  const reordered = (await deviceState(page)).trips[id].plan;
  assert.deepEqual(reordered.days[0].stops.map(item => item.title),['Lunch break','Gallery visit']);
  await press(page,'Actions for Gallery visit');
  await press(page,'Move activity');
  await press(page,/^Move to/i);
  await press(page,/^Day 2/i);
  await press(page,'Move in draft');
  await press(page,'Save changes');
  await show(page,/Local revision 5/i);
  const moved = (await deviceState(page)).trips[id].plan;
  assert.deepEqual(moved.days[0].stops.map(item => item.title),['Lunch break']);
  assert.deepEqual(moved.days[1].stops.map(item => [item.id,item.minute]),[[originalStop.id,570]]);
  completed.push('Planner reorders activities and moves the original activity to a different day without changing ID or flexible time');

  await page.setViewportSize({width:390,height:664});
  await press(page,'Notes');
  await enter(page,'Private note','Draft note to discard');
  await press(page,'Apply to draft');
  assert.equal((await deviceState(page)).trips[id].notes,undefined);
  await press(page,'Cancel draft');
  await page.getByRole('button',{name:'Cancel draft',exact:true}).waitFor({state:'hidden'});
  await press(page,'Notes');
  await focusNote(page,'');
  await enter(page,'Private note','Trip note on this device');
  await press(page,'Apply to draft');
  await press(page,'Day 2');
  await press(page,'Actions for Gallery visit');
  await press(page,'Private note');
  await enter(page,'Private note','Bring the fixture ticket');
  await press(page,'Apply to draft');
  await press(page,'Save changes');
  await show(page,/Local revision 6/i);
  await page.reload({waitUntil:'domcontentloaded'});
  await enableSemantics(page);
  const privateNotes = await deviceState(page);
  const noted = privateNotes.trips[id];
  assert.equal(noted.meta.revision,6);
  assert.deepEqual(noted.notes,[
    {itemId:null,text:'Trip note on this device'},
    {itemId:originalStop.id,text:'Bring the fixture ticket'},
  ]);
  assert.doesNotMatch(JSON.stringify(noted.plan),/fixture ticket|Trip note/);
  await press(page,'Open Trip Editor');
  await press(page,'Notes');
  await page.screenshot({path:join(evidence,'private-notes-offline-390.png')});
  await focusNote(page,'Trip note on this device');
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Tab');
  await press(page,'Apply to draft');
  await press(page,'Save changes');
  await show(page,/Local revision 7/i);
  assert.deepEqual((await deviceState(page)).trips[id].notes,[
    {itemId:originalStop.id,text:'Bring the fixture ticket'},
  ]);
  completed.push('Private trip and activity notes honor Cancel, save offline, reopen, and remove independently from the itinerary');

  await page.setViewportSize({width:1440,height:950});
  await navigate(page,'Explore');
  await enter(page,'Search places and guides','Singapore by the river and bay');
  await press(page,/^Singapore by the river and bay/i);
  await show(page,/Guide version v1/i);
  await press(page,'Use this guide');
  await show(page,/Guide version v1/i);
  await press(page,'Set up private trip');
  await enter(page,'Trip name','River and bay copy');
  await press(page,/^Destination/i);
  await press(page,'Singapore');
  await press(page,/^Trip timezone/i);
  await press(page,'Asia/Singapore');
  await press(page,'Create private trip');
  await show(page,/River and bay copy/i);
  const copies = Object.values((await deviceState(page)).trips).filter(trip => trip.meta.title === 'River and bay copy');
  assert.equal(copies.length,1);
  assert.equal(copies[0].meta.origin.key,'guide:singapore-river-and-bay:v1');
  assert.equal(copies[0].plan.days.length,2);
  completed.push('B16 exact v1 guide review and independent copy from disk cache');

  await navigate(page,'Trips');
  await press(page,'All trips');
  await press(page,/^Singapore gallery trip/i);
  await verifyOfflineDuplicate(page,id);
  await press(page,'All trips');
  await press(page,/^Lịch trình cuối tuần/i);
  await verifyRetry(page,id);
  await verifyDateRange(page,id);
}

async function verifyUpgrade() {
  await context.close();
  context = null;
  await stopServer();
  upgradeProfile = await mkdtemp(join(tmpdir(),'tripmate-b15-upgrade-'));
  await startServer(baselineBuild);
  const legacy = await launch(false,upgradeProfile,'B15 cold online');
  await press(legacy,'Prepare demo trip');
  await show(legacy,'Local only');
  await openTrip(legacy);
  await press(legacy,'Edit title for Walk the quay');
  await enter(legacy,'Activity title','B15 walk saved before upgrade');
  await press(legacy,'Apply to draft');
  await press(legacy,'Save changes');
  await show(legacy,/Local revision 2/i);
  await legacy.waitForFunction(() => !!navigator.serviceWorker.controller);
  const previous = await deviceState(legacy);
  assert.equal(previous.schema,1);
  assert.equal(previous.revision,2);
  await stopServer();
  await startServer();
  await legacy.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration('/');
    await registration.update();
  });
  await legacy.waitForFunction(async () => (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state === 'installed');
  const upgraded = await context.newPage();
  const workerSession = await context.newCDPSession(upgraded);
  const versions = new Map();
  workerSession.on('ServiceWorker.workerVersionUpdated', ({versions: updates}) => {
    for (const version of updates) versions.set(version.versionId,version);
  });
  await workerSession.send('ServiceWorker.enable');
  const waiting = [...versions.values()].find(version =>
    version.status === 'installed' && version.scriptURL === `${origin}/b14-worker.js`);
  await legacy.close();
  // Leave the persistent profile open without an app client during activation.
  const deadline = Date.now() + 8000;
  if (waiting) {
    while (Date.now() < deadline && versions.get(waiting.versionId)?.status !== 'activated') {
      await delay(100);
    }
  } else {
    await delay(3500);
  }
  await upgraded.goto(origin,{waitUntil:'domcontentloaded'});
  await enableSemantics(upgraded);
  const shell = await upgraded.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration('/');
    return {
      build: (await fetch('/index.html')).headers.get('x-tripmate-build'),
      controller: navigator.serviceWorker.controller?.state,
      active: registration?.active?.state,
      waiting: registration?.waiting?.state,
      caches: await caches.keys(),
    };
  });
  await writeFile(join(evidence,'upgrade-shell.json'),JSON.stringify({...shell,
    observedWorkerVersions:[...versions.values()]
      .filter(version => version.scriptURL === `${origin}/b14-worker.js`)
      .map(version => ({status:version.status,clients:version.controlledClients?.length ?? 0})),
  },null,2)+'\n');
  await workerSession.detach();
  const automaticActivation = shell.build === artifact.version;
  if (!automaticActivation) {
    // Isolate the storage assertion from a failed service worker activation.
    // The overall scenario still fails, and this session cannot clear storage.
    const cdp = await context.newCDPSession(upgraded);
    await cdp.send('Network.enable');
    await cdp.send('Network.setBypassServiceWorker',{bypass:true});
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    const response = await upgraded.goto(`${origin}/?verify=${artifact.version.slice(0,12)}`,{waitUntil:'domcontentloaded'});
    assert.equal(await response.headerValue('x-tripmate-build'),artifact.version);
    await enableSemantics(upgraded);
  }
  await show(upgraded,'Saved');
  assert.deepEqual(await deviceState(upgraded),previous);
  await openTrip(upgraded);
  await show(upgraded,/B15 walk saved before upgrade/i);
  await press(upgraded,'Actions for B15 walk saved before upgrade');
  await press(upgraded,'Edit activity');
  await enter(upgraded,'Activity title','B16 edit after upgrade');
  await press(upgraded,'Apply to draft');
  await press(upgraded,'Save changes');
  await show(upgraded,/Local revision 3/i);
  const migrated = await deviceState(upgraded);
  assert.equal(migrated.schema,2);
  assert.equal(migrated.trips['b14-demo-trip'].plan.days[0].stops[0].title,'B16 edit after upgrade');
  const [originalKey] = Object.keys(previous.receipts);
  assert.equal(migrated.receipts[originalKey].digest,previous.receipts[originalKey].digest);
  completed.push(automaticActivation
    ? 'B15 same-origin update retains legacy rename and receipt through next save'
    : 'B15 IndexedDB migration passes when the new build is loaded with the old worker bypassed');
  assert.ok(automaticActivation,'Updated document is still serving the previous app shell');
}

try {
  await startServer();
  assert.equal(await probe('/server.key'),404);
  let page = await launch(false);
  assert.equal(await page.evaluate(() => isSecureContext),true);
  const manifest = await page.evaluate(async () => (await fetch('/manifest.json')).json());
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.start_url,'/');
  await press(page,'Prepare demo trip');
  await show(page,'Local only');
  await show(page,'Open Trip Editor');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(async () => (await caches.match('/main.dart.js'))?.ok),true);
  await page.screenshot({path:join(evidence,'mobile-today.png')});
  completed.push('B14-L1 HTTPS and explicit preparation');

  await stopServer();
  await context.setOffline(true);
  await page.mouse.move(195,400);
  await page.mouse.wheel(0,560);
  await press(page,/^Walk the quay\b/i);
  await show(page,/12 Fictional Signal Lane/i);
  completed.push('B14-L2 Today and eligible address offline');

  await press(page,/^Day 2(?:$|,)/i);
  await press(page,'Open Trip Editor');
  await page.waitForURL(url => url.hash.startsWith('#/trips/') && url.hash.endsWith('?day=1'));
  await show(page,/\bVisit the lantern garden\b/i);
  completed.push('B15-L1 Today opens the selected day in Trips');
  await press(page,/^Day 1(?:$|,)/i);
  await show(page,/\bLocal revision 1\b/i);
  if (workflow) {
    await press(page,'Actions for Walk the quay');
    await press(page,'Edit activity');
  } else await press(page,'Edit title for Walk the quay');
  const title = page.getByRole('textbox',{name:'Activity title'}).first();
  await title.tap();
  await page.screenshot({path:join(evidence,'mobile-trip-editor.png')});
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText('Walk the quay slowly');
  await page.keyboard.press('Tab');
  await press(page,'Apply to draft');
  await press(page,'Save changes');
  await show(page,/Saved on this device\./i);
  await show(page,/\bLocal revision 2\b/i);
  await show(page,/\bWalk the quay slowly\b/i);
  completed.push('B14-L3 offline edit and local acknowledgement');

  await context.close();
  context = null;
  await assert.rejects(probe('/'));
  page = await launch(true);
  await show(page,'Local only');
  await openTrip(page);
  await show(page,/\bLocal revision 2\b/i);
  await press(page,/^Day 2(?:$|,)/i);
  await show(page,/\bVisit the lantern garden\b/i);
  await page.screenshot({path:join(evidence,'mobile-offline-trips.png')});
  completed.push('B14-L4 cold launch with server stopped and both itinerary days');

  await startServer();
  await context.setOffline(false);
  await page.reload({waitUntil:'domcontentloaded'});
  await enableSemantics(page);
  await show(page,'Local only');
  await openTrip(page);
  await show(page,/\bLocal revision 2\b/i);
  await show(page,/\bWalk the quay slowly\b/i);
  const saved = await page.evaluate(async () => {
    const state = JSON.parse(await window.tripMateB14.read());
    return {revision:state.revision ?? state.trips['b14-demo-trip'].meta.revision,
      receipts:Object.keys(state.receipts).length};
  });
  assert.deepEqual(saved,{revision:2,receipts:1});
  await press(page,/^Explore(?:$|,|\b Tab)/i);
  await page.waitForURL(url => url.hash === '#/explore');
  await show(page,workflow ? 'Search places and guides' : /\bUnavailable in this preview\b/i);
  await press(page,/^Community(?:$|,|\b Tab)/i);
  await page.waitForURL(url => url.hash === '#/community');
  await show(page,/\bUnavailable in this preview\b/i);
  completed.push('B14-L5 reconnect retains revision and local-only navigation');
  await page.setViewportSize({width:1280,height:820});
  await press(page,/^Today(?:$|,|\b Tab)/i);
  await show(page,'Open Trip Editor');
  if (workflow) await press(page,/^Day 1(?:$|,)/i);
  await show(page,/\bWalk the quay slowly\b/i);
  await page.screenshot({path:join(evidence,'desktop-today.png')});
  completed.push('B15-L2 wide Today reads the saved edit');
  if (workflow) await verifyWorkflow(page);
  if (workflow && baselineBuild) await verifyUpgrade();
  assert.deepEqual(foreignRequests,[]);
  assert.deepEqual(browserErrors,[]);

  const receipt = {result:'PASS', commit, build:artifact.version, checks:completed, startup,
    appShellBytes:artifact.bytes, brotliAssetBodyBytes:artifact.wireBytes,
    scope:'HTTPS mobile Chromium with a persistent profile', width:390,
    safariOnIPhone:'NOT_RUN', cloudMutations:0, acceptancePromoted:0};
  await writeFile(join(evidence,'browser-receipt.json'),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
} catch (error) {
  const failed = context?.pages()[0];
  const semantics = await failed?.locator('body').ariaSnapshot({timeout:3000}).catch(()=>'');
  await writeFile(join(evidence,'browser-failure.json'),JSON.stringify({completed,error:String(error),semantics,browserErrors},null,2)+'\n');
  if (failed) await failed.screenshot({path:join(evidence,'failure.png')}).catch(() => {});
  throw error;
} finally {
  await context?.close();
  await stopServer();
  await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:250});
  if (upgradeProfile) await rm(upgradeProfile,{recursive:true,force:true,maxRetries:3,retryDelay:250});
}
