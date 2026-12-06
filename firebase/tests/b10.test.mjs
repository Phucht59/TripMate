import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, disableNetwork, doc, enableNetwork, getDocFromServer, getDocsFromServer,
  limit, query, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { processEdit } from '../editor-b06.mjs';
import { editDigest } from '../plan-b06.mjs';
import { publishB04 } from '../publish-b04.mjs';
import { purgeTrip } from '../privacy-b12.mjs';
import { grantStatus, processShare, safeViewerItinerary } from '../share-b10.mjs';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.GCLOUD_PROJECT !== projectId) throw new Error('Use the ephemeral local runner');

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const start = 20802;
let env, release;
const cfg = rules => ({projectId, firestore:{host:'127.0.0.1', port:8080, rules}});
const principal = uid => env.authenticatedContext(uid).firestore();
const admin = task => env.withSecurityRulesDisabled(context => task(context.firestore()));
const read = async (db, path) => (await getDocFromServer(doc(db,path))).data();
const id = db => doc(collection(db,'tripMeta')).id;
const view = key => 'tripShareViews/' + key;
const grant = (key, uid = 'viewer') => 'tripGrants/' + key + '/recipients/' + uid;
const index = (key, uid = 'viewer') => 'users/' + uid + '/sharedTripIndex/' + key;
const payload = (kind, payload) => ({kind, payload, issuedAt: Date.now(), status:'pending'});
const path = (uid, op) => 'users/' + uid + '/shareIntents/' + op;

async function stage(uid, kind, data) {
  const user = principal(uid), op = id(user);
  const ref = path(uid, op), body = payload(kind, data);
  await assertSucceeds(setDoc(doc(user, ref), body));
  return {op, ref, body};
}
async function command(uid, kind, data) {
  const item = await stage(uid, kind, data);
  await admin(db => processShare(db, doc(db,item.ref)));
  return {...(await read(principal(uid),item.ref)), ...item};
}
const review = (trip, {handle='theo', expires=null}={}) =>
  command('owner','preview',{trip,handle,expires});
const approve = preview => ({trip:preview.trip,preview:preview.op,digest:preview.digest});
async function share(trip, settings) {
  const preview = await review(trip,settings);
  assert.equal(preview.status, 'ready');
  const result = await command('owner','grant',approve(preview));
  assert.equal(result.status,'confirmed');
  return {preview, result};
}

async function createTrip() {
  const user = principal('owner');
  const source = await read(user, 'catalogReleases/' + release + '/tripSources/guide:weekend-by-the-water:v2');
  const trip = id(user), op = id(user);
  const batch = writeBatch(user);
  const origin = Object.fromEntries(['releaseId','key','digest','version','kind','sourceId','rightsVersion',
    'policy','title','attribution'].map(key => [key,source[key]]));
  batch.set(doc(user,'tripMeta',trip), {schema:1, ownerId:'owner', state:'OPEN', revision:1,
    title:'Private family plan', origin, destinationId:source.destinationId, destinationName:source.destinationName,
    startDay:start, zone:'Europe/Lisbon', createOperationId:op, lastOperationId:op,
    updatedAt:serverTimestamp(),createdAt:serverTimestamp()});
  batch.set(doc(user,'tripPlans',trip), {schema:1,tripId:trip,days:source.days});
  batch.set(doc(user,'users','owner','tripOperations',op), {kind:'CREATE',targetId:trip,revision:1,
    issuedAt:Timestamp.now(),committedAt:serverTimestamp()});
  await assertSucceeds(batch.commit());
  return trip;
}
async function enqueueEdit(trip, revision = 1) {
  const owner = principal('owner');
  const ref = 'users/owner/editIntents/' + id(owner);
  const changes = [{type:'add-item',id:trip + ':i:' + 'a'.repeat(24), bucket:trip + ':d0',
    title:'Amber Quay',placeId:'amber-quay',duplicate:true,
    timing:{mode:'FLEXIBLE_LOCAL',minute:810,duration:45,instant:null}}];
  await assertSucceeds(setDoc(doc(owner,ref),{status:'pending',tripId:trip,base:revision,
    issuedAt:Date.now(),digest:editDigest(changes),changes}));
  return ref;
}
async function lifecycle(trip, state, revision) {
  const user = principal('owner'), op = id(user);
  const batch = writeBatch(user);
  const fields = {state,revision,updatedAt:serverTimestamp(),lastOperationId:op};
  if (state === 'DELETION_PENDING') {
    batch.set(doc(user,'tripMeta',trip), {schema:1,ownerId:'owner',...fields});
  } else batch.update(doc(user,'tripMeta',trip), fields);
  batch.set(doc(user,'users','owner','tripOperations',op), {
    kind:state === 'CLOSED' ? 'CLOSE' : 'DELETE', targetId:trip,revision,
    issuedAt:Timestamp.now(),committedAt:serverTimestamp(),
  });
  await assertSucceeds(batch.commit());
}

