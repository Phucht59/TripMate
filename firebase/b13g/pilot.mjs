import { execFileSync } from 'node:child_process';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { accounts, sha256 } from '../b13c/pilot.mjs';
import { api } from '../b13c/smoke.mjs';
import { cliSession } from '../b13d/deploy.mjs';
import { GateError, loadArtifacts, requireCheck, target } from '../b13d/gate-a.mjs';
import { checkDeployment, checkWebOptions, validatePhase } from '../b13e/gate-b.mjs';
import { prepareOperator } from '../b13e/operator.mjs';
import { withOperatorJournal } from '../b13e/operator-store.mjs';
import { runApprovedRest } from '../b13e/rest.mjs';
import { readOnlyOperator } from '../b13f/operator-adapter.mjs';
import { boundedTemplate, diagnosticFlutter, flutterArtifact, followupFlutter, fullFlutter, operatorPrincipal, resourceEnvelopeFor,
  requireFlutterAction, requirePhasePredecessor, standaloneScenario, utcStamp, validateBoundedPilot } from './contract.mjs';
import { liveOperator } from './live-operator.mjs';
import { liveGateway, liveOrigins } from './live-transport.mjs';
import { reviewedFlutterR1Evidence, reviewedRestEvidence } from './rest-evidence.mjs';

export const evidenceBasis = Object.freeze({measurement:'INCOMPLETE', historicalHeadroom:'UNVERIFIED',
  billedOutbound:'UNVERIFIED', writes:'NO_SAMPLES', storage:'NO_SAMPLES', outboundBytes:null,
  reference:'docs/evidence/b13e-b13f-d09-20261201/receipt.json',
  sourceSha256:'7296d5f27ca18f3bc13d1be333c3a8883bbb209c5b10ab5c2b162e0c17befef1'});
