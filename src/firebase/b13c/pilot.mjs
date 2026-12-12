import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const project = 'tripmate-518b6';
export const projectNumber = '250622662177';
export const review = 'B13C-tripmate-518b6-shared-rename-v1';
export const trip = 'B13CPilotTrip0000001';
export const view = 'B13CPilotView0000001';
export const release = 'b13c-pilot-v1';
export const namespace = 'CLOUD_SANDBOX/' + project;
export const database = 'projects/' + project + '/databases/(default)';
export const accounts = {
  owner: {uid:'VDu6SXRJlrd9gU0PyovjnkAgHLA3', email:'owner@tripmate.example'},
  viewer: {uid:'1LW2EuEPZpfmwWOlwqC8rb4PuPt1', email:'viewer@tripmate.example'},
  outsider: {uid:'eIIA1jffxJRag6IJThZxsXH1UPC3', email:'outsider@tripmate.example'},
};
export const limits = {readsPerDay:5000, writesPerDay:2000, deletesPerDay:1000,
  storageBytes:100 * 1024 ** 2, outboundBytesPerMonth:1024 ** 3};
export const runCaps = {requests:90, writes:28, deletes:0, renameAttempts:5, seconds:900};
export const paths = {
  admission:'runtimeAdmission/current',
  ownerMember:'members/' + accounts.owner.uid, viewerMember:'members/' + accounts.viewer.uid,
  catalog:'catalog/current', meta:'tripMeta/' + trip, plan:'tripPlans/' + trip,
  binding:'tripShareBindings/' + view, state:'tripShareStates/' + trip,
  projection:'tripShareViews/' + view, grant:'tripGrants/' + view + '/recipients/' + accounts.viewer.uid,
  index:'users/' + accounts.viewer.uid + '/sharedTripIndex/' + view,
};
export const ownerPath = suffix => 'users/' + accounts.owner.uid + '/' + suffix;
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const renameDigest = title => sha256(['rename-item-v1', 0, 0,
  sha256(trip + ':d0:i0'), sha256(title)].join('|'));
export const artifacts = () => Object.fromEntries(
  ['firestore.rules','firestore.indexes.json','deny-all.rules','firebase.json','pilot.mjs','smoke.mjs'].map(name =>
    [name, sha256(readFileSync(new URL(name, import.meta.url)))]),
);
export const titles = ['Private fictional berth', 'Private fictional rendezvous',
  'Private fictional marker', 'Private fictional landing', 'Private fictional pavilion'];

export function grant(stage, state) {
  return {role:'VIEW', state, accessRevision:stage, expiresAt:null};
}
export function shareState(stage, state) {
  return {viewId:view, revision:stage, entries:[
    {uid:accounts.viewer.uid, handle:'pilot-viewer', state, accessRevision:stage},
  ]};
}

