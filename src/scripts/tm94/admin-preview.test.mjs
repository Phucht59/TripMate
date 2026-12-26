import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {manualAdmin,openAdminPreview} from './admin-preview.mjs';

test('only the explicit local Admin preview can launch the manual session picker',()=>{
  const env={TRIPMATE_TM94_INTERACTIVE:'on',TRIPMATE_TM94:'admin',TRIPMATE_ADMIN:'on',
    VITE_TRIPMATE_ADMIN:'on',GCLOUD_PROJECT:'demo-tripmate-foundation'};
  assert.ok(manualAdmin(['--preview'],env));
  for(const args of [[],['--preview-smoke'],['--preview-smoke','--reuse'],['--preview','--preview-smoke']]){
    assert.equal(manualAdmin(args,env),false);
  }
  for(const key of Object.keys(env))assert.equal(manualAdmin(['--preview'],{...env,[key]:'off'}),false);
});

test('isolated launcher opens separate accounts, reuses live windows and exits cleanly',{timeout:30000},async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
  try{
    // All navigations are intercepted. No Firebase or network needed.
    const opened=new Map(),verified=[];
    const login=async index=>{
      const tab=await browser.newPage({baseURL:'https://localhost:4173'});
      await tab.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>QA</title>'}));
      assert.ok(!opened.has(index));
      opened.set(index,tab);
      return {tab};
    };
    const p=(await login(0)).tab;
    const verify=async (tab,label)=>{
      assert.equal(label,'Đăng ký khóa truy cập');
      assert.equal(new URL(tab.url()).pathname,'/admin');
      verified.push(tab.context());
    };
    const fixture={p,login,verify,postId:'fixture'};
    for(const close of ['button','window']){
      const total=browser.contexts().length;
      const ended=openAdminPreview(fixture);
      for(let i=0;i<200 && !browser.contexts()[total]?.pages().length;i++)
        await new Promise(resolve=>setTimeout(resolve,20));
      const panel=browser.contexts()[total].pages()[0];
      panel.setDefaultTimeout(4500);
      await panel.getByRole('heading',{name:'Phiên thử TripMate Admin'}).waitFor();
      if(close==='window'){
        await panel.close();
      }else{
        for(const i of [0,1,2,3,8,9,3]){
          const button=panel.locator('[data-index="'+i+'"]');
          await button.click();
          await panel.waitForFunction(()=>[...document.querySelectorAll('[data-index]')].every(b=>!b.disabled));
          assert.match(await panel.getByRole('status').innerText(),/^Đã mở/);
        }
        assert.equal(opened.size,6);
        assert.equal(new Set(verified).size,3);
        for(const i of [0,1,2])assert.equal(new URL(opened.get(i).url()).pathname,'/posts/fixture');
        await opened.get(3).close();
        await panel.locator('[data-index="3"]').click();
        await panel.getByText(/Cửa sổ đã đóng/).waitFor();
        await panel.getByRole('button',{name:'Kết thúc lượt thử'}).click();
      }
      await ended;
      if(!panel.isClosed())await panel.close();
    }
  }finally{
    await browser.close();
  }
});