before(async () => { env = await initializeTestEnvironment(cfg(rules)); });
beforeEach(async () => {
  await env.clearFirestore();
  await admin(async db => {
    for (const [uid, handle, enabled] of [
      ['owner','mira',true], ['viewer','theo',true], ['other','jun',true], ['disabled','off',false],
    ]) {
      await setDoc(doc(db,'members',uid), {profileId:handle,enabled});
      await setDoc(doc(db,'shareRecipients',handle), {uid});
    }
    release = await publishB04(db);
  });
});
after(async () => { if (env) await env.cleanup(); });

test('B10-U01 exact expiry predicate and privacy allowlist', () => {
  const active = {state:'ACTIVE',expires:100};
  assert.equal(grantStatus(active,99),'active');
  assert.equal(grantStatus(active,100),'expired');
  assert.equal(grantStatus(active,101),'expired');
  assert.equal(grantStatus({...active,state:'REVOKED'}, 0),'revoked');
  const destination = {name:'Demo harbor',sourceId:'public'};
  const catalog = {synthetic:true,digest:'proof',releaseId:'current',
    viewerSources:{public:{place:true,address:false,destination:true}},
    sources:{public:{attribution:'Synthetic source'}}};
  const meta = {destinationId:'demo',zone:'Etc/UTC',startDay:null,revision:2,title:'PRIVATE'};
  const base = {name:'Quay',sourceId:'public',destinationId:'demo',category:'Waterfront',address:'RESTRICTED'};
  const plan = {days:[{label:'PRIVATE',stops:[
    {name:'PRIVATE',placeId:'quay',mode:'FLEXIBLE_LOCAL',minute:650,notes:{private:'PRIVATE'}},
    {placeId:'quay',mode:'FIXED_INSTANT',instant:7},
    {placeId:'lodge',mode:'UNSCHEDULED'},
  ]}]};
  const projected = safeViewerItinerary(meta,plan,catalog,destination,
    new Map([['quay',base],['lodge',{...base,category:'Lodging'}]]));
  assert.doesNotMatch(JSON.stringify(projected), /PRIVATE|RESTRICTED|lodge|notes|instant/);
  assert.deepEqual(projected.days[0].stops,[{name:'Quay',address:null,attribution:'Synthetic source',minute:650}]);
});

test('B10-R01 only exact enabled recipient can point-read a safe projection', async () => {
  const trip = await createTrip();
  const {preview,result} = await share(trip);
  const key = result.op;
  const owner = principal('owner'), viewer = principal('viewer'), other = principal('other');
  const projected = await read(viewer,view(key));
  assert.deepEqual(projected, preview.projected);
  assert.equal(projected.destination, 'Porto Vela');
  assert.doesNotMatch(JSON.stringify(projected), new RegExp(trip + '|Private family plan|creationIntent|origin|ownerId|placeId'));
  assert.deepEqual(await read(viewer,index(key)),{schema:1});
  assert.equal((await getDocsFromServer(query(collection(viewer,'users/viewer/sharedTripIndex'),limit(12)))).size,1);
  await assertFails(getDocsFromServer(collection(viewer,'users/viewer/sharedTripIndex')));
  await assertFails(getDocsFromServer(query(collection(other,'users/viewer/sharedTripIndex'),limit(12))));
  await assertFails(getDocsFromServer(query(collection(viewer,'tripShareViews'),limit(12))));
  await assertFails(getDocsFromServer(query(collection(viewer,'tripShareViews',key,'days'),limit(12))));
  await assertFails(getDocFromServer(doc(viewer,view(key) + '/days/1')));
  for (const actor of [other,principal('disabled'),env.unauthenticatedContext().firestore()]) {
    await assertFails(getDocFromServer(doc(actor,view(key))));
  }
  for (const target of ['tripMeta/' + trip,'tripPlans/' + trip,'tripShareStates/' + trip,
    'tripShareBindings/' + key,'shareRecipients/theo']) {
    await assertFails(getDocFromServer(doc(viewer,target)));
  }
  const ownGrant = await assertSucceeds(getDocFromServer(doc(viewer,grant(key))));
  assert.equal(ownGrant.data().role, 'VIEW');
  await assertFails(getDocFromServer(doc(other,grant(key))));
  await assertFails(setDoc(doc(viewer,path('viewer',id(viewer))),payload('preview',{trip,handle:'jun',expires:null})));
  await assertFails(setDoc(doc(owner,path('owner',id(owner))),payload('preview',{trip,handle:'theo',expires:null,extra:true})));
  await assertFails(updateDoc(doc(owner,view(key)), {'days':[{notes:'PRIVATE'}]}));
  await assertFails(setDoc(doc(viewer,grant(key)),{role:'EDIT',state:'ACTIVE'}));
  await assertFails(setDoc(doc(viewer,index(key)),{title:'inject'}));
  await assertFails(setDoc(doc(owner,'users/owner/shareReceipts/' + id(owner)),{status:'confirmed'}));
  await assertFails(getDocFromServer(doc(viewer,preview.ref)));
  await admin(db => updateDoc(doc(db,'members/viewer'), {enabled:false}));
  await assertFails(getDocFromServer(doc(viewer,view(key))));
  await assertFails(getDocsFromServer(query(collection(viewer,'users/viewer/sharedTripIndex'),limit(12))));
});

