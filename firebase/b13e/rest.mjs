import { api, scenario } from '../b13c/smoke.mjs';
import { accounts, dataset, sha256 } from '../b13c/pilot.mjs';
import { requireCheck } from '../b13d/gate-a.mjs';
import { envelope, measuredRest, meter } from './accounting.mjs';
import { checkWebOptions } from './gate-b.mjs';
import { prepareOperator } from './operator.mjs';

const checkpoints = {revoke:'revoke', removeProjection:'remove-projection',
  restoreStaleProjection:'restore-stale-projection', close:'close-admission'};

// Callable by a future one-operator launcher under Gate B. There is no live CLI entry point.
export async function runApprovedRest({operatorConfig, web, passwords, fireFetch, record}) {
  const operate = prepareOperator(operatorConfig);
  checkWebOptions(web);
  requireCheck(sha256(JSON.stringify(web)) === operatorConfig.approvalContext.webOptionsSha256,
    'WEB_OPTIONS_HASH_MISMATCH');
  requireCheck(Object.keys(accounts).every(role => typeof passwords?.[role] === 'string' && passwords[role]),
    'SYNTHETIC_AUTH_INPUT_REQUIRED');
  requireCheck(typeof fireFetch === 'function' && typeof record === 'function', 'METERED_TRANSPORT_REQUIRED');
  const ledger = meter(envelope.rest);
  const stages = [];
  let completed = false;
  let client;
  try {
    await operate('rest', 'rest-smoke', async expiry => {
      const fetcher = measuredRest(fireFetch, ledger);
      client = api({web, expiresAt:expiry.valueOf(), fetcher, clock:operatorConfig.now ?? Date.now});
      await scenario(client, passwords, dataset(operatorConfig.approvalContext.approval.day),
        {expiresAt:expiry}, action => operate('rest', checkpoints[action]),
        (check, detail) => { stages.push({check, ...detail}); });
      completed = true;
    });
  } finally {
    await record({protocol:'REST', passed:completed, stages, observedAttempts:client?.usage ?? null,
      modeledAccounting:ledger.snapshot()});
  }
}
