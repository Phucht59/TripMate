import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, getDocsFromServer, limit, orderBy, query,
  serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { publishB04 } from '../publish-b04.mjs';
import { processSocial, selectItinerary } from '../publish-b09.mjs';
import { processEdit } from '../editor-b06.mjs';
import { editDigest } from '../plan-b06.mjs';

const projectId = 'demo-tripmate-foundation';
const firestoreMatch = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? '');
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' ||
    !firestoreMatch || Number(firestoreMatch[1]) < 1 || Number(firestoreMatch[1]) > 65535 ||
    process.env.GCLOUD_PROJECT !== projectId) throw new Error('Use the ephemeral local runner');

let env, release;
const actor = uid => env.authenticatedContext(uid).firestore();
const operator = task => env.withSecurityRulesDisabled(context => task(context.firestore()));
const read = async (db, path) => (await getDocFromServer(doc(db, path))).data();
const id = db => doc(collection(db, 'tripMeta')).id;
const queue = (uid, op) => 'users/' + uid + '/socialIntents/' + op;
const envelope = (kind, payload) => ({kind, payload, status: 'pending', issuedAt: Date.now()});
const templateRef = key => 'catalogReleases/' + release + '/tripSources/' + key;
const draft = extra => ({post: null, base: null, title: 'Local travel story',
  body: 'Bring a notebook to sketch the waterfront.', image: null, attachment: null, trip: null, ...extra});

async function submit(uid, kind, payload) {
  const user = actor(uid);
  const op = id(user), path = queue(uid, op), body = envelope(kind, payload);
  await assertSucceeds(setDoc(doc(user, path), body));
  await operator(db => processSocial(db, doc(db, path)));
  return {...await read(user, path), op, path, body};
}

function publishPayload(preview) {
  assert.equal(preview.status, 'ready');
  return {preview: preview.op, digest: preview.digest, audience: 'members'};
}

