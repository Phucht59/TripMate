import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { dataset, fields, limits, paths, sha256 } from '../b13c/pilot.mjs';
import { loadArtifacts, reviewedHashes, target, webAppId } from '../b13d/gate-a.mjs';
import { charge, documentBytes, documentNameBytes, envelope, measuredRest, meter, pilotStorage, proposedDeltas } from '../b13e/accounting.mjs';
import { approvalTemplate, checkDeployment, deployed, indexNames, policy, validateApproval, validatePhase } from '../b13e/gate-b.mjs';
import { prepareOperator } from '../b13e/operator.mjs';
import { reviewedEntrypoint } from '../b13e/build-config.mjs';
import { runApprovedRest } from '../b13e/rest.mjs';
import { withOperatorJournal } from '../b13e/operator-store.mjs';

const day = '2026-12-01';
const start = Date.parse(`${day}T13:00:01Z`);
const snapshot = {
  target, atUtc:`${day}T13:00:00Z`, databaseIsolated:true, apisEnabled:true, rules:deployed, rulesCompiles:true,
  indexes:{ready:true, fieldOverrides:0, composite:indexNames.map(name => ({name, state:'READY'}))},
  billing:{enabled:false, linked:false, projectMatches:true}, iamMatches:true, webOptionsVerified:true,
  apps:{matches:true, authMatches:true, syntheticAccounts:3},
  inventory:{allDescendantsChecked:true, anyDocument:false, rootCount:0, rootHasMore:false},
  admissionAbsent:true, anonymousDenied:true,
};
const digest = 'a'.repeat(64);

function context() {
  const approval = structuredClone(approvalTemplate());
  Object.assign(approval, {day, ownerReference:'owner-test', runId:'test-run', operatorReference:'test-operator',
    webOptionsSha256:digest, flutterBuildSha256:digest, controlsSha256:digest,
    datasetSha256:sha256(JSON.stringify(fields(dataset(day).documents))),
    windowUtc:{start:`${day}T13:00:00Z`, restExpiry:`${day}T13:15:00Z`, resetBy:`${day}T13:22:00Z`,
      flutterExpiry:`${day}T13:37:00Z`, cleanupBy:`${day}T13:50:00Z`}});
  for (const scope of Object.keys(approval.approvalScopes)) approval.approvalScopes[scope] = true;
  const evidence = {target, policy, controlledFrom:`${day}T13:00:00Z`, controlledThrough:`${day}T13:50:00Z`,
    operatorAndClientCapsVerified:true, billedOutboundBoundVerified:true,
    metrics:Object.fromEntries(Object.keys(limits).map(key => [key, {status:'PROVEN_UPPER_BOUND',
      source:'provider-complete', sourceReference:'test-ledger-point', upperBound:1,
      unit:key.includes('Bytes') ? 'bytes' : 'operations',
      periodStart:key.endsWith('PerDay') ? `${day}T08:00:00Z` : `${day}T00:00:00Z`,
      periodEnd:key.endsWith('PerDay') ? '2026-12-02T08:00:00Z' : '2027-01-01T00:00:00Z',
      closedThrough:`${day}T13:00:00Z`}])),
  };
  approval.evidenceSha256 = sha256(JSON.stringify(evidence));
  return {approval, evidence, snapshot:structuredClone(snapshot), webOptionsSha256:digest,
    flutterBuildSha256:digest, controlsSha256:digest, artifactHashes:reviewedHashes, now:start};
}

test('Gate B requires independent exact approval and rejects seed, membership, or admission without it', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('../b13e/gate-b-approval-template.json', import.meta.url))),
    approvalTemplate());
  const input = context();
  assert.equal(validateApproval(input).runId, 'test-run');
  for (const approval of [undefined, approvalTemplate(), {schema:'tripmate.b13d.gate-a.configuration/v1'}]) {
    assert.throws(() => prepareOperator({approvalContext:{...input, approval}, journal:{}, now:() => start,
      transport:{commit:() => assert.fail('reached commit')}}), {code:'GATE_B_APPROVAL_REQUIRED'});
  }
  for (const key of ['seed','activate-membership','open-admission']) {
    const partial = context();
    partial.approval.approvalScopes[key] = false;
    assert.throws(() => validateApproval(partial), {code:'GATE_B_SCOPE_OR_POLICY_MISMATCH'});
  }
});

