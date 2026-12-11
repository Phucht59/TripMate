import { dataset, fields, limits, sha256 } from '../b13c/pilot.mjs';
import { reviewedHashes, target } from '../b13d/gate-a.mjs';
import { approvalTemplate, deployed, indexNames, policy } from '../b13e/gate-b.mjs';

export const day = '2026-12-01';
export const start = Date.parse(`${day}T13:00:01Z`);
export const snapshot = {
  target, atUtc:`${day}T13:00:00Z`, databaseIsolated:true, apisEnabled:true, rules:deployed, rulesCompiles:true,
  indexes:{ready:true, fieldOverrides:0, composite:indexNames.map(name => ({name, state:'READY'}))},
  billing:{enabled:false, linked:false, projectMatches:true}, iamMatches:true, webOptionsVerified:true,
  apps:{matches:true, authMatches:true, syntheticAccounts:3},
  inventory:{allDescendantsChecked:true, anyDocument:false, rootCount:0, rootHasMore:false},
  admissionAbsent:true, anonymousDenied:true,
};
export const digest = 'a'.repeat(64);

// Test authority only. These counters and approval fields are synthetic, including the quota evidence.
export function context() {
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
