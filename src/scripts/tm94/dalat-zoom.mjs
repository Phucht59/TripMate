import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {inspectBar,inspectMenu} from './dalat-shell.mjs';

// Use the real browser tab zoom. Never install an extension in a user profile.
// The temporary QA worker needs no host permission and sees only tab IDs.
export async function checkZoom({f,baseURL,dir,shot,record},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const ext=resolve(dir,'local-zoom');
  await mkdir(ext,{recursive:true});
  await writeFile(resolve(ext,'manifest.json'),JSON.stringify({manifest_version:3,name:'TripMate local zoom QA',
    version:'1.0',background:{service_worker:'worker.js'}}));
  await writeFile(resolve(ext,'worker.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
  const physical=width===1440?{width,height:900}:{width:780,height:1688};
  const ctx=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,baseURL,ignoreHTTPSErrors:true,viewport:physical,locale:'vi-VN',
    reducedMotion:'reduce',timezoneId:'Asia/Ho_Chi_Minh',
    args:['--disable-extensions-except='+ext,'--load-extension='+ext,
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
  });
  const p=ctx.pages()[0];
  const worker=ctx.serviceWorkers()[0]??await ctx.waitForEvent('serviceworker',{timeout:6000}).catch(()=>null);
  try{
    assert.ok(worker,'Needs Edge with local test extensions enabled');
    p.setDefaultTimeout(12000);
    await p.goto('/trips');
    assert.equal(new URL(p.url()).origin,baseURL);
    await p.locator('[name=email]').fill(f.accounts[0]);
    await p.locator('[name=password]').fill(f.password);
    await p.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await p.waitForURL('**/trips');
    await p.goto('/explore');
    await p.locator('.tm-moment:visible').first().waitFor();
    const ratio=await worker.evaluate(async()=>{
      const [current]=await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.tabs.setZoom(current.id,2);
      return chrome.tabs.getZoom(current.id);
    });
    assert.equal(ratio,2);
    const cssWidth=physical.width/2,cssHeight=physical.height/2;
    await p.waitForFunction(([w,h])=>innerWidth===w && innerHeight===h && devicePixelRatio===2 &&
      visualViewport.scale===1,[cssWidth,cssHeight]);
    await p.locator('.tm-mobile-utility:visible').waitFor();
    await p.locator('.tm-mobile-bottom [data-create-trigger]:visible').waitFor();
    await p.locator('.tm-mobile-utility .tm-help-entry:visible').waitFor();
    await p.evaluate(()=>document.fonts.ready);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const bar=await inspectBar(p,cssWidth);
    const help=p.locator('.tm-help-entry:visible');
    await help.focus();
    await p.keyboard.press('Enter');
    const panel=p.getByRole('dialog',{name:'Cần giúp?',exact:true});
    await panel.waitFor();
    assert.ok(await panel.evaluate(node=>node.contains(document.activeElement) &&
      node.scrollWidth<=node.clientWidth+1 && node.getBoundingClientRect().bottom<=innerHeight+1));
    await shot(p,'dalat-zoom-help-'+width);
    await p.keyboard.press('Escape');
    assert.ok(await help.evaluate(node=>node===document.activeElement));
    const menu=await inspectMenu(p,cssWidth,200,(tab,name)=>shot(tab,name+'-browser-zoom'),false);
    await record({id:'C14-zoom',width,physical,ratio,cssWidth,cssHeight,bar,menu,keyboard:true,help:true});
  }catch(error){
    await shot(p,'dalat-zoom-failure-'+width);
    throw error;
  }finally{await ctx.close()}
}
