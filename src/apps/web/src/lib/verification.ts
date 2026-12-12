import type { User } from 'firebase/auth';

// reload() notifies onIdTokenChanged. Its listeners must see the refreshed token
// before they can route a newly verified member to an authenticated resource.
export async function refreshVerifiedUser(user: Pick<User, 'reload' | 'emailVerified'> & {
  getIdTokenResult(force: boolean): Promise<{ claims: Record<string, unknown> }>;
}, current: () => boolean) {
  if (!current()) return false;
  const token = await user.getIdTokenResult(true);
  if (!current()) return false;
  if (token.claims.email_verified !== true) throw new Error('Chưa đồng bộ được xác minh email. Hãy thử lại.');
  await user.reload();
  return current() && user.emailVerified;
}
