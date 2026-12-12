import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateApproval as validateGateB } from '../b13c/smoke.mjs';
import { checkImpact, configPath, contract, d09Measurement, deployConfiguration, inventoryStatus, loadArtifacts,
  maxWaits, priorRules, releaseName, reviewedHashes, scopes, target, validateApproval } from '../b13d/gate-a.mjs';

const windowUtc = {start:'2026-12-01T13:00:00Z', end:'2026-12-01T14:00:00Z'};
const now = Date.parse('2026-12-01T13:20:00Z');
const approval = {...structuredClone({scopes, target, windowUtc}), schema:contract, plan:'Spark',
  ownerReference:'test-owner-reference', config:configPath, artifactHashes:{...reviewedHashes}};
const bundle = loadArtifacts();
const observed = {
  target, billing:{projectMatches:true, enabled:false, linked:false},
  databaseIsolated:true, apisEnabled:true, iamMatches:true, noLiveApps:true,
  inventory:{allDescendantsChecked:true, anyDocument:false, rootCount:0, rootHasMore:false},
  indexes:{empty:true, ready:true, fieldOverrides:0}, rules:{...priorRules, name:releaseName},
  rulesCompiles:true, admissionAbsent:true, anonymousDenied:true,
};

test('Gate A fails closed without an approval', () => {
  assert.throws(() => validateApproval(undefined, bundle.hashes, now), {code:'GATE_A_APPROVAL_REQUIRED'});
  const template = JSON.parse(readFileSync(new URL('../b13d/gate-a-approval-template.json', import.meta.url)));
  assert.throws(() => validateApproval(template, bundle.hashes, now), {code:'APPROVAL_SCOPE_MISMATCH'});
  assert.deepEqual(template.artifactHashes, bundle.hashes);
  assert.equal(validateApproval(approval, bundle.hashes, now), Date.parse(windowUtc.end));
});

test('Gate A rejects expired, future, malformed and overlong windows', () => {
  for (const [window, at] of [[windowUtc, Date.parse(windowUtc.end)], [windowUtc, Date.parse(windowUtc.start) - 1],
    [{...windowUtc, end:'2026-12-01T14:00:01Z'}, now], [{...windowUtc, end:'2026-12-33T14:00:00Z'}, now]]) {
    assert.throws(() => validateApproval({...approval, windowUtc:window}, bundle.hashes, at),
      {code:'APPROVAL_WINDOW_INVALID_OR_EXPIRED'});
  }
});

test('Gate A rejects a different project or config', () => {
  assert.throws(() => validateApproval({...approval, target:{...target, project:'wrong'}}, bundle.hashes, now),
    {code:'APPROVAL_TARGET_MISMATCH'});
  assert.throws(() => validateApproval({...approval, config:'firebase/firebase.json'}, bundle.hashes, now),
    {code:'APPROVAL_TARGET_MISMATCH'});
  assert.throws(() => checkImpact({...observed, target:{...target, project:'wrong'}}, 'empty'),
    {code:'LIVE_PROJECT_MISMATCH'});
});

test('Gate A rejects both changed artifact bytes and a stale approval hash', () => {
  const drift = {...bundle.hashes, 'firestore.rules':'a'.repeat(64)};
  assert.throws(() => validateApproval(approval, drift, now), {code:'ARTIFACT_HASH_MISMATCH'});
  assert.throws(() => validateApproval({...approval, artifactHashes:drift}, drift, now),
    {code:'ARTIFACT_HASH_MISMATCH'});
});

test('Gate A rejects enabled, linked or unverified billing', () => {
  for (const change of [{enabled:true}, {linked:true}, {enabled:null}, {projectMatches:false}]) {
    assert.throws(() => checkImpact({...observed, billing:{...observed.billing, ...change}}, 'empty'),
      {code:'BILLING_NOT_UNLINKED'});
  }
});

test('Gate A fails closed on unsuitable or incomplete inventory', () => {
  for (const change of [{anyDocument:true}, {anyDocument:null}, {rootCount:1}, {rootHasMore:true},
    {allDescendantsChecked:false}]) {
    assert.throws(() => checkImpact({...observed, inventory:{...observed.inventory, ...change}}, 'empty'),
      {code:'INVENTORY_UNSUITABLE'});
  }
  const hidden = inventoryStatus([{readTime:'2026-12-01T13:05:00Z',
    document:{name:`${target.database}/documents/unknown/missing/child/leaf`}}], {});
  assert.equal(hidden.anyDocument, true);
  assert.equal(hidden.rootCount, 0);
  for (const rows of [[], [{skippedResults:0}], [{readTime:'2026-12-01T13:05:00Z'}, {}]]) {
    assert.equal(inventoryStatus(rows, {}).allDescendantsChecked, false);
  }
});

