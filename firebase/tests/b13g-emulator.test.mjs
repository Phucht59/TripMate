import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { accounts, paths, project } from '../b13c/pilot.mjs';
import { loadArtifacts } from '../b13d/gate-a.mjs';
import { withOperatorJournal } from '../b13e/operator-store.mjs';
import { flutterArtifact, validateBoundedPilot } from '../b13g/contract.mjs';
import { liveOperator } from '../b13g/live-operator.mjs';
import { liveGateway, liveOrigins } from '../b13g/live-transport.mjs';
import { executePhase } from '../b13g/pilot.mjs';
import { runBrowserPilot } from './browser/shared-rename.mjs';
import { mockApproval, mockControl, session, web } from './b13g-fixture.mjs';

assert.equal(process.env.TRIPMATE_RUN_KIND,'b13g-mock');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099');
const auth = 'http://127.0.0.1:9099';
const firestore = 'http://127.0.0.1:8080';
const output = process.env.TRIPMATE_B13G_EVIDENCE;
assert.ok(output);

function emulatorUrl(url) {
  if (url.origin === liveOrigins.firestore) return new URL(url.pathname + url.search,firestore);
  assert.ok([liveOrigins.auth,liveOrigins.token].includes(url.origin));
  return new URL('/' + url.hostname + url.pathname + url.search,auth);
}

test('two authorized mock phases run the exact live operator and compiled Flutter transport on Emulator', {timeout:180_000}, async () => {
  const bundle = loadArtifacts();
  const env = await initializeTestEnvironment({projectId:project,firestore:{host:'127.0.0.1',port:8080,
    rules:await readFile(new URL('../b13c/firestore.rules',import.meta.url),'utf8')}});
  const build = await flutterArtifact(fileURLToPath(new URL('../../app/build/b13g-mock-sandbox/',import.meta.url)));
  let clock = Date.now();
  const now = () => clock;
  const approvalContext = mockApproval(bundle,now(),build.hash);
  const control = mockControl(bundle,accounts);
  const passwords = {};
  let browserRunning = false;
  let lostOpen = false;
  const routed = new Set();
  const fetcher = async (raw,options) => {
    const url = new URL(raw);
    const mocked = control(url);
    if (mocked) return mocked;
    assert.equal(url.origin,liveOrigins.firestore);
    assert.ok(url.pathname.includes('/documents'));
    const headers = {...options.headers};
    if (headers.authorization) headers.authorization = 'Bearer owner';
    const response = await fetch(emulatorUrl(url),{...options,headers});
    if (url.pathname.endsWith(':commit') && !lostOpen &&
      JSON.parse(options.body).writes[0]?.update?.fields?.sparkApproved?.booleanValue === true) {
      assert.equal(response.status,200);
      await response.arrayBuffer();
      lostOpen = true;
      throw new Error('simulated actual commit with missing HTTP acknowledgement');
    }
    return response;
  };
  const restFetch = (raw,options) => fetch(emulatorUrl(new URL(raw)),options);
  const gatewayFactory = config => liveGateway({...config,dial:(url,options,handler) => {
    assert.equal(options.rejectUnauthorized,true);
    assert.equal(options.servername,url.hostname);
    routed.add(url.hostname);
    const local = emulatorUrl(url);
    return request(local,{method:options.method,headers:{...options.headers, host:local.host}},handler);
  }});

  try {
    await env.clearFirestore();
    for (const [role,identity] of Object.entries(accounts)) {
      passwords[role] = randomUUID();
      const signUp = await fetch(`${auth}/identitytoolkit.googleapis.com/v1/projects/${project}/accounts`,{
        method:'POST',headers:{authorization:'Bearer owner','content-type':'application/json'},
        body:JSON.stringify({localId:identity.uid,email:identity.email,password:passwords[role]})});
      assert.equal(signUp.status,200);
      await signUp.body?.cancel();
    }
    const dir = join(output,'mock-journal');
    const phase = name => withOperatorJournal(dir,async ({journal,persist}) => {
      const transport = liveOperator({session,bundle,approvalContext,journal,persist,now,fetcher,
        clientsStopped:() => !browserRunning});
      const localOutput = join(output,`mock-${name}`);
      await mkdir(localOutput);
      await executePhase({phase:name,operatorConfig:{approvalContext,journal,persist,transport,now,
        validate:validateBoundedPilot},web,passwords,build,output:localOutput,restFetch,gatewayFactory,
      chrome:process.env.CHROME_EXECUTABLE,browserRun:async live => {
        browserRunning = true;
        try { return await runBrowserPilot({...live,target:'LIVE_SHAPE_MOCK_EMULATOR'}); }
        finally { browserRunning = false; }
      }});
      assert.equal(journal[name].cleanup.verified,true);
      assert.equal(journal[name].launch.result,'PHASE_VERIFIED');
      const final = transport.forAction('cleanup');
      assert.equal(await final.get(paths.admission),null);
      assert.deepEqual(await final.inventory(),{complete:true,rows:[]});
      return transport.usage();
    });
    const rest = await phase('rest');
    assert.equal(lostOpen,true);
    assert.equal(rest.operator.unsettled,1);
    assert.equal(rest.operator.reservedResponseBytes,64 * 1024);
    clock = Date.parse(approvalContext.approval.windowUtc.resetBy) + 1000;
    const all = await phase('flutter');
    assert.equal(all.operator.unsettled,1);
    assert.equal(all.operator.reservedResponseBytes,64 * 1024);
    assert.ok(all.operator.writes > rest.operator.writes && all.cleanup.deletes > rest.cleanup.deletes);
    assert.ok(routed.has('firestore.googleapis.com') && routed.has('identitytoolkit.googleapis.com'));
    console.log(JSON.stringify({result:'B13G_MOCK_BOTH_PHASES_VERIFIED',cloudMutations:0,
      transportTargets:[...routed], operatorLedger:all}));
  } finally {
    await env.clearFirestore();
    await env.cleanup();
  }
});
