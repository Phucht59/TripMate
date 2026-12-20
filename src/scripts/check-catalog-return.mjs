import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const sample=Array.from({length:18},(_,i)=>({id:'hoi-an-'+i,name:'Phố cổ Hội An '+(i+1),destination:'Hội An',region:'Miền Trung',category:'Văn hóa',photoCredit:{url:'https://example.org',author:'QA',license:'Fixture'},photo:'/assets/catalog/hoi-an.webp'}));
const list=items=>({items,nextCursor:null});
const before=process.argv.includes('--before');
const dir='.local/launch/catalog-return/'+(before?'before':'after');
export async function exercise(page,label) {
 await mkdir(dir,{recursive:true});
 const reads=[],errors=[],metrics=[];
 page.on('pageerror',e=>errors.push(e.name));
 page.on('response',res=>{
   const req=res.request();
   const path=new URL(req.url()).pathname;
   if(req.method()==='GET'&&path.startsWith('/v1/places'))reads.push(path);
 });
 const tile=page.locator('.tm-discovery-grid .tm-place-card').first();
 await page.goto('/explore');
 await tile.waitFor();
 await page.waitForLoadState('networkidle');
 const cold=reads.length;
 const target=await tile.getAttribute('href');
 await page.evaluate(()=>{
   window.measure=selector=>{
     const start=performance.now();
     window.rendered=new Promise(resolve=>{
       const paint=()=>{
         const img=document.querySelector(selector);
         if(!img)return requestAnimationFrame(paint);
         img.decode().then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(Math.round(performance.now()-start)))),()=>requestAnimationFrame(paint));
       };
       requestAnimationFrame(paint);
     });
   };
   document.addEventListener('click',event=>{
     if(event.target.closest('.tm-place-card'))window.measure('.tm-place-hero img');
   },true);
 });
 for(let i=0;i<5;i++){
   const review=page.waitForResponse(resp=>new URL(resp.url()).pathname==='/v1'+target+'/reviews'&&resp.request().method()==='GET'&&resp.status()===200);
   await tile.click();
   await page.locator('.tm-place-hero img').waitFor();
   const detail=await page.evaluate(()=>window.rendered);
   await review;
   if(i===0)await page.screenshot({path:dir+'/'+label+'.png'});
   await page.evaluate(()=>window.measure('.tm-discovery-grid .tm-place-card img'));
   await page.goBack();
   await tile.waitFor();
   assert.equal(await tile.getAttribute('href'),target);
   const back=await page.evaluate(()=>window.rendered);
   metrics.push({detail,back});
 }
 const stats={label,cold,extra:reads.slice(cold).filter(p=>!p.endsWith('/reviews')).length,reviews:reads.filter(p=>p.endsWith('/reviews')).length,metrics,errors};
 console.log(JSON.stringify(stats));
 await writeFile(dir+'/'+label+'.json',JSON.stringify(stats,null,2));
 assert.deepEqual(errors,[]);
 assert(stats.reviews>=5);
 assert(metrics.every(row=>row.detail>0&&row.back>0));
 if(!before)assert.equal(stats.extra,0);
}
export async function stability(page,label){
 const folder=dir+'-layout';
 await mkdir(folder,{recursive:true});
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/v1/guides?*',async route=>{
   if(new URL(route.request().url()).searchParams.has('placeId'))await gate;
   await route.fallback();
 });
 const tile=page.locator('.tm-discovery-grid .tm-place-card').first();
 await tile.click();
 const intro=page.locator('.tm-place-intro');
 await intro.locator('img').evaluate(img=>img.decode());
 await page.evaluate(()=>document.fonts.ready);
 const positions=()=>page.evaluate(()=>['.tm-place-intro h1','.tm-place-intro .tm-primary','.tm-place-information','.tm-place-content .tm-page-tabs'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().top+scrollY)));
 const initial=await positions();
 await page.screenshot({path:folder+'/'+label+'-waiting.png'});
 release();
 await page.locator('.tm-place-insight').waitFor({timeout:10000});
 const ready=await positions();
 await page.screenshot({path:folder+'/'+label+'-ready.png'});
 console.log('layout',label,initial,ready);
 await writeFile(folder+'/'+label+'.json',JSON.stringify({initial,ready}));
 if(!before)assert.deepEqual(ready,initial);
}
if(process.argv.includes('--local-catalog')){
 process.env.VITE_FIREBASE_PROJECT_ID='';
 process.env.VITE_API_BASE_URL='';
 const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4437,strictPort:true,hmr:false}});
 await server.listen();
 try{
 for(const engine of [chromium,webkit,firefox]){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
   const page=await browser.newPage({baseURL:'http://127.0.0.1:4437',viewport:{width:engine===firefox?1440:390,height:844},colorScheme:engine===webkit?'light':'dark',reducedMotion:'reduce'});
   await page.route('**/v1/**',async r=>{
     const path=new URL(r.request().url()).pathname.slice(3);
     if(path.startsWith('/places'))await new Promise(resolve=>setTimeout(resolve,300));
     if(path==='/guides' && new URL(r.request().url()).searchParams.has('placeId') && process.argv.includes('--layout')){
       return r.fulfill({json:list([{id:'walk',author:{handle:'mai-an'},tips:'Đi bộ từ Chùa Cầu trước bữa tối.',title:'Đêm phố Hội'}])});
     }
     const json=path==='/places'?list(sample):sample.find(x=>path==='/places/'+x.id)??list([]);
     await r.fulfill({json});
   });
   if(process.argv.includes('--layout')){
     await page.goto('/explore');
     await stability(page,engine.name());
   }else await exercise(page,engine.name());
  }finally{await browser.close()}
 }
 }finally{await server.close()}
}
