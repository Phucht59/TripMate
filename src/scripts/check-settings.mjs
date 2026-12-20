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
 const dir='../docs/refinement/settings/'+variant+'/'+engine.name()+'-'+theme;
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
 await page.evaluate(()=>{history.pushState({},'', '/settings');dispatchEvent(new PopStateEvent('popstate'))});
 await page.locator('.tm-settings-shell').waitFor();
 for(const width of widths){
   await page.setViewportSize({width,height:844});
   const row=await page.evaluate(()=>{
     const links=[...document.querySelectorAll('a[href="/settings/privacy"]')].filter(a=>a.offsetWidth);
     const buttons=[...document.querySelectorAll('.tm-theme-options button')];
     return {width:innerWidth,privacy:links.length,overflow:document.documentElement.scrollWidth-innerWidth,
       wraps:buttons.some(b=>b.scrollWidth>b.clientWidth+1||b.offsetHeight>50),headings:document.querySelectorAll('h1').length};
   });
   report.matrix.push(row);
   if([320,390,768,1024,1440].includes(width))await shot('settings-'+width);
 }
 await page.setViewportSize({width:320,height:844});
 await page.getByRole('button',{name:'Sáng',exact:true}).click();
 await page.getByRole('button',{name:'Tối',exact:true}).click();
 await page.locator('a[href="/settings/privacy"]:visible').first().click();
 await page.waitForURL('**/settings/privacy');await page.locator('.tm-settings-back').click();
 await page.waitForURL('**/settings');
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 const problems=report.matrix.filter(r=>r.privacy!==1||r.overflow||r.wraps||r.headings!==1);
 console.log(engine.name(),theme,report.errors,problems.map(r=>r.width));
 if(variant==='after'){assert.equal(report.errors.length,0);assert.deepEqual(problems,[])}
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
