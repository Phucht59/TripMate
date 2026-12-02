import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { createServer, request } from 'node:http';
import { test } from 'node:test';
import { accounts, database, dataset, name, operatorPlan, paths, remove, sha256 } from '../b13c/pilot.mjs';
import { loadArtifacts } from '../b13d/gate-a.mjs';
import { validateApproval } from '../b13e/gate-b.mjs';
import { prepareOperator } from '../b13e/operator.mjs';
import { boundedTemplate, diagnosticFlutter, exceptionTerms, resourceEnvelope, resourceEnvelopeFor,
  requireFlutterAction, validateBoundedPilot } from '../b13g/contract.mjs';
import { checkManifest, liveOperator } from '../b13g/live-operator.mjs';
import { liveGateway, strictHttps } from '../b13g/live-transport.mjs';
import { executePhase } from '../b13g/pilot.mjs';
import { mockApproval, mockControl, session, web } from './b13g-fixture.mjs';
import { createChannelTracker, frameReader, listenPath } from '../b13f/webchannel.mjs';
import { browserDiagnostics, confirmedSnapshot, parsePilotSignal } from './browser/pilot-diagnostics.mjs';

const bundle = loadArtifacts();
const now = Date.parse('2026-12-01T12:30:00Z');
const baseline = () => mockApproval(bundle,now);

const listen = new URL('https://firestore.googleapis.com'+listenPath);
listen.searchParams.set('database',database);
const target = (id,path,resumeToken) => ({database,addTarget:{targetId:id,documents:{documents:[name(path)]},
  ...(resumeToken ? {resumeToken} : {})}});
const form = row => new URLSearchParams({count:'1',ofs:'0',req0___data__:JSON.stringify(row)}).toString();
const frame = value => {
  const body = JSON.stringify(value);
  return Buffer.from(body.length+'\n'+body);
};

test('diagnostic approval binds write-free R1 scope, short expiry and unchanged REST dependency', async () => {
  const input = mockApproval(bundle,now,undefined,diagnosticFlutter);
  assert.equal(validateBoundedPilot({...input,now}).runId,'fixture-run');
  assert.equal(resourceEnvelopeFor(diagnosticFlutter).channels.flutter.writes,0);
  assert.equal(resourceEnvelopeFor(diagnosticFlutter).responseBodyCapBytes,14*1024**2);
  assert.doesNotThrow(()=>requireFlutterAction(input.approval,'rest','revoke'));
  assert.throws(()=>requireFlutterAction(input.approval,'flutter','revoke'),{code:'B13G_R1_DIAGNOSTIC_OPERATOR_CHECKPOINT_DENIED'});
  const switched = structuredClone(input);
  switched.approval.flutterScenario = 'R1_R5';
  assert.throws(() => validateBoundedPilot({...switched,now}),{code:'B13G_EXCEPTION_TERMS_MISMATCH'});
  const extended = structuredClone(input);
  extended.approval.windowUtc.flutterExpiry = new Date(Date.parse(input.approval.windowUtc.resetBy)+360000)
    .toISOString().replace('.000Z','Z');
  assert.throws(() => validateBoundedPilot({...extended,now}),{code:'B13G_DIAGNOSTIC_WINDOW_TOO_LONG'});
  await assert.rejects(executePhase({phase:'flutter',operatorConfig:{approvalContext:input,journal:{},
    now:() => Date.parse(input.approval.windowUtc.resetBy)+1000}}),{code:'B13G_REST_PHASE_NOT_VERIFIED'});
});

