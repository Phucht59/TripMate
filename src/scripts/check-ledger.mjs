import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const transfers=process.argv.includes('--transfers');
const locale=process.argv.includes('--locale');
const server = await createServer({ root:'apps/web',cacheDir:'node_modules/.vite-ledger',plugins:(locale||transfers)&&variant==='before'?[{
 name:'ledger-before',enforce:'pre',load(id){
   if(id.endsWith('/features/Expenses.tsx'))return execFileSync('git',['show',(transfers?'c94f254':'091b298')+':src/apps/web/src/features/Expenses.tsx'],{encoding:'utf8'});
 }
}]:[],server:{ host:'127.0.0.1',port:4189,strictPort:true,hmr:false } });
const quick=process.argv.includes('--quick');
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(transfers||locale||process.argv.includes('--local')?'.local/launch/ledger-i18n/':'../docs/refinement/')+(quick?'quick':'ledger')+'/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4189',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const entry=(id,note,originalAmount,category='Ăn uống',currency='VND',visibility='shared')=>({id,note,originalAmount,category,currency,visibility,ownerUid:'linh',payerUid:'linh',splitWith:[],createdAt:1});
 const shared=[entry('1','Cao lầu',24000),entry('2','Xe sân bay',95000,'Di chuyển'),entry('3','Trà',0.1,'Ăn uống','USD'),entry('4','Bánh',0.2,'Ăn uống','USD')];
 const own=[entry('5','Cà phê riêng',49000,'Ăn uống','VND','private'),entry('6','Quà',1200,'Mua sắm','JPY','private')];
 const requests=[],writes=[];
 if(quick||locale)await page.addInitScript(()=>localStorage.setItem('tripmate.language','en'));
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   if(quick && path.startsWith('/operations/'))return r.fulfill({status:404,json:{code:'unavailable'}});
   if(quick && path.endsWith('/expenses') && r.request().method()==='POST'){
     writes.push(r.request().postDataJSON());
     return writes.length===1?r.fulfill({status:503,json:{code:'authority-unavailable'}}):r.fulfill({json:{id:'retry'}});
   }
   if(transfers && /\/(settlements|budget)$/.test(path)){
     const body=r.request().postDataJSON();
     writes.push(body);
     return writes.length===1?r.fulfill({status:503,json:{code:'authority-unavailable'}}):r.fulfill({json:{ok:true}});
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
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', '/trips/'+id+'/expenses');dispatchEvent(new PopStateEvent('popstate'))},id);
 const button=name=>page.getByRole('button',{name,exact:true});
 const total=()=>page.locator('.tm-expense-list .tm-ledger > strong, .tm-stack > .tm-ledger:not(aside *) > strong').innerText();
 const wait=note=>page.getByText(note,{exact:true}).first().waitFor();
 await go('group');await wait('Cao lầu');await page.locator('.tm-ledger').first().waitFor();
 if(transfers){
   const mark=button('Đánh dấu đã tất toán');
   const dialog=page.locator('dialog[open]');
   await mark.scrollIntoViewIfNeeded();
   const capture=async()=>{if(engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/v4-transfer-'+variant+'.png'})};
   if(variant==='before')await capture();
   await mark.click();
   if(variant==='after'){
     await dialog.getByText('Tuấn → Linh').waitFor();
     assert.match(await dialog.innerText(),/12[.]000/);
     await capture();
     await button('Hủy').click();await dialog.waitFor({state:'hidden'});
     assert.equal(writes.length,0);
     await mark.click();await button('Xác nhận đã chuyển').click();
   }
   await page.locator('.tm-message').waitFor();
   if(variant==='after'){await button('Hủy').click();await dialog.waitFor({state:'hidden'})}
   await button('Sửa ngân sách').click();await button('Lưu ngân sách').click();
   await dialog.waitFor({state:'hidden'});
   assert.equal(writes.length,2);
   assert.equal(writes[0].operationId===writes[1].operationId,variant==='before');
   if(variant==='after'){
     await mark.click();await button('Xác nhận đã chuyển').click();await dialog.waitFor({state:'hidden'});
     assert.deepEqual(writes[0],writes[2]);
     await mark.click();await button('Xác nhận đã chuyển').click();await dialog.waitFor({state:'hidden'});
     assert.notEqual(writes[0].operationId,writes[3].operationId);
   }
   assert.deepEqual(report.errors,[]);
   console.log(engine.name(),theme,variant,'shared key',writes[0].operationId===writes[1].operationId);
   return;
 }
 if(locale){
   const categories=page.locator('.tm-expense-filters button');
   const heading=page.locator('.tm-expense-list .tm-ledger h3');
   const scope=page.locator('.tm-ledger-scope button');
   const language=lang=>page.evaluate(async lang=>(await import('/src/lib/language.ts')).useLanguage.getState().select(lang),lang);
   const en=['Transport','Lodging','Food & drink','Admission','Shopping','Other'];
   assert.deepEqual((await categories.allInnerTexts()).slice(1),en);
   for(const index of [3,1,2,4,5,6]){
     await categories.nth(index).click();
     for(const mode of [1,0]){
       await scope.nth(mode).click();
       await heading.waitFor();
       const label=en[index-1];
       const text=await heading.innerText();
       assert.equal(await categories.nth(index).getAttribute('aria-pressed'),'true');
       if(variant==='before')assert(!text.endsWith(label));
       else assert.equal(text,(mode?'Personal spending':'Shared spending')+' · '+label);
       if(mode)assert.equal(await page.locator('.tm-expense-summary').count(),0);
       if(index===3){
         await wait(mode?'Cà phê riêng':'Cao lầu');
         if(!mode&&variant==='after')assert.match(await page.locator('.tm-expense-summary .tm-ledger p').innerText(),/^Left\s+₫81,000/);
         assert.match(await total(),mode?/49,000/:/24,000/);
         if(!mode)assert.match(await total(),/0\.30/);
         await page.evaluate(()=>document.fonts.ready);
         await shot(mode?'personal-en':'shared-en');
       }
       const reads=requests.length;
       await language('vi');
       await button('Chi phí chung').waitFor();
       assert.equal(await heading.innerText(),(mode?'Đã chi riêng':'Đã chi chung')+' · '+await categories.nth(index).innerText());
       await language('en');
       await button('Shared expenses').waitFor();
       assert.equal(await heading.innerText(),text);
       assert.equal(requests.length,reads);
       assert.equal(await page.locator('.tm-expense-row').count(),mode?Number([3,5].includes(index)):index===3?3:Number(index===1));
     }
   }
   await categories.last().evaluate(el=>el.parentElement.scrollLeft=el.parentElement.scrollWidth);
   await button('All categories').click();
   await wait('Cao lầu');
   await page.waitForTimeout(180);
   const shown=await categories.first().evaluate(el=>{
     const strip=el.parentElement.getBoundingClientRect();
     const active=el.getBoundingClientRect();
     return active.left>=strip.left-1&&active.right<=strip.right+1;
   });
   await shot('reset');
   console.log('RESET',engine.name(),theme,shown);
   assert.equal(shown,variant==='after');
   assert.equal(await categories.first().getAttribute('aria-pressed'),'true');
   if(variant==='after'){
     await page.setViewportSize({width:1440,height:844});
     await categories.last().click();
     await page.setViewportSize({width:320,height:740});
     await page.waitForFunction(()=>{
       const selected=document.querySelector('.tm-expense-filters [aria-pressed=true]');
       return selected?.textContent==='Other'&&selected.getBoundingClientRect().right<=innerWidth;
     });
     await language('vi');
     await button('Chi phí chung').waitFor();
     await page.waitForTimeout(180);
     assert(await categories.last().evaluate(el=>el.getBoundingClientRect().right<=el.parentElement.getBoundingClientRect().right+1));
   }
   assert.deepEqual(report.errors,[]);
   console.log('PASS ledger language',variant,engine.name(),theme,12);
   return;
 }
 if(quick){
   const trigger=button('Quick expense');
   const dialog=page.getByRole('dialog');
   const amount=dialog.locator('[name=vnd-display]');
   for(const width of [320,390,768,1440]){
     await page.setViewportSize({width,height:780});
     await trigger.scrollIntoViewIfNeeded();
     const box=await trigger.boundingBox();
     report.matrix.push({width,target:[box.width,box.height]});
   }
   await page.setViewportSize({width:320,height:700});
   await trigger.click();
   if(variant==='after'){
     for(const bad of ['12.5','12,5','12,34,000']){
       await amount.fill(bad);
       assert.equal(await dialog.locator('input[type=hidden][name=amount]').inputValue(),'');
       assert.equal(await amount.evaluate(el=>el.checkValidity()),false);
     }
     await amount.fill('123,000');
     assert.equal(await dialog.locator('input[type=hidden][name=amount]').inputValue(),'123000');
     await amount.fill('');
     await amount.pressSequentially('123000');
     await dialog.locator('summary').getByText(/You paid/).waitFor();
   }else await amount.fill('123000');
   report.display=await amount.inputValue();
   report.categories=await dialog.locator('.tm-chip').allInnerTexts();
   if(variant==='after'){
     const summary=dialog.locator('summary');
     report.summaryLayout=await summary.evaluate(el=>({
       display:getComputedStyle(el).display,
       arrow:getComputedStyle(el,'::after').gridRow,
       height:el.getBoundingClientRect().height,
     }));
     assert.equal(report.summaryLayout.display,'grid');
     assert(report.summaryLayout.height>=44);
     assert.equal(report.summaryLayout.arrow,'1 / 3');
   }
   await shot('amount');
   await dialog.locator('.tm-chip').nth(1).click();
   await dialog.locator('summary').click();
   const note=dialog.locator('[name=note]');
   await note.fill('Nhà ven sông');
   const member=dialog.locator('fieldset input[type=checkbox]').last();
   await member.check();
   await dialog.locator('summary').click();
   if(variant==='after')assert((await dialog.locator('summary').innerText()).includes('Split with 1 person'));
   for(const [width,height,scale] of [[320,568,1.25],[390,360,1],[768,600,1],[1440,900,1],[320,700,1]]){
     await page.setViewportSize({width,height});
     await page.evaluate(scale=>document.documentElement.style.fontSize=scale*100+'%',scale);
     await dialog.locator('.tm-dialog-body').evaluate(el=>el.scrollTop=0);
     const layout=await dialog.evaluate(el=>({
       width:innerWidth,height:innerHeight,
       overflow:[...el.querySelectorAll('.tm-chip,.tm-dialog-body,.tm-dialog-footer,.tm-dialog-header,summary')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.tagName),
       visible: [...el.querySelectorAll('.tm-dialog-footer button')].every(btn=>{
         const r=btn.getBoundingClientRect();
         return r.top>=0&&r.bottom<=innerHeight&&btn.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
       })
     }));
     report.matrix.push(layout);
     assert.equal(await amount.inputValue(),report.display);
     await shot('sheet-'+height);
   }
   await dialog.locator('summary').click();
   assert(await member.isChecked());
   assert.equal(await note.inputValue(),'Nhà ven sông');
   await button('Save expense').click();
   await button('Check & retry').waitFor();
   assert.equal(await note.inputValue(),'Nhà ven sông');
   await button('Check & retry').click();
   await dialog.waitFor({state:'hidden'});
   assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
   assert.equal(writes[0].category,'Lưu trú');assert.equal(writes[0].originalAmount,123000);
   assert.equal(writes[0].note,'Nhà ven sông');assert.deepEqual(writes[0].splitWith,['tuan']);
   report.retry=true;
   if(variant==='after'){
     await page.evaluate(async()=>{const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select('vi')});
     await button('Ghi nhanh chi phí').click();
     await amount.fill('12,5');
     assert.equal(await amount.evaluate(el=>el.checkValidity()),false);
     await amount.fill('123.000');
     assert.equal(await dialog.locator('input[type=hidden][name=amount]').inputValue(),'123000');
     await amount.fill('');
     await amount.pressSequentially('123000');
     report.viDisplay=await amount.inputValue();
     assert.equal(report.viDisplay,'123.000');
     await shot('vietnamese');
   }
   await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
   console.log(engine.name(),theme,report.display,report.matrix.filter(r=>r.overflow?.length||r.visible===false));
   if(variant==='after'){
     assert.deepEqual(report.errors,[]);
     assert.deepEqual(report.categories,['Transport','Lodging','Food & drink','Admission','Shopping','Other']);
     assert.equal(report.display,'123,000');
     assert(report.matrix.every(row=>row.target?Math.min(...row.target)>=44-0.00001:!row.overflow.length&&row.visible));
   }
   return;
 }
 if(variant==='after'){
   report.currencyMarks=await page.evaluate(()=>{
     const nodes=[...document.querySelectorAll('main *')].filter(el=>el.getClientRects().length&&
       [...el.childNodes].some(node=>node.nodeType===Node.TEXT_NODE&&node.textContent.includes('₫')));
     return nodes.map(el=>{
       const decorations=[];
       for(let ancestor=el;ancestor;ancestor=ancestor.parentElement){
         const line=getComputedStyle(ancestor).textDecorationLine;
         if(line!=='none')decorations.push(line);
       }
       return {text:el.textContent.trim(),decorations};
     });
   });
   assert(report.currencyMarks.length>0);
   assert(report.currencyMarks.every(mark=>!mark.decorations.length),JSON.stringify(report.currencyMarks));
 }
 await shot('group');
 await button('Ăn uống').click();report.food=await total();await shot('food');
 await button('Chỉ mình tôi').click();await wait('Cà phê riêng');
 report.private=await total();report.privateFood=await button('Ăn uống').count();await shot('private');
 if(variant==='after'){
   assert.match(report.food,/24.000/);assert.match(report.food,/0,30/);assert.match(report.private,/49.000/);
   assert.equal(await page.locator('.tm-expense-row').count(),1);
   assert.equal(await page.locator('.tm-balance,progress').count(),0);
   await button('Tất cả').click();assert.match(await total(),/1.200/);
   await button('Di chuyển').click();assert.equal(await page.locator('.tm-expense-row').count(),0);
   await button('Ghi nhanh chi phí').click();
   const dialog=page.getByRole('dialog');
   assert(await dialog.getByRole('checkbox',{name:'Chỉ mình tôi'}).isChecked());
   assert.equal(await dialog.getByRole('button',{name:'Di chuyển'}).getAttribute('aria-pressed'),'true');
   await shot('private-add');
   await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
   await button('Ăn uống').click();
 }
 await button('Chi phí chung').click();await wait('Cao lầu');
 report.kept=await button('Ăn uống').getAttribute('aria-pressed');
 await shot('back');
 for(const width of widths){
   await page.setViewportSize({width,height:844});
   const row=await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,clipped:[...document.querySelectorAll('.tm-expense-row,.tm-ledger,.tm-amount')].some(x=>x.scrollWidth>x.clientWidth+1)}));
   report.matrix.push(row);
   if([320,768,1440].includes(width))await shot('ledger-'+width);
 }
 await go('solo');await page.locator('.tm-balance').waitFor({state:'detached'});await wait('Cao lầu');await shot('solo');
 if(variant==='after'){
   assert.equal(report.kept,'true');
   assert.equal(await page.locator('.tm-balance').count(),0);
   assert.equal(await page.getByText('Cà phê riêng').count(),0);
   await go('paged');await wait('Cao lầu');await wait('Đã tải một phần');
   await button('Tải thêm').last().click();await wait('Bánh');assert.match(await total(),/0,30/);
   await go('reader');await page.getByText(/Chi phí không khả dụng/).waitFor();
   assert(!requests.some(x=>x.includes('/reader/')));
 }
 report.requests=requests;
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 const issues=report.matrix.filter(x=>x.overflow||x.clipped);
 console.log(engine.name(),theme,report.food,report.private,report.kept,report.errors,issues);
 if(variant==='after'){assert.deepEqual(report.errors,[]);assert.deepEqual(issues,[])}
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
