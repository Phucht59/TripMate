import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=process.argv.includes('--no-artifacts')?'.local/launch/':'../docs/refinement/';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {execFileSync} from 'node:child_process';
const srv=await createServer({cacheDir:'node_modules/.vite-feed-pages',plugins:process.argv.includes('--baseline')?[{
  name:'prior-route',enforce:'pre',
  load(id){
    const file=id.split('/apps/web/src/')[1];
    if(['App.tsx','features/Community.tsx'].includes(file))return execFileSync('git',['show','90c8f0b:src/apps/web/src/'+file],{encoding:'utf8'});
  }
}]:variant==='before'?[{
 name:'feed-before',enforce:'pre',
 load(id){
  const file=id.split('/apps/web/src/')[1];
  if(file==='App.tsx')return execFileSync('git',['show','90c8f0b:src/apps/web/src/App.tsx'],{encoding:'utf8'});
   if(['features/Community.tsx','lib/api.ts'].includes(file))return execFileSync('git',['show','86b23f7:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4393,strictPort:true,hmr:false}});
async function run(engine,theme){
const out=root+'feed-pages/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
 p.setDefaultTimeout(18000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');

 const author={handle:'mai-an',displayName:'Mai An'};
 const list=items=>({items,nextCursor:null});
 const report={browser:b.version(),theme,errors,cases:[]};

 const me={handle:'linh',displayName:'Linh',tastes:[]};
 const post={id:'private-one',kind:'photo',author,body:'Gặp nhau bên sông Hoài',visibility:'followers',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const second={...post,id:'private-two',body:'Đón nắng ở An Bàng'};
 let calls=[],media=0,revoked=false,attempts=0,deny=false,mode='for-you',limit=false;
 await p.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const cursor=url.searchParams.get('cursor')||'first';
   if(path.includes('/media/')){media++;return r.fulfill({body:img,contentType:'image/webp'})}
   if(path==='/community'&&url.searchParams.has('mode')){
     const target=url.searchParams.get('mode');
     if(target!==mode)return r.fulfill({json:list([])});
     calls.push(cursor);
     if(deny&&cursor==='third')return r.fulfill({status:403,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     if(limit)return r.fulfill({json:{items:[],nextCursor:'offset'+calls.length}});
     if(revoked)return r.fulfill({json:list([])});
     if(cursor==='third'&&++attempts===1)return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
     return r.fulfill({json:cursor==='first'?{items:[],nextCursor:'second'}:
       cursor==='second'?{items:[post],nextCursor:'third'}:list([second])});
   }
   return r.fulfill({json:({'/account':{profile:me},'/profiles/mai-an':{...author,tastes:[],following:!revoked},'/capabilities':{stories:false,media:true}})[path]??list([])});
 });
 for(const lang of ['vi','en']){
   await p.goto('http://127.0.0.1:4393/community?feed=groups');
   await p.evaluate(async lang=>{
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   await p.locator('.tm-group-boards').waitFor();
   for(mode of ['following','for-you']){
     calls=[];media=0;attempts=0;revoked=false;limit=false;
     const tabs=p.locator('.tm-community-header .tm-page-tabs button');
     const tab=tabs.nth(mode==='following'?1:0);
     const next=p.locator('.tm-feed').getByRole('button',{name:lang==='vi'?'Tải thêm':'Load more',exact:true});
     const photos=p.locator('.tm-feed-entry img[src^="blob:"]');
     const posts=p.locator('.tm-feed-entry');
     const snap=async name=>{
       await p.waitForTimeout(200);
       const state={name,mode,lang,calls:[...calls],media,count:await posts.count(),retry:await next.count(),
         overflow:await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)};
       report.cases.push(state);
       await p.screenshot({path:out+'/'+lang+'-'+mode+'-'+name+'.png'});
       assert(state.overflow<=1);return state;
     };
     await tab.click();await next.waitFor();
     await snap('start');
     if(variant==='before')await next.click();
     await photos.first().waitFor();
     const first=await photos.first().getAttribute('src');
     const action=await next.elementHandle();
     await next.click();await p.locator('.tm-feed [role=alert] button').waitFor();
     if(variant==='after')assert(await action.evaluate(e=>e===document.querySelector('.tm-feed [role=alert] button')));
     const failure=await snap('failure');
     await p.locator('.tm-feed [role=alert] button').click();
     if(variant==='after')await photos.nth(1).waitFor();else await p.waitForFunction(()=>!document.querySelector('.tm-feed [role=alert]'));
     const retry=await snap('retry');
     if(variant==='after'){
       assert(!failure.retry&&failure.count===1);
       assert.deepEqual(calls,['first','second','third','third']);
       assert.equal(await photos.first().getAttribute('src'),first);
       assert.equal(media,2);assert.equal(retry.count,2);
     }else if(!retry.count){await next.click();await photos.first().waitFor()}
     const url=await photos.first().getAttribute('src');
     revoked=true;
     await p.evaluate(()=>window.dispatchEvent(new CustomEvent('tripmate:following',{detail:{handle:'mai-an',enabled:false}})));
     await posts.first().waitFor({state:'detached'});
     const gone=await snap('unfollow');
     gone.blob=await p.evaluate(async u=>{try{return (await fetch(u)).ok}catch{return false}},url);
     assert(!gone.count&&!gone.blob);
     await tabs.nth(2).click();await p.locator('.tm-group-boards').waitFor();
     if(variant==='after'){
       calls=[];limit=true;
       await tab.click();await next.waitFor();await snap('limit');
       assert.deepEqual(calls,['first','offset1','offset2','offset3']);
       await next.click();await p.waitForTimeout(250);assert.equal(calls.length,5);
       await tabs.nth(2).click();await p.locator('.tm-group-boards').waitFor();
       calls=[];deny=true;limit=false;revoked=false;
       await tab.click();
       await p.locator('.tm-feed-entry img[src^="blob:"], .tm-feed [role=alert]').first().waitFor();
       assert.deepEqual(calls,['first','second'],'Do not replay depth from empty pages');
       await photos.first().waitFor();
       const protectedUrl=await photos.first().getAttribute('src');
       await next.click();await p.locator('.tm-feed [role=alert]').waitFor();
       const denied=await snap('denied');
       denied.blob=await p.evaluate(async u=>{try{return (await fetch(u)).ok}catch{return false}},protectedUrl);
       assert(!denied.count&&!denied.blob&&!denied.retry);
       deny=false;await tabs.nth(2).click();await p.locator('.tm-group-boards').waitFor();
     }
   }
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.cases.length);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}