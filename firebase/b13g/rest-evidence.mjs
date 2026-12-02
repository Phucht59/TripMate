import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from '../b13c/pilot.mjs';
import { GateError, requireCheck, target } from '../b13d/gate-a.mjs';
import { datasetHash, deployed, indexNames } from '../b13e/gate-b.mjs';
import { diagnosticFlutter, standalonePolicy } from './contract.mjs';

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

async function verified(file,digest,label) {
  const data = await readFile(file).catch(() => { throw new GateError(`${label}_MISSING`); });
  requireCheck(sha256(data) === digest,`${label}_DRIFT`);
  return data;
}

export async function reviewedRestEvidence({day, artifactHashes, webOptionsSha256}) {
  const checked = (file,digest) => verified(file,digest,'B13G_STANDALONE_REST_EVIDENCE');
  const [values] = await Promise.all([
    Promise.all(receipts.map(async ([name,file,digest])=>[name,JSON.parse(await checked(file,digest))])),
    ...Object.entries(restSources).map(([file,digest])=>checked(file,digest)),
  ]);
  const {approval,journal,phase,smoke,postflight} = Object.fromEntries(values);
  requireCheck(approval.runId === runId && approval.reviewedCommit === commit && approval.day === day &&
    approval.datasetSha256 === datasetHash(day) && approval.decision === 'OWNER_APPROVED_ONE_PILOT' &&
    approval.approvalScopes['rest-smoke'] === true && journal.authorization.approvalHash === sha256(JSON.stringify(approval)) &&
    approval.webOptionsSha256 === webOptionsSha256 &&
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
    target,rules:deployed,indexes:indexNames,artifactHashes,webOptionsSha256,
    historicalFlutterBuildSha256:approval.flutterBuildSha256,
    receipts:Object.fromEntries(receipts.map(([name,file,sha256])=>[name,{file,sha256}])), restSources};
}

export async function reviewedFlutterR1Evidence({day, artifactHashes, webOptionsSha256, restEvidenceSha256}) {
  const runId = 'b13g-solo-r1-20261202T0633Z-ee9964';
  const root = '.local/b13g-runs/' + runId;
  const files = [
    ['approval','.local/b13g-confirm-'+runId+'/owner-approved.json','24d72aee5d8987ae98174f793241f9b227ae7196f3032e3a704bb987d2683789'],
    ['browser',root+'/flutter/receipt.json','d2ad9ec7e2d7f58110b50bac303176543b2495d656a9d4fc615e6a49b3dfa5fa'],
    ['phase',root+'/flutter/phase-receipt.json','ccb264c87f61b1bd087674a76ebc41454f73ad8e2103aeca41fc30a1822ede10'],
    ['postflight',root+'/postflight.json','2d8487f3d1e672530e2cb29bef51c14c339f8da0efaae07018f00d090752333d'],
  ];
  const {approval,browser,phase,postflight} = Object.fromEntries(await Promise.all(files.map(async ([key,path,digest]) =>
    [key,JSON.parse(await verified(path,digest,'B13G_LIVE_FLUTTER_R1_EVIDENCE'))])));
  const checkpoints = Array.from({length:12},(_,i)=>'R1.'+String(i+1).padStart(2,'0'));
  requireCheck(approval.runId === runId && approval.day === day && approval.datasetSha256 === datasetHash(day) &&
    approval.approvedPolicy === standalonePolicy && approval.decision === 'OWNER_APPROVED_ONE_PILOT' &&
    approval.approvalScopes['flutter-smoke'] === true && approval.approvalScopes['rest-smoke'] === false &&
    approval.restEvidenceSha256 === restEvidenceSha256 && /^[0-9a-f]{64}$/.test(approval.flutterBuildSha256 ?? '') &&
    approval.webOptionsSha256 === webOptionsSha256 && isDeepStrictEqual(approval.artifactHashes,artifactHashes) &&
    isDeepStrictEqual(approval.target,target) && isDeepStrictEqual(approval.deployedRules,deployed) &&
    isDeepStrictEqual(approval.readyIndexes,indexNames) &&
    browser.target === target.project && browser.result === 'PASS' && browser.scope === diagnosticFlutter &&
    isDeepStrictEqual(browser.diagnostics.checkpoints.map(row=>[row.id,row.result]),checkpoints.map(id=>[id,'PASS'])) &&
    phase.runId === runId && phase.commit === approval.reviewedCommit && phase.restEvidenceSha256 === restEvidenceSha256 &&
    phase.result === 'DIAGNOSTIC_R1_VERIFIED' && phase.cleanup === 'EMPTY_AND_MARKER_ABSENT_VERIFIED' &&
    postflight.runId === runId && postflight.commit === approval.reviewedCommit && postflight.project === target.project &&
    postflight.result === 'EMPTY_CLOSED_BILLING_DISABLED' && postflight.billingEnabled === false &&
    postflight.admissionAbsent === true && postflight.anonymousDenied === true &&
    postflight.inventory.allDescendantsChecked === true && postflight.inventory.anyDocument === false,
  'B13G_LIVE_FLUTTER_R1_RESULT_UNVERIFIED');
  return {result:'VERIFIED_LIVE_FLUTTER_R1',runId,commit:approval.reviewedCommit,day,
    historicalFlutterBuildSha256:approval.flutterBuildSha256,restEvidenceSha256,
    receipts:Object.fromEntries(files.map(([key,file,sha256])=>[key,{file,sha256}]))};
}
