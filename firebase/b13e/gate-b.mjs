import { isDeepStrictEqual } from 'node:util';
import { accounts, dataset, fields, limits, projectNumber, review, sha256, paths } from '../b13c/pilot.mjs';
import { releaseName, requireCheck, reviewedHashes, target, webAppId } from '../b13d/gate-a.mjs';
import { envelope, proposedDeltas } from './accounting.mjs';

export const schema = 'tripmate.b13e.gate-b.live/v1';
export const policy = 'verified-d09-headroom/v1';
export const deployed = Object.freeze({
  name:releaseName, ruleset:`projects/${target.project}/rulesets/e85fada7-1d2f-443e-aba6-8e7347ee0c5b`,
  sha256:reviewedHashes['firestore.rules'],
});
export const indexNames = Object.freeze([
  `${target.database}/collectionGroups/tripMeta/indexes/CICAgOjXh4EK`,
  `${target.database}/collectionGroups/recoveryJournal/indexes/CICAgJiUpoMK`,
]);
export const scopes = Object.freeze(['seed', 'activate-membership', 'open-admission', 'rest-smoke', 'flutter-smoke',
  'revoke', 'remove-projection', 'restore-stale-projection', 'close-admission', 'cleanup']);
const roles = Object.fromEntries(Object.entries(accounts).map(([role, identity]) => [role, identity.uid]));
const hashPattern = /^[0-9a-f]{64}$/;
const reference = /^[A-Za-z0-9._-]{1,80}$/;
const windowKeys = ['start', 'restExpiry', 'resetBy', 'flutterExpiry', 'cleanupBy'];
const standaloneWindowKeys = ['start','flutterExpiry','cleanupBy'];
const r1Actions = ['seed','activate-membership','open-admission','flutter-smoke','close-admission','cleanup'];
const standaloneModes = Object.freeze({
  R1_DIAGNOSTIC_ONLY:{actions:r1Actions, milliseconds:300_000},
  R2_R5:{actions:[...r1Actions,'revoke','remove-projection','restore-stale-projection'], milliseconds:900_000},
});
export function standaloneApprovalScopes(scenario) {
  requireCheck(Object.hasOwn(standaloneModes,scenario),'OUTSIDE_GATE_B_SCOPE');
  return Object.fromEntries(scopes.map(action => [action,standaloneModes[scenario].actions.includes(action)]));
}
const utc = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) return NaN;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().replace('.000Z', 'Z') === value ? date.valueOf() : NaN;
};
const pacificDay = instant => new Intl.DateTimeFormat('en-CA', {timeZone:'America/Los_Angeles',
  year:'numeric', month:'2-digit', day:'2-digit'}).format(instant);
const iso = instant => new Date(instant).toISOString();
export const datasetHash = day => sha256(JSON.stringify(fields(dataset(day).documents)));
export const envelopeHash = sha256(JSON.stringify(envelope));

export function approvalTemplate() {
  return {schema, ownerReference:null, runId:null, operatorReference:null, day:null, plan:'Spark', target,
    approvalScopes:Object.fromEntries(scopes.map(scope => [scope,false])), approvedPolicy:policy,
    syntheticUids:roles, review, artifactHashes:reviewedHashes, datasetSha256:null, envelopeSha256:envelopeHash,
    deployedRules:deployed, readyIndexes:indexNames, webOptionsSha256:null, flutterBuildSha256:null,
    controlsSha256:null, evidenceSha256:null, windowUtc:Object.fromEntries(windowKeys.map(key => [key,null]))};
}

export function checkWebOptions(web) {
  requireCheck(web?.projectId === target.project && web.appId === webAppId &&
    String(web.messagingSenderId) === projectNumber && /^[A-Za-z0-9_-]{30,80}$/.test(web.apiKey ?? ''),
  'LIVE_WEB_OPTIONS_MISMATCH');
}

