// Human-in-the-loop test. Never read the OTP input, save browser state or log any request bodies.
import { chromium } from 'playwright-core';
import { randomBytes, createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const [tier,release]=process.argv.slice(2);
assert(['stg','prod'].includes(tier));
assert.match(release,/^[a-f0-9]{40}$/);
const stg=tier==='stg';
const project=stg?'tripmate-stg-518b6':'tripmate-518b6';
const origin=stg?'https://tripmate-stg-518b6.web.app':'https://heytripmate.me';
const api=stg?'https://tripmate-stg-api-518b6.vercel.app':'https://api.heytripmate.me';
const mailbox=process.env.TRIPMATE_TEST_MAILBOX;
assert(/^[a-z0-9.]+@gmail\.com$/i.test(mailbox));
assert(!process.env.FIREBASE_AUTH_EMULATOR_HOST && !process.env.FIRESTORE_EMULATOR_HOST);
const sdk=JSON.parse(await readFile('.local/launch/'+tier+'-sdk.json','utf8')).result.sdkConfig;
assert.equal(sdk.projectId,project);
const health=await (await fetch(api+'/api/health',{redirect:'error'})).json();
assert(health.ok && health.provider==='resend' && health.release===release);
const version=await (await fetch(origin+'/release.json',{redirect:'error'})).json();
assert(version.release===release && version.project===project);
const require=createRequire(new URL('../firebase/package.json',import.meta.url));
const prefix='firebase-tools/lib/';
const cli=require(prefix+'auth.js');
await require(prefix+'requireAuth.js').requireAuth({...cli.getGlobalDefaultAccount(),project});
const {Client}=require(prefix+'apiv2.js');
async function admin(host,path,method='GET',body) {
  const client=new Client({urlPrefix:'https://'+host+'.googleapis.com'});
  try{return (await client.request({method,path:'/v1/projects/'+project+path,body,skipLog:{body:true,resBody:true,queryParams:true}})).body;}
  catch(e){if(e.status===404 && method==='GET')return null;throw Error('Admin '+host+' status '+e.status);}
}
const auth=(action,body)=>admin('identitytoolkit','/accounts:'+action,'POST',body);
const db=(path,method,body)=>admin('firestore','/databases/(default)/documents/'+path,method,body);
const key=()=>randomBytes(10).toString('hex');
const controlled=[],docs=[];
async function remove(path){
  const groups=await db(path+':listCollectionIds','POST',{pageSize:50});
  assert(!groups.nextPageToken);
  for(const group of groups.collectionIds??[]){
    const sub=await db(path+'/'+group+'?pageSize=100');
    assert(!sub.nextPageToken);
    for(const row of sub.documents??[]){
      const child=row.name.split('/documents/')[1];
      assert(child.startsWith(path+'/'));
      await remove(child);
    }
  }
  await db(path,'DELETE');
}
function track(group,id,actor,field='ownerUid'){
  assert(id && /^[a-zA-Z0-9_-]+$/.test(id));
  docs.push({path:group+'/'+id,actor,field});
  return id;
}
async function token(actor) {
  const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+sdk.apiKey,{
    method:'POST',headers:{'content-type':'application/json',referer:origin+'/'},redirect:'error',
    body:JSON.stringify({email:actor.email,password:actor.password,returnSecureToken:true})});
  assert(response.ok);
  const result=await response.json();
  assert(result.localId===actor.uid && result.idToken);
  return result.idToken;
}
async function call(actor,path,body,status=200,method=body?'POST':'GET'){
  const response=await fetch(api+path,{method,redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{origin,'content-type':'application/json',authorization:'Bearer '+actor.token},body:JSON.stringify(body)});
  console.log(method,path.replace(/[a-zA-Z0-9_-]{18,}/g,':id'),response.status,response.headers.get('x-request-id'));
  assert.equal(response.status,status);
  return response.json();
}
const browser=await chromium.launch({channel:'msedge',headless:false});
async function enroll(){
  const tag='qa'+key().slice(0,14);
  const email=mailbox.replace('@','+tm'+tier+tag+'@');
  const password='T'+randomBytes(24).toString('hex')+'Ta9!';
  const page=await browser.newPage({baseURL:origin,locale:'vi-VN',viewport:{width:960,height:720}});
  page.on('response',r=>{ if(r.url().startsWith(api+'/v1/account')&&r.request().method()!=='OPTIONS')console.log('Account',r.status(),r.headers()['x-request-id']); });
  const button=name=>page.getByRole('button',{name,exact:true});
  const fill=async()=>{
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
  };
  const wait=(path,timeout=30000)=>page.waitForResponse(r=>r.url()===api+path && r.request().method()!=='OPTIONS' && r.ok(),{timeout});
  const home=await page.goto('/auth');
  assert(home.ok() && new URL(page.url()).origin===origin);
  await button('Tạo tài khoản').click();
  await fill();
  const [signup]=await Promise.all([page.waitForResponse(r=>r.url().startsWith('https://identitytoolkit.googleapis.com/v1/accounts:signUp?') && r.request().method()==='POST'),button('Tạo tài khoản').click()]);
  assert(signup.ok());
  const registered=await signup.json();
  assert(registered.email===email && /^[A-Za-z0-9_-]{1,128}$/.test(registered.localId));
  const actor={email,password,tag,uid:registered.localId};
  controlled.push(actor);
  const [sent]=await Promise.all([page.waitForResponse(r=>r.url()===api+'/v1/auth/otp/request-verification' && r.request().method()==='POST'),button('Gửi mã xác minh').click()]);
  console.log('Request OTP',sent.status(),sent.headers()['x-request-id'],new Date().toISOString());
  assert(sent.ok() && (await sent.json()).status==='sent');
  await page.locator('input[autocomplete="one-time-code"]').first().focus();
  console.log('WAITING for mailbox owner to verify in TripMate');
  page.on('response',r=>{if(r.url()===api+'/v1/auth/otp/verify-email' && r.request().method()==='POST')console.log('Verification response',r.status(),r.headers()['x-request-id']);});
  const verified=await wait('/v1/auth/otp/verify-email',610000);
  assert.equal((await verified.json()).emailVerified,true);
  await page.locator('.tm-shell').waitFor();
  await page.goto('/profile');
  await button('Chỉnh sửa hồ sơ').click();
  await page.locator('input[name="displayName"]').fill('TripMate QA');
  await page.locator('input[name="handle"]').fill(tag);
  await Promise.all([wait('/v1/account/onboarding'),button('Lưu hồ sơ').click()]);
  await page.locator('.tm-shell').waitFor();
  console.log('PASS profile saved');
  await page.goto('/settings');
  await button('Đăng xuất').click();
  await page.getByRole('link',{name:'Đăng nhập',exact:true}).first().waitFor();
  await page.goto('/auth');
  await fill();
  await Promise.all([wait('/v1/account'),button('Đăng nhập').click()]);
  await page.locator('.tm-shell').waitFor();
  actor.token=await token(actor);
  assert((await call(actor,'/v1/account')).profile.handle===tag);
  console.log('PASS browser signup, email OTP, profile, logout, login and persistence',tier);
  await page.close();
  return actor;
}
async function run(){
  const actor=await enroll();
  if(stg)return;
  await production(actor);
}
async function production(actor){
  const input={operationId:key(),kind:'status',body:'QA',visibility:'private',placeIds:['hoi-an'],mediaIds:[],guideId:null};
  const picture=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
  const digest=createHash('sha256').update(picture).digest('hex');
  const ticket=await call(actor,'/v1/media/upload-intent',{scope:'post',targetId:input.operationId,index:0,mime:'image/webp',bytes:picture.length,sha256:digest});
  const media=track('beta2Media',ticket.id,actor,'uid');
  assert(ticket.uploadUrl.startsWith('https://cezywdffsmomxqnwzapq.supabase.co/storage/v1/object/upload/sign/tripmate-private/'+media+'.webp?'));
  actor.pendingMedia=media;
  const uploaded=await fetch(ticket.uploadUrl,{method:'PUT',redirect:'error',headers:{origin,'content-type':'image/webp'},body:picture});
  assert(uploaded.ok);
  const post=track('beta2Posts',(await call(actor,'/v1/community',{...input,kind:'photo',mediaIds:[media]})).id,actor,'uid');
  actor.pendingPost=post;
  const photo=await fetch(api+'/v1/posts/'+post+'/media/'+media,{headers:{origin,authorization:'Bearer '+actor.token}});
  assert(photo.ok && createHash('sha256').update(new Uint8Array(await photo.arrayBuffer())).digest('hex')===digest);
  console.log('PASS signed private media',picture.length,'bytes and matching checksum');
  await call(actor,'/v1/posts/'+post,undefined,200,'DELETE');
  actor.pendingPost=null;
  await call(actor,'/v1/media/'+media,undefined,200,'DELETE');
  actor.pendingMedia=null;
  await call(actor,'/v1/saved/place/hoi-an',{enabled:true},200,'PUT');
  assert.equal((await call(actor,'/v1/saved')).items.length,1);
  const guide=track('beta2Guides',(await call(actor,'/v1/guides',{operationId:key(),title:'QA',destination:'Hội An',summary:'Kiểm tra kỹ thuật',tips:'Đi bộ',itinerary:[{label:'Ngày 1',placeIds:['hoi-an']}],visibility:'members'})).id,actor);
  const trip=track('beta2Trips',(await call(actor,'/v1/trips/copy',{operationId:key(),guideId:guide,version:1,startDate:'2026-12-12'})).id,actor);
  await call(actor,'/v1/guides/'+guide,undefined,200,'DELETE');
  const path='/v1/trips/'+trip;
  const stop=(await call(actor,path)).activities[0].id;
  const command={action:'save-stop',operationId:key(),baseRevision:1,stopId:stop,fields:{title:'Hội An',placeId:'hoi-an',date:'2026-12-12',time:'10:00',dayIndex:null,sharedNote:''},privateNote:'private control'};
  // Simulate a lost response after successful server commit. Recover using only the operation ID.
  const request=await fetch(api+path+'/apply',{method:'POST',redirect:'error',headers:{origin,'content-type':'application/json',authorization:'Bearer '+actor.token},body:JSON.stringify(command)});
  assert(request.ok);
  await request.body.cancel();
  const receipt=await call(actor,'/v1/operations/'+command.operationId);
  assert(receipt.status==='confirmed' && receipt.revision===2);
  console.log('PASS recovery after dropped response');
  assert.deepEqual(await call(actor,'/v1/operations/'+command.operationId),receipt);
  assert.deepEqual(await call(actor,path+'/apply',command),receipt);
  await call(actor,path+'/apply',{...command,operationId:key()},409);
  await call(actor,path+'/apply',{action:'check-in',operationId:key(),baseRevision:2,stopId:stop});
  assert.equal((await call(actor,'/v1/memories?tripId='+trip)).items.length,1);
  await call(actor,path+'/expenses',{operationId:key(),baseRevision:2,originalAmount:100000,currency:'VND',category:'Ăn uống',visibility:'private',note:'',splitWith:[]});
  assert(!(await call(actor,path+'/share/preview')).costRange);
  const guest=await enroll();
  const inv=track('beta2Invites',(await call(actor,path+'/invites',{operationId:key(),handle:guest.tag,role:'COMPANION'})).id,actor,'issuer');
  await call(guest,'/v1/invites/'+inv+'/accept',{});
  assert.deepEqual((await call(guest,path+'/expenses/overview')).actual,{});
  await call(actor,path+'/members/'+guest.uid,{role:null},200,'PUT');
  await call(guest,path,undefined,404);
  actor.token=await token(actor);
  assert.equal((await call(actor,path+'/expenses/overview')).actual.VND,100000);
  console.log('PASS private post, save, fork, planner, receipt retry, 409, check-in, memory, expense, sharing, revocation and re-login');
}
try {await run();}
catch(e){console.error('FAIL',e.name,e.code??'',e.stack?.split('\n').find(l=>l.includes('check-live-mail.mjs:'))?.split('mjs:').pop());process.exitCode=1;}
finally{
  await browser.close();
  for(const actor of controlled){
    try {
      const {uid,email,tag}=actor;
      const record=(await auth('lookup',{localId:[uid]})).users[0];
      assert(record.email===email && record.localId===uid && email.includes('+tm'+tier+tag+'@'));
      if(actor.pendingPost)await call(actor,'/v1/posts/'+actor.pendingPost,undefined,200,'DELETE');
      if(actor.pendingMedia)await call(actor,'/v1/media/'+actor.pendingMedia,undefined,200,'DELETE');
      for(const doc of docs.filter(d=>d.actor===actor).reverse()){
        assert((await db(doc.path))?.fields[doc.field]?.stringValue===uid);
        await remove(doc.path);
      }
      const generated=(await db('beta2Accounts/'+uid))?.fields?.handle?.stringValue;
      if(/^ban-[a-f0-9]{16}$/.test(generated) && (await db('beta2Profiles/'+generated))?.fields.uid.stringValue===uid) await remove('beta2Profiles/'+generated);
      if((await db('beta2Profiles/'+tag))?.fields.uid.stringValue===uid) await remove('beta2Profiles/'+tag);
      const challenge='authOtpChallenges/verify_'+uid;
      const row=(await db(challenge))?.fields;
      if(row?.uid?.stringValue===uid){
        if(row.operationId?.stringValue)await db('authOtpReceipts/'+row.operationId.stringValue,'DELETE');
        await db(challenge,'DELETE');
      }
      for(const c of ['beta2Accounts','members'])await remove(c+'/'+uid);
      await auth('delete',{localId:uid});
      console.log('Cleaned controlled identity. Quota and abuse counters retained.');
    } catch(e){console.error('Cleanup incomplete',e.name);process.exitCode=1;}
  }
}
