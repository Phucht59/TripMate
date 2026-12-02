import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from '../b13c/pilot.mjs';
import { requireCheck } from '../b13d/gate-a.mjs';
import { approvalTemplate, datasetHash, validateApprovalEnvelope } from '../b13e/gate-b.mjs';
import { envelope, proposedDeltas } from '../b13e/accounting.mjs';
import { operatorControlCaps } from '../b13f/operator-adapter.mjs';

export const exceptionPolicy = 'bounded-pilot-exception/v1';
export const standalonePolicy = 'bounded-r1-rest-evidence/v2';
export const fullFlutter = 'R1_R5';
export const diagnosticFlutter = 'R1_DIAGNOSTIC_ONLY';
export const diagnosticCaps = Object.freeze({requests:80,reads:650,writes:0,deletes:0,
  responseBytes:2 * 1024 ** 2,seconds:120});
const r1FlutterActions = new Set(['seed','open-admission','flutter-smoke','close-admission','cleanup']);
export function requireFlutterAction(approval, phase, action) {
  requireCheck(phase !== 'flutter' || approval.flutterScenario !== diagnosticFlutter || r1FlutterActions.has(action),
    'B13G_R1_DIAGNOSTIC_OPERATOR_CHECKPOINT_DENIED');
}
const schema = 'tripmate.b13g.gate-b.bounded-pilot/v1';
const standaloneSchema = 'tripmate.b13g.gate-b.standalone-r1/v2';
const acknowledgement = Object.freeze({measurement:'INCOMPLETE', historicalHeadroom:'UNVERIFIED',
  billedOutbound:'UNVERIFIED', writes:'NO_SAMPLES', storage:'NO_SAMPLES', missingSamplesMeanZero:false,
  risks:['QUOTA_EXHAUSTION','SERVICE_INTERRUPTION','CLEANUP_DELAY'],
  scope:'ONE_SYNTHETIC_PILOT_REST_THEN_FLUTTER', production:false, billingEnabled:false,
  stop:['DRIFT','UNREVIEWED_PROTOCOL','BUDGET','QUOTA','EXPIRED','UNKNOWN_MUTATION'],
  rollback:'CLOSE_AND_VERIFY_WITHIN_RESERVED_WINDOW_OR_ESCALATE_FOR_SEPARATE_DENY_ALL_APPROVAL'});

export const resourceEnvelope = Object.freeze({channels:envelope, aggregate:proposedDeltas,
  responseBodyCapBytes:Object.values(envelope).filter(value => value?.responseBytes)
    .reduce((sum, value) => sum + value.responseBytes, 0),
  storageClassification:'MODEL_RESERVE', outboundClassification:'PROPOSED_NOT_BILLED_BOUND',
  additionalControlRequests:operatorControlCaps});
export function resourceEnvelopeFor(scenario,standaloneR1 = false) {
  if (scenario === fullFlutter && !standaloneR1) return resourceEnvelope;
  requireCheck(scenario === diagnosticFlutter,'B13G_FLUTTER_SCENARIO_UNREVIEWED');
  const {rest,...otherChannels} = envelope;
  const restReads = standaloneR1 ? rest.reads : 0;
  const restWrites = standaloneR1 ? rest.writes : 0;
  const restBytes = standaloneR1 ? rest.responseBytes : 0;
  return {...resourceEnvelope, channels:{...(standaloneR1 ? otherChannels : envelope),flutter:diagnosticCaps},
    aggregate:{...proposedDeltas,readsPerDay:proposedDeltas.readsPerDay-envelope.flutter.reads+diagnosticCaps.reads-restReads,
      writesPerDay:proposedDeltas.writesPerDay-envelope.flutter.writes-restWrites},
    responseBodyCapBytes:resourceEnvelope.responseBodyCapBytes-envelope.flutter.responseBytes+diagnosticCaps.responseBytes-restBytes};
}
export const operatorPrincipal = email => sha256(`firebase-operator:${email.trim().toLowerCase()}`);
export const utcStamp = text => typeof text === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(text) &&
  Number.isFinite(Date.parse(text)) && new Date(text).toISOString().replace('.000Z','Z') === text ? Date.parse(text) : NaN;

export function boundedTemplate({day = null, commit = null, operatorSha256 = null, webOptionsSha256 = null,
  flutterBuildSha256 = null, controlsSha256 = null, evidenceSha256 = null, flutterScenario = fullFlutter,
  standaloneR1 = false, restEvidenceSha256 = null} = {}) {
  return {...approvalTemplate(), schema:standaloneR1 ? standaloneSchema : schema,
    approvedPolicy:standaloneR1 ? standalonePolicy : exceptionPolicy, day, reviewedCommit:commit,
    operatorPrincipalSha256:operatorSha256, webOptionsSha256, flutterBuildSha256, controlsSha256, evidenceSha256,
    datasetSha256:day ? datasetHash(day) : null, flutterScenario,
    resourceEnvelopeSha256:sha256(JSON.stringify(resourceEnvelopeFor(flutterScenario,standaloneR1))),
    decision:'PENDING_OWNER_APPROVAL', approvedAtUtc:null, acceptedException:exceptionTerms(flutterScenario,standaloneR1),
    ...(standaloneR1 ? {restEvidenceSha256,windowUtc:{start:null,flutterExpiry:null,cleanupBy:null}} : {})};
}

