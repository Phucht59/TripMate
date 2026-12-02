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

const [build, tls, evidence, executablePath, commit] = process.argv.slice(2);
assert.ok(build && tls && evidence && executablePath && commit);
const origin = 'https://127.0.0.1:8743';
const serverFile = fileURLToPath(new URL('./serve.mjs', import.meta.url));
const publicCa = new X509Certificate(await readFile(join(tls,'tripmate-b14-ca.cer'))).toString();
const leaf = new X509Certificate(await readFile(join(tls,'server.crt')));
const spki = createHash('sha256').update(leaf.publicKey.export({format:'der',type:'spki'})).digest('base64');
const profile = await mkdtemp(join(tmpdir(),'tripmate-b14-browser-'));
let server, context;
const browserErrors = [];
const foreignRequests = [];
const completed = [];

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

async function startServer() {
  server = spawn(process.execPath,[serverFile,'127.0.0.1','8',build,tls],{stdio:['ignore','ignore','inherit'],windowsHide:true});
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

async function launch(offline) {
  context = await chromium.launchPersistentContext(profile,{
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
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await enableSemantics(page);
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
  return Promise.any(locators(page,label).map(item => item.waitFor({timeout:15000})));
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
  await press(page,'Edit title for Walk the quay');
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
    return {revision:state.revision, receipts:Object.keys(state.receipts).length};
  });
  assert.deepEqual(saved,{revision:2,receipts:1});
  await press(page,/^Explore(?:$|,|\b Tab)/i);
  await page.waitForURL(url => url.hash === '#/explore');
  await show(page,/\bUnavailable in this preview\b/i);
  await press(page,/^Community(?:$|,|\b Tab)/i);
  await page.waitForURL(url => url.hash === '#/community');
  await show(page,/\bUnavailable in this preview\b/i);
  completed.push('B14-L5 reconnect retains revision and local-only navigation');
  await page.setViewportSize({width:1280,height:820});
  await press(page,/^Today(?:$|,|\b Tab)/i);
  await show(page,'Open Trip Editor');
  await show(page,/\bWalk the quay slowly\b/i);
  await page.screenshot({path:join(evidence,'desktop-today.png')});
  completed.push('B15-L2 wide Today reads the saved edit');
  assert.deepEqual(foreignRequests,[]);
  assert.deepEqual(browserErrors,[]);

  const artifact = JSON.parse(await readFile(join(build,'b14-build.json'),'utf8'));
  const receipt = {result:'PASS', commit, build:artifact.version, checks:completed,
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
}