test('B10-I01 G5 guide → private edit → grant → live edit → revoke with stale index', async () => {
  const trip = await createTrip();
  const firstEdit = await enqueueEdit(trip);
  await admin(db => processEdit(db,doc(db,firstEdit)));
  const edited = await read(principal('owner'),firstEdit);
  assert.equal(edited.status,'confirmed',edited.code);
  const {preview,result} = await share(trip);
  const key = result.op;
  const viewer = principal('viewer');
  const before = await read(viewer,view(key));
  assert.equal(before.revision,2);
  assert.equal(before.days[0].stops.at(-1).minute,810);
  assert.doesNotMatch(JSON.stringify(before),/Private accommodation reference|duration/);
  assert.deepEqual(before, preview.projected);
  const editRef = 'users/owner/editIntents/' + id(principal('owner'));
  const changes = [{type:'schedule',zone:'Etc/UTC',startDay:start+1,resolution:'keep'},
    {type:'set-private-note',id:null,text:'Viewer test owner note'}];
  await setDoc(doc(principal('owner'),editRef), {status:'pending',tripId:trip,base:2,
    issuedAt:Date.now(),digest:editDigest(changes),changes});
  await admin(db => processEdit(db,doc(db,editRef)));
  const updated = await read(viewer,view(key));
  assert.equal(updated.revision,3);
  assert.equal(updated.startDay,start+1);
  const privatePath = 'tripPrivate/' + trip;
  assert.equal((await read(principal('owner'),privatePath)).notes[0].text,'Viewer test owner note');
  await assertFails(getDocFromServer(doc(viewer,privatePath)));
  assert.doesNotMatch(JSON.stringify(updated), /Viewer test owner note|notes/);
  const revoked = await command('owner','revoke',{trip,handle:'theo',base:1});
  assert.equal(revoked.accessRevision,2);
  await assertFails(getDocFromServer(doc(viewer,view(key))));
  await admin(db => setDoc(doc(db,index(key)),{schema:1}));
  assert.deepEqual(await read(viewer,index(key)),{schema:1});
  await assertFails(getDocFromServer(doc(viewer,view(key))));
  assert.equal((await read(principal('owner'),'tripMeta/' + trip)).revision,3);
  console.log('B10_EVIDENCE ' + JSON.stringify({source:'guide-v2', before:{planRevision:before.revision,
    startDay:before.startDay, role:'VIEW',accessRevision:result.accessRevision}, afterEdit:{
    planRevision:updated.revision,startDay:updated.startDay}, afterRevoke:{
    planRevision:3,accessRevision:revoked.accessRevision,serverRead:'denied',staleIndexFields:['schema']}}));
});

test('B10-I02 access revision races and replay never reactivate an old grant', async () => {
  const trip = await createTrip();
  assert.equal((await review(trip,{handle:'off'})).code,'recipient-unavailable');
  assert.equal((await review(trip,{handle:'mira'})).code,'recipient-unavailable');
  const a = await review(trip), b = await review(trip,{handle:'jun'});
  const one = await stage('owner','grant',approve(a));
  const two = await stage('owner','grant',approve(b));
  await admin(db => Promise.all([one,two].map(item => processShare(db,doc(db,item.ref)))));
  const confirmed = await read(principal('owner'),one.ref);
  const other = await read(principal('owner'),two.ref);
  assert.equal([confirmed,other].filter(row => row.status === 'confirmed').length,1);
  const winner = confirmed.status === 'confirmed' ? one : two;
  const handle = winner === one ? 'theo' : 'jun';
  const uid = winner === one ? 'viewer' : 'other';
  const viewId = winner.op;
  assert.equal((await command('owner','revoke',{trip,handle,base:9})).code,'conflict');
  assert.equal((await command('owner','revoke',{trip,handle,base:1})).accessRevision,2);
  await admin(db => processShare(db,doc(db,winner.ref)));
  assert.equal((await read(principal('owner'),winner.ref)).accessRevision,1);
  await assertFails(updateDoc(doc(principal('owner'),winner.ref),{...winner.body,payload:approve(b)}));
  await assertFails(getDocFromServer(doc(principal(uid),view(viewId))));
  const refreshed = await share(trip,{handle});
  assert.equal(refreshed.preview.regrant,true);
  assert.equal(refreshed.result.accessRevision,3);
  assert.equal((await read(principal(uid),view(viewId))).revision,1);
});

