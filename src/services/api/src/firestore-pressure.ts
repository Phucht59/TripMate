// Keep a deadline per collection endpoint, never user data, query values or responses.
// The identity, account, OTP, receipt, static and write paths always pass through.
const collectionReads = new Set([
  '/v1/community', '/v1/discovery', '/v1/guides', '/v1/trips',
  '/v1/inbox', '/v1/notifications', '/v1/stories',
]);
const cooldown = 30_000;

export function firestorePressure(now = () => Date.now()) {
  const until = new Map<string, number>();
  function seconds(method: string, path: string) {
    if (method !== 'GET') return 0;
    const deadline = until.get(path);
    if (deadline === undefined) return 0;
    return Math.ceil(Math.min(cooldown, Math.max(0, deadline - now())) / 1000);
  }

  function record(method: string, path: string, error: Error) {
    if (method !== 'GET' || !collectionReads.has(path) || !('code' in error) || error.code !== 8) return 0;
    // A burst of in-flight failures must not keep extending the same backoff.
    const remaining = seconds(method, path);
    if (remaining) return remaining;
    until.set(path, now() + cooldown);
    return cooldown / 1000;
  }
  return {seconds, record};
}
