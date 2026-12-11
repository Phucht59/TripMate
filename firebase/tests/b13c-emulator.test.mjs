import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDocFromServer, increment, serverTimestamp, setDoc, Timestamp,
  updateDoc, writeBatch } from 'firebase/firestore';
import { accounts, database, dataset, namespace, operatorPlan, paths, project,
  ownerPath, renameDigest, review, titles, trip } from '../b13c/pilot.mjs';
import { api, scenario } from '../b13c/smoke.mjs';
import { envelope, measuredRest, meter } from '../b13e/accounting.mjs';

const loopback = 'http://127.0.0.1:8080';
if (process.env.TRIPMATE_RUN_KIND !== 'b13c-emulator' ||
    process.env.GCLOUD_PROJECT !== 'demo-tripmate-foundation' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') {
  throw new Error('Run through scripts/verify-cloud-pilot.ps1 on the loopback Emulator.');
}
const rules = readFileSync(new URL('../b13c/firestore.rules',import.meta.url),'utf8');
const seed = dataset('2026-12-01');
const ends = new Date(Date.now() + 900000).toISOString();
const get = (db,path) => getDocFromServer(doc(db,path));
const claims = {aud:project, firebase:{sign_in_provider:'password'}};
let env;
const actor = (role, config = claims) => env.authenticatedContext(accounts[role].uid, config).firestore();
const admin = task => env.withSecurityRulesDisabled(ctx => task(ctx.firestore()));
const marker = {project,review,sparkApproved:true,expiresAt:Timestamp.fromDate(new Date(ends))};

before(async () => {
  env = await initializeTestEnvironment({projectId:project, firestore:{host:'127.0.0.1',port:8080,rules}});
});
beforeEach(async () => {
  await env.clearFirestore();
  await admin(db => {
    const batch = writeBatch(db);
    for (const [path,data] of Object.entries(seed.documents)) batch.set(doc(db,path),data);
    batch.set(doc(db,paths.admission),marker);
    return batch.commit();
  });
});
after(async () => { await env?.cleanup(); });

test('B13C-E01 exact audience and password membership, private plans and unprivileged writes', async () => {
  const owner = actor('owner'), viewer = actor('viewer');
  await assertSucceeds(get(owner,paths.plan));
  await assertSucceeds(get(viewer,paths.projection));
  await assertFails(get(actor('outsider'),paths.catalog));
  await assertFails(get(actor('owner',{...claims,aud:'demo-tripmate-foundation'}),paths.plan));
  await assertFails(get(actor('owner',{...claims,firebase:{sign_in_provider:'google.com'}}),paths.plan));
  await assertFails(get(viewer,paths.plan));
  await assertFails(get(owner,paths.projection));
  await assertFails(setDoc(doc(owner,paths.admission),marker));
  await assertFails(setDoc(doc(owner,paths.viewerMember),{enabled:false}));
  await assertFails(setDoc(doc(owner,paths.grant),{state:'REVOKED'}));
  await assertFails(updateDoc(doc(owner,paths.projection),{revision:2}));
  await assertFails(setDoc(doc(owner,'tripMeta/AnotherTrip000000001'),seed.documents[paths.meta]));
  await assertFails(setDoc(doc(owner,'users/' + accounts.owner.uid + '/bookmarks/place:pilot-quay'),{}));
  await assertFails(setDoc(doc(owner,'users/' + accounts.owner.uid + '/editIntents/SomeOperation0000001'),{}));
  await admin(db => updateDoc(doc(db,paths.admission),{review:'different-review'}));
  await assertFails(get(owner,paths.plan));
  await admin(db => updateDoc(doc(db,paths.admission),{review,expiresAt:Timestamp.fromMillis(Date.now()-5000)}));
  await assertFails(get(viewer,paths.projection));
  await assertFails(setDoc(doc(owner,'users/' + accounts.owner.uid + '/recoveryJournal/SomeOperation0000001'),{
    environment:namespace,kind:'EDIT',targetId:trip,base:1,issuedAt:Timestamp.now(),digest:'a'.repeat(64),
  }));
});

test('B13C-E02 stale or inconsistent operator grant denies, including a state-only revoke', async () => {
  const viewer = actor('viewer');
  await assertSucceeds(get(viewer,paths.projection));
  await admin(db => updateDoc(doc(db,paths.grant),{accessRevision:2}));
  await assertFails(get(viewer,paths.projection));
  await admin(db => updateDoc(doc(db,paths.grant),{accessRevision:1}));
  await admin(db => updateDoc(doc(db,paths.state),{entries:[{
    uid:accounts.viewer.uid,state:'REVOKED',accessRevision:1,
  }]}));
  await assertFails(get(viewer,paths.projection));
  await admin(db => updateDoc(doc(db,paths.state),{entries:seed.documents[paths.state].entries}));
  await admin(db => updateDoc(doc(db,paths.ownerMember),{status:'disabled'}));
  await assertFails(get(viewer,paths.projection));
  await admin(db => deleteDoc(doc(db,paths.admission)));
  await assertFails(get(actor('owner'),paths.plan));
});