test('B10-I03 owner close invalidates current reads and pending commands; delete stays denied', async () => {
  const trip = await createTrip();
  const {result} = await share(trip);
  const pending = await review(trip,{handle:'jun'});
  const edit = await enqueueEdit(trip);
  await lifecycle(trip,'CLOSED',2);
  await assertFails(getDocFromServer(doc(principal('viewer'),view(result.op))));
  assert.equal((await command('owner','grant',approve(pending))).code,'unavailable');
  await admin(db => processEdit(db,doc(db,edit)));
  assert.equal((await read(principal('owner'),edit)).status,'rejected');
  await lifecycle(trip,'DELETION_PENDING',3);
  await assertFails(getDocFromServer(doc(principal('viewer'),view(result.op))));
  await assertFails(getDocFromServer(doc(principal('owner'),'tripPlans/' + trip)));
  await admin(async db => {
    for (let pass=0; pass<6 && await purgeTrip(db,trip) === 'pending'; pass++) { /* bounded worker turns */ }
    assert.equal((await read(db,'tripMeta/' + trip)).state,'DELETED');
  });
  await assertFails(getDocFromServer(doc(principal('viewer'),view(result.op))));
});

test('B10-R02 expiry is half-open in Rules with controlled and live authority time', async () => {
  const trip = await createTrip();
  const {result} = await share(trip);
  const viewer = principal('viewer');
  // Substitute only the authority-clock expression to exercise the actual predicate
  // at exactly the same millisecond, then put the production rule back.
  const seam = 'request.time < grant.expiresAt';
  assert.equal(rules.split(seam).length,2);
  const fixed = await initializeTestEnvironment(cfg(rules.replace(seam,
    'timestamp.value(1893456000000) < grant.expiresAt')));
  try {
    for (const [delta, expected] of [[1,true],[0,false],[-1,false]]) {
      await admin(db => updateDoc(doc(db,grant(result.op)),{expiresAt:Timestamp.fromMillis(1893456000000+delta)}));
      const read = getDocFromServer(doc(viewer,view(result.op)));
      if (expected) await assertSucceeds(read); else await assertFails(read);
    }
  } finally {
    await fixed.cleanup();
    const restored = await initializeTestEnvironment(cfg(rules));
    await restored.cleanup();
  }
  await admin(db => updateDoc(doc(db,grant(result.op)),{expiresAt:Timestamp.fromDate(new Date('2040-01-01T00:00:00Z'))}));
  await assertSucceeds(getDocFromServer(doc(viewer,view(result.op))));
  await admin(db => updateDoc(doc(db,grant(result.op)),{expiresAt:Timestamp.fromDate(new Date('2020-01-01T00:00:00Z'))}));
  await assertFails(getDocFromServer(doc(viewer,view(result.op))));
});

test('B10-R03 offline, release changes and Community attachment do not convey access', async () => {
  const trip = await createTrip();
  const {result} = await share(trip);
  const outsider = principal('other'), viewer = principal('viewer');
  const post = await read(outsider,'posts/reading-room');
  assert.equal(post.templateKey,'template:library-and-lanes:v1');
  const template = await read(outsider,'catalogReleases/' + release + '/tripSources/' + post.templateKey);
  assert.equal(template.parent.postId,'reading-room');
  await assertFails(getDocFromServer(doc(outsider,'tripPlans',trip)));
  await assertFails(getDocFromServer(doc(outsider,view(result.op))));
  await read(viewer,view(result.op));
  await disableNetwork(viewer);
  try { await assert.rejects(getDocFromServer(doc(viewer,view(result.op))),{code:'unavailable'}); }
  finally { await enableNetwork(viewer); }
  await admin(db => updateDoc(doc(db,'catalog/current'),{digest:'new-policy'}));
  await assertFails(getDocFromServer(doc(viewer,view(result.op))));
  await assertFails(getDocFromServer(doc(viewer,'tripPlans',trip)));
});
