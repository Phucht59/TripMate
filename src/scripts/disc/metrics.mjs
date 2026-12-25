import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {enabled} from '../../services/api/src/disc/outbox.ts';
import {sessionFunnel} from '../../services/api/src/disc/funnel.ts';

// Offline report for the disposable pilot only. No public endpoint, actor,
// visit, trip, stop or place IDs. Refuse to present a truncated sample.
export async function metrics(db){
  assert(enabled() && db===getFirebaseAdmin().db);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const snapshot=await db.collection('discFeedback').limit(101).select('visits','rows').get();
  assert(snapshot.size<=100,'Increase the controlled sample before comparing this run');
  return sessionFunnel(snapshot.docs.map(doc=>doc.data()),Date.now());
}
