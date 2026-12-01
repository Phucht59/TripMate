import { isDeepStrictEqual } from 'node:util';
import { readFileSync } from 'node:fs';
import { database, limits, project, projectNumber, sha256 } from '../b13c/pilot.mjs';

export const webAppId = '1:250622662177:web:2018aaed388e80f719f560';
export const configPath = 'firebase/b13c/firebase.json';
export const contract = 'tripmate.b13d.gate-a.configuration/v1';
export const scopes = ['create-pilot-indexes', 'publish-pilot-rules', 'rollback-deny-all'];
export const reviewedHashes = Object.freeze({
  'firestore.rules':'b3da66de802da666afff558b01d02db71e892f138bd2964c2dc3d552903f01ba',
  'firestore.indexes.json':'7ed45ad4ecc128eb45a5a9f25896764d185b1174d8d76f10a7ca6752edcb119c',
  'deny-all.rules':'0ac74054628e6fd0739dab385c6745cd905eb242c371723bb09a5e00acf9b8d0',
  'firebase.json':'e817f89d2f9776ba460ec062be7d40f827b8f910d740cff2522b72232f1cdf5a',
  'pilot.mjs':'9934a2dfe5216814a300c4a44f4a55d8435a6f7a5092607088ce8fafccd4fc03',
  'smoke.mjs':'ef1c551c6fbdf84bec06ee9f9fec9e22ff1ae65ac8a902cd2ece4b70939461c4',
});
export const target = Object.freeze({project, projectNumber, database, webAppId, region:'nam5'});
export const priorRules = Object.freeze({
  ruleset:`projects/${project}/rulesets/5af015e5-3d81-470a-a0e0-648210e7cb53`,
  sha256:'9a6fe3cda8d23280080d76da68354ec2652026b0341c0dfa0ad79deb9601704b',
});
export const releaseName = `projects/${project}/releases/cloud.firestore`;
export const maxWaits = 24;
const rollbackReserveMs = 90_000;
const windowPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const approvalKeys = ['schema', 'ownerReference', 'plan', 'target', 'config', 'artifactHashes', 'scopes', 'windowUtc'];

export function requireCheck(condition, code) {
  if (!condition) throw new GateError(code);
}

export class GateError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export function validateApproval(approval, actualHashes, now, action = 'deploy') {
  requireCheck(action === 'deploy', 'ACTION_OUTSIDE_GATE_A');
  requireCheck(approval && approval.schema === contract, 'GATE_A_APPROVAL_REQUIRED');
  requireCheck(isDeepStrictEqual(Object.keys(approval).sort(), [...approvalKeys].sort()) &&
    typeof approval.ownerReference === 'string' && /^[A-Za-z0-9._-]{1,80}$/.test(approval.ownerReference) &&
    approval.plan === 'Spark' && isDeepStrictEqual(approval.scopes, scopes), 'APPROVAL_SCOPE_MISMATCH');
  requireCheck(isDeepStrictEqual(approval.target, target) && approval.config === configPath, 'APPROVAL_TARGET_MISMATCH');
  requireCheck(isDeepStrictEqual(actualHashes, reviewedHashes) &&
    isDeepStrictEqual(approval.artifactHashes, actualHashes), 'ARTIFACT_HASH_MISMATCH');
  const {start, end} = approval.windowUtc ?? {};
  const startMs = Date.parse(start), endMs = Date.parse(end);
  requireCheck(windowPattern.test(start) && windowPattern.test(end) &&
    Number.isFinite(startMs) && Number.isFinite(endMs) &&
    new Date(startMs).toISOString().replace('.000Z', 'Z') === start &&
    new Date(endMs).toISOString().replace('.000Z', 'Z') === end &&
    isDeepStrictEqual(approval.windowUtc, {start, end}) && endMs - startMs <= 3_600_000 &&
    startMs <= now && now < endMs, 'APPROVAL_WINDOW_INVALID_OR_EXPIRED');
  return endMs;
}