test('REST launcher cannot start Auth, operator writes or a client without Gate B approval', async () => {
  await assert.rejects(() => runApprovedRest({operatorConfig:{approvalContext:{}, journal:{}, now:() => start,
    transport:{commit:() => assert.fail('reached commit')}}, fireFetch:() => assert.fail('reached network')}),
  {code:'GATE_B_APPROVAL_REQUIRED'});
});

test('Gate B rejects wrong target or build and live Rules, indexes, IAM, inventory or billing drift', () => {
  for (const [change, code] of [
    [x => { x.approval.target.webAppId = 'wrong'; }, 'GATE_B_TARGET_MISMATCH'],
    [x => { x.flutterBuildSha256 = 'b'.repeat(64); }, 'GATE_B_ARTIFACT_DRIFT'],
    [x => { x.snapshot.rules.sha256 = 'b'.repeat(64); }, 'DEPLOYED_RULES_DRIFT'],
    [x => { x.snapshot.indexes.composite[0].state = 'CREATING'; }, 'DEPLOYED_INDEX_DRIFT'],
    [x => { x.snapshot.iamMatches = false; }, 'IAM_OR_SYNTHETIC_IDENTITY_DRIFT'],
    [x => { x.snapshot.apps.authMatches = false; }, 'IAM_OR_SYNTHETIC_IDENTITY_DRIFT'],
    [x => { x.snapshot.inventory.anyDocument = true; }, 'CLEAN_INVENTORY_UNVERIFIED'],
    [x => { x.snapshot.billing.enabled = true; }, 'BILLING_NOT_UNLINKED'],
  ]) {
    const input = context();
    change(input);
    assert.throws(() => validateApproval(input), {code});
  }
  assert.doesNotThrow(() => checkDeployment({...snapshot, inventory:null, admissionAbsent:false}, {empty:false}));
});

test('D09 rejects missing samples, proxy outbound, stale evidence, over-limit and proposed policy', () => {
  for (const [key, update] of [
    ['writesPerDay',{status:'NO_SAMPLES', upperBound:null}],
    ['storageBytes',{status:'NO_SAMPLES', upperBound:0}],
    ['outboundBytesPerMonth',{source:'api-response-bytes'}],
    ['readsPerDay',{upperBound:limits.readsPerDay - proposedDeltas.readsPerDay + 1}],
    ['readsPerDay',{closedThrough:`${day}T12:50:00Z`}],
    ['readsPerDay',{periodStart:'bad'}],
  ]) {
    const input = context();
    Object.assign(input.evidence.metrics[key], update);
    input.approval.evidenceSha256 = sha256(JSON.stringify(input.evidence));
    assert.throws(() => validateApproval(input), {code:'D09_HEADROOM_UNVERIFIED'});
  }
  const input = context();
  input.approval.approvedPolicy = 'bounded-pilot-exception/proposed';
  assert.throws(() => validateApproval(input), {code:'GATE_B_SCOPE_OR_POLICY_MISMATCH'});
});

test('Gate B enforces cleanup reserve, exact order and forbids opening after phase expiry', () => {
  const input = context();
  const permit = validateApproval(input);
  assert.throws(() => validatePhase(permit,'flutter','seed',Date.parse(`${day}T13:23:00Z`), {}),
    {code:'REST_RESET_REQUIRED'});
  assert.throws(() => validatePhase(permit,'rest','open-admission',Date.parse(`${day}T13:15:00Z`), {}),
    {code:'PHASE_OR_CLEANUP_EXPIRED'});
  assert.doesNotThrow(() => validatePhase(permit,'rest','cleanup',Date.parse(`${day}T13:16:00Z`), {}));
  input.approval.windowUtc.cleanupBy = `${day}T13:40:00Z`;
  assert.throws(() => validateApproval(input), {code:'GATE_B_WINDOW_OR_CLEANUP_INVALID'});
});

