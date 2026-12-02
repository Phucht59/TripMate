import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from '../b13c/pilot.mjs';
import { GateError, requireCheck, target } from '../b13d/gate-a.mjs';
import { datasetHash, deployed, indexNames } from '../b13e/gate-b.mjs';

const runId = 'b13g-r1-20261202T044242Z-2dae64';
const commit = '19d1ba05a52000ac49fb9ce41ce6d2d59af49558';
const root = '.local/b13g-runs/' + runId;
const receipts = [
  ['approval','.local/b13g-confirm-'+runId+'/owner-approved.json','9f47127422b494a7dba43914e1f4f89d648e5cad2ed8ee21a2fcec623b4bcb0b'],
  ['journal',root+'/operator-journal.json','87931aaee2fe7c881bd82fb23f7fe6c820e96e30562c73a45f03f04781db5bdb'],
  ['phase',root+'/rest/phase-receipt.json','8b3e2b774009aa41c02da8b60aac96a2433dd8db7a4d45cb71fbda8095055734'],
  ['smoke',root+'/rest/rest-smoke.json','9fe0e23758930208055d6e88eab278c506f317b6e3a77fdfe3b8471f32ac75da'],
  ['postflight',root+'/postflight.json','abc6ff049cd61c970a439d3cfb1bbb7ce6bff03c33b865ee2850dea12be6d8c2'],
];
const restSources = {
  'firebase/b13e/rest.mjs':'21136b60e67fa93973cf4779a9cfc0c58622667d196fd7a1b1101fcd655769c7',
  'firebase/b13e/accounting.mjs':'10e107646d6c0642ea0b645d7bbc5b098f82bcb2f6982dc3e6fb84bdf67e5179',
};

export async function reviewedRestEvidence({day, artifactHashes, webOptionsSha256, flutterBuildSha256}) {
  const verified = async (file,digest) => {
    const data = await readFile(file).catch(() => { throw new GateError('B13G_STANDALONE_REST_EVIDENCE_MISSING'); });
    requireCheck(sha256(data) === digest,'B13G_STANDALONE_REST_EVIDENCE_DRIFT');
    return data;
  };
  const [values] = await Promise.all([
    Promise.all(receipts.map(async ([name,file,digest])=>[name,JSON.parse(await verified(file,digest))])),
    ...Object.entries(restSources).map(([file,digest])=>verified(file,digest)),
  ]);
  const {approval,journal,phase,smoke,postflight} = Object.fromEntries(values);
  requireCheck(approval.runId === runId && approval.reviewedCommit === commit && approval.day === day &&
    approval.datasetSha256 === datasetHash(day) && approval.decision === 'OWNER_APPROVED_ONE_PILOT' &&
    approval.approvalScopes['rest-smoke'] === true && journal.authorization.approvalHash === sha256(JSON.stringify(approval)) &&
    approval.webOptionsSha256 === webOptionsSha256 && approval.flutterBuildSha256 === flutterBuildSha256 &&
    isDeepStrictEqual(approval.artifactHashes,artifactHashes) && isDeepStrictEqual(approval.target,target) &&
    isDeepStrictEqual(approval.deployedRules,deployed) && isDeepStrictEqual(approval.readyIndexes,indexNames),
  'B13G_STANDALONE_REST_ARTIFACT_DRIFT');
  const checkedIndexes = journal.preflight.indexes.composite;
  requireCheck(isDeepStrictEqual(journal.preflight.target,target) && isDeepStrictEqual(journal.preflight.rules,deployed) &&
    journal.preflight.indexes.ready === true && checkedIndexes.every(row=>row.state === 'READY') &&
    isDeepStrictEqual(checkedIndexes.map(row=>row.name).sort(),[...indexNames].sort()) &&
    journal.rest.launch.result === 'PHASE_VERIFIED' && journal.rest['rest-smoke'].verified && journal.rest.cleanup.verified &&
    phase.runId === runId && phase.commit === commit && phase.result === 'PHASE_VERIFIED' &&
    phase.cleanup === 'EMPTY_AND_MARKER_ABSENT_VERIFIED' && smoke.protocol === 'REST' && smoke.passed === true &&
    isDeepStrictEqual(smoke.stages.flatMap(row=>row.revision === undefined ? [] : [row.revision]),[1,2,3,4,5]) &&
    smoke.stages.at(-1)?.check === 'Admission closed, subsequent reads denied' &&
    postflight.runId === runId && postflight.commit === commit && postflight.project === target.project &&
    postflight.result === 'EMPTY_CLOSED_BILLING_DISABLED' && postflight.admissionAbsent === true &&
    postflight.billingEnabled === false && postflight.billingLinked === false &&
    postflight.inventory.allDescendantsChecked === true && postflight.inventory.anyDocument === false && postflight.inventory.rootCount === 0,
  'B13G_STANDALONE_REST_RESULT_UNVERIFIED');
  return {result:'VERIFIED_REST_R1_R5',runId,commit,day,datasetSha256:approval.datasetSha256,
    target,rules:deployed,indexes:indexNames,artifactHashes,webOptionsSha256, flutterBuildSha256,
    receipts:Object.fromEntries(receipts.map(([name,file,sha256])=>[name,{file,sha256}])), restSources};
}
