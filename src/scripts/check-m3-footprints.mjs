import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyFootprints({p,f,c,out,login,wait,go,data}){
  const map='/profile?tab=map',url='/v1/footprints',visits=url+'/visits',capture=process.argv.includes('--capture');
  const btn=(name,view=p)=>view.getByRole('button',{name,exact:true}).first();
  const snaps=async prefix=>{
    for(const width of [1440,1280,768,390,350]){
      await p.setViewportSize({width,height:width>1000?900:844});await p.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(300);
      await p.locator('.tm-profile-tabs').evaluate(e=>e.scrollIntoView({block:'start'}));await wait(350);
      await p.screenshot({path:out+prefix+'-'+width+'.png'});
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      data.metrics.push({width,overflow});assert(overflow<2);
    }
  };
  const watching=p.waitForRequest(r=>r.url().endsWith('/v1/account')&&!!r.headers().authorization);
  await go(map);
  const owner={authorization:(await watching).headers().authorization};
  if(capture){
    await p.locator('.tm-footprint-map').waitFor();
    await snaps('first');return;
  }
  await p.locator('.tm-atlas-profile').waitFor();await snaps('after');
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const get=async(path,headers=owner,code=200)=>{
    const r=await p.request.get(path,{headers});
    assert.equal(r.status(),code,'GET '+path+' got '+r.status());return r.json();
  };
  const send=async(body,headers=owner,code=200)=>{
    const r=await p.request.post(url,{headers,data:body});
    if(code)assert.equal(r.status(),code,'POST '+body.action+' got '+r.status());return r.status();
  };
  const region=p.locator('.tm-atlas-profile');
  const counts=async()=>region.locator('.tm-atlas-stats b').allTextContents();
  const history=async(headers=owner)=>(await get(visits,headers)).items;
  const original=await history(),one=original.find(v=>v.placeId==='da-lat');
  assert(one);assert.equal(original.length,3);assert.deepEqual(await counts(),['3','3','1']);
  for(const part of ['tripId','mediaIds','note','stopId','visitedAt',f.tripId])assert(!JSON.stringify(original).includes(part));
  const album=(await get('/v1/memories')).items;
  const member=await login(1),parallel=await login(0);
  const handle=(await get('/v1/account')).profile.handle;
  const {tab,headers}=member;
  const profile='/v1/profiles/'+handle;
  const external='/u/'+handle+'?tab=map';
  const guest=await p.context().browser().newContext({baseURL:new URL(p.url()).origin,ignoreHTTPSErrors:true});
  const outsider=await guest.newPage();
  for(const page of [tab,outsider]){
    let leaks=0;
    page.on('request',req=>{if(req.url().includes(url))leaks++});
    await page.goto(external);
    await page.locator('.tm-profile-tabs').waitFor();
    assert.equal(await btn('Bản đồ dấu chân',page).count(),0);
    assert.equal(await page.locator('.tm-atlas-profile').count(),0);assert.equal(leaks,0);
  }
  assert.equal((await guest.request.get(visits)).status(),401);
  await guest.close();
  assert.equal((await history(headers)).length,0);
  const hide={action:'hide',id:one.id,expected:one.version,hidden:true,operationId:key()};
  await send(hide,headers,404);
  await send({...hide,uid:'beta2-demo-owner'},owner,422);
  await send({action:'edit',operationId:key(),id:one.id,expected:one.version,day:'2099-01-01',placeId:'ha-long'},owner,422);
  const switchTo=async name=>{await btn(name,region).click();await region.locator('.tm-atlas-stats').waitFor()};
  const post=async action=>{
    const pending=p.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
    await action();assert.equal((await pending).status(),200);await wait(550);
  };
  for(const name of ['Sắp đến','Muốn đến','Muốn quay lại','Yêu thích']){
    await switchTo(name);assert.deepEqual(await counts(),['0','0','0']);
    await region.locator('select[name=place]').selectOption('hoi-an');
    await post(()=>btn('Thêm vào bản đồ',region).click());
    assert.deepEqual(await counts(),['1','1','1']);
  }
  await region.locator('select[name=place]').selectOption('son-tra');
  await post(()=>btn('Thêm vào bản đồ',region).click());assert.deepEqual(await counts(),['2','1','1']);
  await p.reload();await region.locator('.tm-atlas-entry').first().waitFor();
  await switchTo('Sắp đến');assert.deepEqual(await counts(),['1','1','1']);
  await btn('Nhóm hiển thị',region).click();
  await post(()=>p.getByRole('checkbox',{name:'Sắp đến'}).click());
  assert.equal(await p.getByRole('checkbox',{name:'Sắp đến'}).isChecked(),false);
  await p.screenshot({path:out+'visibility.png'});
  await p.keyboard.press('Escape');assert.equal(await btn('Sắp đến',region).count(),0);
  await switchTo('Đã đến');await region.locator('.tm-atlas-places button').filter({hasText:'Hồ Xuân Hương'}).click();
  await btn('Sửa dấu ghé',region).click();
  await p.locator('dialog select[name=place]').selectOption('ha-long');
  await p.locator('dialog input[name=day]').fill('2025-12-20');
  await p.locator('dialog input[name=abroad]').check();
  await post(()=>btn('Lưu dấu ghé').click());
  const marker=region.getByText('Lần đầu đi nước ngoài đã xác nhận · 20/12/2025');
  await marker.waitFor();await marker.scrollIntoViewIfNeeded();await wait(400);
  await p.screenshot({path:out+'first-abroad.png'});
  assert((await history()).find(row=>row.id===one.id).abroad);
  assert.deepEqual(await counts(),['2','2','1']);
  const row=region.locator('.tm-atlas-entry').filter({hasText:'20/12/2025'});
  await post(()=>btn('Ẩn',row).click());
  assert.equal(await marker.count(),0);
  await btn('Xem dấu ghé đã ẩn').click();
  await post(()=>btn('Hiện lại',row).click());
  await marker.waitFor();
  await btn('Xóa dấu ghé',row).click();
  await post(()=>btn('Xóa dấu ghé',p.locator('dialog')).click());
  assert.equal(await marker.count(),0);
  assert.equal((await history()).length,2);
  assert.deepEqual((await get('/v1/memories')).items,album);
  assert.deepEqual((await get(url,headers)).lists.upcoming,[]);
  assert.deepEqual((await get(url)).lists.upcoming,['hoi-an']);
  assert.deepEqual((await get(url)).hidden,['upcoming']);
  const shared=await get(profile,headers);
  for(const field of ['mapVisits','upcoming','favorite','lists','tripKey'])assert(!Object.hasOwn(shared,field));
  const target=(await history())[0];
  const change={...hide,id:target.id,expected:target.version,operationId:key()};
  const edit={action:'edit',operationId:key(),id:target.id,expected:target.version,placeId:'hoa-lo',day:'2026-12-01'};
  const race=await Promise.all([send(change,owner,0),send(edit,parallel.headers,0)]);
  assert.deepEqual([...race].sort(),[200,409]);await send(race[0]===200?change:edit);
  // Only a synthetic, dedicated emulator account. A grant can be revoked
  // between pages or while the private view is disconnected.
  const comp='beta2-demo-companion';
  const batch=db.batch();
  for(let i=0;i<21;i++)batch.create(db.doc('beta2Accounts/'+comp+'/memories/series-'+String(i).padStart(2,'0')),{
    tripId:f.tripId,stopId:'test-'+i,placeId:i===20?'hoang-sa-manual':'da-lat',
    title:'Test',visitedAt:Date.parse('2026-12-01T04:00:00Z')+i,note:'PRIVATE TEXT',mediaIds:[],
  });
  await batch.commit();
  const first=await get(visits,headers);assert.equal(first.items.length,20);assert(first.nextCursor);
  const rest=visits+'?cursor='+first.nextCursor;
  const last=await get(rest,headers);assert.equal(last.items.length,1);
  assert.equal(last.items[0].placeId,null);assert.equal(last.nextCursor,null);
  assert(!JSON.stringify(last).includes('PRIVATE TEXT'));
  await tab.goto(map);await tab.locator('.tm-atlas-entry').first().waitFor();
  assert.deepEqual(await tab.locator('.tm-atlas-stats b').allTextContents(),['1','1','1']);
  assert.equal(await tab.locator('.tm-atlas-first').count(),0);
  await btn('Tải thêm',tab.locator('.tm-atlas-profile')).click();
  await tab.locator('.tm-atlas-first').waitFor();
  await tab.getByText('Chưa gắn địa điểm chuẩn',{exact:true}).waitFor();
  await tab.context().setOffline(true);
  await tab.locator('.tm-atlas-profile').waitFor({state:'hidden'});
  const grant=db.doc('beta2Trips/'+f.tripId+'/grants/'+comp);
  await grant.update({role:'VIEWER'});
  assert.equal((await get(rest,headers)).items.length,0);
  await send({...hide,id:first.items[0].id,expected:first.items[0].version,operationId:key()},headers,404);
  await tab.context().setOffline(false);
  await tab.locator('.tm-atlas-stats').waitFor();
  assert.deepEqual(await tab.locator('.tm-atlas-stats b').allTextContents(),['0','0','0']);
  assert.equal(await tab.locator('.tm-atlas-entry').count(),0);
  await grant.update({role:'COMPANION'});
  assert.equal((await history(headers)).length,20);
  const block=db.doc('beta2Accounts/beta2-demo-owner/blocks/beta2-demo-companion');
  await block.set({createdAt:Date.now()});await get(profile,headers,404);
  await send(change,headers,404);
  assert.equal((await history(headers)).length,0);
  c.footprints={abroadOptIn:true,hiddenMilestoneRemoved:true,partialPageNoFirst:true,pages:[20,1],unknownOmitted:true,viewerOfflineRevocation:true,initial:[3,3,1],sameProvince:[2,1,1],countsAfterEditedRepeat:[2,2,1],albumUnchanged:true,otherAccount:404,guest:401,blocked:404,race,replay:true,hiddenList:true};
}