export function checkDeployment(snapshot, {empty = true} = {}) {
  requireCheck(isDeepStrictEqual(snapshot.target, target) && snapshot.databaseIsolated === true &&
    snapshot.apisEnabled === true, 'LIVE_PROJECT_MISMATCH');
  requireCheck(isDeepStrictEqual(snapshot.rules, deployed) && snapshot.rulesCompiles === true, 'DEPLOYED_RULES_DRIFT');
  requireCheck(snapshot.indexes?.ready === true && snapshot.indexes.fieldOverrides === 0 &&
    isDeepStrictEqual(snapshot.indexes.composite.map(row => row.name).sort(), [...indexNames].sort()) &&
    snapshot.indexes.composite.every(row => row.state === 'READY'), 'DEPLOYED_INDEX_DRIFT');
  requireCheck(snapshot.billing?.enabled === false && snapshot.billing.linked === false &&
    snapshot.billing.projectMatches === true, 'BILLING_NOT_UNLINKED');
  requireCheck(snapshot.iamMatches === true && snapshot.apps?.matches === true && snapshot.apps.authMatches === true &&
    snapshot.apps.syntheticAccounts === 3 && snapshot.webOptionsVerified === true, 'IAM_OR_SYNTHETIC_IDENTITY_DRIFT');
  if (empty) {
    const inv = snapshot.inventory;
    requireCheck(inv?.allDescendantsChecked === true && inv.anyDocument === false && inv.rootCount === 0 &&
      inv.rootHasMore === false && snapshot.admissionAbsent === true && snapshot.anonymousDenied === true,
    'CLEAN_INVENTORY_UNVERIFIED');
  }
}

export function checkD09(evidence, window, now) {
  requireCheck(evidence?.policy === policy && isDeepStrictEqual(evidence.target, target) &&
    utc(evidence.controlledFrom) <= window.start && utc(evidence.controlledThrough) >= window.cleanupBy &&
    evidence.operatorAndClientCapsVerified === true && evidence.billedOutboundBoundVerified === true,
  'D09_COMPLETE_EVIDENCE_REQUIRED');
  for (const [metric, limit] of Object.entries(limits)) {
    const row = evidence.metrics?.[metric];
    const periodStart = utc(row?.periodStart), periodEnd = utc(row?.periodEnd), cutoff = utc(row?.closedThrough);
    requireCheck([periodStart, periodEnd, cutoff].every(Number.isFinite), 'D09_HEADROOM_UNVERIFIED');
    const daily = metric.endsWith('PerDay');
    const dailyPeriod = !daily || (pacificDay(periodStart) === pacificDay(window.start) &&
      pacificDay(periodStart - 1) !== pacificDay(periodStart) && pacificDay(periodEnd - 1) === pacificDay(periodStart) &&
      pacificDay(periodEnd) !== pacificDay(periodStart));
    requireCheck(row.status === 'PROVEN_UPPER_BOUND' && ['provider-complete', 'exclusive-complete-ledger'].includes(row.source) &&
      reference.test(row.sourceReference ?? '') && row.unit === (metric.includes('Bytes') ? 'bytes' : 'operations') &&
      periodStart <= window.start && window.cleanupBy < periodEnd &&
      cutoff >= window.start && cutoff <= now && cutoff >= now - 10 * 60_000 && dailyPeriod &&
      Number.isSafeInteger(row.upperBound) && row.upperBound >= 0 &&
      row.upperBound + proposedDeltas[metric] <= limit, 'D09_HEADROOM_UNVERIFIED');
  }
}

