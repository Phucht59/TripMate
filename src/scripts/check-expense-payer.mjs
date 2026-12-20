import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const variant=process.argv[2];
const changedRoster=process.argv.includes('--changed-roster');
const demoted=changedRoster&&process.argv.includes('--demoted');
const offline=changedRoster&&process.argv.includes('--offline');
const currency=process.argv.includes('--currency');
const reviewDelete=process.argv.includes('--delete-review');
const retryReview=reviewDelete&&process.argv.includes('--unavailable');
const removal=reviewDelete||process.argv.includes('--removal');
const conflict=process.argv.includes('--conflict');
const competing=process.argv.includes('--same-field');
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({plugins:variant==='before'?[{
  name:'before-payer',enforce:'pre',load(id){
    if(currency && id.endsWith('/src/journal.css'))return execFileSync('git',['show','f4e09ad:src/apps/web/src/journal.css'],{encoding:'utf8'});
    if(id.endsWith('/features/Expenses.tsx'))return execFileSync('git',['show',(reviewDelete?'905c983':changedRoster?'13400f2':conflict?'468b5c3':currency?'f4e09ad':'4837d62')+':src/apps/web/src/features/Expenses.tsx'],{encoding:'utf8'});
  },
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4396,strictPort:true,hmr:false,watch:null}});
async function run(engine){
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const dir=reviewDelete?'.local/launch/v4-delete-review/'+variant+'/'+engine.name():changedRoster?'.local/launch/v4-roster/'+(demoted?'demoted-':offline?'offline-':'')+variant+'/'+engine.name():removal?'.local/launch/v4-delete-ui/'+engine.name():conflict?'.local/launch/v4-ledger-conflict/'+variant+'/'+engine.name():currency?'.local/launch/v4-currency/'+variant+'/'+engine.name():'../docs/refinement/expense-payer/'+variant+'/'+engine.name();
 await mkdir(dir,{recursive:true});
 const rows=[];
 try{
 for(const [width,height,lang,colorScheme] of [[reviewDelete||changedRoster?390:320,reviewDelete||changedRoster?844:700,'vi','dark'],[1440,900,'en','light']]){
   const page=await browser.newPage({baseURL:'http://127.0.0.1:4396',viewport:{width,height},colorScheme,reducedMotion:'reduce'});
   page.setDefaultTimeout(9000);
   const errors=[],writes=[],budgets=[];
   page.on('pageerror',e=>errors.push(e.message));
   const trip={id:'group',title:'Hội An',destination:'Hội An',state:'OPEN',revision:1};
   const members=[{uid:'linh',name:'Linh'},{uid:'tuan',name:'Tuấn'}];
   const item={id:'tea',note:'Cao lầu',originalAmount:90000,category:'Ăn uống',currency:'VND',visibility:'shared',ownerUid:'linh',payerUid:'tuan',splitWith:lang==='en'?['tuan']:['tuan','linh'],createdAt:1};
   const personal=reviewDelete&&lang==='en';
   if(personal)Object.assign(item,{visibility:'private',payerUid:null,splitWith:[]});
   let deleted=false,unavailable=false;
   const rechecks=[];
   const latest={...item,note:competing?'Cao lầu và cà phê':item.note,originalAmount:125000,payerUid:'linh',version:2};
   let reads=0,refreshes=0;
   const list=items=>({items,nextCursor:null});
   let hold=false,release,departed=false;
   const gate=new Promise(r=>{release=r});
   await page.route('**/v1/**',async route=>{
     const req=route.request(),path=new URL(req.url()).pathname;
     if(reviewDelete){
       if(path.endsWith('/expenses/tea')&&req.method()==='DELETE'){
         writes.push(req.postDataJSON());
         deleted=!personal;
         unavailable=retryReview;
         if(deleted)trip.revision++;
         return route.abort();
       }
       if(path.endsWith('/expenses')||path.endsWith('/overview')){
         assert.equal(req.method(),'GET');
         if(writes.length)rechecks.push(path.split('/').at(-1));
         if(unavailable)return route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
         if(path.endsWith('/expenses')){
           const same=new URL(req.url()).searchParams.get('visibility')===item.visibility;
           return route.fulfill({json:list(!deleted&&same?[item]:[])});
         }
         const actual=deleted?{}:{VND:90000};
         return route.fulfill({json:{members,canManage:true,split:[],sharedActual:personal?{}:actual,privateActual:personal?actual:{},actual}});
       }
     }
     if(removal && path.endsWith('/expenses/tea') && req.method()==='DELETE'){
       writes.push(req.postDataJSON());
       if(writes.length===1){
         Object.assign(item,latest);
         trip.revision=2;
         return route.fulfill({status:409,json:{code:'conflict',requestId:crypto.randomUUID(),currentRevision:2}});
       }
       if(writes.length===2)return route.abort();
       return route.fulfill({json:{revision:3,status:'confirmed',operationId:writes[2].operationId}});
     }
     if(conflict && path.endsWith('/expenses/tea')){
       assert.equal(req.method(),'GET');
       assert.equal(new URL(req.url()).searchParams.get('visibility'),'shared');
       reads++;
       return route.fulfill({json:{revision:2,expense:latest}});
     }
     if(path.endsWith('/budget')&&req.method()==='PUT'){
       budgets.push(req.postDataJSON());
       return route.fulfill({json:{ok:true}});
     }
     if(path.endsWith('/overview')){
       if(changedRoster&&writes.length===1){
         refreshes++;
         if(offline&&refreshes===1)return route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
       }
       if(hold)await gate;
       return route.fulfill({json:{members:departed?[members[0],{uid:'ha',name:'Hà'}]:members,canManage:!(demoted&&writes.length),split:[],sharedActual:{VND:90000},privateActual:{},actual:{VND:90000}}});
     }
     if(path.endsWith('/expenses')&&req.method()==='POST'){
       const body=req.postDataJSON();writes.push(body);
       if(changedRoster&&writes.length===1){
         departed=!demoted;
         hold=true;
         return route.fulfill({status:422,json:{code:'invalid-expense-members',requestId:crypto.randomUUID()}});
       }
       if(conflict && body.baseRevision===1)
         return route.fulfill({status:409,json:{code:'conflict',requestId:crypto.randomUUID(),currentRevision:2}});
       if(currency && body.currency==='USD' && body.originalAmount===12.345)
         return route.fulfill({status:422,json:{code:'invalid-currency-amount',requestId:crypto.randomUUID()}});
       item.payerUid=body.payerUid??item.payerUid;
       return route.fulfill({json:{id:item.id,operationId:body.operationId}});
     }
     const json=path.endsWith('/expenses')?list(removal && writes.length>=3?[]:[item]):path.endsWith('/group')?{trip,role:'OWNER',activities:[]}:
       path.endsWith('/account')?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
     await route.fulfill({json});
   });
   await page.goto('/community');
   await page.evaluate(async lang=>{
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
     history.pushState({},'','/trips/group/expenses');dispatchEvent(new PopStateEvent('popstate'));
   },lang);
   const entry=page.locator('.tm-expense-entry').first(),dialog=page.getByRole(removal?'alertdialog':'dialog');
   const shot=async name=>{
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     await page.screenshot({path:dir+'/'+lang+'-'+name+'.png'});
   };
   if(personal)await page.locator('.tm-ledger-scope button').last().click();
   await entry.filter({hasText:personal?'Cao lầu':'Tuấn'}).waitFor();await page.waitForLoadState('networkidle');
   if(changedRoster){
     const menu=page.locator('.tm-expense-row-menu').first();
     await menu.locator('summary').click();
     await menu.locator('button').first().click();
     const save=dialog.locator('.tm-dialog-footer .tm-primary');
     await dialog.locator('summary').click();
     await dialog.locator('[name=note]').fill('Tiền ăn trưa');
     await dialog.locator('[name=vnd-display]').fill('123000');
     await dialog.locator('summary').click();
     await page.waitForLoadState('networkidle');
     await Promise.all([page.waitForResponse(r=>r.status()===422),save.click()]);
     await page.waitForTimeout(300);
     if(variant==='before'){
       assert.equal(refreshes,0);
       assert(await save.isEnabled());
       await shot('stale');
       console.log('BASELINE stale roster',engine.name(),lang,writes.length);
       await page.close();
       continue;
     }
     assert(await save.isDisabled());
     if(offline){
       await dialog.locator('[role=alert] button').first().click();
       await page.waitForTimeout(250);
       assert(await save.isDisabled());
     }
     assert.equal(refreshes,offline?2:1);
     assert.equal(writes.length,1);
     release();
     const fix=dialog.locator('[role=alert] button').first();
     await fix.waitFor();
     assert(await save.isDisabled());
     assert.equal(await dialog.locator('[name=note]').inputValue(),'Tiền ăn trưa');
     const label=demoted ? lang==='vi'?'Đổi người trả thành tôi':'Set me as payer'
       : lang==='vi'?'Tôi trả, chỉ chia cho người còn lại':'I paid and will cover the full amount';
     assert.equal(await fix.innerText(),label);
     await shot('review');
     await fix.click();
     assert(await save.isEnabled());
     assert.equal(writes.length,1);
     await save.click();
     await dialog.waitFor({state:'hidden'});
     assert.equal(writes.length,2);
     assert.equal(writes[0].payerUid,'tuan');
     assert.equal(writes[1].payerUid,'linh');
     assert.equal(writes[1].originalAmount,123000);
     assert.equal(writes[1].note,'Tiền ăn trưa');
     assert.deepEqual(writes[1].splitWith,demoted?item.splitWith:['linh']);
     assert.notEqual(writes[0].operationId,writes[1].operationId);
     assert.deepEqual(errors,[]);
     console.log('PASS changed roster',engine.name(),lang,refreshes);
     await page.close();
     continue;
   }
   if(removal){
     const menu=page.locator('.tm-expense-row-menu').first();
     const confirm=dialog.locator('.tm-destructive');
     async function openRemoval(){
       await menu.locator('summary').click();
       await menu.locator('button.tm-danger-action').click();
       await confirm.waitFor();
     }
     await openRemoval();
     await confirm.click();
     if(reviewDelete){
       await dialog.getByRole('alert').waitFor();
       if(!retryReview&&lang==='vi'&&engine===chromium)await page.screenshot({path:'.local/launch/v4-expense-deletion-'+variant+'.png',animations:'disabled'});
       if(personal)await page.keyboard.press('Escape');
       else await dialog.locator('[data-cancel]').click();
       await dialog.waitFor({state:'detached'});
       await page.waitForLoadState('networkidle');
       const total=page.locator('.tm-ledger strong');
       const amount=/90[.,]000/;
       if(variant==='after'&&retryReview){
         await page.locator('.tm-message button').first().waitFor();
         assert.equal(await total.count(),0);
         assert.equal(await entry.count(),0);
         unavailable=false;
         await page.locator('.tm-message button').first().click();
         await page.waitForLoadState('networkidle');
       }
       await total.waitFor();
       assert.equal(await entry.count(),variant==='after'&&deleted?0:1);
       assert.equal(amount.test(await total.innerText()),variant!=='after'||!deleted);
       assert.equal(writes.length,1);
       assert.equal(writes[0].visibility,item.visibility);
       assert.deepEqual(rechecks.sort(),variant==='before'?[]:retryReview?['expenses','expenses','overview','overview']:['expenses','overview']);
       assert.deepEqual(errors,[]);
       console.log(engine.name(),lang,item.visibility,{deleted,shown:await entry.count(),rechecks});
       await page.close();
       continue;
     }
     const review=dialog.getByRole('button',{name:lang==='vi'?'Xem lại khoản chi':'Review expense'});
     await review.waitFor();
     assert.equal(await confirm.count(),0);
     assert.equal(writes.length,1);
     await shot('blocked');
     await review.click();
     await page.locator('.tm-expense-row').getByText(/125[.,]000/).waitFor();
     await openRemoval();
     await dialog.getByText(/125[.,]000/).first().waitFor();
     await shot('current');
     await confirm.click();
     await dialog.getByRole('alert').waitFor();
     await confirm.click();
     await dialog.waitFor({state:'hidden'});
     assert.equal(writes.length,3);
     assert.equal(writes[0].expectedVersion,1);
     assert.equal(writes[1].expectedVersion,2);
     assert.equal(writes[1].baseRevision,2);
     assert.notEqual(writes[0].operationId,writes[1].operationId);
     assert.deepEqual(writes[2],writes[1]);
     assert.deepEqual(errors,[]);
     await page.locator('.tm-first-expense').waitFor();
     console.log(engine.name(),lang,'PASS stale removal, refresh, exact retry');
     await page.close();
     continue;
   }
   if(conflict){
     const edit=page.locator('.tm-expense-row-menu').first();
     await edit.locator('summary').click();
     await edit.locator('button').first().click();
     await dialog.locator('summary').click();
     await dialog.locator('[name=note]').fill('Cao lầu và trà');
     await dialog.locator('summary').click();
     const save=dialog.locator('.tm-dialog-footer .tm-primary');
     await save.click();
     if(variant==='before'){
       const update=dialog.getByRole('button',{name:lang==='vi'?'Dùng phiên bản mới':'Use latest version'});
       await update.waitFor();
       await shot('conflict');
       await update.click();
     }else{
       const compare=dialog.locator('.tm-expense-conflict');
       await compare.getByText(/125[,.]000/).first().waitFor();
       assert.equal(await save.count(),0);
       if(competing){
         const update=compare.getByRole('button',{name:lang==='vi'?'Cập nhật bản nháp':'Update draft'});
         assert(await update.isDisabled());
         await compare.getByRole('button').filter({hasText:'Cao lầu và cà phê'}).click();
         assert(await update.isEnabled());
         await shot('disputed');
         if(lang==='vi')await compare.getByRole('button').filter({hasText:'Cao lầu và trà'}).click();
       } else await shot('conflict');
       await compare.getByRole('button',{name:lang==='vi'?'Cập nhật bản nháp':'Update draft'}).click();
       assert.equal(writes.length,1);
       assert.equal(await dialog.locator('[name=note]').inputValue(),competing&&lang==='en'?latest.note:'Cao lầu và trà');
       assert.equal(await dialog.locator('[name=vnd-display]').inputValue(),lang==='vi'?'125.000':'125,000');
       await shot('merged');
     }
     await save.click();
     await dialog.waitFor({state:'hidden'});
     assert.equal(writes.length,2);
     await page.waitForLoadState('networkidle');
     assert.equal(writes[1].note,competing&&lang==='en'?latest.note:'Cao lầu và trà');
     if(variant==='after')assert.equal(writes[1].expectedVersion,2);
     assert.equal(writes[1].baseRevision,2);
     assert.equal(writes[1].originalAmount,variant==='before'?90000:125000);
     assert.equal(writes[1].payerUid,variant==='before'?'tuan':'linh');
     assert.equal(reads,variant==='before'?0:1);
     assert.deepEqual(errors,[]);
     console.log(engine.name(),lang,'revision',writes[1].baseRevision,'amount',writes[1].originalAmount,'reads',reads);
     await page.close();
     continue;
   }
   if(currency){
     const edit=page.locator('.tm-expense-row-menu').first();
     await edit.locator('summary').click();
     await edit.locator('button').first().click();
     await dialog.locator('summary').click();
     const code=dialog.locator('[name=currency]');
     await code.fill('KWD');
     const amount=dialog.locator('[name=amount]:not([type=hidden])');
     await amount.fill('0.001');
     await dialog.locator('summary').click();
     await dialog.locator('.tm-dialog-footer .tm-primary').click();
     if(variant==='before'){
       assert.equal(await amount.evaluate(el=>el.validity.rangeUnderflow),true);
       assert.equal(writes.length,0);
       await shot('blocked');
       await dialog.locator('summary').click();
       await code.fill('USD');
       await amount.fill('12.345');
       await dialog.locator('summary').click();
       await dialog.locator('.tm-dialog-footer .tm-primary').click();
       await dialog.getByRole('alert').first().waitFor();
       assert.equal(writes.length,1);
       await amount.focus();
       await shot('precision');
       console.log(engine.name(),lang,'KWD 0.001 blocked, invalid USD sent');
     }else{
       await dialog.waitFor({state:'hidden'});
       assert.equal(writes.length,1);
       assert.equal(writes[0].originalAmount,0.001);
       assert.equal(writes[0].currency,'KWD');
       assert.equal(writes[0].note,item.note);
       await edit.locator('summary').click();
       await edit.locator('button').first().click();
       for(const [unit,invalid] of [['JPY','0.5'],['USD','12.345'],['KWD','0.0001']]){
         await dialog.locator('summary').click();
         await code.fill(unit);
         await amount.fill(invalid);
         await dialog.locator('summary').click();
         await dialog.locator('.tm-dialog-footer .tm-primary').click();
         await dialog.getByRole('alert').first().waitFor();
         assert.equal(writes.length,1);
         assert.equal(await amount.inputValue(),invalid);
         const bounds=await amount.boundingBox(),suffix=await dialog.locator('.tm-expense-currency').boundingBox();
         assert(bounds.x+bounds.width<=suffix.x+1);
         if(unit==='USD')await shot('precision');
       }
       await amount.fill('0.021');
       await dialog.locator('.tm-dialog-footer .tm-primary').click();
       await dialog.waitFor({state:'hidden'});
       assert.equal(writes[1].originalAmount,0.021);
       await page.locator('.tm-expense-summary .tm-text-button').first().click();
       await dialog.locator('[name=currency]').fill('JPY');
       await dialog.locator('[name=amount]').fill('0.25');
       await dialog.locator('form button').last().click();
       await dialog.getByRole('alert').first().waitFor();
       assert.equal(budgets.length,0);
       await dialog.locator('[name=currency]').fill('KWD');
       await dialog.locator('[name=amount]').fill('0.001');
       await dialog.locator('form button').last().click();
       await dialog.waitFor({state:'hidden'});
       assert.equal(budgets[0].amount,0.001);
       console.log(engine.name(),lang,'PASS KWD corrections, JPY, USD precision and budget');
     }
     assert.deepEqual(errors,[]);
     await page.close();
     continue;
   }
   hold=true;
   const menu=page.locator('.tm-expense-row-menu').first();
   await menu.locator('summary').click();await menu.locator('button').first().click();
   const summary=dialog.locator('summary'),payer=dialog.locator('select[name=payer]');
   await summary.click();await dialog.locator('[name=note]').waitFor();
   await summary.evaluate(el=>el.scrollIntoView({block:'center'}));
   const initial=await summary.innerText(),count=await payer.count();
   await shot('waiting');
   const y=(await summary.boundingBox()).y;
   release();await page.waitForLoadState('networkidle');await payer.waitFor();
   const shift=Math.abs(y-(await summary.boundingBox()).y);
   const options=await payer.locator('option').allTextContents();
   await payer.selectOption({label:lang==='vi'?'Tôi':'Me'});
   const start=Date.now();
   await summary.click();await dialog.locator('details:not([open])').waitFor();
   const collapseMs=Date.now()-start;
   await shot('selected');
   await dialog.locator('.tm-dialog-footer .tm-primary').click();await dialog.waitFor({state:'hidden'});
   await page.waitForLoadState('networkidle');await shot('ledger');
   const result=await entry.innerText();
   rows.push({lang,width,height,colorScheme,initial,count,shift,options,collapseMs,sent:writes[0].payerUid??null,result,errors});
   assert.equal(writes.length,1);assert.deepEqual(writes[0].splitWith,item.splitWith);assert.deepEqual(errors,[]);
   if(variant==='after'){
     assert(initial.includes('Tuấn'));assert.equal(count,1);assert.equal(options.length,2);
     assert.equal(writes[0].payerUid,'linh');assert(result.includes('Linh'));assert(shift<=1);
     await menu.locator('summary').click();await menu.locator('button').first().click();
     await summary.click();await payer.selectOption('tuan');
     const repeats=[];
     for(let n=0;n<8;n++){
       const t=Date.now();
       await summary.click();await dialog.locator('details:not([open])').waitFor();
       repeats.push(Date.now()-t);
       await summary.click();assert.equal(await payer.inputValue(),'tuan');
     }
     rows.at(-1).repeats=repeats;
     await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
     departed=true;
     await menu.locator('summary').click();await menu.locator('button').first().click();
     const warning=dialog.locator('[role=alert]'),save=dialog.locator('.tm-dialog-footer .tm-primary');
     await warning.waitFor();assert(await save.isDisabled());
     if(lang==='en')assert((await warning.innerText()).includes('I paid and will cover the full amount'));await shot('member-left');
     await warning.locator('button').click();assert(await save.isEnabled());
     await save.click();await dialog.waitFor({state:'hidden'});
     assert.deepEqual(writes[1].splitWith,['linh']);assert.equal(writes[1].payerUid,'linh');
     rows.at(-1).removed=true;
     assert.deepEqual(errors,[]);
   }
   await page.close();
 }
 if(changedRoster||currency||conflict||removal)return;
 await writeFile(dir+'/report.json',JSON.stringify(rows,null,2));console.log(engine.name(),rows.map(r=>[r.shift,r.collapseMs,r.sent]));
 }finally{await browser.close()}
}
try{await server.listen();for(const engine of [chromium,webkit,firefox])await run(engine)}finally{await server.close()}
