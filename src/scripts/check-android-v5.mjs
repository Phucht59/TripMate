// Run from src with an isolated Android Studio AVD on emulator-5584.
// adb -s emulator-5584 reverse tcp:4188 tcp:4188
// adb -s emulator-5584 forward tcp:9423 localabstract:chrome_devtools_remote
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {openFixture} from './v5-fixture.mjs';

const adb=(...args)=>execFileSync('adb',['-s','emulator-5584',...args],{maxBuffer:16000000});
const shell=(...args)=>adb('shell',...args).toString().trim();
assert.equal(shell('getprop','ro.kernel.qemu'),'1');
assert.equal(shell('getprop','ro.boot.qemu.avd_name'),'TripMate_Pixel_API35');
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4188,strictPort:true,hmr:false,proxy:{'/v1':{bypass:()=>false}}}});
assert.equal(shell('wm','size'),'Physical size: 1080x2400');
const dir='.local/android-qa/results';
await mkdir(dir,{recursive:true});
await server.listen();
let browser,p;
const shot=async name=>writeFile(dir+'/'+name+'.png',adb('exec-out','screencap','-p'));
try{
 browser=await chromium.connectOverCDP('http://127.0.0.1:9423',{noDefaults:true});
 const ctx=browser.contexts()[0];
 const targets=await (await fetch('http://127.0.0.1:9423/json/list')).json();
 const local=url=>url.startsWith('http://127.0.0.1:4188/');
 p=ctx.pages().find(page=>local(page.url()) || (page.url().startsWith('chrome-error:') &&
   ctx.pages().length===1 && targets.some(target=>local(target.url))));
 assert(p,'Open 127.0.0.1:4188/community in the QA emulator first');
 p.setDefaultTimeout(25000);
 await p.bringToFront();
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const qa=await openFixture(p,false);
 console.log('Android',shell('getprop','ro.build.version.release'),'Chrome',browser.version());
 const wait=ms=>p.waitForTimeout(ms);
 const metrics=()=>p.evaluate(()=>[innerWidth,innerHeight,visualViewport.height,visualViewport.offsetTop,devicePixelRatio]);
 const keyboard=async (field,name,expected)=>{
   await p.waitForFunction(()=>visualViewport.height<innerHeight-120);
   assert.match(shell('dumpsys','input_method'),/mInputShown=true/);
   assert.equal(await field.inputValue(),expected);
   const result=await field.evaluate(el=>{
     const v=visualViewport;
     const controls=[el,el.closest('form').querySelector('button.tm-primary,button[type=submit]'),el.closest('dialog').querySelector('.tm-dialog-header button')];
     return controls.map(node=>{
       const r=node.getBoundingClientRect();
       return {size:[Math.round(r.width),Math.round(r.height)],gap:Math.round(v.height+v.offsetTop-r.bottom),
         visible:r.top>=v.offsetTop-1 && r.bottom<=v.offsetTop+v.height+1 && r.left>=-1 && r.right<=innerWidth+1 &&
           !node.disabled && node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
     });
   });
   console.log(name,await metrics(),JSON.stringify(result));
   await shot(name);
   assert(result.every(control=>control.visible));
   shell('input','keyevent','KEYCODE_BACK');
   await p.waitForFunction(()=>visualViewport.height>=innerHeight-2);
   await wait(600);
   assert.equal(await field.inputValue(),expected);
 };
 const feed=p.locator('.tm-photo-story img').first();
 await feed.waitFor();
 await p.waitForFunction(()=>Math.abs(innerHeight-visualViewport.height)<2 && innerHeight<915);
 await wait(1200);
 console.log('feed',await metrics());
 const firstStory=p.locator('.tm-story-chip').first();
 await firstStory.waitFor();
 assert(await firstStory.evaluate(el=>{
   const r=el.getBoundingClientRect(), rail=el.closest('.tm-story-strip').getBoundingClientRect();
   return r.left>=rail.left-1 && r.right<=rail.right+1 &&
     el.contains(document.elementFromPoint(r.left+r.width/2,r.top+24));
 }),'The first Story must be visible without horizontal scrolling');
 await shot('feed');
 const touch=async loc=>{
   await loc.scrollIntoViewIfNeeded();
   const box=await loc.boundingBox();
   assert(box);
   await p.context().newCDPSession(p).then(async session=>{
     const pt={x:box.x+box.width/2,y:box.y+box.height/2};
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     await session.detach();
   });
 };
 await touch(feed);
 const ready=()=>p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
 await ready();
 await p.evaluate(()=>{
   window.albumGestures=[];
   for(const type of ['touchstart','touchmove','touchcancel','touchend']){
     document.addEventListener(type,e=>{
       const grid=document.querySelector('.tm-detail-photo .tm-media-grid');
       if(!grid)return;
       const r=grid.getBoundingClientRect();
       if(type==='touchmove' && window.albumGestures.at(-1)?.type===type)return;
       window.albumGestures.push({type,x:Math.round(e.changedTouches[0].clientX),left:Math.round(r.left),onPhoto:grid.contains(e.target)});
     },{passive:true,capture:true});
   }
 });
 for(let i=0;i<2;i++){
   shell('input','swipe','850','1120','165','1140','420');
   await p.locator('.tm-gallery-nav').filter({hasText:(i+2)+' / 5'}).waitFor();
   await ready();
   await wait(650);
 }
 const gestures=await p.evaluate(()=>window.albumGestures);
 assert.equal(gestures.filter(event=>event.type==='touchstart').length,2);
 assert(gestures.every(event=>event.left===gestures[0].left && event.onPhoto),'Photo touch surface moved');
 await shot('third');
 await touch(p.locator('.tm-photo-pin'));
 await touch(p.getByRole('button',{name:/Miền Trung/}));
 const panel=p.locator('.tm-group-ideas');
 await panel.locator('input:not([type=checkbox])').first().waitFor();
 assert.equal(await panel.locator('input:not([type=checkbox])').first().inputValue(),qa.post.location);
 assert.equal(qa.writes.length,0);
 await wait(850);
 await shot('draft');
 for(let i=0;i<2;i++){await p.keyboard.press('Escape');await wait(750)}
 await touch(p.locator('.tm-thread-pull'));
 const field=p.locator('.tm-detail-discussion textarea');
 await field.waitFor();
 await touch(field);
 await wait(2400);
 shell('input','text','Hen%sluc%s9h');
 await wait(700);
 await keyboard(field,'comment','Hen luc 9h');
 await p.keyboard.press('Escape');
 const story=p.locator('.tm-story-chip').filter({hasText:'Mai An'}).first();
 await story.waitFor();
 await wait(750);
 await touch(story);
 const reply=p.getByLabel('Trả lời qua tin nhắn',{exact:true});
 await reply.waitFor();
 await touch(p.locator('.tm-story-byline button').first());
 await p.getByRole('button',{name:'Tiếp tục',exact:true}).waitFor();
 await touch(reply);
 await wait(1800);
 shell('input','text','Hoi%sAn');
 await wait(700);
 await keyboard(reply,'story','Hoi An');
 await p.getByRole('button',{name:'Tiếp tục',exact:true}).waitFor();
 assert.equal(qa.writes.length,0);
 console.log('PASS Android album, invitation, comment, Story, Back and pause');
 assert.deepEqual(errors,[]);
} catch(e){
 if(p)console.log(await p.evaluate(()=>window.albumGestures).catch(()=>null));
 await shot('failure');
 console.log((e.message||'').slice(0,220),e.stack?.match(/check-android-v5.mjs:\d+/)?.[0]);
 process.exitCode=1;
} finally{

 await browser?.close();
 await server.close();
}
