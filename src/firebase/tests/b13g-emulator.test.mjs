import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { accounts, name, paths, project } from '../b13c/pilot.mjs';
import { loadArtifacts } from '../b13d/gate-a.mjs';
import { withOperatorJournal } from '../b13e/operator-store.mjs';
import { diagnosticCaps, diagnosticFlutter, flutterArtifact, followupFlutter, validateBoundedPilot } from '../b13g/contract.mjs';
import { liveOperator } from '../b13g/live-operator.mjs';
import { iamPolicyRead } from '../b13f/iam-policy.mjs';
import { liveGateway, liveOrigins } from '../b13g/live-transport.mjs';
import { executePhase } from '../b13g/pilot.mjs';
import { runBrowserPilot } from './browser/shared-rename.mjs';
import { mockApproval, mockControl, session, web } from './b13g-fixture.mjs';
import { delayCurrent } from './b13g-late-current.mjs';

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

function assertLateViewerCurrent(receipt, collection, area, late) {
  assert.equal(late.wasInjected(),true);
  const trace = receipt.transportDiagnostics.trace.filter(row=>row.context==='viewer');
  const watch = trace.find(row=>row.type==='addTarget' && row.collection===collection);
  assert.ok(watch, `Viewer ${collection} addTarget`);
  const matches = row => row.session===watch.session && row.targets?.includes(watch.target);
  const document = trace.find(row=>matches(row) && row.type==='documentChange');
  const current = trace.find(row=>matches(row) && row.type==='targetChange' && row.change==='CURRENT');
  assert.ok(document && current && document.ms < current.ms && current.ms-watch.ms >= late.delayMs,
    `Viewer ${collection} document was delivered before the late CURRENT`);
  const viewer = receipt.diagnostics.events.filter(row=>row.role==='viewer' && row.area===area);
  const started = viewer.find(row=>row.state==='listen');
  const confirmed = viewer.find(row=>row.state==='snapshot');
  assert.ok(started && confirmed && confirmed.ms-started.ms>=late.delayMs);
  assert.equal(confirmed.fromCache,false);
  assert.equal(confirmed.hasPendingWrites,false);
  return confirmed;
}