test('WebChannel trace distinguishes Owner and Viewer delivery CURRENT, relisten and revoke in HTTP 200', () => {
  for (const order of [['owner','viewer'],['viewer','owner']]) {
    const trace = [];
    const stats = Object.fromEntries(['receiveStreams','streamReopens','addTargets','resumeTargets','taggedRelistens',
      'removeTargets','multiCommandRequests','documentEvents','resetSignals'].map(key=>[key,0]));
    const tracker = createChannelTracker(()=>{},stats,row=>trace.push(row));
    const roles = {owner:paths.meta,viewer:paths.projection};
    const streams = Object.fromEntries(Object.keys(roles).map(role=>{
      const state = tracker.route(listen,'POST',form(target(1,roles[role])),role);
      tracker.observed(state,[[0,['c','sid-'+role]]]);
      const url = new URL(listen);
      url.searchParams.set('SID','sid-'+role);
      const receive = new URL(url);
      receive.searchParams.set('TYPE','xmlhttp');
      tracker.route(receive,'GET','',role);
      return [role,{state,url}];
    }));
    for (const role of order) {
      const raw = frame([[1,[{documentChange:{document:{name:name(roles[role]),fields:{title:'private sentinel'}},targetIds:[1]}}]],
        [2,[{targetChange:{targetChangeType:'CURRENT',targetIds:[1],resumeToken:'secret-resume-token'}}]]]);
      const parse = frameReader(value=>tracker.observed(streams[role].state,value));
      parse.push(raw.subarray(0,7));
      assert.ok(parse.buffered()>0);
      parse.push(raw.subarray(7));
      parse.finish();
    }
    const {state,url} = streams.viewer;
    tracker.observed(state,[[3,[{targetChange:{targetChangeType:'REMOVE',targetIds:[1],cause:{code:7,message:'private reason'}}}]]]);
    tracker.route(url,'POST',form({database,removeTarget:1}),'viewer');
    tracker.route(url,'POST',form(target(2,paths.projection,'secret-resume-token')),'viewer');
    assert.throws(()=>tracker.route(url,'POST',form(target(3,paths.projection)),'owner'),{code:'WEBCHANNEL_CONTEXT_MISMATCH'});
    assert.throws(()=>tracker.observed(state,{error:{status:'UNAVAILABLE',message:'private upstream error'}}),
      {code:'WEBCHANNEL_RESPONSE_UNREVIEWED'});
    assert.deepEqual(trace.filter(row=>row.change==='CURRENT').map(row=>row.context),order);
    assert.equal(trace.find(row=>row.change==='REMOVE').code,7);
    assert.ok(trace.some(row=>row.type==='addTarget' && row.resume));
    assert.equal(trace.find(row=>row.type==='applicationError').code,'UNAVAILABLE');
    const terminate = new URL(url);
    terminate.searchParams.set('TYPE','terminate');
    assert.equal(tracker.route(terminate,'POST',''),null);
    assert.ok(trace.some(row=>row.type==='unlabelledTerminate' && row.context==='viewer'));
    assert.doesNotMatch(JSON.stringify(trace),/private|sid-|secret-resume-token/);
  }
});

test('gateway forwards header-carried handshake before delayed body and observes cancellation', {timeout:5000}, async t => {
  let upstreamResponse;
  const up = createServer((req,res) => {
    req.resume();
    assert.equal(new URL(req.url,'http://127.0.0.1').pathname,listenPath);
    res.writeHead(200,{'x-http-initial-response':JSON.stringify([[0,['c','fixture-sid']]])});
    res.flushHeaders();
    upstreamResponse = res;
  });
  up.listen(0,'127.0.0.1');
  await once(up,'listening');
  const gateway = await liveGateway({web,expiresAt:Date.now()+10000,dial:(url,opts,handler)=>
    request(new URL(url.pathname+url.search,'http://127.0.0.1:'+up.address().port),opts,handler)});
  t.after(async () => {
    await gateway.close();
    up.closeAllConnections();
    await new Promise(resolve=>up.close(resolve));
  });
  const local = new URL(gateway.routeUrl('firestore',listen));
  local.pathname = local.pathname.replace(listenPath,'/__pilot_context/owner'+listenPath);
  const response = await fetch(local,{method:'POST',body:form(target(1,paths.meta)),signal:AbortSignal.timeout(3000)});
  assert.equal(response.status,200);
  assert.ok(response.headers.has('x-http-initial-response'));
  assert.equal(gateway.snapshot().forwardedBodyBytes,0);
  const closed = once(upstreamResponse,'close');
  await response.body.cancel();
  await closed;
  assert.ok(gateway.diagnostics().trace.some(row=>row.type==='cancel' && row.context==='owner'));
  assert.doesNotMatch(JSON.stringify(gateway.diagnostics()),/fixture-sid/);
});

