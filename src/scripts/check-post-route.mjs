import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const verify=process.argv.includes('--verify-handoff');
const merge=process.argv.includes('--merge');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=variant==='before'?4433:4434,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-post-route-'+variant,plugins:variant==='before'?[{
 name:'post-route-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(['features/PostCard.tsx','features/Trips.tsx','journal.css','lib/english.ts'].includes(file))return execFileSync('git',['show',(merge?'a15f9d3':'807110f')+':src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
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
const body='Một ngày ở Huế, hôm sau mình theo đường ven biển vào Hội An. Đừng bỏ lỡ buổi chiều bên sông Hương.';
const post=await call(writer.token,'community',{operationId:key(),body,kind:'status',visibility:'public',placeIds:['dai-noi','hoi-an','thien-mu'],mediaIds:[],guideId:null});

async function run(engine,theme) {
 const dir='../docs/refinement/'+ (merge?'route-merge':'post-route')+'/'+variant+'/' + engine.name()+'-'+theme;
 if(!verify)await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const reads=[];
 const shot=name=>verify?undefined:page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(18000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 await page.route('**/v1/**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(req.method()==='GET'&&/^[/]v1[/]trips[/][^/]+$/.test(url.pathname))reads.push(url.pathname);
   const headers={'content-type':'application/json'};
   if(req.headers().authorization==='Bearer local')headers.authorization='Bearer '+reader.token;
   const response=await api.request(url.pathname+url.search,{method:req.method(),headers,body:req.postData()??undefined});
   if(response.status>=400&&headers.authorization)console.log(url.pathname,response.status);
   await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
 });
 for(const [lang,width] of [['vi',390],['en',1440],['vi',320]]){
   const dated=width!==320;
   let target;
   if(merge){
     target=(await call(writer.token,'trips',{operationId:key(),title:'Huế cùng bạn',destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
       startDate:dated?'2026-12-31':null,endDate:dated?'2027-01-01':null,firstPlaceId:'dai-noi',savedPlaceIds:[]})).id;
     await admin.db.doc('beta2Trips/'+target+'/grants/'+reader.uid).set({role:'EDITOR',state:'ACTIVE',expiresAt:null});
     await admin.db.doc('beta2Accounts/'+reader.uid+'/trips/'+target).set({id:target});
   }
   await page.setViewportSize({width,height});
   await page.goto('/community');
   await page.evaluate(async ({lang,uid})=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor(uid);
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:uid,getIdToken:async()=>'local'},verified:true,generation:1});
   },{lang,uid:reader.uid});
   const label=lang+'-'+width;
   const article=page.locator('article.tm-post').filter({hasText:body});
   await article.waitFor();
   await page.waitForTimeout(300);
   await shot(label+'-feed');
   const link=article.locator('.tm-post-route>a');
   if(!merge&&variant==='before'){assert.equal(await link.count(),0);report.matrix.push({lang,width,link:false});continue;}
   await link.click();
   const form=page.locator('.tm-departure');
   const rows=form.locator('.tm-route-line select');
   await rows.first().waitFor();
   async function roundTrip(){
     if(!process.argv.includes('--draft-return'))return;
     const name=form.locator('[name=title]');
     if(!merge){
       await form.locator('.tm-journey-settings summary').last().click();
       await name.fill('QA · '+width);
     }
     const snapshot=()=>rows.evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('aria-label'),n.value]));
     const expected=await snapshot();
     await page.locator('a[href="/inbox"]:visible').first().click();
     await form.waitFor({state:'detached'});
     await page.goBack();
     if(merge)await form.locator('.tm-merge-existing').waitFor();
     await rows.nth(expected.length-1).waitFor();
     assert.deepEqual(await snapshot(),expected);
     if(!merge)assert.equal(await name.inputValue(),'QA · '+width);
   }
   if(merge){
     const selector=form.locator('.tm-route-target select');
     if(variant==='before'){
       assert.equal(await selector.count(),0);await shot(label+'-draft');
       report.matrix.push({width,lang,existing:false});continue;
     }
     await selector.selectOption(target);
     const panel=form.locator('.tm-route-merge');
     await panel.locator('.tm-merge-existing').waitFor();
     assert.equal(await rows.count(),2);
     await rows.first().selectOption('2');
     await rows.last().selectOption('1');
     await roundTrip();
     await page.waitForTimeout(180);
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     assert(overflow<=0);await shot(label+'-draft');
     const apply=panel.locator('button.tm-primary');
     if(width===390){
       await call(writer.token,'trips/'+target+'/apply',{action:'append-post',baseRevision:1,operationId:key(),postId:post.id,placeIds:['thien-mu'],days:[1]});
       await apply.click();
       await panel.locator('.tm-merge-existing').nth(1).waitFor();
       assert.equal(await rows.count(),1);assert.equal(await rows.first().inputValue(),'2');
       await shot(label+'-conflict');
     }
     await apply.click();await page.waitForURL('**/planner?**');
     await page.locator('.tm-plan-node').filter({hasText:'Phố cổ Hội An'}).first().waitFor();
     const plan=await call(writer.token,'trips/'+target);
     assert.equal(plan.trip.revision,width===390?3:2);
     assert.equal(plan.activities.length,3);
     assert.deepEqual(plan.activities.map(stop=>stop.placeId).sort(),['dai-noi','hoi-an','thien-mu']);
     const added=plan.activities.find(stop=>stop.placeId==='hoi-an');
     assert.equal(added.date??added.dayIndex,dated?'2027-01-01':2);
     assert(!JSON.stringify(plan).includes(post.id)&&!JSON.stringify(plan).includes(body));
     await shot(label+'-planner');
     report.matrix.push({width,lang,overflow,revision:plan.trip.revision,day:added.date??added.dayIndex});
     continue;
   }
   assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(n=>n.value)),['1','1','2']);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert(overflow<=0);
   await page.waitForTimeout(250);
   await shot(label+'-draft');
   if(width===1440){
     await form.locator('details').nth(1).locator('summary').click();
     await form.locator('.tm-check input').uncheck();
     await form.locator('input[name=startDate]').fill('2026-12-31');
     await form.locator('input[name=endDate]').fill('2027-01-01');
   }
   await roundTrip();
   await form.locator('.tm-primary').last().click();
   await page.waitForURL('**/planner');
   await page.locator('.tm-plan-node').first().waitFor();
   const path=new URL(page.url()).pathname.split('/')[2];
   if(verify)assert(!reads.includes('/v1/trips/'+path),'Unexpected detail GET after commit');
   const plan=await call(reader.token,'trips/'+path);
   if(width===1440)assert.deepEqual(plan.activities.map(stop=>stop.date),['2026-12-31','2026-12-31','2027-01-01']);
   else assert.deepEqual(plan.activities.map(stop=>[stop.placeId,stop.dayIndex]),[['dai-noi',1],['thien-mu',1],['hoi-an',2]]);
   assert(!JSON.stringify(plan).includes(post.id)&&!JSON.stringify(plan).includes(body));
   await page.waitForTimeout(250);await shot(label+'-planner');
   report.matrix.push({width,lang,overflow,stops:plan.activities.map(stop=>[stop.placeId,stop.dayIndex??stop.date])});
 }
 if(!verify)await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 assert.deepEqual(report.errors,[]);console.log(engine.name(),theme,report.matrix.length);
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
