import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accounts, dataset, operatorPlan, paths, remove, sha256 } from '../b13c/pilot.mjs';
import { loadArtifacts } from '../b13d/gate-a.mjs';
import { validateApproval } from '../b13e/gate-b.mjs';
import { prepareOperator } from '../b13e/operator.mjs';
import { boundedTemplate, exceptionTerms, resourceEnvelope, validateBoundedPilot } from '../b13g/contract.mjs';
import { checkManifest, liveOperator } from '../b13g/live-operator.mjs';
import { liveGateway, strictHttps } from '../b13g/live-transport.mjs';
import { executePhase } from '../b13g/pilot.mjs';
import { mockApproval, mockControl, session, web } from './b13g-fixture.mjs';

const bundle = loadArtifacts();
const now = Date.parse('2026-12-01T12:30:00Z');
const baseline = () => mockApproval(bundle,now);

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
