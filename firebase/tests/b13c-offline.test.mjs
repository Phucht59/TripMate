import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { accounts, artifacts, database, dataset, limits, name, operatorPlan, paths, project,
  projectNumber, release, review, runCaps, titles, trip, view } from '../b13c/pilot.mjs';
import { api, approvalTemplate, validateApproval } from '../b13c/smoke.mjs';
import { projectViewerItinerary } from '../share-b10.mjs';

const tool = fileURLToPath(new URL('../b13c/smoke.mjs',import.meta.url));
const exec = promisify(execFile);
const day = '2026-12-01';

test('B13C-O01 dataset and operator plan target exactly the pilot and match the Viewer projection', async () => {
  const seed = dataset(day), docs = seed.documents;
  const operations = operatorPlan(seed);
  assert.equal(Object.keys(docs).length,12);
  assert.equal(operations.seed.writes.length,12);
  assert.ok(operations.seed.writes.every(row => row.currentDocument.exists === false));
  assert.ok(operations.seed.writes.every(row => row.update.name.startsWith(database + '/documents/')));
  assert.equal(docs[paths.admission],undefined);
  assert.equal(docs['members/' + accounts.outsider.uid],undefined);
  assert.equal(docs[paths.catalog].releaseId,release);
  assert.equal(docs[paths.meta].ownerId,accounts.owner.uid);
  assert.equal(docs[paths.plan].days[0].stops[0].id,trip + ':d0:i0');
  assert.equal(docs[paths.plan].days[0].stops[0].placeId,'pilot-quay');
  assert.equal(docs[paths.state].viewId,view);
  assert.deepEqual(Object.keys(docs[paths.projection].days[0].stops[0]).sort(),
    ['address','attribution','minute','name']);
  assert.deepEqual(await projectViewerItinerary(async path => docs[path],docs[paths.meta],docs[paths.plan]),
    docs[paths.projection]);
  assert.ok(!JSON.stringify(docs[paths.projection]).includes(titles[0]));
  assert.deepEqual(operations.removeProjection.writes.map(row => row.delete),[name(paths.projection)]);
  assert.deepEqual(operations.close.writes[0].updateMask.fieldPaths,['sparkApproved']);
  assert.deepEqual(new Set(operations.cleanupSeedPaths),new Set([...Object.keys(docs),paths.admission]));
  assert.throws(() => dataset('2026-02-29'),/valid pilot UTC date/);
});

test('B13C-O02 dry-run emits a closed template, artifact hashes and a zero-network receipt', async () => {
  const dir = await mkdtemp(join(tmpdir(),'tripmate-b13c-'));
  try {
    const flags = ['--project',project,'--date',day,'--output',dir];
    await exec(process.execPath,[tool,...flags]);
    const get = async file => JSON.parse(await readFile(join(dir,file),'utf8'));
    assert.deepEqual((await get('receipt.json')).artifactHashes,artifacts());
    assert.equal((await get('receipt.json')).networkRequests,0);
    assert.ok(Object.values((await get('approval-template.json')).approved).every(value => !value));
    await assert.rejects(exec(process.execPath,[tool,
      '--project','wrong-project','--date',day,'--output',dir]),/Exact project/);
    await assert.rejects(exec(process.execPath,[tool,...flags,'--live']),/requires separate approval/);
  } finally {
    for (const file of ['receipt.json','approval-template.json','operator-plan.json']) {
      await rm(join(dir,file),{force:true});
    }
    await rmdir(dir);
  }
});

test('B13C-O03 approval fails closed for scope, project, web app, drift, time and quota', () => {
  const now = Date.parse(day + 'T10:00:00.000Z'), hashes = artifacts();
  const web = {projectId:project,messagingSenderId:projectNumber,apiKey:'A'.repeat(39),
    appId:'1:' + projectNumber + ':web:abc012'};
  const options = {day,now,artifactHashes:hashes,webOptionsSha256:'a'.repeat(64)};
  const packet = approvalTemplate(day,hashes);
  assert.throws(() => validateApproval(packet,web,options),/scopes/);
  packet.label = 'offline-test-approval';
  packet.webAppId = web.appId;
  packet.webOptionsSha256 = options.webOptionsSha256;
  packet.startsAt = new Date(now - 1000).toISOString();
  packet.expiresAt = new Date(now + 900000).toISOString();
  Object.keys(packet.approved).forEach(key => { packet.approved[key] = true; });
  Object.keys(packet.observed).forEach(key => { packet.observed[key] = key in limits ? 0 : true; });
  packet.observed.at = new Date(now).toISOString();
  validateApproval(packet,web,options);
  assert.throws(() => validateApproval({...packet,project:'other-sandbox'},web,options),/identity/);
  assert.throws(() => validateApproval(packet,{...web,appId:'1:1:web:abcd'},options),/Web options/);
  assert.throws(() => validateApproval(packet,web,{...options,webOptionsSha256:'b'.repeat(64)}),/Web options/);
  assert.throws(() => validateApproval({...packet,artifactHashes:{}},web,options),/hashes/);
  assert.throws(() => validateApproval(packet,web,{...options,now:now+1e6}),/time window/);
  const exhausted = {...packet.observed,readsPerDay:limits.readsPerDay-1};
  assert.throws(() => validateApproval({...packet,observed:exhausted},web,options),/headroom/);
  assert.equal(packet.review,review);
});

test('B13C-O04 denies wrong UID, rejects deletes, and stops on quota or a request cap', async () => {
  const send = async () => Response.json({localId:'wrong-user'});
  const client = api({web:{apiKey:'local'}, expiresAt:Infinity,fetcher:send});
  await assert.rejects(client.signIn('owner','ephemeral-test'),/identity differs/);
  await assert.rejects(client.commit('token',[{delete:name(paths.projection)}]),/Operator mutations/);
  let hits = 0;
  const throttled = api({web:{},expiresAt:Infinity,fetcher:async () => {
    hits++; return new Response(null,{status:429});
  }});
  await assert.rejects(throttled.get('token',paths.meta),/429/);
  await assert.rejects(throttled.get('token',paths.meta),/budget exhausted/);
  assert.equal(hits,1);
  const capped = api({web:{},expiresAt:Infinity,fetcher:async () => Response.json({fields:{}})});
  for (let index = 0; index < runCaps.requests; index++) await capped.get('token',paths.meta);
  await assert.rejects(capped.get('token',paths.meta),/budget exhausted/);
});
