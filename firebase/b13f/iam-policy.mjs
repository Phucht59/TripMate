import { setTimeout as delay } from 'node:timers/promises';
import { GateError, target } from '../b13d/gate-a.mjs';

export const iamPolicyRead = 'https://cloudresourcemanager.googleapis.com/v1/projects/' + target.project + ':getIamPolicy';
const retryableStatus = new Set([500,502,503,504]);
const transientCodes = new Set(['EAI_AGAIN','ECONNRESET','ETIMEDOUT','ESOCKETTIMEDOUT','EPIPE',
  'UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_BODY_TIMEOUT','UND_ERR_SOCKET']);

export function iamReadFailure(error, signal) {
  const code = error?.cause?.code ?? error?.code;
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError' && signal?.reason?.name === 'TimeoutError') {
    return 'TIMEOUT';
  }
  return transientCodes.has(code) ? code : null;
}

// Each invocation of send makes a new ledger reservation. No other endpoint uses this loop.
export async function retryIamPolicy(send,{now = Date.now, phaseDeadline = Infinity,
  sleep = delay, random = Math.random} = {}) {
  const deadline = Math.min(now() + 30_000,phaseDeadline);
  const expired = () => new GateError(now() >= phaseDeadline ? 'PHASE_OR_CLEANUP_EXPIRED' : 'IAM_POLICY_RETRY_DEADLINE');
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (now() >= deadline) throw expired();
    let signal;
    const beforeRead = options => {
      const remaining = deadline - now();
      if (remaining <= 0) throw expired();
      signal = AbortSignal.timeout(Math.min(10_000,remaining));
      return {...options,signal};
    };
    let response;
    try {
      response = await send(attempt,beforeRead);
    } catch (error) {
      if (error instanceof GateError || !iamReadFailure(error,signal)) throw error;
    }
    if (response && !retryableStatus.has(response.status)) {
      if (now() >= deadline) {
        await response.body?.cancel();
        throw expired();
      }
      return response;
    }
    await response?.body?.cancel();
    if (now() >= deadline) throw expired();
    if (attempt === 3) throw new GateError('IAM_POLICY_RETRY_EXHAUSTED');
    // Equal jitter, 250–500 ms before attempt 2 and 500–1000 ms before attempt 3.
    const backoff = Math.floor(250 * 2 ** (attempt - 1) * (1 + random()));
    if (backoff >= deadline - now()) {
      throw new GateError(deadline === phaseDeadline ? 'PHASE_OR_CLEANUP_EXPIRED' : 'IAM_POLICY_RETRY_DEADLINE');
    }
    await sleep(backoff);
  }
}