export function loadArtifacts() {
  const files = Object.fromEntries(Object.keys(reviewedHashes).map(name =>
    [name, readFileSync(new URL(`../b13c/${name}`, import.meta.url))]));
  const hashes = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, sha256(bytes)]));
  requireCheck(isDeepStrictEqual(hashes, reviewedHashes), 'ARTIFACT_HASH_MISMATCH');
  const config = JSON.parse(files['firebase.json']);
  requireCheck(isDeepStrictEqual(config, {firestore:{rules:'firestore.rules', indexes:'firestore.indexes.json'}}),
    'CONFIG_SCOPE_MISMATCH');
  const {indexes, fieldOverrides} = JSON.parse(files[config.firestore.indexes]);
  requireCheck(indexes.length === 2 && fieldOverrides.length === 0, 'INDEX_SCOPE_MISMATCH');
  const source = files[config.firestore.rules].toString('utf8');
  const runtime = readFileSync(new URL('../../app/lib/main_cloud.dart', import.meta.url), 'utf8');
  requireCheck(runtime.includes('const ReviewedSandbox? _admittedSandbox = null;'), 'LOCAL_ADMISSION_NOT_CLOSED');
  return {hashes, indexes, source};
}

export const inventoryQuery = Object.freeze({structuredQuery:{
  from:[{allDescendants:true}], select:{fields:[{fieldPath:'__name__'}]}, limit:1,
}});

export function inventoryStatus(rows, root) {
  const validRow = rows => Array.isArray(rows) && rows.length === 1 && typeof rows[0]?.readTime === 'string';
  return {
    method:'runQuery allDescendants without collectionId; __name__ only; limit 1',
    allDescendantsChecked:validRow(rows), anyDocument:validRow(rows) ? Boolean(rows[0].document) : null,
    rootCount:Array.isArray(root.collectionIds ?? []) ? (root.collectionIds ?? []).length : null,
    rootHasMore:Boolean(root.nextPageToken),
  };
}

export function d09Measurement(resume) {
  const readings = resume.monitoringEvidence;
  requireCheck(resume.project === project && isDeepStrictEqual(resume.d09Limits, limits), 'D09_EVIDENCE_MISMATCH');
  for (const row of [readings.dailyWrites, readings.storage]) {
    requireCheck(row.status === 'NO_SAMPLES' && row.samples === 0 && row.observedAggregate === null,
      'D09_NO_SAMPLES_CHANGED');
  }
  requireCheck(readings.monthlyBilledOutboundBytes === null, 'D09_OUTBOUND_EVIDENCE_MISMATCH');
  const fields = ['type', 'start', 'end', 'unit', 'kind', 'scope', 'samples', 'status', 'observedAggregate'];
  const metrics = ['dailyReads', 'dailyWrites', 'dailyDeletes', 'storage'].map(key => [key,
    Object.fromEntries(fields.map(field => [field, readings[key][field]]))]);
  return {status:'INCOMPLETE', limits, ...Object.fromEntries(metrics), billedOutboundBytesPerMonth:null};
}

export function checkImpact(impact, indexPhase) {
  requireCheck(isDeepStrictEqual(impact.target, target), 'LIVE_PROJECT_MISMATCH');
  requireCheck(impact.billing.projectMatches === true && impact.billing.enabled === false &&
    impact.billing.linked === false, 'BILLING_NOT_UNLINKED');
  requireCheck(impact.databaseIsolated && impact.apisEnabled && impact.iamMatches && impact.noLiveApps,
    'PROJECT_ISOLATION_UNVERIFIED');
  const {allDescendantsChecked, anyDocument, rootCount, rootHasMore} = impact.inventory;
  requireCheck(allDescendantsChecked === true && anyDocument === false && rootCount === 0 && rootHasMore === false,
    'INVENTORY_UNSUITABLE');
  requireCheck(impact.indexes[indexPhase] === true && impact.indexes.fieldOverrides === 0, 'INDEX_INVENTORY_UNSUITABLE');
  requireCheck(isDeepStrictEqual(impact.rules, {...priorRules, name:releaseName}) &&
    impact.rulesCompiles && impact.admissionAbsent && impact.anonymousDenied, 'CLOSED_START_UNVERIFIED');
}

