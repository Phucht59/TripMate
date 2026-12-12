import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { paths, sha256 } from '../b13c/pilot.mjs';
import { cliSession } from '../b13d/deploy.mjs';
import { GateError, loadArtifacts, requireCheck, target } from '../b13d/gate-a.mjs';
import { checkDeployment } from '../b13e/gate-b.mjs';
import { withOperatorJournal } from '../b13e/operator-store.mjs';
import { readOnlyOperator } from './operator-adapter.mjs';

async function main() {
  const {values:{output}} = parseArgs({options:{output:{type:'string'}}});
  requireCheck(/^\.\.\/report\/docs\/evidence\/b13f-[a-zA-Z0-9-]+$/.test(output ?? ''), 'NEW_READ_ONLY_EVIDENCE_DIRECTORY_REQUIRED');
  const lock = sha256(await readFile('toolchain.lock.json'));
  requireCheck(lock === '6ec4f912d37e9c1ca324de185a1898b968022807648ee905ef29833c73050721', 'TOOLCHAIN_LOCK_DRIFT');
  const bundle = loadArtifacts();
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
  await mkdir(output);
  const receipt = {mode:'CLOUD_READ_ONLY', target, commit:git('rev-parse','HEAD'), gitClean:!git('status','--porcelain'),
    toolchainLockSha256:lock, artifacts:bundle.hashes, startedAtUtc:new Date().toISOString(), gateB:'BLOCKED',
    cloudMutations:0, historicalAcceptanceNotRun:128, billedOutboundBytes:null};
  try {
    const session = await cliSession();
    await withOperatorJournal(join('.local','b13f',output.split('/').at(-1)), async ({journal, persist}) => {
      const operator = readOnlyOperator({session, bundle, journal, persist});
      const action = operator.forAction('verify-closed');
      try {
        receipt.deployment = await action.inspect();
        checkDeployment(receipt.deployment);
        const inventory = await action.inventory();
        const markerAbsent = await action.get(paths.admission) === null;
        receipt.inventory = {complete:inventory.complete, documentCount:inventory.rows.length, markerAbsent};
        requireCheck(inventory.complete && inventory.rows.length === 0 && markerAbsent, 'CLEAN_INVENTORY_UNVERIFIED');
        receipt.result = 'OPERATOR_READ_ONLY_VERIFIED_ADMISSION_CLOSED';
        receipt.incrementalSpendVnd = 0;
      } finally { receipt.operatorLedger = operator.usage(); }
    });
  } catch (error) {
    receipt.result = 'READ_ONLY_VERIFICATION_STOPPED';
    receipt.blocker = error instanceof GateError ? error.code : 'READ_ONLY_UNVERIFIED';
    process.exitCode = 1;
  } finally {
    receipt.finishedAtUtc = new Date().toISOString();
    await writeFile(join(output, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n', {flag:'wx'});
    console.log(receipt.result, receipt.blocker ?? '', join(output, 'receipt.json'));
  }
}

main().catch(error => {
  console.error(error instanceof GateError ? error.code : 'B13F_PREPARATION_FAILED');
  process.exitCode = 1;
});
