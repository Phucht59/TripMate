import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import {openFixture} from './v5-fixture.mjs';

process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4196,strictPort:true,hmr:false,proxy:{'/v1':{bypass:()=>false}}}});
await server.listen();
const browser=await chromium.launch({channel:'msedge'});
try {
  const widths=[1920,1440,1280,1024,768,430,390,360,320];
  const out='.local/editorial';
  await mkdir(out,{recursive:true});
  const issues=[];
  for (const language of ['vi','en']) for (const theme of ['light','dark']) {
    const p=await browser.newPage({colorScheme:theme,reducedMotion:theme==='dark'?'reduce':'no-preference'});
    p.setDefaultTimeout(12000);
    await p.addInitScript(({language,theme})=>{
      localStorage.setItem('tripmate.language',language);
      localStorage.setItem('tripmate.theme',theme);
    },{language,theme});
    await openFixture(p,true,'http://127.0.0.1:4196');
    const first=p.locator('.tm-photo-story img').first();
    await first.waitFor();
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.locator('html').getAttribute('lang'),language);
    assert.equal(await p.locator('[data-theme]').first().getAttribute('data-theme'),theme);
    async function sweep(scene) {
      for (const width of widths) {
        await p.setViewportSize({width,height:width>=768?900:844});
        for (const size of [100,200]) {
          await p.evaluate(n=>document.documentElement.style.fontSize=n+'%',size);
          await p.waitForTimeout(130);
          const excess=await p.evaluate(()=>{
            const dialog=[...document.querySelectorAll('dialog[open]')].at(-1);
            const nodes=dialog ? dialog.querySelectorAll('.tm-dialog-panel,.tm-dialog-body,.tm-group-ideas') : [document.documentElement];
            return Math.max(...Array.from(nodes,el=>el.scrollWidth-el.clientWidth));
          });
          if(excess>1) issues.push({language,theme,scene,width,size,excess});
          if ((language==='vi' && ([390,1440].includes(width) && size===100 || width===320 && size===200)) || (excess>1 && issues.length<=4))
            await p.screenshot({path:out+'/'+[language,theme,scene,width,size].join('-')+'.png'});
        }
        await p.evaluate(()=>document.documentElement.style.fontSize='');
      }
    }
    await sweep('community');
    await first.click();
    await p.locator('.tm-detail-photo img').waitFor();
    await p.locator('.tm-view-toggle').click();
    const draft=p.locator('.tm-detail-discussion textarea');
    await draft.fill('TripMate');
    await sweep('discussion');
    assert.equal(await draft.inputValue(),'TripMate');
    await p.locator('.tm-view-toggle').click();
    await p.locator('.tm-photo-pin').click();
    await p.getByRole('button',{name:/Miền Trung/}).click();
    const consent=p.locator('.tm-photo-consent input');
    const initial=await consent.isChecked();
    await consent.click();
    assert.equal(await consent.isChecked(),!initial);
    const handle=p.locator('.tm-height-control');
    const box=await handle.boundingBox();
    await p.mouse.move(box.x+15,box.y+15);
    await p.mouse.down();
    await p.mouse.move(box.x+15,box.y-60,{steps:5});
    await p.mouse.up();
    assert.equal(await handle.getAttribute('aria-pressed'),'true');
    await handle.press('Space');
    assert.equal(await handle.getAttribute('aria-pressed'),'false');
    await p.locator('.tm-group-ideas summary').click();
    await p.locator('.tm-height-control[aria-pressed=true]').waitFor();
    const time=p.locator('.tm-group-ideas [name=time]');
    await time.fill('18:30');
    await sweep('schedule');
    assert.equal(await time.inputValue(),'18:30');
    console.log(language,theme,'done');
    await p.close();
  }
  assert.deepEqual(issues,[]);
} finally {await browser.close();await server.close()}
