import { pageReader, type PageReader, type BatchReader } from './page-reader.ts';
import { createHash } from 'node:crypto';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { tripRoles, tripSummary, type TripRole } from '@tripmate/api-contract';

type TripAccess = {
  role: TripRole;
  expiresAt?:number;
  grantVersion?: string;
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
  groupId: string, uid?: string, board?: FirebaseFirestore.DocumentSnapshot) {
  if (!uid || !/^[A-Za-z0-9_-]{1,128}$/.test(groupId)) return false;
  const ref=db.doc('beta2Threads/'+groupId);
  const snapshot=board?.ref.path===ref.path ? board : (await reader.getAll(ref))[0];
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
  const checks=reader.checks;
  if(checks)return (await Promise.all(blockRefs(db,first,second).map(ref=>checks.optional(ref)))).some(Boolean);
  const both = await reader.getAll(...blockRefs(db, first, second));
  return both.some(snapshot => snapshot.exists);
}

// During the demo cutover, old clients may read the roster but must refresh
// before performing mutations against memberships they have not versioned.
export function changedMembership(expected:string|undefined,current:string|undefined) {
  return expected===undefined?process.env.TRIPMATE_MEMBER_PRECONDITIONS==='on':expected!==current;
}

// Use the snapshot, not a role name or plan revision. A person can leave
// and be invited back to the same role without any change to the itinerary.
export function grantSnapshot(time?: FirebaseFirestore.Timestamp) {
  return time ? time.seconds + '_' + time.nanoseconds : undefined;
}

export async function resolveTripAccess(db: Firestore, tx: PageReader, uid: string, id: string): Promise<TripAccess | null> {
  const root = db.collection('beta2Trips').doc(id);
  const row = (await tx.get(root)).data();
  if (!row || !['OPEN', 'CLOSED'].includes(row.state) || typeof row.ownerUid !== 'string') return null;
  if (row.ownerUid === uid) return { role: 'OWNER', ownerUid: uid, trip: row };
  // Read both directions and the grant together in this access snapshot.
  const refs=blockRefs(db,uid,row.ownerUid);
  const roleRef=root.collection('grants').doc(uid);
  const [outgoing, incoming, permission] = tx.checks
    ? await Promise.all([tx.checks.optional(refs[0]),tx.checks.optional(refs[1]),tx.get(roleRef)])
    : await tx.getAll(...refs,roleRef);
  if (outgoing?.exists || incoming?.exists || !permission) return null;
  const grant = permission.data();
  const parsed = tripRoles.safeParse(grant?.role);
  if (grant?.state !== 'ACTIVE' || !parsed.success || parsed.data === 'OWNER') return null;
  if (grant.expiresAt != null && (typeof grant.expiresAt.toMillis !== 'function' || grant.expiresAt.toMillis() <= Date.now())) return null;
  return { role: parsed.data, ownerUid: row.ownerUid, trip: row, grantVersion: grantSnapshot(permission.updateTime),expiresAt:grant.expiresAt?.toMillis() };
}

type ScheduleDate = { date?: string | null };
type ScheduleRange = { revision: number; startDate: string | null; endDate: string | null };

// Keep the inferred day separate from the user's end date. The same transaction
// that writes the plan can update the trip card without an extra document.
export function scheduleWindow(trip: ScheduleRange, activities: ScheduleDate[]) {
  if (!trip.startDate || trip.endDate) return null;
  const throughDay = activities.reduce((day, stop) => stop.date && stop.date > day ? stop.date : day, trip.startDate);
  return { revision: trip.revision, throughDay };
}

function withAutomaticEnd(summary: ReturnType<typeof tripSummary.parse>, throughDay?: string) {
  if (throughDay && summary.startDate && !summary.endDate && throughDay > summary.startDate) {
    summary.endDate = throughDay;
    summary.automaticEnd = true;
  }
  return summary;
}