function mockAuth(options) {
  const {email} = JSON.parse(options.body);
  const role = Object.values(accounts).find(row => row.email === email);
  assert.ok(role);
  const header = Buffer.from(JSON.stringify({alg:'none',type:'JWT'})).toString('base64url');
  const now = Math.floor(Date.now()/1000);
  const payload = Buffer.from(JSON.stringify({...claims, iss:'https://securetoken.google.com/' + project,
    sub:role.uid,user_id:role.uid,iat:now,auth_time:now,exp:now+900})).toString('base64url');
  return Response.json({email,localId:role.uid,idToken:header + '.' + payload + '.'});
}

test('B13C-E03 independent smoke protocol runs R1–R5 against Rules on loopback', async () => {
  const ledger = meter(envelope.rest);
  const client = api({web:{apiKey:'emulator-only'}, expiresAt:Date.parse(ends),
    fetcher:measuredRest(async (target,options) => {
      const url = new URL(target);
      if (url.origin === 'https://identitytoolkit.googleapis.com') return mockAuth(options);
      assert.equal(url.origin,'https://firestore.googleapis.com');
      assert.ok(url.pathname.startsWith('/v1/' + database + '/documents'));
      return fetch(loopback + url.pathname + url.search,options);
    }, ledger)});
  const plan = operatorPlan(seed), stages = [];
  const operator = async action => {
    if (action === 'restoreStaleProjection') {
      await admin(async db => assert.equal((await get(db,paths.projection)).exists(),false));
    }
    const result = await fetch(loopback + '/v1/' + database + '/documents:commit',{
      method:'POST', headers:{authorization:'Bearer owner','content-type':'application/json'},
      body:JSON.stringify(plan[action]), signal:AbortSignal.timeout(10000),
    });
    assert.equal(result.status,200,'Operator step ' + action);
    await result.body.cancel();
  };
  await scenario(client,{owner:'local',viewer:'local',outsider:'local'},seed,{expiresAt:ends},operator,
    (check,details) => stages.push({check,...details}));
  assert.deepEqual(stages.filter(row => row.revision).map(row => row.revision),[1,2,3,4,5]);
  assert.equal(client.usage.renameAttempts,5);
  assert.equal(client.usage.deletes,0);
  const charged = ledger.snapshot();
  assert.equal(charged.requests, client.usage.requests);
  assert.equal(charged.writes, client.usage.writes);
  assert.equal(charged.retries, 1);
  await admin(async db => {
    assert.equal((await get(db,paths.projection)).data().revision,3);
    assert.equal((await get(db,paths.admission)).data().sparkApproved,false);
  });
  console.log(JSON.stringify({mode:'LOOPBACK_REST_MOCK_AUTH',usage:client.usage,accounting:charged,stages}));
});

test('B13C-E04 a prebound receipt cannot authorize a partial, leaking or closed rename', async () => {
  const owner = actor('owner');
  const id = 'PilotRename000000001';
  const issued = Timestamp.now(), digest = renameDigest(titles[1]);
  const binding = doc(owner,ownerPath('recoveryJournal/' + id));
  const receipt = doc(owner,ownerPath('tripOperations/' + id));
  const plan = doc(owner,paths.plan);
  const days = structuredClone(seed.documents[paths.plan].days);
  days[0].stops[0].title = titles[1];
  await assertSucceeds(setDoc(binding,{environment:namespace,kind:'EDIT',targetId:trip,
    base:1,issuedAt:issued,digest}));
  const operation = {kind:'EDIT',targetId:trip,revision:2,issuedAt:issued.toMillis(),
    committedAt:serverTimestamp(),dayIndex:0,stopIndex:0,digest};
  const commit = ({projectionFields = {}, omitProjection = false} = {}) => {
    const batch = writeBatch(owner);
    batch.update(doc(owner,paths.meta),{revision:2,planRevision:2,lastOperationId:id,updatedAt:serverTimestamp()});
    batch.update(plan,{revision:2,days});
    batch.set(receipt,operation);
    if (!omitProjection) batch.update(doc(owner,paths.projection),{revision:increment(1),...projectionFields});
    return batch.commit();
  };
  await assertFails(commit({omitProjection:true}));
  await assertFails(commit({projectionFields:{privateTitle:titles[1]}}));
  await assertFails(updateDoc(plan,{revision:2,days}));
  await assertFails(setDoc(receipt,operation));
  await admin(db => updateDoc(doc(db,paths.admission),{sparkApproved:false}));
  await assertFails(commit());
  await assertFails(get(owner,binding.path));
  await admin(async db => {
    const state = (await get(db,paths.meta)).data();
    assert.equal(state.revision,1);
    assert.equal((await get(db,receipt.path)).exists(),false);
  });
  await admin(db => updateDoc(doc(db,paths.admission),{sparkApproved:true}));
  await assertSucceeds(commit());
  await assertFails(commit());
});
