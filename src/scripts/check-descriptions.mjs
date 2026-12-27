import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {execFileSync} from 'node:child_process';
const srv=await createServer({plugins:variant==='before'?[{
 name:'descriptions-before',enforce:'pre',
 load(id){
  const file=id.split('/apps/web/src/')[1];
  if(['features/Community.tsx','features/PostCard.tsx'].includes(file))return execFileSync('git',['show','acd97ec:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4188,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/descriptions/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:694},colorScheme:theme});
 p.setDefaultTimeout(15000);
 p.setDefaultNavigationTimeout(30000);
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
 const attempts=[],tickets=[];
 await p.route('**/v1/media/upload-intent',r=>{
  const index=r.request().postDataJSON().index;tickets.push(index);
  return r.fulfill({json:{id:'slot-'+index,uploadUrl:null}});
 });
 await p.route('**/v1/community',r=>{
   if(r.request().method()!=='POST')return r.fallback();
   attempts.push(r.request().postDataJSON());
   return attempts.length===1?r.abort():r.fulfill({json:{id:'post-one'}});
 });
 const origin='http://127.0.0.1:4188';
 const start=async()=>{
 if(p.url()==='about:blank')await p.goto(origin+'/community');
 else {await p.waitForLoadState('networkidle');await p.reload({waitUntil:'domcontentloaded'})}
 await p.evaluate(async()=>{const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('reader');const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});

 };
 await start();
 const shot=async name=>{
  await p.evaluate(()=>document.fonts.ready);
  assert(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog,.tm-photo-descriptions,.tm-photo-descriptions label')].every(e=>e.scrollWidth<=e.clientWidth+1)));
  await p.screenshot({path:out+'/'+name+'.png'});
 };
 const btn=name=>p.getByRole('button',{name,exact:true});
 const labels=['Dây đèn lồng xanh trên phố cổ','Hồ nhìn từ bờ','Thuyền dưới chân núi'];
 await p.setViewportSize({width:390,height:844});
 await btn('Chia sẻ ảnh').click();
 await p.locator('.tm-roll input').setInputFiles(['hoi-an','da-lat','ha-long'].map(name=>'apps/web/public/assets/catalog/'+name+'.webp'));
 await p.locator('.tm-roll img').nth(2).waitFor();
 const toggle=p.locator('.tm-photo-descriptions summary');
 const fields=p.locator('.tm-photo-descriptions textarea');
 if(variant==='after'){
  await toggle.click();
  for(let i=0;i<3;i++)await fields.nth(i).fill(labels[i]);
  await p.locator('.tm-strip-pick').nth(1).click();
  await btn('Bỏ ảnh 2').click();
  assert.equal(await fields.nth(1).inputValue(),labels[2]);
  await fields.first().blur();
  await toggle.evaluate(e=>e.scrollIntoView({block:'center'}));
  await shot('editor');
  await btn('Lưu nháp').click();
  await p.locator('dialog').waitFor({state:'hidden'});
  await start();
  await btn('Viết tiếp bản nháp').click();
  await toggle.click();
  assert.equal(await fields.first().inputValue(),labels[0]);
  assert.equal(await fields.nth(1).inputValue(),labels[2]);
  await p.evaluate(async()=>{(await import('/src/lib/language.ts')).useLanguage.getState().select('en')});
  await p.setViewportSize({width:320,height:740});
  await toggle.evaluate(e=>e.scrollIntoView({block:'center'}));
  await p.locator('.tm-composer-author summary').getByText('Followers').waitFor();
  await shot('english');
  await p.evaluate(async()=>{(await import('/src/lib/language.ts')).useLanguage.getState().select('vi')});
  await btn('Đăng bài').click();
  await Promise.all([p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/v1/community')),p.locator('.tm-outbox').getByText('Thử lại').click()]);
  assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);
  assert.deepEqual(attempts[0].photoDescriptions,[labels[0],labels[2]]);
  assert.deepEqual(attempts[0].mediaIds,['slot-0','slot-1']);
  assert.equal(tickets.length,2);
 }else{await btn('Bỏ ảnh 2').click();await shot('editor');await btn('Đóng').click();await btn('Bỏ bản nháp').click();await p.locator('dialog').waitFor({state:'hidden'})}
 post.photoDescriptions=[labels[0],'',labels[2]];
 await p.setViewportSize({width:390,height:844});await start();
 const images=p.locator('.tm-photo-story img');
 await images.nth(2).waitFor();
 const alts=await images.evaluateAll(imgs=>imgs.map(img=>img.alt));
 if(variant==='after'){
  assert(alts[0].includes(labels[0]));assert(alts[2].includes(labels[2]));assert(!alts[1].includes(labels[1]));
 }
 await images.nth(2).click();
 const viewer=p.locator('.tm-detail-photo img');
 await viewer.waitFor();
 assert.equal(await viewer.getAttribute('alt'),alts[2]);
 await shot('viewer');
 await p.setViewportSize({width:1536,height:694});
 await viewer.waitFor();
 assert.equal(await viewer.getAttribute('alt'),alts[2]);
 await shot('desktop');
 await p.keyboard.press('ArrowLeft');
 await p.waitForFunction(alt=>document.querySelector('.tm-detail-photo img')?.alt===alt,alts[1]);
 assert.match(alts[1],/Ảnh 2 trên 3/);
 await p.keyboard.press('ArrowLeft');
 await p.waitForFunction(alt=>document.querySelector('.tm-detail-photo img')?.alt===alt,alts[0]);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/report.json',JSON.stringify({engine:b.version(),theme,errors,alts,tickets,attempts:attempts.length},null,2));
 console.log(engine.name(),theme,'ok');
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{for(const theme of ['dark','light'])await run(engine,theme)}));
}finally{await srv.close()}
