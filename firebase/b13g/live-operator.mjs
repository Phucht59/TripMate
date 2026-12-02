import { isDeepStrictEqual } from 'node:util';
import { database, dataset, operatorPlan, paths, project, remove, review, sha256, update } from '../b13c/pilot.mjs';
import { cloud } from '../b13d/deploy.mjs';
import { requireCheck } from '../b13d/gate-a.mjs';
import { checkDeployment, checkWebOptions, validatePhase } from '../b13e/gate-b.mjs';
import { normalizeFields } from '../b13e/operator.mjs';
import { createOperatorAdapter, durableOperatorLedger } from '../b13f/operator-adapter.mjs';
import { operatorPrincipal, requireFlutterAction, validateBoundedPilot } from './contract.mjs';

const origin = 'https://firestore.googleapis.com';
const scopePrefix = `${database}/documents/`;
const docPath = write => (write.delete ?? write.update.name).slice(scopePrefix.length);
const steps = {revoke:'revoke', 'remove-projection':'removeProjection', 'restore-stale-projection':'restoreStaleProjection'};

export function checkManifest({writes, action, inventory, grant, phase, expiresAt}) {
  const plan = operatorPlan(dataset(grant.day));
  let expected;
  if (action === 'seed') expected = plan.seed.writes;
  else if (action === 'open-admission') {
    expected = [update(paths.admission,{project, review, sparkApproved:true, expiresAt,
      pilotRunId:grant.runId, phase},{exists:false})];
  } else if (action === 'close-admission') {
    requireCheck(writes.length === 1 && Number.isFinite(Date.parse(writes[0].currentDocument?.updateTime)),
      'B13G_CLOSE_PRECONDITION');
    expected = [update(paths.admission,{sparkApproved:false},
      {updateTime:writes[0].currentDocument.updateTime},['sparkApproved'])];
  } else {
    requireCheck(inventory?.complete && Array.isArray(inventory.rows), 'B13G_MANIFEST_INVENTORY_REQUIRED');
    const rows = new Map(inventory.rows.map(row => [row.path,row]));
    if (action === 'cleanup') {
      requireCheck(!rows.has(paths.admission) || rows.get(paths.admission).fields?.sparkApproved?.booleanValue === false,
        'B13G_CLEANUP_REQUIRES_CLOSED_MARKER');
      const owned = [...rows.values()].every(row => plan.cleanupSeedPaths.includes(row.path) ||
        plan.cleanupDynamicCollections.some(prefix => row.path.startsWith(prefix + '/') &&
          /^[0-9a-zA-Z]{20}$/.test(row.path.slice(prefix.length + 1))));
      requireCheck(owned, 'B13G_MANIFEST_SCOPE');
      expected = [...rows.values()].map(row => remove(row.path,{updateTime:row.updateTime}));
    } else {
      requireCheck(Object.hasOwn(steps,action), 'B13G_MANIFEST_SCOPE');
      expected = plan[steps[action]].writes.map(write => {
        const prior = rows.get(docPath(write));
        requireCheck(Boolean(prior) === write.currentDocument.exists, 'B13G_MANIFEST_PRECONDITION_DRIFT');
        return prior ? {...write, currentDocument:{updateTime:prior.updateTime}} : write;
      });
    }
  }
  requireCheck(isDeepStrictEqual(writes,expected), 'B13G_MANIFEST_MISMATCH');
}

const restRecord = journal => ({restSmokeVerified:journal.rest?.['rest-smoke']?.verified,
  restCleanupVerified:journal.rest?.cleanup?.verified});

// Only the explicitly approved launcher instantiates this separate commit adapter.
export function liveOperator({session, bundle, approvalContext, journal, persist, clientsStopped, now = Date.now,
  fetcher = fetch}) {
  requireCheck(operatorPrincipal(session.email) === approvalContext.operatorSha256, 'B13G_OPERATOR_PRINCIPAL_MISMATCH');
  const grant = validateBoundedPilot({...approvalContext, now:journal.authorization?.authorizedAt ?? now()});
  const ledger = durableOperatorLedger(journal,persist);
  const latest = new Map();
  return createOperatorAdapter({origin, authorization:`Bearer ${session.token}`, ledger, fetcher, clientsStopped,
    createInspector:metered => async action => {
      const active = new Set();
      const remote = cloud(session,bundle,{clock:now,fetcher:(url, options) => {
        const pending = metered(url,options).finally(() => active.delete(pending));
        active.add(pending);
        return pending;
      }});
      const reads = await Promise.allSettled([remote.pilotProtection(), action === 'seed' ? remote.closedPilotState() : {}]);
      while (active.size) await Promise.allSettled([...active]);
      for (const result of reads) if (result.status === 'rejected') throw result.reason;
      const [{web,identities,...current},closed] = reads.map(result => result.value);
      checkWebOptions(web);
      requireCheck(sha256(JSON.stringify(web)) === approvalContext.webOptionsSha256, 'B13G_WEB_OPTIONS_DRIFT');
      const fresh = {...approvalContext.snapshot,...current,...closed, webOptionsVerified:true,
        apps:{...approvalContext.snapshot.apps,...identities}};
      checkDeployment(fresh,{empty:action === 'seed'});
      latest.set(action,{at:Date.parse(fresh.atUtc), billingUnlinked:remote.billingUnlinked});
      return fresh;
    },
    authorizeCommit:async ({writes, scope, action, inventory}) => {
      requireCheck(scope && isDeepStrictEqual(scope.grant,grant) && (scope.action === action ||
        (action === 'cleanup' && scope.action === 'close-admission')), 'B13G_ACTION_SCOPE_MISMATCH');
      const {phase,action:mutation} = scope;
      requireFlutterAction(approvalContext.approval,phase,mutation);
      const permit = () => {
        const p = latest.get(action);
        requireCheck(p && p.at <= now() && now() - p.at < 120_000 &&
          journal[phase]?.[mutation]?.lastResult === 'UNKNOWN', 'B13G_MUTATION_PREFLIGHT_REQUIRED');
        requireCheck(phase !== 'flutter' || journal.rest?.launch?.result === 'PHASE_VERIFIED',
          'B13G_REST_PHASE_NOT_VERIFIED');
        return validatePhase(grant,phase,mutation,now(),restRecord(journal));
      };
      const {expiresAt} = permit();
      checkManifest({writes,action:mutation,inventory,grant,phase,expiresAt});
      requireCheck(await latest.get(action).billingUnlinked(), 'B13G_BILLING_DRIFT');
      return () => { permit(); };
    },
    verifyCheckpoint:async (writes,point) => {
      const rows = await Promise.all(writes.map(write => point(docPath(write))));
      return rows.every((row,index) => writes[index].delete ? row === null :
        row && isDeepStrictEqual(normalizeFields(row.fields),normalizeFields(writes[index].update.fields)));
    },
  });
}