test('sequenced and standalone Flutter use the guarded operator and compiled Flutter on Emulator', {timeout:240_000}, async () => {
  const bundle = loadArtifacts();
  const env = await initializeTestEnvironment({projectId:project,firestore:{host:'127.0.0.1',port:8080,
    rules:await readFile(new URL('../b13c/firestore.rules',import.meta.url),'utf8')}});
  const build = await flutterArtifact(fileURLToPath(new URL('../../app/build/b13g-mock-sandbox/',import.meta.url)));
  const approvalClock = new Date();
  // Keep the simulated windows on the fixture's UTC day near Pacific midnight.
  if (approvalClock.getUTCHours() >= 5 && approvalClock.getUTCHours() < 8) approvalClock.setUTCHours(12,0,0,0);
  let clock = approvalClock.valueOf();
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
  const dial = (url,options,handler) => {
    assert.equal(options.rejectUnauthorized,true);
    assert.equal(options.servername,url.hostname);
    routed.add(url.hostname);
    const local = emulatorUrl(url);
    return request(local,{method:options.method,headers:{...options.headers, host:local.host}},handler);
  };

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
    const phase = (name, approvalContext, prefix, {diagnostic = false, fetchForPhase = fetcher, dialForPhase = dial, stoppedBy} = {}) =>
      withOperatorJournal(join(output,prefix+'-journal'),async ({journal,persist}) => {
      const transport = liveOperator({session,bundle,approvalContext,journal,persist,now,fetcher:fetchForPhase,
        iamRetry:{sleep:async()=>{},random:()=>0},
        clientsStopped:() => !browserRunning});
      const localOutput = join(output,`${prefix}-${name}`);
      await mkdir(localOutput);
      const launched = executePhase({phase:name,operatorConfig:{approvalContext,journal,persist,transport,now,
        validate:validateBoundedPilot},web,passwords,build,output:localOutput,restFetch,
      gatewayFactory:config=>liveGateway({...config,dial:dialForPhase}),
      chrome:process.env.CHROME_EXECUTABLE,browserRun:async live => {
        assert.equal(stoppedBy,undefined,'browser started after IAM preflight rejection');
        browserRunning = true;
        try { return await runBrowserPilot({...live,target:'LIVE_SHAPE_MOCK_EMULATOR'}); }
        finally { browserRunning = false; }
      }});
      if (stoppedBy) await assert.rejects(launched,{code:stoppedBy});
      else await launched;
      assert.equal(journal[name].cleanup.verified,true);
      assert.equal(journal[name].launch.result,stoppedBy ? 'STOPPED' : diagnostic ? 'DIAGNOSTIC_R1_VERIFIED' : 'PHASE_VERIFIED');
      if (approvalContext.restEvidence) assert.deepEqual(journal.rest,{});
      if (stoppedBy) {
        assert.equal(journal[name].seed.verified,true);
        assert.equal(journal[name]['open-admission'],undefined);
        assert.equal(journal[name]['close-admission'].attempts,0);
        const attempts = journal.operatorLedger.iamPolicyAttempts.filter(row=>row.action==='open-admission');
        assert.deepEqual(attempts.map(row=>[row.attempt,row.httpStatus]),[[1,503],[2,503],[3,503]]);
      }
      const final = transport.forAction('cleanup');
      assert.equal(await final.get(paths.admission),null);
      assert.deepEqual(await final.inventory(),{complete:true,rows:[]});
      return transport.usage();
    });
    const rest = await phase('rest',approvalContext,'mock');
    assert.equal(lostOpen,true);
    assert.equal(rest.operator.unsettled,1);
    assert.equal(rest.operator.reservedResponseBytes,64 * 1024);
    clock = Date.parse(approvalContext.approval.windowUtc.resetBy) + 1000;
    const all = await phase('flutter',approvalContext,'mock');
    assert.equal(all.operator.unsettled,1);
    assert.equal(all.operator.reservedResponseBytes,64 * 1024);
    assert.ok(all.operator.writes > rest.operator.writes && all.cleanup.deletes > rest.cleanup.deletes);
    assert.ok(routed.has('firestore.googleapis.com') && routed.has('identitytoolkit.googleapis.com'));
    const full = JSON.parse(await readFile(join(output,'mock-flutter','receipt.json'),'utf8'));
    const r1 = Array.from({length:12},(_,i)=>'R1.'+String(i+1).padStart(2,'0'));
    assert.deepEqual(full.diagnostics.checkpoints.slice(0,12).map(row=>row.id),r1);
    assert.deepEqual(full.diagnostics.checkpoints.filter(row=>row.id.startsWith('R3.')).map(row=>row.id),
      ['R3.01','R3.02','R3.03','R3.04']);
    assert.ok(full.diagnostics.checkpoints.every(row=>row.result==='PASS' && row.elapsedMs>=0 && row.expected && row.assertion));
    assert.ok(full.transportDiagnostics.trace.some(row=>row.context==='viewer' && row.change==='REMOVE' && Number.isInteger(row.code)));
    clock += 60_000;
    const diagnostic = mockApproval(bundle,now(),build.hash,diagnosticFlutter);
    await phase('rest',diagnostic,'r1');
    clock = Date.parse(diagnostic.approval.windowUtc.resetBy)+1000;
    const lateIndex = delayCurrent(dial,add=>add.query?.parent===name(`users/${accounts.viewer.uid}`) &&
      add.query.structuredQuery?.from?.[0]?.collectionId==='sharedTripIndex');
    await phase('flutter',diagnostic,'r1',{diagnostic:true,dialForPhase:lateIndex.dial});
    const limited = JSON.parse(await readFile(join(output,'r1-flutter','receipt.json'),'utf8'));
    assert.equal(assertLateViewerCurrent(limited,'sharedTripIndex','sharedList',lateIndex).count,1);
    assert.equal(limited.scope,diagnosticFlutter);
    assert.deepEqual(limited.diagnostics.checkpoints.map(row=>row.id),r1);
    assert.equal(limited.controls.writes,0);
    assert.ok(limited.controls.httpAdmitted<=diagnosticCaps.requests);
    clock += 60_000;
    const standalone = mockApproval(bundle,now(),build.hash,diagnosticFlutter,{standalone:true});
    const late = delayCurrent(dial,add=>add.documents?.documents?.[0]===name(paths.projection));
    await phase('flutter',standalone,'standalone',{diagnostic:true,dialForPhase:late.dial});
    const solo = JSON.parse(await readFile(join(output,'standalone-flutter','receipt.json'),'utf8'));
    assert.equal(assertLateViewerCurrent(solo,'tripShareViews','sharedListProjection',late).revision,1);
    assert.equal(solo.scope,diagnosticFlutter);
    assert.deepEqual(solo.diagnostics.checkpoints.map(row=>row.id),r1);
    assert.equal(solo.controls.writes,0);
    assert.equal(solo.controls.deletes,0);
    clock += 60_000;
    let iamCalls=0;
    const blocked = mockApproval(bundle,now(),build.hash,diagnosticFlutter,{standalone:true});
    await phase('flutter',blocked,'iam-cleanup',{diagnostic:true,stoppedBy:'IAM_POLICY_RETRY_EXHAUSTED',
      fetchForPhase:(raw,options)=>{
        const url=new URL(raw);
        if(url.href===iamPolicyRead && ++iamCalls>=2 && iamCalls<=4) return new Response(null,{status:503});
        return fetcher(raw,options);
      }});
    clock += 60_000;
    const followup = mockApproval(bundle,now(),build.hash,followupFlutter,{standalone:true});
    await phase('flutter',followup,'standalone-r2-r5');
    const continued = JSON.parse(await readFile(join(output,'standalone-r2-r5-flutter','receipt.json'),'utf8'));
    assert.equal(continued.scope,followupFlutter);
    assert.deepEqual(continued.revisions.map(row=>row.revision),[2,3,4,5]);
    const r3 = continued.diagnostics.checkpoints.filter(row=>row.id.startsWith('R3.'));
    assert.deepEqual(r3.map(row=>[row.id,row.result]),['R3.01','R3.02','R3.03','R3.04'].map(id=>[id,'PASS']));
    assert.equal(r3[1].observed.revision,3);
    assert.ok(r3.slice(2).every(row=>row.observed.route==='viewerItinerary' && row.observed.code==='permission-denied'));
    console.log(JSON.stringify({result:'B13G_MOCK_BOTH_PHASES_VERIFIED',cloudMutations:0,
      transportTargets:[...routed], operatorLedger:all,diagnosticResult:'R1_ONLY_NO_CLIENT_WRITES',
      standaloneResult:'R1_WITH_BOUND_REST_EVIDENCE_VERIFIED',seededIamFailureCleanup:'EMPTY_AND_MARKER_ABSENT_VERIFIED',
      standaloneFollowup:'R2_R5_AND_CLEANUP_VERIFIED'}));
  } finally {
    await env.clearFirestore();
    await env.cleanup();
  }
});