test('materialized seed storage uses UTF-8, document and index metadata, and reserves dynamic rows', () => {
  const example = {type:'Personal', done:false, priority:1, description:'Learn Cloud Firestore'};
  assert.equal(documentNameBytes('users/jeff/tasks/my_task_id'), 44);
  assert.equal(documentBytes('users/jeff/tasks/my_task_id', example), 147);
  const model = pilotStorage(day, loadArtifacts().indexes);
  assert.equal(model.seed.documents, 12);
  assert.equal(model.seed.compositeEntries, 1);
  assert.equal(model.conservativeKnownRows.documents, 37);
  assert.equal(model.conservativeKnownRows.compositeEntries, 13);
  assert.ok(model.conservativeKnownRows.modeledBytes < envelope.storageBytes);
});

test('accounting charges minimum, Rules reads and index batches and reserves failed attempts', async () => {
  assert.deepEqual(charge({kind:'query', rules:2, indexEntries:1001}),
    {documentReads:1, rulesReads:2, indexReads:2, reads:5, writes:0, deletes:0});
  const budget = meter({requests:2, reads:40, writes:4, deletes:0, responseBytes:20});
  const options = {method:'GET'};
  const url = `https://firestore.googleapis.com/v1/${target.database}/documents/${paths.catalog}`;
  const transport = measuredRest(async () => new Response('denied', {status:403}), budget);
  assert.equal((await transport(url, options)).status, 403);
  assert.equal(budget.snapshot().failed, 1);
  assert.equal(budget.snapshot().reads, 3);
  assert.equal(budget.snapshot().responseBytes, 6);
  budget.attempt({kind:'commit', writes:4, rules:17});
  budget.complete({ambiguous:true});
  assert.equal(budget.snapshot().writes, 4);
  assert.equal(budget.snapshot().ambiguous, 1);
  await assert.rejects(transport(url, options), {code:'PILOT_OPERATION_BUDGET_EXHAUSTED'});
  const oversized = measuredRest(async () => new Response('x'.repeat(envelope.rest.responseBytes + 1)), meter(envelope.rest));
  await assert.rejects(oversized(url, options), {code:'RESPONSE_BUDGET_EXHAUSTED'});
});

