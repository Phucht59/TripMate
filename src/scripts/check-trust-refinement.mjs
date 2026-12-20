import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4196,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/trust/'+variant+'/'+engine.name()+'-'+theme;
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
 let status=200;
 const story={id:'test',author,caption:'Bờ sông lúc hoàng hôn',expiresAt:Date.now()+600000};
 const post={id:'post-one',kind:'photo',author,body:'Chỉ người theo dõi',visibility:'followers',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 const code=status;
 await new Promise(ok=>setTimeout(ok,60));
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(code!==200)return r.fulfill({status:code,json:{code:'unavailable',requestId:'local-request'}});
 return r.fulfill({body:img,contentType:'image/webp'});
 }
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following:true},'/capabilities':{stories:true,media:true},'/stories':list([story])})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4196';
 const switchTo=uid=>p.evaluate(async uid=>{
 const {useSession}=await import('/src/lib/session.ts');
 const {useWorkspace}=await import('/src/state/workspace.ts');
 useWorkspace.getState().setActor(uid);
 useSession.setState(s=>({user:uid?{uid,getIdToken:async()=>uid}:null,verified:!!uid,generation:s.generation+1}));
 },uid);
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});
 for(const code of [403,404,503]){
 status=200;
 await p.goto(origin+'/community',{waitUntil:'domcontentloaded'});
 await switchTo('reader');
 const chip=p.locator('.tm-story-chip');
 await p.waitForFunction(()=>document.querySelector('.tm-story-portrait img')?.naturalWidth>0);
 const url=await chip.locator('img').getAttribute('src');
 status=code;
 await Promise.all([p.waitForResponse(res=>res.url().endsWith('/stories/test/photo')&&res.status()===code),chip.click()]);
 await p.waitForTimeout(450);
 const state={code,preview:await chip.locator('img').count(),caption:await p.locator('.tm-story-frame p').count(),reply:await p.locator('.tm-story-reply').count(),blobLive:await p.evaluate(async url=>{try{return (await fetch(url)).ok}catch{return false}},url)};
 if(variant==='after'&&code!==503)await p.getByText('Tin này không còn khả dụng.',{exact:true}).waitFor();
 await p.waitForTimeout(250);await shot('story'+code);
 report.cases.push(state);
 if(variant==='after'){
 if(code!==503)assert(!state.preview&&!state.caption&&!state.reply&&!state.blobLive);
 else{
 status=200;
 await p.getByRole('button',{name:'Tải lại ảnh'}).click();
 await p.waitForFunction(()=>document.querySelector('.tm-story-frame img')?.naturalWidth>0);
 report.recovered=true;
 }
 }
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.cases);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}