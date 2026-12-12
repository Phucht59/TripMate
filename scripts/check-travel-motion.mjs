import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base = process.env.TRIPMATE_TEST_WEB_URL ?? 'http://127.0.0.1:4173';
const fixture = JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE ?? '.local/refine/demo.json', 'utf8'));
const trip = '/trips/' + fixture.tripId;
const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function settled(page) {
  await page.waitForFunction(() => ![...document.querySelectorAll('[role=status]')].some(node => node.textContent === 'Đang tải…'));
  await page.evaluate(async () => {
    await document.fonts.ready;
    const visible = [...document.images].filter(img => img.offsetWidth > 0);
    for (const img of visible) img.loading = 'eager';
    await Promise.race([
      Promise.allSettled(visible.map(img => img.decode())),
      new Promise(resolve => setTimeout(resolve, 5000)),
    ]);
  });
}

async function open(page, path, selector) {
  await page.goto(base + path);
  await page.locator(selector).first().waitFor();
  await settled(page);
}

async function signIn(page, email = fixture.accounts[0], selector = '.tm-shell') {
  await page.goto(base + '/auth');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu').fill(fixture.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator(selector).waitFor();
}


const routes={A:['/community','.tm-post'],B:[trip+'/planner','.tm-plan-timeline .tm-plan-row'],C:['/profile','.tm-profile-heading'],D:['/posts/'+fixture.photoPostId,'.tm-detail-photo img'],E:['/inbox/'+fixture.threadId,'.tm-chat-bubble'],F:['/settings/privacy','.tm-screen h1'],G:[trip+'/planner','.tm-viewer-notice']}
try {
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference',colorScheme:'dark',locale:'vi-VN'})
page.setDefaultTimeout(18000)
await signIn(page)
await open(page,...routes.A)
await page.waitForTimeout(650)
const failures=[]
page.on('pageerror',err=>failures.push(err.message))
await page.evaluate(()=>{
 window.shifts=[]
 new PerformanceObserver(list=>list.getEntries().forEach(e=>window.shifts.push([e.value,e.hadRecentInput]))).observe({type:'layout-shift'})
})
const dir=process.argv[2]||'.local/refine/motion'
await mkdir(dir,{recursive:true})
const cdp=await page.context().newCDPSession(page)
const trace=[]
cdp.on('Tracing.dataCollected',({value})=>trace.push(...value))
async function measure(name,fn){
 trace.length=0
 await cdp.send('Tracing.start',{categories:'devtools.timeline,gpu,cc,viz,blink,disabled-by-default-gpu.service,toplevel',transferMode:'ReportEvents'})
 await page.evaluate(()=>{
 window.testFrames=[];window.running=true;window.shifts=[]
 function loop(t){if(!window.running)return;window.testFrames.push(t);requestAnimationFrame(loop)}
 requestAnimationFrame(loop)
 })
 await fn()
 await page.waitForTimeout(800)
 console.log(name,JSON.stringify(await page.evaluate(()=>{
 window.running=false
 const ms=window.testFrames.slice(1).map((x,i)=>x-window.testFrames[i]).sort((a,b)=>a-b)
 return {max:ms.at(-1),samples:ms.length,median:ms[Math.floor(ms.length*.5)],p95:ms[Math.floor(ms.length*.95)],over33ms:ms.filter(v=>v>33.4).length,unexpectedShift:window.shifts.filter(v=>!v[1]).reduce((s,x)=>s+x[0],0)}
 })))
 const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r))
 await cdp.send('Tracing.end')
 await done
 const threads=new Map(trace.filter(e=>e.name==='thread_name').map(e=>[e.tid,e.args.name]))
 const events=trace.filter(e=>e.dur>2500).map(e=>[threads.get(e.tid),e.name,e.ts,e.dur]).sort((a,b)=>b[3]-a[3])
 await writeFile(dir+'/'+name+'.json',JSON.stringify({units:'microseconds',events}))
 await page.waitForTimeout(60)
}
const nav=page.locator('.tm-desktop-nav')
const modal=page.locator('dialog[open]').first()
const close=async()=>{await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'})}
await measure('sidebar',async()=>{
 await page.getByLabel('Thu gọn thanh bên').click()
 await page.getByLabel('Mở rộng thanh bên').click()
})
await measure('feed-scroll',()=>page.evaluate(()=>new Promise(r=>{
 const start=performance.now()
 function tick(t){const k=Math.min(1,(t-start)/850);scrollTo(0,650*Math.sin(Math.PI*k));if(k<1)requestAnimationFrame(tick);else r()}
 requestAnimationFrame(tick)
})))
await measure('composer-open',async()=>{await page.locator('.tm-composer-trigger button').first().click();await modal.waitFor()})
await measure('composer-close',close)
await measure('drawer-open',async()=>{await nav.getByLabel('Thông báo',{exact:true}).click();await modal.waitFor()})
await page.getByRole('button',{name:'Tất cả',exact:true}).first().click()
await measure('drawer-close',close)
await page.setViewportSize({width:390,height:844})
await open(page,trip+'/expenses','.tm-expense-layout')
await measure('sheet-open',async()=>{await page.getByRole('button',{name:'Ghi nhanh chi phí',exact:true}).click();await modal.waitFor()})
const toggle=page.locator('.tm-expense-private input')
await toggle.check()
assert(await toggle.isChecked());await toggle.uncheck()
await measure('sheet-close',close)
await open(page,...routes.E)
await measure('type',async()=>{await page.locator('.tm-chat-input textarea').pressSequentially('TripMate!',{delay:45})})
assert.deepEqual(failures,[])
} finally {await browser.close()}