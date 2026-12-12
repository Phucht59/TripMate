// Private demonstration requested by the owner. No Auth changes. No public posts.
// The only write is a single Firestore commit with 67 create-only preconditions.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {makeCircle} from './private-circle.mjs';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
const project='tripmate-518b6',api='https://api.heytripmate.me',web='https://heytripmate.me';
const [action,release]=process.argv.slice(2);
assert(['check','create'].includes(action));
assert(/^[a-f0-9]{40}$/.test(release));
assert(!process.env.FIRESTORE_EMULATOR_HOST&&!process.env.FIREBASE_AUTH_EMULATOR_HOST);
const require=createRequire(new URL('../firebase/package.json',import.meta.url));
const prefix='firebase-tools/lib/';
const cli=require(prefix+'auth.js');
await require(prefix+'requireAuth.js').requireAuth({...cli.getGlobalDefaultAccount(),project});
const {Client}=require(prefix+'apiv2.js');
async function request(service,path,body){
 const client=new Client({urlPrefix:'https://'+service+'.googleapis.com'});
 try{return (await client.request({method:body?'POST':'GET',path,body,skipLog:{body:true,resBody:true,queryParams:true}})).body}
 catch(e){if(e.status===404 && !body)return null;throw new Error(service+' '+e.status+' '+(e.context?.body?.error?.status||'error'))}
}
const email=process.env.TRIPMATE_CIRCLE_OWNER;
assert(email && /^[^@]+@[^@]+$/.test(email));
const root='projects/'+project+'/databases/(default)/documents';
const get=path=>request('firestore','/v1/'+root+'/'+path);
const lookup=body=>request('identitytoolkit','/v1/projects/'+project+'/accounts:lookup',body);
const identities=(await lookup({email:[email]})).users;
assert(identities?.length===1&&identities[0].email===email&&identities[0].emailVerified===true&&!identities[0].disabled);
const owner=identities[0].localId;
const m=(await get('members/'+owner))?.fields;
assert(m?.enabled.booleanValue && m.status.stringValue==='active'&&!m.sandboxSynthetic?.booleanValue);
const initial=makeCircle(owner);
const {batch,thread,trip,handle}=initial;
const group='beta2Threads/'+thread;
const prior=await get(group);
let stamp=prior?.fields?.seedAt?.integerValue;
if(prior && !stamp){
 // First rollout used the notification timestamp as the origin for ordered IDs.
 const notice=await get([...initial.docs.keys()].find(path=>path.includes('/notifications/')));
 if(notice?.fields?.qaBatch?.stringValue===batch)stamp=notice.fields.createdAt.integerValue;
 if(!stamp){
  const records=await request('firestore','/v1/'+root+':runQuery',{structuredQuery:{
   from:[{collectionId:'beta2Posts'}],where:{fieldFilter:{field:{fieldPath:'groupId'},op:'EQUAL',value:{stringValue:thread}}},limit:40}});
  const first=records.find(r=>r.document?.fields?.qaBatch?.stringValue===batch && r.document.fields.uid.stringValue===initial.docs.get(group).people[1]);
  assert(first,'Missing first sample');
  stamp=Number(first.document.fields.createdAt.integerValue)+20*90000;
 }
}
const {docs,posts}=prior?makeCircle(owner,Number(stamp)):initial;
const ordered=[...docs.keys()];
const synthetic=docs.get(group).people.slice(1);
assert(synthetic.length===10 && !(await lookup({localId:synthetic})).users?.length);
function encode(v){
 if(v===null)return {nullValue:null};
 if(typeof v==='string')return {stringValue:v};
 if(typeof v==='number')return {integerValue:String(v)};
 if(typeof v==='boolean')return {booleanValue:v};
 if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
 return {mapValue:{fields:fields(v)}};
}
const fields=v=>Object.fromEntries(Object.entries(v).map(([field,value])=>[field,encode(value)]));
const load=async url=>{
 const res=await fetch(url,{headers:{origin:web},redirect:'error',signal:AbortSignal.timeout(30000)});
 assert.equal(res.status,200);return res.json()
};
const health=await load(api+'/api/health');
assert(health.release===release&&health.provider==='resend'&&health.ok && (await load(web+'/release.json')).release===release);
if(!prior && action==='create'){
 const writes=ordered.map(path=>({update:{name:root+'/'+path,fields:fields(docs.get(path))},currentDocument:{exists:false}}));
 const committed=await request('firestore','/v1/'+root+':commit',{writes});
 assert.equal(committed.writeResults.length,docs.size);
 console.log('Atomic create',committed.writeResults.length,committed.commitTime);
}else if(!prior){console.log('Not provisioned yet');process.exit(0)}
const result=await request('firestore','/v1/'+root+':batchGet',{documents:ordered.map(p=>root+'/'+p)});
const rows=Array.isArray(result)?result:JSON.parse(result);
assert.equal(rows.length,67);
for(const row of rows){
 const doc=row.found;assert(doc && doc.fields.qaBatch.stringValue===batch);
 const path=doc.name.split('/documents/')[1],expected=docs.get(path);
 assert(expected);
 const f=doc.fields;
 if(path===group){assert(f.hasPosts.booleanValue);assert.deepEqual(f.people.arrayValue.values.map(v=>v.stringValue),expected.people)}
 if(path.startsWith('members/'))assert(f.sandboxSynthetic.booleanValue);
 if(path.startsWith('beta2Posts/')&&!path.includes('comments/'))assert(f.visibility.stringValue==='private'&&f.groupId.stringValue===thread);
 for(const field of ['uid','body','text','handle','groupId','ownerUid','startedBy','id'])if(field in expected)assert(f[field].stringValue===expected[field]);
}
// Compare document identities and Firestore revisions without exporting their contents.
const revisions=rows.map(({found})=>[found.name,found.updateTime]).sort(([a],[b])=>a.localeCompare(b,'en'));
const fingerprint=createHash('sha256').update(JSON.stringify(revisions)).digest('hex');
const counters={fingerprint,profiles:10,loginAccountsCreated:0,groupMembers:11,posts:10,replies:10,messages:10,documents:rows.length};
console.log('Verified',counters);
for(const path of ['profiles/'+handle,'inbox/'+thread,'inbox/'+thread+'/messages','community?groupId='+thread,'posts/'+posts[0],'posts/'+posts[0]+'/comments']){
 const r=await fetch(api+'/v1/'+path,{headers:{origin:web},redirect:'error'});
 assert([401,404].includes(r.status));console.log('Anonymous',path.split('/')[0].split('?')[0],r.status);
}
const feed=await load(api+'/v1/community');
assert(!feed.items.some(p=>posts.includes(p.id)));
await mkdir('.local/launch',{recursive:true});
await writeFile('.local/launch/circle-summary.json',JSON.stringify({release,at:new Date().toISOString(),...counters,chat:web+'/inbox/'+thread,board:web+'/community?groupId='+thread,planner:web+'/trips/'+trip+'/planner',publicFeedMatches:0},null,2));
