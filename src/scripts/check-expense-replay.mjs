import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const interrupted=process.argv.includes('--interrupted');
const late=process.argv.includes('--late');
const reload=process.argv.includes('--reload');
const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
import { execFileSync } from 'node:child_process';
const server = await createServer({plugins:variant==='before'?[{name:'before-expense',enforce:'pre',load(id){
 if(late){
   if(id.endsWith('/features/Expenses.tsx'))return execFileSync('git',['show','421c46b:src/apps/web/src/features/Expenses.tsx'],{encoding:'utf8'});
   return;
 }
 if(reload){
   const file=id.split('/apps/web/src/')[1];
   if(['features/Expenses.tsx','state/workspace.ts'].includes(file))return execFileSync('git',['show','03490de:src/apps/web/src/'+file],{encoding:'utf8'});
   return;
 }
 if(id.endsWith('/features/Expenses.tsx'))return execFileSync('git',['show','3ef9c00:src/apps/web/src/features/Expenses.tsx'],{encoding:'utf8'});
}}]:[], root:'apps/web',server:{ host:'127.0.0.1',port:4393,strictPort:true,hmr:false } });
const quick=true;
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=late?'.local/launch':process.argv.includes('--local')?'.local/launch/replay/'+engine.name()+'-'+theme:'../docs/refinement/'+(reload?'expense-reload':'expense-replay')+'/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4393',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const entry=(id,note,originalAmount,category='Ăn uống',currency='VND',visibility='shared')=>({id,note,originalAmount,category,currency,visibility,ownerUid:'linh',payerUid:'linh',splitWith:[],createdAt:1});
 const shared=[entry('1','Cao lầu',24000),entry('2','Xe sân bay',95000,'Di chuyển'),entry('3','Trà',0.1,'Ăn uống','USD'),entry('4','Bánh',0.2,'Ăn uống','USD')];
 const own=[entry('5','Cà phê riêng',49000,'Ăn uống','VND','private'),entry('6','Quà',1200,'Mua sắm','JPY','private')];
 const requests=[],writes=[],checks=[];
 let release;
 const response=new Promise(resolve=>{release=resolve});
 let mode='confirmed';
 if(quick)await page.addInitScript(()=>localStorage.setItem('tripmate.language','en'));
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   if(path.startsWith('/operations/')){
     const operationId=path.split('/').at(-1);checks.push(operationId);
     if(reload)await new Promise(resolve=>setTimeout(resolve,600));
     return mode==='confirmed'?r.fulfill({json:{operationId,status:'confirmed'}}):r.fulfill({status:404,json:{code:'unavailable'}});
   }
   if(quick && path.endsWith('/expenses') && r.request().method()==='POST'){
     writes.push(r.request().postDataJSON());
     if(late){
       await response;
       if(interrupted)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
       return r.fulfill({json:{id:'saved'}});
     }
     if(reload)await new Promise(resolve=>setTimeout(resolve,600));
     return writes.length<=2||mode==='logout'?r.fulfill({status:503,json:{code:'authority-unavailable'}}):r.fulfill({json:{id:'retry'}});
   }
   const id=path.split('/')[2], trip={id,title:'Phố Hội',destination:'Hội An',state:'OPEN',revision:1};
   const members=[{uid:'linh',name:'Linh'},{uid:'tuan',name:'Tuấn'}];
   const overview={budget:{currency:'VND',amount:200000},sharedActual:{VND:119000,USD:30},privateActual:{VND:49000,JPY:1200},actual:{VND:168000,USD:30,JPY:1200},canManage:true,members:id==='solo'?members.slice(0,1):members,split:[{from:'tuan',to:'linh',currency:'VND',minorAmount:12000}]};
   const priv=url.searchParams.get('visibility')==='private';
   const json=path.endsWith('/expenses')?priv?list(own):id==='paged'&&!url.searchParams.get('cursor')?{items:shared.slice(0,1),nextCursor:'more'}:list(id==='paged'?shared.slice(1):shared):
     path.endsWith('/overview')?overview:path.startsWith('/trips/')?{trip,role:id==='reader'?'VIEWER':'OWNER',activities:[]}:
     path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
   if(path.includes('/expenses'))requests.push(path+url.search);
   await r.fulfill({json});
 });
 await page.goto('/community');
 const login=(uid='linh')=>page.evaluate(async({reload,uid})=>{
   if(reload){
     const {useWorkspace}=await import('/src/state/workspace.ts');
     useWorkspace.getState().setActor(uid);
   }
   const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid,getIdToken:async()=>'local'},verified:true,generation:1})},{reload,uid});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', '/trips/'+id+'/expenses');dispatchEvent(new PopStateEvent('popstate'))},id);
 const button=name=>page.getByRole('button',{name,exact:true});
 const total=()=>page.locator('.tm-expense-list .tm-ledger > strong, .tm-stack > .tm-ledger:not(aside *) > strong').innerText();
 const wait=note=>page.getByText(note,{exact:true}).first().waitFor();
 await go('group');await wait('Cao lầu');await page.locator('.tm-ledger').first().waitFor();

 const dialog=page.getByRole('dialog'),amount=dialog.locator('[name=vnd-display]');
 const open=async(pending=false)=>{await button(pending && variant==='after'?'Check expense':'Quick expense').click();await dialog.waitFor()};
 const close=async()=>{await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})};
 const save=()=>dialog.locator('footer .tm-primary,.tm-dialog-footer .tm-primary').first().click();
 if(late){
   await open();await amount.fill('123000');await save();
   await button('Saving…').waitFor();
   await go('solo');await dialog.waitFor({state:'hidden'});await button('Quick expense').waitFor();
   await go('group');await button('Check expense').click();await dialog.waitFor();
   assert.equal(await amount.inputValue(),'123,000');
   await button(variant==='before'?'Check & retry':'Saving…').waitFor();
   const retry=await button('Check & retry').count()>0;
   if(!retry)assert(await button('Saving…').isDisabled());
   const shotLate=()=>page.screenshot({path:dir+'/v4-expense-late-'+variant+'.png'});
   if(!interrupted&&engine===chromium&&theme==='light')await shotLate();
   release();
   if(variant==='before'){
     assert(retry);
     await dialog.locator('[name=vnd-display]:enabled').waitFor();
   }else{
     assert(!retry);
     if(interrupted){
       await button('Check & retry').waitFor();
       assert(await amount.isDisabled());
       await save();
     }
     await dialog.waitFor({state:'hidden'});
     await open();assert.equal(await amount.inputValue(),'');await close();
   }
   assert.equal(writes.length,1);assert.deepEqual(checks,interrupted?[writes[0].operationId]:[]);assert.deepEqual(report.errors,[]);
   console.log(engine.name(),theme,{retry});return;
 }
 for(const [i,scenario] of ['confirmed','missing'].entries()){
   mode=scenario;
   await page.setViewportSize({width:i?1440:320,height:i?880:700});
   await open();await amount.fill('123000');
   await dialog.locator('summary').click();
   await dialog.locator('[name=note]').fill('Đón ở bến tàu');
   await dialog.locator('fieldset input[type=checkbox]').last().check();
   await dialog.locator('summary').click();
   await save();
   if(reload && variant==='after'){
     await button('Saving…').waitFor();
     assert(await button('Saving…').isDisabled());
     assert.equal(await button('Check & retry').count(),0);
   }
   await button('Check & retry').and(page.locator(':enabled')).waitFor();
   await shot(mode+'-failure');await close();
   if(reload){
     await page.reload();await login();await go('group');await wait('Cao lầu');
     assert.equal(checks.length,variant==='after'?i:0);
     assert.equal(writes.length,i+1);
   }else{
   await page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({generation:2,user:{uid:'tuan',getIdToken:async()=>'other'}})});
   await wait('Cao lầu');await open();assert.equal(await amount.inputValue(),'');await close();
   await login();
   }
   await go('solo');await wait('Cao lầu');await open();assert.equal(await amount.inputValue(),'');await close();
   await go('group');await wait('Cao lầu');
   if(reload){
     await button(variant==='after'?'Check expense':'Quick expense').waitFor();
     await page.waitForLoadState('networkidle');
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     const size=await button(variant==='after'?'Check expense':'Quick expense').evaluate(el=>{
       const {width,height}=el.getBoundingClientRect();
       return {width,height,icon:!!el.querySelector('svg')};
     });
     (report.targets??=[]).push(size);
     assert(size.width>=44 && size.height>=44 && size.height<=56 && size.icon,JSON.stringify(size));
     await shot(mode+'-ledger');
   }
   await open(true);
   const value=await amount.inputValue();
   report.matrix.push({scenario,value,locked:await amount.isDisabled()});await shot(mode+'-return');
   if(variant==='after'){
     assert.deepEqual(writes[i].splitWith,['tuan']);
     assert.equal(writes[i].visibility,'shared');
     assert.equal(value,'123,000');assert(await amount.isDisabled());
     assert.equal(await dialog.locator('[name=note]').inputValue(),'Đón ở bến tàu');
     await save();
     if(reload){
       await button('Checking…').waitFor();
       assert(await button('Checking…').isDisabled());
     }
     await dialog.waitFor({state:'hidden'});
     assert.equal(checks[i],writes[i].operationId);
     if(i===0)assert.equal(writes.length,1);
     else {assert.equal(writes.length,3);assert.deepEqual(writes[1],writes[2]);}
     await open();assert.equal(await amount.inputValue(),'');await close();
   }else await close();
 }
 if(reload && variant==='after'){
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.expenses.v1')),null);
   mode='logout';
   await open();await amount.fill('48000');await save();await button('Check & retry').waitFor();
   await close();
   assert(await page.evaluate(()=>sessionStorage.getItem('tripmate.expenses.v1')?.includes('48000')));
   await page.reload();await login('tuan');await go('group');await wait('Cao lầu');await open();
   assert.equal(await amount.inputValue(),'');await shot('other');await close();
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.expenses.v1')),null);
   report.isolated=true;
 }
 report.checks=checks.length;report.writes=writes.length;
 assert.deepEqual(report.errors,[]);
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 console.log(engine.name(),theme,report.matrix);
 }finally{await browser.close()}
}
try{await server.listen();await Promise.all([chromium,firefox,webkit].map(async e=>{for(const t of ['dark','light'])await run(e,t)}))}finally{await server.close()}
