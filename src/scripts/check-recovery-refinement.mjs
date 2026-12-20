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
const out='../docs/refinement/recovery/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const errors=[];
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 const cases=[];
 for(const mode of [403,404,401,503,'decode']){
 const p=await b.newPage({viewport:{width:390,height:800},colorScheme:theme});
 p.setDefaultTimeout(25000);
 p.on('pageerror',e=>errors.push(e.message));
 const author={handle:'mai-an',displayName:'Mai An'};
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An.',visibility:'followers',mediaIds:['one','two'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const list=items=>({items,nextCursor:null});
 let reads=0;
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 if(path.includes('/media/')){
  if(path.endsWith('/one')&&(++reads===2||mode===401&&reads===3))return mode==='decode'?r.fulfill({body:'invalid',contentType:'image/webp'}):r.fulfill({status:mode,json:{}});
  return r.fulfill({body:img,contentType:'image/webp'});
 }
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':author,'/capabilities':{stories:true,media:true}})[path]||list([]);
 await r.fulfill({json});
 });
 await p.goto('http://127.0.0.1:4188/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const tile=p.locator('.tm-photo-story a').first();
 const src=await tile.locator('img').evaluate(i=>i.src);
 await tile.click();
 const viewer=p.locator('.tm-detail-photo');
 await viewer.locator('.tm-photo-status').filter({hasNotText:'Đang tải'}).waitFor();
 await p.waitForTimeout(250);
 const readable=await p.evaluate(url=>fetch(url).then(r=>r.ok).catch(()=>false),src);
 const retry=viewer.getByRole('button',{name:'Tải lại ảnh'});
 const entry={mode,readable,retry:await retry.count(),stale:await tile.locator('img').count()};
 if(mode===403||mode===503)await p.screenshot({path:out+'/'+mode+'.png'});
 if(variant==='after'){
  const recover=mode===503||mode==='decode';
  assert.equal(entry.retry,Number(recover));assert.equal(entry.readable,recover);assert.equal(entry.stale,Number(recover));
  if(recover){
   await retry.click();
   await viewer.locator('img').evaluate(i=>i.decode());
   assert.equal(reads,3);
   assert.equal(await tile.locator('img').getAttribute('src'),src);
  }
  await p.keyboard.press('Escape');await p.waitForURL('**/community');
  assert.equal(await tile.locator('img').count(),Number(recover));
  assert.equal(await p.locator('.tm-photo-story a').nth(1).locator('img').count(),1);
 }
 cases.push({...entry,reads});await p.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(out+'/report.json',JSON.stringify({browser:b.version(),theme,cases,errors},null,2)+'\n');
 console.log(engine.name(),theme,cases.map(x=>x.readable));
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all([chromium,firefox,webkit].map(async engine=>{for(const theme of ['dark','light'])await run(engine,theme)}));
}finally{await srv.close()}
