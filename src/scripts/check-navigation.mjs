import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const server = await createServer({ root:'apps/web',server:{ host:'127.0.0.1',port:4189,strictPort:true,hmr:false } });
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const sample=Array.from({length:18},(_,i)=>({id:'hoi-an-'+i,name:'Phố cổ Hội An '+(i+1),destination:'Hội An',region:'Miền Trung',category:'Văn hóa',photoCredit:{url:'https://example.org',author:'QA',license:'Fixture'},photo:'/assets/catalog/hoi-an.webp'}));
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir='../docs/refinement/navigation/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4189',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const json=path==='/places'? list(url.searchParams.get('query')==='zzzzzz'?[]:sample):
     path.startsWith('/places/')&&!path.endsWith('reviews')?sample.find(x=>path==='/places/'+x.id):
     path==='/account'? {profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
   await r.fulfill({json:json??list([])});
 });
 await page.goto('/community');
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 for(const width of widths){
   await page.setViewportSize({width,height:844});
   await page.waitForTimeout(80);
   const row=await page.evaluate(()=>{
    const visible=s=>[...document.querySelectorAll(s)].filter(x=>x.offsetWidth>0);
    const header=document.querySelector('.tm-mobile-utility');
    const items=visible('.tm-mobile-utility a');
    const rects=items.map(x=>x.getBoundingClientRect());
    return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,header:header.offsetHeight,overlap:rects.some((r,i)=>i&&rects[i-1].right>r.left+1),today:visible('a[href="/today"]').length,create:visible('button[aria-label="Tạo"]').length};
   });
   report.matrix.push(row);
   if([320,390,768,1024,1440].includes(width))await shot('community-'+width);
 }
 await page.setViewportSize({width:390,height:844});
 const tap=selector=>page.locator(selector).first().click();
 const create=page.locator('.tm-mobile-bottom button');
 await create.focus();await page.keyboard.press('Enter');
 await page.locator('.tm-create-options').waitFor();await shot('create');
 await page.keyboard.press('Escape');await page.locator('.tm-create-options').waitFor({state:'detached'});
 report.focus=await create.evaluate(el=>el===document.activeElement);
 if(variant==='after')await tap('.tm-mobile-utility a[href="/today"]');
 else await page.evaluate(()=>{history.pushState({},'', '/today');dispatchEvent(new PopStateEvent('popstate'))});
 await page.locator('.tm-today-content a[href="/trips/new"]').first().waitFor();
 await shot('today');
 await tap('.tm-mobile-bottom a[href="/explore"]');
 const field=page.getByRole('searchbox').first();
 await field.fill('Hội An');
 const filter=page.getByRole('button',{name:'Văn hóa',exact:true});
 await filter.click();
 await page.waitForTimeout(500);
 const target=page.locator('.tm-place-card').nth(14);
 await target.evaluate(el=>el.scrollIntoView({block:'center'}));
 await page.waitForTimeout(200);
 const positions=()=>page.evaluate(()=>[...document.querySelectorAll('.tm-explore-filters,.tm-discovery-grid')].map(x=>x.scrollLeft));
 report.leftBefore=await positions();report.before=await page.evaluate(()=>scrollY);
 await target.click();
 await page.waitForURL('**/places/*');await page.locator('.tm-place-hero').waitFor();await shot('place');
 await page.goBack();await target.waitFor({state:'attached'});await page.waitForTimeout(400);
 report.leftAfter=await positions();report.after=await page.evaluate(()=>scrollY);
 report.query=await field.inputValue();
 report.filter=await filter.getAttribute('aria-pressed');
 await shot('back');
 await page.evaluate(()=>scrollTo(0,0));
 await page.getByRole('button',{name:'Địa điểm',exact:true}).click();
 await field.fill('zzzzzz');await page.waitForTimeout(1000);await shot('custom');
 await page.evaluate(()=>{history.pushState({},'', '/create');dispatchEvent(new PopStateEvent('popstate'))});await page.getByText('Viết bài',{exact:true}).first().waitFor();await shot('link');
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.before,report.after,report.focus,report.errors,report.matrix.filter(x=>x.header>60||x.overflow||x.overlap||!x.today||!x.create).map(x=>x.width));
 if(variant==='after'){
  assert.equal(report.errors.length,0);
  assert.equal(report.query,'Hội An');assert.equal(report.filter,'true');
  assert(Math.abs(report.before-report.after)<3);
  assert(report.focus);assert(report.leftBefore[1]>0);assert(report.leftBefore.every((x,i)=>Math.abs(x-report.leftAfter[i])<3));
  assert(report.matrix.every(x=>x.today&&x.create&&!x.overflow&&!x.overlap&&x.header<=60));
 }
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