test('browser diagnostics retain only reviewed fields and require server metadata for a confirmed snapshot', () => {
  const signal = parsePilotSignal('TRIPMATE_PILOT '+JSON.stringify({area:'viewerProjection',state:'snapshot',
    revision:1,count:1,fromCache:false,hasPendingWrites:false,password:'secret',code:'private error'}));
  assert.deepEqual(signal,{area:'viewerProjection',state:'snapshot',revision:1,count:1,fromCache:false,hasPendingWrites:false});
  assert.ok(confirmedSnapshot(signal,'viewerProjection',1));
  assert.ok(!confirmedSnapshot({...signal,fromCache:true},'viewerProjection',1));
  assert.ok(!confirmedSnapshot({...signal,hasPendingWrites:true},'viewerProjection',1));
  assert.equal(parsePilotSignal('TRIPMATE_PILOT {"area":"auth","state":"private error"}'),null);
  const browser = browserDiagnostics('.');
  const page = new EventEmitter();
  browser.attach(page,'owner');
  page.emit('console',{text:()=>'TRIPMATE_PILOT {"area":"flutter","state":"error","code":"other"}'});
  for (let i=0; i<512; i+=1) {
    page.emit('console',{text:()=>'TRIPMATE_PILOT {"area":"auth","state":"completed"}'});
  }
  assert.equal(browser.summary().flutterErrors,1);
  assert.equal(browser.summary().droppedEvents,1);
});

test('standard Gate B stays closed for an exception and the one-pilot template starts unsigned', () => {
  const input = baseline();
  assert.equal(validateBoundedPilot({...input,now}).runId,'fixture-run');
  assert.throws(() => validateApproval({...input,now}),{code:'GATE_B_APPROVAL_REQUIRED'});
  assert.throws(() => validateBoundedPilot({...input,approval:boundedTemplate(input),now}),{code:'B13G_OWNER_APPROVAL_REQUIRED'});
  assert.deepEqual(exceptionTerms().risks,['QUOTA_EXHAUSTION','SERVICE_INTERRUPTION','CLEANUP_DELAY']);
  assert.equal(resourceEnvelope.aggregate.readsPerDay,4250);
  assert.equal(resourceEnvelope.responseBodyCapBytes,24 * 1024 ** 2);
});

test('approval rejects drift, a false claim of measurement, missing scopes and expired windows', () => {
  for (const [change,code] of [
    [input => { input.approval.reviewedCommit = 'b'.repeat(40); },'B13G_COMMIT_OR_OPERATOR_MISMATCH'],
    [input => { input.operatorSha256 = 'b'.repeat(64); },'B13G_COMMIT_OR_OPERATOR_MISMATCH'],
    [input => { input.approval.acceptedException.measurement = 'PASS'; },'B13G_EXCEPTION_TERMS_MISMATCH'],
    [input => { input.approval.acceptedException.missingSamplesMeanZero = true; },'B13G_EXCEPTION_TERMS_MISMATCH'],
    [input => { input.approval.target = {...input.approval.target,project:'other-project'}; },'GATE_B_TARGET_MISMATCH'],
    [input => { input.approval.approvalScopes.cleanup = false; },'GATE_B_SCOPE_OR_POLICY_MISMATCH'],
    [input => { input.snapshot.billing.enabled = true; },'BILLING_NOT_UNLINKED'],
    [input => { input.flutterBuildSha256 = 'c'.repeat(64); },'GATE_B_ARTIFACT_DRIFT'],
    [input => { input.approval.approvedAtUtc = '2026-11-29T00:00:00Z'; },'B13G_APPROVAL_WINDOW_MISMATCH'],
  ]) {
    const input = baseline();
    change(input);
    assert.throws(() => validateBoundedPilot({...input,now}),{code});
  }
  const input = baseline();
  assert.throws(() => validateBoundedPilot({...input,now:Date.parse(input.approval.windowUtc.cleanupBy)}),
    {code:'GATE_B_WINDOW_OR_CLEANUP_INVALID'});
});

