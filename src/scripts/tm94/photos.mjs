import assert from 'node:assert/strict';
import {call,makePhotoPost} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,login,wait,shot,record}){
  const before=process.env.TRIPMATE_TM94_BEFORE==='on';
  const capture=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');const me={tab:p,headers:{authorization:(await capture).headers().authorization}};
  const writer=await login(1);
  const viewport=async width=>{await p.setViewportSize({width,height:width===390?844:900});await wait(300)};
  const post=(body,files,visibility='public')=>makePhotoPost(writer,{body,files,visibility,placeIds:['ha-long']});
  const locate=id=>p.locator('[data-feed-id="'+id+'"]');
  const home='/community?feed=following';
  const center=async el=>{await el.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await wait(490)};
  const photo=el=>el.locator('.tm-photo-story a').first();
  const focus=el=>el.evaluate(n=>n===document.activeElement);
  try {
    await call(me,'/v1/profiles/demo-companion/follow',{enabled:true},'PUT');
    const landscape=await post('Đi thuyền buổi sớm.',[['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0']]);
    const portrait=await post('Một đĩa bánh cuốn chả mực cho bữa sáng trên đường ra vịnh.',[['m6-cha-muc','Chả mực · Lonnaemmittin163 · CC BY-SA 4.0']],'followers');
    const album=await post('Hai góc vịnh Hạ Long.',[['ha-long','Vịnh · lumoplank · CC0'],['m6-rock','Đảo · Radek Kucharski · CC BY 2.0']]);
    for(let i=1;i<=5;i++)await call(writer,'/v1/community',{operationId:key(),kind:'status',
      body:'Ngày '+i+' ở Hạ Long, cả nhóm đi bộ ra bến tàu.',visibility:'public',placeIds:['ha-long'],mediaIds:[],guideId:null});
    const card=locate(portrait.id);
    const dialog=p.locator('.tm-dialog-post-detail[open]');
    await viewport(1440);await p.goto(home);await card.waitFor();
    for(const [name,item] of [['album',album],['landscape',landscape],['portrait',portrait]]){
      const entry=locate(item.id);
      await center(entry);await photo(entry).locator('img').waitFor();await wait(340);
      if(!before && name==='album'){
        const lead=p.locator('.tm-feed [data-lead-album] > [data-slide-id]:first-child img');
        assert.equal(await lead.count(),1);
        assert.equal(await lead.evaluate(img=>img.closest('[data-feed-id]').dataset.feedId),album.id);
      }
      const sizes=await entry.evaluate(n=>{
        const pic=n.querySelector('.tm-photo-story img'),block=n.querySelector('.tm-photo-story');
        const box=el=>{const r=el.getBoundingClientRect();return [Math.round(r.x),Math.round(r.width),Math.round(r.height)]};
        return {w:pic.naturalWidth,h:pic.naturalHeight,fit:getComputedStyle(pic).objectFit,frame:box(block),header:box(n.querySelector('header')),caption:box(n.querySelector('.tm-post-body')),footer:box(n.querySelector('footer'))};
      });
      await record({id:'TM-009',name,...sizes});assert.equal(sizes.fit,'contain');
      await shot(p,(before?'before-':'')+name);
      if(name==='portrait'){
        assert.ok(Math.abs(sizes.w/sizes.h-9/16)<.01);
        if(!before)assert.ok(Math.abs(sizes.header[1]-sizes.frame[1])<=3 && Math.abs(sizes.caption[0]-sizes.frame[0])<=2);
      }
    }
    for(const how of ['back','escape']){
      await center(card);
      const trigger=photo(card),start=await trigger.boundingBox();
      await trigger.click();await dialog.locator('.tm-detail-photo img').first().waitFor();await wait(320);
      await shot(p,(before?'before-':'')+'viewer');
      await dialog.getByRole('button',{name:'Bài tiếp theo'}).click();
      await p.waitForURL('**/posts/'+landscape.id);await dialog.locator('.tm-detail-photo img').first().waitFor();await wait(250);
      if(how==='back')await p.goBack();else await p.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});await p.waitForURL('**'+home);await wait(680);
      const after=await trigger.boundingBox();const delta=Math.round(after.y-start.y),restored=await focus(trigger);
      await record({id:'TM-011',how,delta,restored,scroll:await p.evaluate(()=>Math.round(scrollY))});
      if(!before)assert.ok(restored && Math.abs(delta)<=3);
    }
    if(before)return;
    await actions({p,record,shot,wait,card,portrait,viewport,center,photo,me});
  }catch(e){await shot(p,'failure');throw e}
}
async function actions({p,record,shot,wait,card,portrait,viewport,center,photo,me}){
  const path='/v1/posts/'+portrait.id;
  const heart=card.locator('.tm-heart');
  const save=card.locator('.tm-save-action');
  const count={heart:0,save:0};
  const jobs=[['heart',path+'/heart',heart],['save','/v1/saved/post/'+portrait.id,save]];
  let fail=false;
  for(const [name,url,button] of jobs){
    await p.route('**'+url,async r=>{
      if(r.request().method()!=='PUT')return r.continue();
      count[name]++;await wait(300);
      return fail?r.fulfill({status:503,json:{code:'authority-unavailable',requestId:'qa-write'}}):r.continue();
    });
    await button.dblclick({delay:25});await wait(840);
    assert.equal(await button.getAttribute('aria-pressed'),'true');assert.equal(count[name],1);
  }
  assert.equal(await heart.innerText(),'1');
  const original=await call(me,path);
  assert.equal(original.visibility,'followers');assert.equal(original.heartCount,1);
  await record({id:'TM-009',doubleTap:{...count},scope:original.visibility,hearts:original.heartCount});
  await viewport(390);await p.reload();await center(card);
  await photo(card).locator('img').waitFor();
  await card.locator('.tm-save-action[aria-pressed=true]').waitFor();
  assert.equal(await heart.innerText(),'1');await shot(p,'phone');
  fail=true;
  await heart.click();await wait(900);assert.equal(await heart.innerText(),'1');
  await save.click();await wait(900);
  const again=await call(me,path);
  assert.equal(again.hearted,true);assert.equal(again.heartCount,1);
  assert.ok(await call(me,'/v1/saved/post/'+portrait.id));
  assert.deepEqual(count,{heart:2,save:2});
  await shot(p,'write-error');
  await record({id:'TM-009',failedRemoval:true,hearts:again.heartCount,persisted:true});
  const pattern='**'+path+'/media/**';
  await p.route(pattern,r=>r.fulfill({status:503,json:{code:'authority-unavailable',requestId:'qa-media'}}));
  await p.reload();await center(card);
  const retry=card.locator('.tm-retry-slide');
  await retry.waitFor({timeout:4500});await center(card);await shot(p,'retry');
  await p.unroute(pattern);await retry.click();await photo(card).locator('img').waitFor();
  assert.ok(await photo(card).evaluate(n=>n===document.activeElement));await wait(330);await record({id:'TM-011',retry:true});await shot(p,'restored');
}
