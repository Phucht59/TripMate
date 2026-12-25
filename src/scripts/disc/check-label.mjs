import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {hash} from './pack.mjs';
import {evaluate,prepare} from './labels.mjs';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
  const f=await readFile(new URL('../../apps/web/public/assets/catalog/m6-boat.webp',import.meta.url));
  const {kept,blind}=prepare({trainEnd:'2026-01-01',validationEnd:'2026-02-01',samples:[{
    id:'one',cluster:'one',author:'demo',hard:false,primary:'landscape',date:'2026-04-01',
    permitted:true,licenseRef:'demo',body:'Trên vịnh',place:'Hạ Long',photos:['01.webp']
  }]});
  const page=await browser.newPage({viewport:{width:320,height:740}});
  const issues=[];
  page.on('pageerror',e=>issues.push(e.name));
  page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('external')});
  await page.goto(new URL('label.html',import.meta.url).href);
  await page.fill('#reviewer','demo');
  await page.setInputFiles('#manifest',{name:'demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(blind))});
  await page.setInputFiles('#images',{name:'01.webp',mimeType:'image/webp',buffer:f});
  await page.click('#start');
  await page.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0,null,{timeout:3500});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await page.check('#pictures input');
  for(const key of ['travel','inspiration','confidence','usefulness'])await page.selectOption('#'+key,'3');
  await page.selectOption('#spam','no');await page.selectOption('#suitable','yes');
  await page.click('nav button:nth-child(2)');
  assert.equal(await page.textContent('#download'),'Xuất 0 phiếu');
  await page.check('fieldset [value="home"]');
  await page.check('fieldset [value="?"]');
  assert.equal(await page.isChecked('fieldset [value="home"]'),false);
  await page.check('fieldset [value="home"]');
  assert.equal(await page.isChecked('fieldset [value="?"]'),false);
  await page.click('nav button:nth-child(2)');
  const output=page.waitForEvent('download',{timeout:3000});
  await page.click('#download');
  const votes=JSON.parse(await readFile(await (await output).path(),'utf8'));
  assert.deepEqual(votes[0].covers,[1]);
  assert.equal(evaluate(kept,votes,[]).resolved,1);
  const take=async name=>{
    if(process.env.TRIPMATE_REVIEW_EVIDENCE==='on'){
      const {mkdir}=await import('node:fs/promises');
      await mkdir('.local/next/disc/labels',{recursive:true});
      await page.screenshot({path:'.local/next/disc/labels/'+name+'.png',fullPage:true});
    }
  };
  await take('mobile');
  await page.reload();
  await page.setViewportSize({width:1280,height:800});
  await page.fill('#reviewer','demo');
  const json=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
  await page.setInputFiles('#manifest',json('blind.json',blind));
  await page.setInputFiles('#images',{name:'01.webp',mimeType:'image/webp',buffer:f});
  await page.setInputFiles('#resume',json('bad.json',[...votes,...votes]));
  await page.click('#start');
  await page.locator('#status').filter({hasText:'Kiểm tra'}).waitFor({timeout:3000});
  assert.equal(await page.isVisible('form'),false);
  await page.setInputFiles('#resume',json('bad-range.json',[{...votes[0],travel:99}]));
  await page.click('#start');
  await page.waitForFunction(()=>!document.getElementById('start').disabled);
  assert.equal(await page.isVisible('form'),false,'invalid ratings rejected');
  await page.setInputFiles('#resume',json('votes.json',votes));
  await page.click('#start');
  await page.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0,null,{timeout:3500});
  assert(await page.isChecked('#pictures input'));
  assert(await page.isChecked('fieldset [value="home"]'));
  assert.equal(await page.inputValue('#travel'),'3');
  await take('wide');
  await page.reload();
  await page.fill('#reviewer','demo');
  await page.setInputFiles('#manifest',json('blind.json',blind));
  await page.setInputFiles('#images',{name:'01.webp',mimeType:'image/webp',buffer:Buffer.from('broken')});
  await page.click('#start');
  await page.locator('#notice').filter({hasText:'Không đọc được'}).waitFor({timeout:3500});
  assert(await page.locator('nav button:nth-child(2)').isDisabled());
  const other=await readFile(new URL('../../apps/web/public/assets/catalog/m6-rock.webp',import.meta.url));
  const checked=[{...blind[0],checksums:[hash(f)]},{...blind[0],id:'item2',photos:[],checksums:[]}];
  for(const bytes of [other,f]){
    await page.reload();
    await page.fill('#reviewer','demo');
    await page.setInputFiles('#manifest',json('checked.json',checked));
    await page.setInputFiles('#images',{name:'01.webp',mimeType:'image/webp',buffer:bytes});
    await page.click('#start');
    if(bytes===other){
      await page.locator('#notice').filter({hasText:'không khớp'}).waitFor({timeout:3500});
      assert(await page.locator('#save').isDisabled());
      assert.equal(await page.locator('img').count(),0);
      continue;
    }
    await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:3500});
    await page.click('#next');
    await page.fill('#topics','giữ lại');
    page.once('dialog',dialog=>dialog.dismiss());
    await page.click('#prev');
    assert.equal(await page.inputValue('#topics'),'giữ lại');
    page.once('dialog',dialog=>dialog.accept());
    await page.click('#prev');
    await page.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0,null,{timeout:3500});
    assert.equal(await page.inputValue('#topics'),'');
  }
  let packaged=null;
  if(process.argv[2]){
    const dir=join(process.argv[2],'blind');
    const manifest=join(dir,'set.blind.json'),images=join(dir,'images');
    const rows=JSON.parse(await readFile(manifest,'utf8'));
    const names=await readdir(images);
    await page.goto(pathToFileURL(join(dir,'label.html')).href);
    await page.fill('#reviewer','demo');
    await page.setInputFiles('#manifest',manifest);
    await page.setInputFiles('#images',names.map(name=>join(images,name)));
    await page.click('#start');
    let frames=0;
    for(const [i,row] of rows.entries()){
      await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:5000});
      assert.equal(await page.textContent('#body'),row.body);
      assert.equal(await page.locator('#pictures img').count(),row.photos.length);
      assert.equal(row.checksums.length,row.photos.length);
      frames+=row.photos.length;
      if(i<rows.length-1)await page.click('#next');
    }
    assert(await page.locator('#next').isDisabled());
    assert.equal(await page.textContent('#download'),'Xuất 0 phiếu');
    packaged={rows:rows.length,files:names.length,frames,submitted:0};
  }
  assert.deepEqual(issues,[]);
  if(process.env.TRIPMATE_REVIEW_EVIDENCE==='on'){
    const {writeFile}=await import('node:fs/promises');
    await writeFile('.local/next/disc/labels/report.json',JSON.stringify({browser:browser.version(),widths:[320,1280],
      synthetic:true,independentLabels:0,resume:true,missingScopeBlocked:true,duplicateBallotBlocked:true,
      brokenImageBlocked:true,wrongImageBlocked:true,invalidRatingBlocked:true,unsavedChangesProtected:true,packaged,externalRequests:0},null,2)+'\n');
  }
  console.log('Offline ballot round trip passed',browser.version());
}finally{await browser.close()}
