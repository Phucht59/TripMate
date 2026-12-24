// Add only the release's composite indexes. No writes to any user collection.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { catalog, placeSchema } from '../services/api/src/catalog.ts';
const args=process.argv.slice(2);
const notices=args.at(-1)==='--notices';
if(notices)args.pop();
const [tier,mode='--dry-run',confirm]=args;
assert(args.length<=3);
const group=notices?'notifications':'beta2Posts';
assert(['stg','prod'].includes(tier));
assert(['--dry-run','--apply','--reconcile','--check-config'].includes(mode));
const project=tier==='stg'?'tripmate-stg-518b6':'tripmate-518b6';
assert(!process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_AUTH_EMULATOR_HOST);
if(mode==='--apply') {
  assert.equal(confirm,project);
  // Require an explicit index name as well as the exact production project.
  if(notices && tier==='prod') assert.equal(process.env.TRIPMATE_INDEX,'notifications');
} else assert.equal(confirm,undefined);
const api=tier==='stg'?'https://tripmate-stg-api-518b6.vercel.app':'https://api.heytripmate.me';
const web=tier==='stg'?'https://tripmate-stg-518b6.web.app':'https://heytripmate.me';
const version=notices?'beta2-notices-001':'beta2-001';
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
const indexes=JSON.parse(await readFile('firebase/firestore.indexes.json','utf8')).indexes.filter(i=>i.collectionGroup===group);
if(notices){
  assert.deepEqual(indexes,[{collectionGroup:group,queryScope:'COLLECTION',fields:[
    {fieldPath:'read',order:'ASCENDING'},{fieldPath:'createdAt',order:'DESCENDING'},
  ]}]);
}else {
  // M6 adds a separate place-question lookup for members and guests.
  // Only create the explicitly reviewed signatures, even if the config grows.
  const expected=[['visibility'],['uid'],['uid','visibility'],['purpose'],['purpose','visibility']];
  assert.deepEqual(indexes,expected.map(names=>({
    collectionGroup:group,queryScope:'COLLECTION',
    fields:[...names.map(fieldPath=>({fieldPath,order:'ASCENDING'})),
      {fieldPath:'placeIds',arrayConfig:'CONTAINS'}],
  })));
}
if(mode==='--check-config'){
  console.log('PASS local index configuration',group,indexes.length);
}else{
  await migrate();
}

// Let Node flush CLI and monitoring output before closing Windows pipes.
async function migrate(){
  const require=createRequire(new URL('../firebase/package.json',import.meta.url));
  const prefix='firebase-tools/lib/';
  const cli=require(prefix+'auth.js');
  await require(prefix+'requireAuth.js').requireAuth({...cli.getGlobalDefaultAccount(),project});
  const {Client}=require(prefix+'apiv2.js');
  const client=new Client({urlPrefix:'https://firestore.googleapis.com'});
  const database='/v1/projects/'+project+'/databases/(default)';
  const path=database+'/collectionGroups/'+group+'/indexes';
  async function request(path,method='GET',body){
    try{return (await client.request({path,method,body,skipLog:{body:true,resBody:true,queryParams:true}})).body;}
    catch(e){throw Error('Firestore '+method+' '+e.status+' '+(e.context?.body?.error?.status??'failed'));}
  }
  assert.equal((await request(database)).name,database.slice(4));
  const cloud=await request(path);
  const existing=[];
  let page=cloud;
  do {
    existing.push(...(page.indexes??[]).filter(i=>i.name.startsWith(path.slice(4)+'/')));
    page=page.nextPageToken ? await request(path+'?pageToken='+encodeURIComponent(page.nextPageToken)) : null;
  } while(page);
  function signature(i){
    const nameOrder=notices ? i.fields.find(f=>f.fieldPath==='__name__')?.order??'DESCENDING' : null;
    return JSON.stringify([i.queryScope,nameOrder,i.fields.filter(f=>f.fieldPath!=='__name__').map(f=>[f.fieldPath,f.order??f.arrayConfig])]);
  }
  const signatures=new Map(existing.map(i=>[signature(i),i.state]));
  const missing=indexes.filter(i=>!signatures.has(signature(i)));
  const ready=indexes.filter(i=>signatures.get(signature(i))==='READY').length;
  console.log(JSON.stringify({version,project,mode,catalogRecords:places.length,catalogSha256:sha(JSON.stringify({places,hashes})),importedUsers:0,importedFixtures:0,indexes:indexes.length,ready,missing:missing.length}));
  if(mode==='--apply'){
    for(const {queryScope,fields} of missing) await request(path,'POST',{queryScope,fields});
    console.log('Requested',missing.length,'new indexes. Reconcile after they are READY.');
  }
  if(mode==='--reconcile'){
    assert.equal(ready,indexes.length);
    if(notices){
      console.log('PASS unread notification index READY');
      return;
    }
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
}