test('Gate A cannot approve live actions or pass the Gate B validator', () => {
  for (const action of ['seed', 'membership', 'open-admission', 'rest-smoke', 'flutter-smoke']) {
    assert.throws(() => validateApproval(approval, bundle.hashes, now, action), {code:'ACTION_OUTSIDE_GATE_A'});
  }
  assert.throws(() => validateApproval({...approval, scopes:[...scopes, 'operatorSeed']}, bundle.hashes, now),
    {code:'APPROVAL_SCOPE_MISMATCH'});
  assert.throws(() => validateApproval({...approval, openAdmission:true}, bundle.hashes, now),
    {code:'APPROVAL_SCOPE_MISMATCH'});
  assert.throws(() => validateGateB(approval, {}, {day:'2026-12-01', now, artifactHashes:bundle.hashes}),
    /Approval does not match the pilot identity/);
});

test('D09 preserves NO_SAMPLES and separates API bytes from a billing meter', () => {
  const source = JSON.parse(readFileSync(new URL(
    '../b13d/measurement-20261201.json', import.meta.url)));
  const originals = structuredClone(source);
  const measurement = d09Measurement(source);
  assert.equal(measurement.status, 'INCOMPLETE');
  for (const row of [measurement.dailyWrites, measurement.storage]) {
    assert.equal(row.observedAggregate, null);
    assert.equal(row.status, 'NO_SAMPLES');
  }
  assert.equal(measurement.billedOutboundBytesPerMonth, null);
  assert.equal('outboundProxy' in measurement, false);
  assert.deepEqual(source, originals);
  for (const key of ['dailyWrites', 'storage']) {
    const changed = structuredClone(source);
    changed.monitoringEvidence[key].observedAggregate = 0;
    assert.throws(() => d09Measurement(changed), {code:'D09_NO_SAMPLES_CHANGED'});
  }
});

function harness(changes = {}, at = now) {
  const receipt = {mutations:[]};
  const trace = [];
  const ruleset = `projects/${target.project}/rulesets/aabb0011`;
  let active = priorRules.ruleset;
  const remote = {
    inspect:async () => observed,
    indexes:async () => ({ready:true, clean:true}), wait:async () => {},
    createIndex:async row => trace.push(row.collectionGroup),
    createRuleset:async () => { trace.push('ruleset'); return ruleset; },
    rulesetHash:async () => bundle.hashes['firestore.rules'], assertRelease:async () => {},
    setRelease:async value => { active = value; trace.push(value === ruleset ? 'publish' : 'rollback'); },
    release:async () => ({ruleset:active}), billingUnlinked:async () => true,
    verify:async () => ({verified:true}), verifyDenyAll:async () => ({verified:active === priorRules.ruleset}),
    ...changes,
  };
  return {trace, receipt, run:() => deployConfiguration({approval, bundle, remote, receipt, journal:async () => {},
    now:typeof at === 'function' ? at : () => at})};
}

test('Gate A sends only the four configuration mutations after impact verification', async () => {
  const {trace, receipt, run} = harness();
  await run();
  assert.deepEqual(trace, ['tripMeta', 'recoveryJournal', 'ruleset', 'publish']);
  assert.equal(receipt.result, 'CONFIG_DEPLOYED_ADMISSION_CLOSED');
  assert.equal(receipt.mutations.length, 4);
  const blocked = harness({inspect:async () => ({...observed, inventory:{...observed.inventory, anyDocument:true}})});
  await assert.rejects(blocked.run, {code:'INVENTORY_UNSUITABLE'});
  assert.deepEqual(blocked.trace, []);
});

test('Gate A bounds index polling, stops if a mutation would miss the window, and leaves deny-all', async () => {
  let checks = 0;
  const pending = harness({indexes:async () => { checks += 1; return {ready:false, clean:true}; }});
  await assert.rejects(pending.run, {code:'INDEX_READINESS_PENDING'});
  assert.equal(checks, maxWaits + 2); // The last call captures a read-only inventory after stopping.
  assert.deepEqual(pending.trace, ['tripMeta', 'recoveryJournal']);
  assert.equal(pending.receipt.rollback.verified, true);
  let at = now;
  const expiring = harness({inspect:async () => { at = Date.parse(windowUtc.end); return observed; }}, () => at);
  await assert.rejects(expiring.run, {code:'INSUFFICIENT_APPROVED_TIME'});
  assert.deepEqual(expiring.trace, []);
});

test('Gate A rolls back to the verified deny-all release once on failed security verification', async () => {
  const {trace, receipt, run} = harness({verify:async () => { throw new Error('unexpected access'); }});
  await assert.rejects(run, /unexpected access/);
  assert.deepEqual(trace, ['tripMeta', 'recoveryJournal', 'ruleset', 'publish', 'rollback']);
  assert.equal(receipt.rollback.verified, true);
});

test('Gate A restores deny-all after an ambiguous publish response without retrying the candidate', async () => {
  const updates = [];
  const {receipt, run} = harness({setRelease:async name => {
    updates.push(name);
    if (name !== priorRules.ruleset) throw new Error('response lost');
  }});
  await assert.rejects(run, /response lost/);
  assert.equal(updates.length, 2);
  assert.equal(updates[1], priorRules.ruleset);
  assert.equal(receipt.rollback.verified, true);
});
