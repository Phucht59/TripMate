import {chromium,webkit,firefox} from 'playwright-core';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const fixture=JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE,'utf8'));
const engine=process.argv[3]||'msedge';
const dir=process.argv[2];
const baseline=process.argv.includes('--baseline');
await mkdir(dir,{recursive:true});
const browser=await (engine==='webkit'?webkit:engine==='firefox'?firefox:chromium).launch(['msedge','chrome'].includes(engine)?{channel:engine}:{});
const p=await browser.newPage({baseURL:'http://127.0.0.1:4173',viewport:{width:320,height:740},reducedMotion:'reduce',hasTouch:true,locale:'vi-VN'});
p.setDefaultTimeout(14000);
const images=[],issues=[];
p.on('pageerror',e=>issues.push(e.message));
async function shot(name){
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(Array.from(document.images).filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()))});
 await p.screenshot({path:dir+'/'+name+'.png'});
 images.push({name,viewport:p.viewportSize(),route:new URL(p.url()).pathname,theme:await p.evaluate(()=>document.documentElement.dataset.theme),dpr:await p.evaluate(()=>devicePixelRatio)});
}
async function go(path,selector){
 await p.waitForLoadState('networkidle');
 await p.goto(path);await p.locator(selector).first().waitFor();await p.waitForTimeout(400);
}
async function modeCheck(){
 const result=await p.locator('.tm-composer-form .tm-theme-options').evaluate(el=>{
   const body=el.closest('.tm-dialog-body'),a=el.getBoundingClientRect(),b=body.getBoundingClientRect();
   return {scroll:body.scrollTop,visible:a.y>=b.y-1&&a.bottom<=b.bottom+1,overflow:body.scrollWidth-body.clientWidth,buttons:Array.from(el.children).map(x=>[x.clientWidth,x.clientHeight,x.scrollWidth,x.scrollHeight])};
 });
 console.log(engine,result);
 if(!baseline){assert(result.visible);assert(result.overflow<=1);assert(result.buttons.every(([w,h,x,y])=>w>=42&&h>=42&&x<=w+1&&y<=h+1))}
}
try{
 await go('/auth','input');
 await p.getByLabel('Email',{exact:true}).fill(fixture.accounts[0]);
 await p.getByLabel('Mật khẩu').fill(fixture.password);
 await p.getByRole('button',{name:'Đăng nhập',exact:true}).click();
 await p.locator('.tm-shell').waitFor();
 await go('/community?create=post&guide='+fixture.guideId,'.tm-composer-attachment');
 const input=p.getByLabel('Nội dung',{exact:true});
 await input.fill('Ba ngày từ cao nguyên tới vịnh biển. Mình để lịch trình tham khảo ở đây nhé.');
 await p.locator('.tm-compose-places summary').click();
 await p.getByRole('button',{name:'Phố cổ Hội An',exact:true}).click();
 const place=p.getByRole('button',{name:'Bỏ địa điểm Phố cổ Hội An',exact:true});
 await place.waitFor();
 await shot('composer-320');await modeCheck();
 await p.setViewportSize({width:320,height:395});
 await input.focus();await p.waitForTimeout(300);await shot('keyboard');
 assert((await input.inputValue()).includes('cao nguyên'));
 await p.setViewportSize({width:390,height:844});
 if(!baseline){
  await p.getByRole('button',{name:'Lưu nháp',exact:true}).click();
  await p.getByRole('button',{name:'Viết tiếp bản nháp',exact:true}).click();
  await p.locator('.tm-composer-attachment').waitFor();await place.waitFor();
  assert((await input.inputValue()).includes('cao nguyên'));
  await p.getByRole('button',{name:'Lưu nháp',exact:true}).click();
  await p.locator('.tm-pocket-guides').scrollIntoViewIfNeeded();await shot('guide-strip');
  await go('/trips/'+fixture.tripId+'/memories','.tm-memory-card');await shot('journal');
  await p.setViewportSize({width:320,height:740});
  await go('/explore','.tm-place-card');await shot('search');
  await p.setViewportSize({width:390,height:844});
 }
 await go('/today','.tm-today-dock');await shot('today-touch');
 assert.equal(await p.locator('.tm-today-dock canvas').count(),0);
 await go('/guides/'+fixture.guideId,'.tm-itinerary a');await shot('guide-mobile');
 await p.setViewportSize({width:1440,height:900});await shot('guide-wide');
 await go('/community','.tm-rail-person');
 await shot('feed');
 const photo=p.locator('.tm-feed .tm-photo-story').first();
 if(await photo.count()){await photo.scrollIntoViewIfNeeded();await shot('photo-post')}
 if(engine==='msedge'){
  await p.emulateMedia({reducedMotion:'no-preference'});
  // Sample the actual browser animation at controlled times, independent of PNG encoding cost.
  await p.addInitScript(()=>document.addEventListener('animationstart',e=>{
   if(e.target.matches('dialog'))for(const a of e.target.getAnimations())if(a.animationName===e.animationName)a.pause();
  },true));
  for(const [name,path,trigger] of [['drawer','/community','.tm-desktop-nav [aria-label="Thông báo"]'],['composer','/community','.tm-composer-trigger button'],['sheet','/trips/'+fixture.tripId+'/expenses','button:has-text("Ghi nhanh chi phí")']]){
   if(name==='sheet')await p.setViewportSize({width:390,height:844});
   await go(path,trigger);await p.locator(trigger).first().click();
   await p.locator('dialog[open]').first().waitFor();await p.waitForTimeout(350);
   if(name==='sheet'){
    const input=p.locator('input[name="vnd-display"]');
    assert(await input.evaluate(el=>el===document.activeElement));
    const dialog=p.locator('dialog[open]').first();
    const top=await dialog.evaluate(el=>el.getBoundingClientRect().top);
    assert.equal(await dialog.evaluate(el=>getComputedStyle(el).animationName),'none');
    await shot('sheet-open');
    await input.fill('480000');
    assert.equal(await input.inputValue(),'480.000');
    assert.equal(await dialog.evaluate(el=>el.getBoundingClientRect().top),top);
    await shot('sheet-amount');
    continue;
   }
   for(const t of [0,.25,.5,.75,1]){
    const frame=await p.locator('dialog[open]').first().evaluate(async(el,t)=>{
     const anim=el.getAnimations().find(a=>a.animationName);
     if(!anim)return null;
     const duration=anim.effect.getTiming().duration;anim.pause();anim.currentTime=duration*t;
     await new Promise(requestAnimationFrame);
     return [anim.animationName,duration,getComputedStyle(el).opacity,el.getBoundingClientRect().y];
    },t);
    console.log(name,t,frame);assert(frame);await shot(name+'-'+t*100);
   }
  }
 }
 assert.deepEqual(issues,[]);
}finally{await writeFile(dir+'/frames.json',JSON.stringify(images));await browser.close()}
