// Exercise the two possible arrival orders independently, with no external services.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';

process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4197,strictPort:true,hmr:false}});
const profile={handle:'mai-an',displayName:'Mai An',tastes:[]};
const post={id:'test-note',kind:'status',author:profile,body:'Chiều ở Đà Lạt',placeIds:[],
  mediaIds:[],createdAt:Date.now(),visibility:'public',heartCount:2};
let browser;
try {
  await server.listen();
  browser=await chromium.launch({channel:'msedge'});
  for(const width of [320,390,1440]){
    const page=await browser.newPage({baseURL:'http://127.0.0.1:4197',viewport:{width,height:900}});
    page.setDefaultTimeout(12000);
    const {promise:pending,resolve:release}=Promise.withResolvers();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/v1/**',async r=>{
      const url=new URL(r.request().url()),path=url.pathname;
      if(path===(width===390?'/v1/community':'/v1/profiles/mai-an/display'))await pending;
      const json=path==='/v1/profiles/mai-an'?profile:path==='/v1/account'?{profile}:
        path.endsWith('/moments') && url.searchParams.get('view')==='highlights'?
          {items:[{id:'test-story',highlight:'Những buổi sớm ở Đà Lạt'}],nextCursor:null}:
        path.endsWith('/display')?{defaultView:'all',grid:[],covers:[]}:
        path.endsWith('/featured-guide')?{guide:null}:
        {items:path==='/v1/community'?[post]:[],nextCursor:null};
      await r.fulfill({json});
    });
    try{
      await page.goto('/u/mai-an',{waitUntil:'domcontentloaded'});
      const tabs=page.locator('.tm-profile-tabs');
      await tabs.waitFor();
      assert.equal(await tabs.locator('[aria-pressed=true]').count(),0);
      assert.equal(await page.locator('.tm-profile-start,.tm-profile-grid').count(),0);
      if(width===320)await tabs.getByRole('button',{name:'Ảnh',exact:true}).click();
      release();
      if(width===320){
        await page.locator('.tm-profile-start p').waitFor();
        assert.equal(await tabs.locator('[aria-pressed=true]').getAttribute('aria-label'),'Ảnh');
        await tabs.getByRole('button',{name:'Bài chữ'}).click();
      }
      const note=page.locator('a.tm-profile-story');
      await note.waitFor();
      assert.equal(await tabs.locator('[aria-pressed=true]').getAttribute('aria-label'),'Bài chữ');
      assert.match(await note.innerText(),/2 lượt thích/);
      assert.equal(await note.locator('button,.lucide-heart').count(),0);
      for(const name of ['Ảnh','Check-in đã chia sẻ','Cẩm nang']){
        await tabs.getByRole('button',{name,exact:true}).click();
        await page.locator('.tm-profile-start p').waitFor();
        assert.equal(await tabs.locator('[aria-pressed=true]').getAttribute('aria-label'),name);
      }
      // The local Vite page uses only the synthetic account and data above.
      await page.evaluate(async()=>{
        const {useSession}=await import('/src/lib/session.ts');
        useSession.setState({user:{uid:'mai-an',getIdToken:async()=>'local'},verified:true,generation:1});
      });
      const title=page.locator('.tm-moment-chip strong');
      await title.waitFor();
      await page.evaluate(()=>document.fonts.ready);
      const label=await title.evaluate(el=>[el.scrollHeight,el.clientHeight,el.scrollWidth,el.clientWidth]);
      assert.ok(label[0]<=label[1]+1 && label[2]<=label[3]+1,JSON.stringify(label));
      await page.getByRole('button',{name:'Sắp xếp lưới ảnh'}).click();
      const header=page.locator('dialog[open] .tm-dialog-header');
      const close=await header.getByRole('button',{name:'Đóng',exact:true}).boundingBox();
      const head=await header.boundingBox();
      assert.ok(close.width>=44 && close.width<=48 && head.x+head.width-close.x-close.width<=32,
        JSON.stringify({width,head,close}));
      assert.deepEqual(errors,[]);
      console.log('Profile continuity OK',width,{titleHeight:label[1],closeWidth:close.width});
    }finally{release();await page.close()}
  }
}finally{await browser?.close();await server.close()}
