import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const companion=process.argv.includes('--companion');
const before=process.argv.includes('--before');
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=4436;
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
import {createAuthority} from '../services/api/index.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
assert(usesFirebaseEmulators());
const admin=getFirebaseAdmin(),api=createAuthority({publicBrowsing:true});
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
async function call(token,path,body) {
 const result=await api.request('/v1/'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body&&JSON.stringify(body)});
 assert.equal(result.status,200,await result.clone().text());return result.json();
}
async function actor(handle,displayName){
 const email=handle+'-'+key()+'@example.test',password=key();
 const user=await admin.auth.createUser({email,password,emailVerified:true});
 await admin.db.doc('members/'+user.uid).set({enabled:true,status:'active'});
 const auth=await fetch('http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 const {idToken}=await auth.json();assert(idToken);
 await call(idToken,'account/onboarding',{handle,displayName,tastes:[]});
 return {uid:user.uid,token:idToken};
}
const writer=await actor('mai-an','Mai An'),reader=await actor('linh-an','Linh An');
const db=admin.db;
const create=(actor,title)=>call(actor.token,'trips',{operationId:key(),title,destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
  startDate:'2026-12-31',endDate:'2027-01-02',savedPlaceIds:[]});
const personal=(await create(reader,'Lịch cá nhân')).id;
async function run(engine,width,theme,index){
 const trip=(await create(writer,'Hội An cùng nhau '+index)).id;
 const thread=(await call(writer.token,'inbox',{tripId:trip})).id;
 const chat='inbox/'+thread;
 const grant=db.doc('beta2Trips/'+trip+'/grants/'+reader.uid);
 await grant.set({role:companion?'COMPANION':'EDITOR',state:'ACTIVE',expiresAt:null});
 await db.doc('beta2Accounts/'+reader.uid+'/trips/'+trip).set({id:trip});
 const member=await api.request('/v1/'+chat+'/members/linh-an',{method:'PUT',headers:{authorization:'Bearer '+writer.token,'content-type':'application/json'},body:'{"enabled":true}'});
 assert.equal(member.status,200);
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const dir='.local/launch/'+(companion?'companion':'plan-together')+'/'+(before?'before':'after');
 await mkdir(dir,{recursive:true});
 const note='Ngắm đèn lồng trước bữa tối nhé?';
 const errors=[],writes=[];
 const lang=width===1440?'en':'vi';
 const label=engine.name()+'-'+width+'-'+theme;
 const shot=async(p,name)=>{
   await p.evaluate(()=>document.fonts.ready);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.screenshot({path:dir+'/'+label+'-'+name+'.png'});
 };
 let drop=false;
 async function page(actor,path){
   const p=await browser.newPage({baseURL:'http://127.0.0.1:'+port,viewport:{width,height:844},colorScheme:theme,reducedMotion:'reduce'});
   p.setDefaultTimeout(13000);
   p.on('pageerror',err=>errors.push(err.message));
   await p.route('**/v1/**',async route=>{
     const req=route.request(),url=new URL(req.url());
     const headers={'content-type':'application/json'};
     if(req.headers().authorization==='Bearer local')headers.authorization='Bearer '+actor.token;
     const response=await api.request(url.pathname+url.search,{method:req.method(),headers,body:req.postData()??undefined});
     if(req.method()==='POST' && url.pathname.endsWith(companion?'/apply':'/messages')){
       writes.push(req.postDataJSON());
       if(drop){drop=false;return route.fulfill({status:503,json:{}})}
     }
     if(response.status>=400&&headers.authorization)console.log(url.pathname,response.status);
     await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
   });
   await p.goto('/community');
   await p.evaluate(async({lang,uid})=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor(uid);
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid,getIdToken:async()=>'local'},verified:true,generation:1});
   },{lang,uid:actor.uid});
   await p.waitForSelector('.tm-shell');
   await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},path);
   return p;
 }
 try{
   const p=await page(writer,'/places/hoi-an');
   await p.locator('.tm-place-intro h1').waitFor();
   await p.waitForLoadState('networkidle');
   await shot(p,'place');
   if(before||companion){
     await call(writer.token,chat+'/messages',{operationId:key(),messageId:key(),text:note,attachment:{type:'place',id:'hoi-an'}});
   }else{
     await p.locator('.tm-send-discovery').click();
     const recipient=p.locator('.tm-discovery-recipient').filter({hasText:'Hội An cùng nhau '+index});
     await recipient.click();
     await p.locator('.tm-discovery-share textarea').fill(note);
     assert.equal(writes.length,0);
     await shot(p,'invite');
     const send=p.locator('.tm-discovery-share button[type=submit]');
     drop=index===0;
     await send.click();
     if(index===0){
       await p.locator('.tm-discovery-share [role=alert]').waitFor();
       assert.equal(await p.locator('.tm-discovery-share textarea').inputValue(),note);
       await send.click();

     }
     await p.waitForURL('**/'+chat);
     if(index===0)assert.deepEqual(writes[0],writes[1]);
     await p.locator('.tm-chat-bubble').filter({hasText:note}).first().waitFor();
   }
   assert.equal((await call(reader.token,chat+'/messages')).items.length,1);
   assert.equal((await call(reader.token,'trips/'+trip)).activities.length,0);
   const r=await page(reader,'/'+chat);
   const card=r.locator('.tm-chat-bubble .tm-chat-preview').first();
   await card.waitFor();
   await r.locator('.tm-chat-composer textarea').fill('Nháp riêng');
   await card.click();
   await r.locator('.tm-place-intro h1').waitFor();
   await r.waitForLoadState('networkidle');
   await shot(r,'received');
   if(companion){
     await r.locator('.tm-place-intro .tm-primary').click();
     const picker=r.locator('dialog select');
     await picker.waitFor();
     await shot(r,'choice');
     if(before){
       assert.equal(await picker.locator('option[value="'+trip+'"]').count(),0);
       console.log(label,'missing group');return;
     }
     assert.equal(await picker.inputValue(),trip);
     assert.equal(await r.locator('dialog input[type=date],dialog input[type=time]').count(),0);
     const submit=r.locator('dialog button[type=submit]');
     drop=index===0;
     await submit.click();
     if(index===0){
       await r.locator('dialog [role=alert]').waitFor();
       await submit.click();
     }
     await r.waitForURL('**/trips/'+trip+'/planner**');
     const path='trips/'+trip;
     const pending=async()=> (await call(writer.token,path+'/suggestions?status=pending')).items;
     assert.equal((await pending()).length,1);
     assert.equal((await call(writer.token,path)).activities.length,0);
     assert.equal(writes.length,1);
     assert.deepEqual(Object.keys(writes[0]).sort(),['action','baseRevision','operationId','placeId']);
     if(index===0){
       const again=await page(reader,'/places/hoi-an');
       await again.locator('.tm-place-intro .tm-primary').click();
       const list=again.locator('dialog select');
       await list.waitFor();
       assert.equal(await list.inputValue(),'');
       await list.selectOption(trip);
       await again.locator('dialog button[type=submit]').click();
       await again.locator('dialog [role=status] a').waitFor();
       await shot(again,'pending');
       assert.equal((await pending()).length,1);
     }
     const owner=await page(writer,'/'+path+'/planner?ideas=1');
     const accept=owner.locator('.tm-proposal-list button').first();
     await accept.waitFor();
     await shot(owner,'approval');
     await Promise.all([owner.waitForResponse(resp=>resp.url().endsWith('/apply')&&resp.status()===200),accept.click()]);
     assert.equal((await pending()).length,0);
     const stops=(await call(reader.token,path)).activities;
     assert.equal(stops.length,1);
     assert.deepEqual([stops[0].placeId,stops[0].date,stops[0].dayIndex,stops[0].time],['hoi-an',null,null,null]);
     assert.equal((await call(reader.token,'trips/'+personal)).activities.length,0);
     assert.deepEqual(errors,[]);
     console.log('PASS',label,'companion suggests, owner accepts, no personal changes');return;
   }
   const back=r.locator('.tm-screen .tm-page-header').first();
   if(before){console.log(label,'before',await back.innerText());return}
   await back.getByRole('button',{name:/Tin nhắn|Messages/}).click();
   await card.waitFor();
   assert.equal(await r.locator('.tm-chat-composer textarea').inputValue(),'Nháp riêng');
   await card.click();
   await r.locator('.tm-place-intro .tm-primary').click();
   const picker=r.locator('dialog select');
   await picker.waitFor();
   assert.equal(await picker.inputValue(),trip);
   await r.locator('dialog input[type=date]').fill('2027-01-01');
   await r.locator('dialog input[type=time]').fill('18:00');
   await shot(r,'plan');
   await r.locator('dialog button[type=submit]').click();
   await r.waitForURL('**/trips/'+trip+'/planner**');
   const stops=(await call(writer.token,'trips/'+trip)).activities;
   assert.equal(stops.length,1);
   assert.equal(stops[0].placeId,'hoi-an');
   assert.equal(stops[0].time,'18:00');
   assert.equal(stops[0].date,'2027-01-01');
   assert.equal((await call(reader.token,'trips/'+personal)).activities.length,0);
   if(index===0){
     const guide=await call(writer.token,'guides',{operationId:key(),title:'Đêm phố Hội',destination:'Hội An',summary:'Dạo phố ven sông',tips:'Đi bộ trước bữa tối',itinerary:[{label:'Ngày một',placeIds:['hoi-an']}],visibility:'members'});
     const g=await page(writer,'/guides/'+guide.id);
     await g.locator('.tm-send-discovery').click();
     await g.locator('.tm-discovery-recipient').filter({hasText:'Hội An cùng nhau 0'}).click();
     await shot(g,'guide');
     await g.locator('.tm-discovery-share button[type=submit]').click();
     await g.waitForURL('**/'+chat);
     const inbox=await page(reader,'/'+chat);
     const link=inbox.locator('.tm-chat-bubble .tm-chat-preview[data-kind=guide]');
     await link.click();
     await inbox.waitForURL('**/guides/'+guide.id);
     await inbox.locator('.tm-guide-story').getByText('Đêm phố Hội',{exact:true}).first().waitFor();
     await inbox.locator('.tm-guide-nav button').filter({hasText:'Tin nhắn'}).click();
     await link.waitFor();
     assert.equal((await call(reader.token,'trips/'+trip)).activities.length,1);
     console.log('PASS guide with author, chat return, no auto-copy into group');
     await grant.update({role:'VIEWER'});
     const v=await page(reader,'/'+chat);
     await v.locator('.tm-chat-bubble .tm-chat-preview').first().click();
     await v.locator('.tm-place-intro .tm-primary').click();
     const list=v.locator('dialog select');
     await list.waitFor();
     assert.equal(await list.inputValue(),'');
     assert.equal(await list.locator('option[value="'+trip+'"]').count(),0);
     await shot(v,'viewer');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',label,'share, chat return, date, editor, personal isolation');
 }finally{await browser.close()}
}
try{
 await server.listen();
 const cases=[[chromium,390,'dark'],[webkit,320,'light'],[firefox,1440,'dark'],[chromium,1440,'light'],[webkit,390,'dark'],[firefox,320,'light']];
 for(const [i,args] of cases.entries()){if(i&&!process.argv.includes('--all'))break; await run(...args,i)}
}finally{await server.close()}
