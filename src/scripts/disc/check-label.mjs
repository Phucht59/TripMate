import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
  const output=page.waitForEvent('download',{timeout:3000});
  await page.click('#download');
  const votes=JSON.parse(await readFile(await (await output).path(),'utf8'));
  assert.deepEqual(votes[0].covers,[1]);
  assert.equal(evaluate(kept,votes,[]).resolved,1);
  assert.deepEqual(issues,[]);
  console.log('Offline ballot round trip passed',browser.version());
}finally{await browser.close()}
