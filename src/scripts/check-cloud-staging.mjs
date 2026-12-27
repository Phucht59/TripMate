// This test runs only in the isolated Spark staging project. It never sends mail.
// The Firebase action-link test does not attest Resend delivery or real OTP entry.
import { readFile } from 'node:fs/promises';
import {observeFeedFrame,signedFeedStages} from './observe-feed-frame.mjs';
import { randomBytes, createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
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
const password = 'T'+randomBytes(32).toString('hex');
  // A healthy web entry or anonymous 401 does not prove that Firestore can
  // still read account documents. Fail before provisioning another identity.
  await db('beta2Accounts/'+key()).catch(error=>{
    if(!error.message.includes('admin 404 NOT_FOUND'))throw error;
  });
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
    const browser = process.argv.includes('--webkit') ? await webkit.launch() : await chromium.launch({channel:'msedge'});
    try {
      const page = await browser.newPage({baseURL:origin,locale:'vi-VN',viewport:{width:375,height:812}});
      const errors = [];
      page.on('pageerror',e=>{
        errors.push(e.name);
        console.error('Page exception',new URL(page.url()).pathname.split('/')[1],e.name,String(e.message).replace(/[A-Za-z0-9_-]{15,}/g,'…').slice(0,90),e.stack?.split('\n')[0]?.split('?')[0].slice(0,110));
      });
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
      await page.waitForLoadState('networkidle');
      await page.goto('/onboarding');
      await page.waitForURL(origin+'/community');
      await page.waitForLoadState('networkidle');
      await page.goto('/profile');
      await page.getByRole('button',{name:'Chỉnh sửa hồ sơ',exact:true}).click();
      assert.equal(await page.locator('input[name=handle]').inputValue(),profile.handle);
      await page.locator('input[name=handle]').fill(tag);
      await page.locator('input[name=displayName]').fill('Staging QA');
      await page.locator('textarea[name=bio]').fill('Đi bộ, tìm quán cà phê ven sông.');
      await page.locator('.tm-cover-picker button').first().click();
      await page.screenshot({path:'.local/launch/ui-edit-profile.png',animations:'disabled'});
      await page.getByRole('button',{name:'Lưu hồ sơ',exact:true}).click();
      await page.getByText('@'+tag,{exact:true}).first().waitFor();
      await page.locator('.tm-profile-landscape').waitFor();
      await page.locator('.tm-bio').waitFor();
      await page.waitForLoadState('networkidle');
      await page.getByRole('link',{name:'Viết bài đầu tiên',exact:true}).waitFor();
      assert.deepEqual(await page.locator('.tm-profile-tabs button').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label'))),['Ảnh','Bài chữ','Check-in đã chia sẻ','Cẩm nang']);
      assert(await page.locator('.tm-profile-tabs').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await page.screenshot({path:'.local/launch/ui-profile.png',animations:'disabled'});
      await page.locator('.tm-profile-tabs').getByRole('button',{name:'Cẩm nang'}).click();
      await page.getByRole('link',{name:'Viết cẩm nang',exact:true}).click();
      // The profile may already have loaded the shared catalog.
      const firstStop=page.locator('.tm-guide-stop-title input').first();
      await firstStop.fill('Hội An');
      await page.locator('.tm-stop-matches button').filter({hasText:'Hội An'}).first().waitFor();
      await firstStop.fill('');
      await page.waitForURL(origin+'/guides/new');
      await page.getByRole('button',{name:'Xuất bản cẩm nang',exact:true}).waitFor();
      console.log('PASS complete profile, five tabs fit, guide creation from profile');
      await page.goto('/');
      await page.waitForURL(origin+'/community');
      await page.waitForLoadState('networkidle');
      assert.equal((await call('/v1/account')).profile.handle,tag);
      if(process.argv.includes('--upload')) {
        const { exercise } = await import('./check-upload-ui.mjs');
        await exercise({page,api,call,track,uid});
      } else if(process.argv.includes('--journey')) {
        const { exercise } = await import('./check-journey-ui.mjs');
        await exercise({page,api,call,track,uid,identity});
      }
      assert.deepEqual(errors,[]);
      console.log('PASS first verified login, automatic handle, onboarding redirect, rename and returning session');
    } finally { await browser.close(); }
  } else await call('/v1/account/onboarding',{displayName:'Staging QA',handle:tag,tastes:[]});
  return Object.assign(identity,{login,bearer,async signIn(page){
    await page.goto('/auth');
    await page.getByLabel('Email',{exact:true}).fill(email);
    await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.locator('.tm-shell').waitFor();
  },async verifyWeb() {
    const browser=await chromium.launch({channel:'msedge'});
    try {
      const page=await browser.newPage({baseURL:origin,locale:'vi-VN',viewport:{width:390,height:844}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      page.on('console',m=>{if(/violates|blocked by|content security policy/i.test(m.text()))errors.push('CSP')});
      await page.goto('/auth');
      await page.getByLabel('Email',{exact:true}).fill(email);
      await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
      const account=()=>page.waitForResponse(r=>[api+'/v1/account',api+'/v1/account?feed=for-you'].includes(r.url()) && r.request().method()==='GET' && r.status()===200);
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
  console.log(method,path.replace(/[a-zA-Z0-9_-]{18,}/g,':id').replace(/profiles\/[^/]+/,'profiles/:handle'),r.status,r.headers.get('x-request-id'),j?.code||'');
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
  if(process.argv.includes('--decisions')){
    const reader=await signup();
    bearer=owner.bearer;
    const trip=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'QA Hội An',destination:'Hội An',
      timezone:'Asia/Ho_Chi_Minh',startDate:'2027-01-03',endDate:'2027-01-07',savedPlaceIds:[]})).id,uid);
    const path='/v1/trips/'+trip;
    const invite=track('beta2Invites',(await call(path+'/invites',{operationId:key(),handle:reader.tag,role:'COMPANION'})).id,uid,'issuer');
    bearer=reader.bearer;
    await call('/v1/invites/'+invite+'/accept',{});
    const baseRevision=(await call(path)).trip.revision;
    const location='Chợ đêm An Hội';
    let idea={action:'suggest',operationId:key(),baseRevision,location};
    if(process.argv.includes('--meeting')){
      bearer=owner.bearer;
      const room=track('beta2Threads',(await call('/v1/inbox',{tripId:trip})).id,uid,'startedBy');
      const conversation='/v1/inbox/'+room;
      await call(conversation+'/members/'+reader.tag,{enabled:true},200,'PUT');
      const message={operationId:key(),messageId:key(),text:'',attachment:null,placeName:location};
      const receipt=await call(conversation+'/messages',message);
      assert.deepEqual(await call(conversation+'/messages',message),receipt);
      const exports=async()=> (await call('/v1/account/export?group=messages')).items;
      assert.equal((await exports()).filter(row=>row.placeName===location).length,1);
      bearer=reader.bearer;
      assert.equal((await exports()).length,0);
      const browser=await chromium.launch({channel:'msedge'});
      try{
        const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
        await reader.signIn(page);
        if(process.argv.includes('--place-only')){
          const post=track('beta2Posts',(await call('/v1/community',{operationId:key(),kind:'status',
            body:'QA',visibility:'private',placeIds:[],mediaIds:[],guideId:null})).id,reader.uid,'uid');
          const comments='/v1/posts/'+post+'/comments';
          await page.goto('/posts/'+post);
          const composer=page.locator('.tm-discussion-compose');
          const send=composer.locator('.tm-comment-field button');
          await send.waitFor();
          assert(await send.isDisabled());
          await composer.locator('.tm-discussion-picker summary').click();
          await composer.locator('input[type=search]').fill(location);
          await composer.locator('.tm-comment-custom').click();
          assert(await send.isEnabled());
          assert.equal((await call(comments)).items.length,0);
          await send.click();
          await page.locator('.tm-reply-meeting').waitFor();
          const replies=(await call(comments)).items;
          assert.equal(replies.length,1);
          assert.equal(replies[0].body,'');
          assert.deepEqual(replies[0].placeNames,[location]);
          bearer=owner.bearer;
          await call(comments,undefined,404);
          bearer=reader.bearer;
          console.log('PASS location-only private reply and denial for another account');
        }
        await page.goto('/inbox/'+room);
        const link=page.locator('.tm-chat-content .tm-comment-map');
        assert.equal(new URL(await link.getAttribute('href')).searchParams.get('query'),location);
        await page.locator('.tm-meeting-propose').click();
        const box=page.locator('.tm-group-ideas');
        assert.equal(await box.locator('input').first().inputValue(),location);
        assert.equal((await call(path+'/suggestions')).items.length,0);
        const posted=page.waitForResponse(r=>r.url()===api+path+'/apply'&&r.request().method()==='POST');
        await box.locator('form button').first().click();
        const response=await posted;
        assert.equal(response.status(),200);
        idea=response.request().postDataJSON();
        assert.equal(idea.action,'suggest');
        assert.equal(idea.location,location);
        assert.equal(idea.baseRevision,baseRevision);
        await box.locator('.tm-ballot').waitFor();
      }finally{await browser.close()}
      bearer=owner.bearer;
      await call(conversation+'/members/'+reader.tag,{enabled:false},200,'PUT');
      bearer=reader.bearer;
      await call(conversation+'/messages',undefined,404);
      console.log('PASS meeting review, author-only export, explicit proposal and chat removal');
    }else await call(path+'/apply',idea);
    await call(path+'/apply',idea);
    const queue=await call(path+'/suggestions');
    assert.equal(queue.items.length,1);
    const suggestionId=queue.items[0].id;
    await call(path+'/apply',{action:'vote',operationId:key(),baseRevision,suggestionId,support:true});
    const schedule={action:'accept-suggestion',operationId:key(),baseRevision,suggestionId,day:2,time:'18:30'};
    await call(path+'/apply',schedule,403);
    bearer=owner.bearer;
    const pending=(await call(path+'/suggestions')).items[0];
    assert.equal(pending.votes,1);
    assert.equal(pending.supported,false);
    assert(!('uid' in pending));
    await call(path+'/apply',schedule);
    await call(path+'/apply',schedule);
    bearer=reader.bearer;
    const approved=(await call(path+'/suggestions')).items[0];
    assert.equal(approved.stop.date,'2027-01-04');
    assert.equal(approved.stop.time,'18:30');
    const scheduled=await call(path);
    assert.equal(scheduled.activities.length,1);
    let sharedLine,ownLine;
    if(process.argv.includes('--expense-edit')){
      const draft={operationId:key(),baseRevision:scheduled.trip.revision,category:'Ăn uống',note:'QA',
        currency:'KWD',originalAmount:0.003,visibility:'shared',splitWith:[]};
      await call(path+'/expenses',{...draft,operationId:key(),currency:'USD',originalAmount:0.0000001},422);
      const first=await call(path+'/expenses',draft);
      sharedLine=path+'/expenses/'+first.id+'?visibility=shared';
      const snapshot=await call(sharedLine);
      assert.equal(snapshot.expense.version,1);
      bearer=owner.bearer;
      await call(path+'/expenses',{...draft,operationId:key(),baseRevision:snapshot.revision,expenseId:first.id,
        expectedVersion:1,originalAmount:0.005});
      bearer=reader.bearer;
      const fresh=await call(sharedLine);
      assert.equal(fresh.expense.version,2);
      assert.equal(fresh.expense.originalAmount,0.005);
      const stale={...draft,operationId:key(),expenseId:first.id,baseRevision:fresh.revision,expectedVersion:1,note:'QA 2'};
      await call(path+'/expenses',stale,409);
      const merged={...stale,operationId:key(),expectedVersion:2,originalAmount:0.005};
      const receipt=await call(path+'/expenses',merged);
      assert.deepEqual(await call(path+'/expenses',merged),receipt);
      const latest=await call(sharedLine);
      assert.equal(latest.expense.version,3);
      const own=await call(path+'/expenses',{...draft,visibility:'private',operationId:key(),
        baseRevision:latest.revision,currency:'USD',originalAmount:0.29});
      ownLine=path+'/expenses/'+own.id+'?visibility=private';
      assert.equal((await call(ownLine)).expense.originalAmount,0.29);
      const overview=await call(path+'/expenses/overview');
      assert.deepEqual(overview.privateActual,{USD:29});
      assert.deepEqual(overview.sharedActual,{KWD:5});
      bearer=owner.bearer;
      await call(ownLine,undefined,404);
      assert.deepEqual((await call(path+'/expenses/overview')).actual,{KWD:5});
      bearer=reader.bearer;
      console.log('PASS expense version conflict, retry, private currency and shared ledger');
    }
    let journal;
    if(process.argv.includes('--memory-edit')){
      await call(path+'/apply',{action:'check-in',operationId:key(),baseRevision:sharedLine?(await call(path)).trip.revision:scheduled.trip.revision,
        stopId:scheduled.activities[0].id,confirmedEarly:true});
      const entries=await call('/v1/memories?tripId='+trip);
      assert.equal(entries.items.length,1);
      journal='/v1/memories/'+entries.items[0].id;
      const initial=await call(journal);
      assert.equal(initial.revision,1);
      const change={baseRevision:initial.revision,note:'QA · Dạo phố',mediaIds:[]};
      const saved=await call(journal,change,200,'PUT');
      assert.equal(saved.revision,2);
      assert.deepEqual(await call(journal,change,200,'PUT'),saved);
      const stale=await call(journal,{...change,note:'QA · Ghi chú khác'},409,'PUT');
      assert.equal(stale.currentRevision,2);
      assert.deepEqual(await call(journal),saved);
      bearer=owner.bearer;
      await call(journal,undefined,404);
      console.log('PASS private memory, replay, conflict and denied owner');
      bearer=reader.bearer;
    }
    const live=process.argv.includes('--live-revocation') ? await chromium.launch({channel:'msedge'}) : null;
    try {
      const tab=await live?.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      if(tab){
        await reader.signIn(tab);
        await tab.goto('/trips/'+trip+'/planner');
        await tab.locator('.tm-trip-title h1').filter({hasText:'QA Hội An'}).waitFor();
        await tab.locator('.tm-trip-share').waitFor();
      }
      bearer=owner.bearer;
      await call(path+'/members/'+reader.uid,{role:null},200,'PUT');
      if(tab){
        const revoked=Date.now();
        await tab.locator('.tm-trip-unavailable').waitFor({timeout:12000});
        assert.equal(await tab.locator('.tm-trip-share,.tm-trip-tabs').count(),0);
        assert.equal(await tab.getByText('QA Hội An',{exact:true}).count(),0);
        console.log('PASS open planner revoked after removal',Date.now()-revoked);
      }
    }finally{await live?.close()}
    bearer=reader.bearer;
    await call(path+'/suggestions',undefined,404);
    if(sharedLine){
      await call(sharedLine,undefined,404);
      await call(ownLine,undefined,404);
      console.log('PASS shared and private expense reads denied after removal');
      if(process.argv.includes('--expense-removal')){
        bearer=owner.bearer;
        const current=await call(sharedLine);
        const endpoint=sharedLine.split('?')[0];
        const stale={operationId:key(),baseRevision:current.revision,visibility:'shared',expectedVersion:current.expense.version-1};
        await call(endpoint,stale,409,'DELETE');
        assert.deepEqual((await call(path+'/expenses/overview')).sharedActual,{KWD:5});
        const remove={...stale,operationId:key(),expectedVersion:current.expense.version};
        const receipt=await call(endpoint,remove,200,'DELETE');
        assert.deepEqual(await call(endpoint,remove,200,'DELETE'),receipt);
        assert.deepEqual((await call(path+'/expenses/overview')).sharedActual,{});
        bearer=reader.bearer;
        console.log('PASS stale removal refused, exact receipt replay and zero shared balance');
      }
    }
    if(journal){
      await call(journal,undefined,404);
      await call(journal,{baseRevision:2,note:'QA · Ghi chú khác',mediaIds:[]},404,'PUT');
      console.log('PASS memory read and update refused after removal');
    }
    console.log('PASS decision, vote, role, retry, schedule and removal');
  } else if(process.argv.includes('--share-draft')){
    const reader=await signup();
    bearer=owner.bearer;
    const trip=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'Ba ngày ở Hội An',destination:'Hội An',
      timezone:'Asia/Ho_Chi_Minh',startDate:'2027-01-03',endDate:'2027-01-05',savedPlaceIds:[]})).id,uid);
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:reader.tag})).id,uid,'startedBy');
    const path='/v1/inbox/'+room;
    const messages=path+'/messages';
    await call(messages,{operationId:key(),messageId:key(),text:'Hẹn ở phố cổ',attachment:null});
    bearer=reader.bearer;
    await call(path+'/accept',{});
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:900},locale:'vi-VN'});
      await owner.signIn(page);
      await page.goto('/inbox/'+room);
      const input=page.locator('.tm-chat-composer textarea');
      const draft='Để mình kiểm tra giờ xe trước nhé';
      await input.fill(draft);
      await page.locator('a[href="/trips"]:visible').first().click();
      await page.locator('a[href="/trips/'+trip+'/planner"]:visible').first().click();
      await page.locator('.tm-trip-share button').first().click();
      await page.locator('a[href="/inbox?trip='+trip+'"]').click();
      const link=page.locator('.tm-thread-link[href="/inbox/'+room+'?trip='+trip+'"]');
      await link.waitFor();
      assert.equal(await input.count(),0);
      await link.click();
      await page.locator('.tm-share-intent').filter({hasText:'Ba ngày ở Hội An'}).waitFor();
      assert.equal(await input.inputValue(),draft);
      const sent=page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===api+messages);
      await page.locator('.tm-share-alone').click();
      const response=await sent;
      assert(response.ok());
      assert.equal(response.request().postDataJSON().text,'');
      assert.deepEqual(response.request().postDataJSON().attachment,{type:'trip',id:trip});
      await page.waitForURL(origin+'/inbox/'+room);
      await page.locator('.tm-chat-list a[href="/trips/'+trip+'/planner"]').first().waitFor();
      assert.equal(await input.inputValue(),draft);
      const unread=await call(messages);
      assert.equal(unread.items.length,2);
      assert.equal(unread.items[0].attachment.available,false);
      assert(!JSON.stringify(unread).includes(draft));
      assert(!JSON.stringify(unread).includes('Ba ngày ở Hội An'));
      bearer=owner.bearer;
      const invite=track('beta2Invites',(await call('/v1/trips/'+trip+'/invites',{operationId:key(),handle:reader.tag,role:'COMPANION'})).id,uid,'issuer');
      bearer=reader.bearer;
      await call('/v1/invites/'+invite+'/accept',{});
      const received=(await call(messages)).items;
      assert.equal(received.length,2);
      assert.equal(received[0].attachment.title,'Ba ngày ở Hội An');
      assert.equal(received[0].attachment.href,'/trips/'+trip+'/planner');
      console.log('PASS planner recipient choice, draft excluded, attachment hidden until granted and correct after invitation');
    }finally{await browser.close()}
  }else if(process.argv.includes('--chat-foreground')){
    const viewer=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
    const path='/v1/inbox/'+room;
    const messages=path+'/messages';
    const send=text=>call(messages,{operationId:key(),messageId:key(),text,attachment:null});
    await send('QA foreground');
    bearer=viewer.bearer;
    await call(path+'/accept',{});
    const browser=await chromium.launch({channel:'msedge'});
    let release;
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await viewer.signIn(page);
      await page.goto('/inbox/'+room);
      const draft=page.locator('.tm-chat-composer textarea');
      const bubble=page.locator('.tm-chat-bubble').filter({hasText:'QA foreground'});
      await bubble.waitFor();
      await draft.fill('QA unsent');
      const visibility=hidden=>page.evaluate(hidden=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
        document.dispatchEvent(new Event('visibilitychange'));
      },hidden);
      let gate,reads=0;
      await page.route(api+messages,async route=>{reads++;await gate;await route.continue()});
      for(const revoke of [false,true]){
        await visibility(true);
        const hidden=await bubble.count();
        reads=0;
        gate=new Promise(resolve=>{release=resolve});
        const head=page.waitForResponse(r=>r.url()===api+path&&r.ok());
        const history=page.waitForResponse(r=>r.url()===api+messages);
        await visibility(false);
        await head;
        await page.locator('.tm-inbox-conversation-heading').waitFor();
        await page.waitForTimeout(200);
        const stale=await bubble.count();
        bearer=owner.bearer;
        if(revoke)await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
        else await send('QA while away');
        release();
        const response=await history;
        console.log('FOREGROUND',JSON.stringify({revoke,hidden,stale,status:response.status()}));
        if(!process.argv.includes('--baseline'))assert.equal(hidden+stale,0);
        if(revoke){
          assert([403,404].includes(response.status()));
          await bubble.waitFor({state:'detached'});
          await draft.waitFor({state:'detached'});
        }else{
          await page.locator('.tm-chat-bubble').filter({hasText:'QA while away'}).first().waitFor();
          assert.equal(await draft.inputValue(),'QA unsent');
        }
        await page.waitForTimeout(500);
        console.log('FOREGROUND history requests',reads);
        if(!process.argv.includes('--baseline'))assert.equal(reads,1);
      }
    }finally{release?.();await browser.close()}
  }else if(process.argv.includes('--chat-transit')){
    const viewer=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
    const path='/v1/inbox/'+room;
    const messages=path+'/messages';
    await call(messages,{operationId:key(),messageId:key(),text:'Chào bạn',attachment:null});
    bearer=viewer.bearer;
    await call(path+'/accept',{});
    const browser=await chromium.launch({channel:'msedge'});
    let release;
    const gate=new Promise(resolve=>{release=resolve});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:900},locale:'vi-VN'});
      await owner.signIn(page);
      const writes=[];
      let committed=false;
      await page.route(api+messages,async route=>{
        if(route.request().method()!=='POST')return route.continue();
        writes.push(route.request().postDataJSON());
        if(writes.length!==1)return route.continue();
        const response=await route.fetch();
        committed=response.ok();
        await gate;
        await route.abort('failed');
      });
      await page.goto('/inbox/'+room);
      const input=page.locator('.tm-chat-composer textarea'),send=page.locator('.tm-attachment-trigger');
      const first='Hẹn bạn lúc 7 giờ',second='Gặp nhau ngay đầu cầu nhé';
      await input.fill(first);
      await send.click();
      await input.fill(second);
      await page.locator('a[href="/community"]:visible').first().click();
      await page.waitForURL('**/community');
      await page.goBack();
      await input.waitFor();
      assert.equal(await input.inputValue(),second);
      assert(await send.isDisabled());
      for(let i=0;i<80&&!committed;i++)await page.waitForTimeout(80);
      assert(committed);
      release();
      const failure=page.locator('.tm-send-failure');
      await failure.locator('button').first().click();
      await page.locator('.tm-chat-sending').waitFor({state:'detached'});
      await page.locator('.tm-chat-bubble').filter({hasText:first}).waitFor();
      assert.deepEqual(writes[0],writes[1]);
      assert.equal(await input.inputValue(),second);
      await send.click();
      await page.locator('.tm-chat-bubble').filter({hasText:second}).waitFor();
      assert.equal(writes.length,3);
      assert.notEqual(writes[1].messageId,writes[2].messageId);
      const received=(await call(messages)).items;
      assert.equal(received.filter(m=>m.text===first).length,1);
      assert.equal(received.filter(m=>m.text===second).length,1);
      console.log('PASS lost acknowledgement across community, preserved second draft and exactly one copy each for recipient');
    }finally{release();await browser.close()}
  }else if(process.argv.includes('--post-revocation')){
    // Only the disposable owner created by this run can be disabled.
    assert.equal(users.length,1);
    assert.equal(users[0].uid,uid);
    const post=track('beta2Posts',(await call('/v1/community',{
      operationId:key(),kind:'status',body:'QA · Thử thu hồi phiên',visibility:'private',
      placeIds:[],mediaIds:[],guideId:null,
    })).id,uid,'uid');
    const path='/v1/posts/'+post;
    assert.equal((await call(path)).id,post);
    await call(path+'/comments');
    await auth('update',{localId:uid,disableUser:true});
    // Exercise the same signed ID token and previously read document.
    for(const suffix of ['', '/comments', '/media/absent']){
      const res=await fetch(api+path+suffix,{headers:{authorization:'Bearer '+owner.bearer,origin}});
      assert.equal(res.status,401);
      assert.equal(res.headers.get('server-timing'),null);
      const body=await res.json();
      assert.equal(body.code,'sign-in-required');
      assert.deepEqual(Object.keys(body).sort(),['code','requestId']);
    }
    console.log('PASS disabled staging session denied on detail, comments and media without content');
  }else if(process.argv.includes('--feed-load')){
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await owner.signIn(page);
      const requests=[],checks=[];
      page.on('response',r=>{
        if(r.request().method()!=='GET'||!r.url().startsWith(api+'/v1/posts/')||!r.url().includes('/media/'))return;
        if(r.headers()['content-type']?.startsWith('image/webp'))requests.push(r.url());
        else checks.push({status:r.status(),kind:r.headers()['content-type'],server:r.headers()['server-timing'],network:Math.round(r.request().timing().responseStart)});

      });
      await page.goto('/community');
      const grids=page.locator('.tm-photo-story');
      await grids.nth(3).waitFor({state:'attached'});
      const first=grids.first().locator('img').first();
      await first.waitFor();
      await page.waitForTimeout(1800);
      const initial=requests.length;
      const total=await grids.locator('a').count();
      const far=await grids.last().evaluate(el=>el.getBoundingClientRect().top>innerHeight+700);
      console.log('FEED',JSON.stringify({total,initial,far,grids:await grids.count()}));
      assert(far);
      if(process.argv.includes('--baseline'))assert(initial>=total);
      else assert(initial<total);
      await grids.last().evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
      await grids.last().locator('img').first().waitFor();
      await first.scrollIntoViewIfNeeded();
      const prior=await first.getAttribute('src');
      const times=[];
      const rounds=process.argv.includes('--post-timing')?9:3;
      for(let i=0;i<rounds;i++){
        await first.evaluate(el=>{
          el.addEventListener('click',()=>{
            const at=performance.now();
            window.previewTime=null;
            requestAnimationFrame(function tick(){
              if(document.querySelector('.tm-detail-photo img')?.naturalWidth)window.previewTime=Math.round(performance.now()-at);
              else if(performance.now()-at<10000)requestAnimationFrame(tick);
            });
          },{capture:true,once:true});
        });
        await first.click();
        await page.waitForFunction(()=>Number.isFinite(window.previewTime));
        assert.equal(await page.locator('.tm-detail-photo img').getAttribute('src'),prior);
        times.push(await page.evaluate(()=>window.previewTime));
        await page.goBack();
        await first.waitFor();
      }
      const duplicates=requests.length-new Set(requests).size;
      console.log('FEED detail',JSON.stringify({times,reads:requests.length,duplicates,checks}));
      assert.equal(duplicates,0);
      if(process.argv.includes('--post-timing')){
        assert.equal(checks.length,rounds);
        // Separate the first visit from warm repeats. API stages may overlap.
        const median=values=>{
          const warm=values.slice(1).sort((a,b)=>a-b);
          return (warm[Math.floor((warm.length-1)/2)]+warm[Math.floor(warm.length/2)])/2;
        };
        const timings=checks.map(({server,network},i)=>{
          const parsed=Object.fromEntries(server.split(', ').map(part=>part.split(';dur=').map((v,j)=>j?Number(v):v)));
          assert(['app','auth','docs'].every(k=>Number.isFinite(parsed[k])));
          return {...parsed,transport:network-parsed.app,ui:times[i]-network,frame:times[i]};
        });
        console.log('TIMING',Object.fromEntries(Object.keys(timings[0]).map(key=>[key,median(timings.map(row=>row[key]))])));
      }
    }finally{await browser.close()}
  }else if(process.argv.includes('--planner-resume')){
    const create=async title=>track('beta2Trips',(await call('/v1/trips',{operationId:key(),title,destination:'Hội An',
      timezone:'Asia/Ho_Chi_Minh',startDate:'2027-01-02',endDate:'2027-01-04',savedPlaceIds:[]})).id,uid);
    const alpha=await create('QA · Chợ đêm'),beta=await create('QA · Đón bình minh');
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:900},locale:'vi-VN'});
      await owner.signIn(page);
      const days=page.locator('.tm-plan-day-list button');
      const title=page.locator('.tm-writing-title input');
      const note=page.locator('.tm-plan-notes textarea');
      const edit=async(day,text)=>{
        await days.nth(day).click();
        await page.locator('.tm-plan-timeline .tm-add-day-stop').click();
        await title.fill(text);
        await page.getByRole('button',{name:'Chỉ mình tôi',exact:true}).click();
        await note.fill(text+' riêng');
      };
      const visit=async id=>{
        await page.locator('a[href="/trips"]:visible').first().click();
        await page.waitForURL('**/trips');
        await page.locator('a[href="/trips/'+id+'/planner"]:visible').first().click();
        await days.nth(2).waitFor();
      };
      await page.goto('/trips/'+alpha+'/planner');
      await edit(2,'Ghé chợ');
      await page.locator('a[href="/inbox"]:visible').first().click();
      await page.waitForURL('**/inbox');
      await page.goBack();
      await title.waitFor();
      assert.equal(await note.inputValue(),'Ghé chợ riêng');
      assert(await days.nth(2).getAttribute('aria-current'));
      await visit(beta);
      await edit(1,'Ra biển');
      await visit(alpha);
      assert.equal(await note.inputValue(),'Ghé chợ riêng');
      await page.locator('.tm-planner-inspector footer [type=submit]').click();
      await title.waitFor({state:'detached'});
      const path='/v1/trips/'+alpha;
      const plan=await call(path);
      const stop=plan.activities.find(row=>row.title==='Ghé chợ');
      assert.equal(stop.date,'2027-01-04');
      assert(!JSON.stringify(plan).includes('Ghé chợ riêng'));
      assert.equal((await call(path+'/private')).stopNotes[stop.id],'Ghé chợ riêng');
      await visit(beta);
      assert.equal(await note.inputValue(),'Ra biển riêng');
      assert(await days.nth(1).getAttribute('aria-current'));
      assert.equal((await call('/v1/trips/'+beta)).activities.length,0);
      console.log('PASS inbox return, two drafts, correct date, private note isolation and untouched second trip');
    }finally{await browser.close()}
  }else if(process.argv.includes('--busy-thread')){
    const post=track('beta2Posts',(await call('/v1/community',{
      operationId:key(),kind:'status',body:'QA · Hẹn ở bến sông',visibility:'followers',
      placeIds:[],mediaIds:[],guideId:null,
    })).id,uid,'uid');
    const viewer=await signup();
    const follow=enabled=>call('/v1/profiles/'+tag+'/follow',{enabled},200,'PUT');
    await follow(true);
    const path='/v1/posts/'+post+'/comments';
    const browser=await chromium.launch({channel:'msedge'});
    const cleanup=[];
    const commit=writes=>admin('firestore',docRoot.slice(0,-1)+':commit','POST',{writes});
    const baseTime=Date.now()-60000;
    async function insert(first,count){
      const writes=Array.from({length:count},(_,index)=>{
        const i=first+index,createdAt=baseTime-i*1000;
        const name=docRoot.slice(4)+'beta2Posts/'+post+'/comments/'+(9999999999999-createdAt)+'-'+key();
        return {currentDocument:{exists:false},update:{name,fields:{
          uid:{stringValue:i%2?uid:viewer.uid},createdAt:{integerValue:String(createdAt)},
          body:{stringValue:'Hẹn cả nhóm ở bến sông lúc chiều nhé. '+i},placeIds:{arrayValue:{values:[]}},
        }}};
      });
      const result=await commit(writes);
      writes.forEach((w,i)=>cleanup.push({delete:w.update.name,currentDocument:{updateTime:result.writeResults[i].updateTime}}));
    }
    try{
      await insert(0,37);
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await viewer.signIn(page);
      await page.goto('/posts/'+post);
      const modal=page.locator('dialog.tm-dialog-post-detail');
      const lines=modal.locator('[data-reply-id]');
      await modal.locator('.tm-detail-thread-list > button').last().click();
      await lines.nth(36).waitFor({state:'attached'});
      const draft='Đợi mình trước cửa nhé!';
      await modal.locator('textarea').fill(draft);
      const id=await lines.nth(25).getAttribute('data-reply-id');
      const anchor=modal.locator('[data-reply-id="'+id+'"]');
      const offset=()=>anchor.evaluate(el=>el.getBoundingClientRect().top-el.closest('.tm-discussion-scroll').getBoundingClientRect().top);
      await anchor.evaluate(el=>{
        const pane=el.closest('.tm-discussion-scroll');
        pane.scrollTop+=el.getBoundingClientRect().top-pane.getBoundingClientRect().top-36;
      });
      await page.waitForTimeout(300);
      const top=await offset();
      assert(Math.abs(top-36)<3);
      const reads=[];
      page.on('request',request=>{
        if(request.method()==='GET'&&request.url().split('?')[0]===api+path)reads.push(new URL(request.url()).searchParams.get('restore'));
      });
      for(const revoke of [false,true]){
        await anchor.locator('header a').click();
        await page.waitForURL('**/u/*');
        await page.locator('a[href="/inbox"]:visible').first().click();
        await page.waitForURL('**/inbox');
        if(revoke)await follow(false);
        else await insert(-20,20);
        await page.goBack();
        await page.waitForURL('**/u/*');
        reads.length=0;
        const start=Date.now();
        await page.goBack();
        await page.waitForURL('**/posts/'+post);
        if(!revoke){
          if(process.argv.includes('--baseline')){
            await lines.nth(39).waitFor({state:'attached'});
            console.log('THREAD before',Date.now()-start,'rows',await lines.count(),'pages',reads);
            assert.deepEqual(reads,[null,null]);
            assert.equal(await anchor.count(),0);
            break;
          }
          await anchor.waitFor({state:'attached'});
          const elapsed=Date.now()-start;
          await page.waitForTimeout(300);
          const drift=(await offset())-top;
          console.log('THREAD resume',elapsed,'drift',drift,'pages',reads);
          assert.equal(await lines.count(),57);
          assert.deepEqual(reads,['2']);
          assert(Math.abs(drift)<3);
          assert.equal(await modal.locator('textarea').inputValue(),draft);
        }else{
          await modal.locator('[role=alert]').first().waitFor();
          assert.equal(await modal.locator('textarea,.tm-post-identity,.tm-reply').count(),0);
          await call(path+'?restore=2',undefined,404);
          console.log('PASS revoked discussion');
        }
      }
    }finally{
      await browser.close();
      if(cleanup.length)await commit(cleanup);
    }
  }else if(process.argv.includes('--inbox-search')){
    const viewer=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
    await call('/v1/inbox/'+room+'/messages',{operationId:key(),messageId:key(),text:'Hẹn bạn ở bến thuyền nhé',attachment:null});
    const browser=await chromium.launch({channel:'msedge'});
    try{
      for(const width of [390,1440]){
        const page=await browser.newPage({baseURL:origin,viewport:{width,height:844},locale:'vi-VN'});
        await viewer.signIn(page);
        await page.goto('/inbox');
        const pane=page.locator('.tm-inbox-list');
        const box=pane.locator('.tm-segments button').last();
        await box.click();
        const search=pane.locator('input[type=search]');
        await search.fill('@'+tag.toUpperCase());
        const match=pane.locator('a[href="/inbox/'+room+'"]');
        await match.waitFor();
        assert.equal(await page.locator('.tm-chat-request button').count(),0);
        await match.click();
        await page.locator('.tm-chat-request button').waitFor();
        await page.locator(width===390?'.tm-inbox-info-popup:visible':'.tm-inbox-info-toggle:visible').click();
        await page.locator('.tm-inbox-member[href="/u/'+tag+'"]:visible').first().click();
        await page.waitForURL('**/u/'+tag);
        await page.goBack();
        await page.locator('.tm-chat-request button').waitFor();
        if(width===390)await page.locator('.tm-inbox-back').click();
        await match.waitFor();
        assert.equal(await box.getAttribute('aria-pressed'),'true');
        assert.equal(await search.inputValue(),'@'+tag.toUpperCase());
        assert(!page.url().toLowerCase().includes(tag));
        if(width===1440){
          await search.fill('no-such-qa');
          await pane.locator('.tm-chat-empty').waitFor();
          assert.equal(await page.locator('.tm-chat-request button').count(),0);
          await search.fill('staging qa');
          await match.click();
          const accepted=page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===api+'/v1/inbox/'+room+'/accept');
          await page.locator('.tm-chat-request button').click();
          assert((await accepted).ok());
          await page.locator('.tm-chat-input textarea').waitFor();
          await match.waitFor();
          assert.equal(await search.inputValue(),'');
          assert.equal(await box.getAttribute('aria-pressed'),'false');
        }
        console.log('PASS inbox request search, profile return',width);
        await page.close();
      }
    }finally{await browser.close()}
  }else if(process.argv.includes('--place-return')){
    owner.review=true;
    await call('/v1/places/hoi-an/review',{stars:4,text:'QA · Đường ven sông',visitLength:'1to2h'},200,'PUT');
    const reviews='/v1/places/hoi-an/reviews?restore=1';
    const original=(await call(reviews)).ownReview;
    assert.equal(original.text,'QA · Đường ven sông');
    assert.deepEqual(Object.keys(original).sort(),['stars','text','updatedAt','visitLength']);
    const viewer=await signup();
    const restored=await call(reviews);
    assert.equal(restored.restoredPages,1);
    assert.equal(restored.ownReview,null);
    assert(restored.items.some(item=>item.author.handle===tag));
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
      await viewer.signIn(page);
      await page.goto('/places/hoi-an');
      await page.locator('.tm-place-content .tm-page-tabs button').last().click();
      const target=page.locator('.tm-place-review a[href="/u/'+tag+'"]');
      const form=page.locator('.tm-review-editor');
      const draft='Hẹn ở bến sông nhé';
      await form.locator('.tm-rating label').nth(3).click();
      await form.locator('select').selectOption('1to2h');
      await form.locator('textarea').fill(draft);
      await target.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-140));
      await target.evaluate(el=>el.addEventListener('click',()=>{window.clickY=scrollY},{once:true}));
      await target.click();
      await page.waitForURL('**/u/'+tag);
      const y=await page.evaluate(()=>window.clickY);
      await page.goBack();
      await form.waitFor();
      await page.waitForFunction(y=>Math.abs(scrollY-y)<3,y);
      await page.waitForTimeout(350);
      assert.equal(await form.locator('textarea').inputValue(),draft);
      assert.equal(await form.locator('select').inputValue(),'1to2h');
      assert.equal(await form.locator(':checked[type=radio]').inputValue(),'4');
      const drift=await page.evaluate(y=>Math.abs(scrollY-y),y);
      console.log('PLACERETURN',y,drift);
      assert(y>0&&drift<3);
      await target.click();
      await page.waitForURL('**/u/'+tag);
      bearer=owner.bearer;
      await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
      bearer=viewer.bearer;
      assert(!(await call(reviews)).items.some(item=>item.author.handle===tag));
      await page.goBack();
      await form.waitFor();
      assert.equal(await target.count(),0);
      assert.equal(await form.locator('textarea').inputValue(),draft);
      console.log('PASS review draft, navigation and author block');
      const other=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await owner.signIn(other);
      bearer=owner.bearer;
      await other.goto('/places/hoi-an');
      await other.locator('.tm-place-content .tm-page-tabs button').last().click();
      const editor=other.locator('.tm-review-editor');
      const note=editor.locator('textarea');
      assert.equal(await note.inputValue(),original.text);
      await note.fill('QA · Phố cổ khi lên đèn');
      const update={stars:5,text:'QA · Bản từ thiết bị khác',baseUpdatedAt:original.updatedAt};
      const path='/v1/places/hoi-an/review';
      await call(path,update,200,'PUT');
      const save=async status=>{
        const result=other.waitForResponse(r=>r.url()===api+path&&r.request().method()==='PUT');
        await editor.locator('button.tm-primary').click();
        assert.equal((await result).status(),status);
      };
      await save(409);
      const conflict=editor.locator('[role=alert]');
      await conflict.getByText(update.text,{exact:true}).waitFor();
      assert.equal(await note.inputValue(),'QA · Phố cổ khi lên đèn');
      assert.equal((await call(reviews)).ownReview.text,update.text);
      await conflict.locator('button').last().click();
      await save(200);
      const stored=(await call(reviews)).ownReview;
      assert.equal(stored.text,'QA · Phố cổ khi lên đèn');
      assert.equal(stored.stars,4);
      assert.equal(stored.visitLength,'1to2h');
      console.log('PASS concurrent edit, draft preserved, explicit review update');
    }finally{await browser.close()}
  }else if(process.argv.includes('--guide-feed')){
    const input={title:'QA · Phố cổ',destination:'Hội An',summary:'Buổi sáng',tips:'Đi trước 7 giờ',
      itinerary:[{label:'Ngày đầu',placeIds:['hoi-an']}],visibility:'members'};
    const guideId=track('beta2Guides',(await call('/v1/guides',{...input,operationId:key()})).id,uid);
    const versions=new Map();
    for(const version of [1,2]){
      if(version===2)await call('/v1/guides',{...input,guideId,title:'QA · Bến sông',operationId:key()});
      for(let i=0;i<2;i++){
        const draft={kind:'trip',body:'QA · Đi bộ '+i,visibility:'followers',mediaIds:[],placeIds:['hoi-an'],guideId};
        const post=track('beta2Posts',(await call('/v1/community',{...draft,operationId:key()})).id,uid,'uid');
        versions.set(post,version);
      }
    }
    const detail='/v1/posts/'+[...versions.keys()][0];
    const discussion=detail+'/comments';
    if(process.argv.includes('--discussion')){
      await call(discussion,{operationId:key(),body:'Hẹn ở bến sông',placeIds:[]});
    }
    const viewer=await signup();
    await call('/v1/profiles/'+tag+'/follow',{enabled:true},200,'PUT');
    const feed='/v1/community?mode=following';
    for(let i=0;i<6;i++){
      const start=Date.now();
      if(process.argv.includes('--discussion')){
        await Promise.all([detail,discussion].map(async path=>{
          const res=await fetch(api+path,{headers:{origin,authorization:'Bearer '+viewer.bearer},signal:AbortSignal.timeout(30000)});
          assert.equal(res.status,200);
          const data=await res.json();
          if(path===detail)assert.equal(data.trip.version,1);
          else assert.deepEqual(data.items.map(c=>c.body),['Hẹn ở bến sông']);
          console.log('GUIDEFEED',path===detail?'detail':'comments',i,Date.now()-start,res.headers.get('server-timing'));
        }));
        continue;
      }
      const res=await fetch(api+feed,{headers:{origin,authorization:'Bearer '+viewer.bearer},signal:AbortSignal.timeout(30000)});
      assert.equal(res.status,200);
      const rows=(await res.json()).items;
      assert.equal(rows.length,4);
      for(const row of rows){
        assert.equal(row.trip.id,guideId);
        assert.equal(row.trip.version,versions.get(row.id));
        assert.equal(row.trip.title,row.trip.version===1?input.title:'QA · Bến sông');
      }
      console.log('GUIDEFEED',i,Date.now()-start,res.headers.get('server-timing'));
    }
    bearer=owner.bearer;
    await call('/v1/guides/'+guideId,undefined,200,'DELETE');
    bearer=viewer.bearer;
    const removed=(await call(feed)).items;
    assert.equal(removed.length,4);
    assert(removed.every(row=>row.trip===null));
    if(process.argv.includes('--discussion')){
      assert.equal((await call(detail)).trip,null);
      assert.equal((await call(discussion)).items.length,1);
    }
    bearer=owner.bearer;
    await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
    bearer=viewer.bearer;
    assert.deepEqual((await call(feed)).items,[]);
    if(process.argv.includes('--discussion')){
      await call(detail,undefined,404);
      await call(discussion,undefined,404);
    }
    console.log('PASS pinned versions, withdrawal and block in following feed');
  }else if(process.argv.includes('--deep-feed')||process.argv.includes('--profile-back')){
    const profileBack=process.argv.includes('--profile-back');
    const viewer=await signup();
    await call('/v1/profiles/'+tag+'/follow',{enabled:true},200,'PUT');
    const now=Date.now();
    const makePost=i=>{
      const created=i<0?now+i:now-60000*(i+1);
      return {currentDocument:{exists:false},update:{name:docRoot.slice(4)+'beta2Posts/'+(9999999999999-created)+'-'+key(),fields:{
        uid:{stringValue:uid},body:{stringValue:'QA · Bờ sông Hội An · '+i},kind:{stringValue:'status'},visibility:{stringValue:profileBack&&i<20?'private':'followers'},
        createdAt:{integerValue:String(created)},mediaIds:{arrayValue:{values:[]}},placeIds:{arrayValue:{values:[]}},withdrawn:{booleanValue:false},
      }}};
    };
    const writes=Array.from({length:profileBack?55:47},(_,i)=>makePost(i));
    const commit=body=>admin('firestore',docRoot.slice(0,-1)+':commit','POST',body);
    const browser=await chromium.launch({channel:'msedge'});
    let inserted;
    try{
      inserted=await commit({writes});
      const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:844},locale:'vi-VN'});
      await viewer.signIn(page);
      if(profileBack){
        const reads=[];
        page.on('request',r=>{
          const url=new URL(r.url());
          if(r.method()==='GET'&&url.pathname.endsWith('/v1/community')&&url.searchParams.get('handle')===tag)
            reads.push(url.searchParams.get('restore')??'single');
        });
        await page.goto('/u/'+tag);
        const tiles=page.locator('.tm-profile-grid [data-feed-id]');
        await tiles.nth(19).waitFor();
        assert.deepEqual(reads,['single','single']);
        await page.locator('.tm-profile-content > button.tm-button').last().click();
        await tiles.nth(34).waitFor();
        const anchor=tiles.nth(22);
        const id=await anchor.getAttribute('data-feed-id');
        await anchor.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-90));
        await page.waitForTimeout(300);
        const top=await anchor.evaluate(el=>el.getBoundingClientRect().top);
        assert(Math.abs(top-90)<3);
        for(const revoke of [false,false,false,true]){
          await page.locator('a[href="/inbox"]:visible').first().click();
          await page.locator('.tm-inbox').waitFor();
          if(revoke)await call('/v1/profiles/'+tag+'/follow',{enabled:false},200,'PUT');
          reads.length=0;
          await page.evaluate(()=>{
            window.peakTiles=0;
            new MutationObserver(()=>{window.peakTiles=Math.max(window.peakTiles,document.querySelectorAll('.tm-profile-story').length)})
              .observe(document.body,{childList:true,subtree:true});
          });
          const start=Date.now();
          const timing={};
          const track=r=>{
            const url=new URL(r.url());
            const resource=url.pathname.endsWith('/profiles/'+tag)?'profile':url.pathname.endsWith('/v1/community')&&url.searchParams.get('handle')===tag?'posts':null;
            if(resource&&r.method()==='GET')timing[resource]=Date.now()-start;
          };
          page.on('request',track);
          await page.goBack();
          if(revoke){
            await page.getByText(/Chưa có bài viết để xem|No posts/i).first().waitFor();
            assert.equal(await page.evaluate(()=>window.peakTiles),0);
          }else{
            await tiles.nth(34).waitFor();
            console.log('ready',Date.now()-start,'requests',timing);
            assert.equal(await anchor.getAttribute('data-feed-id'),id);
            await page.waitForTimeout(300);
            const drift=await anchor.evaluate(el=>el.getBoundingClientRect().top)-top;
            console.log('profile drift',drift);
            assert(Math.abs(drift)<3);
          }
          page.off('request',track);
          console.log('profile',revoke,reads,await tiles.count(),Date.now()-start);
          assert.deepEqual(reads,['3']);
          assert.equal(await tiles.count(),revoke?0:35);
        }
      }else{
        await page.goto('/community?feed=following');
        const posts=page.locator('.tm-feed [data-feed-id]');
        for(const size of [40,47]){
          await page.locator('.tm-feed > .tm-result-next button').click();
          await posts.nth(size-1).waitFor();
        }
        const anchorIndex=process.argv.includes("--changing-feed")?40:42;
        const anchor=posts.nth(anchorIndex);
        const id=await anchor.getAttribute('data-feed-id');
        await anchor.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-80));
        await page.waitForTimeout(300);
        const top=await anchor.evaluate(el=>el.getBoundingClientRect().top);
        assert(top<180&&top>=0);
        const reads=[];
        page.on('request',r=>{if(r.method()==='GET'&&r.url().startsWith(api+'/v1/community?mode=following'))reads.push(r.url().includes('cursor=')?'cursor':'head')});
        const leave=async()=>{
          await page.locator('a[href="/inbox"]:visible').first().click();
          await page.locator('.tm-inbox').waitFor();
          reads.length=0;
        };
        for(let i=0;i<3;i++){
          await leave();
          const start=Date.now();
          await page.goBack();
          await anchor.waitFor();
          const elapsed=Date.now()-start;
          await page.waitForTimeout(350);
          const drift=Math.abs(await anchor.evaluate(el=>el.getBoundingClientRect().top)-top);
          console.log('DEEPFEED',JSON.stringify({reads,elapsed,drift}));
          assert.equal(await anchor.getAttribute('data-feed-id'),id);
          if(!process.argv.includes('--baseline')){assert.deepEqual(reads,['head']);assert(drift<3);}
        }
        if(process.argv.includes('--rapid-feed')){
          await leave();
          const pending=page.waitForRequest(r=>r.method()==='GET'&&r.url().startsWith(api+'/v1/community?mode=following'));
          await page.goBack();
          await pending;
          await leave();
          await page.goBack();
          await anchor.waitFor();
          await page.waitForTimeout(350);
          assert.equal(await anchor.getAttribute('data-feed-id'),id);
          assert(Math.abs(await anchor.evaluate(el=>el.getBoundingClientRect().top)-top)<3);
          console.log('PASS interrupted following feed');
          await page.locator('.tm-community-header .tm-page-tabs button').first().click();
          await anchor.waitFor({state:'detached'});
          await page.goBack();
          await anchor.waitFor();
          assert.equal(await anchor.getAttribute('data-feed-id'),id);
          console.log('PASS following feed after switching tabs');
        }
        if(process.argv.includes('--changing-feed')){
          // The previous test clicked a header above the viewport, scrolling
          // to the top. Resume reading the target before leaving for chat.
          await anchor.evaluate((el,y)=>window.scrollBy(0,el.getBoundingClientRect().top-y),top);
          await page.waitForTimeout(400);
          const prior=await anchor.evaluate(el=>el.getBoundingClientRect().top);
          console.log('SHIFT prior',top,prior);
          assert(Math.abs(prior-top)<3);
          page.on('response',async response=>{
            if(response.request().method()==='GET'&&response.url().startsWith(api+'/v1/community?mode=following')){
              const data=await response.json().catch(()=>({}));
              console.log('SHIFT data',response.status(),new URL(response.url()).searchParams.get('restore'),data.items?.length,Boolean(data.nextCursor),data.items?.findIndex(item=>item.id===id));
            }
          });
          const successor=await posts.nth(anchorIndex+1).getAttribute('data-feed-id');
          const resume=async(expected,requests)=>{
            const start=Date.now();
            await page.goBack();
            const row=page.locator('.tm-feed [data-feed-id="'+expected+'"]');
            await row.waitFor();
            const elapsed=Date.now()-start;
            await page.waitForTimeout(400);
            const drift=Math.abs(await row.evaluate(el=>el.getBoundingClientRect().top)-top);
            console.log('SHIFT',JSON.stringify({reads,elapsed,drift,withdrawn:id!==expected}));
            assert(drift<3);
            assert.deepEqual(reads,requests);
            assert.equal(await posts.count(),id===expected?67:66);
          };
          await leave();
          const newer=Array.from({length:20},(_,i)=>makePost(-1-i));
          const added=await commit({writes:newer});
          writes.push(...newer);
          inserted.writeResults.push(...added.writeResults);
          await resume(id,['head']);
          await leave();
          const original=writes[anchorIndex].update;
          assert(original.name.endsWith('/'+id)&&original.fields.uid.stringValue===uid);
          const withdrawn=await commit({writes:[{currentDocument:{updateTime:inserted.writeResults[anchorIndex].updateTime},
            update:{...original,fields:{...original.fields,withdrawn:{booleanValue:true}}}}]});
          inserted.writeResults[anchorIndex]=withdrawn.writeResults[0];
          await resume(successor,['head']);
          assert.equal(await page.locator('.tm-feed [data-feed-id="'+id+'"]').count(),0);
          console.log('PASS changing feed and withdrawal');
        }
        await leave();
        await call('/v1/profiles/'+tag+'/follow',{enabled:false},200,'PUT');
        const denied=page.waitForResponse(r=>r.url().startsWith(api+'/v1/community?mode=following')&&r.request().method()==='GET');
        await page.goBack();
        assert.equal((await (await denied).json()).items.length,0);
        await page.waitForTimeout(400);
        assert.equal(await posts.count(),0);
        console.log('PASS revoked following feed');
      }
    }finally{
      if(inserted)await commit({writes:writes.map((w,i)=>({delete:w.update.name,currentDocument:{updateTime:inserted.writeResults[i].updateTime}}))});
      await browser.close();
    }
  } else if(process.argv.includes('--deep-chat')){
    const viewer=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
    const path='/v1/inbox/'+room;
    await call(path+'/messages',{operationId:key(),messageId:key(),text:'QA · Đi Hội An',attachment:null});
    bearer=viewer.bearer;
    await call(path+'/accept',{});
    let secondRoom;
    if(process.argv.includes('--switch-chat')){
      const second=await signup();
      bearer=second.bearer;
      secondRoom=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,second.uid,'startedBy');
      await call('/v1/inbox/'+secondRoom+'/messages',{operationId:key(),messageId:key(),text:'QA second room',attachment:null});
      bearer=viewer.bearer;
      await call('/v1/inbox/'+secondRoom+'/accept',{});
    }
    const root='beta2Threads/'+room;
    const owned=await db(root);
    assert.equal(owned.fields.startedBy.stringValue,uid);
    assert.deepEqual(owned.fields.people.arrayValue.values.map(v=>v.stringValue).sort(),[uid,viewer.uid].sort());
    const now=Date.now();
    const makeMessage=(i,created=now-60000*(i+1))=>{
      return {currentDocument:{exists:false},update:{name:owned.name+'/messages/'+(9999999999999-created)+'-'+key(),fields:{
        uid:{stringValue:i%2?uid:viewer.uid},messageId:{stringValue:key()},text:{stringValue:'QA · Đi bộ dọc bờ sông · '+i},
        createdAt:{integerValue:String(created)},attachment:{nullValue:null},
      }}};
    };
    const writes=Array.from({length:46},(_,i)=>makeMessage(i));
    const commit=body=>admin('firestore',docRoot.slice(0,-1)+':commit','POST',body);
    const inserted=await commit({writes});
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await viewer.signIn(page);
      await page.goto('/inbox/'+room);
      const field=page.locator('.tm-chat-input textarea').first();
      const log=page.locator('.tm-chat-list');
      const more=log.locator('.tm-result-next button');
      await field.fill('Chờ mình ở bến nhé');
      for(const size of [40,47]){
        await more.click();
        await log.locator('[data-message-id]').nth(size-1).waitFor();
      }
      const line=log.locator('[data-message-id]').nth(3);
      await line.evaluate(el=>el.scrollIntoView({block:'start'}));
      await page.waitForTimeout(200);
      const offset=()=>line.evaluate(el=>el.getBoundingClientRect().top-el.parentElement.getBoundingClientRect().top);
      const top=await offset();
      const reads=[];
      page.on('request',r=>{if(r.method()==='GET'&&r.url().startsWith(api+path+'/messages'))reads.push(r.url().includes('cursor=')?'cursor':'head')});
      for(let i=0;i<3;i++){
        await page.locator('.tm-inbox-info-popup:visible').click();
        await page.locator('.tm-inbox-member[href="/u/'+tag+'"]:visible').first().click();
        await page.waitForURL('**/u/'+tag);
        reads.length=0;
        const start=Date.now();
        await page.goBack();
        await log.locator('[data-message-id]').nth(46).waitFor();
        const elapsed=Date.now()-start;
        const drift=Math.abs(await offset()-top);
        console.log('DEEPCHAT',JSON.stringify({reads,elapsed,drift}));
        assert.equal(await field.inputValue(),'Chờ mình ở bến nhé');
        if(!process.argv.includes('--baseline')){assert.deepEqual(reads,['head']);assert(drift<3);}
      }
      if(process.argv.includes('--burst-chat')){
        const old=await line.getAttribute('data-message-id');
        await page.locator('.tm-inbox-info-popup:visible').click();
        await page.locator('.tm-inbox-member[href="/u/'+tag+'"]:visible').first().click();
        await page.waitForURL('**/u/'+tag);
        const sent=Date.now();
        const burst=Array.from({length:25},(_,i)=>makeMessage(101+i*2,sent-i));
        const extra=await commit({writes:burst});
        writes.push(...burst);
        inserted.writeResults.push(...extra.writeResults);
        reads.length=0;
        await page.goBack();
        await log.locator('[data-message-id]').nth(71).waitFor();
        await page.waitForTimeout(300);
        const drift=Math.abs(await offset()-top);
        console.log('BURST',JSON.stringify({drift,reads}));
        assert.equal(await line.getAttribute('data-message-id'),old);
        assert(drift<3);
        assert.deepEqual(reads,['head']);
        assert.equal(await field.inputValue(),'Chờ mình ở bến nhé');
        await page.locator('.tm-chat-catchup').click();
        await page.waitForFunction(()=>{const el=document.querySelector('.tm-chat-list');return el&&el.scrollHeight-el.scrollTop-el.clientHeight<3});
        await log.getByText('QA · Đi bộ dọc bờ sông · 101',{exact:true}).waitFor();
        assert.equal(await field.inputValue(),'Chờ mình ở bến nhé');
        console.log('PASS burst chat and draft');
      }
      if(secondRoom){
        await page.setViewportSize({width:1440,height:844});
        await line.evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.waitForTimeout(250);
        const before=await offset();
        const message=await line.getAttribute('data-message-id');
        await page.locator('.tm-thread-link[href="/inbox/'+secondRoom+'"]').click();
        await log.getByText('QA second room',{exact:true}).waitFor();
        assert.equal(await field.inputValue(),'');
        await field.fill('QA other draft');
        reads.length=0;
        await page.locator('.tm-thread-link[href="/inbox/'+room+'"]').click();
        await log.locator('[data-message-id]').nth(46).waitFor();
        await page.waitForTimeout(300);
        assert.equal(await field.inputValue(),'Chờ mình ở bến nhé');
        assert.equal(await line.getAttribute('data-message-id'),message);
        const drift=Math.abs(await offset()-before);
        assert(drift<3);
        assert.deepEqual(reads,['head']);
        console.log('PASS room switch',JSON.stringify({drift,reads}));
      }
      if(process.argv.includes('--reconnect')){
        const badge=page.locator('.tm-chat-catchup');
        const position=await offset();
        const checked=page.waitForResponse(r=>r.url().startsWith(api+path+'/messages')&&r.request().method()==='GET');
        await page.evaluate(()=>window.dispatchEvent(new Event('online')));
        assert.equal((await checked).status(),200);
        await page.waitForTimeout(350);
        assert.equal(await badge.count(),0);
        assert(Math.abs(await offset()-position)<3);
        if(process.argv.includes('--two-browser-chat')){
          const peer=await webkit.launch();
          try{
            const sender=await peer.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
            await owner.signIn(sender);
            await sender.goto('/inbox/'+room);
            const composer=sender.locator('.tm-chat-input');
            await composer.locator('textarea').fill('QA new arrival');
            const sent=sender.waitForResponse(r=>r.url()===api+path+'/messages'&&r.request().method()==='POST');
            await composer.locator('.tm-primary').click();
            assert((await sent).ok());
            await sender.locator('.tm-chat-list').getByText('QA new arrival',{exact:true}).waitFor();
            await badge.waitFor({timeout:15000});
            assert.equal(await field.inputValue(),'Chờ mình ở bến nhé');
            console.log('PASS WebKit sender, Edge reader');
          }finally{await peer.close()}
        }else{
          bearer=owner.bearer;
          await call(path+'/messages',{operationId:key(),messageId:key(),text:'QA new arrival',attachment:null});
          bearer=viewer.bearer;
        }
        await badge.waitFor({timeout:15000});
        const drift=Math.abs(await offset()-position);
        assert(drift<3);
        assert.equal(await log.getByText('QA new arrival',{exact:true}).count(),0);
        await badge.click();
        await log.getByText('QA new arrival',{exact:true}).waitFor();
        await badge.waitFor({state:'detached'});
        assert.equal(await field.inputValue(),'Chờ mình ở bến nhé');
        await page.waitForFunction(()=>{const el=document.querySelector('.tm-chat-list');return el&&el.scrollHeight-el.scrollTop-el.clientHeight<3});
        console.log('PASS reconnect, real notification and catch-up',JSON.stringify({drift}));
      }
    }finally{
      await browser.close();
      await commit({writes:writes.map((w,i)=>({delete:w.update.name,currentDocument:{updateTime:inserted.writeResults[i].updateTime}}))});
    }
  } else if(process.argv.includes('--trip-batch')){
    const reader=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:reader.tag})).id,uid,'startedBy');
    const thread='/v1/inbox/'+room;
    const ids=[];
    for(let i=0;i<4;i++){
      const trip=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'QA Hue '+i,destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
        startDate:'2026-12-31',endDate:'2027-01-01',firstPlaceId:'dai-noi',savedPlaceIds:[]})).id,uid);
      ids.push(trip);
      await call(thread+'/messages',{operationId:key(),messageId:key(),text:'QA '+i,attachment:{type:'trip',id:trip}});
      if(!i){
        bearer=reader.bearer;
        await call(thread+'/accept',{});
        bearer=owner.bearer;
        continue;
      }
      const invite=track('beta2Invites',(await call('/v1/trips/'+trip+'/invites',{operationId:key(),handle:reader.tag,role:'COMPANION'})).id,uid,'issuer');
      bearer=reader.bearer;
      await call('/v1/invites/'+invite+'/accept',{});
      bearer=owner.bearer;
    }
    bearer=reader.bearer;
    for(let i=0;i<9;i++){
      if(i===8){
        bearer=owner.bearer;
        await call('/v1/trips/'+ids[1]+'/members/'+reader.uid,{role:null},200,'PUT');
        bearer=reader.bearer;
      }
      const start=performance.now();
      const res=await fetch(api+thread+'/messages',{headers:{origin,authorization:'Bearer '+bearer},redirect:'error',signal:AbortSignal.timeout(30000)});
      assert.equal(res.status,200);
      const {items}=await res.json();
      console.log('BATCH',i,Math.round(performance.now()-start),res.headers.get('server-timing'));
      assert.equal(items.length,4);
      ids.forEach((id,j)=>{
        const link=items.find(item=>item.text==='QA '+j).attachment;
        if(!j||(i===8&&j===1))assert.deepEqual(link,{available:false});
        else {assert.equal(link.id,id);assert.equal(link.title,'QA Hue '+j)}
      });
    }
  } else if(process.argv.includes('--trip-chat')){
    const trip=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'Huế cùng bạn',destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
      startDate:'2026-12-31',endDate:'2027-01-01',firstPlaceId:'dai-noi',savedPlaceIds:[]})).id,uid);
    const guide=track('beta2Guides',(await call('/v1/guides',{operationId:key(),title:'QA · Hội An buổi sáng',destination:'Hội An',
      summary:'Bắt đầu từ phố cổ',tips:'Đi trước 7 giờ',itinerary:[{label:'Ngày đầu',placeIds:['hoi-an']}],visibility:'members'})).id,uid);
    const reader=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:reader.tag})).id,uid,'startedBy');
    const path='/v1/inbox/'+room;
    await call(path+'/messages',{operationId:key(),messageId:key(),text:'QA · Ghé Huế',attachment:{type:'trip',id:trip}});
    bearer=reader.bearer;
    await call(path+'/accept',{});
    bearer=owner.bearer;
    for(const attachment of [{type:'guide',id:guide},{type:'place',id:'hoi-an'}])
      await call(path+'/messages',{operationId:key(),messageId:key(),text:'QA · Hội An',attachment});
    const browser=await chromium.launch({channel:'msedge'});
    try{
      for(const width of [390,1440]){
        const page=await browser.newPage({baseURL:origin,viewport:{width,height:844},locale:'vi-VN'});
        await owner.signIn(page);
        await page.goto('/inbox/'+room);
        const field=page.locator('.tm-chat-input textarea').first();
        const draft='Mình đến lúc 8 giờ';
        await field.fill(draft);
        await page.locator('.tm-chat-content a[data-kind=trip]').first().click();
        await page.locator('.tm-trip-tabs a[href$="/expenses"]').click();
        await page.waitForURL('**/expenses');
        await page.locator('.tm-trip-tabs a[href$="/planner"]').click();
        await page.waitForURL('**/planner');
        await page.locator('.tm-trip-title .tm-icon-button').first().click();
        await page.waitForURL(url=>!url.pathname.startsWith('/trips/'));
        const returned=new URL(page.url()).pathname==='/inbox/'+room;
        const restored=returned&&await field.inputValue()===draft;
        console.log('TRIPCHAT',JSON.stringify({width,returned,restored}));
        if(!process.argv.includes('--baseline'))assert(returned&&restored);
        await page.goto('/trips/'+trip+'/planner');
        await page.locator('.tm-trip-title a[href="/trips"]').waitFor();
        await page.close();
      }
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await reader.signIn(page);
      await page.goto('/inbox/'+room);
      const field=page.locator('.tm-chat-input textarea').first();
      await field.fill('Đi sớm nhé');
      for(const type of ['place','guide']){
        await page.locator('.tm-chat-content a[data-kind='+type+']').first().click();
        await page.waitForURL('**/'+type+'s/**');
        if(type==='guide'){
          await page.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).first().click();
          const [response]=await Promise.all([page.waitForResponse(r=>r.url()===api+'/v1/trips/copy'&&r.request().method()==='POST'),
            page.getByRole('dialog').getByRole('button',{name:'Tạo chuyến riêng',exact:true}).click()]);
          const copy=track('beta2Trips',(await response.json()).id,reader.uid);
          await page.waitForURL('**/trips/'+copy+'/planner');
          await page.locator('.tm-trip-title .tm-icon-button').first().click();
          await page.waitForURL('**/guides/'+guide);
        }
        await page.locator('.tm-page-header').getByRole('button',{name:'Tin nhắn',exact:true}).first().click();
        await page.waitForURL('**/inbox/'+room);
        assert.equal(await field.inputValue(),'Đi sớm nhé');
        console.log('TRIPCHAT',type,'return and draft PASS');
      }
    }finally{await browser.close()}
  } else if(process.argv.includes('--profile-audience')){
    const title='QA · Một sáng đi bộ ở Hội An';
    const guide=track('beta2Guides',(await call('/v1/guides',{operationId:key(),title,destination:'Hội An',
      summary:'Bắt đầu từ phố cổ',tips:'Đi trước 7 giờ',itinerary:[{label:'Ngày đầu',placeIds:['hoi-an']}],visibility:'public'})).id,uid);
    const post=track('beta2Posts',(await call('/v1/community',{operationId:key(),kind:'status',
      body:'QA · Kế hoạch cho bạn đồng hành',visibility:'followers',placeIds:[],mediaIds:[],guideId:null})).id,uid,'uid');
    const reader=await signup();
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const make=async(width,identity)=>{
        const page=await browser.newPage({baseURL:origin,viewport:{width,height:844},locale:'vi-VN',colorScheme:'dark'});
        if(identity)await identity.signIn(page);
        return page;
      };
      const author=await make(390,owner);
      await author.goto('/profile');
      const tab=name=>author.locator('.tm-profile-tabs').getByRole('button',{name});
      await tab('Cẩm nang').click();
      await author.getByRole('button',{name:'Ghim lên hồ sơ'}).click();
      await author.getByRole('button',{name:'Bỏ ghim'}).waitFor();
      await tab('Bài viết').click();
      const featured=page=>page.locator('.tm-profile-feature').filter({hasText:title});
      await featured(author).waitFor();
      const guest=await make(320);
      const other=await make(1440,reader);
      for(const viewer of [guest,other]){
        await viewer.goto('/u/'+tag);
        await featured(viewer).waitFor();
        await viewer.getByText('Chưa có bài viết để xem.',{exact:false}).first().waitFor();
        assert((await featured(viewer).getAttribute('href')).includes(guide));
        assert.equal(await viewer.locator('.tm-profile-tabs button').count(),2);
        assert(await viewer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
      console.log('PASS pin across owner, guest and member');
      const follow=name=>other.locator('.tm-profile-connect').getByRole('button',{name,exact:true});
      const tile=other.locator('.tm-profile-grid a[href="/posts/'+post+'"]');
      await follow('Theo dõi').click();
      await tile.first().waitFor();
      await follow('Bỏ theo dõi').click();
      await tile.first().waitFor({state:'detached'});
      await follow('Theo dõi').waitFor();
      await featured(other).waitFor();
      bearer=reader.bearer;
      await call('/v1/posts/'+post,undefined,404);
      await call('/v1/account/featured-guide',{guideId:guide},404,'PUT');
      await tab('Cẩm nang').click();
      await author.getByRole('button',{name:'Bỏ ghim'}).click();
      await author.getByRole('button',{name:'Ghim lên hồ sơ'}).waitFor();
      assert.equal((await call('/v1/profiles/'+tag+'/featured-guide')).guide,null);
      console.log('PASS follow, unfollow, protected post, pin ownership and unpin');
    }finally{await browser.close()}
  } else if(process.argv.includes('--first-discussion')){
    const body='QA · Tối nay gặp nhau ở đâu?';
    const post=track('beta2Posts',(await call('/v1/community',{operationId:key(),kind:'status',
      body,visibility:'followers',placeIds:[],mediaIds:[],guideId:null})).id,uid,'uid');
    const path='/v1/posts/'+post;
    const text='Gặp nhau ở đầu cầu lúc 7 giờ nhé.';
    await call(path+'/comments',{body:text,operationId:key(),placeIds:[]});
    const reader=await signup();
    bearer=reader.bearer;
    await call('/v1/profiles/'+tag+'/follow',{enabled:true},200,'PUT');
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      await reader.signIn(page);
      const modal=page.locator('.tm-dialog-post-detail');
      const compare=process.argv.includes('--compare-scheduling');
      for(let i=0;i<(compare?12:5);i++){
        await page.goto('/community?feed=following');
        const link=page.locator('article.tm-post').filter({hasText:body}).getByRole('link',{name:'Thảo luận',exact:true});
        await link.waitFor();
        // Alternate order within pairs. The serial control only delays dispatch,
        // retaining the same page, API, credentials and real response bodies.
        const serial=compare&&[0,3].includes(i%4);
        await link.evaluate((element,{serial,url,text})=>{
          const original=window.fetch.bind(window);
          let release;
          const ready=new Promise(resolve=>{release=resolve});
          if(serial)window.fetch=async(input,init)=>{
            const target=typeof input==='string'?input:input.url??String(input);
            if(target===url+'/comments')await ready;
            const res=await original(input,init);
            if(target===url)void res.clone().arrayBuffer().then(release,release);
            return res;
          };
          element.addEventListener('click',()=>{
            const start=performance.now();
            window.firstReply=null;
            function check(){
              const node=document.querySelector('.tm-dialog-post-detail .tm-reply-copy p');
              if(node?.textContent.includes(text)&&node.checkVisibility({opacityProperty:true,visibilityProperty:true})){
                const rect=node.getBoundingClientRect();
                const front=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
                if(front&&node.contains(front)){
                  const received=[url,url+'/comments'].map(path=>performance.getEntriesByName(path).at(-1)?.responseEnd);
                  const end=performance.now();
                  window.firstReply={frame:Math.round(end-start),afterNetwork:Math.round(end-Math.max(...received))};
                  return;
                }
              }
              requestAnimationFrame(check);
            }
            requestAnimationFrame(check);
          },{once:true});
        },{serial,url:api+path,text});
        const watch=suffix=>page.waitForResponse(r=>r.request().method()==='GET'&&r.url()===api+path+suffix);
        const detail=watch(''),replies=watch('/comments');
        const begin=Date.now();
        await link.click();
        await modal.locator('.tm-reply').filter({hasText:text}).waitFor();
        const elapsed=Date.now()-begin;
        const d=(await detail).request().timing(),r=(await replies).request().timing();
        const gap=Math.round(r.startTime-d.startTime);
        await page.waitForFunction(()=>window.firstReply,null,{timeout:5000});
        const frame=await page.evaluate(()=>window.firstReply);
        console.log('FIRST',JSON.stringify({i,serial,...frame,elapsed,gap,detail:Math.round(d.responseEnd),replies:Math.round(r.responseEnd)}));
        if(serial)assert(gap>=d.responseEnd-2);
        else if(!process.argv.includes('--baseline'))assert(gap<d.responseEnd);
        await page.keyboard.press('Escape');
        await modal.waitFor({state:'detached'});
      }
      assert.deepEqual(errors,[]);
      console.log('PASS first discussion');
    }finally{await browser.close()}
  } else if(process.argv.includes('--route-creation')){
    const places=['dai-noi','hoi-an','thien-mu'];
    const body='QA · Từ Đại Nội đến chùa Thiên Mụ, hôm sau đi Hội An';
    const post=track('beta2Posts',(await call('/v1/community',{operationId:key(),kind:'status',
      body,visibility:'followers',placeIds:places,mediaIds:[],guideId:null})).id,uid,'uid');
    const reader=await signup();
    bearer=reader.bearer;
    await call('/v1/profiles/'+tag+'/follow',{enabled:true},200,'PUT');
    for(const place of places)await call('/v1/saved/place/'+place,{enabled:true},200,'PUT');
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      await reader.signIn(page);
      await page.waitForURL('**/community');
      const form=page.locator('.tm-departure');
      const rows=form.locator('.tm-route-line select');
      const submit=form.locator('.tm-primary').last();
      for(const source of ['post','saved']){
        let link;
        if(source==='post'){
          await page.goto('/community?feed=following');
          link=page.locator('article.tm-post').filter({hasText:body}).locator('.tm-post-route>a');
        }else{
          await page.goto('/saved');
          await page.getByRole('button',{name:'Chọn nhiều'}).click();
          const boxes=page.locator('label.tm-saved-check');
          await boxes.nth(2).waitFor();
          for(const box of await boxes.all())await box.click();
          link=page.locator('.tm-selection-bar button').filter({hasText:'Thêm vào chuyến đi'});
        }
        await link.waitFor();
        const start=Date.now();
        await link.click();
        if(source==='post')await rows.nth(2).waitFor();
        else await form.locator('input[name=startDate]').waitFor();
        const draftMs=Date.now()-start;
        if(source==='saved'){
          await form.locator('input[name=startDate]').fill('2026-12-31');
          const end=form.locator('input[name=endDate]');
          await end.fill('2027-01-01');
          await form.locator('.tm-route-modes button').last().click();
          await rows.nth(1).selectOption('2');
          await end.fill('2026-12-31');
          assert(await submit.isDisabled());
          await end.fill('2027-01-01');
        }
        await rows.nth(2).waitFor();
        if(process.argv.includes('--draft-return')){
          await form.locator('.tm-journey-settings summary').last().click();
          const name=form.locator('[name=title]');
          await name.fill('QA · '+source);
          await form.locator('[name=timezone]').selectOption('Asia/Bangkok');
          const snapshot=()=>form.evaluate(el=>Array.from(el.querySelectorAll('[name],.tm-route-line select'),n=>[n.name||n.ariaLabel,n.value]));
          const before=await snapshot();
          await page.locator('a[href="/inbox"]:visible').first().click({timeout:5000});
          await page.waitForURL('**/inbox**');
          await form.waitFor({state:'detached'});
          await page.goBack();
          await form.waitFor();
          await rows.nth(2).waitFor({timeout:6000}).catch(()=>{});
          const after=await snapshot();
          console.log('RETURN',source,JSON.stringify({before,after}));
          if(process.argv.includes('--baseline')){assert.notDeepEqual(after,before);continue}
          assert.deepEqual(after,before);
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        const response=page.waitForResponse(r=>r.url()===api+'/v1/trips'&&r.request().method()==='POST');
        const reads=[];
        const record=req=>{if(req.method()==='GET')reads.push(req.url())};
        page.on('request',record);
        await submit.evaluate(button=>button.addEventListener('click',()=>{
          const start=performance.now();
          window.readyStop=null;
          function check(){
            const el=document.querySelector('.tm-plan-node .tm-stop-description strong');
            if(!el?.checkVisibility({opacityProperty:true,visibilityProperty:true}))return requestAnimationFrame(check);
            const end=performance.now();
            const entries=performance.getEntriesByType('resource');
            const bundle=entries.find(r=>/[/]Planner-[^/]+[.]js/.test(r.name));
            const created=entries.filter(r=>r.name.endsWith('/v1/trips')&&r.startTime>=start).at(-1);
            window.readyStop={frame:Math.round(end-start),afterWrite:Math.round(end-created?.responseEnd),
              moduleStart:Math.round(bundle?.startTime-start),moduleEnd:Math.round(bundle?.responseEnd-start)};
          }
          requestAnimationFrame(check);
        },{once:true}));
        const begin=Date.now();
        await submit.click();
        const res=await response;
        const confirmedMs=Date.now()-begin;
        assert.equal(res.status(),200);
        const trip=track('beta2Trips',(await res.json()).id,reader.uid);
        await page.waitForURL('**/trips/'+trip+'/planner**');
        await page.locator('.tm-trip-header').waitFor();
        const headerMs=Date.now()-begin;
        await page.locator('.tm-stop-description:visible').first().waitFor({timeout:8000}).catch(async error=>{
          console.log('Planner state',await page.locator('.tm-plan-days').count(),await page.locator('.tm-stop-description').count(),await page.locator('[role=alert]').count());
          throw error;
        });
        const plannerMs=Date.now()-begin;
        await page.waitForFunction(()=>window.readyStop,null,{timeout:5000});
        const frame=await page.evaluate(()=>window.readyStop);
        page.off('request',record);
        assert(!reads.includes(api+'/v1/trips/'+trip));
        await page.reload();
        await page.locator('.tm-stop-description:visible').first().waitFor();
        const plan=await call('/v1/trips/'+trip);
        if(process.argv.includes('--draft-return')){
          assert.equal(plan.trip.title,'QA · '+source);
          assert.equal(plan.trip.timezone,'Asia/Bangkok');
        }
        const actual=plan.activities.map(a=>[a.placeId,a.date??a.dayIndex]);
        const schedule=res.request().postDataJSON().savedSchedule;
        assert.deepEqual(schedule.map(a=>a.placeId).sort(),[...places].sort());
        assert.deepEqual(actual,schedule.map(a=>[a.placeId,source==='post'?a.day:['2026-12-31','2027-01-01'][a.day-1]]));
        assert(!JSON.stringify(plan).includes(post)&&!JSON.stringify(plan).includes(body));
        bearer=owner.bearer;
        await call('/v1/trips/'+trip,undefined,404);
        bearer=reader.bearer;
        console.log('JOURNEY',JSON.stringify({source,draftMs,confirmedMs,headerMs,plannerMs,...frame,actual,authorAccess:404}));
      }
      if(process.argv.includes('--draft-return')&&!process.argv.includes('--baseline')){
        await page.goto('/community?feed=following');
        await page.locator('article.tm-post').filter({hasText:body}).locator('.tm-post-route>a').click();
        await rows.nth(2).waitFor();
        await page.locator('a[href="/inbox"]:visible').first().click();
        await form.waitFor({state:'detached'});
        await call('/v1/profiles/'+tag+'/follow',{enabled:false},200,'PUT');
        const denied=page.waitForResponse(r=>r.url()===api+'/v1/posts/'+post);
        await page.goBack();
        const status=(await denied).status();
        assert([403,404,410].includes(status));
        await page.locator('section.tm-screen a[href="/community"]').first().waitFor();
        assert.equal(await form.count(),0);
        console.log('REVOKED',status,'no draft');
      }
      assert.deepEqual(errors,[]);
      if(!process.argv.includes('--baseline'))console.log('PASS staging private copies, dates, order, shortening guard and author isolation');
    }finally{await browser.close()}
  } else if(process.argv.includes('--create-recovery')){
    const baseline=process.argv.includes('--baseline');
    const browser=await chromium.launch({channel:'msedge'});
    try {
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'light'});
      await owner.signIn(page);
      await page.waitForURL('**/community');
      const button=name=>page.getByRole('button',{name,exact:true});
      const writes=[],ids=[];
      await page.route(api+'/v1/trips',async route=>{
        if(route.request().method()!=='POST')return route.continue();
        writes.push(route.request().postDataJSON());
        if(writes.length===3)return route.abort('failed');
        const r=await route.fetch({maxRetries:0,maxRedirects:0});
        if(r.status()!==200)return route.fulfill({response:r});
        const id=(await r.json()).id;
        if(!ids.includes(id))track('beta2Trips',id,uid);
        ids.push(id);
        if(writes.length===1)return route.abort('failed');
        return route.fulfill({response:r});
      });
      const start=async()=>{
        await page.goto('/places/hoi-an');
        await button('Thêm vào chuyến đi').click();
        await page.getByText('Tạo chuyến đi với địa điểm này',{exact:true}).click();
        await page.waitForURL('**/trips/new');
      };
      const fill=async day=>{
        await page.locator('input[name=startDate]').fill('2027-02-'+day);
        await page.locator('input[name=endDate]').fill('2027-02-14');
        await button('Tạo chuyến đi').click();
        await page.locator('[role=alert]').first().waitFor();
      };
      const retry=button('Tiếp tục tạo chuyến');
      await start();
      await fill('10');
      let release,held=0;
      const gate=new Promise(resolve=>{release=resolve});
      if(process.argv.includes('--hold-catalog'))await page.route(api+'/v1/places*',async r=>{
        held++;
        await gate;
        return r.continue();
      });
      await page.reload({waitUntil:'domcontentloaded'});
      if(baseline){
        await page.locator('input[name=startDate]').fill('2027-02-10');
        await page.locator('input[name=endDate]').fill('2027-02-14');
        await button('Tạo chuyến đi').click();
      }else{
        await retry.waitFor();
        assert.equal(writes.length,1);
        await page.evaluate(()=>document.fonts.ready);
        const before=await retry.boundingBox();
        await page.screenshot({path:'.local/launch/create-recovery.png'});
        if(process.argv.includes('--hold-catalog')){
          for(let i=0;!held&&i<50;i++)await page.waitForTimeout(20);
          assert(held>0);
          assert.equal(await page.locator('.tm-resume-stops li').count(),0);
        }
        release();
        const stop=page.locator('.tm-resume-stops li');
        await stop.first().waitFor();
        assert.equal(await stop.count(),1);
        assert.match(await stop.innerText(),/Phố cổ Hội An/i);
        await stop.locator('img').evaluate(img=>img.decode());
        await page.screenshot({path:'.local/launch/create-catalog.png'});
        const after=await retry.boundingBox();
        console.log('POSITION',JSON.stringify({before:before.y,after:after.y}));
        if(process.argv.includes('--hold-catalog'))assert(Math.abs(before.y-after.y)<1);
        console.log('PASS recovered first stop name and photo visible before retry');
        await retry.click();
      }
      await page.waitForURL('**/planner**');
      assert.equal(writes.length,2);
      const count=(await call('/v1/trips')).items.length;
      console.log('RESULT lost creation response',JSON.stringify({posts:writes.length,trips:count,sameIntent:writes[0].operationId===writes[1].operationId}));
      assert.equal(count,baseline?2:1);
      if(!baseline){
        assert.deepEqual(writes[0],writes[1]);
        assert.equal(ids[0],ids[1]);
        const saved=await call('/v1/trips/'+ids[0]);
        assert.equal(saved.activities.length,1);
        assert.equal(saved.activities[0].placeId,'hoi-an');
        assert.equal(saved.activities[0].date,'2027-02-10');
        await button('Quay lại địa điểm').click();
        await page.waitForURL('**/places/hoi-an');
        await start();
        await fill('11');
        await page.goto('/trips/new');
        await retry.waitFor();
        assert.equal(writes.length,3);
        await retry.click();
        await page.waitForURL('**/planner**');
        assert.deepEqual(writes[2],writes[3]);
        assert.notEqual(ids[2],ids[0]);
        assert.equal((await call('/v1/trips')).items.length,2);
        console.log('PASS same trip after lost acknowledgement, original first stop and date, explicit retry after lost send');
      }
    } finally {await browser.close()}
  } else if(process.argv.includes('--stop-recovery')){
    const baseline=process.argv.includes('--baseline');
    const trip=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'Hội An cùng nhau',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
      startDate:'2027-02-10',endDate:'2027-02-14',savedPlaceIds:[]})).id,uid);
    const path='/v1/trips/'+trip;
    const reader=process.argv.includes('--companion')?await signup():null;
    if(reader){
      assert(!baseline);
      bearer=owner.bearer;
      const invite=track('beta2Invites',(await call(path+'/invites',{operationId:key(),handle:reader.tag,role:'COMPANION'})).id,uid,'issuer');
      bearer=reader.bearer;
      await call('/v1/invites/'+invite+'/accept',{});
    }
    const browser=await chromium.launch({channel:'msedge'});
    try {
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
      await (reader??owner).signIn(page);
      await page.waitForURL('**/community');
      const dialog=page.locator('dialog[open]').last();
      const button=name=>page.getByRole('button',{name,exact:true});
      const open=async()=>{
        await page.goto('/places/hoi-an',{waitUntil:'domcontentloaded'});
        await button('Thêm vào chuyến đi').click();
        await dialog.locator('select option').nth(1).waitFor({state:'attached'});
      };
      const writes=[],checks=[];
      page.on('request',req=>{
        if(req.method()==='GET'&&req.url().startsWith(api+'/v1/operations/'))checks.push(req.url().split('/').pop());
      });
      await page.route(api+path+'/apply',async route=>{
        if(route.request().method()!=='POST')return route.continue();
        writes.push(route.request().postDataJSON());
        if(writes.length===1){
          const r=await route.fetch({maxRetries:0,maxRedirects:0});
          if(r.status()!==200)return route.fulfill({response:r});
          return route.abort('failed');
        }
        if(!baseline&&writes.length===2)return route.abort('failed');
        return route.continue();
      });
      const fill=async time=>{
        await dialog.locator('input[type=date]').fill('2027-02-11');
        await dialog.locator('input[type=time]').fill(time);
        await button('Thêm vào lịch').click();
      };
      const again=async()=>{
        await dialog.locator('[role=alert]').waitFor();
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
        await open();
      };
      await open();
      if(reader){
        await button('Gửi đề xuất').click();
        await again();
        assert.equal(writes.length,1);
        assert.equal(writes[0].action,'suggest');
        await button('Kiểm tra và thử lại').click();
        await page.waitForURL('**/planner?ideas=1');
        assert.deepEqual(checks,[writes[0].operationId]);
        assert.equal(writes.length,1);
        bearer=owner.bearer;
        const suggestions=(await call(path+'/suggestions?status=pending')).items;
        assert.equal(suggestions.length,1);
        assert.equal(suggestions[0].placeId,'hoi-an');
        assert.equal((await call(path)).activities.length,0);
        console.log('PASS companion acknowledgement lost, one receipt check, one pending suggestion, no direct schedule change');
      } else {
      await fill('09:30');
      await again();
      assert.equal(writes.length,1);
      if(baseline)await fill('09:30');
      else {
        await button('Kiểm tra và thử lại').waitFor();
        assert((await dialog.innerText()).includes('09:30'));
        await dialog.screenshot({path:'.local/launch/stop-recovery.png'});
        await button('Kiểm tra và thử lại').click();
      }
      await page.waitForURL('**/planner?stop=*');
      const plan=await call(path);
      const stops=plan.activities.filter(a=>a.placeId==='hoi-an'&&a.time==='09:30');
      console.log('RESULT lost acknowledgement',JSON.stringify({writes:writes.length,checks:checks.length,stops:stops.length,revision:plan.trip.revision}));
      assert.equal(stops.length,baseline?2:1);
      if(!baseline){
        assert.equal(writes.length,1);
        assert.deepEqual(checks,[writes[0].operationId]);
        assert.equal(stops[0].id,writes[0].stopId);
        await open();
        await fill('17:45');
        await again();
        assert.equal(writes.length,2);
        await button('Kiểm tra và thử lại').click();
        await page.waitForURL('**/planner?stop=*');
        assert.equal(writes.length,3);
        assert.deepEqual(writes[2],writes[1]);
        assert.deepEqual(checks,[writes[0].operationId,writes[1].operationId]);
        const saved=await call(path);
        assert.equal(saved.activities.length,2);
        assert.equal(saved.activities.filter(a=>a.time==='17:45').length,1);
        console.log('PASS lost before send, identical retry after reload, one new stop and previous visit intact');
      }
      }
    } finally {await browser.close()}
  } else if(process.argv.includes('--copy-status')){
    const input={operationId:key(),title:'QA · Bản đầu',destination:'Hội An',summary:'Đi bộ',tips:'Đi sớm',
      itinerary:[{label:'Ngày 1',placeIds:['hoi-an']}],visibility:'members'};
    const guide=track('beta2Guides',(await call('/v1/guides',input)).id,uid);
    const reader=await signup();
    const browser=await chromium.launch({channel:'msedge'});
    try {
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await reader.signIn(page);
      await page.waitForURL('**/community');
      let tripId, request, writes=0;
      await page.route(api+'/v1/trips/copy',async route=>{
        if(route.request().method()!=='POST')return route.continue();
        writes++;
        request=route.request().postDataJSON();
        const response=await route.fetch({maxRetries:0,maxRedirects:0});
        if(response.status()!==200)return route.fulfill({response});
        tripId=track('beta2Trips',(await response.json()).id,reader.uid);
        return route.abort('failed');
      });
      await page.goto('/guides/'+guide,{waitUntil:'domcontentloaded'});
      await page.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).click();
      await page.locator('dialog button.tm-primary').click();
      await page.locator('dialog [role=alert]').waitFor();
      assert(tripId);
      bearer=owner.bearer;
      assert.equal(await call('/v1/trips/copy/status',request),null);
      await call('/v1/guides',{...input,guideId:guide,operationId:key(),title:'QA · Bản mới'});
      const link=page.locator('.tm-copy-result a');
      const check=async()=>{
        await page.reload({waitUntil:'domcontentloaded'});
        assert.equal(await link.getAttribute('href'),'/trips/'+tripId+'/planner');
        assert.equal(writes,1);
      };
      await check();
      await page.getByText('QA · Bản mới',{exact:true}).first().waitFor();
      await call('/v1/guides/'+guide,undefined,200,'DELETE');
      await check();
      assert.equal(await page.locator('.tm-guide-day').count(),0);
      await link.click();
      await page.waitForURL(origin+'/trips/'+tripId+'/planner');
      await page.locator('.tm-plan-timeline').waitFor();
      bearer=reader.bearer;
      const saved=await call('/v1/trips/'+tripId);
      assert.equal(saved.trip.source.version,1);
      assert.equal(saved.trip.title,input.title);
      assert.equal(writes,1);
      console.log('PASS staging lost success, denied other actor, guide updated then withdrawn, opened original trip, one write');
    } finally {await browser.close()}
  } else if (process.argv.includes('--guide-recovery')) {
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      await owner.signIn(page);
      await page.waitForURL('**/community');
      const attempts=[];
      let published;
      await page.route(api+'/v1/guides',async route=>{
        if(route.request().method()!=='POST')return route.continue();
        attempts.push(route.request().postDataJSON());
        const response=await route.fetch({maxRetries:0, maxRedirects:0});
        if(response.status()!==200)return route.fulfill({response});
        const {id}=await response.json();
        if(!published)published=track('beta2Guides',id,uid);
        else if(published!==id)track('beta2Guides',id,uid);
        // Simulate losing a successful server response, not the initial request.
        if(attempts.length===1)return route.abort('failed');
        return route.fulfill({response});
      });
      await page.goto('/guides/new',{waitUntil:'domcontentloaded'});
      const title=page.locator('[name=title]');
      await title.fill('QA · Hai ngày đi bộ');
      await page.locator('[name=destination]').fill('Hội An');
      const stops=page.locator('.tm-guide-row input[type=text]');
      await stops.first().fill('Phố cổ');
      await page.getByText('Thêm ngày',{exact:true}).click();
      await stops.nth(1).fill('Chợ sáng');
      await page.reload({waitUntil:'domcontentloaded'});
      assert.equal(await title.inputValue(),'QA · Hai ngày đi bộ');
      assert.equal(await stops.nth(1).inputValue(),'Chợ sáng');
      await page.getByRole('button',{name:'Xuất bản cẩm nang',exact:true}).click();
      const retry=page.getByRole('button',{name:'Thử xuất bản lại',exact:true});
      await retry.waitFor();
      assert(published);
      await page.reload({waitUntil:'domcontentloaded'});
      await retry.waitFor();
      assert.equal(attempts.length,1);
      assert(await title.isDisabled());
      await retry.click();
      await page.waitForURL(origin+'/guides/'+published);
      assert.equal(attempts.length,2);
      assert.deepEqual(attempts[1],attempts[0]);
      const guide=await call('/v1/guides/'+published);
      assert.equal(guide.version,1);
      assert.equal(guide.itinerary.length,2);
      await page.goto('/guides/new',{waitUntil:'domcontentloaded'});
      assert.equal(await title.inputValue(),'');
      console.log('PASS staging guide restored after reload, lost committed response, explicit retry, same intent, version 1, two days, draft cleared');
    }finally{await browser.close()}
  } else if (process.argv.includes('--compare-opening')) {
    const viewer=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
    const path='/v1/inbox/'+room;
    await call(path+'/messages',{operationId:key(),messageId:key(),text:'QA first',attachment:null});
    bearer=viewer.bearer;
    await call(path+'/accept',{});
    const measure=async combined=>{
      const start=performance.now();
      const list=await call('/v1/inbox?box=main'+(combined?'&openFirst=1':''));
      assert.equal(list.items[0].id,room);
      const messages=combined?list.opening.messages:await call(path+'/messages');
      const ms=Math.round(performance.now()-start);
      if(combined)assert.equal(list.opening.threadId,room);
      else assert.equal(list.opening,undefined);
      assert.equal(messages.items[0].text,'QA first');
      return {ms,messages};
    };
    for(let i=0;i<6;i++){
      const a=await measure(i%2===1);
      const b=await measure(i%2===0);
      assert.deepEqual(a.messages,b.messages);
      console.log('PAIR',i,'separate',i%2?b.ms:a.ms,'combined',i%2?a.ms:b.ms);
    }
    console.log('PASS identical histories in six alternating pairs');
  } else if (process.argv.includes('--read-pages')) {
    const {mkdir,writeFile}=await import('node:fs/promises');
    const dir='.local/launch/read-pages/'+(process.argv.includes('--before')?'before':'after');
    await mkdir(dir,{recursive:true});
    const trips=[],threads=[],metrics={};
    for(let i=1;i<=5;i++){
      const trip=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'Hội An · '+i,destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
        startDate:'2026-12-24',endDate:'2026-12-25',savedPlaceIds:[]})).id,uid);
      trips.push(trip);
      threads.push(track('beta2Threads',(await call('/v1/inbox',{tripId:trip})).id,uid,'startedBy'));
    }
    const routes={trips:'/v1/trips',inbox:'/v1/inbox?box=main',guides:'/v1/guides',feed:'/v1/community?mode=for-you'};
    for(let i=0;i<6;i++){
      for(const [name,path] of Object.entries(routes)){
        const start=performance.now();
        const r=await fetch(api+path,{headers:{origin,authorization:'Bearer '+bearer},signal:AbortSignal.timeout(20000)});
        assert.equal(r.status,200);
        const {items}=await r.json();
        const server=Number(r.headers.get('server-timing')?.match(/app;dur=([0-9.]+)/)?.[1]);
        const elapsed=Math.round(performance.now()-start);
        assert(Number.isFinite(server));
        if(name==='trips'||name==='inbox'){
          assert.deepEqual(items.map(x=>x.id).sort(),[...(name==='trips'?trips:threads)].sort());
          assert(items.every(row=>name==='trips'?row.available&&row.role==='OWNER':row.kind==='trip'&&trips.includes(row.tripId)));
        }
        (metrics[name]??=[]).push({server,elapsed,count:items.length});
      }
      console.log('sample',i,Object.values(metrics).map(rows=>rows.at(-1).server));
    }
    await writeFile(dir+'/metrics.json',JSON.stringify(metrics,null,2));
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:900},colorScheme:'dark',reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      await owner.signIn(page);
      await page.waitForURL(origin+'/community');
      for(const name of ['trips','inbox','trips','inbox']){
        await page.locator('a.tm-nav-link[href^="/'+name+'"]:visible').first().click();
        await page.waitForFunction(selector=>document.querySelectorAll(selector).length===5,name==='trips'?'.tm-trip-hub-card':'.tm-thread-link');
        await page.evaluate(()=>document.fonts.ready);
        await page.screenshot({path:dir+'/'+name+'.png'});
      }
      assert.deepEqual(errors,[]);
      console.log('PASS five private trips and rooms on return');
    }finally{await browser.close()}
  } else if (process.argv.includes('--catalog-return')) {
    const {exercise,stability}=await import('./check-catalog-return.mjs');
    const browser=await chromium.launch({channel:'msedge'});
    try {
      const p=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
      await owner.signIn(p);
      await p.waitForURL(origin+'/community');
      await exercise(p,'staging');
      if(process.argv.includes('--layout'))await stability(p,'staging');
    } finally {await browser.close()}
  } else if (process.argv.includes('--plan-together')) {
    const companion=process.argv.includes('--companion');
    const reader=await signup();
    bearer=owner.bearer;
    const trip=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'Hội An cùng nhau',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
      startDate:'2026-12-31',endDate:'2027-01-02',savedPlaceIds:[]})).id,uid);
    const path='/v1/trips/'+trip;
    const invite=track('beta2Invites',(await call(path+'/invites',{operationId:key(),handle:reader.tag,role:companion?'COMPANION':'EDITOR'})).id,uid,'issuer');
    const room=track('beta2Threads',(await call('/v1/inbox',{tripId:trip})).id,uid,'startedBy');
    const chat='/inbox/'+room;
    await call('/v1'+chat+'/members/'+reader.tag,{enabled:true},200,'PUT');
    bearer=reader.bearer;
    await call('/v1/invites/'+invite+'/accept',{});
    const browser=await chromium.launch({channel:'msedge'});
    try {
      const errors=[];
      async function open(actor,url){
        const p=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
        p.on('pageerror',e=>errors.push(e.name));
        await actor.signIn(p);
        await p.waitForURL(origin+'/community');
        await p.goto(url);
        return p;
      }
      const p=await open(owner,'/places/hoi-an');
      await p.locator('.tm-send-discovery').click();
      await p.locator('.tm-discovery-recipient').filter({hasText:'Hội An cùng nhau'}).click();
      const note='Ngắm đèn lồng trước bữa tối nhé?';
      await p.locator('.tm-discovery-share textarea').fill(note);
      await p.locator('.tm-discovery-share button[type=submit]').click();
      await p.waitForURL(origin+chat);
      const messages=(await call('/v1'+chat+'/messages')).items;
      assert.equal(messages.length,1);
      assert.equal(messages[0].text,note);
      assert.equal((await call(path)).activities.length,0);
      const r=await open(reader,chat);
      const card=r.locator('.tm-chat-bubble .tm-chat-preview').first();
      await card.waitFor();
      await r.locator('.tm-chat-composer textarea').fill('Nháp riêng');
      await card.click();
      await r.locator('.tm-guide-nav button').filter({hasText:'Tin nhắn'}).click();
      await card.waitFor();
      assert.equal(await r.locator('.tm-chat-composer textarea').inputValue(),'Nháp riêng');
      await card.click();
      await r.locator('.tm-place-intro .tm-primary').click();
      assert.equal(await r.locator('dialog select').inputValue(),trip);
      if(companion){
        assert.equal(await r.locator('dialog input[type=date]').count(),0);
        await r.locator('dialog button[type=submit]').click();
        await r.waitForURL('**/trips/'+trip+'/planner**');
        bearer=owner.bearer;
        assert.equal((await call(path+'/suggestions?status=pending')).items.length,1);
        assert.equal((await call(path)).activities.length,0);
        await p.goto('/trips/'+trip+'/planner?ideas=1');
        await Promise.all([p.waitForResponse(resp=>resp.url().endsWith('/apply')&&resp.status()===200),
          p.locator('.tm-proposal-list button').first().click()]);
        assert.equal((await call(path+'/suggestions?status=pending')).items.length,0);
        const stops=(await call(path)).activities;
        assert.equal(stops.length,1);
        assert.deepEqual([stops[0].placeId,stops[0].date,stops[0].time],['hoi-an',null,null]);
        assert.deepEqual(errors,[]);
        console.log('PASS group chat, companion proposes, owner approves one unscheduled idea');
      }else{
      await r.locator('dialog input[type=date]').fill('2027-01-01');
      await r.locator('dialog input[type=time]').fill('18:00');
      await r.locator('dialog button[type=submit]').click();
      await r.waitForURL('**/trips/'+trip+'/planner**');
      bearer=owner.bearer;
      const stops=(await call(path)).activities;
      assert.equal(stops.length,1);
      assert.deepEqual([stops[0].placeId,stops[0].date,stops[0].time],['hoi-an','2027-01-01','18:00']);
      assert.deepEqual(errors,[]);
      console.log('PASS place, personal note, group chat, draft restoration, editor schedules, owner sees one stop');
      }
    } finally { await browser.close(); }
  } else if (process.argv.includes('--chat-signal')) {
    const viewer=await signup();
    bearer=owner.bearer;
    const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
    const path='/v1/inbox/'+room;
    const send=text=>call(path+'/messages',{operationId:key(),messageId:key(),text,attachment:null});
    await send('QA first');
    bearer=viewer.bearer;
    await call(path+'/accept',{});
    let verifyNotice;
    if(process.argv.includes('--notice-race')){
      const {watchNotice}=await import('./check-notice-delivery.mjs');
      verifyNotice=await watchNotice('inbox/'+room,(url,method,status)=>call('/v1/'+url,undefined,status,method));
    }
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:900},locale:'vi-VN'});
      // Observe traffic the user journey already produces. Do not log tokens,
      // URL parameters, member IDs or response bodies.
      const samples=[];
      if(process.argv.includes('--read-gate'))page.on('response',response=>{
        const request=response.request();
        const url=new URL(response.url());
        if(request.method()!=='GET'||url.origin!==api||!request.headers().authorization)return;
        if(!['/v1/community','/v1/guides','/v1/stories','/v1/inbox'].includes(url.pathname))return;
        const timing=response.headers()['server-timing']??'';
        const durations=Object.fromEntries([...timing.matchAll(/(\w+);dur=(\d+)/g)].map(([,name,value])=>[name,Number(value)]));
        samples.push({path:url.pathname,status:response.status(),...durations});
      });
      await viewer.signIn(page);
      await page.waitForURL(origin+'/community');
      const records=new Map();
      let start=0;
      page.on('request',req=>{
        if(req.url().startsWith(api+'/v1/inbox')&&req.method()==='GET'){
          const name=req.url()===api+path?'thread':req.url()===api+path+'/messages'?'messages':'list';
          records.set(req,{name,at:Date.now()-start});
        }
      });
      page.on('requestfailed',req=>{const item=records.get(req);if(item)item.failed=req.failure()?.errorText});
      page.on('response',res=>{const item=records.get(res.request());if(item)Object.assign(item,{end:Date.now()-start,status:res.status(),server:res.headers()['server-timing']})});
      const nav=name=>page.locator('a.tm-nav-link[href^="/'+name+'"]:visible').first().click();
      const draft=page.locator('.tm-chat-composer textarea');
      const bubble=text=>page.locator('.tm-chat-bubble').filter({hasText:text}).first();
      const waitShortcut=async()=>{
        try { await page.locator('.tm-inbox-avatars').first().waitFor(); }
        catch(error){
          console.log('SHORTCUT missing',await page.locator('.tm-floating-inbox').count(),
            [...records.values()].map(({name,status,failed})=>[name,status,failed]));
          throw error;
        }
      };
      const waitForBubble=async (text,label,i)=>{
        try {await bubble(text).waitFor()}
        catch(error){
          const state=await page.evaluate(()=>({
            inbox:location.pathname.startsWith('/inbox'),
            rows:document.querySelectorAll('.tm-thread-link').length,
            bubbles:document.querySelectorAll('.tm-chat-bubble').length,
            alerts:document.querySelectorAll('[role=alert]').length,
            headings:document.querySelectorAll('.tm-inbox-conversation-heading').length,
          }));
          console.log('MISSING',label,i,state,JSON.stringify([...records.values()]));
          throw error;
        }
      };
      const historyReads=async text=>{
        const delivered=[];
        for(const [request,read] of records){
          const params=new URL(request.url()).searchParams;
          const bundled=params.get('openFirst')==='1'||params.get('openThread')===room;
          if(read.name!=='messages'&&!bundled)continue;
          const response=await request.response();
          assert(response?.ok());
          const payload=await response.json();
          if(bundled){
            assert(payload.items.some(item=>item.id===room));
            assert.equal(payload.opening.threadId,room);
          }
          const messages=bundled?payload.opening.messages:payload;
          assert(messages.items.some(message=>message.text===text));
          delivered.push(read);
        }
        return delivered;
      };
      // Keep historical waitFor timings comparable, but also sample inside
      // the page. Automation polling can report a bubble hundreds of ms late.
      const armFrame=async text=>page.evaluate(expected=>{
        window.chatFrame=null;
        const onClick=event=>{
          if(!event.target.closest('a.tm-nav-link[href^="/inbox"]'))return;
          document.removeEventListener('click',onClick,true);
          const start=performance.now();
          function sample(){
            const now=performance.now();
            if(now-start>15000)return;
            for(const bubble of document.querySelectorAll('.tm-chat-bubble')){
              if(!bubble.textContent.includes(expected))continue;
              const rect=bubble.getBoundingClientRect();
              const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
              if(!bubble.checkVisibility({opacityProperty:true,visibilityProperty:true})||
                 !bubble.contains(document.elementFromPoint(x,y)))continue;
              window.chatFrame=Math.round(now-start);
              return;
            }
            requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        };
        document.addEventListener('click',onClick,true);
      },text);
      const reportFrame=async (kind,i)=>{
        await page.waitForFunction(()=>window.chatFrame!==null,null,{timeout:16000});
        console.log('FRAME',kind,i,await page.evaluate(()=>window.chatFrame));
      };
      const profile=process.argv.includes('--chat-timings');
      const attempts=profile?10:5;
      const inspect=reads=>{
        if(!profile)return;
        for(const read of reads){
          if(read.status!==200)continue;
          const durations=Object.fromEntries([...read.server.matchAll(/(\w+);dur=(\d+)/g)].map(([,name,value])=>[name,Number(value)]));
          const required=['app','signature','auth','member','gate'];
          if(read.name!=='thread')required.push('access','history','enrich');
          if(read.name==='list')required.push('directory');
          for(const key of required)assert(Number.isFinite(durations[key]),key+' missing on '+read.name);
          const sum=['gate','directory','access','history','enrich'].reduce((n,k)=>n+(durations[k]??0),0);
          assert(sum<=durations.app+3);
        }
      };
      const opens=[];
      for(let i=0;i<attempts;i++){
        if(i && process.argv.includes('--resume-room'))await waitShortcut();
        await armFrame('QA first');
        records.clear();
        start=Date.now();
        await nav('inbox');
        await waitForBubble('QA first','OPEN',i);
        const elapsed=Date.now()-start;
        await reportFrame('OPEN',i);
        if(i===0)await draft.fill('QA draft');
        assert.equal(await draft.inputValue(),'QA draft');
        await page.waitForTimeout(1100);
        opens.push(await historyReads('QA first'));
        console.log('OPEN',i,elapsed,JSON.stringify([...records.values()]));
        inspect(records.values());
        if(i && process.argv.includes('--resume-room')){
          assert.equal([...records.values()].filter(r=>r.name==='thread').length,0);
          assert.equal([...records.values()].filter(r=>r.name==='list').length,1);
        }
        if(i!==attempts-1){
          await nav('community');
          await page.waitForURL(origin+'/community');
          await page.waitForTimeout(600);
        }
      }
      bearer=owner.bearer;
      await send('QA live');
      await bubble('QA live').waitFor({timeout:10000});
      assert.equal(await draft.inputValue(),'QA draft');
      console.log('PASS live message and preserved draft');
      if(!process.argv.includes('--before')){
        for(const reads of opens){
          assert.equal(reads.length,1);
          assert.equal(reads[0].status,200);
          assert.equal(reads[0].failed,undefined);
        }
        console.log('PASS one verified history payload per open',attempts);
        records.clear();
        await page.goto('/inbox');
        await bubble('QA live').waitFor();
        await page.waitForTimeout(1100);
        const cold=await historyReads('QA live');
        assert.equal(cold.length,1);
        assert.equal(cold[0].name,'list');
        if(process.argv.includes('--shortcut'))assert.equal([...records.values()].filter(r=>r.name==='list').length,1);
        console.log('PASS first conversation bundled with the directory');
      }
      if(process.argv.includes('--first-room')){
        // A fresh document clears lastChat. Wait until the authenticated
        // conversation shortcut is ready on both builds before timing.
        for(let i=0;i<attempts;i++){
          await page.goto('/community');
          await waitShortcut();
          await armFrame('QA live');
          records.clear();
          start=Date.now();
          await nav('inbox');
          await waitForBubble('QA live','FIRST',i);
          const elapsed=Date.now()-start;
          const reads=[...records.values()];
          await reportFrame('FIRST',i);
          console.log('FIRST',i,elapsed,JSON.stringify(reads));
          inspect(reads);
          const list=reads.find(r=>r.name==='list');
          const messages=reads.filter(r=>r.name==='messages');
          assert.equal(list?.status,200);
          assert.equal(messages.length,1);
          assert.equal(messages[0].status,200);
          if(!process.argv.includes('--serial')){
            assert.equal(reads.filter(r=>r.name==='thread').length,0);
            assert(messages[0].at<list.end);
          }
        }
      }
      if(verifyNotice){
        bearer=viewer.bearer;
        try{await verifyNotice()}finally{bearer=owner.bearer}
      }
      if(process.argv.includes('--shortcut')){
        bearer=owner.bearer;
        await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
        const avatars=page.locator('.tm-inbox-avatars');
        const authorized=page.waitForResponse(r=>r.url()===api+'/v1/inbox'&&r.ok());
        await nav('community');
        await page.locator('.tm-floating-inbox').waitFor();
        assert.equal(await avatars.count(),0);
        assert.deepEqual((await (await authorized).json()).items,[]);
        await page.waitForTimeout(300);
        assert.equal(await avatars.count(),0);
        await page.setViewportSize({width:390,height:844});
        records.clear();
        await page.goto('/community');
        await page.locator('.tm-community-header').waitFor();
        await page.waitForTimeout(1200);
        assert.equal(records.size,0);
        console.log('PASS blocked avatar absent on return, zero mobile shortcut reads');
      }
      if(process.argv.includes('--read-gate')){
        for(const path of new Set(samples.map(row=>row.path))){
          const group=samples.filter(row=>row.path===path);
          const ok=group.filter(row=>row.status===200);
          for(const row of ok){
            for(const key of ['app','gate','signature','auth','member'])assert(Number.isFinite(row[key]),path+' missing '+key);
            assert(row.gate<=row.app+1 && row.gate+2>=row.signature+Math.max(row.auth,row.member));
          }
          const median=key=>ok.map(row=>row[key]).sort((a,b)=>a-b)[Math.floor(ok.length/2)];
          console.log('READGATE',path,JSON.stringify({ok:ok.length,other:group.length-ok.length,
            app:median('app'),gate:median('gate'),auth:median('auth'),member:median('member')}));
        }
        for(const path of ['/v1/community','/v1/guides','/v1/inbox']){
          assert(samples.some(row=>row.path===path&&row.status===200),path+' has no successful member sample');
        }
      }
    }finally{await browser.close()}
  } else if (process.argv.includes('--story-sequence')) {
    const viewer=await signup();
    const ids=[];
    bearer=owner.bearer;
    const content=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
    const sha256=createHash('sha256').update(content).digest('hex');
    try {
      for(const number of [1,2]){
        const operationId=key();
        const ticket=await call('/v1/media/upload-intent',{index:0,scope:'post',targetId:operationId,bytes:content.length,mime:'image/webp',sha256});
        const photoId=track('beta2Media',ticket.id,uid,'uid');
        assert.equal(new URL(ticket.uploadUrl).origin,'https://cezywdffsmomxqnwzapq.supabase.co');
        assert.equal(new URL(ticket.uploadUrl).pathname,'/storage/v1/object/upload/sign/tripmate-staging/'+photoId+'.webp');
        try{
          const uploaded=await fetch(ticket.uploadUrl,{method:'PUT',body:content,headers:{origin,'Content-Type':'image/webp'},redirect:'error'});
          assert(uploaded.ok);
          const caption='QA '+number+' · Hội An · Christophe95, CC BY-SA 4.0 · https://commons.wikimedia.org/wiki/File:Lanterns_in_Hoi_An_1.jpg';
          const story=await call('/v1/stories',{photoId,operationId,caption});
          ids.unshift(track('beta2Stories',story.id,uid,'uid'));
        }catch(error){
          await call('/v1/media/'+photoId,undefined,200,'DELETE');
          throw error;
        }
      }
      bearer=viewer.bearer;
      const items=(await call('/v1/stories')).items;
      assert.deepEqual(items.slice(0,2).map(s=>s.id),ids);
      assert(items.slice(0,2).every(s=>s.author.handle===tag));
      for(const engine of [chromium,webkit]){
        const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
        let release;
        const gate=new Promise(ok=>{release=ok});
        try{
          const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',hasTouch:true,colorScheme:'dark'});
          const errors=[];
          page.on('pageerror',e=>errors.push(e.name));
          for(const story of ids)await page.route(api+'/v1/stories/'+story+'/photo',async route=>{
            await gate;
            await route.continue();
          });
          await viewer.signIn(page);
          await page.waitForURL('**/community');
          const chips=page.locator('.tm-story-chip[aria-label="Staging QA"]');
          const row=page.locator('.tm-story-row');
          await chips.nth(1).waitFor();
          await page.evaluate(()=>document.fonts.ready);
          const before=await row.boundingBox();
          assert(before);
          const capture=step=>chips.first().screenshot({path:'.local/launch/story-'+engine.name()+'-'+step+'.png'});
          await capture('loading');
          release();
          await Promise.all([0,1].map(i=>chips.nth(i).locator('.tm-story-portrait > img').first().evaluate(img=>img.decode())));
          const ready=await row.boundingBox();
          assert.deepEqual(ready,before);
          await capture('ready');
          console.log(engine.name(),'Story row',JSON.stringify({before,ready}));
          await chips.first().tap();
          const dialog=page.locator('.tm-story-viewer');
          await dialog.locator('img[alt^="QA 2"]').evaluate(img=>img.decode());
          await dialog.locator('.tm-story-next').tap();
          await dialog.locator('img[alt^="QA 1"]').evaluate(img=>img.decode());
          await dialog.locator('.tm-story-prev').tap();
          await dialog.locator('img[alt^="QA 2"]').evaluate(img=>img.decode());
          const reply=dialog.locator('.tm-story-reply input');
          await reply.fill('Hẹn bạn ở Hội An');
          await page.waitForTimeout(9000);
          assert.equal(await reply.inputValue(),'Hẹn bạn ở Hội An');
          assert.equal(await dialog.locator('img[alt^="QA 2"]').count(),1);
          await reply.fill('');
          await reply.blur();
          await dialog.locator('img[alt^="QA 1"]').evaluate(img=>img.decode());
          await page.keyboard.press('Escape');
          await dialog.waitFor({state:'detached'});
          assert.deepEqual(await row.boundingBox(),before);
          assert.deepEqual(errors,[]);
          console.log('PASS',engine.name(),'tap forward, back, pause on draft, auto advance, close');
        }finally{release();await browser.close()}
      }
    }finally{
      bearer=owner.bearer;
      const deleted=await Promise.allSettled(ids.map(story=>call('/v1/stories/'+story,undefined,200,'DELETE')));
      assert(deleted.every(item=>item.status==='fulfilled'));
    }
  } else if (process.argv.includes('--route-merge')) {
    const reader=await signup();
    bearer=owner.bearer;
    const post=track('beta2Posts',(await call('/v1/community',{operationId:key(),kind:'status',
      body:'QA hành trình Huế và Hội An',visibility:'followers',placeIds:['dai-noi','hoi-an','thien-mu'],mediaIds:[],guideId:null})).id,uid,'uid');
    const tripId=track('beta2Trips',(await call('/v1/trips',{operationId:key(),title:'Huế cùng bạn',destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
      startDate:'2026-12-31',endDate:'2027-01-01',firstPlaceId:'dai-noi',savedPlaceIds:[]})).id,uid);
    const path='/v1/trips/'+tripId;
    const invite=track('beta2Invites',(await call(path+'/invites',{operationId:key(),handle:reader.tag,role:'EDITOR'})).id,uid,'issuer');
    bearer=reader.bearer;
    await call('/v1/posts/'+post,undefined,404);
    await call('/v1/invites/'+invite+'/accept',{});
    const browser=await chromium.launch({channel:'msedge'});
    try{
      const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      await reader.signIn(page);
      await page.goto('/u/'+tag);
      await page.getByRole('button',{name:'Theo dõi',exact:true}).first().click();
      await page.getByRole('button',{name:'Bỏ theo dõi',exact:true}).first().waitFor();
      await page.goto('/community?feed=following');
      const article=page.locator('article.tm-post').filter({hasText:'QA hành trình Huế và Hội An'});
      await article.locator('.tm-post-route>a').click();
      await page.locator('.tm-route-target select').selectOption(tripId);
      const panel=page.locator('.tm-route-merge');
      await panel.locator('.tm-merge-existing').waitFor();
      const rows=panel.locator('select');
      assert.equal(await rows.count(),2);
      await rows.first().selectOption('2');
      await rows.last().selectOption('1');
      bearer=owner.bearer;
      await call(path+'/apply',{action:'append-post',postId:post,baseRevision:1,operationId:key(),placeIds:['thien-mu'],days:[1]});
      const save=panel.locator('button.tm-primary');
      await save.click();
      await panel.locator('.tm-merge-existing').nth(1).waitFor();
      assert.equal(await rows.count(),1);assert.equal(await rows.first().inputValue(),'2');
      await page.screenshot({path:'.local/launch/staging-conflict.png'});
      await save.click();
      await page.waitForURL('**/planner?day=2027-01-01');
      await page.locator('.tm-plan-node').filter({hasText:'Phố cổ Hội An'}).first().waitFor();
      await page.screenshot({path:'.local/launch/staging-merged.png'});
      const plan=await call(path);
      assert.equal(plan.trip.revision,3);
      assert.deepEqual(plan.activities.map(s=>s.placeId),['dai-noi','thien-mu','hoi-an']);
      assert(!JSON.stringify(plan).includes(post));
      assert.deepEqual(errors,[]);
      console.log('PASS staging profile follow, protected feed, editor conflict, calendar and owner reread');
    }finally{await browser.close()}
  } else if (process.argv.includes('--entry')) {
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
    const album=[media];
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
      const warm=process.argv.includes('--warm');
      if(process.argv.includes('--thread-return')||process.argv.includes('--album-return')){
        // Same CC BY-SA image at two resolutions. Verify the exact media IDs,
        // not visual similarity between the two files.
        const full=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
        const next=await call(intent,{...body,index:1,bytes:full.length,sha256:createHash('sha256').update(full).digest('hex')});
        album.push(track('beta2Media',next.id,uid,'uid'));
        const url=new URL(next.uploadUrl);
        assert.equal(url.origin,remote.origin);
        assert.equal(url.pathname,'/storage/v1/object/upload/sign/tripmate-staging/'+next.id+'.webp');
        const sent=await fetch(url,{method:'PUT',body:full,headers:{origin,'Content-Type':'image/webp'},redirect:'error'});
        assert(sent.ok);
      }
      post=track('beta2Posts',(await call('/v1/community',{operationId,kind:'photo',visibility:warm?'public':process.argv.includes('--restricted')?'followers':'private',body:warm?'QA · Kiểm tra ảnh tạm thời · Lanterns in Hoi An 1, Christophe95, CC BY-SA 4.0 · https://commons.wikimedia.org/wiki/File:Lanterns_in_Hoi_An_1.jpg':'Staging QA',placeIds:['hoi-an'],mediaIds:album,guideId:null})).id,uid,'uid');
      const link='/v1/posts/'+post+'/media/'+media;
      const openedAt=performance.now();
      const own=await fetch(api+link,{headers:{authorization:'Bearer '+bearer,origin}});
      assert.equal(own.status,200);
      assert.equal(createHash('sha256').update(new Uint8Array(await own.arrayBuffer())).digest('hex'),hash);
      if(warm)console.log('ALBUM first attachment',JSON.stringify({
        elapsed:Math.round(performance.now()-openedAt),server:own.headers.get('server-timing')
      }));
      await call(asset,undefined,409,'DELETE');
      const viewer=await signup();
      if(!warm&&process.argv.includes('--restricted')){
        await call(link,undefined,404);
        await call('/v1/profiles/'+tag+'/follow',{enabled:true},200,'PUT');
        const browser=await chromium.launch({channel:'msedge'});
        try{
          const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'});
          await viewer.signIn(page);
          await page.goto('/u/'+tag);
          const tile=page.locator('.tm-profile-story[href="/posts/'+post+'"] img');
          await tile.evaluate(img=>img.decode());
          const slide=page.locator('.tm-detail-photo img');
          const measurements=[];
          for(let i=0;i<7;i++){
            const reads=[];
            const record=req=>{if(req.method()==='GET'&&req.url().startsWith(api+'/v1/posts/'+post))reads.push(req)};
            page.on('request',record);
            await tile.evaluate(el=>el.addEventListener('click',()=>{
              window.start=performance.now();
              window.visibleFrame=null;
              requestAnimationFrame(function frame(){
                const img=document.querySelector('.tm-detail-photo img');
                const rect=img?.getBoundingClientRect();
                if(img?.naturalWidth&&rect.width&&rect.height&&img.checkVisibility({opacityProperty:true,visibilityProperty:true})){
                  window.visibleFrame=Math.round(performance.now()-window.start);
                  return;
                }
                if(performance.now()-window.start<12000)requestAnimationFrame(frame);
              });
            },{once:true,capture:true}));
            await tile.click();
            const elapsed=await slide.evaluate(async img=>{await img.decode();return Math.round(performance.now()-window.start)});
            page.off('request',record);
            assert.equal(reads.length,1);
            const opening=await reads[0].response();
            assert.equal(opening.status(),200);
            assert.equal(opening.headers()['cache-control'],'private, no-store');
            assert.equal(opening.headers()['content-type'].split(';')[0],'application/vnd.tripmate.photo-opening+json');
            assert.equal((await opening.json()).photo.sha256,hash);
            const timing=reads[0].timing();
            const server=Number(opening.headers()['server-timing'].match(/app;dur=([0-9.]+)/)?.[1]);
            assert(Number.isFinite(server));
            const network=Math.round(timing.responseStart-server);
            await page.waitForFunction(()=>Number.isFinite(window.visibleFrame));
            const frame=await page.evaluate(()=>window.visibleFrame);
            const afterResponse=Math.round(frame-timing.responseEnd);
            measurements.push({elapsed,network,server,frame,afterResponse});
            console.log('RESTRICTED',elapsed,network,server,frame,afterResponse);
            await page.goBack();
            await tile.waitFor();
          }
          const median=k=>measurements.map(m=>m[k]).sort((a,b)=>a-b)[3];
          console.log('MEDIAN',median('elapsed'),median('network'),median('server'),median('frame'),median('afterResponse'));
          await call('/v1/profiles/'+tag+'/follow',{enabled:false},200,'PUT');
          await tile.click();
          await tile.waitFor({state:'detached'});
          assert.equal(await slide.count(),0);
          console.log('PASS restricted withdrawal');
        }finally{await browser.close()}
      }else if(warm&&process.argv.includes('--album-return')){
        const baseline=process.argv.includes('--baseline');
        const browser=await chromium.launch({channel:'msedge'});
        try{
          const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
          await viewer.signIn(page);
          await page.goto('/u/'+tag);
          const tile=page.locator('.tm-profile-story[href="/posts/'+post+'"] img');
          await tile.evaluate(img=>img.decode());
          const target=api+'/v1/posts/'+post+'/media/'+album[1];
          let files=0;
          let transfer;
          const isFile=r=>r.url()===target&&r.method()==='GET'&&!r.headers().accept?.includes('vnd.tripmate.photo-check');
          page.on('request',r=>{
            if(isFile(r)){files++;transfer=r}
          });
          await tile.click();
          const slide=page.locator('.tm-detail-photo img');
          await slide.evaluate(img=>img.decode());
          const next=page.locator('.tm-gallery-nav button').last();
          const advance=async()=>{
            const prior=await slide.getAttribute('src');
            await next.click();
            await page.waitForFunction(src=>{const img=document.querySelector('.tm-detail-photo img');return img&&img.src!==src&&img.naturalWidth>0},prior);
          };
          const idle=process.argv.includes('--album-idle');
          let expectedFiles=0;
          for(let i=0;i<(idle?4:6);i++){
            if(i&&idle){
              await page.goto('/u/'+tag);
              await tile.evaluate(img=>img.decode());
              await tile.click();
              await slide.evaluate(img=>img.decode());
            }else if(i)await advance();
            const networkState=()=>page.evaluate(()=>[navigator.connection?.effectiveType,navigator.connection?.saveData,navigator.onLine,document.visibilityState]);
            const before=idle?await networkState():[];
            if(idle)await page.waitForTimeout(3000);
            const prepared=idle&&files===i+1;
            if(idle){
              const after=await networkState();
              console.log('ALBUM network',i,before,after,files,prepared,await page.evaluate(()=>[!!document.querySelector('.tm-viewing'),document.querySelector('.tm-gallery-nav')?.textContent,performance.getEntriesByType('resource').filter(r=>r.name.includes('/media/')).length]));
              if(!baseline&&[before,after].every(([type,save,online,state])=>(!type||type==='4g')&&!save&&online&&state==='visible'))assert(prepared);
              assert.equal(files,baseline?i:i+Number(prepared));
              expectedFiles++;
            }
            const read=page.waitForResponse(r=>r.request().method()==='GET'&&r.url()===target&&
              (!prepared||r.request().headers().accept?.includes('vnd.tripmate.photo-check')));
            await page.evaluate(()=>{
              const btn=document.querySelector('.tm-gallery-nav button:last-child');
              const prior=document.querySelector('.tm-detail-photo img').src;
              window.albumFrame=null;
              btn.addEventListener('click',()=>{
                const start=performance.now();
                window.albumClick=performance.timeOrigin+start;
                window.albumDecode=new Promise(resolve=>{window.decoded=resolve});
                const changes=new MutationObserver(()=>{
                  const img=document.querySelector('.tm-detail-photo img');
                  if(!img||img.src===prior)return;
                  changes.disconnect();
                  const mounted=performance.now();
                  img.decode().then(()=>window.decoded({mount:Math.round(mounted-start),decode:Math.round(performance.now()-mounted)}),()=>window.decoded(null));
                });
                changes.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});
                requestAnimationFrame(function frame(){
                  const img=document.querySelector('.tm-detail-photo img');
                  if(img&&img.src!==prior&&img.naturalWidth>0){window.albumFrame=Math.round(performance.now()-start);return}
                  if(performance.now()-start<12000)requestAnimationFrame(frame);
                });
              },{once:true,capture:true});
            });
            await advance();
            const response=await read;
            await page.waitForFunction(()=>window.albumFrame!==null);
            const frame=await page.evaluate(()=>window.albumFrame);
            const bytes=(await response.body()).length;
            const network=Math.round(response.request().timing().responseEnd);
            const server=response.headers()['server-timing'];
            const [click,render]=await page.evaluate(async()=>[window.albumClick,await Promise.race([
              window.albumDecode,new Promise(resolve=>setTimeout(()=>resolve(null),1500)),
            ])]);
            const timing=transfer.timing();
            const photo={elapsed:Math.round(timing.responseEnd),endFromClick:Math.round(timing.startTime+timing.responseEnd-click),
              server:(await transfer.response())?.headers()['server-timing']};
            console.log('ALBUM',JSON.stringify({i,frame,bytes,network,server,render,photo}));
            assert.equal(response.status(),200);
            // A swipe may race the very first prefetch. Verify the actual
            // transfer separately even when the check overtakes the file.
            const file=await transfer.response();
            assert.equal(file.status(),200);
            assert(file.headers()['content-type'].includes('image/webp'));
            assert((await file.body()).length>1000);
            if(!idle&&!baseline)assert.equal(files,1);
            if(baseline||((idle?!prepared:i===0)&&isFile(response.request())))assert(bytes>1000);
            else assert(bytes<256&&response.headers()['content-type'].includes('vnd.tripmate.photo-check'));
          }
          if(idle)assert.equal(files,expectedFiles);
          await page.screenshot({path:'.local/launch/'+(idle?'idle-':'')+'album-stg-'+(baseline?'before':'after')+'.png'});
          const race=process.argv.includes('--race-album');
          let release;
          const verification=r=>r.request().method()==='GET'&&r.url()===target&&r.request().headers().accept?.includes('vnd.tripmate.photo-check');
          try{
            if(race){
              // Hold only a real, successful staging file response, never the
              // authorization checks. Revoke after a successful check on tap.
              await page.goto('/u/'+tag);
              await tile.evaluate(img=>img.decode());
              const gate=new Promise(resolve=>release=resolve);
              let received;
              const pending=new Promise(resolve=>received=resolve);
              await page.route(target,async route=>{
                if(!isFile(route.request()))return route.continue();
                const response=await route.fetch({maxRedirects:0});
                received(response.status());
                await gate;
                await route.fulfill({response});
              });
              await tile.click();
              await slide.evaluate(img=>img.decode());
              assert.equal(await Promise.race([pending,page.waitForTimeout(12000).then(()=>0)]),200);
              const check=page.waitForResponse(verification,{timeout:8000});
              await next.click();
              assert.equal((await check).status(),200);
              assert.equal(await slide.count(),0);
              await page.evaluate(()=>{
                window.racedPhoto=false;
                new MutationObserver(()=>{
                  if(document.querySelector('.tm-detail-photo img'))window.racedPhoto=true;
                }).observe(document.body,{childList:true,subtree:true});
              });
            }else await advance();
            bearer=owner.bearer;
            await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
            bearer=viewer.bearer;
            const refused=page.waitForResponse(r=>race?verification(r):r.request().method()==='GET'&&r.url()===target);
            if(race)release();
            else await next.click();
            assert.equal((await refused).status(),404);
            if(race){
              assert.equal(await page.evaluate(()=>window.racedPhoto),false);
              console.log('PASS album early grant rejected after block');
            }
          }finally{release?.()}
          await tile.waitFor({state:'detached'});
          assert.equal(await slide.count(),0);
          const deniedFile=await fetch(target,{headers:{authorization:'Bearer '+viewer.bearer,origin}});
          assert.equal(deniedFile.status,404);
          console.log('PASS album denied after block');
        }finally{await browser.close()}
      }else if(warm&&process.argv.includes('--chat-photo')){
        bearer=owner.bearer;
        const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
        const path='/v1/inbox/'+room;
        await call(path+'/messages',{operationId:key(),messageId:key(),text:'QA · Hội An',attachment:{type:'post',id:post}});
        bearer=viewer.bearer;
        await call(path+'/accept',{});
        const browser=await chromium.launch({channel:'msedge'});
        const baseline=process.argv.includes('--baseline');
        try{
          const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
          const errors=[],reads=[];
          page.on('pageerror',e=>errors.push(e.name));
          page.on('request',r=>{
            if(r.method()!=='GET')return;
            if(r.url()===api+link)reads.push(r.headers().accept?.includes('vnd.tripmate.post')?'check':'photo');
            if(r.url()===api+'/v1/posts/'+post+'/comments')reads.push('comments');
          });
          await viewer.signIn(page);
          await page.goto('/inbox/'+room);
          const tile=page.locator('.tm-chat-content a[data-kind=post]').first();
          const field=page.locator('.tm-chat-input textarea').first();
          await tile.waitFor();
          const draft='Đi tối thứ bảy nhé?';
          await field.fill(draft);
          if(!baseline)await tile.locator('img').evaluate(img=>img.decode());
          const preview=await tile.locator('img').count();
          if(process.argv.includes('--chat-return')){
            for(let i=0;i<3;i++){
              reads.length=0;
              await page.locator('.tm-inbox-info-popup:visible,.tm-inbox-info-toggle:visible').first().click();
              await page.locator('.tm-inbox-member[href="/u/'+tag+'"]:visible').first().click();
              await page.locator('.tm-profile-story[href="/posts/'+post+'"] img').evaluate(img=>img.decode());
              const profileReads=reads.splice(0);
              const history=page.waitForResponse(r=>r.url().startsWith(api+path+'/messages')&&r.request().method()==='GET'&&r.ok());
              const start=Date.now();
              await page.goBack();
              const response=await history;
              const headersMs=Date.now()-start;
              await tile.locator('img').evaluate(img=>img.decode());
              const elapsed=Date.now()-start;
              const server=response.headers()['server-timing'];
              assert.equal(await field.inputValue(),draft);
              console.log('CHATPHOTO return',JSON.stringify({profileReads,chatReads:reads,elapsed,headersMs,server}));
              if(!process.argv.includes('--measure-before'))assert.deepEqual([...profileReads,...reads],[]);
            }
          }
          const old=await field.elementHandle();
          reads.length=0;
          await tile.click();
          const modal=page.locator('.tm-dialog-post-detail');
          await modal.waitFor();
          if(!baseline)await modal.locator('.tm-detail-photo img').evaluate(img=>img.decode());
          else await modal.locator('textarea').waitFor();
          const photoMode=await modal.evaluate(el=>el.classList.contains('tm-viewing'));
          await page.keyboard.press('Escape');
          await modal.waitFor({state:'detached'});
          const back=new URL(page.url()).pathname==='/inbox/'+room;
          const retained=await old.evaluate(el=>el.isConnected&&el.value==='Đi tối thứ bảy nhé?');
          console.log('CHATPHOTO',JSON.stringify({preview,photoMode,back,retained,reads}));
          if(!baseline){
            assert(preview&&photoMode&&back&&retained);
            assert.deepEqual(reads,['check']);
            // A second view is still on the author's profile when access changes.
            const returning=process.argv.includes('--chat-return')?await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN'}):null;
            if(returning){
              await viewer.signIn(returning);
              await returning.goto('/inbox/'+room);
              await returning.locator('.tm-chat-content a[data-kind=post] img').first().evaluate(img=>img.decode());
              await returning.locator('.tm-inbox-info-popup:visible').click();
              await returning.locator('.tm-inbox-member[href="/u/'+tag+'"]:visible').first().click();
              await returning.locator('.tm-profile-story[href="/posts/'+post+'"] img').evaluate(img=>img.decode());
            }
            bearer=owner.bearer;
            await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
            bearer=viewer.bearer;
            const denied=page.waitForResponse(r=>r.request().method()==='GET'&&r.url()===api+link);
            await tile.click();
            assert.equal((await denied).status(),404);
            await tile.waitFor({state:'detached'});
            assert.equal(await modal.locator('img').count(),0);
            if(returning){
              await returning.evaluate(()=>{
                window.exposed=false;
                new MutationObserver(()=>{
                  if(document.querySelector('.tm-inbox .tm-chat-post-photo img'))window.exposed=true;
                }).observe(document.body,{subtree:true,childList:true});
              });
              const check=returning.waitForResponse(r=>r.request().method()==='GET'&&r.url().startsWith(api+path+'/messages'));
              await returning.goBack();
              const response=await check;
              if(response.ok())assert(!(await response.json()).items.some(row=>row.attachment?.previewId));
              else assert([403,404,410].includes(response.status()));
              await returning.waitForTimeout(500);
              assert.equal(await returning.evaluate(()=>window.exposed),false);
              console.log('PASS no cached chat preview on blocked return',response.status());
            }
            console.log('PASS chat media denial after block');
          }
          assert.deepEqual(errors,[]);
        }finally{await browser.close()}
      }else if(warm&&process.argv.includes('--saved-return')){
        bearer=owner.bearer;
        const guide=track('beta2Guides',(await call('/v1/guides',{operationId:key(),title:'QA · Một buổi sáng ở Hội An',destination:'Hội An',
          summary:'Bắt đầu từ phố cổ',tips:'Đi trước 7 giờ',itinerary:[{label:'Ngày đầu',placeIds:['hoi-an']}],visibility:'members'})).id,uid);
        bearer=viewer.bearer;
        await call('/v1/saved/post/'+post,{enabled:true},200,'PUT');
        await call('/v1/saved/guide/'+guide,{enabled:true},200,'PUT');
        const browser=await chromium.launch({channel:'msedge'});
        try{
          const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
          await viewer.signIn(page);
          const reads=[];
          page.on('request',req=>{
            if(req.method()!=='GET')return;
            if(req.url()===api+link)reads.push('media');
            if(req.url()===api+'/v1/posts/'+post)reads.push('post');
            if(req.url()===api+'/v1/guides/'+guide)reads.push('guide');
            if(req.url()===api+'/v1/saved')reads.push('list');
          });
          const photo=page.locator('.tm-saved-image-card[href="/posts/'+post+'"] img');
          const guideTile=page.locator('.tm-saved-image-card[href="/guides/'+guide+'?version=1"]');
          if(process.argv.includes('--cross-feed')){
            await page.goto('/saved');
            await photo.evaluate(img=>img.decode());
            for(let i=0;i<3;i++){
              reads.length=0;
              const start=Date.now();
              await page.locator('a.tm-nav-link[href^="/community"]:visible').first().click();
              const row=page.locator('.tm-feed [data-feed-id="'+post+'"] img[src^="blob:"]').first();
              await row.evaluate(img=>img.decode());
              const imageMs=Date.now()-start;
              await page.goBack();
              await photo.evaluate(img=>img.decode());
              console.log('SAVEDRETURN cross',JSON.stringify({i,reads,imageMs,roundTripMs:Date.now()-start}));
              if(!process.argv.includes('--baseline'))assert.deepEqual(reads,['list']);
            }
          }else for(let i=0;i<4;i++){
            const viaLink=!i && process.argv.includes('--saved-entry');
            if(i){
              await page.locator('a[href="/inbox"]:visible').first().click();
              await page.locator('.tm-inbox').waitFor();
            }
            reads.length=0;
            const start=Date.now();
            const milestones={};
            const stamp=(req,stage)=>{
              const name=req.url()===api+link?'media':req.url()===api+'/v1/saved'?'list':null;
              if(name&&req.method()==='GET')milestones[name+stage]=Date.now()-start;
            };
            const begin=req=>stamp(req,'Start'),end=req=>stamp(req,'End');
            page.on('request',begin);
            page.on('requestfinished',end);
            if(i)await page.goBack();
            else if(viaLink)await page.locator('a[href="/saved"]:visible').first().click();
            else await page.goto('/saved',{waitUntil:'domcontentloaded'});
            milestones.navigation=Date.now()-start;
            await page.waitForFunction(id=>document.querySelector('.tm-saved-image-card[href="/posts/'+id+'"] img')?.naturalWidth>0,post);
            milestones.frame=Date.now()-start;
            await photo.evaluate(img=>img.decode());
            const imageMs=Date.now()-start;
            page.off('request',begin);
            page.off('requestfinished',end);
            if(viaLink)milestones.source='in-app';
            if(!i&&!viaLink)milestones.startup=await page.evaluate(()=>{
              // Include transport boundaries only. Never log query strings or actor IDs.
              const nav=performance.getEntriesByType('navigation')[0];
              const result={document:[nav.responseStart,nav.responseEnd,nav.domContentLoadedEventEnd].map(Math.round),unload:[nav.unloadEventStart,nav.unloadEventEnd,nav.domInteractive].map(Math.round)};
              for(const entry of performance.getEntriesByType('resource')){
                const url=new URL(entry.name);
                const label=url.pathname==='/v1/account'?'account':
                  url.hostname==='identitytoolkit.googleapis.com'?'auth':
                  url.pathname.startsWith('/assets/Library-')?'library':
                  url.pathname.startsWith('/assets/index-')&&url.pathname.endsWith('.js')?'entry':null;
                if(label)result[label]=[entry.startTime,entry.responseEnd].map(Math.round);
              }
              return result;
            });
            console.log('SAVEDSTEPS',i,JSON.stringify(milestones));
            await guideTile.waitFor();
            console.log('SAVEDRETURN',JSON.stringify({i,reads,imageMs,readyMs:Date.now()-start}));
            if(!process.argv.includes('--baseline')){
              // The signed-in feed may already have delivered this exact public photo.
              assert.deepEqual(reads,i || (viaLink&&!reads.includes('media'))?['list']:['list','media']);
            }
          }
          if(process.argv.includes('--library-actions')){
            const card=page.locator('.tm-saved-image-card[href="/posts/'+post+'"]');
            const modal=page.locator('.tm-dialog-post-detail');
            reads.length=0;
            await photo.click();
            await modal.locator('.tm-view-toggle').click();
            const committed=page.waitForResponse(r=>r.request().method()==='PUT'&&r.url()===api+'/v1/saved/post/'+post);
            await modal.locator('button[aria-label="Bỏ lưu"]').click();
            await page.keyboard.press('Escape');
            assert.equal((await committed).status(),200);
            await modal.waitFor({state:'hidden'});
            await card.waitFor({state:'detached'});
            await guideTile.waitFor();
            assert(!reads.includes('list'));
            console.log('SAVEDREMOVE',JSON.stringify({reads}));
            await call('/v1/saved/post/'+post,{enabled:true},200,'PUT');
            await page.reload();
            await photo.evaluate(img=>img.decode());
            await guideTile.waitFor();
          }
          if(process.argv.includes('--saved-filter')){
            const search=page.locator('.tm-search-field input[type="search"]:visible').first();
            for(const revoke of [false,true]){
              await search.fill('no-match-'+key());
              await photo.waitFor({state:'detached'});
              if(revoke){
                bearer=owner.bearer;
                await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
                bearer=viewer.bearer;
              }
              reads.length=0;
              const response=page.waitForResponse(r=>r.request().method()==='GET'&&r.url()===api+link);
              const started=Date.now();
              await search.fill('');
              const status=(await response).status();
              if(revoke){
                assert([403,404,410].includes(status));
                await page.locator('.tm-saved-tombstone[href="/posts/'+post+'"]').waitFor();
                assert.equal(await photo.count(),0);
              }else{
                assert.equal(status,200);
                await photo.evaluate(img=>img.decode());
              }
              assert.deepEqual(reads,['media']);
              console.log('SAVEDFILTER',JSON.stringify({revoke,status,reads,elapsed:Date.now()-started}));
            }
          }
          await page.locator('a[href="/inbox"]:visible').first().click();
          await page.locator('.tm-inbox').waitFor();
          bearer=owner.bearer;
          if(!process.argv.includes('--saved-filter')) await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
          bearer=viewer.bearer;
          const check=page.waitForResponse(r=>r.request().method()==='GET'&&r.url()===api+'/v1/saved');
          reads.length=0;
          await page.goBack();
          const tombstones=(await (await check).json()).items;
          assert.equal(tombstones.length,2);
          assert(tombstones.every(row=>!row.available&&Object.keys(row).every(k=>['kind','id','collectionId','available'].includes(k))));
          await page.waitForTimeout(400);
          assert.deepEqual(reads,['list']);
          assert.equal(await photo.count()+await guideTile.count(),0);
          console.log('PASS both saved previews revoked');
        }finally{await browser.close()}
      }else if(warm&&process.argv.includes('--tiles')){
        bearer=viewer.bearer;
        await call('/v1/saved/post/'+post,{enabled:true},200,'PUT');
        const browser=await chromium.launch({channel:'msedge'});
        try{
          const pages=[];
          const detail='/v1/posts/'+post;
          for(const [source,path,style] of [['profile','/u/'+tag,'.tm-profile-story'],['saved','/saved','.tm-saved-image-card']]){
            const page=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',colorScheme:'dark'});
            await viewer.signIn(page);
            await page.goto(path);
            const tile=page.locator(style+'[href="/posts/'+post+'"] img');
            await tile.evaluate(img=>img.decode());
            const modal=page.locator('.tm-dialog-post-detail');
            const requests=[];
            page.on('request',req=>{
              if(req.method()!=='GET')return;
              if(req.url()===api+link)requests.push(req.headers().accept?.includes('vnd.tripmate.post')?'authorized':'bytes');
              if(req.url()===api+detail)requests.push('detail');
              if(req.url()===api+detail+'/comments')requests.push('comments');
            });
            for(let i=0;i<3;i++){
              requests.length=0;
              await page.evaluate(()=>window.addEventListener('click',()=>{
                const start=performance.now();
                window.photoFrame=null;
                function check(){
                  const el=document.querySelector('.tm-dialog-post-detail .tm-detail-photo img');
                  if(el?.naturalWidth&&el.checkVisibility({opacityProperty:true,visibilityProperty:true})){
                    window.photoFrame=Math.round(performance.now()-start);return;
                  }
                  requestAnimationFrame(check);
                }
                requestAnimationFrame(check);
              },{once:true,capture:true}));
              await tile.click();
              await modal.waitFor();
              const photoMode=await modal.evaluate(el=>el.classList.contains('tm-viewing'));
              if(photoMode)await page.waitForFunction(()=>window.photoFrame>0,null,{timeout:5000});
              const frame=await page.evaluate(()=>window.photoFrame);
              console.log('TILE',JSON.stringify({source,i,photoMode,frame,requests}));
              if(!process.argv.includes('--baseline')){
                assert(photoMode&&frame>0);
                assert.deepEqual(requests,['authorized']);
              }
              await page.keyboard.press('Escape');
              await modal.waitFor({state:'detached'});
              await tile.evaluate(img=>img.decode());
            }
            pages.push({page,tile,modal});
          }
          bearer=owner.bearer;
          await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
          bearer=viewer.bearer;
          for(const {page,tile,modal} of pages){
            await page.bringToFront();
            const refused=page.waitForResponse(r=>r.request().method()==='GET'&&[api+link,api+detail].includes(r.url()));
            await tile.click();
            assert.equal((await refused).status(),404);
            await tile.waitFor({state:'detached'});
            assert.equal(await modal.locator('img').count(),0);
          }
          console.log('PASS denied both tiles after block');
        }finally{await browser.close()}
      }else if(warm){
        const browser=await chromium.launch({channel:'msedge'});
        try {
          const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:900},locale:'vi-VN'});
          let reads=0;
          const representation='application/vnd.tripmate.post+json';
          const detailRequest=req=>req.method()==='GET' && (req.url()===api+'/v1/posts/'+post ||
            (req.url()===api+link && req.headers().accept===representation));
          page.on('request',req=>{if(req.url()===api+link&&req.method()==='GET'&&!detailRequest(req))reads++});
          await viewer.signIn(page);
          const article=page.locator('article.tm-post').filter({hasText:'QA · Kiểm tra ảnh tạm thời'});
          const photo=article.locator('.tm-photo-story img').first();
          let secondReads=0;
          page.on('request',req=>{
            if(album[1]&&req.url()===api+'/v1/posts/'+post+'/media/'+album[1]&&req.method()==='GET'&&req.headers().accept!==representation)secondReads++;
          });
          if(process.argv.includes('--flight')){
            // Hold only our own QA image until the second reader has mounted.
            // The original GET still goes to staging with normal authorization.
            let release;
            const gate=new Promise(resolve=>{release=resolve});
            await page.route(api+link,async route=>{
              await gate;
              await route.continue();
            });
            const source=page.waitForRequest(req=>req.url()===api+link&&req.method()==='GET');
            try{
              await page.goto('/community',{waitUntil:'domcontentloaded'});
              await source;
              await article.locator('.tm-photo-story a').first().click();
              await page.locator('.tm-dialog-post-detail .tm-detail-photo').waitFor();
              assert.equal(await page.locator('.tm-detail-photo img').count(),0);
            }finally{release()}
            await page.locator('.tm-detail-photo img').evaluate(img=>img.decode());
            assert.equal(reads,1);
            await page.keyboard.press('Escape');
            await page.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
            await page.unroute(api+link);
            console.log('PASS one authenticated media GET across feed and detail during pending download');
          }else if(process.argv.includes('--signed-entry')){
            // Same navigation and QA session as --media --warm. Do not
            // fetch an additional feed or log any API URLs or identities.
            await page.addInitScript(observeFeedFrame,'signed');
            await page.goto('/community');
            await page.waitForFunction(()=>window.feedTiming?.post&&window.feedTiming.photo,null,{timeout:25000});
            const timing=await page.evaluate(signedFeedStages,{origin:api});
            console.log('SIGNED entry',JSON.stringify(timing));
            assert(timing.combinedRequested);
            assert.deepEqual(timing.counts,[1,0,1]);
            assert(timing.post>=timing.account[1]&&timing.photo>=timing.post);
            assert(timing.photo>=timing.media[1]);
          }else await page.goto('/community');
          await photo.waitFor();
          await photo.evaluate(img=>img.decode());
          assert(reads>0,'Expected an authenticated image request on the feed');
          const initial=reads;
          if(process.argv.includes('--sections')){
            bearer=owner.bearer;
            const room=track('beta2Threads',(await call('/v1/inbox',{handle:viewer.tag})).id,uid,'startedBy');
            const path='/v1/inbox/'+room;
            await call(path+'/messages',{operationId:key(),messageId:key(),text:'QA navigation',attachment:null});
            bearer=viewer.bearer;
            await call(path+'/accept',{});
            const records=[];
            page.on('response', response=>{
              const request=response.request();
              if(request.method()!=='GET'||!response.url().startsWith(api+'/v1/'))return;
              const kind=new URL(response.url()).pathname.slice(4).split('/')[0];
              const start=request.timing().startTime;
              const server=Number(response.headers()['server-timing']?.match(/app;dur=([0-9.]+)/)?.[1]);
              records.push({kind,start,headers:Date.now(),server});
            });
            await page.evaluate(()=>{
              performance.setResourceTimingBufferSize(2000);
              document.addEventListener('click',event=>{
                if(event.target.closest('a.tm-nav-link'))performance.mark('section-click');
              },true);
            });
            const traceSection=async name=>console.log('click',name,JSON.stringify(await page.evaluate(()=>{
              const t=performance.getEntriesByName('section-click').at(-1).startTime;
              return performance.getEntriesByType('resource').flatMap(r=>{
                const path=new URL(r.name).pathname;
                const chunk=path.match(/[/]assets[/]([a-zA-Z]+)-.+[.]js$/)?.[1];
                const api=path.match(/^[/]v1[/]([a-z-]+)/)?.[1];
                if(!chunk&&(!api||r.startTime<t))return [];
                return [{kind:chunk||api,start:Math.round(r.startTime-t),end:Math.round(r.responseEnd-t)}];
              });
            })));
            const go=async name=>{
              const start=Date.now();
              await page.locator('a.tm-nav-link[href^="/'+name+'"]:visible').first().click();
              await page.waitForURL(url=>url.pathname.split('/')[1]===name);
              return start;
            };
            const draft=page.locator('.tm-chat-composer textarea');
            const bubble=page.locator('.tm-chat-bubble').filter({hasText:'QA navigation'});
            const opening=process.argv.includes('--opening');
            const requests=[];
            page.on('request',req=>{
              if(req.method()==='GET'&&req.url().startsWith(api+'/v1/inbox'))requests.push(new URL(req.url()));
            });
            const firstStart=await go('inbox');
            await bubble.waitFor();
            console.log('first visible bubble ms',Date.now()-firstStart);
            if(opening){
              assert.equal(requests.filter(url=>url.searchParams.get('openFirst')==='1').length,1);
              assert.equal(requests.filter(url=>url.pathname.endsWith('/messages')).length,0);
              console.log('PASS desktop first bubble without a second history request');
            }
            await traceSection('inbox-first');
            await draft.fill('QA draft');
            for(const name of ['community','inbox','saved','explore','today','trips','profile','community','inbox','community']){
              const endpoint={saved:'saved',explore:'guides',today:'trips',trips:'trips',profile:'account'}[name];
              const result=endpoint && page.waitForResponse(r=>r.request().method()==='GET' &&
                r.url().split('?')[0]===api+'/v1/'+endpoint);
              const start=await go(name);
              if(name==='community')await photo.evaluate(img=>img.decode());
              else if(name==='inbox'){
                await bubble.waitFor();
                assert.equal(await draft.inputValue(),'QA draft');
              }else{
                await page.locator('main h1:visible,main h2:visible').first().waitFor();
                const response=await result;
                assert.equal(response.status(),200);
                await response.json();
              }
              console.log('section',name,Date.now()-start,'ms','extra media',reads-initial);
              await traceSection(name);
              console.log('timings',name,JSON.stringify(records.filter(row=>row.start>=start).map(row=>({
                kind:row.kind,dispatch:Math.round(row.start-start),headers:Math.round(row.headers-row.start),server:row.server
              }))));
            }
            assert.equal(reads,initial);
            console.log('PASS section switches and unsent draft');
            if(opening){
              const mobile=await browser.newPage({baseURL:origin,viewport:{width:390,height:844},locale:'vi-VN',hasTouch:true});
              try{
                await viewer.signIn(mobile);
                const reads=[];
                mobile.on('request',req=>{
                  if(req.method()==='GET'&&req.url().startsWith(api+'/v1/inbox'))reads.push(new URL(req.url()));
                });
                await mobile.goto('/inbox',{waitUntil:'domcontentloaded'});
                const link=mobile.locator('.tm-thread-link').first();
                await link.waitFor();
                assert(!reads.some(url=>url.searchParams.has('openFirst')||url.pathname.endsWith('/messages')));
                await link.click();
                await mobile.locator('.tm-chat-bubble').filter({hasText:'QA navigation'}).waitFor();
                assert.equal(reads.filter(url=>url.pathname.endsWith('/messages')).length,1);
                console.log('PASS mobile loads history only after explicit selection');
              }finally{await mobile.close()}
            }
            if(process.argv.includes('--history')){
              const send=async text=>{
                bearer=owner.bearer;
                try{await call(path+'/messages',{operationId:key(),messageId:key(),text,attachment:null})}
                finally{bearer=viewer.bearer}
              };
              for(const stop of ['An Bàng','Cẩm Thanh','Chùa Cầu','Sông Hoài']){
                await send('QA · '+stop+' '+('Hẹn cả nhóm ở đầu đường, nhớ mang theo nước và áo mưa. '.repeat(21)));
              }
              await go('inbox');
              const mark=page.locator('.tm-chat-bubble').filter({hasText:'QA · Cẩm Thanh'});
              const offset=()=>mark.evaluate(el=>el.getBoundingClientRect().top-el.parentElement.getBoundingClientRect().top);
              await mark.evaluate(el=>el.parentElement.scrollTop+=el.getBoundingClientRect().top-el.parentElement.getBoundingClientRect().top-60);
              const before=await offset();
              assert(Math.abs(before-60)<3);
              await go('community');
              await photo.evaluate(img=>img.decode());
              await send('QA · Đã tới nơi');
              await go('inbox');
              const catchup=page.locator('.tm-chat-catchup');
              await catchup.waitFor();
              const after=await offset();
              console.log('history offset',before,after);
              assert(Math.abs(after-before)<3);
              assert.equal(await draft.inputValue(),'QA draft');
              await catchup.click();
              await page.waitForFunction(()=>{const log=document.querySelector('.tm-chat-list');return log && log.scrollHeight-log.clientHeight-log.scrollTop<3});
              await go('community');
              await photo.evaluate(img=>img.decode());
              assert.equal(reads,initial);
              console.log('PASS reading position, latest message and draft after remote send');
            }
          }
          const modal=page.locator('.tm-dialog-post-detail');
          const network=await page.context().newCDPSession(page);
          await network.send('Network.enable');
          const measureRoute=process.argv.includes('--route-cost');
          const observed=[];
          if(measureRoute){
            page.on('requestfailed',req=>{if(detailRequest(req))console.log('Post transport failure',req.failure()?.errorText)});
            page.on('pageerror',e=>console.log('Page failure',e.name));
          }
          let preflights=0;
          const fresh=new Set();
          network.on('Network.responseReceived',({type,response})=>{
            if(measureRoute&&response.status===200&&[api+'/api/health',api+'/v1/posts/'+post,api+link].includes(response.url)){
              const {timing:t,connectionReused:reuse,protocol}=response;
              const get=name=>Object.entries(response.headers).find(([key])=>key.toLowerCase()===name)?.[1]??'';
              const hop=get('x-vercel-id').split('::').slice(0,-1).filter(x=>/^[a-z]{3}\d$/.test(x)).join('/');
              const server=get('server-timing');
              const duration=name=>Number(server.match(new RegExp('(?:^|, *)'+name+';dur=([0-9.]+)'))?.[1]??NaN);
              observed.push({kind:response.url.endsWith('/api/health')?'health':'post',hop,reuse,protocol,
                connect:Math.max(0,Math.round(t.connectEnd-t.connectStart)),send:Math.round(t.sendEnd),
                wait:Math.round(t.receiveHeadersStart-t.sendEnd),app:duration('app'),auth:duration('auth'),docs:duration('docs')});
            }
            if(type==='Preflight'&&[api+'/v1/posts/'+post,api+link].includes(response.url))preflights++;
          });
          const attempts=process.argv.includes('--frames')?10:4;
          for(let i=0;i<attempts;i++){
            await photo.evaluate(img=>img.addEventListener('click',()=>{
              const start=performance.now();
              window.timing=null;
              window.decoded=null;
              const observer=new MutationObserver(()=>{
                const image=document.querySelector('.tm-detail-photo img');
                if(!image?.currentSrc&&!image?.src)return;
                observer.disconnect();
                const at=performance.now();
                image.decode().then(()=>{window.decoded={mounted:Math.round(at-start),decodeWait:Math.round(performance.now()-at)}});
              });
              observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
              function frame(){
                const image=document.querySelector('.tm-detail-photo img');
                if(!image?.naturalWidth||Number(getComputedStyle(image.closest('dialog')).opacity)<.95)return requestAnimationFrame(frame);
                window.timing=Math.round(performance.now()-start);
              }
              requestAnimationFrame(frame);
            },{once:true}));
            const response=page.waitForResponse(r=>detailRequest(r.request()));
            await photo.click();
            if(measureRoute)console.log('Opening',i,await modal.count(),await page.evaluate(()=>location.pathname.startsWith('/posts/')));
            const received=await response;
            assert.equal(received.headers()['cache-control'],'private, no-store');
            assert(received.headers()['x-request-id']);
            if(process.argv.includes('--negotiated')){
              assert.equal(received.url(),api+link);
              assert.equal(received.headers()['content-type'].split(';')[0],representation);
            }
            fresh.add(received.headers()['x-request-id']);
            const request=received.request();
            await page.waitForFunction(()=>window.timing>0 && window.decoded);
            const timing=request.timing();
            console.log('warm preview ms',await page.evaluate(()=>window.timing),'post HTTP ms',Math.round(timing.responseEnd),'server',received.headers()['server-timing'],'extra media',reads-initial);
            console.log('FRAME',i,JSON.stringify(await page.evaluate(()=>window.decoded)));
            assert.equal(reads,initial);
            if(measureRoute){
              // Follow each post with an unauthenticated control on the same host.
              // Log only durations and region codes, never URLs, headers or identifiers.
              await page.evaluate(async url=>{await fetch(url,{credentials:'omit',mode:'no-cors',cache:'no-store'});},api+'/api/health');
              for(let poll=0;observed.length<2&&poll<50;poll++)await page.waitForTimeout(20);
              const [detail,control]=observed.splice(0);
              assert.equal(detail?.kind,'post');
              assert.equal(control?.kind,'health');
              assert(Number.isFinite(detail.app));
              console.log('ROUTE',JSON.stringify({i,detail,control,visible:await page.evaluate(()=>window.timing),http:Math.round(timing.responseEnd)}));
            }
            if(i<attempts-1){await page.keyboard.press('Escape');await modal.waitFor({state:'detached'});}
          }
          assert.equal(fresh.size,attempts);
          if(process.argv.includes('--negotiated'))assert.equal(preflights,0);
          console.log('Fresh detail responses',fresh.size,'preflights',preflights);
          await modal.locator('.tm-view-toggle').click();
          await modal.locator('textarea').fill('Bản nháp QA');
          await page.evaluate(()=>{window.originalImage=document.querySelector('.tm-detail-photo img')});
          for(const [button,suffix,confirmed] of [
            [modal.locator('.tm-post-follow'),'/profiles/'+owner.tag+'/follow','Bỏ theo dõi'],
            [modal.locator('.tm-heart'),'/posts/'+post+'/heart','Bỏ thích'],
            [modal.getByRole('button',{name:'Lưu bài viết'}),'/saved/post/'+post,'Bỏ lưu'],
          ]){
            const mutation=page.waitForResponse(r=>r.url()===api+'/v1'+suffix&&r.request().method()==='PUT');
            await button.click();
            const response=await mutation;
            assert(response.ok());
            await response.finished();
            await modal.getByRole('button',{name:confirmed,exact:true}).waitFor();
            await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
            assert(await page.evaluate(()=>window.originalImage===document.querySelector('.tm-detail-photo img')&&window.originalImage.naturalWidth>0));
            assert.equal(await modal.locator('textarea').inputValue(),'Bản nháp QA');
            assert.equal(reads,initial);
          }
          await modal.getByRole('button',{name:'Bỏ lưu',exact:true}).waitFor();
          assert.equal(await modal.locator('.tm-heart').getAttribute('aria-pressed'),'true');
          await modal.getByRole('button',{name:'Bỏ theo dõi',exact:true}).waitFor();
          console.log('PASS mounted image, draft and no extra media after Follow, Like and Save');
          if(process.argv.includes('--discussion')){
            const {checkDiscussion}=await import('./check-live-discussion.mjs');
            await checkDiscussion(page,modal,api+'/v1/posts/'+post+'/comments');
            assert.equal(reads,initial);
          }
          if(process.argv.includes('--thread-return')){
            const pendingReply=await modal.locator('textarea').inputValue();
            assert(pendingReply.length);
            await modal.locator('.tm-gallery-nav button').last().click();
            const gallery=modal.locator('.tm-gallery-nav span');
            assert.equal(await gallery.textContent(),'2 / 2');
            const fullPhoto=modal.locator('.tm-detail-photo img');
            await fullPhoto.evaluate(img=>img.decode());
            assert.equal(secondReads,1);
            const expectedWidth=await fullPhoto.evaluate(img=>img.naturalWidth);
            assert.notEqual(expectedWidth,await photo.evaluate(img=>img.naturalWidth));
            await modal.locator('.tm-post-identity a').first().click();
            await page.waitForURL('**/u/'+owner.tag);
            await page.locator('a[href="/inbox"]:visible').first().click();
            await page.waitForURL('**/inbox');
            await page.goBack();await page.waitForURL('**/u/'+owner.tag);
            const measureThread=process.argv.includes('--thread-cost');
            const replyRead=measureThread?page.waitForResponse(r=>r.request().method()==='GET'&&r.url()===api+'/v1/posts/'+post+'/comments'):null;
            const resumeStart=Date.now();
            const freshRead=page.waitForResponse(r=>detailRequest(r.request()));
            await page.goBack();await page.waitForURL('**/posts/'+post);
            assert.equal((await freshRead).status(),200);
            await modal.locator('textarea').waitFor();
            assert.equal(await modal.locator('textarea').inputValue(),pendingReply);
            assert.equal(await gallery.textContent(),'2 / 2');
            await fullPhoto.evaluate(img=>img.decode());
            assert.equal(await fullPhoto.evaluate(img=>img.naturalWidth),expectedWidth);
            await photo.evaluate(img=>img.decode());
            assert.equal(reads,initial);
            assert.equal(secondReads,1);
            if(replyRead){
              const reply=await replyRead;
              assert.equal(reply.status(),200);
              await modal.locator('[data-reply-id]').first().waitFor({state:'attached'});
              const detail=(await freshRead).request().timing();
              const discussion=reply.request().timing();
              console.log('THREAD',JSON.stringify({elapsed:Date.now()-resumeStart,post:Math.round(detail.responseEnd),
                comments:Math.round(discussion.responseEnd),gap:Math.round(discussion.startTime-detail.startTime)}));
            }
            console.log('PASS author to inbox and Back, fresh post authorization, photo 2 of 2 and reply draft, no additional image requests');
            if(process.argv.includes('--place-loop')){
              const button=name=>page.getByRole('button',{name,exact:true});
              await modal.locator('.tm-post-stop a[href="/places/hoi-an"]').first().click();
              await page.waitForURL('**/places/hoi-an');
              await button('Thêm vào chuyến đi').click();
              await page.getByText('Tạo chuyến đi với địa điểm này',{exact:true}).click();
              await page.waitForURL('**/trips/new');
              await page.locator('input[name=startDate]').fill('2027-02-10');
              await page.locator('input[name=endDate]').fill('2027-02-14');
              const created=page.waitForResponse(r=>r.url()===api+'/v1/trips'&&r.request().method()==='POST');
              await button('Tạo chuyến đi').click();
              const response=await created;
              assert(response.ok());
              const tripId=track('beta2Trips',(await response.json()).id,viewer.uid);
              await page.waitForURL('**/trips/'+tripId+'/planner**');
              await button('Quay lại địa điểm').click();
              await page.waitForURL('**/places/hoi-an');
              await button('Quay lại bài viết').click();
              await page.waitForURL('**/posts/'+post);
              await modal.locator('textarea').waitFor();
              assert.equal(await modal.locator('textarea').inputValue(),pendingReply);
              assert.equal(await gallery.textContent(),'2 / 2');
              await fullPhoto.evaluate(img=>img.decode());
              await photo.evaluate(img=>img.decode());
              assert.equal(reads,initial);
              assert.equal(secondReads,1);
              console.log('PASS place to new five-day trip and back to original place, album and draft without additional media reads');
            }
          }
          await page.keyboard.press('Escape');
          await modal.waitFor({state:'detached'});
          bearer=owner.bearer;
          await call('/v1/profiles/'+viewer.tag+'/block',{enabled:true},200,'PUT');
          if(process.argv.includes('--quick-return')){
            let release;
            const ready=new Promise(resolve=>{release=resolve});
            await page.route(api+'/v1/posts/'+post+'**',async route=>{
              if(!detailRequest(route.request()))return route.continue();
              await ready;
              await route.continue();
            });
            const sent=page.waitForRequest(detailRequest);
            const reply=page.waitForResponse(r=>detailRequest(r.request()));
            try {
              await photo.click();
              await sent;
              await modal.waitFor();
              await page.keyboard.press('Escape');
              await modal.waitFor({state:'detached'});
              await article.locator('img').first().waitFor({state:'hidden'});
              assert.equal(await article.getAttribute('aria-busy'),'true');
            } finally {release()}
            assert.equal((await reply).status(),404);
            await article.waitFor({state:'detached'});
            assert.equal(reads,initial);
            console.log('PASS quick return before real block response, shielded source then removed, zero extra photo reads');
          } else {
          const refused=page.waitForResponse(r=>detailRequest(r.request()));
          await photo.click();
          assert.equal((await refused).status(),404);
          await photo.waitFor({state:'detached'});
          assert.equal(await modal.locator('img').count(),0);
          assert.equal(reads,initial);
          }
          bearer=viewer.bearer;
          console.log('PASS fresh denial after author block on the same URL');
        } finally {await browser.close()}
      }else await call(link,undefined,404);
      await call(asset,undefined,404,'DELETE');
      console.log('PASS real signed WebP, CORS, retry, checksum, ownership');
    } finally {
      bearer=owner.bearer;
      if(post)await call('/v1/posts/'+post,undefined,200,'DELETE');
      for(const id of album)await call('/v1/media/'+id,undefined,200,'DELETE');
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
  await call('/v1/invites/'+oldInvite+'/cancel',{});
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
  bearer=owner.bearer;
  const groupId=track('beta2Threads',(await call('/v1/inbox',{tripId:trip})).id,uid,'startedBy');
  const group='/v1/inbox/'+groupId;
  const memberPath=group+'/members/'+reader.tag;
  await call(memberPath,{enabled:true},200,'PUT');
  const board='/v1/community?groupId='+groupId;
  assert.equal((await call(board)).items.length,0);
  const draft={operationId:key(),kind:'status',visibility:'private',groupId,body:'Cùng @'+reader.tag,placeIds:[],mediaIds:[],guideId:null};
  const grouped=track('beta2Posts',(await call('/v1/community',draft)).id,uid,'uid');
  const detail='/v1/posts/'+grouped;
  assert.equal((await call('/v1/community',draft)).id,grouped);
  await call(thread+'/messages',{operationId:key(),messageId:key(),text:'',attachment:{type:'post',id:grouped}});
  bearer=reader.bearer;
  const mentions=async()=> (await call('/v1/notifications?mode=all')).items.filter(n=>n.type==='mention');
  const tagged=await mentions();
  assert.equal(tagged.length,1);
  assert.equal(tagged[0].href,'/posts/'+grouped);
  assert.equal((await call(board)).items[0].id,grouped);
  assert.equal((await attachment()).href,'/posts/'+grouped);
  for(const enabled of [true,true,false]){
    const state=await call(detail+'/heart',{enabled},200,'PUT');
    assert.deepEqual(state,{heartCount:enabled?1:0,hearted:enabled});
  }
  bearer=owner.bearer;
  await call(memberPath,{enabled:false},200,'PUT');
  bearer=reader.bearer;
  await call(detail,undefined,404);
  await call(detail+'/heart',{enabled:true},404,'PUT');
  await call('/v1/community',{...draft,operationId:key()},404);
  assert.equal((await attachment()).available,false);
  assert.equal((await mentions())[0].href,null);
  console.log('PASS group publish, mention deduplication, heart retry, post forwarding and revocation');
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
  async function clean(fn, account) {
    try {await fn();}
    catch(e) {
      console.error('Staging cleanup incomplete',e.code||e.name);
      process.exitCode=1;
      if(account){
        try {
          await auth('update',{localId:account,disableUser:true});
          console.log('Disabled isolated staging identity pending cleanup');
        }catch{console.error('Failed to disable isolated staging identity')}
      }
    }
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
  },uid);
}
