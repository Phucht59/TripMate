import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=process.argv[2]||'.local/optic';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge'});
try {
 const page=await browser.newPage({viewport:{width:1120,height:1060}});
 page.on('pageerror',e=>console.error(e.message));
 await page.goto('http://127.0.0.1:4173/optics.html');
 await page.waitForFunction(()=>document.querySelectorAll('[data-glass-ready]').length===12,null,{timeout:60000});
 await page.evaluate(()=>document.fonts.ready);
 const sample=()=>page.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>{
  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  return {w:c.width,h:c.height,hash:data.reduce((h,x)=>Math.imul(h^x,16777619)>>>0,2166136261)};
 }));
 await page.waitForTimeout(700);
 const first=await sample();
 await page.screenshot({path:dir+'/optics.png'});
 await page.waitForTimeout(450);
 const next=await sample();
 await page.screenshot({path:dir+'/moving.png'});
 await page.setViewportSize({width:920,height:1080});
 await page.waitForTimeout(400);
 const resized=await sample();
 await writeFile(dir+'/optics.json',JSON.stringify({first,next,resized}));
 assert.equal(first.length,12);
 for(let i=0;i<12;i+=2)assert.notEqual(first[i].hash,first[i+1].hash);
 assert.notEqual(first.at(-1).hash,next.at(-1).hash);
 console.log('Compared six backgrounds with CSS, default and tuned optics');
}finally{await browser.close()}
