import { pageReader, type PageReader, type BatchReader } from './page-reader.ts';
import { createHash } from 'node:crypto';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { tripRoles, tripReadResult, tripSummary, type TripRole } from '@tripmate/api-contract';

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
export async function inDiscussion(db: Firestore, reader: BatchReader,
  groupId: string, uid?: string) {
  if (!uid || !/^[A-Za-z0-9_-]{1,128}$/.test(groupId)) return false;
  const [snapshot] = await reader.getAll(db.doc(`beta2Threads/${groupId}`));
  const thread = snapshot.data();
  return Boolean(thread?.tripId && Array.isArray(thread.people) && thread.people.includes(uid));
}

export function blockRefs(db: Firestore, first: string, second: string) {
  return [
    db.doc(`beta2Accounts/${first}/blocks/${second}`),
    db.doc(`beta2Accounts/${second}/blocks/${first}`),
  ] as const;
}

export async function blocked(db: Firestore, reader: BatchReader, first: string, second: string) {
  if (first === second) return false;
  const both = await reader.getAll(...blockRefs(db, first, second));
  return both.some(snapshot => snapshot.exists);
}

export async function resolveTripAccess(db: Firestore, tx: PageReader, uid: string, id: string): Promise<TripAccess | null> {
  const root = db.collection('beta2Trips').doc(id);
  const row = (await tx.get(root)).data();
  if (!row || !['OPEN', 'CLOSED'].includes(row.state) || typeof row.ownerUid !== 'string') return null;
  if (row.ownerUid === uid) return { role: 'OWNER', ownerUid: uid, trip: row };
  // Read both directions and the grant together in this access snapshot.
  const [outgoing, incoming, permission] = await tx.getAll(
    ...blockRefs(db, uid, row.ownerUid), root.collection('grants').doc(uid));
  if (outgoing.exists || incoming.exists) return null;
  const grant = permission.data();
  const parsed = tripRoles.safeParse(grant?.role);
  if (grant?.state !== 'ACTIVE' || !parsed.success || parsed.data === 'OWNER') return null;
  if (grant.expiresAt != null && (typeof grant.expiresAt.toMillis !== 'function' || grant.expiresAt.toMillis() <= Date.now())) return null;
  return { role: parsed.data, ownerUid: row.ownerUid, trip: row };
}

// A missing end date leaves a flexible trip open through its last scheduled stop.
// Derive this at read time too, so pre-existing trips require no data migration.
export function scheduledSummary(trip: FirebaseFirestore.DocumentData, activities: { date?: string | null }[] = []) {
  const summary = tripSummary.parse(trip);
  if (summary.startDate && !summary.endDate) {
    const last = activities.reduce((day, stop) => stop.date && stop.date > day ? stop.date : day, summary.startDate);
    if (last > summary.startDate) {
      summary.endDate = last;
      summary.automaticEnd = true;
    }
  }
  return summary;
}

export async function readTrip(db: Firestore, uid: string, id: string) {
  return db.runTransaction(async tx => {
    const access = await resolveTripAccess(db, tx, uid, id);
    if (!access) return null;
    const path = access.role === 'VIEWER' ? 'projections' : 'plans';
    const plan = (await tx.get(db.doc(`beta2Trips/${id}/${path}/current`))).data();
    if (!plan || plan.revision !== access.trip.revision) return null;
    const trip = access.role === 'VIEWER' ? plan.trip : access.trip;
    const result = tripReadResult.safeParse({ role: access.role, trip: scheduledSummary({ ...trip, id }, plan.activities), activities: plan.activities });
    return result.success ? result.data : null;
  }, { readOnly: true });
}

// Keep one unread replacement per stop. Resolve the current stop and access
// when the recipient reads the list. Never persist titles or itinerary text here.
export async function notifySchedule(db:Firestore,tx:Transaction,tripId:string,owner:string,actor:string,stopId:string) {
  const grants=await tx.get(db.collection('beta2Trips/'+tripId+'/grants').where('state','==','ACTIVE').limit(20));
  const candidates=[...new Set([owner,...grants.docs.map(doc=>doc.id)])].filter(id=>id!==actor);
  const reader=pageReader(tx);
  const eligible=await Promise.all(candidates.map(async id=>{
    const access=await resolveTripAccess(db,reader,id,tripId);
    return access && tripPermissions.contribute(access.role) && !await blocked(db,reader,id,actor);
  }));
  const key=createHash('sha256').update(JSON.stringify(['schedule',tripId,stopId])).digest('hex').slice(0,32);
  candidates.forEach((id,i)=>{
    if (eligible[i]) tx.set(db.doc('beta2Accounts/'+id+'/notifications/'+key),{
      type:'schedule',targetId:tripId,stopId,actor,createdAt:Date.now(),read:false,
    });
  });
}