export function validateApprovalEnvelope({approval, snapshot, webOptionsSha256, artifactHashes, flutterBuildSha256,
  controlsSha256, now = Date.now(), standaloneFlutter}) {
  requireCheck(approval?.schema === schema && exactApprovalKeys(approval) &&
    [approval.ownerReference, approval.operatorReference, approval.runId].every(id => reference.test(id ?? '')),
  'GATE_B_APPROVAL_REQUIRED');
  const expectedScopes = standaloneFlutter ? standaloneApprovalScopes(standaloneFlutter) :
    Object.fromEntries(scopes.map(scope => [scope,true]));
  requireCheck(isDeepStrictEqual(approval.approvalScopes,expectedScopes) &&
    approval.approvedPolicy === policy, 'GATE_B_SCOPE_OR_POLICY_MISMATCH');
  requireCheck(isDeepStrictEqual(approval.target, target) && approval.plan === 'Spark' && approval.review === review &&
    isDeepStrictEqual(approval.syntheticUids, roles) && isDeepStrictEqual(approval.deployedRules, deployed) &&
    isDeepStrictEqual(approval.readyIndexes, indexNames), 'GATE_B_TARGET_MISMATCH');
  requireCheck(isDeepStrictEqual(approval.artifactHashes, reviewedHashes) &&
    isDeepStrictEqual(artifactHashes, reviewedHashes) && approval.envelopeSha256 === envelopeHash &&
    hashPattern.test(webOptionsSha256 ?? '') && webOptionsSha256 === approval.webOptionsSha256 &&
    hashPattern.test(flutterBuildSha256 ?? '') && flutterBuildSha256 === approval.flutterBuildSha256 &&
    hashPattern.test(controlsSha256 ?? '') && controlsSha256 === approval.controlsSha256, 'GATE_B_ARTIFACT_DRIFT');
  const keys = standaloneFlutter ? standaloneWindowKeys : windowKeys;
  const window = Object.fromEntries(keys.map(key => [key, utc(approval.windowUtc?.[key])]));
  const {start, restExpiry, resetBy, flutterExpiry, cleanupBy} = window;
  const phaseTimes = standaloneFlutter ? start < flutterExpiry && flutterExpiry-start <= standaloneModes[standaloneFlutter].milliseconds :
    start < restExpiry && restExpiry - start <= 900_000 && resetBy - restExpiry >= 300_000 &&
    resetBy < flutterExpiry && flutterExpiry - resetBy <= 900_000;
  requireCheck(Object.keys(approval.windowUtc ?? {}).length === keys.length &&
    start <= now && now < cleanupBy && cleanupBy - start <= 3_600_000 &&
    phaseTimes && cleanupBy - flutterExpiry >= 600_000 &&
    iso(start).slice(0,10) === approval.day && iso(cleanupBy).slice(0,10) === approval.day &&
    pacificDay(start) === pacificDay(cleanupBy), 'GATE_B_WINDOW_OR_CLEANUP_INVALID');
  requireCheck(approval.datasetSha256 === datasetHash(approval.day), 'GATE_B_DATASET_DRIFT');
  const observed = Date.parse(snapshot.atUtc);
  requireCheck(observed <= now && now - observed < 120_000, 'GATE_B_PREFLIGHT_STALE');
  checkDeployment(snapshot);
  return {window, runId:approval.runId, day:approval.day,...(standaloneFlutter ? {standaloneFlutter} : {})};
}

export function validateApproval(input) {
  const {approval, evidence, now = Date.now()} = input;
  const grant = validateApprovalEnvelope({...input, now, standaloneFlutter:undefined});
  requireCheck(evidence && approval.evidenceSha256 === sha256(JSON.stringify(evidence)), 'GATE_B_EVIDENCE_DRIFT');
  checkD09(evidence, grant.window, now);
  return grant;
}

function exactApprovalKeys(approval) {
  return isDeepStrictEqual(Object.keys(approval).sort(), Object.keys(approvalTemplate()).sort());
}

export function validatePhase(grant, phase, action, now, phaseRecord) {
  requireCheck(['rest','flutter'].includes(phase) && scopes.includes(action), 'OUTSIDE_GATE_B_SCOPE');
  const {standaloneFlutter} = grant;
  if (standaloneFlutter) requireCheck(phase === 'flutter' && standaloneModes[standaloneFlutter]?.actions.includes(action),'OUTSIDE_GATE_B_SCOPE');
  const {start, restExpiry, resetBy, flutterExpiry, cleanupBy} = grant.window;
  const floor = phase === 'rest' || standaloneFlutter ? start : resetBy;
  const expiry = phase === 'rest' ? restExpiry : flutterExpiry;
  const deadline = phase === 'rest' ? resetBy : cleanupBy;
  requireCheck(now >= floor && now < (['close-admission', 'cleanup'].includes(action) ? deadline : expiry),
    'PHASE_OR_CLEANUP_EXPIRED');
  requireCheck(phase === 'rest' || standaloneFlutter || phaseRecord?.restSmokeVerified === true && phaseRecord.restCleanupVerified === true,
    'REST_RESET_REQUIRED');
  requireCheck(!action.endsWith('-smoke') || action === `${phase}-smoke`, 'SMOKE_ORDER_MISMATCH');
  return {expiresAt:new Date(expiry), cleanupBy:new Date(deadline)};
}

export const markerPath = paths.admission;
