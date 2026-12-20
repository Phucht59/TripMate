import {openFixture} from './v5-fixture.mjs';
import {execFileSync} from 'node:child_process';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,rename} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({plugins:variant==='before'?[{name:'v5-reference',enforce:'pre',load(id){
 const file=id.split('/apps/web/src/')[1];
 if(['features/Community.tsx','features/PostCard.tsx','lib/postOpen.ts','journal.css'].includes(file))
   return execFileSync('git',['show','b23078f:src/apps/web/src/'+file],{encoding:'utf8'});
}}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4188,strictPort:true,hmr:false,proxy:{'/v1':{bypass:()=>false}}}});
async function run(engine,theme){
const social=process.argv.includes('--social');
const out=(social?'.local/v5-social/':'../docs/refinement/frames/v5/')+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({hasTouch:social,viewport:{width:390,height:844},colorScheme:theme,recordVideo:{dir:'.local/v5-video',size:{width:390,height:844}}});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const qa=await openFixture(p,social);
 const {post,writes}=qa;
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});

 const images=p.locator('.tm-photo-story img'),viewer=p.locator('.tm-detail-photo img');
 const dialog=p.locator('.tm-detail-discussion'),field=dialog.locator('textarea');
 const btn=name=>p.locator("dialog").getByRole('button',{name,exact:true});
 const ready=()=>p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
 await images.first().waitFor();await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(400);await shot('feed');

 await images.first().click();await ready();
 const swipe=async(dx,dy)=>{
   const grid=p.locator('.tm-detail-photo .tm-media-grid');
   for(let i=0;i<=8;i++){
     const touch={identifier:1,clientX:190+dx*i/8,clientY:400+dy*i/8};
     await grid.dispatchEvent(!i?'touchstart':i===8?'touchend':'touchmove',{touches:i===8?[]:[touch],changedTouches:[touch]});
     await p.waitForTimeout(32);
   }
 };
 for(let i=0;i<2;i++){if(engine===chromium)await swipe(-135,3);else await btn('Ảnh tiếp theo').click();await ready()}
 assert.match(await p.locator('.tm-gallery-nav').innerText(),/3 \/ 5/);
 await p.waitForTimeout(350);await shot('third');
 assert.deepEqual(errors,[]);
 console.log(engine.name(),await viewer.boundingBox());
 if(variant==='after'){
   assert.match(await p.locator('.tm-photo-context small').innerText(),/Địa điểm của bài viết/);
   await viewer.click();
   await p.locator('.tm-photo-pin').waitFor({state:'hidden'});
   await viewer.click();
   const pull=async(selector,x,dx,dy,cancel=false)=>{
     const el=p.locator(selector);
     const point=(n)=>({identifier:4,clientX:x+dx*n,clientY:400+dy*n});
     for(const [event,n] of [['touchstart',0],['touchmove',0.5],['touchmove',1],[cancel?'touchcancel':'touchend',1]]){
       const touches=[point(n)];
       const init={touches:event==='touchstart'||event==='touchmove'?touches:[],changedTouches:touches};
       if(await p.evaluate(()=>typeof Touch==='function')) await el.dispatchEvent(event,init);
       else await el.evaluate((node,{event,init})=>node.dispatchEvent(Object.assign(new Event(event,{bubbles:true}),init)),{event,init});
     }
   };
   if(social){
     await pull('.tm-photo-pin',8,0,-65);
     await pull('.tm-photo-pin',90,85,-65);
     await pull('.tm-photo-pin',90,0,-65,true);
     assert.equal(await p.getByRole('button',{name:/Miền Trung/}).count(),0);
     await pull('.tm-photo-pin',90,0,-65);
   }else await p.locator('.tm-photo-pin').click();
   await p.getByRole('button',{name:/Miền Trung/}).click();
   const panel=p.locator('.tm-group-ideas');
   assert.equal(await panel.locator('input:not([type=checkbox])').first().inputValue(),post.location);
   if(social)await p.waitForFunction(()=>[...document.querySelectorAll('.tm-group-ideas .tm-proposal-photo img')].filter(i=>i.naturalWidth).length>=2);
   await shot('draft');
   await panel.locator('summary').click();
   await panel.locator('.tm-day-rail button').nth(1).click();
   const clock=panel.locator('[name=time]');
   const choices=panel.locator('.tm-time-choices');
   await choices.getByText('15:00').click();
   assert.equal(await clock.inputValue(),'15:00');
   assert.match(await panel.locator('.tm-day-rail ol').innerText(),/15:00.*Hải đăng[\s\S]*18:30/);
   await choices.getByText('Chưa chốt giờ').click();
   assert.equal(await clock.inputValue(),'');
   assert.equal(await panel.locator('[data-preview=true]').count(),0);
   await clock.fill('18:30');
   await panel.locator('[data-clash=true]').waitFor();
   await shot('schedule');
   assert.deepEqual(writes,[]);
   await panel.getByRole('button',{name:'Gửi đề xuất'}).click();
   await panel.getByText('Vừa gửi đề xuất').waitFor();
   assert.equal(writes.length,1);
   assert.equal(writes[0].location,post.location);
   assert.deepEqual(Object.keys(writes[0]).sort(),['action','baseRevision','location','operationId','photo']);
   assert.deepEqual(writes[0].photo,{postId:post.id,mediaId:'three'});
   await panel.locator('summary').focus();
   await p.keyboard.press('Escape');await p.waitForTimeout(300);
   await p.getByRole('button',{name:/Miền Trung/}).waitFor();
   await p.keyboard.press('Escape');await p.waitForTimeout(300);
   await p.getByRole('button',{name:/Miền Trung/}).waitFor({state:'hidden'});
   if(social){
     const reads=qa.thirdReads;
     await pull('.tm-thread-pull',300,0,-65);
     const grip=p.locator('.tm-thread-collapse');
     await grip.waitFor();
     assert.match(await grip.innerText(),/Vịnh Hạ Long/);
     assert.match(await grip.innerText(),/3 \/ 5/);
     assert.equal(qa.thirdReads,reads);
     assert((await viewer.boundingBox()).width<=60);
     const more=dialog.locator('.tm-caption-toggle');
     await more.click();
     assert.equal(await more.getAttribute('aria-expanded'),'true');
     await more.click();
     await pull('.tm-thread-collapse',140,0,75);
     await p.locator('.tm-thread-pull').focus();
     await p.keyboard.press('Enter');
     await grip.waitFor();
     assert(await p.locator('.tm-view-toggle').evaluate(el=>el===document.activeElement));
     await grip.focus();
     await p.keyboard.press('Enter');
     assert(await p.locator('.tm-view-toggle').evaluate(el=>el===document.activeElement));
     await btn('Thảo luận').waitFor();
     assert.equal(qa.thirdReads,reads);
   }
   await btn('Thảo luận').click();
   await field.fill('Hẹn mấy giờ?');
   await p.locator('.tm-discussion-picker summary').click();
   await p.locator('.tm-discussion-picker input').first().fill('Bến cũ, ngõ 15');
   await p.locator('.tm-comment-custom').click();
   if(social){
     const before=qa.thirdReads;
     await btn('Theo dõi').click();
     await btn('Bỏ theo dõi').waitFor();
     await dialog.locator('.tm-heart').click();
     await dialog.locator('.tm-heart[aria-pressed=true]').waitFor();
     await btn('Lưu bài viết').click();
     await btn('Bỏ lưu').waitFor();
     assert.equal(qa.thirdReads,before);
     const authorLink=dialog.locator('a[href="/u/mai-an"]').first();
     await authorLink.click();
     await p.waitForURL('**/u/mai-an');
     await p.getByRole('button',{name:'Nhắn tin',exact:true}).click();
     await p.waitForURL('**/inbox/direct');
     await p.locator('.tm-chat-input').waitFor();
     await p.goBack();
     await p.waitForURL('**/u/mai-an');
     await p.goBack();
     await p.waitForURL('**/posts/post-one');
     await field.waitFor();
     assert.equal(await field.inputValue(),'Hẹn mấy giờ?');
     await ready();
     await shot('returned');
   }
   await btn('Xem ảnh').click();
   assert.match(await p.locator('.tm-gallery-nav').innerText(),/3 \/ 5/);
   await btn('Thảo luận').click();
   assert.equal(await field.inputValue(),'Hẹn mấy giờ?');
   assert.match(await p.locator('.tm-comment-chips').innerText(),/Bến cũ/);
   await btn('Xem ảnh').click();
   if(engine===chromium){
     await swipe(1,-150);
     await p.waitForURL('**/posts/post-two');
     await ready();
     assert.equal(await p.locator('.tm-photo-pin').count(),0);
     await swipe(0,150);
     await p.waitForURL('**/posts/post-one');
     await ready();
     assert.match(await p.locator('.tm-gallery-nav').innerText(),/3 \/ 5/);
     await swipe(-30,2);
     assert.match(await p.locator('.tm-gallery-nav').innerText(),/3 \/ 5/);
   }
   await p.emulateMedia({reducedMotion:'reduce'});
   for(const width of [320,768,1440,390]){
     await p.setViewportSize({width,height:844});
     await p.waitForTimeout(150);
     assert(await p.locator('.tm-photo-pin').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
     assert.equal(Math.round((await viewer.boundingBox()).width),width);
     assert.equal(await p.locator('.tm-detail-photo .tm-media-grid').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
     if(width===320){
       await p.locator('html').evaluate(el=>el.style.fontSize='125%');
       assert(await p.locator('.tm-photo-pin span').evaluate(el=>el.getBoundingClientRect().width>60));
       assert(await p.locator('.tm-thread-pull').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
       await p.locator('html').evaluate(el=>el.style.removeProperty('font-size'));
     }
   }
   if(social){
     for(const [id,width,height] of [['portrait',338,506],['wide',960,320],['night',1440,1080]]){
       await btn('Ảnh tiếp theo').click();
       await ready();
       assert.deepEqual(await viewer.evaluate(img=>[img.naturalWidth,img.naturalHeight,getComputedStyle(img).objectFit]),[width,height,'contain']);
       await shot(id);
     }
     for(let i=0;i<2;i++){await btn('Ảnh tiếp theo').click();await ready()}
     assert.match(await p.locator('.tm-gallery-nav').innerText(),/3 \/ 5/);
     await p.context().setOffline(true);
     await viewer.waitFor({state:'hidden'});
     await p.locator('.tm-photo-pin').waitFor({state:'hidden'});
     qa.withdraw();
     const denied=p.waitForResponse(r=>r.url().endsWith('/posts/post-one')&&r.status()===404);
     await p.context().setOffline(false);
     await denied;
     await p.waitForTimeout(600);
     assert.equal(await viewer.count(),0);
     assert.equal(await p.locator('.tm-photo-pin').count(),0);
   }
 }
 assert.deepEqual(errors,[]);
 const file=await p.video().path();
 await p.context().close();
 await rename(file,out+'/flow.webm');
}finally{await b.close()}
}
await srv.listen();
try{await run(chromium,'light');if(process.argv.includes('--all')){await run(webkit,'dark');await run(firefox,'light')}}finally{await srv.close()}
