import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, serverTimestamp, setDoc, Timestamp, writeBatch } from 'firebase/firestore';
import { processEdit } from '../editor-b06.mjs';
import { editDigest } from '../plan-b06.mjs';
import { publishB11, singaporeRelease } from '../publish-b11.mjs';
import { processShare } from '../share-b10.mjs';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' || process.env.GCLOUD_PROJECT !== projectId ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') throw new Error('Use the ephemeral runner');
const licence = 'https://data.gov.sg/open-data-licence';
const provider = 'stb-tourist-attractions';
const guide = 'singapore-river-and-bay';
const post = 'sandbox-singapore-river-plan';
const place = 'stb-1001';
const day = 20788;
const canonical = value => Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']' :
  value !== null && typeof value === 'object' ? '{' + Object.keys(value).sort()
    .map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}' : JSON.stringify(value);
function pack(value) {
  const {digest:_digest,releaseId:_release,...signed} = value;
  const digest = createHash('sha256').update(canonical(signed) + '\n').digest('hex');
  return canonical({...signed,digest,releaseId:'b11-' + digest.slice(0,24)}) + '\n';
}

// Isolated fallback allows regression tests without performing Internet acquisition.
function trial() {
  const notice = 'Synthetic publication test. ' + licence;
  const meta = {version:'trial-v1',attribution:notice,retrievedOn:'2026-12-01',
    preparedPlaceFields:[],placeTextCopy:[],terms:licence};
  const makePolicy = fields => ({status:'eligible',terms:licence,liveViewer:true,viewerAddress:false,
    privateTripCopy:'durable-v1',communityPublish:true,fields});
  return {
    schema:1,synthetic:false,region:'singapore',eligibility:{withdrawn:[],withheldAddresses:[]},assets:{},
    destinations:[{id:'singapore',sourceId:'tripmate-editorial',name:'Singapore',area:'Southeast Asia',
      description:'Synthetic test',zone:'Asia/Singapore'}],
    places:[{id:place,sourceId:provider,sourceRef:'1001',destinationId:'singapore',name:'Trial venue',
      category:'Culture',searchAliases:['trial venue'],address:'Synthetic civic address',
      coordinates:[1.3,103.8],observedOn:'2018-06-19',freshness:'stale'}],
    guides:[{id:guide,sourceId:'tripmate-editorial',destinationId:'singapore',name:'Fixture guide',
      description:'Publication test guide',version:'v1',days:[{name:'First day',stops:[place]}]}],
    profiles:['mira','theo','jun'].map(id => ({id,sourceId:'sandbox-social',name:id,bio:'Fictional member'})),
    posts:[{id:post,sourceId:'sandbox-social',authorId:'mira',title:'Fixture post',body:'Fictional test post',
      publishedAt:'2026-12-01T00:00:00Z',version:'v1',attachment:{kind:'guide',id:guide,version:'v1'}}],
    sources:{[provider]:meta,'tripmate-editorial':meta,'sandbox-social':meta},
    sourcePolicies:{[provider]:makePolicy({places:['id','name','category','address']}),
      'tripmate-editorial':makePolicy({destinations:['name'],guides:['id','name','version','days','destinationId']}),
      'sandbox-social':makePolicy({})},
  };
}

let input, env, release, actual = true;
const user = uid => env.authenticatedContext(uid).firestore();
async function operator(run) {
  let result;
  await env.withSecurityRulesDisabled(async context => { result = await run(context.firestore()); });
  return result;
}
const read = async (db, path) => (await getDocFromServer(doc(db,path))).data();
const uid = db => doc(collection(db,'tripMeta')).id;
const placePath = (edition, id = place) => `catalogReleases/${edition}/places/${id}`;
const copyPath = (edition, version = 'v1') => `catalogReleases/${edition}/tripSources/guide:${guide}:${version}`;
const guidePath = (version = 'v1') => `guideVersions/${guide}/versions/${version}`;

