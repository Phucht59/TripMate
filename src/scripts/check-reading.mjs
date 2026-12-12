import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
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
const report=[];
const pages=[routes.A,routes.B,routes.C,routes.D,routes.E,routes.F,
 ['/guides/'+fixture.guideId,'.tm-itinerary a'],['/explore','.tm-place-card'],
 ['/community?create=post&guide='+fixture.guideId,'.tm-composer-attachment'],
 ['/today','.tm-today-dock'],[trip+'/memories','.tm-memory-card'],[trip+'/expenses','.tm-expense-layout']];
for(const [width,height,theme] of [[1440,900,'dark'],[320,740,'light']]){
 await page.evaluate(t=>localStorage.setItem('tripmate.theme',t),theme);
 await page.setViewportSize({width,height});
 await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
 for(const [path,selector] of pages){
  await open(page,path,selector);
  if(path.endsWith('expenses'))await page.getByRole('button',{name:'Ghi nhanh chi phí',exact:true}).click();
  await page.waitForTimeout(350);
  await page.addScriptTag({path:process.argv[2]});
  const result=await page.evaluate(async()=>{
   const {violations,incomplete,passes}=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
   return {theme:document.documentElement.dataset.theme,passes:passes.length,incomplete:incomplete.map(v=>v.id),
    findings:violations.map(v=>[v.impact,v.id,v.nodes.map(n=>[n.target,n.failureSummary])])};
  });
  assert.equal(result.theme,theme);
  console.log(width,path,result.theme,JSON.stringify(result.findings.map(v=>[v[0],v[1],v[2].length])));
  report.push({width,height,path,...result});
  await writeFile(process.argv[3],JSON.stringify(report,null,2));
 }
}
assert(!report.some(r=>r.findings.some(([severity])=>['critical','serious'].includes(severity))));
}finally{await browser.close()}
