import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4188,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/album/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:694},colorScheme:theme});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(4),location:'Phố cổ Hội An',visibility:'public',mediaIds:['one','two','three'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const list=items=>({items,nextCursor:null});
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 await new Promise(ok=>setTimeout(ok,45));
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.includes('/media/'))media++;
 await new Promise(ok=>setTimeout(ok,500));return r.fulfill({body:path.endsWith("two")?await readFile("apps/web/public/assets/catalog/da-lat.webp"):path.endsWith("three")?await readFile("apps/web/public/assets/catalog/ha-long.webp"):img,contentType:'image/webp'})}
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list([{id:'today',author,expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4188';
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});

 const images=p.locator('.tm-photo-story img'),viewer=p.locator('.tm-detail-photo img');
 const dialog=p.locator('.tm-detail-discussion'),field=dialog.locator('textarea');
 const btn=name=>p.locator("dialog").getByRole('button',{name,exact:true});
 const ready=()=>p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
 await images.nth(2).waitFor();await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(400);await shot('feed');
 const initial=media,report={browser:b.version(),theme,errors,matrix:[]};
 const open=async()=>{
  await images.nth(1).evaluate(el=>el.scrollIntoView({block:'center'}));await p.waitForTimeout(100);
  const y=await p.evaluate(()=>scrollY);
  await p.evaluate(()=>document.addEventListener('click',()=>{
    window.openAt=performance.now();window.readyAt=null;
    function frame(){
      const img=document.querySelector('.tm-detail-photo img');
      if(!img?.naturalWidth){requestAnimationFrame(frame);return}
      window.readyAt=performance.now()-window.openAt;
    }requestAnimationFrame(frame);
  },{once:true,capture:true}));
  await images.nth(1).click();await ready();await p.waitForFunction(()=>window.readyAt!==null);
  return {y,ms:await p.evaluate(()=>window.readyAt),alt:await viewer.getAttribute('alt')};
 };
 report.first=await open();await p.waitForTimeout(260);await shot('open');
 if(variant==='after'){
  assert.match(report.first.alt,/Ảnh 2/);
  await btn('Thảo luận').waitFor();await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.alt.includes('Ảnh 3'));
  await btn('Ảnh trước').click();await ready();
  await p.evaluate(()=>{window.img=document.querySelector('.tm-detail-photo img')});
  await btn('Thảo luận').click();await field.fill('Chiều đi thuyền được không?');
  await btn('Theo dõi').click();await btn('Bỏ theo dõi').waitFor();
  await dialog.locator('.tm-heart').click();await dialog.locator('.tm-heart[aria-pressed=true]').waitFor();
  await btn('Lưu bài viết').click();await btn('Bỏ lưu').waitFor();
  await shot('discussion');
  await btn('Xem ảnh').click();
  assert(await p.evaluate(()=>window.img===document.querySelector('.tm-detail-photo img')));
  for(const width of [320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560]){
   await p.setViewportSize({width,height:844});await p.waitForTimeout(80);
   const row=await viewer.evaluate(el=>{
    const r=el.getBoundingClientRect(),n=document.querySelector('.tm-gallery-nav').getBoundingClientRect();
    return {width:innerWidth,w:Math.round(r.width),h:Math.round(r.height),bottom:n.bottom,overlap:Math.round(r.bottom-n.y),overflow:document.documentElement.scrollWidth-innerWidth}
   });
   report.matrix.push(row);if([320,390,768,1440].includes(width))await shot('album-'+width);
  }
  await p.setViewportSize({width:390,height:844});await btn('Thảo luận').click();await field.waitFor();await shot('discussion-mobile');await btn('Xem ảnh').click();
  await p.setViewportSize({width:1536,height:694});await p.keyboard.press('Escape');await p.waitForURL('**/community');
  await p.waitForTimeout(300);report.restored=await p.evaluate(()=>scrollY);assert(Math.abs(report.first.y-report.restored)<2,[report.first.y,report.restored].join(' vs '));
  await p.locator('.tm-feed [aria-label="Thảo luận"]').first().click();await ready();
  assert.match(await viewer.getAttribute('alt'),/Ảnh 2/);assert.equal(await field.inputValue(),'Chiều đi thuyền được không?');
  await p.keyboard.press('Escape');await p.waitForURL('**/community');
  report.warm=[];
  for(let i=0;i<5;i++){
   report.warm.push((await open()).ms);await p.keyboard.press('Escape');await p.waitForURL('**/community');
  }
  report.extra=media-initial;
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.first,report.extra,errors);
 if(variant==='after'){
  assert.equal(report.extra,0);assert.deepEqual(errors,[]);
  assert.deepEqual(report.matrix.filter(x=>x.bottom>845||x.overlap>1||x.overflow>0||x.h<400||x.w<150),[]);
 }
}finally{await b.close()}
}
try{
 await srv.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:process.argv.includes('--webkit')?[webkit]:[chromium]))
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
}finally{await srv.close()}
