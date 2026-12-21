// Chạy tại src/scripts/m0-perf.mjs trên bản sao 4149b3fd, trong Firebase emulators:exec.
import { mkdir,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {createServer,preview} from 'vite';
assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
const baseURL='http://127.0.0.1:4173',out='../perf2/';
await mkdir(out,{recursive:true});
Object.assign(process.env,{HOST:'127.0.0.1',PORT:'8787',TRIPMATE_UX_TEN:'1',TRIPMATE_STORIES_ENABLED:'true',TRIPMATE_PUBLIC_BROWSING:'true',TRIPMATE_AUTH_ORIGINS:baseURL+',http://127.0.0.1:4278',VITE_API_BASE_URL:'',VITE_FIREBASE_PROJECT_ID:process.env.GCLOUD_PROJECT,VITE_FIREBASE_AUTH_EMULATOR_URL:'http://127.0.0.1:19829'});
const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],{encoding:'utf8'});
const f=JSON.parse(seed.slice(seed.indexOf('{')));
const web=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4173,strictPort:true,hmr:false}});
await web.listen(); await import('./serve-beta2-demo-api.mjs');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const data={version:browser.version(),metrics:[],checks:{},errors:[]},c=data.checks;
const p=await browser.newPage({baseURL,viewport:{width:1528,height:694},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',colorScheme:'dark'});
p.setDefaultTimeout(15000);
await p.addInitScript(()=>{window.m0=[]; for(const type of ['layout-shift','largest-contentful-paint','longtask'])new PerformanceObserver(s=>s.getEntries().forEach(e=>window.m0.push([type,Math.round(e.startTime),e.value??Math.round(e.duration),!!e.hadRecentInput,e.sources?.map(s=>[s.node?.nodeName,s.node?.className?.toString().slice(0,70),s.previousRect.y,s.currentRect.y])]))).observe({type,buffered:true})});
p.on('pageerror',e=>data.errors.push(e.name));
const l=s=>p.locator(s),btn=s=>p.getByRole('button',{name:s,exact:true}).first(),wait=(n=550)=>p.waitForTimeout(n),shot=async s=>{await wait(220);await p.screenshot({path:out+s+'.png'})},go=async path=>{await p.goto(path);await l('.tm-shell').waitFor();await wait(900)};
const run=async(label,fn)=>{try{await fn();console.log('CHECK',label)}catch(e){console.log('STOP',label,e.message.slice(0,280));data.errors.push(label);await shot('stop-'+label)}};
async function measure(path,mode){
 await go(path);await wait(1800);
 data.metrics.push({mode,path:new URL(path,baseURL).pathname,...await p.evaluate(()=>{
 const n=performance.getEntriesByType('navigation')[0],res=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin+'/')),all=[n,...res];
 let first=-Infinity,last=-Infinity,cls=0,sum=0;
 for(const [k,t,v,recent] of window.m0)if(k==='layout-shift'&&!recent){if(t-last>1000||t-first>5000){first=t;sum=0}sum+=v;cls=Math.max(cls,sum);last=t}
 return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,load:Math.round(n.loadEventEnd),lcp:window.m0.filter(x=>x[0]==='largest-contentful-paint').at(-1)?.[1],cls,req:all.length,api:res.filter(r=>new URL(r.name).pathname.startsWith('/v1/')).length,bytes:all.reduce((s,r)=>s+r.transferSize,0),events:window.m0,resource:[...all].map(r=>[new URL(r.name).pathname.replace(/\/[A-Za-z0-9_-]{18,}(?=\/|$)/g,'/:id'),r.transferSize,Math.round(r.duration)])}
 })});
}
try{
 await run('release',async()=>{const prod=await preview({root:'apps/web',preview:{host:'127.0.0.1',port:4278,strictPort:true,proxy:{'/v1':'http://127.0.0.1:8787'}}});
 await p.setViewportSize({width:1528,height:694});
 for(const path of ['/community','/explore','/places/da-lat'])for(const mode of ['cold','warm']){if(mode==='cold'){const s=await p.context().newCDPSession(p);await s.send('Network.clearBrowserCache');await s.detach()}await measure('http://127.0.0.1:4278'+path,mode);await shot('release-'+path.slice(1).replace('/','_'))}
 await prod.httpServer.close()})
}finally{await writeFile(out+'result.json',JSON.stringify(data,null,2));await browser.close();await web.close();process.exit(data.errors.length?1:0)}