export async function deployConfiguration({approval, bundle, remote, receipt, journal, now = Date.now}) {
  const expires = validateApproval(approval, bundle.hashes, now());
  const start = Date.parse(approval.windowUtc.start);
  const inside = (reserve = rollbackReserveMs) => {
    const at = now();
    requireCheck(start <= at && at + reserve < expires, 'INSUFFICIENT_APPROVED_TIME');
  };
  async function mutate(label, call, reserve) {
    inside(reserve);
    receipt.mutations.push({label, atUtc:new Date(now()).toISOString(), result:'REQUESTING'});
    const event = receipt.mutations.at(-1);
    await journal();
    inside(reserve);
    const response = await call();
    event.result = 'ACKNOWLEDGED';
    const resource = typeof response === 'string' ? response : response?.name;
    if (typeof resource === 'string' && resource.startsWith(`projects/${project}/`)) event.resource = resource;
    await journal();
    return response;
  }

  let activationAttempted = false;
  let candidate;
  try {
    inside();
    receipt.before = await remote.inspect();
    checkImpact(receipt.before, 'empty');
    for (const index of bundle.indexes) {
      await mutate(`create-index:${index.collectionGroup}`, () => remote.createIndex(index));
    }
    let indexes;
    for (let attempt = 0; attempt <= maxWaits; attempt += 1) {
      inside();
      indexes = await remote.indexes();
      receipt.indexes = indexes;
      requireCheck(indexes.clean, 'UNEXPECTED_INDEX_STATE');
      if (indexes.ready) break;
      if (attempt < maxWaits) await remote.wait();
    }
    requireCheck(indexes.ready, 'INDEX_READINESS_PENDING');
    receipt.preActivation = await remote.inspect();
    checkImpact(receipt.preActivation, 'ready');
    candidate = await mutate('create-reviewed-ruleset', () => remote.createRuleset());
    requireCheck(isRulesetName(candidate) && await remote.rulesetHash(candidate) === bundle.hashes['firestore.rules'],
      'CANDIDATE_RULES_HASH_MISMATCH');
    await remote.assertRelease(priorRules.ruleset, priorRules.sha256);
    requireCheck(await remote.billingUnlinked(), 'BILLING_NOT_UNLINKED');
    await mutate('publish-reviewed-rules', () => {
      activationAttempted = true;
      return remote.setRelease(candidate);
    });
    receipt.after = await remote.verify(candidate);
    receipt.result = 'CONFIG_DEPLOYED_ADMISSION_CLOSED';
  } catch (error) {
    receipt.result = 'GATE_A_STOPPED';
    receipt.blocker = error instanceof GateError ? error.code : 'UNVERIFIED_REMOTE_FAILURE';
    if (receipt.mutations.length) {
      try {
        if (activationAttempted) {
          const active = await remote.release();
          requireCheck(active.ruleset === candidate || active.ruleset === priorRules.ruleset, 'CONCURRENT_RELEASE_CHANGE');
          await mutate('rollback-deny-all', () => remote.setRelease(priorRules.ruleset), 15_000);
        }
        receipt.rollback = await remote.verifyDenyAll();
      } catch (rollbackError) {
        receipt.rollback = {verified:false,
          blocker:rollbackError instanceof GateError ? rollbackError.code : 'UNVERIFIED_ROLLBACK_FAILURE'};
      }
      try { receipt.indexes = await remote.indexes(); }
      catch { receipt.indexStateUnverified = true; }
    }
    throw error;
  }
}

export const isRulesetName = value => typeof value === 'string' &&
  new RegExp(`^projects/${project}/rulesets/[a-f0-9-]+$`).test(value);