before(async () => {
  try { input = readFileSync(singaporeRelease,'utf8'); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    actual = false;
    input = pack(trial());
  }
  const rules = readFileSync(new URL('../firestore.rules',import.meta.url),'utf8');
  env = await initializeTestEnvironment({projectId,firestore:{rules,host:'127.0.0.1',port:8080}});
});
beforeEach(async () => {
  await env.clearFirestore();
  release = await operator(async db => {
    for (const [principal, profileId] of [['owner','mira'],['viewer','theo'],['other','jun']]) {
      await setDoc(doc(db,'members',principal),{enabled:true,profileId});
      await setDoc(doc(db,'shareRecipients',profileId),{uid:principal});
    }
    return publishB11(db,{bytes:input});
  });
});
after(async () => { if (env) await env.cleanup(); });

function create(source, db, trip = uid(db)) {
  const op = uid(db);
  const batch = writeBatch(db);
  const origin = Object.fromEntries(['releaseId','key','digest','version','kind','sourceId',
    'rightsVersion','policy','title','attribution'].map(key => [key,source[key]]));
  batch.set(doc(db,'tripMeta',trip), {schema:1,ownerId:'owner',state:'OPEN',revision:1,
    title:'Personal plan',origin,destinationId:'singapore',destinationName:'Singapore',zone:'Asia/Singapore',startDay:day,
    createOperationId:op,lastOperationId:op,updatedAt:serverTimestamp(),createdAt:serverTimestamp()});
  batch.set(doc(db,'tripPlans',trip), {schema:1,tripId:trip,days:source.days});
  batch.set(doc(db,'users/owner/tripOperations/' + op),{kind:'CREATE',targetId:trip,revision:1,
    issuedAt:Timestamp.now(),committedAt:serverTimestamp()});
  return {trip, result:batch.commit()};
}

async function share(db, trip, kind, payload) {
  const op = uid(db), path = 'users/owner/shareIntents/' + op;
  await setDoc(doc(db,path),{status:'pending',issuedAt:Date.now(),kind,payload:{trip,...payload}});
  await operator(admin => processShare(admin,doc(admin,path)));
  return {op,...await read(db,path)};
}

test('B11-R01 restricted fields, immutable versions and absent partial publication', async () => {
  const db = user('owner');
  const data = JSON.parse(input);
  assert.doesNotMatch(JSON.stringify(await read(db,placePath(release))), /OPENING_HOURS|image|overview|rating/i);
  assert.equal((await read(db,'catalog/current')).synthetic,false);
  await assertFails(setDoc(doc(db,'catalog/current'),{releaseId:'unauthorized'}));
  await assertFails(getDocFromServer(doc(db,'catalogEligibility/singapore')));
  await assertFails(getDocFromServer(doc(env.unauthenticatedContext().firestore(),placePath(release))));
  const bad = structuredClone(data);
  bad.places[0].openingHours = 'Unapproved';
  await assert.rejects(operator(admin => publishB11(admin,{bytes:pack(bad)})),/field and membership/);
  data.guides[0].description = 'Changed immutable exact version';
  const bytes = pack(data), newRelease = JSON.parse(bytes).releaseId;
  await assert.rejects(operator(admin => publishB11(admin,{bytes})),/immutable catalog/);
  assert.equal((await read(db,'catalog/current')).releaseId,release);
  assert.equal(await operator(admin => read(admin,placePath(newRelease))),undefined);
});