export function dataset(dayText) {
  const date = new Date(dayText + 'T00:00:00.000Z');
  if (!/^20[2-9]\d-\d{2}-\d{2}$/.test(dayText) ||
      Number.isNaN(date.valueOf()) || date.toISOString().slice(0,10) !== dayText) {
    throw new Error('Use a valid pilot UTC date (YYYY-MM-DD).');
  }
  const day = date.valueOf() / 86400000;
  const sourceId = 'b13c-fiction';
  const attribution = 'TripMate original synthetic pilot data';
  const destination = {schema:1, name:'Lumen Harbor', area:'Fictional pilot area',
    description:'Synthetic destination for private itinerary verification.', zone:'Etc/UTC', sourceId};
  const place = {schema:1, name:'Signal Quay', destinationId:'pilot-harbor', sourceId,
    category:'Culture', searchAliases:['signal quay'], address:'12 Fictional Signal Lane',
    observedOn:dayText, freshness:'current'};
  const source = {attribution, version:'v1', terms:'TripMate original synthetic pilot only',
    retrievedOn:dayText, ref:'TripMate B13C fixture', placeTextCopy:[], preparedPlaceFields:[]};
  const digest = sha256(JSON.stringify({release, destination, place, source}));
  const pointer = {schema:1, synthetic:true, releaseId:release, digest,
    sources:{[sourceId]:source}, viewerSources:{[sourceId]:{destination:true, place:true, address:true}},
    durableTripPlaces:{[sourceId]:false}};
  const meta = {schema:1, ownerId:accounts.owner.uid, state:'OPEN', revision:1, planRevision:1,
    title:'B13C fictional itinerary', destinationId:'pilot-harbor', destinationName:destination.name,
    zone:'Etc/UTC', startDay:day, origin:null, createdAt:date, updatedAt:date};
  const dayId = trip + ':d0', stopId = dayId + ':i0';
  const plan = {schema:2, tripId:trip, revision:1, used:[dayId, stopId], unscheduled:[],
    days:[{id:dayId, label:'Fictional harbor day', stops:[{id:stopId, title:titles[0], placeId:'pilot-quay',
      mode:'FLEXIBLE_LOCAL', minute:540, duration:60, instant:null, anchorDay:null,
      anchorZone:null, displayMinute:540, checkStart:day * 1440 + 540}]}]};
  const projection = {schema:1, revision:1, releaseId:release, policyDigest:digest,
    destination:destination.name, zone:'Etc/UTC', startDay:day, unscheduled:[], offlineAllowed:false,
    days:[{ordinal:1, stops:[{name:place.name, address:place.address, attribution, minute:540}]}]};
  const member = {enabled:true, sandboxSynthetic:true, status:'active'};
  return {documents:{
    [paths.catalog]:pointer,
    ['catalogReleases/' + release + '/destinations/pilot-harbor']:destination,
    ['catalogReleases/' + release + '/places/pilot-quay']:place,
    [paths.ownerMember]:member, [paths.viewerMember]:member, [paths.meta]:meta, [paths.plan]:plan,
    [paths.binding]:{trip}, [paths.state]:shareState(1,'ACTIVE'), [paths.projection]:projection,
    [paths.grant]:grant(1,'ACTIVE'), [paths.index]:{schema:1},
  }};
}

export function encode(value) {
  if (value === null) return {nullValue:null};
  if (value instanceof Date) return {timestampValue:value.toISOString()};
  if (typeof value === 'string') return {stringValue:value};
  if (typeof value === 'boolean') return {booleanValue:value};
  if (Number.isSafeInteger(value)) return {integerValue:String(value)};
  if (Array.isArray(value)) return {arrayValue:{values:value.map(encode)}};
  if (value && typeof value === 'object') return {mapValue:{fields:fields(value)}};
  throw new Error('Unsupported Firestore value.');
}
export const fields = row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, encode(value)]));
export const name = path => database + '/documents/' + path;
export const update = (path, row, currentDocument, updateMask, updateTransforms) => ({
  update:{name:name(path), fields:fields(row)},
  currentDocument,
  ...(updateMask ? {updateMask:{fieldPaths:updateMask}} : {}),
  ...(updateTransforms ? {updateTransforms} : {}),
});
export const remove = (path, currentDocument) => ({delete:name(path), currentDocument});

export function operatorPlan(fixture) {
  const initial = fixture.documents[paths.projection];
  const exists = {exists:true};
  const absent = {exists:false};
  return {
    seed:{writes:Object.entries(fixture.documents).map(([path,row]) => update(path,row,absent))},
    revoke:{writes:[
      update(paths.grant,grant(2,'REVOKED'),exists),
      update(paths.state,shareState(2,'REVOKED'),exists),
      remove(paths.index,exists),
    ]},
    removeProjection:{writes:[remove(paths.projection,exists)]},
    restoreStaleProjection:{writes:[
      update(paths.grant,grant(3,'ACTIVE'),exists),
      update(paths.state,shareState(3,'ACTIVE'),exists),
      update(paths.projection,{...initial,revision:2},absent),
      update(paths.index,{schema:1},absent),
    ]},
    close:{writes:[update(paths.admission,{sparkApproved:false},exists,['sparkApproved'])]},
    cleanupSeedPaths:[...Object.keys(fixture.documents).reverse(),paths.admission],
    cleanupDynamicCollections:[ownerPath('recoveryJournal'),ownerPath('tripOperations')],
  };
}
