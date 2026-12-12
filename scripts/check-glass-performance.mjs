import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=process.argv[2]||'.local/optic/perf';
await mkdir(dir,{recursive:true});
const fixture=JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE,'utf8'));
const baseURL='http://127.0.0.1:4173';
for(const mode of process.argv.slice(3).length?process.argv.slice(3):['desktop','glass','css','reduce','software']){
 const browser=await chromium.launch({channel:'msedge',args:mode==='software'?['--disable-gpu']:[]});
 try{
 const page=await browser.newPage({baseURL,viewport:{width:mode==='desktop'?1440:900,height:900},reducedMotion:mode==='reduce'?'reduce':'no-preference'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(mode=>{
  const contexts=new Set(),stats={};
  window.measureCost=(name,t)=>{
   const elapsed=performance.now()-t;
   const data=stats[name]??={count:0,sum:0,max:0};
   data.count++;data.sum+=elapsed;data.max=Math.max(elapsed,data.max);
  };
  const trace=(proto,key)=>{
   const original=proto[key];
   proto[key]=function(...args){
    if(key==='getContext'&&args[0]!=='webgl2')return original.apply(this,args);
    if(key==='getContext'&&mode==='css')return null;
    const t=performance.now();
    const result=original.apply(this,args);
    window.measureCost(key,t);
    if(key==='getContext'&&result)contexts.add(result);
    return result;
   };
  };
  trace(HTMLCanvasElement.prototype,'getContext');
  for(const key of ['compileShader','linkProgram','getProgramParameter','texImage2D','texSubImage2D','drawArrays'])trace(WebGL2RenderingContext.prototype,key);
  window.report=()=>({stats,contexts:contexts.size,lost:[...contexts].some(gl=>gl.isContextLost()),heap:performance.memory?.usedJSHeapSize});
 },mode);
 await page.route('**/dom-snapshot.ts*',async route=>{
   const response=await route.fetch();
   const code=(await response.text()).replace(/export function drawDom\(/,'function timedDrawDom(');
   await route.fulfill({response,body:code+'\nexport function drawDom(...args){const t=performance.now();try{return timedDrawDom(...args)}finally{window.measureCost("capture",t)}}\n'});
 });
 await page.goto('/auth');
 await page.getByLabel('Email',{exact:true}).fill(fixture.accounts[0]);
 await page.getByLabel('Mật khẩu').fill(fixture.password);
 await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
 await page.locator('.tm-shell').waitFor();
 await page.goto('/community');
 await page.locator('.tm-post').first().waitFor();
 assert.equal(await page.locator('.tm-glass canvas').count(),0);
 await page.waitForTimeout(1200);
 const record=async()=>page.evaluate(()=>window.report());
 const start=await record();
 await page.waitForTimeout(1000);
 const idle=await record();
 const scenes={};
 const session=await page.context().newCDPSession(page);
 const trace=[];
 session.on('Tracing.dataCollected',({value})=>trace.push(...value));
 await session.send('Tracing.start',{categories:'devtools.timeline,gpu,cc,viz,blink,disabled-by-default-gpu.service,toplevel',transferMode:'ReportEvents'});

 async function run(name,fn){
  await page.evaluate(()=>{window.stamps=[];window.play=true;function f(t){if(window.play){window.stamps.push(t);requestAnimationFrame(f)}}requestAnimationFrame(f)});
  await fn();
  await page.waitForTimeout(950);
  scenes[name]=await page.evaluate(()=>{
   window.play=false;
   const ts=window.stamps,ms=ts.slice(1).map((x,i)=>x-ts[i]).sort((a,b)=>a-b);
   return {samples:ms.length,max:ms.at(-1),p95:ms[Math.floor(.95*ms.length)],slow:ms.filter(v=>v>33.4).length};
  });
 }
 const modal=page.locator('.tm-dialog-composer');
 for(const k of ['cold','warm']){
  await run(k,async()=>{await page.locator('.tm-composer-trigger button').first().click();await modal.waitFor();assert.equal(await modal.locator('canvas').count(),0)});
  await page.screenshot({path:dir+'/'+mode+'-'+k+'.png'});
  await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
 }
 await run('scroll',()=>page.evaluate(()=>new Promise(resolve=>{
  const start=performance.now();
  function tick(t){const f=Math.min(1,(t-start)/900);scrollTo(0,600*Math.sin(Math.PI*f));if(f<1)requestAnimationFrame(tick);else resolve()}
  requestAnimationFrame(tick);
 })));
 const done=new Promise(r=>session.once('Tracing.tracingComplete',r));
 await session.send('Tracing.end');
 await done;
 const names=Object.fromEntries(trace.filter(e=>e.name==='thread_name').map(e=>[e.tid,e.args.name]));
 const events=trace.filter(e=>e.dur>5000).sort((a,b)=>b.dur-a.dur).slice(0,120).map(e=>[names[e.tid],e.name,Math.round(e.dur/100)/10,e.ts]);
 await writeFile(dir+'/'+mode+'-trace.json',JSON.stringify(events,null,1));
 const feed=await record();
 assert.equal(feed.contexts,0);
 if(mode!=='desktop'){
  await page.goto('/today');
  await page.locator('.tm-today-dock').waitFor();
  if(mode==='glass')await page.locator('.tm-today-dock[data-glass-ready]').waitFor({timeout:45000});
  await page.waitForTimeout(1500);
 }
 const resting=await record();
 await page.waitForTimeout(1200);
 const end=await record();
 assert.equal(resting.stats.drawArrays?.count,end.stats.drawArrays?.count);
 if(mode==='css'||mode==='reduce')assert.equal(end.contexts,0);
 if(mode!=='desktop'){
  await page.locator('.tm-mobile-bottom a[href="/saved"]').click();
  await page.getByRole('button',{name:'Chọn nhiều',exact:true}).click();
  await page.locator('.tm-saved-check').first().click();
  await page.locator('.tm-selection-bar').waitFor();
  if(mode==='glass')await page.locator('.tm-selection-bar[data-glass-ready]').waitFor({timeout:45000});
  await page.waitForTimeout(1300);
  const selected=await record();
  await page.waitForTimeout(1200);
  const stable=await record();
  assert.equal(stable.stats.drawArrays?.count,selected.stats.drawArrays?.count);
  assert(!stable.lost && stable.contexts<=1);
  if(mode==='glass'){
   assert.equal(stable.contexts,1);
   assert(stable.stats.drawArrays.count>end.stats.drawArrays.count);
  }
  if(mode==='css'||mode==='reduce')assert.equal(stable.contexts,0);
  await writeFile(dir+'/'+mode+'-saved.json',JSON.stringify({selected,stable},null,2));
 }
 const idleDraws=(idle.stats.drawArrays?.count||0)-(start.stats.drawArrays?.count||0);
 console.log(mode,JSON.stringify({scenes,idleDraws,contexts:end.contexts,lost:end.lost,errors}));
 await writeFile(dir+'/'+mode+'.json',JSON.stringify({mode,start,idle,idleDraws,scenes,feed,resting,end,errors},null,2));
 assert.deepEqual(errors,[]);
 assert(!end.lost&&end.contexts<=1);
 if(mode==='desktop')assert.equal(end.contexts,0);
 if(mode==='glass')assert(end.stats.capture?.count>0&&end.stats.drawArrays.count>0);
 assert.equal(idleDraws,0);
 }finally{await browser.close()}
}
