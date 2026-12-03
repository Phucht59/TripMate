import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, access, mkdtemp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, collection, getDocFromServer, getDocsFromServer, serverTimestamp, setDoc, updateDoc,
  Timestamp, writeBatch } from 'firebase/firestore';
import { publishB04 } from '../publish-b04.mjs';
import { editDigest } from '../plan-b06.mjs';
import { processEdit } from '../editor-b06.mjs';
import { disableFixtureAccount, pruneRecoveryJournal, purgePost, purgeTrip } from '../privacy-b12.mjs';
import { currentPolicy, projectBackup, reconcile, requireFreshAuthority, scanSensitive, seal, unseal, writeArchive } from '../recovery-b12.mjs';
import { environment, readSnapshot } from '../recovery-snapshot-b12.mjs';

if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' || process.env.GCLOUD_PROJECT !== environment ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') throw new Error('Use the executable sandbox suite');
const rules = readFileSync(new URL('../firestore.rules',import.meta.url),'utf8');
const read = async (db,path) => (await getDocFromServer(doc(db,path))).data();
const id = db => doc(collection(db,'tripMeta')).id;
const retired = (op,uid='owner') => `users/${uid}/retiredOperations/${op}`;
const journal = (op,uid='owner') => `users/${uid}/recoveryJournal/${op}`;
let env,release;
const actor = name => env.authenticatedContext(name).firestore();
async function operator(run) {
  let result;
  await env.withSecurityRulesDisabled(async context => {result=await run(context.firestore());});
  return result;
}
before(async () => {
  env = await initializeTestEnvironment({projectId:environment,firestore:{rules,host:'127.0.0.1',port:8080}});
});
beforeEach(async () => {
  await env.clearFirestore();
  release = await operator(async db => {
    await Promise.all([['owner','mira'],['viewer','theo'],['other','jun']].map(([uid,profileId]) =>
      setDoc(doc(db,'members',uid),{profileId,enabled:true})));
    return publishB04(db);
  });
});
after(async () => {if(env) await env.cleanup();});

