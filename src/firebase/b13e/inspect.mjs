import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { cliSession, cloud } from '../b13d/deploy.mjs';
import { GateError, loadArtifacts, requireCheck, target } from '../b13d/gate-a.mjs';
import { limits, sha256 } from '../b13c/pilot.mjs';
import { envelope, pilotStorage, proposedDeltas } from './accounting.mjs';
import { approvalTemplate, checkDeployment, checkWebOptions } from './gate-b.mjs';

const compactEvidence = 'firebase/b13d/measurement-20261201.json';
const diagnostics = {
  dailyReads:'document/read_ops_count', dailyWrites:'document/write_ops_count',
  dailyDeletes:'document/delete_ops_count', storage:'storage/data_and_index_storage_bytes',
};

async function providerObservations(remote, now) {
  const day = now.toISOString().slice(0,10);
  const dayStart = new Date(`${day}T00:00:00Z`);
  // This is a diagnostic lookback, not a claim about the provider quota-period cutoff.
  const recent = new Date(Math.max(dayStart.valueOf(), now.valueOf() - 6 * 3_600_000));
  const month = new Date(now.valueOf() - 30 * 86_400_000);
  const metric = (type, end) => `metric.type = "firestore.googleapis.com/${type}" AND project = "${target.project}"` +
    ' AND resource.type = "firestore.googleapis.com/Database" AND resource.labels.database_id = "(default)"';
  const diagnosticsRows = await Promise.all(Object.entries(diagnostics).map(async ([key, type]) => {
    const from = (key === 'storage' ? month : recent).toISOString(), until = now.toISOString();
    try {
      const reply = await remote.monitor(metric(type), from, until);
      const points = (reply.timeSeries ?? []).flatMap(series => series.points ?? []);
      const values = points.map(point => Number(point.value.int64Value ?? point.value.doubleValue));
      const complete = !reply.nextPageToken && values.every(Number.isFinite);
      return [key, {type, from, until, samples:points.length,
        status:!complete ? 'INCOMPLETE_RESPONSE' : !values.length ? 'NO_SAMPLES' : 'SAMPLES_OBSERVED',
        value:!complete || !values.length ? null : key === 'storage' ? Math.max(...values) :
          values.reduce((sum, value) => sum + value, 0),
        aggregate:key === 'storage' ? 'sampled maximum bytes' : 'sum of returned DELTA operations'}];
    } catch (error) {
      return [key, {type, from, until, status:'UNVERIFIED', value:null,
        reason:error instanceof GateError ? error.code : 'DIAGNOSTIC_UNVERIFIED'}];
    }
  }));
  return {classification:'PROVIDER_DIAGNOSTICS_NOT_CERTIFIED_PERIOD_TOTALS', ...Object.fromEntries(diagnosticsRows),
    monthlyBilledOutboundBytes:{status:'NO_AUTHORITATIVE_METER', value:null}};
}

async function main() {
  const {values} = parseArgs({options:{output:{type:'string'}, offline:{type:'boolean'}, date:{type:'string'}}});
  requireCheck(/^\.\.\/report\/docs\/evidence\/b13e-[a-zA-Z0-9-]+$/.test(values.output ?? ''), 'NEW_EVIDENCE_DIRECTORY_REQUIRED');
  const lockHash = sha256(await readFile('toolchain.lock.json'));
  requireCheck(lockHash === '6ec4f912d37e9c1ca324de185a1898b968022807648ee905ef29833c73050721', 'TOOLCHAIN_LOCK_DRIFT');
  const bundle = loadArtifacts();
  const now = new Date();
  const day = values.date ?? now.toISOString().slice(0,10);
  const usage = JSON.parse(await readFile(compactEvidence, 'utf8'));
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
  const receipt = {mode:values.offline ? 'OFFLINE' : 'READ_ONLY', target, day, commit:git('rev-parse','HEAD'),
    gitClean:!git('status','--porcelain'), toolchainLockSha256:lockHash, artifactHashes:bundle.hashes,
    result:'PREPARED_OFFLINE', approved:false, gateB:'BLOCKED', cloudMutations:0, incrementalSpendVnd:0,
    measuredUsage:{source:usage.source, observations:usage.monitoringEvidence},
    d09Limits:limits, envelope, proposedDeltas, storageModel:pilotStorage(day, bundle.indexes), history:'INCOMPLETE',
    historicalAcceptanceNotRun:128};
  await mkdir(values.output);
  const store = (name, value) => writeFile(join(values.output, name), JSON.stringify(value, null, 2) + '\n', {flag:'wx'});
  try {
    if (!values.offline) {
      const remote = cloud(await cliSession(), bundle);
      const [snapshot, web, measurements] = await Promise.all([
        remote.inspect(), remote.webOptions(), providerObservations(remote, now),
      ]);
      checkWebOptions(web);
      receipt.deployedBaseline = {...snapshot, webOptionsVerified:true};
      receipt.webOptionsCanonicalSha256 = sha256(JSON.stringify(web));
      receipt.providerDiagnostics = measurements;
      checkDeployment(receipt.deployedBaseline);
      receipt.result = 'DEPLOYED_BASELINE_VERIFIED_GATE_B_BLOCKED';
    }
    await store('gate-b-approval-template.json', approvalTemplate());
  } catch (error) {
    receipt.result = 'READ_ONLY_BASELINE_UNVERIFIED';
    receipt.blocker = error instanceof GateError ? error.code : 'UNVERIFIED_READ_ONLY_CHECK';
    process.exitCode = 1;
  } finally {
    await store('receipt.json', receipt);
    console.log(receipt.result, receipt.blocker ?? '', join(values.output, 'receipt.json'));
  }
}

main().catch(error => {
  console.error(error instanceof GateError ? error.code : 'LOCAL_PREPARATION_FAILED');
  process.exitCode = 1;
});
