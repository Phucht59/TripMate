import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
import {keyboardPlugin,simulateViewport} from './simulate-viewport.mjs';
const keyboard=process.argv.includes('--keyboard');
const cleanup=process.argv.includes('--cleanup');
let uploaded;
const server = await createServer({ plugins:[...(keyboard?[keyboardPlugin(variant,'3d7e18d')]:[]),{name:'local-story-upload',configureServer(vite){
  vite.middlewares.use('/story-upload',async(req,res)=>{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    uploaded=Buffer.concat(chunks);res.end();
  });
}}], root:'apps/web',server:{ host:'127.0.0.1',port:4177,strictPort:true,hmr:false } });

const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(cleanup?'.local/launch/story-cleanup/':'../docs/refinement/')+(keyboard?'keyboard':'portrait')+'/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4177',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(18000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const photo='apps/web/public/assets/catalog/hoi-an.webp';
 const original=await readFile(photo);
 uploaded=undefined;
 const replies=[];
 const story=(id,displayName,handle)=>({id,author:{displayName,handle},caption:'Hẹn gặp nhau ở phố đèn lồng. '.repeat(6),expiresAt:Date.now()+600000});
 const stories=[story('first','Nguyễn Thị Hoàng Minh Phương đi dọc Việt Nam','nguyen-thi-hoang-minh-phuong'),story('second','Tuấn Phong','tuan-phong')];
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   if(path.endsWith('/reply')){replies.push(r.request().postDataJSON());return r.fulfill({status:503,json:{code:'unavailable'}})}
   if(path.endsWith('/photo'))return r.fulfill({contentType:'image/webp',body:path.includes('/mine/')?uploaded:original});
   if(path==='/stories'&&r.request().method()==='POST'){
     stories.unshift({...story('mine','Linh đi dọc miền Trung mùa nước nổi','linh'),caption:r.request().postDataJSON().caption});
     return r.fulfill({json:{id:'mine'}});
   }
   if(path==='/stories/mine'&&r.request().method()==='DELETE'){stories.shift();stories.push({...story('expiring','Hết hạn','hethan'),expiresAt:Date.now()+2300});return r.fulfill({json:{ok:true}})}
   const json=path==='/capabilities'?{stories:true,media:true,publicBrowsing:true}:path==='/stories'?list(stories):
     path==='/media/upload-intent'?{id:'photo',uploadUrl:url.origin+'/story-upload'}:
     path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
   await r.fulfill({json});
 });
 await page.goto('/community');
 if(cleanup)await page.evaluate(async()=>{(await import('/src/state/workspace.ts')).useWorkspace.getState().setActor('linh')});
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const button=name=>page.getByRole('button',{name,exact:true});
 if(cleanup){
  const deletes=[];
  const visit=hours=>page.evaluate(async hours=>{
   const now=Date.now;
   Date.now=()=>now()+hours*3600000;
   try{await (await import('/src/state/postOutbox.ts')).resumeCleanup()}
   finally{Date.now=now}
  },hours);
  let attempt=0;
  await page.route('**/v1/media/upload-intent',r=>r.fulfill({json:{id:'slot-'+(++attempt),uploadUrl:'http://127.0.0.1:4177/story-upload'}}));
  await page.route('**/story-upload',r=>attempt===1?r.abort():r.continue());
  await page.route('**/v1/media/slot-*',r=>{
    assert.equal(r.request().method(),'DELETE');
    deletes.push(new URL(r.request().url()).pathname.split('/').at(-1));
    return r.fulfill({json:{ok:true}});
  });
  const publish=async()=>{
    await button('Tạo tin').click();
    await page.locator('.tm-story-preview input').setInputFiles(photo);
    await page.locator('.tm-story-preview canvas').waitFor();
    await button('Đăng tin').click();
  };
  await publish();
  await page.locator('dialog [role=alert]').waitFor();
  const removed=page.waitForResponse(res=>res.url().endsWith('/media/slot-1'));
  await page.keyboard.press('Escape');
  await removed;
  await publish();
  await page.locator('.tm-story-chip').filter({hasText:'Linh'}).first().waitFor();
  await visit(1);
  assert.deepEqual(deletes,['slot-1']);
  await visit(3);
  await visit(4);
  assert.deepEqual(deletes,['slot-1','slot-1']);
  assert.equal(attempt,2);
  assert.deepEqual(report.errors,[]);
  console.log('PASS Story delayed cleanup',engine.name(),theme);
  return;
 }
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

 const viewports=[[320,568],[390,844],[768,1024],[1440,900],[844,390],[568,320],[640,480]];
 await page.locator('.tm-story-chip').first().click();await ready();
 if(keyboard){
  const field=page.getByLabel('Trả lời qua tin nhắn');
  await field.fill('Hẹn ở Chùa Cầu');
  for(const [w,h,top,bottom,side,offset,visible] of [
    [390,844,47,34,0,0,844],[390,844,47,34,0,0,510],[390,844,47,34,0,40,410],
    [320,568,20,0,0,0,288],[844,390,0,21,47,0,390],[844,390,0,21,47,15,175],
    [568,320,0,0,0,0,160],[390,844,47,34,0,0,844]
  ]){
    await simulateViewport(page,w,h,top,bottom,side,offset,visible);
    const result=await field.evaluate((field,{top,bottom,side,offset,visible})=>{
      const d=field.closest('dialog');
      const bounds=[side,offset+top,innerWidth-side,offset+visible-(visible===innerHeight?bottom:0)];
      const controls=[field,field.closest('form').querySelector('button'),d.querySelector('.tm-dialog-header button'),d.querySelector('.tm-story-byline button')].map(el=>{
       const {x,y,width,height,right,bottom}=el.getBoundingClientRect();
       return {x,y,width,height,ok:x>=bounds[0]-1&&y>=bounds[1]-1&&right<=bounds[2]+1&&bottom<=bounds[3]+1&&el.contains(document.elementFromPoint(x+width/2,y+height/2))};
      });
      return {bounds,controls,mode:d.dataset.keyboard};
    },{top,bottom,side,offset,visible});
    assert.equal(await field.inputValue(),'Hẹn ở Chùa Cầu');
    report.matrix.push({w,h,offset,visible,...result});
    await shot('reply-'+report.matrix.length);
  }
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
  console.log(engine.name(),theme,report.matrix.map(r=>r.controls.map(c=>Number(c.ok)).join('')).join(' '));
  assert.deepEqual(report.errors,[]);
  if(variant==='after')assert(report.matrix.every(row=>row.controls.every(c=>c.ok)));
  return;
 }
 for(const [width,height] of viewports){
  await page.setViewportSize({width,height});await page.waitForTimeout(220);
  const row=await frame.evaluate(el=>{
   const d=el.closest('dialog'),box=n=>n.getBoundingClientRect();
   const close=d.querySelector('.tm-dialog-header button'),pause=d.querySelector('.tm-story-byline button');
   const visible=n=>{const r=box(n);return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
   const a=box(close),b=box(pause),r=box(el),input=d.querySelector('input');
   return {width:innerWidth,height:innerHeight,ratio:r.width/r.height,portraitScreen:matchMedia('(max-width:640px) and (orientation:portrait)').matches,
     edgeToEdge:Math.abs(r.width-innerWidth)<1&&Math.abs(r.left)<1,contained:getComputedStyle(el.querySelector(':scope > img')).objectFit==='contain',top:r.top,bottom:r.bottom,
    diff:Math.abs(a.y+a.height/2-b.y-b.height/2),gap:a.x-b.right,controls:[close,pause,input,...d.querySelectorAll('.tm-story-next')].every(visible),
    hidden:Math.max(0,r.bottom-(box(input.parentElement).left>=r.right-1?box(d).bottom:box(input.parentElement).top)),overflow:d.scrollWidth-d.clientWidth};
  });
  report.matrix.push(row);await shot('long-'+width+'x'+height);
 }
 if(variant==='after'){
  const field=page.getByLabel('Trả lời qua tin nhắn');
  await field.fill('Ngắm đèn lúc mấy giờ?');
  await page.setViewportSize({width:568,height:320});
  await button('Gửi trả lời').click();
  await page.locator('.tm-story-reply [role=alert]').waitFor();
  await shot('offline');
  const overlap=await frame.evaluate(el=>{
   const text=el.querySelector('p'),reply=el.closest('dialog').querySelector('.tm-story-reply');
   return text.getBoundingClientRect().bottom-reply.getBoundingClientRect().top;
  });
  report.overlap=overlap;
  await page.setViewportSize({width:320,height:568});
  assert.equal(await field.inputValue(),'Ngắm đèn lúc mấy giờ?');
  await page.setViewportSize({width:844,height:390});
  assert.equal(await field.inputValue(),'Ngắm đèn lúc mấy giờ?');
  await button('Tin tiếp theo').click();
  await page.locator('.tm-story-prev').waitFor();
  await button('Tin trước').click();
  assert.equal(await field.inputValue(),'Ngắm đèn lúc mấy giờ?');
 }
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:390,height:844});
 const buffer=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1920;
  const ctx=canvas.getContext('2d'),img=new Image();img.src='/assets/catalog/hoi-an.webp';await img.decode();
  ctx.drawImage(img,0,0,720,540);ctx.drawImage(img,0,540,720,840);ctx.drawImage(img,0,1380,720,540);
  for(let i=0;i<12;i++){ctx.fillStyle='hsl('+i*30+' 85% 45%)';ctx.fillRect(0,i*160,90,160);ctx.fillStyle='#fff';ctx.font='44px sans-serif';ctx.fillText(String(i),15,80+i*160)}
  return canvas.toDataURL().split(',')[1];
 });
 report.crops=[];
 for(const [focus,key] of [[0,'Home'],[50,null],[100,'End']]){
  await button('Tạo tin').click();
  await page.locator('.tm-story-preview input').setInputFiles({name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(buffer,'base64')});
  await page.locator('.tm-story-preview canvas').waitFor();
  await page.getByRole('slider').fill('150');
  if(key)await page.locator('.tm-story-preview canvas').press(key);
  const preview=await ratio(page.locator('.tm-story-preview'));
  const position=await page.locator('.tm-story-preview').getAttribute('data-pan');
  await page.getByLabel('Chú thích').fill('Đêm phố Hội');
  await shot('preview-'+focus);
  await button('Đăng tin').click();
  await page.locator('.tm-story-chip').filter({hasText:'Linh'}).first().click();await ready();
  const pixels=await frame.locator(':scope > img').evaluate(img=>{
   const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
   return {width:c.width,height:c.height,samples:Array.from({length:8},(_,i)=>[...ctx.getImageData(87,i*200+42,1,1).data].slice(0,3))};
  });
  await shot('view-'+focus);
  const error=await page.evaluate(({focus,pixels})=>{
   const ctx=document.createElement('canvas').getContext('2d');
   return Math.max(...pixels.samples.flatMap((sample,i)=>{
    ctx.fillStyle='hsl('+((i+focus/25)*30)+' 85% 45%)';ctx.fillRect(0,0,1,1);
    const expected=ctx.getImageData(0,0,1,1).data;
    return sample.map((n,j)=>Math.abs(expected[j]-n));
   }));
  },{focus,pixels});
  report.crops.push({focus,preview,position,viewer:await ratio(frame),error,...pixels});
  await page.keyboard.press('Escape');
  stories.shift();
  await page.reload();await login();await page.locator('.tm-mobile-bottom button').waitFor();
 }
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.matrix.map(r=>Math.round(r.hidden)),report.crops.map(r=>r.error));
 if(variant==='after'){
  assert.deepEqual(report.errors,[]);
  assert(report.overlap<=0,JSON.stringify(report.overlap));
  for(const r of report.matrix)assert(r.hidden<1&&r.controls&&r.diff<3&&r.gap>=0&&r.overflow<=1&&r.contained&&(r.portraitScreen?r.edgeToEdge:Math.abs(r.ratio-9/16)<.005),JSON.stringify(r));
  for(const c of report.crops)assert(Math.abs(c.preview-9/16)<.005&&Math.abs(c.viewer-9/16)<.005&&c.width===900&&c.height===1600&&c.error<=12&&c.position==='450,'+(1200-c.focus*8),JSON.stringify(c));
 }

 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