async function createTrip(uid, source, title = 'Private harbor dates') {
  const user = actor(uid);
  const trip = id(user), op = id(user);
  const batch = writeBatch(user);
  const originKeys = ['releaseId', 'key', 'digest', 'version', 'kind', 'sourceId',
    'rightsVersion', 'policy', 'title', 'attribution'];
  batch.set(doc(user, 'tripMeta', trip), {schema: 1, ownerId: uid, title, state: 'OPEN',
    revision: 1, origin: Object.fromEntries(originKeys.map(key => [key, source[key]])),
    destinationId: source.destinationId, destinationName: source.destinationName,
    zone: 'Europe/Lisbon', startDay: 20802, lastOperationId: op, createOperationId: op,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
  batch.set(doc(user, 'tripPlans', trip), {schema: 1, tripId: trip, days: source.days});
  batch.set(doc(user, 'users', uid, 'tripOperations', op), {targetId: trip, kind: 'CREATE',
    revision: 1, issuedAt: Timestamp.now(), committedAt: serverTimestamp()});
  await batch.commit();
  return trip;
}

async function newGuideTrip(uid = 'owner') {
  return createTrip(uid, await read(actor(uid), templateRef('guide:weekend-by-the-water:v2')));
}

async function edit(uid, trip, title, base = 1, note = null) {
  const user = actor(uid);
  const path = 'users/' + uid + '/editIntents/' + id(user);
  const changes = [{type: 'add-item', id: trip + ':i:' + 'f'.repeat(24),
    bucket: trip + ':d0', title, placeId: null, duplicate: false,
    timing: {mode: 'UNSCHEDULED', minute: null, duration: null, instant: null}}];
  if (note !== null) changes.push({type:'set-private-note',id:trip + ':d0:i0',text:note});
  await assertSucceeds(setDoc(doc(user, path), {status: 'pending', tripId: trip,
    base, issuedAt: Date.now(), digest: editDigest(changes), changes}));
  await operator(db => processEdit(db, doc(db, path)));
  assert.equal((await read(user, path)).status, 'confirmed');
}

before(async () => {
  env = await initializeTestEnvironment({projectId, firestore: {
    host: '127.0.0.1', port: Number(firestoreMatch[1]),
    rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
  }});
});
beforeEach(async () => {
  await env.clearFirestore();
  await operator(async db => {
    await setDoc(doc(db, 'members/owner'), {enabled: true, profileId: 'mira'});
    await setDoc(doc(db, 'members/member'), {enabled: true, profileId: 'theo'});
    release = await publishB04(db);
  });
});
after(async () => { if (env) await env.cleanup(); });

test('B09-U01 ordered projection uses venue names only and rejects lodging and fixed anchors', () => {
  const stop = {id: 'x', placeId: 'quay', title: 'PRIVATE', mode: 'FLEXIBLE_LOCAL', minute: 730};
  const plan = {days: [{stops: []}, {stops: [stop]}]};
  const quay = {destinationId: 'harbor', name: 'Public quay', attribution: 'Fixture', category: 'Waterfront'};
  assert.deepEqual(selectItinerary(plan, ['x'], new Map([['quay', quay]]), 'harbor'), [
    {day: 1, stops: [{title: 'Public quay', placeId: 'quay', attribution: 'Fixture'}]},
  ]);
  assert.throws(() => selectItinerary(plan, ['x'], new Map([['quay', {...quay, category: 'Lodging'}]]), 'harbor'));
  stop.mode = 'FIXED_INSTANT';
  assert.throws(() => selectItinerary(plan, ['x'], new Map([['quay', quay]]), 'harbor'));
});

test('B09-R01 draft, origins and receipts are private; published writes are worker only', async () => {
  const a = actor('owner'), b = actor('member'), outsider = actor('outsider');
  const preview = await submit('owner', 'preview', draft({}));
  await assertFails(getDocFromServer(doc(b, preview.path)));
  await assertFails(setDoc(doc(b, queue('owner', id(b))), envelope('preview', draft({}))));
  await assertFails(setDoc(doc(outsider, queue('outsider', id(outsider))), envelope('preview', draft({}))));
  await assertFails(setDoc(doc(a, queue('owner', id(a))), envelope('preview', draft({authorId: 'theo'}))));
  await assertFails(getDocFromServer(doc(b, 'posts', preview.target)));
  await assertFails(setDoc(doc(a, 'posts', preview.target), {status:'published'}));
  await assertFails(setDoc(doc(a, 'posts', preview.target, 'versions', 'v1'), {body:'fake'}));
  await assertFails(setDoc(doc(a, templateRef('template:' + preview.target + ':v1')), {days:[]}));
  await assertFails(setDoc(doc(a, 'users/owner/socialReceipts/' + id(a)), {status:'confirmed'}));
  await assertFails(updateDoc(doc(a, preview.path), {status:'ready'}));
  assert.equal((await submit('member', 'publish', publishPayload(preview))).code, 'preview-required');
  assert.equal((await submit('owner', 'cancel', {preview:preview.op,digest:preview.digest})).status, 'canceled');
  assert.equal((await submit('owner', 'publish', publishPayload(preview))).code, 'preview-required');
  await assertFails(getDocFromServer(doc(b, 'posts', preview.target)));
});

test('B09-U02 catalog seed publishes place and guide attachment projections', async () => {
  const reader = actor('member');
  assert.deepEqual((await read(reader, 'posts/slow-morning')).attachment,
    {kind: 'place', id: 'amber-quay', version: ''});
  assert.deepEqual((await read(reader, 'posts/hill-walk')).attachment,
    {kind: 'guide', id: 'weekend-by-the-water', version: 'v2'});
});

test('B09-I01 complete distinct-account social loop, exact copy and independent B06 edit', async () => {
  const a = actor('owner'), b = actor('member');
  const trip = await newGuideTrip();
  await edit('owner', trip, 'Private accommodation reference', 1, 'PRIVATE fixture annotation');
  assert.equal((await read(a,'tripPrivate/' + trip)).notes[0].text,'PRIVATE fixture annotation');
  await assertFails(getDocFromServer(doc(b,'tripPrivate',trip)));
  const preview = await submit('owner', 'preview', draft({
    image: 'harbor', attachment: {kind:'place',id:'amber-quay',version:''},
    trip: {id:trip,revision:2,items:[trip + ':d0:i0', trip + ':d1:i0']},
  }));
  assert.equal(preview.visible.template.days.length, 2);
  assert.doesNotMatch(JSON.stringify(preview.visible), new RegExp(trip + '|PRIVATE|20802|reservation'));
  const published = await submit('owner', 'publish', publishPayload(preview));
  assert.equal(published.status, 'confirmed');
  const post = 'posts/' + published.post;
  const v1 = post + '/versions/v1';
  const feed = query(collection(b,'posts'), where('releaseId','==',release),
    where('status','==','published'), where('audience','==','members'),
    orderBy('publishedAt','desc'), limit(20));
  assert.equal((await getDocsFromServer(feed)).docs[0].id, published.post);
  const pointer = await read(b, post);
  assert.deepEqual(pointer.attachment, {kind: 'place', id: 'amber-quay', version: ''});
  const exactRef = templateRef(pointer.templateKey);
  const exact = await read(b, exactRef);
  assert.equal(exact.parent.version, 'v1');
  assert.equal(exact.itinerary[1].day, 2);
  assert.equal((await read(b, v1)).attachment.id, 'amber-quay');
  assert.doesNotMatch(JSON.stringify(await read(b, v1)), /PRIVATE fixture annotation/);
  assert.doesNotMatch(JSON.stringify(exact), new RegExp(trip + '|PRIVATE|20802|reservation'));
  const privateOrigin = 'users/owner/postOrigins/' + published.post + '/versions/v1';
  assert.equal((await read(a, privateOrigin)).trip.revision, 2);
  await assertFails(getDocFromServer(doc(b, privateOrigin)));
  await assertFails(getDocFromServer(doc(b, 'tripPlans', trip)));
  await assertFails(getDocFromServer(doc(actor('outsider'), post)));
  const independent = await createTrip('member', exact, 'Member private copy');
  assert.notEqual(independent, trip);
  assert.equal(await read(b, 'tripPrivate/' + independent),undefined);
  await edit('member', independent, 'Independent stop');
  const saved = 'users/member/bookmarks/post:' + published.post;
  await assertSucceeds(setDoc(doc(b, saved), {schema:1,kind:'post',targetId:published.post,
    versionId:'',savedAt:serverTimestamp()}));
  const editPreview = await submit('owner', 'preview', draft({
    post: published.post, base:'v1', title:'Revised story',
  }));
  assert.equal((await submit('owner', 'publish', publishPayload(editPreview))).version, 'v2');
  assert.equal((await read(b, post)).attachment, null, 'editing away an attachment clears the feed projection');
  await assertFails(getDocFromServer(doc(b, v1)));
  await assertFails(getDocFromServer(doc(a, exactRef)));
  await assertFails(createTrip('member', exact));
  const removed = await submit('owner', 'remove', {post:published.post,base:'v2'});
  assert.equal(removed.status, 'confirmed');
  await assertFails(getDocFromServer(doc(b, post)));
  await assertFails(getDocFromServer(doc(b, post + '/versions/v2')));
  assert.equal((await read(b, saved)).targetId, published.post);
  assert.equal((await getDocsFromServer(feed)).docs.some(row => row.id === published.post), false);
  const plan = await read(b, 'tripPlans/' + independent);
  assert.ok(plan.days[0].stops.some(stop => stop.title === 'Independent stop'));
  await assertFails(getDocFromServer(doc(a, 'tripPlans', independent)));
});

test('B09-I02 repeat operation and competing approvals produce one immutable publication', async () => {
  const preview = await submit('owner', 'preview', draft({attachment:{kind:'guide',id:'weekend-by-the-water',version:'v2'}}));
  const payload = publishPayload(preview);
  const user = actor('owner');
  const ids = [id(user), id(user)];
  for (const op of ids) await setDoc(doc(user, queue('owner', op)), envelope('publish', payload));
  await operator(db => Promise.all(ids.map(op => processSocial(db, doc(db, queue('owner', op))))));
  const records = await Promise.all(ids.map(op => read(user, queue('owner',op))));
  const states = records.map(row => row.code ?? row.status);
  assert.deepEqual(states.sort(), ['confirmed','preview-required']);
  const winner = records.findIndex(record => record.status === 'confirmed');
  const path = queue('owner', ids[winner]);
  const result = await read(user, path);
  await operator(db => processSocial(db, doc(db, path)));
  assert.deepEqual(await read(user, path), result);
  await assertFails(updateDoc(doc(user, path), {status:'pending', payload}));
  assert.equal((await read(user, 'users/owner/socialReceipts/' + ids[winner])).version, 'v1');
  assert.equal((await read(actor('member'), 'posts/' + result.post + '/versions/v1')).attachment.version, 'v2');
  assert.equal((await submit('member', 'remove', {post:result.post,base:'v1'})).code, 'denied');
  await assertFails(updateDoc(doc(user, 'posts', result.post), {status:'removed'}));
  await operator(db => updateDoc(doc(db, 'members/member'), {profileId:'mira'}));
  assert.equal((await submit('member', 'remove', {post:result.post,base:'v1'})).code, 'denied');
  await submit('owner','remove',{post:result.post,base:'v1'});
  assert.equal((await submit('owner','publish',payload)).code, 'preview-required');
  await assertFails(getDocFromServer(doc(user,'posts',result.post)));
});

test('WEB-GDE-01 private guide draft, exact publication, independent copy and withdrawal', async () => {
  const owner = actor('owner'), reader = actor('member');
  const slot = 'users/owner/guideDrafts/current';
  const guide = draft({title:'Quays and courts', guide:{destinationId:'porto-vela', days:[
    {label:'Coastal walk', places:['amber-quay','lantern-court']},
  ]}});
  const saved = await submit('owner','save-guide-draft',{expected:0,draft:guide});
  assert.equal(saved.status,'draft-saved');
  assert.deepEqual((await read(owner,slot)).draft,guide);
  await assertFails(getDocFromServer(doc(reader,slot)));
  await assertFails(setDoc(doc(owner,slot),{revision:99,draft:guide}));
  assert.equal((await submit('owner','save-guide-draft',{expected:0,draft:guide})).code,'conflict');
  const ref = await submit('owner','preview',guide);
  await assertFails(getDocFromServer(doc(reader,'posts',ref.target)));
  const published = await submit('owner','publish',publishPayload(ref));
  assert.equal(published.status,'confirmed');
  assert.deepEqual(await read(owner,slot),{revision:2,draft:null});
  const postPath = 'posts/' + published.post;
  const card = await read(reader,postPath);
  assert.equal(card.publicationKind,'guide');
  const first = await read(reader, templateRef(card.templateKey));
  assert.equal(first.days[0].label,'Coastal walk');
  const independent = await createTrip('member',first);
  await edit('member',independent,'Independent coffee stop');
  assert.equal((await read(reader,templateRef(card.templateKey))).days[0].stops.length,2);

  const revised = {...guide, post:published.post, base:'v1', guide:{...guide.guide,
    days:[{label:'Revised day',places:['lantern-court']}]}};
  assert.equal((await submit('member','preview',revised)).code,'denied');
  const preview = await submit('owner','preview',revised);
  assert.equal((await submit('owner','publish',publishPayload(preview))).version,'v2');
  await assertFails(createTrip('member',first));
  const next = await read(reader,postPath);
  const current = await read(reader,templateRef(next.templateKey));
  assert.equal(current.days[0].stops.length,1);
  assert.equal((await read(reader,'tripPlans/' + independent)).days[0].stops.length,3);

  assert.equal((await submit('owner','remove',{post:published.post,base:'v2'})).status,'confirmed');
  await assertFails(getDocFromServer(doc(reader,postPath)));
  await assertFails(createTrip('member',current));
  assert.equal((await read(reader,'tripPlans/' + independent)).days[0].stops[2].title,'Independent coffee stop');
});

test('WEB-GDE-02 incomplete draft, invalid days and withdrawn catalog references', async () => {
  const empty = draft({title:'',body:'',guide:{destinationId:null,days:[{label:'',places:[]}]}});
  assert.equal((await submit('owner','save-guide-draft',{expected:0,draft:empty})).status,'draft-saved');
  const invalid = draft({guide:{destinationId:'porto-vela',days:[{label:'Repeat',places:['amber-quay','amber-quay']}]}});
  assert.equal((await submit('owner','preview',invalid)).code,'invalid-edit');
  const candidate = draft({guide:{destinationId:'porto-vela',days:[{label:'Day 1',places:['amber-quay']}]}});
  const reviewed = await submit('owner','preview',candidate);
  await operator(db => updateDoc(doc(db,'catalog/current'),{'communitySources.waterfront.place':false}));
  assert.equal((await submit('owner','publish',publishPayload(reviewed))).code,'source-unavailable');
  assert.equal((await submit('owner','discard-guide-draft',{expected:1})).status,'draft-saved');
});

test('B09-I03 changed revision and withdrawn source cannot commit a preview', async () => {
  const trip = await newGuideTrip();
  const candidate = draft({trip:{id:trip, revision:1, items:[trip + ':d0:i0']}});
  assert.equal((await submit('member','preview',candidate)).code, 'denied');
  const preview = await submit('owner','preview',candidate);
  await edit('owner',trip,'Private update');
  const rejected = await submit('owner','publish',publishPayload(preview));
  assert.equal(rejected.code,'source-changed');
  assert.equal(await read(actor('owner'), 'users/owner/socialReceipts/' + rejected.op), undefined);
  await assertFails(getDocFromServer(doc(actor('member'),'posts',preview.target)));
  const linked = await submit('owner','preview',draft({attachment:{kind:'place',id:'amber-quay',version:''}}));
  await operator(db => updateDoc(doc(db,'catalog/current'), {'communitySources.waterfront.place':false}));
  const refused = await submit('owner','publish',publishPayload(linked));
  assert.equal(refused.code,'source-unavailable');
  await assertFails(getDocFromServer(doc(actor('member'),'posts',linked.target,'versions','v1')));
});

test('B09-R02 a withdrawn catalog release hides the parent and exact template', async () => {
  const trip = await newGuideTrip();
  const candidate = await submit('owner', 'preview', draft({
    trip: {id:trip, revision:1, items:[trip + ':d0:i0']},
  }));
  const published = await submit('owner', 'publish', publishPayload(candidate));
  const user = actor('member');
  const post = 'posts/' + published.post;
  const visible = await read(user, post);
  const exact = await read(user, templateRef(visible.templateKey));
  await operator(db => updateDoc(doc(db,'catalog/current'), {releaseId:'withdrawn-release'}));
  await assertFails(getDocFromServer(doc(user, post)));
  await assertFails(getDocFromServer(doc(user, post + '/versions/v1')));
  await assertFails(getDocFromServer(doc(user, templateRef(visible.templateKey))));
  await assertFails(createTrip('member', exact));
  assert.equal((await read(actor('owner'), 'tripMeta/' + trip)).revision, 1);
});
