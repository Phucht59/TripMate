import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';

// WebKit routes even blob URLs through Playwright. Permit only previews
// created by this test origin, in addition to the existing loopback rule.
const outsideReview=url=>url.hostname!=='127.0.0.1' &&
  !(url.protocol==='blob:' && url.origin==='https://127.0.0.1:4173');
const changingDocument=new WeakSet();
async function navigate(p,path){
  // Allow non-streaming reads triggered by opening the feed to finish.
  // The intentional in-flight Back test uses goBack directly.
  if(p.url()!=='about:blank')await p.waitForTimeout(400);
  changingDocument.add(p);
  try{if(path)await p.goto(path);else await p.reload();}
  finally{changingDocument.delete(p);}
}
const browsers=[['edge',chromium,{channel:'msedge'}],['chrome',chromium,{channel:'chrome'}],
  ['firefox',firefox,{}],['webkit',webkit,{}]];
const photos=['da-lat','hoi-an-evening'].map(name=>'apps/web/public/assets/catalog/'+name+'.webp');
const btn=(p,name)=>p.getByRole('button',{name,exact:true}).first();
const body=p=>p.locator('[aria-labelledby=tm-post-composer-body]');
const dialog=p=>p.locator('.tm-dialog-composer[open]');
const resume=p=>btn(p,'Viết tiếp bản nháp');
const pick=p=>p.locator('.tm-composer-form input[type=file]').first();
const save=async p=>{
  await btn(p,'Lưu nháp').click();
  await dialog(p).waitFor({state:'hidden'});
};
const note='Từ mặt hồ buổi sáng đến đèn lồng phố Hội.';
const updated=note+' Hẹn nhau lúc sáu giờ.';
async function login(context,f,which=0){
  const p=await context.newPage();
  const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await navigate(p,'/trips');
  await p.locator('[name=email]').fill(f.accounts[which]);
  await p.locator('[name=password]').fill(f.password);
  await btn(p,'Đăng nhập').click();
  await p.waitForURL('**/trips');
  return {p,headers:{authorization:(await incoming).headers().authorization}};
}
async function late(p,row){
  const held=Promise.withResolvers(),release=Promise.withResolvers();
  let writes=0;
  const intercept=async route=>{
    if(route.request().method()!=='POST')return route.continue();
    writes++;
    const response=await route.fetch();
    held.resolve(response.status());
    await release.promise;
    await route.fulfill({response}).catch(()=>{});
  };
  await p.route('**/v1/community',intercept);
  await navigate(p,'/community');
  await btn(p,'Bạn vừa đi đâu?').click();
  await body(p).fill('Đã về tới hồ.');
  await p.locator('.tm-audience-picker summary').click();await btn(p,'Chỉ mình tôi').click();
  await btn(p,'Đăng bài').click();
  const timeout=setTimeout(()=>held.reject(Error('missing publish')),12000);
  try{
    assert.equal(await held.promise,200);
    await p.keyboard.press('Escape');
    await p.mouse.click(2,2);
    await p.waitForTimeout(270);
    assert.equal(await dialog(p).getAttribute('aria-busy'),'true');
    assert(await btn(p,'Đang đăng…').isDisabled());
    await p.goBack();
    await dialog(p).waitFor({state:'hidden'});
    await resume(p).click();
    await body(p).fill('Ghi chú tiếp theo cho ngày mai.');
  }finally{clearTimeout(timeout);release.resolve();}
  await p.waitForTimeout(650);
  await p.unroute('**/v1/community',intercept);
  row.late={writes,kept:await body(p).isVisible() && await body(p).inputValue()==='Ghi chú tiếp theo cho ngày mai.'};
  assert.deepEqual(row.late,{writes:1,kept:true});
  await p.keyboard.press('Escape');await btn(p,'Bỏ bản nháp').click();
  await dialog(p).waitFor({state:'hidden'});
}
async function revoke(owner,browser,baseURL,row,out,f){
  const ctx=await browser.newContext({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block',viewport:{width:350,height:800}});
  ctx.setDefaultTimeout(12000);
  await ctx.route(outsideReview,r=>r.abort());
  try{
    const friend=await login(ctx,f,1);
    const {p}=friend;
    const read=async (user,path)=>{
      const r=await user.p.request.get(path,{headers:user.headers});
      assert.equal(r.status(),200);return r.json();
    };
    const room=(await read(owner,'/v1/inbox')).items.find(item=>item.kind==='trip' && item.tripId===f.privateTripId);
    assert(room);
    const thread='/v1/inbox/'+room.id;
    const restricted=await read(friend,thread);
    assert.equal(restricted.title,'Nhóm chuyến đi');
    assert.equal(restricted.tripId,undefined);
    await navigate(p,'/community?groupId='+room.id);
    await btn(p,'Chia sẻ với nhóm').click();
    await btn(dialog(p),'Ảnh').click();
    await pick(p).setInputFiles(photos[0]);
    await body(p).fill('Ảnh chỉ gửi cho nhóm đang đi cùng.');
    await dialog(p).getByText(restricted.title,{exact:false}).first().waitFor();
    assert(!(await dialog(p).innerText()).includes(room.title));
    row.privateTitleHidden=true;
    const held=Promise.withResolvers(),release=Promise.withResolvers();
    const attempts=[];
    await p.route('**/v1/community',async r=>{
      if(r.request().method()!=='POST')return r.continue();
      const data=r.request().postDataJSON();
      attempts.push({private:data.visibility==='private',target:data.groupId===room.id});
      held.resolve();await release.promise;
      await r.continue();
    });
    const response=()=>p.waitForResponse(r=>r.url().endsWith('/v1/community')&&r.request().method()==='POST').then(r=>r.status());
    const pending=response();
    await btn(p,'Đăng bài').click();
    const timeout=setTimeout(()=>held.reject(Error('missing group post')),12000);
    try{
      await held.promise;
      const grant=await read(owner,thread);
      const removed=await owner.p.request.put(thread+'/members/demo-companion',{headers:owner.headers,data:{enabled:false,grantVersion:grant.grantVersion}});
      assert.equal(removed.status(),200);
      const denied=await p.request.get(thread,{headers:friend.headers});
      assert.equal(denied.status(),404);
    }finally{clearTimeout(timeout);release.resolve();}
    const first=await pending;
    const box=p.locator('.tm-outbox');
    await btn(box,'Thử lại').waitFor();
    await p.screenshot({path:out+'revoked.png'});
    const again=response();await btn(box,'Thử lại').click();
    const second=await again;
    row.revoked={attempts,first,second};
    assert([403,404].includes(first)&& first===second);
    assert.equal(attempts.length,2);assert(attempts.every(x=>x.private && x.target));
    const retired=p.waitForResponse(r=>r.request().method()==='DELETE' && r.url().includes('/v1/media/'));
    await btn(box,'Bỏ khỏi hàng chờ').click();
    row.revoked.retired=(await retired).status();assert.equal(row.revoked.retired,200);
    await box.waitFor({state:'hidden'});
    await navigate(p,'/community');await btn(p,'Bạn vừa đi đâu?').waitFor();
    assert(!await box.isVisible());
  }catch(e){
    await ctx.pages()[0]?.screenshot({path:out+'group-error.png'}).catch(()=>{});
    throw e;
  }finally{await ctx.close();}
}
async function motion(p,row,out){
  row.motion=[];
  await navigate(p,'/community');
  for(const [width,reduced] of [[1440,false],[350,true]]){
    await p.setViewportSize({width,height:width===350?735:900});
    await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference',colorScheme:reduced?'dark':'light'});
    const entry=btn(p,'Chia sẻ ảnh');
    await entry.focus();
    await p.evaluate(()=>{
      window.editorExit=[];
      const original=Element.prototype.animate;
      Element.prototype.animate=function(...args){
        const motion=original.apply(this,args);
        if(this.matches('.tm-dialog-composer'))window.editorExit.push(motion.effect.getTiming().duration);
        return motion;
      };
      window.restoreMotion=()=>{Element.prototype.animate=original};
    });
    await p.keyboard.press('Enter');
    const d=dialog(p);
    await d.waitFor();
    const focus=()=>d.evaluate(el=>el.contains(document.activeElement));
    const duration=loc=>loc.evaluate(el=>Math.round(1000*parseFloat(getComputedStyle(el).animationDuration)));
    const open=await duration(d);
    assert(await focus());
    await entry.evaluate(trigger=>{
      const modal=document.querySelector('.tm-dialog-composer[open]');
      window.editorFocusOnRemoval=null;
      const monitor=new MutationObserver(()=>{
        if(modal.isConnected)return;
        window.editorFocusOnRemoval=document.activeElement===trigger;
        monitor.disconnect();
      });
      monitor.observe(document.body,{childList:true,subtree:true});
    });
    await p.keyboard.press('Escape');
    await d.waitFor({state:'hidden'});
    const exit=await p.evaluate(()=>{window.restoreMotion();return window.editorExit;});
    const restored=await entry.evaluate(el=>el===document.activeElement);
    assert(restored);
    const synchronous=await p.evaluate(()=>window.editorFocusOnRemoval);
    (row.focusOnRemoval??=[]).push({width,reduced,synchronous,restored});
    assert.equal(synchronous,true,'trigger must regain focus by dialog removal');
    await entry.click();
    await pick(p).setInputFiles(photos);
    await body(p).fill(note.repeat(6));
    await btn(p,'Xem trước').click();
    const preview=p.locator('.tm-draft-preview');
    await preview.waitFor();
    const photo=await duration(preview.locator('figure').first());
    const widths=await preview.locator('figure').evaluateAll(items=>items.map(i=>Math.round(i.getBoundingClientRect().width)));
    assert(widths.length===2 && widths.every(w=>w>=(width===350?140:280)));
    (row.previewWidths??=[]).push(widths);
    const footer=await d.locator('footer').evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return rect.bottom<=innerHeight+1&&rect.top>=0&&el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44);
    });
    assert(await focus());
    await p.waitForTimeout(330);
    if(row.engine==='edge'){
      await p.screenshot({path:out+'preview-'+width+'.png'});
      await btn(p,'Chỉnh sửa').click();
      await body(p).fill('Sáng đi bộ một vòng hồ, tối ngắm đèn phố Hội. Mình thích nhất lúc nắng vừa lên, mặt hồ vẫn còn phẳng lặng.');
      await btn(p,'Xem trước').click();await preview.waitFor();await p.waitForTimeout(360);
      await p.screenshot({path:out+'story-'+width+'.png'});
      await btn(p,'Chỉnh sửa').click();
      await body(p).fill(note.repeat(6));await btn(p,'Xem trước').click();await preview.waitFor();
    }
    await p.keyboard.press('Escape');
    await body(p).waitFor();
    assert(await focus());
    await p.keyboard.press('Escape');
    await btn(d,'Viết tiếp').waitFor();
    assert(await focus());
    await p.keyboard.press('Escape');
    await body(p).waitFor();
    assert.equal(await body(p).inputValue(),note.repeat(6));
    if(width===350){
      const roll=d.locator('.tm-order-roll');
      const controls=roll.locator('select');
      await pick(p).setInputFiles(['bai-sao','dai-noi','ha-long'].map(n=>'apps/web/public/assets/catalog/'+n+'.webp'));
      await controls.nth(4).waitFor();
      const last=controls.nth(4);
      await last.focus();
      await last.selectOption('0');
      await p.waitForTimeout(350);
      const visible=async index=>controls.nth(index).evaluate(n=>{
        const r=n.getBoundingClientRect(),container=n.closest('.tm-roll').getBoundingClientRect();
        return getComputedStyle(n).outlineStyle==='solid'&&getComputedStyle(n).outlineWidth==='3px'&&document.activeElement===n&&r.x>=container.x-1&&r.right<=container.right+1&&
          document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===n;
      });
      assert(await visible(0),'Fifth photo moved outside the visible strip');
      await p.screenshot({path:out+row.engine+'-five.png'});
      await controls.first().selectOption('4');
      await p.waitForTimeout(350);
      assert(await visible(4),'First photo moved outside the visible strip');
      const order=await roll.locator('img').evaluateAll(nodes=>nodes.map(img=>img.alt));
      assert.deepEqual(order,['da-lat.webp','hoi-an-evening.webp','bai-sao.webp','dai-noi.webp','ha-long.webp']);
      row.reorder.five=true;
    }
    await p.keyboard.press('Escape');await btn(d,'Bỏ bản nháp').click();
    await d.waitFor({state:'hidden'});
    const result={width,reduced,open,exit,photo,footer,restored};
    row.motion.push(result);
    assert.deepEqual(result,{width,reduced,open:reduced?0:280,exit:reduced?[]:[190],photo:reduced?0:150,footer:true,restored:true});
  }
}
async function cancel(p,row){
  const held=Promise.withResolvers(),resumeUpload=Promise.withResolvers();
  const uploading='**/storage/v1/object/upload/sign/**';
  const put=async route=>{
    if(route.request().method()!=='PUT')return route.continue();
    const response=await route.fetch();
    held.resolve(response.status());
    await resumeUpload.promise;
    await route.fulfill({response}).catch(()=>{});
  };
  let posts=0;
  const count=r=>{if(r.method()==='POST' && r.url().endsWith('/v1/community'))posts++;};
  p.on('request',count);
  await p.route(uploading,put);
  await btn(p,'Chia sẻ ảnh').click();await pick(p).setInputFiles(photos[0]);
  await body(p).fill('Chỉ để thử hủy gửi.');
  await btn(p,'Đăng bài').click();
  const timeout=setTimeout(()=>held.reject(Error('missing PUT')),12000);
  try{
    assert.equal(await held.promise,201);
    const removed=p.waitForResponse(r=>r.request().method()==='DELETE' && r.url().includes('/v1/media/'));
    await btn(p,'Hủy gửi bài').click();
    row.retired=(await removed).status();
    assert.equal(row.retired,200);
  }finally{clearTimeout(timeout);resumeUpload.resolve();}
  await p.waitForTimeout(350);
  await p.unroute(uploading,put);
  await navigate(p);await btn(p,'Bạn vừa đi đâu?').waitFor();
  assert.equal(await p.locator('.tm-outbox').count(),0);
  p.off('request',count);
  assert.equal(posts,0);row.cancelPosts=posts;
}
const photoText=['Mặt hồ Đà Lạt nhìn từ bên đường','Đèn lồng giữa phố Hội An'];
const draftMedia=async p=>dialog(p).locator('.tm-order-roll img').evaluateAll(async images=>Promise.all(images.map(async img=>{
  await img.decode();
  const bytes=await (await fetch(img.src)).arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
})));
async function reorder(p,row,out){
  const strip=dialog(p).locator('.tm-order-roll');
  const controls=strip.locator('select');
  const descriptions=dialog(p).locator('.tm-photo-descriptions');
  const fields=descriptions.locator('textarea');
  await controls.nth(1).waitFor();
  const original=await draftMedia(p);
  assert.equal(new Set(original).size,2);
  await descriptions.locator('summary').click();
  for(let i=0;i<2;i++)await fields.nth(i).fill(photoText[i]);
  await descriptions.locator('summary').click();
  await controls.nth(1).focus();
  const move=async(from,to)=>{
    const source=controls.nth(from);
    assert(await source.evaluate(n=>document.activeElement===n));
    const keyboard=['edge','chrome'].includes(row.engine);
    if(keyboard)await p.keyboard.press(to<from?'ArrowUp':'ArrowDown');
    else await source.selectOption(String(to));
    const target=controls.nth(to);
    assert(await target.evaluate(n=>document.activeElement===n));
    await p.waitForTimeout(160);
    assert.deepEqual(await draftMedia(p),to===0?original.toReversed():original);
    const metrics=await target.evaluate(n=>{
      const rect=n.getBoundingClientRect(),strip=n.closest('.tm-roll').getBoundingClientRect();
      const css=getComputedStyle(n);
      return {height:rect.height,ring:css.outlineStyle,width:css.outlineWidth,offset:css.outlineOffset,inside:rect.x>=strip.left-1&&rect.right<=strip.right+1,
        hit:document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===n};
    });
    assert(metrics.height>=44&&metrics.inside&&metrics.hit&&metrics.ring==='solid'&&metrics.width==='3px'&&metrics.offset==='-4px',JSON.stringify(metrics));
    return {...metrics,keyboard};
  };
  const actions=[await move(1,0),await move(0,1),await move(1,0)];
  await p.screenshot({path:out+row.engine+'-reorder.png'});
  await save(p);
  await navigate(p);
  await resume(p).click();
  await controls.nth(1).waitFor();
  assert.deepEqual(await draftMedia(p),original.toReversed());
  await descriptions.locator('summary').click();
  assert.deepEqual(await fields.evaluateAll(nodes=>nodes.map(n=>n.value)),photoText.toReversed());
  await fields.first().scrollIntoViewIfNeeded();
  await p.waitForTimeout(320);
  await p.screenshot({path:out+row.engine+'-descriptions.png'});
  await descriptions.locator('summary').click();
  row.reorder={actions,restored:true,descriptions:true};
  return original.toReversed();
}
async function transfer(p,row,out,headers,expected){
  const box=p.locator('.tm-outbox');
  const upload='**/storage/v1/object/upload/sign/**';
  const puts=new Map();
  const publications=[];
  let failed;
  const routePut=async route=>{
    const r=route.request();
    if(r.method()!=='PUT')return route.continue();
    const file=new URL(r.url()).pathname;
    failed??=file;
    const count=(puts.get(file)??0)+1;
    puts.set(file,count);
    if(file===failed && count===1) {
      await box.locator('progress[value="1"][max="2"]').waitFor({timeout:6500}).then(()=>{row.progress=true;},()=>{row.progress=false;});
      if(row.progress)await p.screenshot({path:out+row.engine+'-progress.png'});
    }
    if(file===failed && count<=2)return route.fulfill({status:503,headers:{'access-control-allow-origin':new URL(p.url()).origin}});
    await route.continue();
  };
  const writes=r=>{
    if(new URL(r.url()).pathname==='/v1/community' && r.method()==='POST')publications.push(r.postDataJSON());
  };
  await p.route(upload,routePut);p.on('request',writes);
  await p.locator('.tm-audience-picker summary').click();await btn(p,'Chỉ mình tôi').click();
  const unlink=btn(p,'Bỏ liên kết chuyến đi');
  if(await unlink.isVisible())await unlink.click();
  await btn(p,'Xem trước').click();
  const preview=dialog(p).locator('.tm-draft-preview');
  await preview.waitFor();
  assert.match(await preview.innerText(),/Chỉ mình tôi/);
  assert.deepEqual(await preview.locator('.tm-roll img').evaluateAll(images=>images.map(i=>i.alt)),photoText.toReversed());
  await p.keyboard.press('Escape');
  await body(p).waitFor();
  assert.equal(await body(p).inputValue(),updated);
  await btn(p,'Đăng bài').click();
  await btn(box,'Thử lại').waitFor();
  assert.equal(publications.length,0);
  assert.match(await box.innerText(),/Cần tải tiếp ảnh [12]/);
  assert.match(await box.innerText(),/Ảnh đã tải trong tab này/);
  assert(row.progress);
  await p.screenshot({path:out+row.engine+'-retry.png'});
  await btn(box,'Thử lại').click();
  await box.getByRole('link',{name:'Xem bài'}).waitFor();
  row.media={puts:[...puts.values()].sort(),posts:publications.length,visibility:publications[0]?.visibility,images:publications[0]?.mediaIds.length};
  assert.deepEqual(row.media,{puts:[1,3],posts:1,visibility:'private',images:2});
  assert.equal(publications[0].body,updated);
  assert.deepEqual(publications[0].photoDescriptions,photoText.toReversed());
  await box.getByRole('link',{name:'Xem bài'}).click();
  await p.waitForURL('**/posts/*');
  await navigate(p);
  await p.getByText(updated,{exact:false}).first().waitFor();
  const path='/v1'+new URL(p.url()).pathname;
  const response=await p.request.get(path,{headers});
  assert.equal(response.status(),200);
  const post=await response.json();
  assert.deepEqual(post.photoDescriptions,photoText.toReversed());
  assert.deepEqual(post.mediaIds,publications[0].mediaIds);
  for(const [i,id] of post.mediaIds.entries()){
    const media=await p.request.get(path+'/media/'+id,{headers});
    assert.equal(media.status(),200);
    assert.equal(createHash('sha256').update(await media.body()).digest('hex'),expected[i]);
  }
  row.reorder.published=true;
  await p.unroute(upload,routePut);p.off('request',writes);
  await navigate(p,'/community');
  await btn(p,'Bạn vừa đi đâu?').waitFor();
  assert(!await resume(p).isVisible());
  row.media.reread=true;
}
async function race(p,row,out){
  await navigate(p,'/community');
  await btn(p,'Chia sẻ ảnh').click();
  await pick(p).setInputFiles(photos);
  await body(p).fill(note);
  await save(p);
  const other=await p.context().newPage();
  await navigate(other,'/community');
  await resume(other).click();
  assert.equal(await body(other).inputValue(),note);
  await resume(p).click();
  await body(p).fill(updated);
  await save(p);
  await body(other).fill('Nội dung cũ ở tab thứ hai');
  await btn(other,'Lưu nháp').click();
  await dialog(other).getByText(/Bản nháp đã thay đổi ở tab khác/).waitFor();
  assert(await btn(other,'Đăng bài').isDisabled());
  row.staleSaveBlocked=true;
  await other.screenshot({path:out+row.engine+'-conflict.png'});
  await other.keyboard.press('Escape');
  await btn(other,'Bỏ bản nháp').click();
  await dialog(other).waitFor({state:'hidden'});
  await other.waitForTimeout(300);await other.close();
  await navigate(p);
  await p.locator('.tm-shell').waitFor();
  await btn(p,'Chia sẻ ảnh').or(resume(p)).first().waitFor();
  await p.waitForTimeout(600);
  row.kept=await resume(p).isVisible();
  if(row.kept){
    await resume(p).click();
    row.photos=await dialog(p).locator('.tm-roll img').count();
    row.newerText=(await body(p).inputValue())===updated;
  }
  await p.waitForTimeout(350);
  await p.screenshot({path:out+row.engine+'-restored.png'});
  assert(row.kept && row.newerText && row.photos===2,'A stale discard erased the newer draft');
}
export async function checkCompose({baseURL,out,f}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const runs=[],failures=[],listenerErrors=[],listeners=[];
  for(const [engine,driver,options] of browsers){
    let browser,p;
    try{
      browser=await driver.launch({headless:true,...options});
      const ctx=await browser.newContext({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block',
        viewport:{width:390,height:844},colorScheme:'light'});
      ctx.setDefaultTimeout(12000);
      await ctx.route(outsideReview,r=>r.abort());
      const listen=r=>new URL(r.url()).pathname==='/google.firestore.v1.Firestore/Listen/channel';
      ctx.on('response',r=>{
        if(listen(r))listeners.push({engine,status:r.status()});
      });
      ctx.on('requestfailed',r=>{
        if(listen(r))listeners.push({engine,failed:true,navigation:changingDocument.has(r.frame().page())});
      });
      ctx.on('page',tab=>tab.on('pageerror',e=>{
        const message=(e.name+':'+e.message).replace(/https?:[^ ]+/g,m=>{
          try{const u=new URL(m);return u.pathname.split('/').slice(0,3).join('/')+' '+u.searchParams.get('TYPE');}catch{return '[url]'}
        });
        // Track WebKit's local Firestore stream errors separately. This
        // suite checks HTTP receipts, not live subscription delivery.
        if(engine==='webkit' && message==='Fetch API cannot load /google.firestore.v1.Firestore/Listen xmlhttp due to access control checks.') {
          listenerErrors.push({engine,operation:'Listen',navigation:changingDocument.has(tab),message});
          return;
        }
        console.error('Page',engine,message.slice(0,155));
        failures.push({engine,error:e.name.slice(0,25)});
      }));
      const author=await login(ctx,f);
      p=author.p;
      const row={engine,version:browser.version()};
      runs.push(row);
      await late(p,row);
      await race(p,row,out);
      const expected=await reorder(p,row,out);
      await transfer(p,row,out,author.headers,expected);
      if(engine==='edge')await revoke(author,browser,baseURL,row,out,f);
      await cancel(p,row);
      await motion(p,row,out);
      console.log('checked',engine);
    }catch(e){
      const location=e.stack?.split('\n').find(text=>text.includes('check-m5-compose'))?.split(':').slice(-2).join(':');
      failures.push({engine,error:e.name,location});
      console.error(engine,location,e.message.slice(0,170));
      await p?.screenshot({path:out+engine+'-error.png'}).catch(()=>{});
    }finally{await browser?.close();}
  }
  await writeFile(out+'result.json',JSON.stringify({runs,failures,listenerErrors,listeners},null,2)+'\n');
  assert.equal(failures.length,0);
  assert.equal(runs.length,4);
}
