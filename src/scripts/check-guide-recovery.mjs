import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const before=process.argv.includes('--before');
const out='../docs/refinement/read-pages/guide-recovery';
await mkdir(out,{recursive:true});
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4194,strictPort:true,hmr:false}});
await server.listen();
try {
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4194',viewport:{width:390,height:844},colorScheme:engine===webkit?'dark':'light'});
 page.setDefaultTimeout(25000);
 const errors=[], attempts=[];
 page.on('pageerror',e=>errors.push(e.message));
 const guide={title:'Cuối tuần bên sông Hoài',destination:'Hội An',summary:'Tản bộ cùng bạn bè',tips:'Đi sớm để tránh nắng'};
 await page.route('**/v1/**',async r=>{
   const path=new URL(r.request().url()).pathname;
   if(path==='/v1/guides'&&r.request().method()==='POST'){
     attempts.push(r.request().postDataJSON());
     if(attempts.length===1)return r.abort('failed');
     return r.fulfill({json:{id:'published'}});
   }
   const json=path==='/v1/account'?{profile:{handle:'linh'}}:
     path==='/v1/guides/published'?{...guide,id:'published',itinerary:attempts[0].itinerary,visibility:'members',version:1,author:{handle:'linh'}}:{items:[],nextCursor:null};
   return r.fulfill({json});
 });
 const identity=uid=>page.evaluate(async uid=>{
   const {useWorkspace}=await import('/src/state/workspace.ts');
   const {useSession}=await import('/src/lib/session.ts');
   useWorkspace.getState().setActor(uid);
   useSession.setState({user:{uid,getIdToken:async()=>'local'},verified:true,ready:true,generation:useSession.getState().generation+1});
 },uid);
 const title=page.locator('[name=title]');
 const editor=async()=>{
   await identity('linh');
   await page.evaluate(()=>{history.pushState({},'', '/guides/new');dispatchEvent(new PopStateEvent('popstate'))});
   await title.waitFor();
 };
 const snap=async name=>{
   for(const width of [320,390,768,1440]){
     await page.setViewportSize({width,height:844});
     await page.evaluate(()=>document.fonts.ready);
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     if(width===390)await page.screenshot({path:out+'/'+engine.name()+'-'+name+'.png'});
   }
   await page.setViewportSize({width:390,height:844});
 };
 await page.goto('/community');
 await editor();
 for(const [key,value] of Object.entries(guide))await page.locator('[name='+key+']').fill(value);
 const stops=page.locator('.tm-guide-row input[type=text]');
 await stops.first().fill('Phố cổ');
 await page.getByText('Thêm ngày',{exact:true}).click();
 await stops.nth(1).fill('Chợ sáng');
 await page.reload({waitUntil:'domcontentloaded'});
 await editor();
 assert.equal(await title.inputValue(),before?'':guide.title);
 await snap(before?'before':'restored');
 if(!before){
   assert.deepEqual(await stops.evaluateAll(es=>es.map(e=>e.value)),['Phố cổ','Chợ sáng']);
   assert.equal(attempts.length,0);
   await page.getByRole('button',{name:'Xuất bản cẩm nang',exact:true}).click();
   const retry=page.getByRole('button',{name:'Thử xuất bản lại',exact:true});
   await retry.waitFor();
   assert(await retry.evaluate(b=>b===document.activeElement && b.getBoundingClientRect().top>45 && b.getBoundingClientRect().bottom<innerHeight-80));
   await page.reload({waitUntil:'domcontentloaded'});
   await editor();
   await retry.waitFor();
   await snap('unknown');
   assert.equal(attempts.length,1);
   assert(await title.isDisabled());
   await retry.click();
   await page.waitForURL('**/guides/published');
   assert.equal(attempts.length,2);
   assert.deepEqual(attempts[1],attempts[0]);
   await editor();
   assert.equal(await title.inputValue(),'');
   await title.fill('Riêng của Linh');
   await identity('minh');
   await page.waitForFunction(()=>document.querySelector('[name=title]')?.value==='');
   await identity('linh');
   await page.waitForFunction(()=>document.querySelector('[name=title]')?.value==='');
   assert(!await page.evaluate(()=>JSON.stringify(sessionStorage).includes('Riêng của Linh')));
 }
 assert.deepEqual(errors,[]);
 const result={engine:engine.name(),version:browser.version(),before,restored:!before,widths:[320,390,768,1440],requests:attempts.length,errors};
 await writeFile(out+'/'+engine.name()+(before?'-before':'-after')+'.json',JSON.stringify(result,null,2)+'\n');
 console.log(result);
 }finally{await browser.close()}
}
}finally{await server.close()}
