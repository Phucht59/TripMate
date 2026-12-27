import {chromium,webkit,firefox} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
process.env.VITE_FIREBASE_PROJECT_ID='';process.env.VITE_API_BASE_URL='';
const root='http://127.0.0.1:4384', dir='.local/feedworld';
await mkdir(dir,{recursive:true});
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4384,strictPort:true,hmr:false}});
await server.listen();
const engine=({webkit,firefox})[process.argv[2]]||chromium;
const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});


try{
for(const [width,height] of [[390,844],[1440,900]]){
const p=await b.newPage({baseURL:root,hasTouch:true,locale:'vi-VN',viewport:{width,height}});
const shot=async tag=>{await p.screenshot({path:dir+'/'+width+'-'+tag+'.png'})}
const wait=ms=>p.waitForTimeout(ms);
const scroll=()=>p.evaluate(()=>Math.round(window.scrollY));
p.setDefaultTimeout(13000);
const errors=[];
p.on('pageerror',e=>{console.log('error',e.message);errors.push(e.message)});
const base=Date.now()-5*60*1000;
const post=n=>({id:'check'+n,body:'Đã đến nơi '+n+' • Hôm nay ghé qua phố cổ, trời vừa tạnh mưa. Quán cà phê trong ngõ mở cửa đến tám giờ tối, có dịp mình sẽ quay lại.',createdAt:base+n*12000,author:{handle:'travel'+n,displayName:'Duy Anh '+n},mediaIds:[],placeIds:[],kind:'status',visibility:'public',canDelete:false,trip:null,hearts:2,hearted:false,heartCount:2,liked:false});
let items=Array.from({length:13},(_,n)=>post(13-n));
const requests=[];
await p.route('**/v1/**',async r=>{
 const url=new URL(r.request().url());const path=url.pathname.slice(3);
 const empty={items:[],nextCursor:null};
 if(path==='/community'){
    requests.push(url.search);
    await wait(680);
    return r.fulfill({json:{...empty,items:url.searchParams.get('mode')==='following'?items:[]}});
 }
 return r.fulfill({json:path==='/capabilities'?{publicBrowsing:true,media:true}:empty});
});
try{
 await p.goto('/community?feed=following',{waitUntil:'domcontentloaded'});
 await p.locator('.tm-feed-page').waitFor();
 await p.evaluate(async()=>{
   const {useSession}=await import('/src/lib/session.ts');
   const {useWorkspace}=await import('/src/state/workspace.ts');
   useWorkspace.getState().setActor('reader');
   useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
 });
 const nav=p.locator('.tm-nav-link[href="/community"]:visible').first();
 const end=p.locator('.tm-feed-refresh:visible').first();
 const cards=p.locator('.tm-feed-entry [data-feed-id]');
 const latest=()=>cards.first().getAttribute('data-feed-id');
 const following=()=>p.locator('.tm-feed-page[data-following=true] .tm-page-tabs button[aria-pressed=true]').innerText();
 await cards.first().waitFor();
 await wait(900);await shot('start');
 console.log({width,init:requests,follow:await following(),latest:await latest(),n:await cards.count(),nav:await nav.count(),end:await end.count(),url:p.url(),errors});

 const tap=locator=>width===390?locator.tap():locator.click();
 async function refresh(kind,target,num,change,top){
   await p.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));await wait(450);
   if(kind!=='nav') await target.scrollIntoViewIfNeeded();
   await wait(450);
   const start=await scroll();
   if(change)items=[post(num),...items.slice(0,-1)];
   const n=requests.length;
   await shot(kind+'-before');
   await tap(target);
   if(kind==='nav') {await wait(75);await tap(target);}
   await wait(1800);
   const result={width,kind,start,next:await scroll(),read:requests.slice(n),follow:await following(),newest:await latest(),count:await cards.count(),query:new URL(p.url()).search,notice:await p.locator('.tm-feed-update').first().textContent({timeout:350}).catch(()=>''),visible:await cards.first().evaluate(n=>n.getBoundingClientRect().top<window.innerHeight),horizontal:await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)};
   console.log(JSON.stringify(result));await shot(kind+'-after');
   assert.ok(start>500);assert.deepEqual(result.read,['?mode=following']);
   assert.equal(result.follow,'Đang theo dõi');assert.equal(result.query,'?feed=following');assert.equal(result.count,13);
   assert.equal(result.newest,'check'+num);assert.ok(result.horizontal<=1);
   assert.ok(top?result.next<5&&result.visible:Math.abs(result.next-start)<4,'scroll');
 }
 await refresh('nav',nav,14,true,true);
 await refresh('same',end,14,false,false);
 await refresh('new',end,15,true,true);
 assert.deepEqual(errors,[]);
} catch(e){await shot('failure');console.log('failed',width,e.message);process.exitCode=1}
finally{await p.close()}
}
}finally{await b.close();await server.close()}
