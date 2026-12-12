import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
const base = process.env.TRIPMATE_TEST_WEB_URL ?? 'http://127.0.0.1:4173';
const fixture = JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE ?? '.local/optic/demo.json', 'utf8'));
const trip = '/trips/' + fixture.tripId;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const evidence = [];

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


const dir=(process.argv[2]||'.local/optic/material')+'/'
await mkdir(dir,{recursive:true})
const routes={A:['/community','.tm-post'],B:[trip+'/planner','.tm-plan-timeline .tm-plan-row'],C:['/profile','.tm-profile-heading'],D:['/posts/'+fixture.photoPostId,'.tm-detail-photo img'],E:['/inbox/'+fixture.threadId,'.tm-chat-bubble'],F:['/settings/privacy','.tm-screen h1'],G:[trip+'/planner','.tm-viewer-notice']}

try {
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',colorScheme:'dark',locale:'vi-VN'})
page.setDefaultTimeout(45000)
page.on('pageerror',err=>console.log('ERROR',err.message))
await signIn(page)
for(const key of ['B','C','E','F','T','S','N','L']){
 await page.setViewportSize({width:key==='N'?390:1440,height:key==='N'?844:900})
 if(key==='L')await page.evaluate(()=>localStorage.setItem('tripmate.theme','light'))
 await open(page,...({T:['/today','.tm-today-dock'],S:['/saved','.tm-saved-body'],N:routes.A,L:routes.A}[key]||routes[key]))
 if(key==='S'){
  await page.getByRole('button',{name:'Chọn nhiều',exact:true}).click()
  for(const choice of (await page.locator('.tm-saved-body input[type=checkbox]').all()).slice(0,3))await choice.check()
 }
 if(key==='C'){await page.getByRole('button',{name:'Kỷ niệm',exact:true}).click();await page.locator('.tm-memory-grid').waitFor()}
 if(key==='B')await page.locator('.tm-plan-timeline').getByRole('button',{name:/^Chi tiết/}).first().click()
 const el=page.locator(({S:'.tm-selection-bar',T:'.tm-today-dock',N:'.tm-mobile-bottom',L:'.tm-floating-inbox',B:'.tm-plan-notes .tm-segments',C:'.tm-footprint-summary',E:'.tm-inbox-list .tm-segments',F:'.tm-settings-content .tm-segments'})[key]).first()
 await el.waitFor()
 for(const mode of ['no-preference','reduce']){
  await page.emulateMedia({reducedMotion:mode})
  const optical=['T','S'].includes(key)&&mode==='no-preference'
  if(optical)await el.locator('canvas').waitFor({state:'attached'})
  await page.waitForTimeout(1400)
  const state=await el.evaluate(e=>{
   const c=e.querySelector('canvas')
   const r=e.getBoundingClientRect()
   const pixels=c?.width&&c?.height?c.getContext('2d').getImageData(0,0,c.width,c.height).data:null
   return {width:r.width,height:r.height,render:c?[c.width,c.height]:null,painted:pixels?.some((n,i)=>i%4===3&&n>0)??false}
  })
  const timing=await page.evaluate(async()=>{
    const times=[]
    for(let i=0;i<61;i++)times.push(await new Promise(requestAnimationFrame))
    const ms=times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b)
    return {frames:ms.length,median:ms[29].toFixed(1),p95:ms[56].toFixed(1),max:ms.at(-1).toFixed(1),above33:ms.filter(n=>n>33.4).length}
  })
  console.log(JSON.stringify({key,mode,...state,...timing}))
  if(['T','S','N','L'].includes(key))await page.screenshot({path:dir+'full-'+key+'-'+mode+'.png'})
  await el.screenshot({path:dir+'glass-'+key+'-'+mode+'.png'})
  assert.equal(state.painted,optical)
  if(key==='N')assert.match(await el.evaluate(e=>getComputedStyle(e).backdropFilter),/blur/)
  if (!['T','S','N'].includes(key))assert.equal(await el.evaluate(e=>getComputedStyle(e).backdropFilter),'none')
 }
}
}finally{await browser.close()}
