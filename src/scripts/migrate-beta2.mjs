// Add only the release's composite indexes. No writes to any user collection.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { catalog, placeSchema } from '../services/api/src/catalog.ts';
const [tier,mode='--dry-run',confirm]=process.argv.slice(2);
assert(['stg','prod'].includes(tier));
assert(['--dry-run','--apply','--reconcile'].includes(mode));
const project=tier==='stg'?'tripmate-stg-518b6':'tripmate-518b6';
assert(!process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_AUTH_EMULATOR_HOST);
if(mode==='--apply') assert.equal(confirm,project);
const api=tier==='stg'?'https://tripmate-stg-api-518b6.vercel.app':'https://api.heytripmate.me';
const web=tier==='stg'?'https://tripmate-stg-518b6.web.app':'https://heytripmate.me';
const version='beta2-001';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const places=[...catalog.values()].sort((a,b)=>a.id.localeCompare(b.id));
assert(places.length>0);
const hashes={};
for(const place of places){
  placeSchema.parse(place);
  assert.equal(place.photo,'/assets/catalog/'+place.id+'.webp');
  assert.equal(new URL(place.photoCredit.url).hostname,'commons.wikimedia.org');
  assert(place.photoCredit.license && place.photoCredit.author);
  if(place.coordinates) assert(place.coordinatesSource?.startsWith('https://'));
  for(const image of [place.photo,place.photo.replace('.webp','-thumb.webp')]){
    hashes[image]=sha(await readFile('apps/web/public'+image));
  }
}
const indexes=JSON.parse(await readFile('firebase/firestore.indexes.json','utf8')).indexes.filter(i=>i.collectionGroup==='beta2Posts');
assert.equal(indexes.length,3);
const require=createRequire(new URL('../firebase/package.json',import.meta.url));
const prefix='firebase-tools/lib/';
const cli=require(prefix+'auth.js');
await require(prefix+'requireAuth.js').requireAuth({...cli.getGlobalDefaultAccount(),project});
const {Client}=require(prefix+'apiv2.js');
const client=new Client({urlPrefix:'https://firestore.googleapis.com'});
const database='/v1/projects/'+project+'/databases/(default)';
const path=database+'/collectionGroups/beta2Posts/indexes';
async function request(path,method='GET',body){
  try{return (await client.request({path,method,body,skipLog:{body:true,resBody:true,queryParams:true}})).body;}
  catch(e){throw Error('Firestore '+method+' '+e.status+' '+(e.context?.body?.error?.status??'failed'));}
}
assert.equal((await request(database)).name,database.slice(4));
const cloud=await request(path);
assert(!cloud.nextPageToken);
function signature(i){
  return JSON.stringify([i.queryScope,i.fields.filter(f=>f.fieldPath!=='__name__').map(f=>[f.fieldPath,f.order??f.arrayConfig])]);
}
const signatures=new Map((cloud.indexes??[]).filter(i=>i.name.includes('/collectionGroups/beta2Posts/indexes/')).map(i=>[signature(i),i.state]));
const missing=indexes.filter(i=>!signatures.has(signature(i)));
const ready=indexes.filter(i=>signatures.get(signature(i))==='READY').length;
console.log(JSON.stringify({version,project,mode,catalogRecords:places.length,catalogSha256:sha(JSON.stringify({places,hashes})),importedUsers:0,importedFixtures:0,indexes:indexes.length,ready,missing:missing.length}));
if(mode==='--apply'){
  for(const {queryScope,fields} of missing) await request(path,'POST',{queryScope,fields});
  console.log('Requested',missing.length,'new indexes. Reconcile after they are READY.');
}
if(mode==='--reconcile'){
  assert.equal(ready,indexes.length);
  const records=[],seen=new Set();
  let cursor=null;
  do{
    const url=new URL('/v1/places',api);
    if(cursor)url.searchParams.set('cursor',cursor);
    const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.equal(r.status,200);
    const page=await r.json();
    records.push(...page.items);
    cursor=page.nextCursor;
    assert(!seen.has(cursor));
    seen.add(cursor);
  }while(cursor);
  assert.deepEqual(records,places);
  for(const [file,digest] of Object.entries(hashes)){
    const r=await fetch(web+file,{redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.equal(r.status,200);
    assert.equal(sha(new Uint8Array(await r.arrayBuffer())),digest);
  }
  console.log('PASS deployed records and',Object.keys(hashes).length,'asset checksums');
}
