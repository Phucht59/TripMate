import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4194,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/identity/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 let release;const wait=new Promise(resolve=>{release=resolve});
 const authors=[author,...['Thanh Nga','Bảo Lan','Đức Minh','Hoàng Anh Khôi','Minh Duy','Quỳnh Chi','Hải Bình','Hà','Linh','Huy','Trần Nguyễn Thanh Hương'].map((displayName,i)=>({displayName,handle:'ban-'+i}))];
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(14),location:'Phố cổ Hội An',visibility:'public',mediaIds:['one','two','three'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const list=items=>({items,nextCursor:null});
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 await new Promise(ok=>setTimeout(ok,45));
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.includes('/media/'))media++;
 if(path.endsWith("/photo"))await wait;else await new Promise(ok=>setTimeout(ok,150));return r.fulfill({body:path.endsWith("two")?await readFile("apps/web/public/assets/catalog/da-lat.webp"):path.endsWith("three")?await readFile("apps/web/public/assets/catalog/ha-long.webp"):img,contentType:'image/webp'})}
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list(authors.map((author,i)=>({id:'story-'+i,author,expiresAt:Date.now()+600000}))),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4194';
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});

 const report={browser:b.version(),theme,errors,matrix:[]};
 const chips=p.locator('.tm-story-chip');
 await p.setViewportSize({width:390,height:844});await chips.last().waitFor();await p.evaluate(()=>document.fonts.ready);
 const measure=()=>chips.evaluateAll(rows=>[document.querySelector(".tm-composer-trigger").getBoundingClientRect().top,...rows.map(x=>[x.offsetWidth,x.offsetHeight,x.offsetLeft])]);
 await p.waitForTimeout(350);await shot("settled");const loading=await measure();await shot('loading');release();
 await chips.last().locator('img').first().waitFor();await p.waitForTimeout(250);
 report.loading=loading;report.ready=await measure();report.stable=JSON.stringify(loading)===JSON.stringify(report.ready);
 report.identity=await chips.first().locator('.tm-avatar').count()>0&&await chips.first().locator('.tm-avatar').innerText()===await p.locator('.tm-post-heading .tm-avatar').first().innerText();
 const strip=p.locator('.tm-story-strip');
 for(const width of [320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1536,1600,1920,2560]){
 await p.setViewportSize({width,height:width===1536?694:844});
 if(width!==1280)await p.waitForTimeout(300);
 await strip.evaluate(el=>el.scrollLeft=0);
 if([390,1536].includes(width))await shot('row'+width);
 await chips.first().focus();
 for(let i=1;i<7;i++)await p.keyboard.press('Tab');
 await p.waitForTimeout(width===1280?400:180);
 const inspect=el=>{
 const box=el.getBoundingClientRect(),outer=el.parentElement.getBoundingClientRect();
 const name=el.querySelector('.tm-story-name')??el.lastElementChild;
 return {focused:document.activeElement===el,inside:box.x>=outer.x-1&&box.right<=outer.right+1,fullName:name.scrollWidth<=name.clientWidth+1&&name.scrollHeight<=name.clientHeight+1,overflow:document.documentElement.scrollWidth>innerWidth+1};
 };
 const result=await chips.nth(6).evaluate(inspect);
 if(width===390)await shot('selected');
 for(let i=7;i<12;i++)await p.keyboard.press('Tab');
 await p.waitForTimeout(150);
 const last=await chips.last().evaluate(inspect);
 report.matrix.push({width,...result,last});
 if(width===390)await shot('last');
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 const failed=report.matrix.filter(x=>x.overflow||!x.inside||!x.focused||!x.fullName||!x.last.inside||!x.last.fullName||!x.last.focused||x.last.overflow);
 console.log(engine.name(),theme,report.stable,report.identity,failed.map(x=>x.width));
 if(variant==='after'){assert.deepEqual(errors,[]);assert(report.stable&&report.identity);assert.deepEqual(failed,[])}
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}