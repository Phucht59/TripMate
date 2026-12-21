// Check the packaged application, including the language hint and Firebase bootstrap.
// No outgoing browser traffic is permitted during this test.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium, webkit, firefox } from 'playwright-core';

const server = await preview({configFile:false,root:'.local/launch/hosting-prod',build:{outDir:'public'},
  preview:{port:4278,strictPort:true,host:'127.0.0.1'}});
try {
  for (const engine of [chromium,webkit,firefox]) {
    const browser = await engine.launch(engine===chromium?{channel:'msedge'}:{});
    try {
      for (const mode of ['normal','theme','write','storage']) {
        const page = await browser.newPage({viewport:{width:390,height:844}});
        const errors=[];
        page.on('pageerror', error=>errors.push(error.name));
        await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'
          ? route.continue() : route.abort());
        await page.addInitScript(test=>{
          const deny=()=>{ throw new DOMException('Unavailable', 'SecurityError'); };
          if (test==='theme') {
            const read=Storage.prototype.getItem;
            Storage.prototype.getItem=function(key){return key==='tripmate.theme' ? deny() : read.call(this,key);};
          }
          if (test==='write') Storage.prototype.setItem=deny;
          if (test==='storage') Object.defineProperty(window,'localStorage',{get:deny});
        },mode);
        await page.goto('http://127.0.0.1:4278/auth');
        await page.locator('.tm-guest-entry').waitFor({timeout:10000});
        await page.reload();
        await page.locator('.tm-guest-entry').waitFor({timeout:10000});
        assert(await page.locator('button:visible').count()>0);
        assert.deepEqual(errors,[]);
        console.log('PASS',engine.name(),mode);
        await page.context().close();
      }
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