// Both cards and calendar pointers must ignore a day left behind by a
// legacy writer. Never use the header for a Viewer.
export function scheduleThroughDay(trip: FirebaseFirestore.DocumentData): string | null {
  const window = trip.scheduleWindow;
  if (!trip.startDate || trip.endDate || !Number.isSafeInteger(trip.revision) || trip.revision < 1 ||
      window?.revision !== trip.revision || typeof window?.throughDay !== 'string' ||
      window.throughDay < trip.startDate || !tripSummary.shape.endDate.safeParse(window.throughDay).success) return null;
  return window.throughDay;
}

export function tripCardSummary(trip: FirebaseFirestore.DocumentData) {
  if (!trip.startDate || trip.endDate) return tripSummary.parse(trip);
  const throughDay = scheduleThroughDay(trip);
  return throughDay ? withAutomaticEnd(tripSummary.parse(trip), throughDay) : null;
}

export function scheduledSummary(trip: FirebaseFirestore.DocumentData, activities: ScheduleDate[] = []) {
  const summary = tripSummary.parse(trip);
  return withAutomaticEnd(summary, scheduleWindow(summary, activities)?.throughDay);
}

export function activeTripGrants(db:Firestore,tx:Transaction,tripId:string){
  return tx.get(db.collection('beta2Trips/'+tripId+'/grants').where('state','==','ACTIVE').limit(20));
}

// Keep one unread replacement per stop. Resolve the current stop and access
// when the recipient reads the list. Never persist titles or itinerary text here.
export async function notifySchedule(db:Firestore,tx:Transaction,tripId:string,owner:string,actor:string,stopId:string,
  roster?:Awaited<ReturnType<typeof activeTripGrants>>) {
  const grants=roster??await activeTripGrants(db,tx,tripId);
  const candidates=[...new Set([owner,...grants.docs.map(doc=>doc.id)])].filter(id=>id!==actor);
  // The query already returned each live grant in this transaction. Reuse
  // those snapshots while still checking expiry, both block lists and role.
  const reader=pageReader(tx,grants.docs);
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

// A generation check, never a substitute for resolveTripAccess.
export function offlineGrant(access:TripAccess,uid:string,tripId:string){
  const review=process.env.TRIPMATE_OFFLINE==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if(!(review || (hostedPlanning() && process.env.TRIPMATE_OFFLINE!=='off')) ||
    access.role==='VIEWER' || access.trip.state!=='OPEN')return;
  return createHash('sha256').update(JSON.stringify([uid,tripId,access.ownerUid,access.trip.ownerEpoch??0,
    access.role,access.grantVersion])).digest('hex');
}

export function placeOffers(){
  return process.env.TRIPMATE_PLACE_OFFERS==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

export function questionPlaces(){
  return process.env.TRIPMATE_QUESTION_PLACES==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

export function profileMap(){
  if (process.env.TRIPMATE_PROFILE_MAP !== 'on') return false;
  if (process.env.TRIPMATE_ENV === 'production') return true;
  return process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

export function groupAlbum(){
  return process.env.TRIPMATE_GROUP_ALBUM==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

export function guideRemix(){
  return process.env.TRIPMATE_GUIDE_REMIX==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

// Collaborative planning uses the same per-trip roles on the hosted authority.
export function hostedPlanning(){
  return process.env.TRIPMATE_PLANNING==='on' && process.env.TRIPMATE_ENV==='production' &&
    process.env.TRIPMATE_FIREBASE_PROJECT==='tripmate-518b6' && process.env.VERCEL_ENV==='production' &&
    !process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_AUTH_EMULATOR_HOST;
}
export function groupRounds(){
  return hostedPlanning() || process.env.TRIPMATE_GROUP_ROUNDS==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

export function teamIdeas(){
  return hostedPlanning() || process.env.TRIPMATE_TEAM_IDEAS==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

export function preparationEnabled(){
  return teamIdeas() && process.env.TRIPMATE_PREPARATION!=='off';
}
