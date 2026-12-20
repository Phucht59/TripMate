import {chromium,webkit,firefox} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {access} from 'node:fs/promises';
import assert from 'node:assert/strict';

const base=resolve(process.argv[2]||'../docs/refinement');
for(const engine of [chromium,webkit,firefox]){
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try{
  const p=await b.newPage({viewport:{width:320,height:780}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(resolve(base,'review.html')).href);
  assert.equal(await p.locator('#issues article').count(),59);
  assert.equal(await p.locator('.pair').count(),23);
  for(const width of [320,1280]){
    await p.setViewportSize({width,height:780});
    await p.locator('details').first().evaluate(el=>el.open=true);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await p.locator('input').fill('TM13');
  assert.equal(await p.locator('#issues article:visible').count(),1);
  for(const href of await p.locator('a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')).filter(x=>!x.startsWith('#')))){
    const file=resolve(base,href);
    assert(file.startsWith(resolve(base,'../..')));
    await access(file);
  }
  await p.evaluate(async()=>{await Promise.all([...document.images].map(async img=>{img.loading='eager';await img.decode()}))});
  await p.screenshot({path:'.local/launch/review-'+engine.name()+'.png'});
  await p.setViewportSize({width:320,height:780});
  await p.goto(pathToFileURL(resolve(base,'index.html')).href);
  assert.deepEqual(errors,[]);
  const form=p.locator('#lookup');
  assert(await form.isVisible());
  const paths=await p.locator('[src],[href]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src')||n.getAttribute('href')));
  for(const path of new Set(paths)){
   assert(resolve(base,path).startsWith(base));
   await access(resolve(base,path));
  }
  const count=await p.locator('details:visible').count();
  const check=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await check();
  await form.locator('input').fill('tm19 568');
  await form.locator('[name=engine]').selectOption('webkit');
  await form.locator('[name=theme]').selectOption('dark');
  const row=p.locator('details:visible');
  assert.equal(await row.count(),1);
  await row.locator('summary').click();
  for(const img of await row.locator('img').all()){
   await img.scrollIntoViewIfNeeded();
   await img.evaluate(el=>el.decode());
  }
  await check();
  await p.screenshot({path:'.local/launch/gallery-'+engine.name()+'.png',fullPage:true});
  await form.locator('button').click();
  assert.equal(await row.count(),count);
  await form.locator('input').fill('anh doc');
  assert(await row.count()>0);
  await form.locator('input').fill('zz-no-match');
  assert.equal(await row.count(),0);
  await form.locator('button').click();
  await p.setViewportSize({width:1280,height:800});
  await form.locator('[name=screen]').selectOption({label:'Mở ảnh đã tải'});
  assert.equal(await p.locator('section:visible').count(),1);
  assert(await p.locator('table').isVisible());
  await check();assert.deepEqual(errors,[]);
  console.log(engine.name(),count,paths.length);
 }finally{await b.close()}
}
