import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const manual=process.argv.includes('--manual');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({cacheDir:'node_modules/.vite-reuse',plugins:manual&&variant==='before'?[{
 name:'manual-baseline',enforce:'pre',
 load(id){
  const file=id.split('/apps/web/src/features/')[1];
  if(['Trips.tsx','PostCard.tsx','AddPlaceToTrip.tsx','Planner.tsx'].includes(file))return execFileSync('git',['show','479877b:src/apps/web/src/features/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4195,strictPort:true,hmr:false}});
async function run(engine,theme){
const out=(process.argv.includes('--no-artifacts')?'.local/launch/reuse-regression/':'../docs/refinement/')+(manual?'manual':'reuse')+'/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:694},colorScheme:theme});
 p.setDefaultTimeout(12000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 const post={id:'post-one',kind:'photo',author,body:'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ ghé mấy tiệm nhỏ bên đường.\n\n📷 Christophe95 · CC BY-SA 4.0',location:'Phố cổ Hội An',visibility:'public',mediaIds:['one','two','three'],placeIds:['hoi-an','hue'],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 if(manual){post.location='Quán ven sông & chợ đêm';post.placeIds=[]}
 const places=[{id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'},{id:'hue',name:'Đại Nội Huế',destination:'Huế',category:'Văn hóa',photo:'/assets/catalog/dai-noi.webp'}];
 const trip={id:'central',title:'Miền Trung',state:'OPEN',revision:1,destination:'Huế',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-13',endDate:'2026-12-17'};
 let stop;
 const report={browser:b.version(),theme,errors,matrix:[]};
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
 if(path==='/trips/central/apply'){
 const data=r.request().postDataJSON();
 report.writes=(report.writes||0)+1;
 report.payload=data;
 stop={id:data.stopId,...data.fields};
 trip.revision++;
 if(theme==='light')return r.fulfill({status:503,json:{code:'UNAVAILABLE'}});
 return r.fulfill({json:{status:'confirmed',operationId:data.operationId,revision:trip.revision}});
 }
 if(path.startsWith('/operations/')){
 report.receipt=path.split('/').pop();
 return r.fulfill({json:{status:'confirmed',operationId:report.receipt,revision:trip.revision}});
 }
 const json=({'/places':list(places),'/trips':list([{id:trip.id,trip,role:'EDITOR',available:true},{id:'read',trip:{...trip,id:'read',title:'Chỉ đọc'},role:'VIEWER',available:true}]),'/trips/central':{trip,role:'EDITOR',activities:stop?[stop]:[]},'/trips/central/private':{stopNotes:{}},'/trips/central/overview':{sharedActual:{},budget:null},'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list([{id:'today',author,expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4195';
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=async name=>{
  if(manual){
   await p.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));
   });
   const opacity=await p.locator('dialog[open]').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).opacity));
   assert(opacity.every(value=>value==='1'));
   assert(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],.tm-dialog-body')].every(el=>el.scrollWidth<=el.clientWidth+1)));
  }
  await p.screenshot({path:out+'/'+name+'.png'});
 };

 if(manual){

   await p.setViewportSize({width:390,height:844});
   const open=async()=>{
     await p.locator('button.tm-location').first().click();
     await p.locator('dialog input[type=date]').waitFor();
     await p.evaluate(()=>document.fonts.ready);
   };
   await open();
   await shot('dialog');
   const hint='Điểm tự nhập · Chưa có tọa độ để chỉ đường.';
   if(variant==='after')await p.locator('dialog').getByText(hint).waitFor();
   await p.locator('dialog a[href="/trips/new"]').click();
   await p.locator('.tm-first-place').waitFor();
   if(variant==='after'){
     assert.equal(await p.locator('input[name=destination]').inputValue(),post.location);
     assert(!await p.evaluate(text=>JSON.stringify(history.state).includes(text),post.location));
   }
   if(variant==='after')await p.locator('.tm-first-place').getByText(hint).waitFor();
   await shot('create');
   await p.goBack();
   await open();
   await p.locator('dialog input[type=date]').fill('2026-12-15');
   await p.locator('dialog input[type=time]').fill('09:30');
   const add=p.getByRole('button',{name:'Thêm vào lịch',exact:true});
   await add.click();
   if(theme==='light'){
     await p.locator('dialog [role=alert]').waitFor();
     if(variant==='before')await add.click();
     else await p.getByRole('button',{name:'Kiểm tra và thử lại',exact:true}).click();
   }
   await p.waitForURL('**/trips/central/planner?stop=*');
   await p.locator('.tm-plan-timeline button').filter({hasText:post.location}).first().click();
   const input=p.locator('input[placeholder="Tên hoặc địa chỉ"]');
   try {await input.waitFor()} catch(error){
     await shot('inspector-timeout');
     console.log(engine.name(),theme,'inspector timeout',errors);
     throw error;
   }
   assert.equal(await input.inputValue(),post.location);
   if(variant==='after')await p.getByText(hint).waitFor();
   await input.evaluate(el=>el.scrollIntoView({block:'center'}));
   await shot('planner');
   assert.equal(report.writes,1);
   if(theme==='light')assert.equal(report.receipt,report.payload.operationId);
   assert.equal(report.payload.fields.location,post.location);
   assert.equal(report.payload.fields.placeId,null);
   assert.deepEqual(errors,[]);
   await writeFile(out+'/report.json',JSON.stringify(report,null,2));
   console.log(engine.name(),theme,'manual ok');
   return;
 }
 const images=p.locator('.tm-photo-story img'),viewer=p.locator('.tm-detail-photo img');
 const dialog=p.locator('.tm-detail-discussion'),field=dialog.locator('textarea');
 const btn=name=>p.locator("dialog").getByRole('button',{name,exact:true});
 const ready=()=>p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
 await images.nth(2).waitFor();await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(400);await shot('feed');


 await p.locator('.tm-feed [aria-label="Thảo luận"]').first().click();
 await field.waitFor();await viewer.waitFor({state:'attached'});
 await dialog.locator('.tm-heart').waitFor();
 await p.waitForTimeout(450);await ready();

 const add=btn(variant==='before'?'Thêm Đại Nội Huế vào lịch':'Thêm vào lịch · Đại Nội Huế');
 report.direct=await add.count();
 report.caption=await dialog.locator('.tm-post-body').innerText();
 for(const width of [1536,1280,1024,960,820,768,767,600,430,390,360,320]){
 await p.setViewportSize({width,height:width>767?694:844});
 await p.waitForTimeout(220);
 if([1536,390,320].includes(width))await shot('post'+width);
 const overflow=await dialog.evaluate(el=>[el,...el.querySelectorAll('.tm-post-stop,.tm-discussion-scroll')].some(x=>x.scrollWidth>x.clientWidth+1));
 report.matrix.push({width,overflow});
 }
 if(variant==='after'){
 assert(!report.caption.includes('Christophe95'));
 assert.equal(await dialog.locator('.tm-post-stop').count(),2);
 assert.equal(await dialog.locator('.tm-location').count(),0);
 assert.equal(await dialog.getByText('Thông tin ảnh',{exact:true}).count(),0);
 await dialog.locator('.tm-post-menu > summary').click();
 await dialog.getByRole('button',{name:'Chi tiết ảnh'}).click();
 await p.locator('.tm-photo-details').getByText('Christophe95 · CC BY-SA 4.0',{exact:true}).waitFor();
 await p.keyboard.press('Escape');
 await p.locator('.tm-photo-details').waitFor({state:'detached'});
 await field.fill('Còn nhớ chuyến đi này');
 await add.click();
 await p.locator('input[type=date]').waitFor();
 assert.equal(await p.locator('dialog select option').filter({hasText:'Chỉ đọc'}).count(),0);
 await p.keyboard.press('Escape');
 await p.locator('input[type=date]').waitFor({state:'detached'});
 await p.waitForTimeout(250);
 console.log('after Escape',p.url(),await p.locator('dialog[open]').count());
 await add.waitFor();report.keptPost=await p.locator("dialog[open]").count()===1;assert(report.keptPost);
 assert.equal(await field.inputValue(),'Còn nhớ chuyến đi này');
 await add.click();
 await p.locator('input[type=date]').fill('2026-12-15');
 await p.locator('input[type=time]').fill('09:30');
 await p.waitForFunction(()=>document.querySelector('dialog form img[src$="dai-noi.webp"]')?.naturalWidth>0);
 await p.waitForTimeout(200);
 await shot('schedule');
 await Promise.all([p.waitForResponse(res=>res.url().endsWith('/central/apply')),btn('Thêm vào lịch').click()]);
 if(theme==='light'){
 const recovery=p.locator('.tm-stop-recovery');
 await recovery.waitFor();
 assert.match(await recovery.innerText(),/09:30/);
 assert.equal(report.payload.fields.date,'2026-12-15');
 await btn('Kiểm tra và thử lại').click();
 }
 await p.waitForURL('**/trips/central/planner?stop=*');
 await p.locator('.tm-plan-day-list [aria-current]').waitFor();
 await p.waitForTimeout(400);
 await p.waitForFunction(()=>document.querySelector('img.tm-plan-thumb[src$="dai-noi.webp"]')?.naturalWidth>0);
 await shot('planner');
 assert.equal(report.writes,1);
 if(theme==='light')assert.equal(report.receipt,report.payload.operationId);
 report.day=await p.locator('.tm-plan-day-list [aria-current]').innerText();
 assert.equal(report.payload.fields.placeId,'hue');
 assert.equal(report.payload.fields.title,'Đại Nội Huế');
 assert.equal(report.payload.fields.date,'2026-12-15');
 assert.equal(report.payload.fields.time,'09:30');
 assert(!JSON.stringify(report.payload).includes('Christophe95'));
 assert.match(report.day,/Ngày 3/);
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.direct,report.day,errors);
 assert.deepEqual(errors,[]);
 assert(!report.matrix.some(row=>row.overflow));
}finally{await b.close()}
}
try{
 await srv.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]))
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
}finally{await srv.close()}
