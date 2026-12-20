import assert from 'node:assert/strict';
import {chromium,webkit,firefox} from 'playwright-core';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';

const baseline=process.argv.includes('--before');

const server=await createServer({root:'apps/web',envDir:false,cacheDir:'node_modules/.vite-saved-entry',
  plugins:baseline?[{name:'serial-library',enforce:'pre',load(id){
    const file=['App.tsx','features/Library.tsx'].find(s=>id.endsWith('/src/'+s));
    if(file)return execFileSync('git',['show','1679910:src/apps/web/src/'+file],{encoding:'utf8'});
  }}]:[],
  server:{host:'127.0.0.1',port:4368,strictPort:true,hmr:false}});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
await server.listen();
try{
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
   const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
   try{
     for(const iteration of [0,1,2,3]){
       const page=await browser.newPage({baseURL:'http://127.0.0.1:4368',viewport:{width:390,height:844}});
       const marks={},errors=[];
       const stamp=key=>marks[key]=Date.now();
       page.on('pageerror',error=>errors.push(error.name));
       page.setDefaultTimeout(30000);
       // Exercise a cold route even on desktops that would speculate at idle.
       await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
       let calls=0;
       await page.route('**/features/Library.tsx*',async route=>{
         stamp('chunk');await wait(380);stamp('release');await route.continue();
       });
       await page.route('**/v1/**',async route=>{
         const url=new URL(route.request().url());
         if(url.pathname==='/v1/account'){
           stamp('account');
           await wait(100);
           stamp('gate');
           return route.fulfill({json:{profile:{handle:'mai-an',displayName:'Mai An',tastes:[]}}});
         }
         if(url.pathname==='/v1/saved'){
           calls++;
           stamp('list');
           assert.equal(url.searchParams.get('collectionId'),null);
           await wait(450);
           return route.fulfill({json:{items:[{kind:'place',id:'hoi-an',available:true,title:'Hội An'}],nextCursor:null}});
         }
         await route.fulfill({json:{items:[],nextCursor:null}});
       });
       await page.goto('/community');
       await page.evaluate(async()=>{
         const {useSession}=await import('/src/lib/session.ts');
         useSession.setState({user:{uid:'mai',getIdToken:async()=>'local'},verified:true,generation:1});
       });
       const link=page.locator('a[href="/saved"]:visible').first();
       await link.waitFor();
       assert.equal(calls,0);
       await page.evaluate(()=>{
         const get=window.fetch;
         window.fetch=(url,options)=>{
           if(String(url).endsWith('/v1/saved'))window.listAt=performance.now();
           return get(url,options);
         };
         document.addEventListener('click',()=>{
           window.tap=performance.now();
           const sample=()=>{
             const card=document.querySelector('.tm-saved-body .tm-saved-image-card strong');
             if(card?.textContent==='Hội An' && card.getBoundingClientRect().height>0)window.first=performance.now();
             else if(performance.now()-window.tap<9000)requestAnimationFrame(sample);
           };
           requestAnimationFrame(sample);
         },{once:true,capture:true});
       });
       await Promise.all([
         page.waitForRequest(req=>new URL(req.url()).pathname==='/v1/saved'),
         link.click(),
       ]);
       if(iteration===3){
         await page.evaluate(async()=>{
           const {useSession}=await import('/src/lib/session.ts');
           useSession.setState({user:null,verified:false,generation:2});
         });
         await page.waitForURL('**/auth');
         await wait(550);
         assert.equal(await page.locator('.tm-saved-body').count(),0);
       }else {
         await page.locator('.tm-saved-body').getByText('Hội An',{exact:true}).first().waitFor();
         await page.waitForFunction(()=>window.first);
         const times=await page.evaluate(()=>[window.listAt-window.tap,window.first-window.tap].map(Math.round));
         console.log(engine.name(),iteration,'tap-to-list',times[0],'tap-to-frame',times[1],'module-end-minus-list',marks.release-marks.list);
         assert(marks.list>=marks.gate);
         assert(baseline?marks.list>=marks.release:marks.list<marks.release);
       }
       assert.equal(calls,1);
       assert.deepEqual(errors,[]);
       await page.close();
     }
   }finally{await browser.close()}
 }
}finally{await server.close()}