test('B11-I01 exact update, withdrawal, Viewer projection and independent edits survive', async () => {
  const owner = user('owner'), viewer = user('viewer');
  const source = await read(owner,copyPath(release));
  const destination = await read(owner,placePath(release));
  assert.equal(destination.freshness,'stale');
  assert.ok(destination.address);
  const {trip,result} = create(source,owner);
  await assertSucceeds(result);
  const changes = [{type:'add-item',id:trip+':i:'+'f'.repeat(24),bucket:trip+':d0',
    title:'Independent personal adjustment',placeId:null,duplicate:false,
    timing:{mode:'FLEXIBLE_LOCAL',minute:600,duration:null,instant:null}}];
  const edit = 'users/owner/editIntents/' + uid(owner);
  await setDoc(doc(owner,edit),{status:'pending',issuedAt:Date.now(),digest:editDigest(changes),changes,tripId:trip,base:1});
  await operator(admin => processEdit(admin,doc(admin,edit)));
  const saved = await read(owner,'tripPlans/' + trip);
  assert.equal(saved.revision,2);
  const preview = await share(owner,trip,'preview',{handle:'theo',expires:null});
  assert.equal(preview.status,'ready',preview.code);
  const grant = await share(owner,trip,'grant',{preview:preview.op,digest:preview.digest});
  assert.equal(grant.status,'confirmed',grant.code);
  const sharePath = 'tripShareViews/' + grant.op;
  const projection = await read(viewer,sharePath);
  assert.equal(projection.revision,2);
  const viewerStops = projection.days.flatMap(day => day.stops);
  assert.ok(viewerStops.length && viewerStops.every(stop => stop.address === null && stop.attribution.includes(licence)));
  assert.doesNotMatch(JSON.stringify(projection),/Independent personal adjustment|coordinates|sourceRef/);
  await assertFails(getDocFromServer(doc(viewer,'tripPlans/' + trip)));
  const bookmark = 'users/owner/bookmarks/place:' + place;
  await assertSucceeds(setDoc(doc(owner,bookmark),{schema:1,kind:'place',targetId:place,versionId:'',savedAt:serverTimestamp()}));
  const update = JSON.parse(input);
  update.guides[0].version = 'v2';
  update.guides[0].description = 'Fixture editorial version change';
  const corrected = update.places.find(item => item.id === place);
  corrected.address = 'Synthetic test correction';
  const bytes = pack(update);
  const revised = await operator(admin => publishB11(admin,{bytes,expectedRelease:release}));
  await assertFails(getDocFromServer(doc(owner,guidePath())));
  assert.equal((await read(owner,guidePath('v2'))).version,'v2');
  assert.equal((await read(owner,placePath(revised))).address,corrected.address);
  assert.equal((await read(owner,placePath(revised))).sourceRef,destination.sourceRef);
  assert.deepEqual(await read(owner,'tripPlans/' + trip),saved);
  const exact = await read(owner,copyPath(revised,'v2'));
  update.eligibility.withdrawn.push(1001);
  update.guides = [];
  update.places = update.places.filter(row => row.id !== place);
  const withdrawal = await operator(admin => publishB11(admin,{bytes:pack(update),expectedRelease:revised}));
  await assertFails(create(exact,owner).result);
  await assertFails(getDocFromServer(doc(owner,copyPath(revised,'v2'))));
  await assertFails(getDocFromServer(doc(owner,placePath(revised))));
  assert.equal(await read(owner,placePath(withdrawal)),undefined);
  assert.equal((await read(owner,bookmark)).targetId,place);
  assert.equal((await read(owner,'posts/' + post)).synthetic,true);
  assert.equal((await read(owner,'posts/' + post + '/versions/v1')).attachment.version,'v1');
  await assertFails(getDocFromServer(doc(viewer,sharePath)));
  await assert.rejects(operator(admin => publishB11(admin,{bytes})),/restore a suppressed/);
  assert.deepEqual(await read(owner,'tripPlans/' + trip),saved);
  console.log('B11_EVIDENCE ' + JSON.stringify({actualSource:actual,original:release,revised,withdrawal,
    planRevision:saved.revision,placeIdentity:corrected.id,viewerReadAfterWithdrawal:'denied',
    protectedPreferredFacts:['address','coordinates'],savedOwnerEditPreserved:true}));
});