function bindings(db, op=id(db), target=id(db), issuedAt=Timestamp.now()) {
  const hash = value => createHash('sha256').update(value).digest('hex');
  const draft = {title:'Independent fixture itinerary',destinationId:'porto-vela',destinationName:'Porto Vela',
    origin:null,zone:'Europe/Lisbon',startDay:null};
  const digest=hash(['create-v1',draft.destinationId,draft.zone,'-','-',hash(draft.title),hash(draft.destinationName)].join('|'));
  return {op,draft,record:{environment,targetId:target,kind:'CREATE',base:0,issuedAt,digest}};
}
function create(db,{op,draft,record}) {
  const target = record.targetId;
  const batch = writeBatch(db);
  batch.set(doc(db,'tripMeta',target),{schema:1,ownerId:'owner',state:'OPEN',revision:1,
    ...draft,createOperationId:op,lastOperationId:op,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  batch.set(doc(db,'tripPlans',target),{schema:1,tripId:target,days:[{label:'Start planning',stops:[]}]});
  batch.set(doc(db,'users/owner/tripOperations',op),{kind:'CREATE',targetId:target,
    issuedAt:record.issuedAt,revision:1,committedAt:serverTimestamp()});
  return batch.commit();
}
async function deleteIntent(db,trip) {
  const op=id(db),batch=writeBatch(db);
  batch.set(doc(db,'tripMeta',trip),{schema:1,ownerId:'owner',state:'DELETION_PENDING',revision:2,
    lastOperationId:op,updatedAt:serverTimestamp()});
  batch.set(doc(db,'users/owner/tripOperations',op),{kind:'DELETE',targetId:trip,
    issuedAt:Timestamp.now(),revision:2,committedAt:serverTimestamp()});
  await assertSucceeds(batch.commit());
}

test('B12-R01 protected journal, fresh process reconciliation and no retired operation reuse', async () => {
  const owner=actor('owner'), other=actor('other');
  const entry=bindings(owner);
  const ref=doc(owner,journal(entry.op));
  await assertFails(setDoc(ref,{...entry.record,title:entry.draft.title}));
  await assertSucceeds(setDoc(ref,entry.record));
  await assertFails(updateDoc(ref,{digest:'f'.repeat(64)}));
  await assertFails(getDocFromServer(doc(other,ref.path)));
  await assertFails(getDocsFromServer(collection(owner,'users/owner/recoveryJournal')));
  const stale=bindings(owner,id(owner),id(owner),Timestamp.fromMillis(Date.now()-25*3600000));
  await assertFails(setDoc(doc(owner,journal(stale.op)),stale.record));
  // Commit without observing the receipt in this client. Reauthenticate in
  // new OS processes to collect the result and verify the account boundary.
  await assertFails(create(owner,{...entry,draft:{...entry.draft,title:'Altered fixture retry'}}));
  await assertSucceeds(create(owner,entry));
  const child=fileURLToPath(new URL('b12-restart.mjs',import.meta.url));
  const outcome=principal => execFileSync(process.execPath,[child,principal,'owner',entry.op],{encoding:'utf8',timeout:14000}).trim();
  assert.equal(outcome('other'),'denied');
  assert.equal(outcome('owner'),'confirmed');
  const editOp=id(owner), trip=entry.record.targetId;
  const changes=[{type:'add-item',id:trip+':i:'+'a'.repeat(24),bucket:trip+':d0',title:'Local fixture activity',
    placeId:null,duplicate:false,timing:{mode:'FLEXIBLE_LOCAL',minute:600,duration:null,instant:null}}];
  const issuedAt=Timestamp.fromMillis(Date.now()), digest=editDigest(changes);
  await assertSucceeds(setDoc(doc(owner,journal(editOp)),{environment,targetId:trip,kind:'EDIT',base:1,issuedAt,digest}));
  const edit=`users/owner/editIntents/${editOp}`;
  const request={status:'pending',tripId:trip,base:1,issuedAt:issuedAt.toMillis(),digest,changes};
  await assertFails(setDoc(doc(owner,edit),{...request,digest:'f'.repeat(64)}));
  await assertSucceeds(setDoc(doc(owner,edit),request));
  assert.equal(await operator(db => processEdit(db,doc(db,edit))),'confirmed');
  assert.equal(execFileSync(process.execPath,[child,'owner','owner',editOp],{encoding:'utf8',timeout:14000}).trim(),'confirmed');
  assert.equal(await operator(db => pruneRecoveryJournal(db,'owner',()=>Date.now()+8*86400000)),5);
  assert.equal((await operator(db => read(db,retired(entry.op)))).retired,true);
  await assertFails(setDoc(doc(owner,journal(entry.op)),entry.record));
  await assertFails(create(owner,bindings(owner,entry.op)));
  console.log('B12_RESTART '+JSON.stringify({freshOwnerCreateProcess:'confirmed',freshOwnerEditProcess:'confirmed',freshOtherProcess:'denied',retiredReuse:'denied'}));
});

test('B12-I01 interrupted bounded cleanup hides Trip, share and Post before terminal cleanup', async () => {
  const owner=actor('owner'), viewer=actor('viewer');
  const item=bindings(owner), trip=item.record.targetId, view=id(owner);
  await assertSucceeds(create(owner,item));
  await operator(async db => {
    const batch=writeBatch(db);
    batch.set(doc(db,'tripPrivate',trip),{tripId:trip,revision:1,
      notes:[{itemId:null,text:'Erase this fixture note'}]});
    batch.set(doc(db,'tripShareStates',trip),{viewId:view,entries:[{uid:'viewer'}]});
    batch.set(doc(db,'tripShareBindings',view),{trip});
    batch.set(doc(db,'tripShareViews',view),{schema:1,revision:1,releaseId:release,
      policyDigest:(await read(db,'catalog/current')).digest});
    batch.set(doc(db,'tripGrants',view,'recipients','viewer'),{role:'VIEW',state:'ACTIVE',expiresAt:null});
    batch.set(doc(db,'users/viewer/sharedTripIndex',view),{schema:1});
    for(let i=0;i<19;i++) batch.set(doc(db,'users/owner/editIntents',id(db)),{tripId:trip,status:'rejected'});
    await batch.commit();
  });
  await assertSucceeds(getDocFromServer(doc(viewer,'tripShareViews',view)));
  await assertSucceeds(getDocFromServer(doc(owner,'tripPrivate',trip)));
  await deleteIntent(owner,trip);
  await assertFails(getDocFromServer(doc(owner,'tripPlans',trip)));
  await assertFails(getDocFromServer(doc(owner,'tripPrivate',trip)));
  await assertFails(getDocFromServer(doc(viewer,'tripShareViews',view)));
  assert.equal(await operator(db => purgeTrip(db,trip)),'pending');
  assert.equal((await read(owner,'tripMeta/'+trip)).state,'DELETION_PENDING');
  assert.equal(await operator(db => read(db,'users/viewer/sharedTripIndex/'+view)),undefined);
  assert.equal(await operator(db => read(db,'tripPrivate/'+trip)),undefined);
  // Same durable marker is visible to a fresh worker after interruption.
  await operator(async db => {
    assert.equal(await purgeTrip(db,trip),'pending');
    assert.equal(await purgeTrip(db,trip),'complete');
    assert.equal(await purgeTrip(db,trip),'complete');
  });
  assert.equal((await read(owner,'tripMeta/'+trip)).state,'DELETED');
  await assertSucceeds(updateDoc(doc(owner,'posts/reading-room'),{status:'deletion-pending'}));
  await assertFails(getDocFromServer(doc(viewer,'posts/reading-room/versions/v1')));
  await operator(async db => {
    assert.equal(await purgePost(db,'reading-room'),'pending');
    assert.equal(await purgePost(db,'reading-room'),'complete');
    await publishB04(db);
    assert.equal((await read(db,'posts/reading-room')).status,'removed');
    assert.equal(await read(db,'posts/reading-room/versions/v1'),undefined);
  });
  assert.equal(await operator(db => disableFixtureAccount(db,'owner')),'suppressed');
  await assertFails(getDocFromServer(doc(owner,'members/owner')));
});

test('B12-I02 sealed live snapshot, independently pinned suppression and isolated restore', async () => {
  const owner=actor('owner');
  const erased=bindings(owner), retained=bindings(owner);
  await assertSucceeds(create(owner,erased));
  await assertSucceeds(create(owner,retained));
  const view=id(owner);
  await operator(db => setDoc(doc(db,'tripGrants',view,'recipients','viewer'),{state:'ACTIVE',expiresAt:null}));
  const first=await readSnapshot();
  const old=projectBackup(first), earlier=currentPolicy(first);
  assert.ok(old.payload.rows.places['amber-quay'].address);
  assert.ok(old.payload.rows.posts['reading-room']);
  await deleteIntent(owner,erased.record.targetId);
  await assertSucceeds(updateDoc(doc(owner,'posts/reading-room'),{status:'deletion-pending'}));
  await operator(async db => {
    await setDoc(doc(db,'tripGrants',view,'recipients','viewer'),{state:'REVOKED',expiresAt:null});
    const catalog=await read(db,'catalog/current');
    const source=old.payload.rows.places['amber-quay'].sourceId;
    await updateDoc(doc(db,'catalog/current'),{[`sources.${source}.preparedPlaceFields`]:['name'],digest:'f'.repeat(64)});
    await disableFixtureAccount(db,'other');
    assert.notEqual(catalog.digest,'f'.repeat(64));
  });
  const current=currentPolicy(await readSnapshot());
  assert.throws(()=>requireFreshAuthority(earlier,current),/rolled back/);
  requireFreshAuthority(current,currentPolicy(await readSnapshot()));
  assert.throws(()=>reconcile(old,null,current.digest),/proof/);
  assert.throws(()=>reconcile(old,current,'b'.repeat(64)),/proof/);
  assert.throws(()=>reconcile(old,current,current.digest,()=>Date.now()+2*3600000),/cutoff/);
  assert.throws(()=>reconcile({...old,schema:0},current,current.digest),/corrupt/);
  assert.throws(()=>scanSensitive({memo:'contact fixture@example.net'}),/payload/);
  const secret=randomBytes(32);
  const home=fileURLToPath(new URL('../../data/backups/b12-tests/',import.meta.url));
  await mkdir(home,{recursive:true});
  const folder=await mkdtemp(join(home,'fixture-'));
  const backupPath=join(folder,'backup.b12'), policyPath=join(folder,'policy.b12'), isolated=join(folder,'isolated','candidate.b12');
  const bytes=seal(old,secret);
  assert.ok(!bytes.includes(Buffer.from('Independent fixture itinerary')));
  const damaged=Buffer.from(bytes); damaged[damaged.length-1]^=1;
  assert.throws(()=>unseal(damaged,secret));
  await writeArchive(backupPath,bytes);
  await writeArchive(policyPath,seal(current,secret));
  const candidate=reconcile(unseal(await readFile(backupPath),secret),unseal(await readFile(policyPath),secret),current.digest);
  await assert.rejects(writeArchive(isolated,seal(candidate,secret),{space:async()=>({blocks:10,bsize:4096,bavail:1})}),/disk/);
  await assert.rejects(writeArchive(isolated,seal(candidate,secret),{publish:async()=>{throw new Error('interrupted restore');}}),/interrupted/);
  await assert.rejects(access(isolated),{code:'ENOENT'});
  const started=performance.now();
  const retried=reconcile(unseal(await readFile(backupPath),secret),unseal(await readFile(policyPath),secret),current.digest);
  await writeArchive(isolated,seal(retried,secret));
  const restored=unseal(await readFile(isolated),secret);
  const restoreMs=Math.round((performance.now()-started)*10)/10;
  assert.equal(restored.digest,retried.digest);
  const rows=restored.payload.rows;
  assert.ok(rows.trips[retained.record.targetId]);
  assert.equal(rows.trips[erased.record.targetId],undefined);
  assert.equal(rows.members.other,undefined);
  assert.equal(rows.posts['reading-room'],undefined);
  assert.equal(rows.places['amber-quay'].address,undefined);
  assert.ok(rows.suppression[`grant:${view}:viewer`]);
  assert.equal(Object.keys(rows.operations).length,0);
  const after=await read(owner,'tripMeta/'+retained.record.targetId);
  assert.equal(after.revision,1);
  const report={...restored.payload.report,restoreMs,
    verifiedArchive:true, backupManifest:old.payload.manifest, archiveFolder:folder};
  console.log('B12_RESTORE '+JSON.stringify(report));
  secret.fill(0);
});
