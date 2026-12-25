import { readFileSync } from 'node:fs';
import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocFromServer, getDocs, setDoc, writeBatch, runTransaction } from 'firebase/firestore';

const projectId = 'demo-tripmate-foundation';
// Never let this destructive suite run against an unspecified or nonlocal store.
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.GCLOUD_PROJECT !== projectId) {
  throw new Error('Use scripts/verify.ps1 -WithEmulator; dedicated ephemeral demo only.');
}
let env;
const base = { ownerId: 'fixture-owner', state: 'OPEN', revision: 1, title: 'Synthetic city trip', lastOperationId: '' };
const trip = db => doc(db, 'spikeTrips/trip-a');
const receipt = (db, uid, op) => doc(db, `spikeActors/${uid}/receipts/${op}`);
const ctx = uid => env.authenticatedContext(uid).firestore();
const owner = () => ctx('fixture-owner');
const validReceipt = (revision, title) => ({ targetId: 'trip-a', kind: 'RENAME_SPIKE', baseRevision: revision, committedRevision: revision + 1, title });
async function seed(patch = {}) {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await Promise.all([
      setDoc(doc(db, 'members/fixture-owner'), {enabled: true}),
      setDoc(doc(db, 'members/fixture-member'), {enabled: true}),
      setDoc(doc(db, 'members/fixture-disabled'), {enabled: false}),
      setDoc(trip(db), {...base, ...patch}),
      setDoc(doc(db, 'tripPrivate/trip-a'), {note: 'synthetic private marker'})
    ]);
  });
}
function renameBatch(db, {uid = 'fixture-owner', op = 'op-1', revision = 1, title = 'Revised synthetic title', extra = {}, receiptExtra = {}} = {}) {
  const batch = writeBatch(db);
  batch.update(trip(db), { revision: revision + 1, title, lastOperationId: op, ...extra });
  batch.set(receipt(db, uid, op), {...validReceipt(revision, title), ...receiptExtra});
  return batch.commit();
}
async function assertUnchanged() {
  const snap = await getDoc(trip(owner()));
  assert.equal(snap.data().revision, 1);
  assert.equal(snap.data().title, base.title);
  // Verify physical absence using trusted test context, not a denied client read.
  await env.withSecurityRulesDisabled(async c => {
    assert.equal((await getDocs(collection(c.firestore(), 'spikeActors/fixture-owner/receipts'))).size, 0);
  });
}
before(async () => {
  env = await initializeTestEnvironment({projectId, firestore: {host:'127.0.0.1', port:8080, rules:readFileSync(new URL('../firestore.rules', import.meta.url),'utf8')}});
});
beforeEach(async () => { await env.clearFirestore(); await seed(); });
after(async () => { if (env) await env.cleanup(); });

