import { expect, it } from 'vitest';
import { refreshVerifiedUser } from './verification';

it('refreshes the verified claim before reload can notify the session', async () => {
  const calls: string[] = [];
  const actor = {
    emailVerified: false,
    async getIdTokenResult(force?: boolean) {
      expect(force).toBe(true);
      calls.push('token');
      return { claims: { email_verified: true } };
    },
    async reload() { calls.push('reload'); actor.emailVerified = true; },
  };
  expect(await refreshVerifiedUser(actor, () => true)).toBe(true);
  expect(calls).toEqual(['token', 'reload']);
  let current = true;
  actor.getIdTokenResult = async () => {
    current = false;
    return { claims: { email_verified: true } };
  };
  expect(await refreshVerifiedUser(actor, () => current)).toBe(false);
  expect(calls).toHaveLength(2);
  actor.getIdTokenResult = async () => ({ claims: { email_verified: false } });
  await expect(refreshVerifiedUser(actor, () => true)).rejects.toThrow();
  expect(calls).toHaveLength(2);
});
