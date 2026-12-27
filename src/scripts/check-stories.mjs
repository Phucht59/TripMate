import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
let uploaded;
const server = await createServer({ plugins:[{name:'local-story-upload',configureServer(vite){
  vite.middlewares.use('/story-upload',async(req,res)=>{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    uploaded=Buffer.concat(chunks);res.end();
  });
}}], root:'apps/web',server:{ host:'127.0.0.1',port:4189,strictPort:true,hmr:false } });
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir='../docs/refinement/stories/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4189',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const photo='apps/web/public/assets/catalog/hoi-an.webp';
 const original=await readFile(photo);
 uploaded=undefined;
 const replies=[];
 const story=(id,displayName,handle)=>({id,author:{displayName,handle},caption:'Hẹn gặp nhau ở phố đèn lồng',expiresAt:Date.now()+600000});
 const stories=[story('first','Mai An','mai-an'),story('second','Tuấn Phong','tuan-phong')];
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   if(path.endsWith('/reply')){replies.push(r.request().postDataJSON());return r.fulfill({status:503,json:{code:'unavailable'}})}
   if(path.endsWith('/photo'))return r.fulfill({contentType:'image/webp',body:path.includes('/mine/')?uploaded:original});
   if(path==='/stories'&&r.request().method()==='POST'){
     stories.unshift({...story('mine','Linh','linh'),caption:r.request().postDataJSON().caption});
     return r.fulfill({json:{id:'mine'}});
   }
   if(path==='/stories/mine'&&r.request().method()==='DELETE'){stories.shift();stories.push({...story('expiring','Hết hạn','hethan'),expiresAt:Date.now()+2300});return r.fulfill({json:{ok:true}})}
   const json=path==='/capabilities'?{stories:true,media:true,publicBrowsing:true}:path==='/stories'?list(stories):
     path==='/media/upload-intent'?{id:'photo',uploadUrl:url.origin+'/story-upload'}:
     path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
   await r.fulfill({json});
 });
 await page.goto('/community');
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const button=name=>page.getByRole('button',{name,exact:true});
 const frame=page.locator('.tm-story-frame');
 const ready=()=>page.waitForFunction(()=>document.querySelector('.tm-story-frame>img')?.naturalWidth>0);
 const ratio=async loc=>loc.evaluate(el=>{
   // Phone viewers fill the viewport, while the posted photograph stays
   // letterboxed. Inspect the visible image, not the surrounding controls.
   const image=el.querySelector(':scope > img');
   if(image && getComputedStyle(image).objectFit==='contain'){
     const scale=Math.min(image.clientWidth/image.naturalWidth,image.clientHeight/image.naturalHeight);
     if(scale<=0 || !Number.isFinite(scale))throw Error('Missing photograph');
     return image.naturalWidth*scale/(image.naturalHeight*scale);
   }
   return el.clientWidth/el.clientHeight;
 });
 await page.locator('.tm-story-chip').first().click();await ready();
 report.viewer=await ratio(frame);await shot('viewer');
 await page.keyboard.press('ArrowRight');await page.waitForTimeout(220);
 report.next=await page.getByRole('dialog').innerText();await shot('next');
 if(variant==='after'){
   assert.match(report.next,/tuan-phong/);
   const reply=page.getByLabel('Trả lời qua tin nhắn');
   await reply.fill('Hẹn ở bến thuyền');
   await page.keyboard.press('ArrowLeft');assert.match(await page.getByRole('dialog').innerText(),/tuan-phong/);
   await button('Tin trước').click();await ready();assert.equal(await reply.inputValue(),'');
   const box=await frame.boundingBox();
   await page.mouse.move(box.x+box.width*.75,box.y+box.height*.48);
   await page.mouse.down();await page.mouse.move(box.x+box.width*.25,box.y+box.height*.48,{steps:6});await page.mouse.up();
   await ready();assert.equal(await reply.inputValue(),'Hẹn ở bến thuyền');
   await reply.fill('');await reply.blur();
   const meter=page.locator('.tm-story-meter span');
   const playing=()=>meter.evaluate(el=>getComputedStyle(el).animationPlayState);
   assert.equal(await playing(),'paused');
   await button('Tiếp tục').click();assert.equal(await playing(),'running');
   await button('Tạm dừng').click();assert.equal(await playing(),'paused');
   for(const width of widths){
     await page.setViewportSize({width,height:844});
     const row=await frame.evaluate(el=>{
       const r=el.getBoundingClientRect(),d=el.closest('dialog'),input=d.querySelector('input').getBoundingClientRect();
       return {width:innerWidth,ratio:r.width/r.height,portraitScreen:matchMedia('(max-width:640px) and (orientation:portrait)').matches,
     edgeToEdge:Math.abs(r.width-innerWidth)<1&&Math.abs(r.left)<1,contained:getComputedStyle(el.querySelector(':scope > img')).objectFit==='contain',overflow:d.scrollWidth-d.clientWidth,cut:input.bottom>innerHeight||r.left<0||r.right>innerWidth+1};
     });
     report.matrix.push(row);
     if([320,768,1440].includes(width))await shot('view-'+width);
   }
   await page.setViewportSize({width:390,height:844});
 }
 await page.keyboard.press('Escape');
 await button('Tạo tin').click();
 await page.locator('.tm-story-preview input').setInputFiles(photo);
 await page.getByLabel('Chú thích').fill('Đêm phố Hội');
 await page.locator('.tm-story-preview canvas').waitFor();
 report.preview=await ratio(page.locator('.tm-story-preview'));await page.waitForTimeout(400);
 await shot('compose');
 if(variant==='after'){
   const ratio=await page.evaluate(async()=>{const img=new Image();img.src='/assets/catalog/hoi-an.webp';await img.decode();return img.naturalWidth/img.naturalHeight});
   await page.getByRole('slider').fill(String(Math.round(100*ratio*16/9)));
   await page.locator('.tm-story-preview canvas').press('End');
   assert.ok(Number((await page.locator('.tm-story-preview').getAttribute('data-pan')).split(',')[0])<450);
   await shot('edge');
 }
 await button('Đăng tin').click();await page.locator('.tm-story-chip').filter({hasText:'Linh'}).click();await ready();
 await shot('published');
 report.pixels=await frame.locator(':scope > img').evaluate(img=>[img.naturalWidth,img.naturalHeight]);
 if(variant==='after'){
   assert(Math.abs(report.preview-9/16)<.005);
   assert.equal(report.pixels[0]*16,report.pixels[1]*9);
   report.error=await frame.locator(':scope > img').evaluate(async img=>{
     const src=new Image();src.src='/assets/catalog/hoi-an.webp';await src.decode();
     const pixels=(image,offset,w)=>{
       const c=document.createElement('canvas');c.width=45;c.height=80;const ctx=c.getContext('2d');
       ctx.imageSmoothingQuality='high';ctx.drawImage(image,offset,0,w,image.naturalHeight,0,0,45,80);
       return ctx.getImageData(0,0,45,80).data;
     };
     const w=src.naturalHeight*9/16;
     const actual=pixels(img,0,img.naturalWidth);
     const diff=offset=>pixels(src,offset,w).reduce((sum,x,i)=>sum+Math.abs(x-actual[i]),0)/actual.length;
     return {right:diff(src.naturalWidth-w),center:diff((src.naturalWidth-w)/2)};
   });
   assert(report.error.right<report.error.center,JSON.stringify(report.error));
   await button('Tùy chọn tin').click();await button('Xóa tin').click();await button('Giữ lại').click();
   await button('Tùy chọn tin').click();await button('Xóa tin').click();await button('Xác nhận xóa tin').click();
   await page.getByRole('dialog').waitFor({state:'hidden'});
   await page.locator('.tm-story-chip').filter({hasText:'Hết hạn'}).click();
   await ready();
   await page.getByRole('dialog').waitFor({state:'hidden'});
   assert.equal(await page.locator('.tm-story-chip').count(),2);
   report.expiry=true;
   await page.emulateMedia({reducedMotion:'no-preference'});
   await page.locator('.tm-story-chip').first().click();await ready();
   await page.getByRole('button',{name:'Tạm dừng'}).waitFor();
   const playState=()=>page.locator('.tm-story-meter span').evaluate(el=>getComputedStyle(el).animationPlayState);
   const pos=await frame.boundingBox();
   await page.mouse.move(pos.x+pos.width/2,pos.y+pos.height/2);await page.mouse.down();
   assert.equal(await playState(),'paused');await page.waitForTimeout(410);await page.mouse.up();assert.equal(await playState(),'running');
   if(engine===chromium && theme==='dark'){
     await page.getByText('@tuan-phong',{exact:true}).waitFor({timeout:18000});report.autoNext=true;
   }
   const field=page.getByLabel('Trả lời qua tin nhắn');
   await field.fill('Test retry');
   for(let i=0;i<2;i++){
     await button('Gửi trả lời').click();
     await page.locator('.tm-story-reply [role=alert]').waitFor();
   }
   assert.deepEqual(replies[0],replies[1]);assert.equal(replies.length,2);
   assert.equal(await field.inputValue(),'Test retry');report.retry=true;
   assert.deepEqual(report.matrix.filter(x=>x.overflow||x.cut||!x.contained||(x.portraitScreen?!x.edgeToEdge:Math.abs(x.ratio-9/16)>.005)),[]);
   assert.deepEqual(report.errors,[]);
 }
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.preview,report.viewer,report.pixels,report.errors);
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
