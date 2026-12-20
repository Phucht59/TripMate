import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
import { resolve, sep } from 'node:path';

const root = resolve('.local/launch/hosting-stg/public');
const origin = 'https://tripmate-stg-518b6.web.app';
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(engine === chromium ? {channel:'msedge'} : {});
  try {
    const page = await browser.newPage({locale:'vi-VN',viewport:{width:390,height:844}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const path = resolve(root, '.' + (url.pathname === '/auth' ? '/index.html' : url.pathname));
      assert(path.startsWith(root + sep));
      return route.fulfill({path});
    });
    await page.goto(origin + '/auth');
    await page.getByLabel('Email',{exact:true}).waitFor({timeout:8000}).catch(() => {});
    assert.deepEqual(errors, []);
    assert(await page.getByLabel('Email',{exact:true}).isVisible());
    assert(await page.getByRole('button',{name:'Đăng nhập',exact:true}).isVisible());
    console.log('PASS bundled sign-in', engine.name());
  } finally { await browser.close(); }
}
