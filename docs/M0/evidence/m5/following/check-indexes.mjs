// Read only the files tracked alongside this report. No SDK or credentials.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../../../../../src/',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const firebase=JSON.parse(read('firebase/afterglow-social-emulator.json'));
assert.equal(firebase.firestore.indexes,'firestore.indexes.json');
const config=JSON.parse(read('firebase/'+firebase.firestore.indexes));
const direction={ASCENDING:'+',DESCENDING:'-',CONTAINS:'*'};
const key=index=>index.collectionGroup+(index.queryScope==='COLLECTION_GROUP'?'/**':'')+' '+
  index.fields.map(f=>f.fieldPath+direction[f.order??f.arrayConfig]).join(' ');
const patterns=new Map();
function group(category,source,entries){
  const code=read(source);
  for(const signature of entries){
    assert(!patterns.has(signature));
    const [collection,...fields]=signature.split(' ');
    assert(code.includes(collection.replace('/**','')),signature);
    for(const field of fields){
      if(!field.startsWith('__name__'))assert(code.includes(field.slice(0,-1)),field);
    }
    patterns.set(signature,{category,source});
  }
}
group('api','services/api/src/today-index.ts',['trips throughDay+ fromDay+']);
group('api','services/api/src/notifications.ts',['notifications read+ createdAt-']);
group('api','services/api/src/community.ts',[
  'beta2Posts visibility+ placeIds*',
  'beta2Posts uid+ placeIds*',
  'beta2Posts uid+ visibility+ placeIds*',
]);
group('other','firebase/tests/afterglow-inbox.test.mjs',[
  'recipientDirectory active+ lookupName+',
  'directThreads participants* updatedAt-',
]);
group('other','firebase/tests/afterglow-registration.test.mjs',['recipientDirectory active+ userAccount+ lookupName+']);
group('other','firebase/b13c/smoke.mjs',[
  'tripMeta ownerId+ state+ createdAt- __name__-',
  'recoveryJournal environment+ issuedAt-',
]);
group('other','firebase/afterglow-media/cloud.mjs',['v5Media/** status+ expiresAt+']);
group('other','firebase/test-functions-trigger.mjs',['posts releaseId+ status+ audience+ synthetic+ publishedAt-']);
const seen=new Set();
const indexes=config.indexes.map(index=>{
  assert(['COLLECTION','COLLECTION_GROUP'].includes(index.queryScope));
  const signature=key(index);
  assert(!signature.includes('undefined')&&!seen.has(signature),signature);
  seen.add(signature);
  return {signature,...(patterns.get(signature)??{category:'review'})};
});
for(const signature of patterns.keys())assert(seen.has(signature),signature);
const categories=['api','other','review'].map(type=>[type,indexes.filter(i=>i.category===type).length]);
console.log(JSON.stringify({total:indexes.length,overrides:config.fieldOverrides.length,counts:Object.fromEntries(categories),indexes},null,2));