test('FND-R01 owner member and owned trip readable; anonymous, outsider, disabled and other member denied', async () => {
  await assertSucceeds(getDoc(doc(owner(), 'members/fixture-owner')));
  await assertSucceeds(getDoc(trip(owner())));
  for (const db of [env.unauthenticatedContext().firestore(),ctx('fixture-outsider'),ctx('fixture-disabled'),ctx('fixture-member')]) {
    await assertFails(getDoc(trip(db)));
  }
});
test('FND-R02 broad list, private sibling and role elevation denied', async () => {
  const db = owner();
  await assertFails(getDocs(collection(db,'spikeTrips')));
  await assertFails(getDoc(doc(db,'tripPrivate/trip-a')));
  await assertFails(setDoc(doc(ctx('fixture-outsider'),'members/fixture-outsider'),{enabled:true}));
  await assertFails(setDoc(doc(db,'members/fixture-owner'),{enabled:true,role:'operator'}));
});
test('FND-R03 atomic rename plus receipt succeeds with matching revision and exact title', async () => {
  const db = owner();
  await assertSucceeds(renameBatch(db));
  const result = await getDoc(trip(db));
  assert.equal(result.data().revision,2);
  assert.equal(result.data().title,'Revised synthetic title');
  assert.deepEqual((await getDoc(receipt(db,'fixture-owner','op-1'))).data(),validReceipt(1,'Revised synthetic title'));
});
test('FND-R04 direct update without receipt and forged receipt alone fail with no half state', async () => {
  const db = owner();
  await assertFails(setDoc(trip(db),{...base,revision:2,title:'bad',lastOperationId:'bad'}));
  await assertFails(setDoc(receipt(db,'fixture-owner','bad'),validReceipt(1,'bad')));
  await assertUnchanged();
});
test('FND-R05 extra private field, owner change and mismatched receipt rejected atomically', async () => {
  for (const opts of [{extra:{privateNote:'forged'}},{extra:{ownerId:'fixture-member'}},{receiptExtra:{title:'different'}}]) {
    await assertFails(renameBatch(owner(),opts));
    await assertUnchanged();
  }
});
test('FND-R06 other member cannot edit or impersonate actor', async () => {
  await assertFails(renameBatch(ctx('fixture-member'),{uid:'fixture-member'}));
  await assertFails(renameBatch(ctx('fixture-member'),{uid:'fixture-owner'}));
  await assertUnchanged();
});
test('FND-R07 stale revision, replay with changed intent, and receipt overwrite rejected', async () => {
  const db=owner();
  await assertSucceeds(renameBatch(db));
  await assertFails(renameBatch(db,{op:'op-stale',revision:1}));
  await assertFails(renameBatch(db,{op:'op-1',revision:2,title:'changed'}));
  await assertFails(setDoc(receipt(db,'fixture-owner','op-1'),validReceipt(1,'forged')));
  assert.equal((await getDoc(trip(db))).data().revision,2);
});
test('FND-R08 closed target denies edit and receipt read (closure seeded by test operator only)', async () => {
  const db=owner();
  await assertSucceeds(renameBatch(db));
  await env.withSecurityRulesDisabled(async c=>setDoc(trip(c.firestore()),{...base,state:'CLOSED',revision:2,lastOperationId:'op-1',title:'Revised synthetic title'}));
  await assertFails(renameBatch(db,{op:'op-2',revision:2}));
  await assertFails(getDoc(receipt(db,'fixture-owner','op-1')));
});
test('FND-R09 two transactions expecting same revision: one commit and one explicit conflict', async () => {
  async function command(db, op, title) {
    const expectedRevision = 1;
    const target = trip(db);
    try {
      return await runTransaction(db, async tx => {
        const snapshot = await tx.get(target);
        if (snapshot.data().revision !== expectedRevision) throw new Error('REVISION_CONFLICT');
        tx.update(target, {revision: expectedRevision + 1, title, lastOperationId: op});
        tx.set(receipt(db, 'fixture-owner', op), validReceipt(expectedRevision, title));
        return op;
      });
    } catch (error) {
      if (error.code === 'permission-denied') {
        // A stale commit can hit the revision rule before the SDK retries the transaction.
        const latest = await getDocFromServer(target).catch(() => null);
        const current = latest?.data();
        if (current?.state === 'OPEN' && current.revision > expectedRevision) {
          throw new Error('REVISION_CONFLICT', {cause: error});
        }
      }
      throw error;
    }
  }
  const r=await Promise.allSettled([command(owner(),'op-a','A'),command(owner(),'op-b','B')]);
  assert.equal(r.filter(x=>x.status==='fulfilled').length,1);
  const failed=r.find(x=>x.status==='rejected');
  assert.match(String(failed.reason),/REVISION_CONFLICT/);
  assert.equal((await getDoc(trip(owner()))).data().revision,2);
  await env.withSecurityRulesDisabled(async c=>assert.equal((await getDocs(collection(c.firestore(),'spikeActors/fixture-owner/receipts'))).size,1));
});

test('DISC direct reads, lists and writes to server-only discovery records stay denied',async()=>{
  const uid='fixture-member';
  const records=[
    'discItems/post_example','discJobs/post_example','discControl/current','discControl/current/versions/1',
    'discControl/load','discTrials/example','discRestrictions/post_example','discReviews/example',
    'discFeedback/example','discPlaces/ha-long','discCheckpoints/post','beta2Reports/example',
    'beta2Accounts/'+uid+'/settings/discovery',
  ];
  const account='beta2Accounts/'+uid;
  const original={owner:uid,rank:55};
  await env.withSecurityRulesDisabled(async c=>{
    const store=c.firestore(),batch=writeBatch(store);
    batch.set(doc(store,account),{status:'active'});
    for(const path of records)batch.set(doc(store,path),original);
    await batch.commit();
  });
  const member=env.authenticatedContext(uid,{email_verified:true,firebase:{sign_in_provider:'password'}}).firestore();
  const guest=env.unauthenticatedContext().firestore();
  await assertSucceeds(getDocFromServer(doc(member,account)));
  await assertFails(getDocFromServer(doc(guest,account)));
  for(const store of [member,guest]){
    for(const path of records){
      await assertFails(getDocFromServer(doc(store,path)));
      await assertFails(getDocs(collection(store,path.slice(0,path.lastIndexOf('/')))));
      await assertFails(setDoc(doc(store,path),{...original,rank:100}));
      await assertFails(setDoc(doc(store,path+'-new'),original));
      const removal=writeBatch(store);
      removal.delete(doc(store,path));
      await assertFails(removal.commit());
    }
  }
  await env.withSecurityRulesDisabled(async c=>{
    const store=c.firestore();
    for(const path of records){
      assert.deepEqual((await getDocFromServer(doc(store,path))).data(),original);
      assert.equal((await getDocFromServer(doc(store,path+'-new'))).exists(),false);
    }
  });
});
