import type { Firestore } from 'firebase-admin/firestore';
import { tripReadResult } from '@tripmate/api-contract';
import { preparationEnabled, teamIdeas, groupRounds, resolveTripAccess, scheduledSummary } from './trip-access.ts';
import { writeKey } from './accounts.ts';
import { readGuide } from './guides.ts';

export async function readTrip(db: Firestore, uid: string, id: string) {
  return db.runTransaction(async tx => {
    const access = await resolveTripAccess(db, tx, uid, id);
    if (!access) return null;
    const path = access.role === 'VIEWER' ? 'projections' : 'plans';
    const plan = (await tx.get(db.doc(`beta2Trips/${id}/${path}/current`))).data();
    if (!plan || plan.revision !== access.trip.revision) return null;
    const trip = access.role === 'VIEWER' ? plan.trip : access.trip;
    const result = tripReadResult.safeParse({ role: access.role,
      ...(preparationEnabled() && access.role!=='VIEWER' && {preparation:true}),
      ...(teamIdeas() && access.role!=='VIEWER' && {teamIdeas:true}),
      ...(groupRounds() && access.role!=='VIEWER' && {groupRounds:true}),
      ...(plan.priorOrder && plan.priorOrder.actor===writeKey(uid,id) && (access.role==='OWNER' || access.role==='EDITOR') &&
        {undoOrderFrom:plan.priorOrder.first}),
      grantVersion: process.env.TRIPMATE_SELF_LEAVE === 'off' ? undefined : access.grantVersion,
      trip: scheduledSummary({ ...trip, id }, plan.activities), activities: plan.activities });
    if (!result.success) return null;
    // Copied activities belong to this trip. A live attribution link is
    // separate and must be checked for the current reader on each read.
    const source = result.data.trip.source;
    if (source) {
      const guide = await readGuide(db, source.guideId, uid, source.version, tx);
      if (!guide) delete result.data.trip.source;
      else source.author = guide.data.author.handle;
    }
    return result.data;
  }, { readOnly: true });
}