test('manifest rejects changed fields, unversioned cleanup, foreign paths and admission with wrong expiry', () => {
  const grant = validateBoundedPilot({...baseline(),now});
  const seed = operatorPlan(dataset(grant.day)).seed.writes;
  checkManifest({writes:seed, action:'seed',grant});
  const changed = structuredClone(seed);
  changed[0].update.fields.extra = {booleanValue:true};
  assert.throws(() => checkManifest({writes:changed, action:'seed',grant}),{code:'B13G_MANIFEST_MISMATCH'});
  const row = {path:paths.admission,updateTime:'2026-12-01T12:00:00Z',fields:{sparkApproved:{booleanValue:false}}};
  checkManifest({writes:[remove(row.path,{updateTime:row.updateTime})],action:'cleanup',grant,
    inventory:{complete:true,rows:[row]}});
  assert.throws(() => checkManifest({writes:[remove(row.path,{exists:true})],action:'cleanup',grant,
    inventory:{complete:true,rows:[row]}}),{code:'B13G_MANIFEST_MISMATCH'});
  assert.throws(() => checkManifest({writes:[],action:'cleanup',grant,
    inventory:{complete:true,rows:[{path:'real/customer'}]}}),{code:'B13G_MANIFEST_SCOPE'});
  assert.throws(() => checkManifest({writes:[],action:'open-admission',grant,phase:'rest',expiresAt:new Date(now)}),
    {code:'B13G_MANIFEST_MISMATCH'});
});

test('an earlier cleanup failure blocks B even when low-level flags now say cleanup passed', async () => {
  const approvalContext = baseline();
  const clock = () => Date.parse(approvalContext.approval.windowUtc.resetBy) + 1000;
  const journal = {authorization:{authorizedAt:now,approvalHash:sha256(JSON.stringify(approvalContext.approval))},
    rest:{launch:{result:'STOPPED'},'rest-smoke':{verified:true},cleanup:{verified:true}}};
  await assert.rejects(executePhase({phase:'flutter',operatorConfig:{approvalContext,journal,now:clock,
    transport:{commit:() => assert.fail('reached commit')},persist:() => assert.fail('marked a launch')}}),
  {code:'B13G_REST_PHASE_NOT_VERIFIED'});
});

test('live adapter checks billing again before a manifest commit and will not send on drift', async () => {
  const approvalContext = baseline();
  const journal = {};
  let billingChecks = 0;
  const control = mockControl(bundle,accounts,{billingEnabled:() => ++billingChecks > 1});
  const transport = liveOperator({session,bundle,approvalContext,journal,persist:async () => {},now:() => now,
    clientsStopped:() => true,fetcher:async (raw,options) => {
      const url = new URL(raw);
      assert.notEqual(url.pathname.split(':').at(-1),'commit');
      const data = control(url);
      if (data) return data;
      if (url.pathname.endsWith(':runQuery')) return Response.json([{readTime:new Date(now).toISOString()}]);
      if (url.pathname.endsWith(':listCollectionIds')) return Response.json({collectionIds:[]});
      return new Response(null,{status:options.headers.authorization ? 404 : 403});
    }});
  const run = prepareOperator({approvalContext,journal,persist:async () => {},transport,now:() => now,
    validate:validateBoundedPilot});
  await assert.rejects(run('rest','seed'),{code:'B13G_BILLING_DRIFT'});
  assert.equal(transport.usage().operator.writes,0);
});

test('HTTPS dialing uses the platform verifier with exact hosts, and readonly gateway refuses commit/auth before dialing', async () => {
  const known = new URL('https://firestore.googleapis.com/');
  const opts = strictHttps(known,{rejectUnauthorized:false},() => {},(url,options) => {
    assert.equal(url.href,known.href);
    return options;
  });
  assert.equal(opts.rejectUnauthorized,true);
  assert.equal(opts.servername,'firestore.googleapis.com');
  assert.throws(() => strictHttps(new URL('https://firestore.googleapis.com.evil.invalid'),{},()=>{},
    () => assert.fail('dialed an unapproved host')),{code:'B13G_TLS_TARGET_MISMATCH'});
  const gateway = await liveGateway({readOnly:true,expiresAt:Date.now()+10000,dial:()=>assert.fail('dialed upstream')});
  try {
    const target = new URL('/v1/projects/tripmate-518b6/databases/(default)/documents:commit',known);
    const reply = await fetch(gateway.routeUrl('firestore',target),{method:'POST',body:'{}'});
    assert.equal(reply.status,429);
    assert.equal(gateway.snapshot().stopped,'FLUTTER_READ_ONLY_PROBE');
  } finally { await gateway.close(); await gateway.close(); }
});
