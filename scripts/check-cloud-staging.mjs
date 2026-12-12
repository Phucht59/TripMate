// This test runs only in the isolated Spark staging project. It never sends mail.
// The Firebase action-link test does not attest Resend delivery or real OTP entry.
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../firebase/package.json',import.meta.url));
const fb = 'firebase-tools/lib/';
const id = 'tripmate-stg-518b6';
const origin = 'https://' + id + '.web.app';
const api = 'https://tripmate-stg-api-518b6.vercel.app';
const sdk = JSON.parse(await readFile('.local/launch/stg-sdk.json','utf8')).result.sdkConfig;
assert.equal(sdk.projectId,id);
assert(sdk.appId.startsWith('1:429670417205:web:'));
assert(!process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_AUTH_EMULATOR_HOST);
const cli = require(fb+'auth.js');
await require(fb+'requireAuth.js').requireAuth({...cli.getGlobalDefaultAccount(),project:id});
const { Client } = require(fb+'apiv2.js');
async function admin(host,path,method,body) {
  assert(path.startsWith('/v1/projects/'+id+'/') || path.startsWith('/v1/projects/'+id+':'));
  const client = new Client({urlPrefix:'https://'+host+'.googleapis.com'});
  try {
    return (await client.request({method,path,body,skipLog:{resBody:true,body:true,queryParams:true}})).body;
  } catch(e) { throw Error('Firebase '+host+' admin '+e.status+' '+(e.context?.body?.error?.status || 'error')); }
}
const key = () => randomBytes(10).toString('hex');
const tag = 'qa'+key().slice(0,12);
const email = tag+'@example.test';
const password = randomBytes(32).toString('hex');
let bearer, uid, trip;
const base = '/v1/projects/'+id;
const auth = (action,body) => admin('identitytoolkit',base+'/accounts:'+action,'POST',body);
async function client(action,body) {
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+sdk.apiKey,{
    method:'POST',headers:{'content-type':'application/json',referer:origin+'/'},body:JSON.stringify(body),redirect:'error',
  });
  const json = await response.json();
  if (!response.ok) throw Error(action+' '+response.status+' '+String(json.error?.message).split(' ')[0].slice(0,55));
  return json;
}
async function call(path,body,expected=200) {
  const r = await fetch(api+path,{method:body?'POST':'GET',headers:{origin,...(bearer?{authorization:'Bearer '+bearer}:{}),'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)});
  const j = await r.json();
  console.log(body?'POST':'GET',path.replace(trip||'___',':trip').replace(/operations\/.*/,'operations/:id'),r.status,r.headers.get('x-request-id'),j.code||'');
  assert.equal(r.status,expected);
  assert.equal(r.headers.get('access-control-allow-origin'),origin);
  return j;
}
const docRoot=base+'/databases/(default)/documents/';
const db=(path,method='GET',body)=>admin('firestore',docRoot+path,method,body);
async function clearOne(path) {
  const data = await db(path+':listCollectionIds','POST',{pageSize:100});
  assert(!data.nextPageToken);
  for (const collection of data.collectionIds??[]) {
    const docs=await db(path+'/'+collection+'?pageSize=100');
    assert(!docs.nextPageToken);
    for (const record of docs.documents??[]) {
      const ref=record.name.split('/documents/')[1];
      assert(ref.startsWith(path+'/'));
      await clearOne(ref);
    }
  }
  await db(path,'DELETE');
}
try {
  console.log(new Date().toISOString(),'Firebase staging',id);
  await call('/v1/account',undefined,401);
  const first=await client('signUp',{email,password,returnSecureToken:true});
  uid=first.localId;
  bearer=first.idToken;
  assert(first.email === email && uid && bearer);
  await call('/v1/account',undefined,403);
  const result=await auth('sendOobCode',{requestType:'VERIFY_EMAIL',email,returnOobLink:true});
  const link=new URL(result.oobLink);
  assert(link.hostname===sdk.authDomain && link.searchParams.get('mode')==='verifyEmail');
  const confirmed=await client('update',{oobCode:link.searchParams.get('oobCode')});
  assert(confirmed.localId===uid && confirmed.emailVerified);
  const login=()=>client('signInWithPassword',{email,password,returnSecureToken:true});
  bearer=(await login()).idToken;
  assert.equal((await call('/v1/account')).profile,null);
  await call('/v1/account/onboarding',{displayName:'Staging QA',handle:tag,tastes:[]});
  const data={operationId:key(),title:'Staging QA',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-11',endDate:'2026-12-13',savedPlaceIds:[]};
  trip=(await call('/v1/trips',data)).id;
  assert(trip && /^[a-zA-Z0-9_-]+$/.test(trip));
  assert.equal((await call('/v1/trips',data)).id,trip);
  const path='/v1/trips/'+trip;
  const command={action:'save-stop',operationId:key(),baseRevision:1,stopId:'stop-one',fields:{title:'Dạo phố',placeId:'hoi-an',date:'2026-12-12',time:'00:00',dayIndex:null,sharedNote:''},privateNote:'staging control'};
  const done=await call(path+'/apply',command);
  assert.equal(done.revision,2);
  assert.deepEqual(await call('/v1/operations/'+command.operationId),done);
  assert.deepEqual(await call(path+'/apply',command),done);
  await call(path+'/apply',{...command,operationId:key()},409);
  await call(path+'/apply',{action:'check-in',operationId:key(),baseRevision:2,stopId:'stop-one'});
  assert.equal((await call('/v1/memories?tripId='+trip)).items[0].timezone,data.timezone);
  await call(path+'/expenses',{operationId:key(),baseRevision:2,originalAmount:900000,currency:'VND',category:'Ăn uống',visibility:'private',note:'',splitWith:[]});
  bearer=(await login()).idToken;
  const read=await call(path);
  assert.equal(read.activities.length,1);
  assert(!JSON.stringify(read).includes(command.privateNote));
  assert.equal((await call(path+'/private')).stopNotes[command.stopId],command.privateNote);
  assert.deepEqual((await call(path+'/expenses/overview')).actual,{});
  console.log('PASS Firebase registration, action link, login, onboarding, idempotency, conflict, check-in, expense and persistence');
} catch (e) {
  console.error('FAIL',e.name,e.code||String(e.message).slice(0,99),e.stack?.split('\n').find(l=>l.includes('check-cloud-staging.mjs:'))?.split('mjs:').pop());
  process.exitCode=1;
} finally {
  if(uid) {
    try {
      if(trip && (await db('beta2Trips/'+trip)).fields.ownerUid.stringValue===uid) await clearOne('beta2Trips/'+trip);
      if ((await db('beta2Profiles/'+tag).catch(()=>null))?.fields.uid.stringValue===uid) await clearOne('beta2Profiles/'+tag);
      for (const c of ['beta2Accounts','members']) await clearOne(c+'/'+uid);
      await auth('delete',{localId:uid});
      console.log('Cleaned isolated staging identity and records');
    } catch(e) { console.error('Staging cleanup incomplete',e.message.slice(0,85));process.exitCode=1; }
  }
}
