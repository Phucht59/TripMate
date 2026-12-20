import { chromium, webkit, firefox } from 'playwright-core';
import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',cacheDir:'node_modules/.vite-planner-tap',
 plugins:variant==='before'?[{name:'prior-planner',enforce:'pre',load(id){
   if(id.endsWith('/features/Planner.tsx'))return execFileSync('git',['show','ef1747f:src/apps/web/src/features/Planner.tsx'],{encoding:'utf8'});
 }}]:[],server:{host:'127.0.0.1',port:4376,strictPort:true,hmr:false}});
const trip={id:'coast',title:'Cuối tuần ở Hội An',destination:'Hội An',revision:1,startDate:'2027-02-01',endDate:'2027-02-03',timezone:'Asia/Ho_Chi_Minh',state:'OPEN'};
const activities=['Chợ đêm An Hội','Chùa Cầu'].map((title,i)=>({id:'stop'+i,title,location:title,date:trip.startDate,time:'1'+i+':30',sharedNote:'Chờ nhau ở cổng',placeId:null}));
async function check(browser,engine,width,action){
  const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce',colorScheme:'light'});
  const errors=[], writes=[];
  let release;
  const paused=new Promise(resolve=>{release=resolve});
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.name));
  await page.route('**/v1/**',async route=>{
    const url=new URL(route.request().url()).pathname.slice(3);
    if(route.request().method()!=='GET')writes.push(url);
    if(url==='/trips/coast/private'){
      await paused;
      if(action==='denied')return route.fulfill({status:403,json:{code:'role-denied'}});
    }
    const json=({
      '/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},
      '/trips/coast':{trip,activities,role:'EDITOR'},
      '/trips/coast/private':{stopNotes:{stop0:'Lời nhắc cá nhân',stop1:'Nhớ mang máy ảnh'}},
      '/trips/coast/expenses/overview':{sharedActual:{},budget:null}
    })[url]??{items:[],nextCursor:null};
    await route.fulfill({json});
  });
  await page.goto('http://127.0.0.1:4376/community');
  await page.evaluate(async()=>{
    const {useSession}=await import('/src/lib/session.ts');
    useSession.setState({user:{uid:'qa',getIdToken:async()=>'local'},verified:true,generation:1});
  });
  await page.locator('.tm-shell').waitFor();
  await page.evaluate(()=>{history.pushState({},'','/trips/coast/planner');dispatchEvent(new PopStateEvent('popstate'))});
  const rows=page.locator('.tm-plan-timeline button.tm-plan-row');
  const field=page.locator('input[placeholder="Tên hoặc địa chỉ"]');
  await rows.first().click();
  if(action==='change')await rows.nth(1).click();
  if(action==='cancel')await page.locator('.tm-opening-stop button').click();
  if(action==='leave'){
    const next=page.locator('.tm-plan-day-list button').nth(1);
    await next.click();
    assert.equal(await next.getAttribute('aria-current'),'date');
  }
  await page.waitForTimeout(220);
  assert.equal(await field.count(),0);
  release();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(350);
  const open=await field.count();
  console.log(engine,width,action,'opened',open);
  if(action==='open'&&width===390){
    const dir='.local/launch/v4-planner-tap/'+variant;
    await mkdir(dir,{recursive:true});
    await page.screenshot({path:dir+'/'+engine+'.png'});
  }
  if(action==='leave'||action==='cancel'||action==='denied'||variant==='before')assert.equal(open,0);
  else{
    assert.equal(open,1);
    assert.equal(await field.inputValue(),activities[action==='change'?1:0].title);
    await page.locator('.tm-plan-notes button').nth(1).click();
    assert.equal(await page.locator('.tm-plan-notes textarea').inputValue(),action==='change'?'Nhớ mang máy ảnh':'Lời nhắc cá nhân');
  }
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}
try{
 await server.listen();
 for(const engine of process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]){
   const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
   try{
     for(const [width,action] of [[390,'open'],[1440,'change'],[390,'leave'],...(variant==='after'?[[390,'cancel'],[390,'denied']]:[])])await check(browser,engine.name(),width,action);
   }finally{await browser.close()}
 }
}finally{await server.close()}
