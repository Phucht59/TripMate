import { chromium } from 'playwright-core';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';
import { makeCircle, stories } from './private-circle.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
const {db}=getFirebaseAdmin();
const folder='.local/launch/circle-ui';
await mkdir(folder,{recursive:true});
const sample=makeCircle('beta2-demo-owner');
const batch=db.batch();
for(const [path,row] of sample.docs)batch.create(db.doc(path),row);
await batch.commit();
const fixture=JSON.parse(await readFile(process.env.TRIPMATE_AUDIT_FIXTURE,'utf8'));
await import('./serve-beta2-demo-api.mjs');
const server=await createServer({root:'apps/web',server:{port:4173,host:'127.0.0.1',strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:'msedge'});
try{
 for(const [width,height,theme] of [[320,740,'dark'],[390,844,'light'],[768,940,'dark'],[1440,900,'light']]){
  const p=await browser.newPage({viewport:{width,height},colorScheme:theme,locale:'vi-VN',baseURL:'http://127.0.0.1:4173'});
  await p.addInitScript(value=>localStorage.setItem('tripmate.theme',value),theme);
  const errors=[];p.on('pageerror',e=>errors.push(e.name));
  p.on('response',r=>{if(r.url().includes('/v1/') && r.status()>=400)errors.push(r.status())});
  p.setDefaultTimeout(18000);
  const shot=async name=>{
   await p.evaluate(()=>document.fonts.ready);
   assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
   await p.screenshot({path:folder+'/'+name+'-'+width+'.png',animations:'disabled'});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
  };
  try{
   await p.goto('/auth');
   await p.locator('[name=email]').fill(fixture.accounts[0]);
   await p.locator('[name=password]').fill(fixture.password);
   await p.getByRole('button',{name:'Đăng nhập',exact:true}).click();
   await p.locator('.tm-shell').waitFor();
   await p.goto('/inbox/'+sample.thread);
   const list=p.locator('.tm-chat-list');
   await list.locator('article').nth(9).waitFor();
   await p.waitForTimeout(350);
   await shot('chat');
   const distance=await list.evaluate(e=>e.scrollHeight-e.scrollTop-e.clientHeight);
   console.log('bottom distance',width,distance);
   assert(distance<=3);
   const form=p.locator('.tm-chat-composer');
   assert.equal(await form.locator('.tm-chat-draft-attachment').count(),0);
   const message='Mình đã xem · '+width;
   await form.locator('textarea').fill(message);
   const [res]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/messages')&&r.request().method()==='POST'),form.getByRole('button',{name:'Gửi',exact:true}).click()]);
   assert(res.ok() && res.request().postDataJSON().attachment===null);
   await list.getByText(message,{exact:true}).waitFor();
   await p.locator('.tm-inbox-conversation-heading a').click();
   await p.locator('[data-component=social-post]').nth(9).waitFor();
   await shot('board');
   for (const scenario of stories) {
    await p.getByText(scenario[3],{exact:true}).first().waitFor();
   }
   if(width===390) {
    const listing=p.locator('[data-component=social-post]').first();
    await listing.getByText('Thảo luận',{exact:true}).first().click();
    await p.getByText(stories[9][5],{exact:true}).first().waitFor();
    await p.keyboard.press('Escape');
    await p.waitForURL('**/community?groupId=*');
    await p.locator('.tm-post-content').waitFor({state:'detached'});
    await p.locator('[data-component=social-post]').nth(9).waitFor();
   }
   assert.equal(await p.locator('[data-component=social-post]').count(),10);
   await p.goto('/u/'+sample.handle);
   await p.getByText('Mở nhóm kín',{exact:true}).waitFor();
   await p.locator('[data-component=social-post]').waitFor();
   await shot('profile');
   await p.goto('/posts/'+sample.posts[0]);
   await p.getByText('Mọi người muốn ghé đâu trước?',{exact:true}).first().waitFor();
   await shot('post');
   await p.goto('/inbox/'+sample.thread+'?trip='+sample.trip);
   await p.locator('.tm-chat-draft-attachment').waitFor();
   await p.goto('/trips/'+sample.trip+'/planner');
   await p.getByText('Dạo phố cổ',{exact:true}).first().waitFor();
   await shot('planner');
   assert.deepEqual(errors,[]);
   if(width===1440){
    const other=await browser.newPage({baseURL:'http://127.0.0.1:4173'});
    await other.goto('/auth');
    await other.locator('[name=email]').fill(fixture.accounts[1]);
    await other.locator('[name=password]').fill(fixture.password);
    await other.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await other.locator('.tm-shell').waitFor();
    for(const [ui,url] of [['/community?groupId='+sample.thread,'community?groupId='+sample.thread],['/inbox/'+sample.thread,'inbox/'+sample.thread],['/u/'+sample.handle,'profiles/'+sample.handle],['/posts/'+sample.posts[0],'posts/'+sample.posts[0]]]){
     const [r]=await Promise.all([other.waitForResponse(r=>r.url().endsWith('/v1/'+url)&&r.request().method()==='GET'),other.goto(ui)]);
     assert.equal(r.status(),404);
     const body=await other.locator('body').innerText();
     assert(!body.includes(stories[0][3]) && !body.includes(stories[0][4]) && !body.includes(sample.handle));
    }
    await other.close();
    console.log('PASS signed-in outsider denied for board, chat, profile and post');
   }
   console.log('PASS',width,theme,'group, scroll, plain send, 10 posts, comments, explicit attachment, planner');
  }catch(e){await p.screenshot({path:folder+'/failure-'+width+'.png'});throw e}
  finally{await p.close()}
 }
}finally{
 await browser.close();
 await server.close();
 process.exitCode??=0;
 setTimeout(()=>process.exit(process.exitCode),1000).unref();
}
