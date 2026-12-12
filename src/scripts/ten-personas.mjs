// This test runs only in the isolated Spark staging project. It never sends mail.
// The Firebase action-link test does not attest Resend delivery or real OTP entry.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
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
const docRoot=base+'/databases/(default)/documents/';
const db=(path,method='GET',body)=>admin('firestore',docRoot+path,method,body);
const scenarios = [
 ['An','Tổ chức','Mình hẹn nhau lúc 6 giờ ở Hội An để tránh nắng nhé.','Mình đã ghim lịch nhóm. Ai đến muộn cứ nhắn nhé.'],
 ['Bình','Sửa lịch','Mình muốn dành thêm nửa giờ để đi bộ ven sông.','Mình dời giờ đi bộ sang 6 giờ rưỡi rồi.'],
 ['Chi','Ghi chi phí','Mình ghi tiền ăn sáng riêng để dễ đối soát cuối ngày.','Tiền ăn sáng mình tự thanh toán nhé.'],
 ['Duy','Chỉ xem','Mình đi lần đầu, có thể xem lịch trình trước được không?','Đã thấy lịch. Mình đi theo nhóm.'],
 ['Hà','Chụp ảnh','Đèn lồng buổi tối đẹp hơn khi đứng ở đầu phố.','Mình mang máy ảnh, hẹn cả nhóm sau bữa tối.'],
 ['Khôi','Lưu địa điểm','Mình lưu phố cổ để cuối tuần lên lịch cùng gia đình.','Đã lưu địa điểm. Có ai muốn đi bộ cùng mình?'],
 ['Lan','Viết cẩm nang','Một ngày ở Hội An nên bắt đầu từ khi phố còn vắng.','Mình gửi cẩm nang đi bộ buổi sớm.'],
 ['Minh','Sao chép lịch','Mình thử tách lịch riêng để đưa bố mẹ đi chậm hơn.','Mình đã tạo lịch khác cho cả nhà.'],
 ['Nga','Thảo luận','Hẹn ở đâu cho dễ tìm nếu trời mưa mọi người nhỉ?','Nếu mưa mình sẽ đợi dưới mái hiên.'],
 ['Phúc','Quyền riêng tư','Mình chỉ muốn chia sẻ ảnh với những người mình biết.','Mình phải về sớm, mọi người cứ đi tiếp nhé.']
];
const run=key().slice(0,10), folder='.local/launch/ten-'+run;
await mkdir(folder,{recursive:true});
const events=[], issues=[], timing=Date.now();
const cleanups=[], actors=[], resources=[];
const pause=ms=>new Promise(done=>setTimeout(done,ms));
const sha=b=>createHash('sha256').update(b).digest('hex');
const log=(name,details={})=>{events.push({ms:Date.now()-timing,name,...details});console.log(name,JSON.stringify(details))};
const record=async()=>writeFile(folder+'/run.json',JSON.stringify({id,run,scenarios:scenarios.map(([name,role])=>({name,role})),events,issues},null,2));
const journal=async()=>writeFile(folder+'/cleanup.json',JSON.stringify({id,run,actors:actors.map(({uid,tag})=>({uid,tag})),resources},null,2));
async function keep(group,doc,a,field='ownerUid'){
 assert(/^[\w-]+$/.test(doc) && doc.length>4);
 resources.push({path:group+'/'+doc,uid:a.uid,field});await journal();return doc;
}
async function retry(f,limit=3){
 for(let i=1;;i++)try{return await f()}catch(e){
   if(i>=limit || !['TypeError','TimeoutError'].includes(e.name) && !/admin (undefined|5\d\d)/.test(e.message))throw e;
   log('network-retry',{attempt:i,code:e.cause?.code||e.name});await pause(i*800);
 }
}
async function req(a,path,body,status=200,method=body?'POST':'GET'){
 const start=performance.now(), label=path.replace(/[\w-]{18,}/g,':id').replace(/(profiles|members)\/[^/]+/g,'$1/:who');
 const r=await retry(()=>fetch(api+'/v1/'+path,{method,headers:{origin,authorization:'Bearer '+a.token,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)}),body && !body.operationId && method==='POST'?1:3);
 const j=await r.json();
 log('api',{actor:a.n,path:label,method,status:r.status,expected:status,elapsed:Math.round(performance.now()-start),code:j.code,request:r.headers.get('x-request-id')});
 assert.equal(r.status,status);return j;
}
async function onboard(i){
 const tag='qa'+run+i;
 const email=tag+'@example.test',password=randomBytes(26).toString('hex')+'Q2!';
 const first=await client('signUp',{email,password,returnSecureToken:true});
 const a={n:i+1,uid:first.localId,tag,token:first.idToken,email,password};assert(a.uid && first.email===email);
 actors.push(a);await journal();
 const link=new URL((await retry(()=>auth('sendOobCode',{requestType:'VERIFY_EMAIL',email,returnOobLink:true}))).oobLink);
 assert(link.hostname===sdk.authDomain && link.searchParams.get('mode')==='verifyEmail');
 const confirmed=await client('update',{oobCode:link.searchParams.get('oobCode')});
 assert(confirmed.localId===a.uid && confirmed.emailVerified);
 a.token=(await retry(()=>client('signInWithPassword',{email,password,returnSecureToken:true}))).idToken;
 await req(a,'account/onboarding',{displayName:'QA · '+scenarios[i][0],handle:tag,tastes:[]});
}
async function pool(items,workers,act){
 const todo=items.slice(), errors=[];
 await Promise.all(Array.from({length:workers},async()=>{while(todo.length){try{await act(todo.shift())}catch(e){errors.push(e)}}}));
 if(errors.length)throw errors[0];
}
const note=(name,error)=>{const entry={name,kind:error.name,code:error.code,at:error.stack?.split('\n').find(l=>l.includes('ten-personas.mjs:'))?.split('mjs:').pop()};issues.push(entry);log('FAIL',entry);process.exitCode=1};
const guard=async(name,f)=>{try{await f();log('PASS',{test:name})}catch(e){note(name,e)}};
async function exercise(){
 await pool([...scenarios.keys()],2,onboard);actors.sort((a,b)=>a.n-b.n);
 assert.equal(new Set(actors.map(a=>a.uid)).size,10);
 log('ten-identities');
 const [lead,editor,cost,viewer,photo,saver,writer,reader,chat,leaver]=actors;
 const trip=await keep('beta2Trips',(await req(lead,'trips',{operationId:key(),title:'QA · Hội An cuối tuần',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-12',endDate:'2026-12-14',savedPlaceIds:[]})).id,lead);
 const path='trips/'+trip;
 const group=await keep('beta2Threads',(await req(lead,'inbox',{tripId:trip})).id,lead,'startedBy');
 const thread='inbox/'+group;
 const member=(a,enabled=true,by=lead)=>req(by,thread+'/members/'+a.tag,{enabled},by===lead?200:404,'PUT');
 const handles=a=>'profiles/'+a.tag+'/follow';
 const follow=(by,a,on=true)=>req(by,handles(a),{enabled:on},200,'PUT');
 for(const a of actors.slice(1))await member(a);
 await member(leaver,false,chat);
 assert.equal((await req(lead,thread)).members.length,10);
 await req(leaver,path,undefined,404);
 for(const [a,role] of [[editor,'EDITOR'],[cost,'COMPANION'],[viewer,'VIEWER']]){
  const inv=await keep('beta2Invites',(await req(lead,path+'/invites',{operationId:key(),handle:a.tag,role})).id,lead,'issuer');
  await req(a,'invites/'+inv+'/accept',{});
 }
 const stop={action:'save-stop',operationId:key(),baseRevision:1,stopId:'day-1',fields:{title:'Đi dạo phố cổ',placeId:'hoi-an',date:'2026-12-12',time:'06:00',dayIndex:null,sharedNote:''},privateNote:'QA private note'};
 await req(lead,path+'/apply',stop);
 const change={...stop,operationId:key(),baseRevision:2,privateNote:'',fields:{...stop.fields,time:'06:30'}};
 const edit=await req(editor,path+'/apply',change);
 assert.equal(edit.revision,3);
 await req(lead,path+'/apply',{...change,operationId:key()},409);
 await req(viewer,path+'/apply',{...change,operationId:key(),baseRevision:3},403);
 assert(!JSON.stringify(await req(viewer,path)).includes(stop.privateNote));
 await req(cost,path+'/expenses',{operationId:key(),baseRevision:3,originalAmount:45000,currency:'VND',category:'Ăn uống',visibility:'private',note:'',splitWith:[]});
 assert.deepEqual((await req(lead,path+'/expenses/overview')).actual,{});
 assert.deepEqual((await req(cost,path+'/expenses/overview')).actual,{VND:45000});
 const checkIn={action:'check-in',operationId:key(),baseRevision:3,stopId:stop.stopId};
 await req(lead,path+'/apply',checkIn,409);
 const latest=(await req(lead,path)).trip.revision;assert.equal(latest,4);
 await req(lead,path+'/apply',{...checkIn,baseRevision:latest});
 assert.equal((await req(lead,'memories?tripId='+trip)).items.length,1);
 await req(saver,'saved/place/hoi-an',{enabled:true},200,'PUT');
 assert.equal((await req(saver,'saved')).items.length,1);
 const guide=await keep('beta2Guides',(await req(writer,'guides',{operationId:key(),title:'QA · Phố cổ buổi sớm',destination:'Hội An',summary:'Đi bộ dọc sông',tips:'Mang nước',itinerary:[{label:'Sáng đầu tiên',placeIds:['hoi-an']}],visibility:'members'})).id,writer);
 const copy=await keep('beta2Trips',(await req(reader,'trips/copy',{operationId:key(),guideId:guide,version:1,startDate:'2026-12-14'})).id,reader);
 assert.equal((await req(reader,'trips/'+copy)).trip.source.version,1);
 log('role-boundaries');
 const posts=[];
 for(const [i,a] of actors.entries()){
   const input={operationId:key(),kind:'status',body:scenarios[i][2],visibility:'followers',placeIds:['hoi-an'],mediaIds:[],guideId:null};
   if(a===photo){
    const bytes=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
    const ticket=await req(a,'media/upload-intent',{scope:'post',targetId:input.operationId,index:0,mime:'image/webp',bytes:bytes.length,sha256:sha(bytes)});
    const media=await keep('beta2Media',ticket.id,a,'uid');
    assert(ticket.uploadUrl.startsWith('https://cezywdffsmomxqnwzapq.supabase.co/storage/v1/object/upload/sign/tripmate-staging/'+media+'.webp?'));
    cleanups.push(()=>req(a,'media/'+media,undefined,200,'DELETE'));
    const upload=await fetch(ticket.uploadUrl,{method:'PUT',redirect:'error',headers:{origin,'content-type':'image/webp'},body:bytes});
    assert(upload.ok);log('uploaded',{bytes:bytes.length});
    input.mediaIds=[media];input.kind='photo';
   }
   const post=await keep('beta2Posts',(await req(a,'community',input)).id,a,'uid');
   if(a===photo)cleanups.push(()=>req(a,'posts/'+post,undefined,200,'DELETE'));
   posts.push(post);
 }
 for(const [i,a] of actors.entries()){
   const j=(i+1)%10, next=actors[j], post='posts/'+posts[j];
   await follow(a,next);
   const body={operationId:key(),body:scenarios[i][3],placeIds:[]};
   const comment=await req(a,post+'/comments',body);
   if(a===chat)assert.deepEqual(await req(a,post+'/comments',body),comment);
   assert.equal((await req(next,post+'/comments')).items.length,1);
 }
 log('ten-posts-comments');
 for(const a of actors){
   const content={operationId:key(),messageId:key(),text:scenarios[a.n-1][3],attachment:a===lead?{type:'trip',id:trip}:a===writer?{type:'guide',id:guide}:null};
   const sent=await req(a,thread+'/messages',content);
   if(a===chat)assert.deepEqual(await req(a,thread+'/messages',content),sent);
 }
 const history=async a=>(await req(a,thread+'/messages')).items;
 const ten=await history(lead);assert.equal(ten.length,10);assert.equal(new Set(ten.map(m=>m.mine?'me':m.sender.handle)).size,10);
 assert((await history(leaver)).some(m=>m.attachment && !m.attachment.available));
 log('ten-speakers');
 const browser=await chromium.launch({channel:'msedge'});
 try{
  await pool(actors,2,async a=>guard('browser-'+a.n,async()=>{
   const width=[1440,390,360,320,430,768,1024,1280,375,412][a.n-1];
   const theme=a.n%2?'light':'dark';
   const page=await browser.newPage({baseURL:origin,locale:'vi-VN',colorScheme:theme,viewport:{width,height:width<400?740:900}});
   page.setDefaultTimeout(48000);
   const bad=[];
   page.on('pageerror',e=>bad.push(e.name));
   page.on('response',r=>{if(r.status()>=400 && r.url().startsWith(api))bad.push('api-'+r.status())});
   try{
    await page.addInitScript(value=>localStorage.setItem('tripmate.theme',value),theme);
    await page.goto('/auth');
    await page.getByLabel('Email',{exact:true}).fill(a.email);
    await page.getByLabel('Mật khẩu',{exact:true}).fill(a.password);
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.locator('.tm-shell').waitFor();
    await page.goto('/'+thread);
    const list=page.locator('.tm-chat-list');
    await list.getByText(scenarios[9][3],{exact:true}).first().waitFor();
    const composer=page.locator('.tm-chat-composer');
    await composer.waitFor();
    const text='Mình đã đọc lịch nhóm · '+a.n;
    const auto=await composer.locator('.tm-chat-draft-attachment').count();
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    const send=composer.getByRole('button',{name:'Gửi',exact:true});
    await composer.locator('textarea').fill(text);
    const [result]=await Promise.all([page.waitForResponse(r=>r.url()===api+'/v1/'+thread+'/messages'&&r.request().method()==='POST'),send.click()]);
    const attached=Boolean(result.request().postDataJSON().attachment);
    assert(result.ok());
    await list.getByText(text,{exact:true}).first().waitFor();
    await page.evaluate(()=>document.fonts.ready);
    log('browser',{actor:a.n,width,theme,overflow,auto,attached,bad});
    await page.screenshot({path:folder+'/chat-'+a.n+'.png',animations:'disabled'});
    assert(overflow<=1 && bad.length===0 && !auto && !attached);
   }finally{await page.close()}
  }));
 }finally{await browser.close()}
 await guard('membership',async()=>{
  await member(leaver,false);
  await req(leaver,thread+'/messages',undefined,404);
  await req(leaver,thread+'/messages',{messageId:key(),operationId:key(),text:'QA',attachment:null},404);
  await req(lead,path+'/members/'+editor.uid,{role:null},200,'PUT');
  await req(editor,path,undefined,404);
  assert((await history(editor)).some(m=>m.attachment?.available===false));
  await follow(chat,leaver,false);
  await req(chat,'posts/'+posts[9],undefined,404);
  await req(reader,'posts/'+posts[9],undefined,404);
 });
 await guard('persisted',async()=>{
  const refreshed=(await client('signInWithPassword',{email:lead.email,password:lead.password,returnSecureToken:true})).idToken;
  const latest=await history({...lead,token:refreshed});
  log('final-history',{count:latest.length,attachedPlain:latest.filter(m=>m.text.startsWith('Mình đã đọc')&&m.attachment).length});
  assert.equal(latest.length,20);
  assert(!latest.some(m=>m.text.startsWith('Mình đã đọc')&&m.attachment));
 });
}
async function clearTree(path){
 const groups=await retry(()=>db(path+':listCollectionIds','POST',{pageSize:100}));
 assert(!groups.nextPageToken);
 for(const group of groups.collectionIds??[]){
  const children=await retry(()=>db(path+'/'+group+'?pageSize=100'));
  assert(!children.nextPageToken);
  await pool(children.documents??[],4,async row=>{
    const ref=row.name.split('/documents/')[1];assert(ref.startsWith(path+'/'));
    await clearTree(ref);
  });
 }
 await retry(()=>db(path,'DELETE'));
}
async function cleanup(){
 for(const clean of cleanups.reverse())await guard('media-clean',clean);
 await pool([...resources].reverse(),4,async({path,uid,field})=>guard('remove-'+path.split('/')[0],async()=>{
   assert(actors.some(a=>a.uid===uid));assert.equal((await retry(()=>db(path))).fields[field].stringValue,uid);
   await clearTree(path);
 }));
 await pool(actors,3,async a=>guard('remove-actor-'+a.n,async()=>{
   const {uid,tag,email}=a;
   assert(tag.startsWith('qa'+run) && email===tag+'@example.test');
   const match=await retry(()=>auth('lookup',{localId:[uid]}));
   assert.equal(match.users[0].email,email);
   if((await retry(()=>db('beta2Profiles/'+tag)).catch(()=>null))?.fields.uid.stringValue===uid)await clearTree('beta2Profiles/'+tag);
   for(const c of ['beta2Accounts','members'])await clearTree(c+'/'+uid);
   await auth('delete',{localId:uid});
 }));
 const gone=actors.length?await retry(()=>auth('lookup',{localId:actors.map(a=>a.uid)})):{};
 assert(!gone.users?.length);
 log('removed',{actors:actors.length,roots:resources.length});
}
log('start',{run,at:new Date().toISOString()});
try{await exercise()}catch(e){note('scenario',e)}
finally{await record();await guard('cleanup',cleanup);await record()}
