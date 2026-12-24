import {resolveEditorial} from './place-detail.ts';
import type { Firestore } from 'firebase-admin/firestore';
import { tripReadResult } from '@tripmate/api-contract';
import { offlineGrant, groupAlbum, guideRemix, preparationEnabled, teamIdeas, groupRounds, resolveTripAccess, scheduledSummary } from './trip-access.ts';
import { writeKey } from './accounts.ts';
import { readGuide, copySource } from './guides.ts';

export async function readTrip(db: Firestore, uid: string, id: string) {
  return db.runTransaction(async tx => {
    const access = await resolveTripAccess(db, tx, uid, id);
    if (!access) return null;
    const path = access.role === 'VIEWER' ? 'projections' : 'plans';
    const plan = (await tx.get(db.doc(`beta2Trips/${id}/${path}/current`))).data();
    if (!plan || plan.revision !== access.trip.revision) return null;
    const trip = access.role === 'VIEWER' ? plan.trip : access.trip;
    const source=access.role==='VIEWER' ? null : await copySource(db,tx,id,trip);
    const copyPreferences=access.role==='OWNER' && guideRemix() && source
      ? (await tx.get(db.doc('beta2Trips/'+id+'/copyPreferences/'+uid))).data() : undefined;
    const grant=offlineGrant(access,uid,id);
    const result = tripReadResult.safeParse({ role: access.role,
      ...(grant && {offlineGrant:grant,...(access.expiresAt && {offlineUntil:Math.floor(access.expiresAt)})}), ...(copyPreferences && {copyPreferences}),
      ...(preparationEnabled() && access.role!=='VIEWER' && {preparation:true}),
      ...(teamIdeas() && access.role!=='VIEWER' && {teamIdeas:true}),
      ...(groupAlbum() && access.role!=='VIEWER' && {groupAlbum:true,...(process.env.TRIPMATE_RECAP!=='off' && {recap:true})}),
      ...(groupRounds() && access.role!=='VIEWER' && {groupRounds:true}),
      ...(plan.priorOrder && plan.priorOrder.actor===writeKey(uid,id) && (access.role==='OWNER' || access.role==='EDITOR') &&
        {undoOrderFrom:plan.priorOrder.first}),
      grantVersion: process.env.TRIPMATE_SELF_LEAVE === 'off' ? undefined : access.grantVersion,
      trip: scheduledSummary({ ...trip, id, source:undefined }, plan.activities), activities: plan.activities });
    if (!result.success) return null;
    for(const stop of result.data.activities){
      if(stop.editorial && !resolveEditorial(stop.editorial))delete stop.editorial;
    }
    // Copied activities belong to this trip. A live attribution link is
    // separate and must be checked for the current reader on each read.
    if (source) {
      const guide = await readGuide(db, source.guideId, uid, source.version, tx);
      if(guide)result.data.trip.source={guideId:guide.data.id,version:guide.data.version,title:guide.data.title,author:guide.data.author.handle};
    }
    return result.data;
  }, { readOnly: true });
}
