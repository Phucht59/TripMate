import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
const record=!process.argv.includes('--no-artifacts');
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {execFileSync} from 'node:child_process';
const srv=await createServer({cacheDir:'node_modules/.vite-group-pages',plugins:variant==='before'?[{
 name:'board-before',enforce:'pre',
 load(id){
  const file=id.split('/apps/web/src/')[1];
  if(['features/Community.tsx','lib/api.ts'].includes(file))return execFileSync('git',['show','e26808d:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4392,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/group-pages/'+variant+'/'+engine.name()+'-'+theme;
if(record)await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:360,height:800},colorScheme:theme});
 p.setDefaultTimeout(18000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');

 const author={handle:'mai-an',displayName:'Mai An'};
 const list=items=>({items,nextCursor:null});
 const report={browser:b.version(),theme,errors,cases:[]};

 const me={handle:'linh',displayName:'Linh',tastes:[]};
 const group={id:'team',kind:'trip',title:'Miền Trung · 5 ngày 4 đêm',members:[me,author],canManage:false};
 const post={id:'private-one',kind:'photo',author,body:'Gặp nhau bên sông Hoài',visibility:'private',groupId:'team',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const second={...post,id:'private-two',body:'Đón nắng ở An Bàng'};
 let calls=[],retry=false,revoked=false,media=0,bounded=false;
 await p.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const cursor=url.searchParams.get('cursor')||'first';
   if(path.includes('/media/')){media++;return r.fulfill({body:img,contentType:'image/webp'})}
   if(path==='/inbox')return r.fulfill({json:cursor==='first'?{items:[{...group,kind:'direct',id:'dm',participant:author}],nextCursor:'two'}:list([group])});
   if(path==='/community'&&url.searchParams.get('groupId')==='team'){
     calls.push(cursor);
     if(bounded)return r.fulfill({json:{items:[],nextCursor:'offset'+calls.length}});
     if(revoked)return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     if(cursor==='third'&&!retry){retry=true;return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}})}
     return r.fulfill({json:cursor==='first'?{items:[],nextCursor:'second'}:
       cursor==='second'?{items:[post],nextCursor:'third'}:{items:[second],nextCursor:'fourth'}});
   }
   return r.fulfill({json:({'/account':{profile:me},'/inbox/team':group,'/profiles/mai-an':{...author,tastes:[]},'/capabilities':{stories:false,media:true}})[path]??list([])});
 });
 for(const lang of ['vi','en']){
   calls=[];retry=false;revoked=false;media=0;bounded=false;
   await p.goto('http://127.0.0.1:4392/community?feed=groups');
   await p.evaluate(async lang=>{
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   const button=name=>p.getByRole('button',{name,exact:true});
   const more=button(lang==='vi'?'Tải thêm':'Load more');
   const title=p.getByText(group.title,{exact:true}).first();
   const first=p.getByText(post.body,{exact:true}),next=p.getByText(second.body,{exact:true});
   const snap=async name=>{
     await p.waitForTimeout(250);
     const state={name,lang,calls:[...calls],media,first:await first.count(),second:await next.count(),title:await title.count(),
       overflow:await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)};
     report.cases.push(state);
     if(record)await p.screenshot({path:out+'/'+lang+'-'+name+'.png'});
     assert(state.overflow<=1);
     return state;
   };
   await p.locator('.tm-group-boards').waitFor();
   if(variant==='after')await title.waitFor();else await more.waitFor();
   await snap('list');
   if(variant==='before')await more.click();
   await title.click();
   if(variant==='after')await first.waitFor();else await more.waitFor();
   await snap('board');
   if(variant==='before')await more.click();
   await first.waitFor();
   await p.waitForFunction(()=>document.querySelector('.tm-post img[src^="blob:"]')?.naturalWidth>0);
   const old=await p.locator('.tm-post img[src^="blob:"]').first().getAttribute('src');
   await more.click();await p.locator('[role=alert]').first().waitFor();
   await snap('failed');
   await p.locator('[role=alert] button').first().click();
   if(variant==='after')await next.waitFor();else await more.waitFor();
   const result=await snap('retry');
   if(variant==='after'){
     assert.deepEqual(calls,['first','second','third','third']);
     assert(result.first&&result.second&&result.media===2&&result.title);
     assert.equal(await p.locator('.tm-post img[src^="blob:"]').first().getAttribute('src'),old);
   }else{
     if(!result.first)await more.click();
     await first.waitFor();if(!result.second)await more.click();await next.waitFor();
   }
   const active=await p.locator('.tm-post img[src^="blob:"]').first().getAttribute('src');
   revoked=true;await more.click();await p.locator('[role=alert]').first().waitFor();
   const denied=await snap('denied');
   denied.blob=await p.evaluate(async url=>{try{return (await fetch(url)).ok}catch{return false}},active);
   if(variant==='after'){
     assert.deepEqual(denied.calls,['first','second','third','third','fourth']);
     assert(!denied.first&&!denied.second&&!denied.blob&&!denied.title&&!(await more.count()));
     await p.getByText(lang==='vi'?'Nhóm này không còn khả dụng.':'This group is no longer available.',{exact:true}).waitFor();
     calls=[];bounded=true;
     await p.locator('[role=alert] button').first().click();
     await more.waitFor();
     const limited=await snap('limit');
     assert.deepEqual(limited.calls,['first','offset1','offset2','offset3']);
     await more.click();await p.waitForTimeout(350);assert.equal(calls.length,5);
   }
 }
 if(record)await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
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