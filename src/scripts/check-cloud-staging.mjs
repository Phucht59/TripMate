// This test runs only in the isolated Spark staging project. It never sends mail.
// The Firebase action-link test does not attest Resend delivery or real OTP entry.
import { readFile } from 'node:fs/promises';
import { randomBytes, createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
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
const users=[], docs=[];
let bearer, trip;
async function signup() {
  const tag = 'qa'+key().slice(0,12);
const email = tag+'@example.test';
const password = randomBytes(32).toString('hex');
  const first=await client('signUp',{email,password,returnSecureToken:true});
  const uid=first.localId;
  const identity={uid,tag};
  users.push(identity);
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
  if (process.argv.includes('--entry')) {
    const browser = await chromium.launch({channel:'msedge'});
    try {
      const page = await browser.newPage({baseURL:origin,locale:'vi-VN',viewport:{width:375,height:812}});
      const errors = [];
      page.on('pageerror',e=>errors.push(e.name));
      await page.goto('/');
      await page.waitForURL(origin+'/auth');
      await page.getByLabel('Email',{exact:true}).fill(email);
      await page.locator('input[name=password]').fill(password);
      const [response] = await Promise.all([
        page.waitForResponse(r=>r.url()===api+'/v1/account/onboarding' && r.request().method()==='POST'),
        page.getByRole('button',{name:'Đăng nhập',exact:true}).click(),
      ]);
      assert.equal(response.status(),200);
      assert.deepEqual(response.request().postDataJSON(),{automatic:true});
      const profile = await response.json();
      assert.match(profile.handle,/^ban-[a-f0-9]{16}$/);
      assert.deepEqual(profile.tastes,[]);
      await page.waitForURL(origin+'/community');
      await page.locator('.tm-shell').waitFor();
      await page.goto('/onboarding');
      await page.waitForURL(origin+'/community');
      await page.goto('/profile');
      await page.getByRole('button',{name:'Chỉnh sửa hồ sơ',exact:true}).click();
      assert.equal(await page.locator('input[name=handle]').inputValue(),profile.handle);
      await page.locator('input[name=handle]').fill(tag);
      await page.locator('input[name=displayName]').fill('Staging QA');
      await page.getByRole('button',{name:'Lưu hồ sơ',exact:true}).click();
      await page.getByText('@'+tag,{exact:true}).first().waitFor();
      await page.goto('/');
      await page.waitForURL(origin+'/community');
      assert.equal((await call('/v1/account')).profile.handle,tag);
      assert.deepEqual(errors,[]);
      console.log('PASS first verified login, automatic handle, onboarding redirect, rename and returning session');
    } finally { await browser.close(); }
  } else await call('/v1/account/onboarding',{displayName:'Staging QA',handle:tag,tastes:[]});
  return Object.assign(identity,{login,bearer,async verifyWeb() {
    const browser=await chromium.launch({channel:'msedge'});
    try {
      const page=await browser.newPage({baseURL:origin,locale:'vi-VN',viewport:{width:390,height:844}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      page.on('console',m=>{if(/violates|blocked by|content security policy/i.test(m.text()))errors.push('CSP')});
      await page.goto('/auth');
      await page.getByLabel('Email',{exact:true}).fill(email);
      await page.getByLabel('Mật khẩu').fill(password);
      const account=()=>page.waitForResponse(r=>r.url()===api+'/v1/account' && r.request().method()==='GET' && r.status()===200);
      await Promise.all([account(),page.getByRole('button',{name:'Đăng nhập',exact:true}).click()]);
      await page.locator('.tm-shell').waitFor();
      await Promise.all([account(),page.goto('/trips')]);
      await page.getByText('Staging QA',{exact:true}).first().waitFor();
      assert.deepEqual(errors,[]);
      console.log('PASS Edge cloud sign-in, session on navigation and persisted trip');
    } finally { await browser.close(); }
  }});
}
function track(collection,id,uid,field='ownerUid') {
  assert(id && /^[a-zA-Z0-9_-]+$/.test(id));
  docs.push({path:collection+'/'+id,uid,field});
  return id;
}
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
async function call(path,body,expected=200,method=body?'POST':'GET') {
  const send=()=>fetch(api+path,{method,headers:{origin,...(bearer?{authorization:'Bearer '+bearer}:{}),'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)});
  const r=await send().catch(async e=>{
    if (method==='POST' && !body?.operationId) throw e;
    console.log('Retry transport',method,e.cause?.code||e.name);
    return send();
  });
  const j = await r.json();
  console.log(method,path.replace(/[a-zA-Z0-9_-]{18,}/g,':id').replace(/profiles\/[^/]+/,'profiles/:handle'),r.status,r.headers.get('x-request-id'),j.code||'');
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
  const owner=await signup();
  const {uid,tag,login}=owner;
  if (process.argv.includes('--entry')) {
    assert.equal(users.length,1);
  } else if (process.argv.includes('--media')) {
    const content=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
    const hash=createHash('sha256').update(content).digest('hex');
    const operationId=key();
    const body={scope:'post',targetId:operationId,index:0,bytes:content.length,mime:'image/webp',sha256:hash};
    const intent='/v1/media/upload-intent';
    await call(intent,{...body,bytes:1048577},422);
    await call(intent,{...body,mime:'image/jpeg'},422);
    const ticket=await call(intent,body);
    const media=track('beta2Media',ticket.id,uid,'uid');
    const remote=new URL(ticket.uploadUrl);
    assert.equal(remote.origin,'https://cezywdffsmomxqnwzapq.supabase.co');
    assert.equal(remote.pathname,'/storage/v1/object/upload/sign/tripmate-staging/'+media+'.webp');
    assert(remote.searchParams.has('token') && ticket.expiresInSeconds===7200);
    const asset='/v1/media/'+media;
    let post;
    try {
      const cors=await fetch(remote,{method:'OPTIONS',headers:{origin,'access-control-request-method':'PUT','access-control-request-headers':'content-type'}});
      assert(cors.ok && ['*',origin].includes(cors.headers.get('access-control-allow-origin')));
      const uploaded=await fetch(remote,{method:'PUT',body:content,headers:{origin,'Content-Type':'image/webp'},redirect:'error'});
      console.log('Signed PUT',uploaded.status,'bytes',content.length);
      assert(uploaded.ok);
      const restored=await call(intent,body);
      assert.equal(restored.id,media);
      assert.equal(restored.uploadUrl,null);
      post=track('beta2Posts',(await call('/v1/community',{operationId,kind:'photo',visibility:'private',body:'Staging QA',placeIds:['hoi-an'],mediaIds:[media],guideId:null})).id,uid,'uid');
      const link='/v1/posts/'+post+'/media/'+media;
      const own=await fetch(api+link,{headers:{authorization:'Bearer '+bearer,origin}});
      assert.equal(own.status,200);
      assert.equal(createHash('sha256').update(new Uint8Array(await own.arrayBuffer())).digest('hex'),hash);
      await call(asset,undefined,409,'DELETE');
      await signup();
      await call(link,undefined,404);
      await call(asset,undefined,404,'DELETE');
      console.log('PASS real signed WebP, CORS, retry, checksum, private visibility, ownership');
    } finally {
      bearer=owner.bearer;
      if(post)await call('/v1/posts/'+post,undefined,200,'DELETE');
      await call(asset,undefined,200,'DELETE');
      console.log('PASS retired staging upload');
    }
  } else {
  const data={operationId:key(),title:'Staging QA',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-11',endDate:'2026-12-13',savedPlaceIds:[]};
  trip=(await call('/v1/trips',data)).id;
  track('beta2Trips',trip,uid);
  assert.equal((await call('/v1/trips',data)).id,trip);
  await owner.verifyWeb();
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
  assert.deepEqual((await call(path+'/expenses/overview')).actual,{VND:900000});
  const summary = await call(path+'/expenses/overview');
  assert.deepEqual(summary.sharedActual,{});
  assert.deepEqual(summary.privateActual,{VND:900000});
  const schedule = await call(path+'/share/preview?schedule=1');
  assert.equal(schedule.itinerary.length,3);
  assert.deepEqual(schedule.itinerary[1].stops,[{title:'Dạo phố',placeId:'hoi-an',time:'00:00'}]);
  assert(!JSON.stringify(schedule).includes(command.privateNote));
  console.log('PASS shared and private expense separation, three-day schedule, stops, time, private note excluded');
  const preview=await call(path+'/share/preview');
  assert.deepEqual(preview.itinerary.flatMap(day=>day.placeIds),['hoi-an']);
  assert(!preview.costRange && !JSON.stringify(preview).includes(command.privateNote));
  await call('/v1/saved/place/hoi-an',{enabled:true},200,'PUT');
  assert.equal((await call('/v1/saved')).items.length,1);
  const review='/v1/places/hoi-an/review';
  // Canonical review keyed by this isolated identity, cleaned even if the response is lost.
  owner.review=true;
  for(const stars of [3,4]) await call(review,{stars,text:'Staging QA'},200,'PUT');
  const reviews=(await call('/v1/account/export?group=reviews')).items;
  assert.equal(reviews.length,1);
  assert.equal(reviews[0].stars,4);
  const post=track('beta2Posts',(await call('/v1/community',{operationId:key(),kind:'status',body:'Stage only',visibility:'private',placeIds:['hoi-an'],mediaIds:[],guideId:null})).id,uid,'uid');
  const guide=track('beta2Guides',(await call('/v1/guides',{operationId:key(),title:'Staging QA',destination:'Hoi An',summary:'A short trip',tips:'Walk in the morning',itinerary:[{label:'Day one',placeIds:['hoi-an']}],visibility:'members'})).id,uid);
  const reader=await signup();
  await call('/v1/posts/'+post,undefined,404);
  await call(path,undefined,404);
  assert.equal((await call('/v1/guides/'+guide)).version,1);
  const copyInput={operationId:key(),guideId:guide,version:1,startDate:'2026-12-12'};
  const copy=track('beta2Trips',(await call('/v1/trips/copy',copyInput)).id,reader.uid);
  assert.equal((await call('/v1/trips/copy',copyInput)).id,copy);
  bearer=owner.bearer;
  await call('/v1/guides/'+guide,undefined,200,'DELETE');
  await call('/v1/posts/'+post,undefined,200,'DELETE');
  await call('/v1/posts/'+post,undefined,404);
  const thread='/v1/inbox/'+track('beta2Threads',(await call('/v1/inbox',{handle:reader.tag})).id,uid,'startedBy');
  const message={operationId:key(),messageId:key(),text:'Staging QA',attachment:{type:'trip',id:trip}};
  const sent=await call(thread+'/messages',message);
  assert.deepEqual(await call(thread+'/messages',message),sent);
  assert.equal((await call('/v1/account/export?group=messages')).items.length,1);
  bearer=reader.bearer;
  const attachment=async()=> (await call(thread+'/messages')).items[0].attachment;
  assert.deepEqual(await attachment(),{available:false});
  assert.equal((await call('/v1/account/export?group=messages')).items.length,0);
  await call(thread+'/accept',{});
  await call(path,undefined,404);
  bearer=owner.bearer;
  const oldInvite=track('beta2Invites',(await call(path+'/invites',{operationId:key(),handle:reader.tag,role:'EDITOR'})).id,uid,'issuer');
  const invite=track('beta2Invites',(await call(path+'/invites',{operationId:key(),handle:reader.tag,role:'COMPANION'})).id,uid,'issuer');
  bearer=reader.bearer;
  await call('/v1/guides/'+guide,undefined,404);
  assert.equal((await call('/v1/trips/'+copy)).trip.source.version,1);
  assert((await call('/v1/notifications?mode=all')).items.some(n=>n.id===invite));
  await call('/v1/invites/'+invite+'/accept',{});
  assert.equal((await attachment()).available,true);
  assert.deepEqual((await call(path+'/expenses/overview')).actual,{});
  assert.deepEqual((await call(path+'/expenses?visibility=private')).items,[]);
  assert(!JSON.stringify(await call(path+'/private')).includes(command.privateNote));
  await call(path+'/apply',{...command,operationId:key()},403);
  bearer=owner.bearer;
  await call(path+'/members/'+reader.uid,{role:null},200,'PUT');
  bearer=reader.bearer;
  await call(path,undefined,404);
  await call('/v1/invites/'+oldInvite+'/accept',{},404);
  await call(path+'/expenses/overview',undefined,404);
  assert.deepEqual(await attachment(),{available:false});
  await call('/v1/profiles/'+tag+'/follow',{enabled:true},200,'PUT');
  await call('/v1/profiles/'+tag+'/block',{enabled:true},200,'PUT');
  bearer=owner.bearer;
  await call('/v1/profiles/'+reader.tag+'/follow',{enabled:true},404,'PUT');
  await auth('update',{localId:reader.uid,disableUser:true});
  bearer=reader.bearer;
  await call('/v1/account',undefined,401);
  console.log('PASS canonical review, export, DM attachment, block and disabled token');
  console.log('PASS Firebase login, persistence, retries, conflict, memories, saved, posts, copy, invites, privacy, RBAC and revocation');
  }
} catch (e) {
  console.error('FAIL',e.name,e.code||String(e.message).slice(0,99),e.stack?.split('\n').find(l=>l.includes('check-cloud-staging.mjs:'))?.split('mjs:').pop());
  process.exitCode=1;
} finally {
  async function clean(fn) {
    try {await fn();}
    catch(e) {console.error('Staging cleanup incomplete',e.code||e.name);process.exitCode=1;}
  }
  for (const {path,uid,field} of docs.reverse()) await clean(async()=>{
    assert.equal((await db(path)).fields[field].stringValue,uid);
    await clearOne(path);
  });
  for (const {uid,tag,review} of users) await clean(async()=>{
    if(review) await db('beta2PlaceReviews/hoi-an/entries/'+uid,'DELETE');
    if (process.argv.includes('--entry')) {
      const generated=(await db('beta2Accounts/'+uid).catch(()=>null))?.fields.handle?.stringValue;
      if (/^ban-[a-f0-9]{16}$/.test(generated) && (await db('beta2Profiles/'+generated))?.fields.uid.stringValue===uid) await clearOne('beta2Profiles/'+generated);
    }
    if ((await db('beta2Profiles/'+tag).catch(()=>null))?.fields.uid.stringValue===uid) await clearOne('beta2Profiles/'+tag);
    for (const c of ['beta2Accounts','members']) await clearOne(c+'/'+uid);
    await auth('delete',{localId:uid});
    console.log('Cleaned isolated staging identity');
  });
}