const toolchainHash = '6ec4f912d37e9c1ca324de185a1898b968022807648ee905ef29833c73050721';
const save = (file,value) => writeFile(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const authOrigins = Object.entries(liveOrigins);
const phaseGuard = (operatorConfig,phase,action) => {
  const {journal,approvalContext,now = Date.now,validate = validateBoundedPilot} = operatorConfig;
  requirePhasePredecessor({standaloneFlutter:standaloneScenario(approvalContext.approval?.approvedPolicy)},phase,journal);
  const grant = validate({...approvalContext,now:journal.authorization?.authorizedAt ?? now()});
  return validatePhase(grant,phase,action,now(),{restSmokeVerified:journal.rest?.['rest-smoke']?.verified,
    restCleanupVerified:journal.rest?.cleanup?.verified});
};

export async function browserAuthority({gateway, web, passwords, expiry}) {
  const client = api({web,expiresAt:expiry.valueOf(),fetcher:async (raw,options) => {
    const url = new URL(raw);
    const key = authOrigins.find(([,origin]) => origin === url.origin)?.[0];
    requireCheck(key,'B13G_AUX_ENDPOINT');
    return fetch(gateway.routeUrl(key,url),options);
  }});
  return {
    async account(role) {
      const db = await client.signIn(role,passwords[role]);
      return {...accounts[role],password:passwords[role],db};
    },
    async read(token,path) {
      try { return (await client.get(token,path)).data; }
      catch (error) {
        if (error.status === 403) throw new GateError('permission-denied');
        throw error;
      }
    },
  };
}

// The lease surrounds one entire phase. A failed REST or cleanup leaves the B guard closed.
export async function executePhase({phase, cleanupOnly, operatorConfig, web, passwords, build, output, chrome,
  browserRun, gatewayFactory = liveGateway, restFetch = fetch, shutdown}) {
  phaseGuard(operatorConfig,phase,cleanupOnly ? 'cleanup' : 'seed');
  const operate = prepareOperator(operatorConfig);
  if (cleanupOnly) return operate(phase,'cleanup');
  requireCheck(Object.keys(accounts).every(key => typeof passwords?.[key] === 'string' && passwords[key]),
    'B13G_SYNTHETIC_PASSWORDS_REQUIRED');
  const {journal,persist} = operatorConfig;
  const {approval} = operatorConfig.approvalContext;
  const {flutterScenario} = approval;
  const diagnosticR1 = phase === 'flutter' && flutterScenario === diagnosticFlutter;
  const standalone = Boolean(standaloneScenario(approval.approvedPolicy));
  journal[phase].launch ??= {beganAtUtc:new Date().toISOString()};
  requireCheck(!journal[phase].launch.claimed,'B13G_ONE_LAUNCH_PER_PHASE');
  journal[phase].launch.claimed = true;
  await persist(journal);
  let failed;
  let didAttemptSeed = false;
  try {
    requireCheck(!shutdown?.aborted,'B13G_INTERRUPTED');
    didAttemptSeed = true;
    await operate(phase,'seed');
    requireCheck(!shutdown?.aborted,'B13G_INTERRUPTED');
    await operate(phase,'open-admission');
    if (phase === 'rest') {
      await runApprovedRest({operatorConfig, web, passwords, fireFetch:(url,options) => {
        requireCheck(!shutdown?.aborted,'B13G_INTERRUPTED');
        return restFetch(url,options);
      }, record:receipt => save(join(output,'rest-smoke.json'),receipt)});
    } else {
      await operate(phase,'flutter-smoke',async expiry => {
        const caps = resourceEnvelopeFor(flutterScenario,standalone).channels.flutter;
        const gateway = await gatewayFactory({web,build,expiresAt:expiry.valueOf(),caps});
        const abort = () => { gateway.close().catch(() => {}); };
        shutdown?.addEventListener('abort',abort,{once:true});
        try {
          const authority = await browserAuthority({gateway, web, passwords, expiry});
          const browserResult = await browserRun({gateway,chrome,output,target:target.project,diagnosticR1,flutterScenario,...authority,operate:action => {
            requireFlutterAction(approval,phase,action);
            requireCheck(!shutdown?.aborted || action === 'close-admission','B13G_INTERRUPTED');
            return operate(phase,action);
          }});
          if (diagnosticR1) requireCheck(browserResult.scope === diagnosticFlutter,'B13G_R1_DIAGNOSTIC_RESULT_REQUIRED');
          if (flutterScenario === followupFlutter) requireCheck(browserResult.scope === followupFlutter,'B13G_R2_R5_RESULT_REQUIRED');
        } finally {
          shutdown?.removeEventListener('abort',abort);
          await gateway.close();
        }
      });
    }
  } catch (error) { failed = error; }
  let cleanup = 'NO_MUTATION_ATTEMPTED';
  if (didAttemptSeed && (journal[phase].seed?.attempts ?? 0) > 0) {
    try {
      await operate(phase,'cleanup');
      cleanup = 'EMPTY_AND_MARKER_ABSENT_VERIFIED';
    } catch (error) {
      cleanup = error instanceof GateError ? error.code : 'B13G_CLEANUP_STOPPED';
      failed ??= error;
    }
  }
  const result = failed ? 'STOPPED' : diagnosticR1 ? 'DIAGNOSTIC_R1_VERIFIED' : 'PHASE_VERIFIED';
  await save(join(output,'phase-receipt.json'),{phase, result, cleanup,
    runId:operatorConfig.approvalContext.approval.runId, commit:operatorConfig.approvalContext.commit,
    ...(phase === 'flutter' ? {flutterScenario:approval.flutterScenario} : {}),
    ...(standalone ? {approvedPolicy:approval.approvedPolicy,
      restEvidenceSha256:approval.restEvidenceSha256} : {}),
    ...(flutterScenario === followupFlutter ? {flutterR1EvidenceSha256:approval.flutterR1EvidenceSha256} : {}),
    stoppedBy:failed instanceof GateError ? failed.code : failed ? 'PILOT_CHECK_FAILED' : null,
    operatorLedger:journal.operatorLedger, measurement:'INCOMPLETE', historicalAcceptanceNotRun:128});
  journal[phase].launch.result = result;
  await persist(journal);
  if (failed) throw failed;
  return {cleanup};
}

function localFile(path, label) {
  requireCheck(/^\.local\/[a-zA-Z0-9._/-]+\.json$/.test(path ?? '') && !path.split('/').includes('..'),label);
  return readFile(path,'utf8').then(text => JSON.parse(text.replace(/^\uFEFF/,'')));
}

const controlFiles = [
  'firebase/b13g/pilot.mjs','firebase/b13g/contract.mjs','firebase/b13g/live-operator.mjs',
  'firebase/b13g/live-transport.mjs','firebase/b13g/rest-evidence.mjs',
  'firebase/b13f/operator-adapter.mjs','firebase/b13f/iam-policy.mjs','firebase/b13f/gateway.mjs',
  'firebase/b13f/webchannel.mjs','firebase/b13e/operator.mjs','firebase/b13e/gate-b.mjs',
  'firebase/b13e/operator-store.mjs','firebase/b13e/accounting.mjs','firebase/b13e/rest.mjs','firebase/b13d/deploy.mjs',
  'firebase/tests/browser/shared-rename.mjs','firebase/tests/browser/pilot-diagnostics.mjs',
  'firebase/tests/browser/package-lock.json','app/lib/main_cloud.dart','app/lib/app/pilot_diagnostics.dart',
  'firebase/b13e/build-config.mjs','scripts/build-sandbox.ps1',
];

export async function artifactsForPilot(web) {
  const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
  requireCheck(git('branch','--show-current') === 'codex/tripmate-b13' && !git('status','--porcelain'), 'B13G_CLEAN_CHECKOUT_REQUIRED');
  const commit = git('rev-parse','HEAD');
  requireCheck(sha256(await readFile('toolchain.lock.json')) === toolchainHash, 'TOOLCHAIN_LOCK_DRIFT');
  checkWebOptions(web);
  const bundle = loadArtifacts();
  const build = await flutterArtifact('app/build/b13e-reviewed-sandbox');
  const js = build.files.get('/main.dart.js');
  requireCheck(js.includes(web.apiKey) && js.includes(web.appId), 'B13G_BUILD_WEB_OPTIONS_MISMATCH');
  requireCheck(js.includes('TRIPMATE_PILOT '), 'B13G_BUILD_DIAGNOSTICS_REQUIRED');
  const controls = await Promise.all(controlFiles.map(async file => [file,sha256(await readFile(file))]));
  return {commit,bundle,build, controls, controlsSha256:sha256(JSON.stringify(controls)),
    webOptionsSha256:sha256(JSON.stringify(web))};
}

async function main() {
  const {values:v} = parseArgs({options:{prepare:{type:'boolean'},execute:{type:'boolean'},day:{type:'string'},
    output:{type:'string'},approval:{type:'string'},'web-options':{type:'string'},phase:{type:'string'},
    'confirm-run':{type:'string'},'diagnostic-r1':{type:'boolean'},'standalone-r1':{type:'boolean'},'standalone-r2-r5':{type:'boolean'}}});
  const requestedModes = ['diagnostic-r1','standalone-r1','standalone-r2-r5'].filter(mode=>v[mode]);
  requireCheck(Boolean(v.prepare) !== Boolean(v.execute), 'B13G_EXPLICIT_MODE_REQUIRED');
  let approval;
  if (v.execute) {
    requireCheck(process.stdin.isTTY && ['rest','flutter','cleanup-rest','cleanup-flutter'].includes(v.phase) &&
      !v.day && !v.output && requestedModes.length === 0, 'B13G_INTERACTIVE_OPERATOR_REQUIRED');
    approval = await localFile(v.approval,'B13G_OWNER_APPROVAL_REQUIRED');
    requireCheck(approval.decision === 'OWNER_APPROVED_ONE_PILOT' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(approval.runId ?? '') &&
      v['confirm-run'] === approval.runId, 'B13G_OWNER_APPROVAL_REQUIRED');
  } else {
    requireCheck(v.day && /^\.local\/b13g-packet-[a-zA-Z0-9_-]+$/.test(v.output ?? '') &&
      !v.approval && !v.phase && !v['confirm-run'] && requestedModes.length <= 1, 'B13G_PREPARE_ARGUMENTS');
  }
  const web = await localFile(v['web-options'],'B13G_LOCAL_WEB_OPTIONS_REQUIRED');
  const {commit,bundle,build,controls,controlsSha256,webOptionsSha256} = await artifactsForPilot(web);
  const standalone = v.prepare ? Boolean(v['standalone-r1'] || v['standalone-r2-r5']) : Boolean(standaloneScenario(approval.approvedPolicy));
  const flutterScenario = v.execute ? approval.flutterScenario : v['standalone-r2-r5'] ? followupFlutter :
    v['diagnostic-r1'] || v['standalone-r1'] ? diagnosticFlutter : fullFlutter;
  requireCheck(!standalone || v.prepare || ['flutter','cleanup-flutter'].includes(v.phase),'OUTSIDE_GATE_B_SCOPE');
  const day = v.prepare ? v.day : approval.day;
  const restEvidence = standalone ? await reviewedRestEvidence({day,artifactHashes:bundle.hashes,webOptionsSha256}) : undefined;
  const restEvidenceSha256 = restEvidence ? sha256(JSON.stringify(restEvidence)) : null;
  const flutterR1Evidence = flutterScenario === followupFlutter ? await reviewedFlutterR1Evidence({day,artifactHashes:bundle.hashes,
    webOptionsSha256,flutterBuildSha256:build.hash,restEvidenceSha256}) : undefined;
  const priorEvidence = await readFile(evidenceBasis.reference).catch(() => { throw new GateError('B13G_D09_RECEIPT_REQUIRED'); });
  requireCheck(sha256(priorEvidence) === evidenceBasis.sourceSha256, 'B13G_D09_RECEIPT_DRIFT');
  const diagnostics = JSON.parse(priorEvidence).providerDiagnostics;
  requireCheck(diagnostics.dailyWrites.status === 'NO_SAMPLES' && diagnostics.storage.status === 'NO_SAMPLES' &&
    diagnostics.monthlyBilledOutboundBytes.value === null, 'B13G_D09_RECEIPT_DRIFT');
  const session = await cliSession();
  const operatorSha256 = operatorPrincipal(session.email);
  const evidence = evidenceBasis;
  const evidenceSha256 = sha256(JSON.stringify(evidence));
  const base = {commit,webOptionsSha256,flutterBuildSha256:build.hash,controlsSha256,evidenceSha256,operatorSha256};
  const root = v.prepare ? v.output : join('.local','b13g-runs',approval.runId);
  if (v.prepare) await mkdir(root);
  await withOperatorJournal(root,async ({journal,persist}) => {
    const time = Date.now;
    const phase = v.phase?.replace(/^cleanup-/,'');
    const cleanupOnly = v.phase?.startsWith('cleanup-') ?? false;
    if (!journal.preflight) {
      requireCheck(v.prepare || !cleanupOnly && (phase === 'rest' || standalone && phase === 'flutter'),
        'B13G_REST_MUST_START_FIRST');
      const ro = readOnlyOperator({session,bundle,journal,persist,iamRetry:{now:time}});
      const deadline = v.prepare ? Infinity : utcStamp(approval.windowUtc?.[phase === 'rest' ? 'restExpiry' : 'flutterExpiry']);
      requireCheck(v.prepare || deadline > time(),'PHASE_OR_CLEANUP_EXPIRED');
      const snapshot = await ro.forAction('verify-closed').inspect({phase,deadline});
      checkDeployment(snapshot);
      requireCheck(snapshot.webOptionsSha256 === webOptionsSha256,'B13G_WEB_OPTIONS_DRIFT');
      if (v.execute) phaseGuard({approvalContext:{...base,approval,evidence,restEvidence,flutterR1Evidence,snapshot,artifactHashes:bundle.hashes},
        journal,now:time},phase,'seed');
      journal.preflight = snapshot;
      await persist(journal);
    }
    if (v.prepare) {
      const flutterR1EvidenceSha256 = flutterR1Evidence ? sha256(JSON.stringify(flutterR1Evidence)) : null;
      await save(join(root,'approval-template.json'),boundedTemplate({...base,day,flutterScenario,standalone,restEvidenceSha256,flutterR1EvidenceSha256}));
      await save(join(root,'resource-envelope.json'),resourceEnvelopeFor(flutterScenario,standalone));
      if (restEvidence) await save(join(root,'rest-evidence.json'),restEvidence);
      if (flutterR1Evidence) await save(join(root,'flutter-r1-evidence.json'),flutterR1Evidence);
      await save(join(root,'evidence.json'),{...evidence, controls, ...base, target, gateB:'BLOCKED', cloudMutations:0});
      console.log('B13G_PACKET_PENDING_OWNER_APPROVAL',root);
      return;
    }
    const approvalContext = {...base,approval,evidence,restEvidence,flutterR1Evidence,snapshot:journal.preflight,artifactHashes:bundle.hashes};
    phaseGuard({approvalContext,journal,now:time},phase,cleanupOnly ? 'cleanup' : 'seed');
    let chrome;
    let runBrowserPilot;
    if (phase === 'flutter' && !cleanupOnly) {
      chrome = process.env.CHROME_EXECUTABLE ?? join(process.env.ProgramFiles ?? '', 'Google','Chrome','Application','chrome.exe');
      await access(chrome).catch(() => { throw new GateError('B13G_CHROME_REQUIRED'); });
      ({runBrowserPilot} = await import('../tests/browser/shared-rename.mjs'));
    }
    const out = join(root,cleanupOnly ? `${phase}-cleanup-${time()}` : phase);
    await mkdir(out);
    const shutdown = new AbortController();
    const interrupt = () => shutdown.abort();
    process.once('SIGINT',interrupt);
    const passwords = Object.fromEntries(Object.keys(accounts).map(role => {
      const key = `TRIPMATE_PILOT_${role.toUpperCase()}_PASSWORD`;
      const value = process.env[key];
      delete process.env[key];
      return [role,value];
    }));
    const activeClients = {running:false};
    const transport = liveOperator({session,bundle,approvalContext,journal,persist,now:time,
      clientsStopped:() => !activeClients.running});
    try {
      const result = await executePhase({phase,cleanupOnly,operatorConfig:{approvalContext,journal,persist,transport,
        now:time,validate:validateBoundedPilot}, web,passwords, build, output:out, shutdown:shutdown.signal,
      chrome, browserRun:async live => {
        activeClients.running = true;
        try {
          return await runBrowserPilot(live);
        } finally { activeClients.running = false; }
      }});
      if (cleanupOnly) await save(join(out,'cleanup-receipt.json'),{phase,commit,result,ledger:journal.operatorLedger});
      console.log('B13G_PHASE_VERIFIED',out);
    } finally { process.off('SIGINT',interrupt); }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => {
    console.error(error instanceof GateError ? error.code : 'B13G_PILOT_STOPPED');
    process.exitCode = 1;
  });
}
