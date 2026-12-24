// Isolated QA only. No object-store client, deletion, or production mode.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
import {mediaIntent} from '../packages/api-contract/social.ts';

assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert(usesFirebaseEmulators());
const {db}=getFirebaseAdmin();
const day=86_400_000,now=Date.now(),root=db.collection('beta2Media');
assert.equal((await root.limit(1).get()).size,0,'A fresh QA emulator is required');

// Deliberately small pages exercise the stable cursor without real user content.
const slot=n=>'demo-media-'+String(n).padStart(3,'0');
const seed=db.batch();
for(let n=0;n<15;n++){
  const row={uid:'demo-author',targetId:'demo-activity',index:n,scope:n%2?'trip':'post',mime:'image/webp',
    sha256:'e'.repeat(64),bytes:1024,createdAt:now-8*day};
  Object.assign(row,[
    {},{createdAt:now-day},{lastIntentAt:now-1000},{memoryId:'demo-memory'},
    {postId:'demo-post'},{storyId:'demo-story'},{retiring:true},{removedAt:now-1000},
    {currentTripMedia:slot(9)}, {}, {}, {}, {}, {}, {createdAt:'legacy'},
  ][n]);
  seed.create(root.doc(slot(n)),row);
}
seed.create(db.doc('beta2Posts/demo-post'),{mediaIds:[slot(10)]});
seed.create(db.doc('beta2Stories/demo-story'),{photoId:slot(11),expiresAt:now-day});
seed.create(db.doc('beta2Accounts/demo-author/memories/demo-memory'),{mediaIds:[slot(12)]});
seed.create(db.doc('beta2Trips/demo-activity/albumGrants/sample'),{mediaId:slot(13)});
await seed.commit();

async function classify(tx,doc){
  const {uid,createdAt,lastIntentAt,...intent}=doc.data();
  if(['storyId','memoryId','bookingId','postId','retiring','retiredAt','removedAt','currentTripMedia'].some(key=>key in intent))return 'linkedOrRetiring';
  if(!uid || !mediaIntent.safeParse(intent).success || !Number.isSafeInteger(createdAt) || createdAt<=0 ||
    (lastIntentAt!==undefined && (!Number.isSafeInteger(lastIntentAt) || lastIntentAt<createdAt)))return 'unknown';
  // Seven days is a QA test threshold, not authorization for a retention policy.
  if(Math.max(createdAt,lastIntentAt??0)>now-7*day)return 'recent';
  const lookups=[
    root.where('currentTripMedia','==',doc.id),
    db.collection('beta2Posts').where('mediaIds','array-contains',doc.id),
    db.collection('beta2Stories').where('photoId','==',doc.id),
    db.collectionGroup('memories').where('mediaIds','array-contains',doc.id),
    db.collectionGroup('albumGrants').where('mediaId','==',doc.id),
  ];
  for(const query of lookups)if(!(await tx.get(query.limit(1).select())).empty)return 'reverseReference';
  // The browser can still have a draft. Never treat this result as safe to delete.
  return 'manualReview';
}
async function dryRun(){
  return db.runTransaction(async tx=>{
    let cursor;
    const counts={},pages=[],candidates=[];
    do{
      let query=root.orderBy('__name__').limit(4);
      if(cursor)query=query.startAfter(cursor);
      const batch=await tx.get(query);
      if(batch.empty)break;
      pages.push(batch.size);
      for(const doc of batch.docs){
        const kind=await classify(tx,doc);
        counts[kind]=(counts[kind]??0)+1;
        if(kind==='manualReview')candidates.push(doc.id);
      }
      cursor=batch.docs.at(-1);
    }while(cursor);
    return {pages,counts,candidates};
  },{readOnly:true});
}
const versions=async()=> (await root.orderBy('__name__').get()).docs.map(doc=>[doc.id,doc.updateTime.toDate().toISOString(),doc.updateTime.nanoseconds]);
const before=await versions();
const report=await dryRun();
assert.deepEqual(report.pages,[4,4,4,3]);
assert.deepEqual(report.candidates,[slot(0)]);
assert.deepEqual(report.counts,{linkedOrRetiring:6,recent:2,reverseReference:5,unknown:1,manualReview:1});
assert.deepEqual(await dryRun(),report);
assert.deepEqual(await versions(),before);
// A draft became a post between audits. Last run's candidate must disappear.
await db.doc('beta2Posts/new-draft').create({mediaIds:[slot(0)]});
const changed=await dryRun();
assert.deepEqual(changed.candidates,[]);
assert.equal(changed.counts.reverseReference,6);
assert.deepEqual(await versions(),before);
await mkdir('.local/m1/media-review',{recursive:true});
await writeFile('.local/m1/media-review/result.json',JSON.stringify({checks:{
  pages:report.pages,counts:report.counts,repeatIdentical:true,mediaVersionsUnchanged:true,
  afterAttachment:changed.counts,objectsDeleted:0,fixtureGraceDays:7},errors:[]},null,2)+'\n');
console.log('B02 media dry run passed');
await db.terminate();
