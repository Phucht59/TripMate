// Run from src. Only local web assets and synthetic responses are used.
import { strict as assert } from 'node:assert';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright-core';
import { createServer } from 'vite';

Object.assign(process.env, { VITE_FIREBASE_PROJECT_ID:'', VITE_API_BASE_URL:'',
  VITE_TRIPMATE_DISC:'on', VITE_TRIPMATE_DISC_UI:'on', VITE_TRIPMATE_COMPANION:'on' });
const server=await createServer({root:'apps/web',envDir:false,server:{host:'127.0.0.1',port:4217,strictPort:true,hmr:false}});
const origin='http://127.0.0.1:4217';
const prefix=process.argv.includes('--before')?'prior':'new';
const dir='.local/companion-20261228/probes';
const place={id:'ha-long',name:'Vịnh Hạ Long',destination:'Hạ Long',region:'Miền Bắc',category:'Thiên nhiên',photo:'/assets/catalog/ha-long.webp'};
const guide={id:'bay',title:'Một ngày trên vịnh',summary:'Ghé bến trước giờ tàu chạy.',author:{handle:'mai_an',displayName:'Mai An'},
  destination:'Hạ Long',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Lên tàu ở Tuần Châu.'};
const list=(items=[],nextCursor=null)=>({items,nextCursor});
await mkdir(dir,{recursive:true});
await server.listen();
try {
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
   for(const [width,height,colorScheme] of (engine===webkit?[[390,844,'light'],[320,700,'dark']]:[[1440,900,'light'],[390,844,'dark']])){
    const p=await browser.newPage({locale:'vi-VN',viewport:{width,height},isMobile:width<700,hasTouch:width<700,colorScheme,serviceWorkers:'block'});
    const errors=[],reads=[],other=[];
    const id=engine.name()+'-'+width;
    const shot=async label=>{
     await p.evaluate(()=>document.fonts.ready);
     await p.waitForTimeout(280);
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     await p.screenshot({path:dir+'/guide-'+prefix+'-'+id+'-'+label+'.png',scale:'css'});
    };
    p.setDefaultTimeout(9000);
    p.on('pageerror',e=>errors.push(e.message));
    let release,failed=false,dropped=false;
    const pause=new Promise(resolve=>{release=resolve});
    await p.route('**/*',async route=>{
     const u=new URL(route.request().url()),path=u.pathname;
     if(u.origin!==origin){other.push(u.hostname);return route.abort()}
     if(!path.startsWith('/v1/'))return route.continue();
     const q=u.searchParams.get('query'),cursor=u.searchParams.get('cursor');
     if(path==='/v1/guides'&&q){
      reads.push([q,cursor]);
      if(q==='Đà Nẵng')return route.fulfill({json:list([guide])});
      if(!cursor)return route.fulfill({json:list([],'2')});
      if(q==='Chậm'){
       await pause;
       return route.fulfill({json:list([{...guide,id:'old-page'}])});
      }
      if(q==='Thử lại'&&!failed){failed=true;return route.fulfill({status:503,json:{code:'authority-unavailable'}})}
      if(q==='Mất mạng'&&!dropped){dropped=true;return route.abort('internetdisconnected')}
      if(q==='Hạ Long')return route.fulfill({json:list()});
      if(q==='Hà Nội'&&cursor==='2')return route.fulfill({json:list([],'3')});
      return route.fulfill({json:list([guide])});
     }
     return route.fulfill({json:path==='/v1/places'||path==='/v1/place-areas'?list([place]):list()});
    });
    try{
     await p.goto(origin+'/explore',{waitUntil:'domcontentloaded'});
     const tab=name=>p.locator('.tm-explore-filters button').filter({hasText:name});
     const input=p.locator('.tm-explore-search input[type=search]').first();
     const search=async text=>{await input.fill(text);await input.press('Enter')};
     await tab('Cẩm nang').click();
     await search('Hạ Long');
     const more=p.getByRole('button',{name:'Tìm thêm cẩm nang',exact:true});
     if(prefix==='prior'){
      await more.waitFor();
      await shot('empty');
      assert.deepEqual(reads,[['Hạ Long',null]]);
      console.log('Reproduced empty first page',id);
      continue;
     }
     const jump=p.locator('.tm-guide-lookup button');
     await jump.waitFor();
     await shot('empty');
     if(width===1440){
      for(const w of [768,1024,1180,1440]){
       await p.setViewportSize({width:w,height});
       await p.waitForTimeout(300);
       const budget=p.locator('.tm-guide-budget select');
       const box=await budget.boundingBox(),tabs=await p.locator('.tm-explore-filters').boundingBox();
       assert(box.height>=44 && box.x>=0 && box.x+box.width<=w+1);
       assert(box.y+1>=tabs.y+tabs.height || box.x>=tabs.x+tabs.width-1);
       assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
     }
     assert.deepEqual(reads,[['Hạ Long',null],['Hạ Long','2']]);
     assert.equal(await p.locator('.tm-understood').count(),0);
     assert((await jump.boundingBox()).height>=44);
     await jump.focus();await p.keyboard.press('Enter');
     await p.locator('a[href="/places/ha-long"]').first().waitFor();
     assert.equal(await input.inputValue(),'Hạ Long');
     assert.equal(await tab('Địa điểm').getAttribute('aria-pressed'),'true');
     assert.equal(await p.locator('.tm-understood').count(),0);
     assert.equal(await p.locator('a[href="/places/ha-long"] small').count(),1);
     await shot('place');
     await input.fill('');await p.waitForTimeout(310);
     await tab('Cẩm nang').click();
     const found=p.locator('a[href="/guides/bay"]').first();
     await search('Hà Nội');
     await p.locator('.tm-guide-lookup').waitFor();await more.waitFor();
     await shot('partial');
     assert.equal(reads.filter(([q])=>q==='Hà Nội').length,2);
     await more.click();await found.waitFor();
     assert.equal(reads.filter(([q])=>q==='Hà Nội').length,3);
     await search('Thử lại');
     const retry=p.locator('.tm-result-next').getByRole('button',{name:'Thử lại'});
     await retry.waitFor();await shot('error');
     assert.equal(await jump.count(),0);
     await retry.click();await found.waitFor();
     assert.equal(reads.filter(([q])=>q==='Thử lại').length,3);
     await search('Mất mạng');
     await retry.waitFor();
     assert.equal(await jump.count(),0);
     await retry.click();await found.waitFor();
     assert.equal(reads.filter(([q])=>q==='Mất mạng').length,3);
     await search('Chậm');
     await p.locator('.tm-guide-scan').waitFor();await shot('slow');
     await search('Đà Nẵng');await found.waitFor();
     release();await p.waitForTimeout(320);
     assert.equal(await p.locator('a[href="/guides/old-page"]').count(),0);
     assert(await found.isVisible());
     assert.equal(reads.filter(([q])=>q==='Đà Nẵng').length,1);
     assert.equal(await input.inputValue(),'Đà Nẵng');
     assert.equal(await jump.count(),0);
     await p.locator('.tm-guide-budget select').selectOption('1000000');
     await p.getByText('Chưa có cẩm nang thỏa các điều kiện này.',{exact:false}).first().waitFor();
     assert.equal(await jump.textContent(),'Bỏ giới hạn chi phí');
     await shot('budget');
     await jump.click();await found.waitFor();
     assert.equal(await p.locator('.tm-guide-budget select').inputValue(),'0');
     assert.equal(await input.inputValue(),'Đà Nẵng');
     assert.equal(await tab('Cẩm nang').getAttribute('aria-pressed'),'true');
     assert.deepEqual(errors,[]);assert.deepEqual(other,[]);
     console.log('PASS',id,'empty, switch to places, bound + manual, retry, stale response, budget',reads.length);
    }finally{ release();await p.close() }
   }
  }finally{ await browser.close() }
 }
}finally{ await server.close() }
