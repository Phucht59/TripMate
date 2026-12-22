// Check the packaged application, including the language hint and Firebase bootstrap.
// No outgoing browser traffic is permitted during this test.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { preview } from 'vite';
import { chromium, webkit, firefox } from 'playwright-core';

const isolated = process.env.TRIPMATE_RUN_KIND==='canonical-ephemeral' && process.env.TRIPMATE_TEST_WEB_URL==='https://127.0.0.1:4173';
const baseURL = isolated ? process.env.TRIPMATE_TEST_WEB_URL : 'http://127.0.0.1:4278';
const out = '.local/m1/storage/';
const scenarios = [];
const server = isolated ? null : await preview({configFile:false,root:'.local/launch/hosting-prod',build:{outDir:'public'},
  preview:{port:4278,strictPort:true,host:'127.0.0.1'}});
try {
  for (const engine of [chromium,webkit,firefox]) {
    const browser = await engine.launch(engine===chromium?{channel:'msedge'}:{});
    try {
      for (const mode of ['normal','theme','write','storage']) {
        const page = await browser.newPage({ignoreHTTPSErrors:isolated,locale:'vi-VN',colorScheme:'light',viewport:{width:390,height:844}});
        page.setDefaultTimeout(13000);
        const errors=[];
        page.on('pageerror', error=>{
          console.error(engine.name(), mode, error.name, error.message.split('?')[0].slice(0,170), error.stack?.slice(0,120));
          errors.push(error.name);
        });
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
        await page.goto(baseURL+'/auth');
        await page.locator('.tm-guest-entry').waitFor({timeout:10000});
        await page.reload();
        await page.locator('.tm-guest-entry').waitFor({timeout:10000});
        assert(await page.locator('button:visible').count()>0);
        if (isolated) {
          const post = page.locator('.tm-post-heading').first();
          await page.locator('.tm-guest-entry').click();
          await page.waitForURL('**/community');
          await post.waitFor();
          // Wait for the guest shelf before replacing the document. WebKit reports interrupted requests as access-control failures.
          await page.waitForLoadState('networkidle');
          await page.goto(baseURL+'/settings/privacy');
          const choose = async (name, theme) => {
            const button = page.getByRole('button', {name, exact:true});
            await button.click();
            await page.locator('html[data-theme="'+theme+'"]').waitFor();
            assert.equal(await button.getAttribute('aria-pressed'),'true');
          };
          await choose('Tối','dark');
          await choose('Sáng','light');
          await choose('Theo hệ thống','light');
          await page.emulateMedia({colorScheme:'dark'});
          await page.locator('html[data-theme="dark"]').waitFor();
          await choose('Sáng','light');
          const expected=mode==='normal'?'light':'dark';
          await page.reload();
          await page.locator('.tm-privacy-actions').waitFor();
          await page.locator('html[data-theme="'+expected+'"]').waitFor();
          await page.goto(baseURL+'/community');
          await post.waitFor();
          // Wait for the guest shelf before replacing the document. WebKit reports interrupted requests as access-control failures.
          await page.waitForLoadState('networkidle');
          await page.reload();await post.waitFor();
          await page.waitForLoadState('networkidle');
          assert.equal(await page.locator('html').getAttribute('data-theme'),expected);
          if(mode==='storage')await page.screenshot({path:out+engine.name()+'.png'});
          scenarios.push({engine:engine.name(),version:browser.version(),mode,guest:true,afterReload:expected,systemChange:true});
        }
        assert.deepEqual(errors,[]);
        console.log('PASS',engine.name(),mode);
        await page.context().close();
      }
    } finally { await browser.close(); }
  }
  if(isolated)await writeFile(out+'result.json',JSON.stringify({scenarios},null,2)+'\n');
} finally { await server?.close(); }
