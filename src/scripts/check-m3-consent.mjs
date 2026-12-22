import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
export async function verifyConsent({p,c,out,f,baseURL,login,wait,go,data}){
  // Keep all storage calls in memory. The browser PUT never leaves interception,
  // and API reads still validate the uploaded WebP against the reservation.
  const {generateKeyPairSync}=await import('node:crypto');
  const {privateKey}=generateKeyPairSync('ed25519');
  process.env.TRIPMATE_MEDIA_SIGNING_KEY=privateKey.export({type:'pkcs8',format:'der'}).toString('base64');
  const bytes=new Map(),origin='https://tripmate-demo-media.invalid',localFetch=globalThis.fetch;
  let uploads=0,deletes=0,intercept;
  globalThis.fetch=(input,opts)=>{
    const url=new URL(input instanceof Request?input.url:input);
    if(url.origin!==origin)return localFetch(input,opts);
    const id=opts.headers['x-tm-id'];
    if(!/^[a-f0-9]{32}$/.test(id))return localFetch(input,opts);
    if(opts.method==='POST')return Promise.resolve(Response.json({url:origin+'/?token=demo'}));
    if(opts.method==='DELETE'){bytes.delete(id);deletes++;return Promise.resolve(new Response(null,{status:200}))}
    if(intercept){
      const gate=intercept;intercept=undefined;
      return gate().then(()=>globalThis.fetch(input,opts));
    }
    const image=bytes.get(id);
    return Promise.resolve(image?new Response(image,{headers:{'content-length':String(image.length),'content-type':'image/webp'}}):new Response(null,{status:404}));
  };
  const path='/trips/'+f.tripId,trip='/v1'+path,memories='/v1/memories';
  const watching=p.waitForRequest(r=>r.url().includes(trip)&&!!r.headers().authorization);
  await go(path+'/memories');
  const owner={authorization:(await watching).headers().authorization};
  const {tab,headers}=await login(1);
  await tab.context().route(origin+'/**',route=>{
    const req=route.request(),id=new URL(req.url()).pathname.split('/').pop().split('.')[0];
    if(req.method()!=='PUT'||!/^[a-f0-9]{32}$/.test(id))return route.abort();
    uploads++;bytes.set(id,req.postDataBuffer());
    if(uploads===1)return route.abort('failed');
    return route.fulfill({status:200,headers:{'access-control-allow-origin':baseURL}});
  });
  const call=async(url,code=200,body,method=body?'POST':'GET',as=headers)=>{
    const res=await p.request.fetch(url,{headers:as,method,data:body});
    assert.equal(res.status(),code,method+' '+url+' had '+res.status());
    return res;
  };
  const mine=async url=>(await call(url)).json();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const plan=await mine(trip),stop=plan.activities.find(row=>row.placeId==='da-lat');
  assert.ok(stop);assert.ok(plan.activities.length>1);
  assert.equal((await mine(memories)).items.length,0);
  await tab.goto(path+'/memories');
  const button=(page,name)=>page.getByRole('button',{name,exact:true}).first();
  await button(tab,'Bản đồ dấu chân').click();
  await tab.getByText('Đánh dấu Đã ghé trong Hôm nay',{exact:false}).first().waitFor();
  assert.equal(await tab.locator('.tm-footprint-map').count(),0);
  const checkin={action:'check-in',baseRevision:plan.trip.revision,operationId:key(),stopId:stop.id,confirmedEarly:true};
  await call(trip+'/apply',200,checkin);await call(trip+'/apply',200,checkin);
  const entries=(await mine(memories)).items;
  assert.equal(entries.length,1);assert.equal(entries[0].role,'COMPANION');
  const entry=memories+'/'+entries[0].id;
  const edit=page=>button(page,'Thêm ảnh hoặc ghi chú').click();
  const save=page=>button(page,'Lưu kỷ niệm').click();
  const note='Hẹn quay lại hồ vào sáng sớm.';
  await tab.reload();await edit(tab);
  await tab.getByLabel('Ghi chú riêng').fill(note);
  const recap=process.argv.includes('--recap');
  const testDuplicate=!recap && !process.argv.includes('--capture');
  const files=['apps/web/public/assets/catalog/da-lat.webp','apps/web/public/assets/catalog/hoi-an-evening.webp'];
  await tab.locator('dialog[open] input[type=file]').setInputFiles(testDuplicate?[...files,files[0]]:files);
  await save(tab);
  await tab.locator('dialog[open] [role=alert]').waitFor();
  await tab.getByText('Tải chưa xong',{exact:true}).waitFor();
  await tab.screenshot({path:out+'interrupted.png'});
  assert.equal((await mine(entry)).mediaIds.length,0);assert.equal(uploads,1);
  if(testDuplicate){
    await save(tab);
    await tab.getByText(/Ảnh đã chọn hai lần/).waitFor();
    assert.equal(uploads,2);
    assert.equal((await mine(entry)).mediaIds.length,0);
    await tab.screenshot({path:out+'duplicate.png'});
    await button(tab,'Bỏ ảnh 3').click();
    c.upload={interrupted:true,resume:true,identicalFiles:2,distinctUploads:2,privateUntilSaved:true};
  }
  await save(tab);await tab.locator('.tm-memory-open img').nth(1).waitFor();
  assert.equal(uploads,2);assert.equal(bytes.size,2);
  const live=await mine(entry),[first,second]=live.mediaIds;
  assert.equal(live.note,note);assert.equal(live.mediaIds.length,2);
  const photo=entry+'/media/'+first;
  await call(photo);await call(photo,404,undefined,'GET',owner);
  assert.ok(!(await (await call(memories,200,undefined,'GET',owner)).text()).includes(note));
  await call(entry,422,{baseRevision:live.revision,mediaIds:[second],note,detach:[second]},'PUT');
  await tab.reload();await tab.locator('.tm-memory-open img').nth(1).waitFor();
  await tab.screenshot({path:out+'private.png'});
  const capture=process.argv.includes('--capture');
  const snaps=async(page,prefix)=>{
    for(const width of [1440,1280,768,390,350]){
      await page.setViewportSize({width,height:width>1000?900:844});await page.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(300);
      await page.screenshot({path:out+prefix+'-'+width+'.png'});
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      data.metrics.push({width,overflow});assert(overflow<2);
    }
  };
  if(capture && !recap){
    await snaps(tab,'first');
    const {writeFile}=await import('node:fs/promises');
    await writeFile(out+'before.json',JSON.stringify({controls:await button(tab,'Quyền chia sẻ ảnh').count(),...data},null,2));return;
  }
  const {db}=getFirebaseAdmin();
  const sharing=entry+'/sharing',album=trip+'/album';
  const {headers:viewer}=await login(2);
  const memberId='beta2-demo-companion';
  const permissions=()=>mine(sharing);
  const gallery=async(as=owner)=>(await call(album,200,undefined,'GET',as)).json();
  const image=row=>album+'/'+row.id+'/'+row.version;
  const authorize=(row,audience='group',showDay=false)=>({...row,audience,showDay,operationId:key(),revision:live.revision});
  const change=(payload,status=200)=>call(sharing,status,payload,'PUT');
  assert.equal((await gallery()).items.length,0);
  // A memory ID is the trip/stop pair. The fixture owner has their own
  // check-in at that very stop, so their own sharing list must be isolated.
  const parallel=await (await call(sharing,200,undefined,'GET',owner)).json();
  for(const id of [first,second])assert(!JSON.stringify(parallel).includes(id));
  await call(album,404,undefined,'GET',viewer);
  const initial=await permissions();
  assert.deepEqual(initial.items.map(i=>i.audience),['private','private']);
  await call(sharing,404,authorize(initial.items[0]),'PUT',owner);
  if(recap){
    const {verifyRecap}=await import('./check-m3-recap.mjs');
    return verifyRecap({db,p,c,out,f,wait,go,login,capture,tab,owner,viewer,headers,trip,path,call,album,button,snaps,key,change,permissions,authorize,initial,gallery,first,second,stop,note});
  }
  await snaps(tab,'after');
  await button(tab,'Quyền chia sẻ ảnh').click();
  const dialog=tab.locator('dialog[open]');
  await dialog.locator('[value=group]').check();
  await tab.screenshot({path:out+'group-choice.png'});
  await button(tab,'Chỉ chia sẻ với nhóm').click();
  await dialog.getByText('Đã cập nhật quyền ảnh.').waitFor();
  const group=(await gallery()).items;
  assert.equal(group.length,1);
  assert.equal(group[0].day,undefined);assert(!group[0].canRecap);
  for(const privateField of [first,second,live.id,stop.id,note,live.visitedAt,memberId])assert(!JSON.stringify(group).includes(String(privateField)));
  await call(image(group[0]),200,undefined,'GET',owner);
  await call(image(group[0]),404,undefined,'GET',viewer);
  await change(authorize(initial.items[0],'recap'),409);
  await p.reload();await button(p,'Album nhóm').click();await p.locator('.tm-group-pictures img').waitFor();
  await snaps(p,'shared');
  const fresh=p.waitForResponse(r=>r.url().includes('/album/') && r.url().includes('view=full'));
  await p.locator('.tm-group-pictures .tm-memory-open').click();
  assert.equal((await fresh).status(),200);await p.keyboard.press('Escape');
  await dialog.locator('[value=recap]').check();
  await dialog.locator('[name=showDay]').check();
  await wait(300);await tab.screenshot({path:out+'recap-choice.png'});
  await button(tab,'Cho phép dùng trong tổng kết').click();
  await dialog.getByText(/Hiện tại · Nhóm và tổng kết/).waitFor();
  const next=(await gallery()).items[0];
  assert(next.canRecap);assert.equal(next.day,initial.day);
  await call(image(group[0]),404,undefined,'GET',owner);
  const revoke=authorize((await permissions()).items[0],'private');
  let release,started;
  const pending=new Promise(done=>{release=done;});
  const observed=new Promise(done=>{started=done;});
  intercept=()=>{started();return pending;};
  const download=call(image(next),404,undefined,'GET',owner);
  await Promise.race([observed,wait(5000).then(()=>{throw new Error('Image gate not reached');})]);
  await change(revoke);release();await download;await change(revoke);
  assert.deepEqual((await gallery()).items,[]);
  await button(p,'Làm mới').click();await p.getByText(/Chưa có ảnh nhóm/).waitFor();
  assert.equal(await p.locator('.tm-group-pictures img').count(),0);
  await p.screenshot({path:out+'revoked.png'});
  await call(photo);
  c.rights={privateByDefault:2,sameStopSeparate:true,ownerCannotManage:true,freshOpen:true,viewer:404,groupOnly:1,ownOnly:1,stale:409,canRecap:next.canRecap,dayOptIn:true,oldURL:404,withdrawDuringLoad:404,privateKept:true};
  const allow=authorize((await permissions()).items[0],'recap');
  await change(allow);await change(allow);
  const link=(await gallery()).items[0];
  const block=db.doc('beta2Accounts/'+memberId+'/blocks/beta2-demo-owner');
  await block.set({createdAt:Date.now()});
  assert.deepEqual((await gallery()).items,[]);
  await call(image(link),404,undefined,'GET',owner);
  await block.delete();
  const grant=db.doc('beta2Trips/'+f.tripId+'/grants/'+memberId);
  const original=(await grant.get()).data();
  await grant.update({role:'VIEWER'});
  assert.deepEqual((await gallery()).items,[]);
  await call(image(link),404,undefined,'GET',headers);
  await grant.update({state:'LEFT'});
  assert.deepEqual((await gallery()).items,[]);
  await call(image(link),404,undefined,'GET',owner);
  await grant.set(original);
  assert.deepEqual((await gallery()).items,[]);
  await change(allow);assert.deepEqual((await gallery()).items,[]);
  const [left,right]=['group','recap'].map(audience=>authorize(initial.items[0],audience));
  const again=(await permissions()).items[0];
  const results=await Promise.all([left,right].map(body=>p.request.put(sharing,{headers,data:{...body,mediaId:first,version:again.version}})));
  assert.deepEqual(results.map(r=>r.status()).sort(),[200,409]);
  const renewed=(await gallery()).items[0];
  process.env.TRIPMATE_GROUP_ALBUM='off';
  try{await call(album,404,undefined,'GET',owner);await call(image(renewed),404,undefined,'GET',owner);await call(photo);}
  finally{process.env.TRIPMATE_GROUP_ALBUM='on';}
  await call(entry,200,{baseRevision:live.revision,note,mediaIds:[second],detach:[first]},'PUT');
  await call(image(renewed),404,undefined,'GET',owner);
  assert.deepEqual((await gallery()).items,[]);
  c.membership={viewerDowngrade:404,blocked:404,left:404,rejoinPrivate:true,oldReplayNoRestore:true,race:[200,409],disabled:404,detached:404};
}