export function exceptionTerms(scenario = fullFlutter,standaloneR1 = false) {
  const terms = structuredClone(acknowledgement);
  if (scenario === diagnosticFlutter) terms.scope = 'ONE_SYNTHETIC_PILOT_REST_THEN_FLUTTER_R1_DIAGNOSTIC';
  if (standaloneR1) terms.scope = 'ONE_SYNTHETIC_FLUTTER_R1_WITH_VERIFIED_REST_EVIDENCE';
  return terms;
}

export function validateBoundedPilot(input) {
  const {approval, evidence, restEvidence, now = Date.now()} = input;
  const standaloneR1 = approval?.approvedPolicy === standalonePolicy;
  requireCheck(approval?.schema === (standaloneR1 ? standaloneSchema : schema) &&
    approval.approvedPolicy === (standaloneR1 ? standalonePolicy : exceptionPolicy) &&
    isDeepStrictEqual(Object.keys(approval).sort(), Object.keys(boundedTemplate({
      standaloneR1,flutterScenario:standaloneR1 ? diagnosticFlutter : fullFlutter})).sort()) &&
    approval.decision === 'OWNER_APPROVED_ONE_PILOT', 'B13G_OWNER_APPROVAL_REQUIRED');
  const resources = resourceEnvelopeFor(approval.flutterScenario,standaloneR1);
  requireCheck(isDeepStrictEqual(approval.acceptedException,exceptionTerms(approval.flutterScenario,standaloneR1)) &&
    approval.resourceEnvelopeSha256 === sha256(JSON.stringify(resources)), 'B13G_EXCEPTION_TERMS_MISMATCH');
  if (standaloneR1) {
    requireCheck(restEvidence?.result === 'VERIFIED_REST_R1_R5' &&
      restEvidence.day === approval.day && restEvidence.datasetSha256 === approval.datasetSha256 &&
      restEvidence.webOptionsSha256 === input.webOptionsSha256 &&
      /^[0-9a-f]{64}$/.test(restEvidence.historicalFlutterBuildSha256 ?? '') &&
      isDeepStrictEqual(restEvidence.target,approval.target) && isDeepStrictEqual(restEvidence.rules,approval.deployedRules) &&
      isDeepStrictEqual(restEvidence.indexes,approval.readyIndexes) && isDeepStrictEqual(restEvidence.artifactHashes,input.artifactHashes) &&
      approval.restEvidenceSha256 === sha256(JSON.stringify(restEvidence)), 'B13G_STANDALONE_REST_EVIDENCE_REQUIRED');
  } else if (approval.flutterScenario === diagnosticFlutter) {
    requireCheck(utcStamp(approval.windowUtc?.flutterExpiry) - utcStamp(approval.windowUtc?.resetBy) <= 300000,
      'B13G_DIAGNOSTIC_WINDOW_TOO_LONG');
  }
  const approvedAt = utcStamp(approval.approvedAtUtc);
  const start = utcStamp(approval.windowUtc?.start);
  requireCheck(Number.isFinite(approvedAt) && approvedAt < start && start - approvedAt <= 24 * 3_600_000 &&
    /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(approval.runId ?? ''), 'B13G_APPROVAL_WINDOW_MISMATCH');
  requireCheck(/^[0-9a-f]{40}$/.test(input.commit ?? '') && input.commit === approval.reviewedCommit &&
    /^[0-9a-f]{64}$/.test(input.operatorSha256 ?? '') && input.operatorSha256 === approval.operatorPrincipalSha256,
  'B13G_COMMIT_OR_OPERATOR_MISMATCH');
  requireCheck(evidence?.measurement === 'INCOMPLETE' && evidence.historicalHeadroom === 'UNVERIFIED' &&
    evidence.billedOutbound === 'UNVERIFIED' && evidence.writes === 'NO_SAMPLES' && evidence.storage === 'NO_SAMPLES' &&
    evidence.outboundBytes === null && approval.evidenceSha256 === sha256(JSON.stringify(evidence)), 'B13G_EVIDENCE_MISMATCH');
  const legacy = approvalTemplate();
  const core = Object.fromEntries(Object.keys(legacy).map(key => [key,approval[key]]));
  return validateApprovalEnvelope({...input, now, standaloneR1,
    approval:{...core, schema:legacy.schema, approvedPolicy:legacy.approvedPolicy}});
}

export function requirePhasePredecessor(grant,phase,journal) {
  requireCheck(phase !== 'flutter' || grant.standaloneR1 || journal.rest?.launch?.result === 'PHASE_VERIFIED',
    'B13G_REST_PHASE_NOT_VERIFIED');
}

export async function flutterArtifact(directory) {
  const files = new Map();
  async function visit(here, prefix = '') {
    for (const entry of await readdir(here, {withFileTypes:true})) {
      const path = prefix + entry.name;
      requireCheck(/^[a-zA-Z0-9._/-]+$/.test(path) && !entry.isSymbolicLink(), 'B13G_BUILD_PATH_UNREVIEWED');
      if (entry.isDirectory()) await visit(join(here,entry.name),path + '/');
      else {
        requireCheck(entry.isFile(), 'B13G_BUILD_PATH_UNREVIEWED');
        const content = await readFile(join(here,entry.name));
        files.set('/' + path,content);
      }
    }
  }
  await visit(directory);
  const index = files.get('/index.html');
  requireCheck(index && files.has('/main.dart.js') && index.toString().includes(
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com;") &&
    !index.toString().includes('127.0.0.1:8080'), 'B13G_BUILD_CSP_MISMATCH');
  files.set('/',index);
  const hash = createHash('sha256');
  for (const key of [...files.keys()].filter(path => path !== '/').sort()) hash.update(`${key}\0${sha256(files.get(key))}\n`);
  return {files, hash:hash.digest('hex')};
}
