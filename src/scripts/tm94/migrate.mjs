import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {FieldPath}=createRequire(new URL('../../services/api/package.json',import.meta.url))('firebase-admin/firestore');
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';

// Backfill only the public place ID projection. Re-read inside a transaction to preserve live edits.
export async function migratePlaces(db,{afterCheckpoint}={}){
  assert.ok(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    process.env.TRIPMATE_ADMIN==='on' && db===getFirebaseAdmin().db);
  const plans=db.collectionGroup('plans').orderBy(FieldPath.documentId()).select('placeIds').limit(40);
  // A failed page is replayed from its beginning. Rows already migrated are
  // skipped, so a checkpoint contains only the last completed page boundary.
  const bookmark=db.doc('tm94Migrations/placeIdsV1');
  const saved=(await bookmark.get()).get('after');
  let cursor=saved?db.doc(saved):null,updated=0,seen=0;
  do{
    const page=await (cursor?plans.startAfter(cursor):plans).get();
    for(const row of page.docs){
      if(!/^beta2Trips\/[^/]+\/plans\/current$/.test(row.ref.path))continue;
      seen++;
      if(Array.isArray(row.get('placeIds')))continue;
      updated+=await db.runTransaction(async tx=>{
        const fresh=await tx.get(row.ref);
        if(!fresh.exists || Array.isArray(fresh.get('placeIds')))return 0;
        const stops=fresh.get('activities');
        if(!Array.isArray(stops))throw Error('Unexpected legacy itinerary');
        const ids=[...new Set(stops.flatMap(stop=>typeof stop.placeId==='string'?[stop.placeId]:[]))];
        tx.update(row.ref,{placeIds:ids});
        return 1;
      });
    }
    const next=page.size===40?page.docs.at(-1).ref:null;
    if(next || cursor)await db.runTransaction(async tx=>{
      const value=(await tx.get(bookmark)).get('after');
      if(value!==cursor?.path)throw Error('Another migration changed the checkpoint');
      if(next)tx.set(bookmark,{after:next.path});
      else tx.delete(bookmark);
    });
    cursor=next;
    if(cursor)await afterCheckpoint?.({seen,updated});
  }while(cursor);
  return {seen,updated,resumed:!!saved};
}