test('ReviewedSandbox entrypoint locks the exact project, app, and expected Auth domain', () => {
  const web = {projectId:target.project, appId:webAppId, messagingSenderId:target.projectNumber, apiKey:digest};
  assert.match(reviewedEntrypoint(web), /cloud\.startCloudSandbox\(const ReviewedSandbox/);
  assert.throws(() => reviewedEntrypoint({...web, appId:'unknown'}), {code:'LIVE_WEB_OPTIONS_MISMATCH'});
  assert.throws(() => reviewedEntrypoint({...web, authDomain:'elsewhere.example'}), {code:'WEB_AUTH_DOMAIN_MISMATCH'});
});

function operatorHarness() {
  let now = start;
  const journal = {};
  let durable;
  let fault;
  const rows = new Map();
  const writes = [];
  const transport = {
    inspect:async () => ({...snapshot, atUtc:new Date(now).toISOString()}),
    clientsStopped:async () => true,
    inventory:async () => ({complete:true, rows:[...rows.values()]}), get:async path => rows.get(path) ?? null,
    commit:async batch => {
      writes.push(batch);
      const action = batch.every(row => row.delete) ? 'delete' : batch[0].updateMask ? 'close' : 'other';
      const fail = fault?.action === action ? fault.mode : null;
      if (fail) fault = null;
      if (fail === 'before') throw Object.assign(new Error('offline'), {code:'OUTCOME_UNKNOWN'});
      for (const row of batch) {
        const path = (row.delete ?? row.update.name).split('/documents/')[1];
        if (row.currentDocument.updateTime) assert.equal(rows.get(path)?.updateTime, row.currentDocument.updateTime);
        else assert.equal(rows.has(path), row.currentDocument.exists);
        if (row.delete) rows.delete(path);
        else rows.set(path, {path, updateTime:new Date(now + writes.length).toISOString(), fields:
          row.updateMask ? {...rows.get(path).fields, ...row.update.fields} : row.update.fields});
      }
      if (fail === 'after') throw Object.assign(new Error('lost response'), {code:'OUTCOME_UNKNOWN'});
    },
  };
  const create = state => prepareOperator({approvalContext:context(), journal:state, transport, now:() => now,
    persist:async value => { durable = structuredClone(value); }});
  return {run:create(journal), reopen:() => create(structuredClone(durable)), writes, rows, transport,
    time:value => { now = Date.parse(`${day}T${value}Z`); }, fault:(action, mode) => { fault = {action, mode}; }};
}

test('operator opens only after exact seed and REST cleanup gates the second fixture', async () => {
  const h = operatorHarness();
  await assert.rejects(h.run('rest','open-admission'), {code:'EXACT_SEED_REQUIRED'});
  await h.run('rest','seed');
  assert.equal(h.rows.size, 12);
  await h.run('rest','open-admission');
  assert.equal(h.rows.get(paths.admission).fields.sparkApproved.booleanValue, true);
  await h.run('rest','rest-smoke', async expiry => assert.equal(expiry.toISOString(), `${day}T13:15:00.000Z`));
  await assert.rejects(h.run('rest','rest-smoke', async () => assert.fail('replayed smoke')),
    {code:'SMOKE_START_UNAUTHORIZED'});
  h.time('13:16:00');
  await h.run('rest','cleanup');
  assert.equal(h.rows.size, 0);
  h.time('13:22:01');
  await h.reopen()('flutter','seed');
  assert.equal(h.rows.size, 12);
});

test('operator reconciles lost close and cleanup responses and does not delete twice', async () => {
  const h = operatorHarness();
  await h.run('rest','seed');
  await h.run('rest','open-admission');
  h.fault('close','after');
  await h.run('rest','close-admission');
  h.fault('delete','after');
  await h.reopen()('rest','cleanup');
  await h.reopen()('rest','cleanup');
  assert.equal(h.rows.size, 0);
  assert.equal(h.writes.filter(batch => batch.every(row => row.delete)).length, 1);
});

test('operator stops on a dropped connection before commit and recovers in a fresh process', async () => {
  const h = operatorHarness();
  await h.run('rest','seed');
  await h.run('rest','open-admission');
  h.time('13:16:00');
  h.fault('close','before');
  await assert.rejects(h.run('rest','cleanup'), {code:'CLOSURE_NOT_VERIFIED'});
  assert.equal(h.rows.get(paths.admission).fields.sparkApproved.booleanValue, true);
  h.fault('delete','before');
  await assert.rejects(h.reopen()('rest','cleanup'), {code:'CLEANUP_NOT_VERIFIED'});
  await h.reopen()('rest','cleanup');
  assert.equal(h.rows.size, 0);
});

test('operator stops if inventory drifts and leaves unknown descendants intact', async () => {
  const h = operatorHarness();
  await h.run('rest','seed');
  await h.run('rest','open-admission');
  const unrelated = 'hidden/absent/nested/foreign';
  h.rows.set(unrelated,{path:unrelated, updateTime:new Date(start).toISOString(), fields:{}});
  await assert.rejects(h.run('rest','cleanup'), {code:'UNOWNED_PILOT_INVENTORY'});
  assert.ok(h.rows.has(unrelated));
  assert.equal(h.rows.get(paths.admission).fields.sparkApproved.booleanValue, false);
  assert.equal(h.writes.filter(batch => batch.every(row => row.delete)).length, 0);
});

test('operator journal persists across reopen and excludes a concurrent writer', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tripmate-b13e-'));
  try {
    await withOperatorJournal(dir, async ({journal, persist}) => {
      journal.rest = {cleanup:{attempts:1, lastResult:'UNKNOWN'}};
      await persist(journal);
      await assert.rejects(withOperatorJournal(dir, () => assert.fail('second writer entered')),
        {code:'OPERATOR_LEASE_ALREADY_HELD'});
    });
    await withOperatorJournal(dir, async ({journal, persist}) => {
      assert.equal(journal.rest.cleanup.lastResult, 'UNKNOWN');
      journal.rest.cleanup.verified = true;
      await persist(journal);
    });
    await withOperatorJournal(dir, ({journal}) => assert.equal(journal.rest.cleanup.verified, true));
  } finally {
    const {unlink, rmdir} = await import('node:fs/promises');
    await unlink(join(dir, 'operator-journal.json')).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(dir);
  }
});
