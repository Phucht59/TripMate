// Local codec-only microbenchmark. No credentials, media service or file cache.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {chromium} from 'playwright-core';
const results=[],cards=[];
for(const name of ['m6-boat','m6-rock','ha-long']){
  const source=await readFile(new URL('../../apps/web/public/assets/catalog/'+name+'.webp',import.meta.url));
  const sizes=[];
  for(const [width,quality] of [[480,82],[360,74]]){
    // Mirrors media.ts :: readAttachedMedia compact tile path, before cache.
    const encode=()=>sharp(source,{limitInputPixels:1600*1600,failOn:'warning'})
      .resize({width,height:width*4/3,fit:'inside',withoutEnlargement:true}).webp({quality,effort:2}).toBuffer();
    const tile=await encode();
    const cpu=process.cpuUsage(),start=performance.now(),n=12;
    for(let i=0;i<n;i++)assert.equal((await encode()).length,tile.length);
    const wallMs=(performance.now()-start)/n;
    const used=process.cpuUsage(cpu);
    const eligible=source.length>=32*1024 && tile.length<=source.length*.75;
    const display=eligible?tile:source;
    sizes.push({width,quality,n,cpuMs:(used.user+used.system)/1000/n,wallMs,eligible,bytes:display.length});
    cards.push('<figure><img src="data:image/webp;base64,'+display.toString('base64')+'"><figcaption>'+name+' · '+width+' px</figcaption></figure>');
  }
  results.push({name,original:source.length,sizes});
}
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
  const page=await browser.newPage({viewport:{width:390,height:800},deviceScaleFactor:2,serviceWorkers:'block'});
  await page.route('**/*',r=>r.abort());
  await page.setContent('<style>body{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:5px;background:#fafaf6;font:14px Segoe UI}figure{margin:0}img{width:172px;height:222px;object-fit:cover;border-radius:12px}</style>'+cards.join(''));
  await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  await page.screenshot({path:'../docs/discovery-v2/checks/tiles-2x.png',fullPage:true});
}finally{await browser.close()}
console.log(JSON.stringify({sharp:sharp.versions.sharp,results},null,2));
