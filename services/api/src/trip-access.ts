import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { tripRoles, tripReadResult, type TripRole } from '@tripmate/api-contract';

type TripAccess = {
  role: TripRole;
  ownerUid: string;
  trip: FirebaseFirestore.DocumentData;
};

const canEdit = new Set<TripRole>(['OWNER', 'EDITOR']);
const canContribute = new Set<TripRole>(['OWNER', 'EDITOR', 'COMPANION']);
export const tripPermissions = {
  manage: (role: TripRole) => role === 'OWNER',
  editPlan: (role: TripRole) => canEdit.has(role),
  contribute: (role: TripRole) => canContribute.has(role),
};

// Closed discussions are scoped to live group membership, independently of trip grants.
export async function inDiscussion(db: Firestore, reader: Pick<Transaction, 'getAll'> | Pick<Firestore, 'getAll'>,
  groupId: string, uid?: string) {
  if (!uid || !/^[A-Za-z0-9_-]{1,128}$/.test(groupId)) return false;
  const [snapshot] = await reader.getAll(db.doc(`beta2Threads/${groupId}`));
  const thread = snapshot.data();
  return Boolean(thread?.tripId && thread.hasPosts === true && Array.isArray(thread.people) && thread.people.includes(uid));
}

export async function blocked(db: Firestore, reader: Pick<Transaction, 'getAll'> | Pick<Firestore, 'getAll'>, first: string, second: string) {
  if (first === second) return false;
  const both = await reader.getAll(
    db.doc(`beta2Accounts/${first}/blocks/${second}`),
    db.doc(`beta2Accounts/${second}/blocks/${first}`),
  );
  return both.some(snapshot => snapshot.exists);
}

export async function resolveTripAccess(db: Firestore, tx: Transaction, uid: string, id: string): Promise<TripAccess | null> {
  const root = db.collection('beta2Trips').doc(id);
  const row = (await tx.get(root)).data();
  if (!row || !['OPEN', 'CLOSED'].includes(row.state) || typeof row.ownerUid !== 'string') return null;
  if (row.ownerUid === uid) return { role: 'OWNER', ownerUid: uid, trip: row };
  if (await blocked(db, tx, uid, row.ownerUid)) return null;
  const grant = (await tx.get(root.collection('grants').doc(uid))).data();
  const parsed = tripRoles.safeParse(grant?.role);
  if (grant?.state !== 'ACTIVE' || !parsed.success || parsed.data === 'OWNER') return null;
  if (grant.expiresAt != null && (typeof grant.expiresAt.toMillis !== 'function' || grant.expiresAt.toMillis() <= Date.now())) return null;
  return { role: parsed.data, ownerUid: row.ownerUid, trip: row };
}

export async function readTrip(db: Firestore, uid: string, id: string) {
  return db.runTransaction(async tx => {
    const access = await resolveTripAccess(db, tx, uid, id);
    if (!access) return null;
    const path = access.role === 'VIEWER' ? 'projections' : 'plans';
    const plan = (await tx.get(db.doc(`beta2Trips/${id}/${path}/current`))).data();
    if (!plan || plan.revision !== access.trip.revision) return null;
    const trip = access.role === 'VIEWER' ? plan.trip : access.trip;
    const result = tripReadResult.safeParse({ role: access.role, trip: { ...trip, id }, activities: plan.activities });
    return result.success ? result.data : null;
  }, { readOnly: true });
}
