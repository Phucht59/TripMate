import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {call} from '../m6-pilot.mjs';
import {drain,backfill} from '../../services/api/src/disc/worker.ts';
import {eraseDiscovery} from '../../services/api/src/disc/privacy.ts';
import {itemRef,jobRef,subject} from '../../services/api/src/disc/outbox.ts';
import {digest} from '../../services/api/src/accounts.ts';
import {day} from '../../services/api/src/disc/learning.ts';
import {sweep} from '../../services/api/src/disc/feedback.ts';

const key=()=>randomBytes(10).toString('hex');
export async function privacyTest({db,story,reader,writer,load,wait,report,login}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  const uid='beta2-demo-ux10',actor=await login(9);
  const settings='/v1/account/discovery';
  const prefs=db.doc('beta2Accounts/'+uid+'/settings/discovery');
  const receipts=db.doc('discFeedback/'+digest(['feedback',uid]));
  const path='/v1/posts/'+story.id;
  const request=db.doc('accountDeletionRequests/'+uid);
  const begin=(mode='on')=>{
    const r=spawnSync(process.execPath,['--experimental-strip-types','services/api/privacy-operator.ts','begin',uid],
      {timeout:30000,encoding:'utf8',windowsHide:true,env:{...process.env,TRIPMATE_DISC:mode}});
    assert.equal(r.status,0,r.stderr.slice(-600));
  };
  await call(actor,settings,{...await call(actor,settings),personalized:true,operationId:key()},'PUT');
  assert.equal((await prefs.get()).get('personalized'),true);
  const create=()=>call(actor,'/v1/community',{operationId:key(),visibility:'public',kind:'status',
    body:'Hạ Long. Đi thuyền ngắm bình minh lúc 5h30. Nên hỏi giá trước khi chèo kayak, vé 80k, mang theo nước và đi bộ ra bến.',
    placeIds:['ha-long'],mediaIds:[],guideId:null});
  const mine=await create();
  await wait(600);await drain(db,{batch:20});
  const ref=itemRef(db,'post',mine.id),control=itemRef(db,'post',story.id);
  const snapshot=(await ref.get()).data();
  assert.equal(snapshot.owner,uid);
  const trials=db.doc('discTrials/'+snapshot.fingerprint);
  assert((await trials.get()).exists);
  const view=async()=>{
    const card=(await load(actor)).items.find(c=>c.id===story.id);
    assert(card);
    await wait(1100);
    await call(actor,'/v1/discovery/feedback',{events:['seen','open'].map(action=>({action,display:card.display}))});
  };
  await view();
  const save=enabled=>call(actor,'/v1/saved/post/'+story.id,{enabled},'PUT');
  await save(true);
  assert((await prefs.get()).get('learning')[0].kept);
  // Advance only the cleanup clock, leaving the actual account and bookmark intact.
  await sweep(db,Date.now()+8*day);
  assert(!(await receipts.get()).exists);
  assert((await prefs.get()).get('learning')[0].kept);
  await save(false);
  assert.deepEqual((await prefs.get()).get('learning')??[],[],'undo after receipt expires');
  await view();
  assert((await receipts.get()).exists);
  assert((await prefs.get()).get('learning').length);
  await call(actor,path+'/comments',{operationId:key(),body:'Xin info quán',placeIds:[]});
  const thread=db.doc('discJobs/thread_'+story.id);
  await thread.update({due:Date.now()-1});
  await drain(db,{batch:20});
  assert.equal((await control.get()).get('discussion.useful'),1);
  const pending=await create();
  assert((await jobRef(db,'post',pending.id).get()).exists);
  const shown=async()=> (await load(reader)).items.some(c=>c.id===mine.id);
  assert(await shown());
  assert(!(await request.get()).exists);
  await request.create({status:'requested'});
  await assert.rejects(eraseDiscovery(db,uid),/Disable before/);
  assert((await receipts.get()).exists && (await ref.get()).exists);
  const batch=db.batch();
  for(let i=0;i<23;i++)batch.create(db.doc('discRestrictions/post_lost'+i),{subject:subject(uid),active:true});
  const other=db.doc('discRestrictions/post_control');
  batch.create(other,{subject:subject('beta2-demo-ux2'),active:true});
  await batch.commit();
  begin('off');
  assert.equal((await request.get()).get('discoveryCleanup'),'done','cleanup must run during rollback');
  assert(!(await receipts.get()).exists);
  assert(!(await trials.get()).exists);
  assert((await thread.get()).exists);
  assert.equal((await control.get()).get('discussion'),null);
  begin('off');
  begin();
  assert.equal((await request.get()).get('status'),'processing');
  assert.equal((await request.get()).get('discoveryCleanup'),'done');
  assert.equal((await db.collection('discRestrictions').where('subject','==',subject(uid)).limit(1).get()).size,0);
  assert((await other.get()).exists);
  assert(!(await receipts.get()).exists);
  assert(!(await prefs.get()).get('learning'));
  assert(!(await ref.get()).exists);
  assert(!(await trials.get()).exists);
  assert(!(await jobRef(db,'post',pending.id).get()).exists);
  assert(!await shown());
  await call(actor,settings,undefined,'GET',403);
  await call(reader,'/v1/posts/'+mine.id,undefined,'GET',404);
  assert((await db.doc('beta2Posts/'+mine.id).get()).exists);
  assert((await control.get()).exists);
  assert.equal((await call(writer,path)).id,story.id);
  await thread.update({due:Date.now()-1});
  await drain(db,{batch:20});
  assert.equal((await control.get()).get('discussion.useful'),0);
  let done=false;
  for(let i=0;i<15 && !done;i++)done=(await backfill(db,'post',10)).done;
  assert(done);
  assert(!(await jobRef(db,'post',mine.id).get()).exists);
  assert(!(await jobRef(db,'post',pending.id).get()).exists);
  report.privacy={cleanupDuringRollback:true,lateUndoDay:8,processing:true,repeat:true,readerDenied:true,blockedBeforeDisable:true,orphanRestrictions:23,otherRestrictionIntact:true,projectionRemoved:true,
    feedbackRemoved:true,learningRemoved:true,trialRemoved:true,pendingRemoved:true,sharedSourceIntact:true,
    commentRecounted:true,backfillSkipped:true};
}
