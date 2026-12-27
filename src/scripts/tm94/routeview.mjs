import assert from 'node:assert/strict';
import {firefox,webkit} from 'playwright-core';
import {newPlan,ownerOf} from './trip-fixture.mjs';

export async function run({p,wait,record,shot,f,baseURL}){
 const before=process.env.TRIPMATE_TM94_BEFORE==='on';
 const phase=before?'before-':'after-';
 const errors=[];
 p.on('pageerror',e=>errors.push(e.name));
 p.setDefaultTimeout(8000);
 const owner=await ownerOf(p);
 const {path,add,id,date,read}=await newPlan(owner,{title:'Hạ Long bên bạn',destination:'Hạ Long'});
 await add({time:'07:30',title:'Ăn sáng',location:'Bãi Cháy',sharedNote:'Gặp ở sảnh khách sạn'},'Chỉ mình tôi','morning');
 await add({time:'09:30',title:'Bảo tàng Quảng Ninh',placeId:'vn-bao-tang-quang-ninh'},'','museum');
 await add({time:'18:00',title:'Đón hoàng hôn',location:'Cầu Bãi Cháy'},'','sunset');
 const size=async(width,height,colorScheme='light')=>{
   await p.setViewportSize({width,height});await p.emulateMedia({colorScheme,reducedMotion:'reduce'});
 };
 const settle=async()=>{await p.evaluate(()=>document.fonts.ready);await wait(390)};
 const capture=async name=>{
   await settle();
   const measures=await p.evaluate(()=>{
     const find=selector=>document.querySelector(selector);
     const box=selector=>find(selector)?.getBoundingClientRect();
     const practical=box('#practical'),rows=[...document.querySelectorAll('.tm-plan-line .tm-plan-row')].map(e=>e.getBoundingClientRect());
     const floor=box('.tm-mobile-bottom')?.top||innerHeight;
     return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,
      practical:practical&&Math.round(practical.height),next:practical&&Math.round(practical.bottom),
      start:rows[0]&&Math.round(rows[0].y),rowsVisible:rows.filter(r=>r.top>=0&&r.bottom<=floor).length,
      rows:rows.map(b=>Math.round(b.height)),broken:[...document.images].filter(el=>el.complete&&el.currentSrc&&!el.naturalWidth).length};
   });
   await record({name:phase+name,...measures});await shot(p,phase+name);
   assert.ok(measures.overflow<=1&&!measures.broken,name+' geometry');
   if(!before && ['practical','night-info','small-info'].includes(name))assert.ok(measures.practical<180,name+' compact');
   if(!before && ['day','night'].includes(name))assert.equal(measures.rowsVisible,4,name+' all stops');
 };
 const rows=p.locator('.tm-plan-line .tm-plan-row');
 const open=async url=>{await p.goto(url);await rows.first().waitFor();await settle()};
 const practical=p.locator('#practical');
 const goPractical=async()=>{await p.goto('/places/ha-long?chapter=practical');await practical.waitFor();await settle()};
 try{
   await size(390,844);
   await goPractical();await capture('practical');
   if(!before){
     const sources=practical.locator('.tm-visit-details>summary');
     const current=()=>p.locator('.tm-place-index button[aria-current]').getAttribute('data-chapter');
     assert.equal(await current(),'practical');
     const inset=await practical.evaluate(el=>el.getBoundingClientRect().top-document.querySelector('.tm-place-index').getBoundingClientRect().bottom);
     await record({chapterGap:inset});assert.ok(inset>=0 && inset<=18,'practical gap '+inset);
     assert.doesNotMatch(await practical.innerText(),/Hãy hỏi|Chưa xác nhận|107\.2|wikipedia|lumoplank|CC0/);
     assert.match(await practical.innerText(),/Vịnh Hạ Long/);
     await p.keyboard.press('Tab');assert.ok(await sources.evaluate(n=>n===document.activeElement));
     await p.keyboard.press('Space');
     await practical.locator('.tm-photo-source').waitFor();
     const text=await practical.innerText();
     for(const fact of ['107.2','wikipedia','lumoplank','CC0','Chưa xác nhận'])assert.ok(text.includes(fact),fact);
     assert.equal(await practical.locator('.tm-visit-map').count(),0);
     await capture('sources');assert.equal(await current(),'practical');
     await p.keyboard.press('Enter');
     await practical.locator('.tm-photo-source').waitFor({state:'hidden'});
     await record({disclosure:true,credit:true,unknownDestinationNoDirections:true});
   }
   await practical.locator('.tm-primary').click();
   const form=p.locator('dialog.tm-add-to-trip');
   await form.locator('select').first().selectOption(id);
   await capture('pick');
   const day=form.locator('input[type=date]');
   if(before)await day.fill(date(1));
   else{
     const shortcuts=form.locator('.tm-trip-shortcuts button');
     assert.equal(await shortcuts.count(),2);
     await shortcuts.last().click();assert.equal(await day.inputValue(),date(2));
     await shortcuts.first().click();assert.equal(await day.inputValue(),date(1));
     assert.equal(await shortcuts.first().getAttribute('aria-pressed'),'true');
     assert.equal((await read()).activities.length,3);
   }
   await form.locator('input[type=time]').fill('13:30');
   await capture('slot');await form.getByRole('button',{name:'Thêm vào lịch',exact:true}).click();
   await rows.filter({hasText:'Vịnh Hạ Long'}).first().waitFor();
   await capture('landed');
   const items=(await read()).activities.filter(a=>a.placeId==='ha-long');
   assert.equal(items.length,1);assert.equal(items[0].time,'13:30');
   await record({placedOnce:true,day:items[0].date,at:items[0].time});
   await open(path);await capture('day');
   if(!before){
     assert.equal(await rows.locator('.tm-stop-hours').count(),0);
     assert.equal(await p.locator('.tm-stop-next').count(),0);
     assert.match(await p.locator('.tm-first-pin').getAttribute('aria-label'),/Thiếu 2 ghim/);
     assert.match(await rows.first().innerText(),/Gặp ở sảnh/);
     assert.doesNotMatch(await rows.first().innerText(),/Chỉ mình tôi/);
     const review=p.locator('.tm-day-review');
     const hitArea=await p.locator('.tm-itinerary-primary').evaluate(node=>
       [...node.querySelectorAll(':scope>button,.tm-day-review>summary')].every(el=>{
         const r=el.getBoundingClientRect();
         return r.width>=44 && r.height>=44 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
       }));
     assert.equal(hitArea,true);
     await review.locator(':scope>summary').click();
     await review.locator('.tm-day-estimates summary').click();
     await capture('estimates');
     assert.match(await review.innerText(),/4 hoạt động tạm tính 60 phút/);
     await review.locator(':scope>summary').click();
     await record({oncePerDay:true,firstMissing:true});
   }
   await rows.filter({hasText:'Vịnh Hạ Long'}).click();await p.locator('.tm-activity-note').waitFor();
   await capture('edit');await p.keyboard.press('Escape');
   await p.locator('.tm-plan-day-list button').nth(1).click();await p.locator('.tm-day-start').waitFor();
   await capture('empty');
   await open('/trips/'+f.tripId+'/planner');await capture('busy');
   await size(320,700);await open(path);await capture('small');
   await goPractical();await capture('small-info');
   if(!before){
     await practical.locator('.tm-primary').click();
     await form.locator('select').first().selectOption(id);await capture('small-pick');
     await p.keyboard.press('Escape');await form.waitFor({state:'hidden'});
   }
   await size(390,844,'dark');await goPractical();await capture('night-info');
   await open(path);await capture('night');
   await size(1440,900);await open(path);await capture('desktop');
   await goPractical();await capture('desktop-info');
   await p.goto('/places/ha-long');await p.locator('.tm-story-head').first().waitFor();await capture('overview');
   if(!before){
     await size(390,844);
     await add({title:'Vé tàu',time:'13:35',visit:{minutes:45,windows:[]}},'','ticket');
     await open(path);await capture('conflict');
     assert.match(await p.locator('.tm-day-review>summary').innerText(),/hoạt động ngoài khung giờ/);
     assert.match(await p.locator('.tm-overlap').first().innerText(),/Trùng giờ/);
     assert.match(await rows.filter({hasText:'Vé tàu'}).innerText(),/Đóng cả ngày/);
     await record({closed:true,overlap:true});
     await size(320,700);
     await p.evaluate(()=>{document.documentElement.style.fontSize='125%'});
     await capture('large-conflict');
     const alert=await p.locator('.tm-day-review>summary small').boundingBox();
     const pin=await p.locator('.tm-first-pin').boundingBox();
     assert.ok(alert.y+alert.height<=pin.y,'the alert must finish above the affected activity and its pin shortcut');
     await p.evaluate(()=>{document.documentElement.style.fontSize=''});
     for(const [width,height] of [[390,844],[1440,900]]){
       await size(width,height);
       await p.goto('/community?feed=following');
       const suggestions=p.locator('.tm-discover-authors article');
       await suggestions.first().waitFor();await settle();await capture('following-'+width+'-light');
       const preview=await suggestions.locator('.tm-author-sample').evaluateAll(links=>links.map(link=>({
         image:!!link.querySelector('img'),title:!!link.querySelector('strong'),post:link.pathname.startsWith('/posts/')
       })));
       assert.ok(preview.every(row=>row.post && (!row.image||row.title)));
       await record({width,preview});
     }
   }
   if(!before)for(const [engine,host] of [['webkit',webkit],['firefox',firefox]]){
     const browser=await host.launch({headless:true});
     try{
       const ctx=await browser.newContext({baseURL,viewport:{width:390,height:844},hasTouch:true,locale:'vi-VN',
         ignoreHTTPSErrors:true,serviceWorkers:'block',timezoneId:'Asia/Ho_Chi_Minh',reducedMotion:'reduce'});
       await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
       const tab=await ctx.newPage();tab.setDefaultTimeout(12000);
       tab.on('pageerror',e=>errors.push(engine+' '+e.name));
       await tab.goto('/trips');await tab.locator('[name=email]').fill(f.accounts[0]);await tab.locator('[name=password]').fill(f.password);
       await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();await tab.waitForURL('**/trips');
       const check=async(name,ready)=>{
         await tab.locator(ready).first().waitFor();await tab.waitForTimeout(460);
         const overflow=await tab.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
         await shot(tab,engine+'-'+name);await record({engine,name,overflow});assert.ok(overflow<=1,engine+' '+name);
       };
       await tab.goto('/places/ha-long?chapter=practical');await check('practical','#practical');
       const toggle=tab.locator('.tm-visit-details>summary');
       await toggle.tap();await tab.locator('.tm-photo-source').waitFor();await toggle.tap();
       await tab.locator('#practical .tm-primary').tap();
       await tab.locator('dialog.tm-add-to-trip select').first().selectOption(id);
       await tab.locator('.tm-trip-shortcuts button').first().tap();
       await check('pick','.tm-trip-shortcuts button[aria-pressed=true]');
       await tab.goto(path);await check('day','.tm-plan-row');
       await tab.locator('.tm-first-pin').tap();
       await tab.locator('.tm-activity-note').waitFor();
       assert.equal(await tab.locator('.tm-writing-title input').inputValue(),'Ăn sáng');
       await tab.goto('/community?feed=following');await check('following','.tm-discover-authors article');
     }finally{await browser.close()}
   }
   await record({errors});assert.deepEqual(errors,[]);
 }catch(e){await shot(p,phase+'failure');throw e}
}
