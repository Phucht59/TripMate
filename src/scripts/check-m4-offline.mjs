import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyOffline({p,f,c,out,login,wait,go,data}){
  const {db}=getFirebaseAdmin();
  const capture=process.argv.includes('--capture');
  const path='/v1/trips/'+f.tripId;
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/today');
  const headers={authorization:(await watch).headers().authorization};
  const read=async(url=path,actor=headers)=>{
    const r=await p.request.get(url,{headers:actor});assert.equal(r.status(),200);return r.json();
  };
  const plan=await read();
  await p.getByText('Tản bộ quanh hồ Xuân Hương',{exact:false}).first().waitFor();
  const sizes=async(tab,prefix)=>{
    for(const width of [1440,1280,768,390,350]){
      await tab.setViewportSize({width,height:width>1000?900:844});await tab.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(340);
      await tab.screenshot({path:out+prefix+'-'+width+'.png'});
      const overflow=await tab.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      data.metrics.push({prefix,width,overflow});assert(overflow<2);
    }
  };
  if(capture){
    await p.context().setOffline(true);await p.locator('.tm-offline').waitFor();
    await sizes(p,'first');return;
  }
  assert(plan.offlineGrant);
  assert(plan.preparation,'Offline receipt checks require personal booking support in the demo');
  const btn=(tab,name)=>tab.getByRole('button',{name,exact:true}).first();
  const download=async tab=>{
    await btn(tab,'Mang theo khi mất mạng').click();
    const form=tab.locator('.tm-road-dialog');
    await form.locator('[name=stop]').first().check();
    const size=form.locator('.tm-road-size');
    const sizeValue=async()=>Number((await size.innerText()).split('·')[1].replace(/[^0-9]/g,''));
    const bytes=await sizeValue();
    await form.locator('[name=notes]').check();
    assert(bytes>0 && await sizeValue()>bytes);
    await form.locator('[name=contact]').fill('Điểm hẹn · Quầy hỗ trợ');
    await btn(form,'Tải điểm đã chọn').click();
    const done=form.getByText('Đã tải.',{exact:false});
    await done.or(form.getByRole('alert')).waitFor({timeout:22000});
    if(!await done.isVisible()){
      console.log(await tab.evaluate(async()=>({worker:(await navigator.serviceWorker.getRegistrations()).map(r=>r.active?.state),caches:await caches.keys()})));
      throw Error(await form.getByRole('alert').textContent());
    }
    await form.getByText('Mở bản đã tải').click();
    await tab.waitForURL('**/road.html');
    await tab.getByText('Tập trung gần bờ hồ',{exact:false}).waitFor();
  };
  const context=p.context(),url='/road.html';
  await p.setViewportSize({width:1440,height:900});
  p.on('console',event=>{if(event.type()==='error' && /certificate|worker|SSL/i.test(event.text()))console.log(event.text().slice(0,180))});
  await verifyReplacement({p,path,btn,out,c});
  await download(p);console.log('downloaded');
  const status=async(text,tab=p)=>tab.locator('.road-state strong').filter({hasText:text}).waitFor();
  await status('Đã đồng bộ');
  assert.match(await p.locator('.road-size').innerText(),/byte/);
  const cache=await p.evaluate(async()=>Promise.all((await caches.keys()).map(async name=>(await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname))));
  assert(cache.flat().every(path=>path==='/road.html'||/^\/assets\/[^/]+\.(js|css)$/.test(path)));
  c.cache=cache.flat().length;
  const text=await p.locator('body').innerText();
  assert(!/Hội An|áo khoác|Cà phê và bánh|quán cà phê/.test(text));assert.match(text,/Quầy hỗ trợ/);
  await context.setOffline(true);
  await p.reload();console.log('network after reload',await p.evaluate(()=>navigator.onLine));
  await p.getByText('Tập trung gần bờ hồ',{exact:false}).waitFor();
  await p.getByText('Mất kết nối',{exact:true}).waitFor();
  const amount=tab=>tab.locator('[name=amount]');
  const add=async(tab,value)=>{
    await amount(tab).fill(value);
    await btn(tab,'Lưu trên máy').click();
    await tab.getByText('Đã lưu trên máy.',{exact:false}).waitFor();
  };
  for(const bad of ['-1','0','','12.00','0.01','1000000001']){
    await amount(p).fill(bad);assert(await btn(p,'Lưu trên máy').isDisabled());
  }
  await add(p,'125.000');console.log('offline expense');
  await status('Đang chờ');
  await sizes(p,'after');
  const reopened=await context.newPage();
  reopened.setDefaultTimeout(15000);
  await p.goto('about:blank');
  await reopened.goto(url);
  await reopened.getByText('Chờ gửi · 1').waitFor();
  await reopened.close();await p.goto(url);
  await p.getByText('Chờ gửi · 1').waitFor();
  c.offline={reload:true,reopen:true,personalOnly:true,validation:true};
  const sent=[];
  await p.route('**'+path+'/expenses',async route=>{
    const request=route.request();
    sent.push(request.postDataJSON());
    const response=await route.fetch();assert.equal(response.status(),200);
    if(sent.length===1)await route.abort();else await route.fulfill({response});
  });
  await context.setOffline(false);
  const send=btn(p,'Gửi vào sổ riêng');
  await send.waitFor();assert.equal(sent.length,0);
  await send.click();await p.getByText('Chưa nhận biên nhận.',{exact:false}).waitFor();
  await p.reload();await send.click();await p.getByText('Đã ghi vào chi phí riêng.').waitFor();
  assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);
  assert.equal(sent[0].originalAmount,125000);
  const list=async()=>read(path+'/expenses?visibility=private');
  assert.equal((await list()).items.filter(e=>e.originalAmount===125000).length,1);
  assert.equal((await read()).trip.revision,plan.trip.revision);
  console.log('lost reply replayed');c.retry={attempts:sent.length,rows:1,unchangedItinerary:true};
  await p.unroute('**'+path+'/expenses');
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const post=async(as,endpoint,body,status)=>{
    const response=await p.request.post(endpoint,{headers:as,data:body});
    assert.equal(response.status(),status,endpoint+' returned '+response.status());return response.json();
  };
  await post(headers,path+'/expenses',{...sent[0],originalAmount:125001},409);
  const [B,V,A2]=await Promise.all([1,2,0].map(login));
  assert.equal((await read(path,V.headers)).offlineGrant,undefined);
  assert(!(await read(path+'/expenses?visibility=private',B.headers)).items.some(i=>i.originalAmount===125000));
  await post(B.headers,path+'/expenses',{...sent[0],operationId:key()},403);
  const prep=path+'/preparation',timing=prep+'?details=yes';
  const zone='Asia/Ho_Chi_Minh',baseRevision=plan.trip.revision;
  const code=key();
  await post(headers,prep,{operationId:key(),version:(await read(timing)).version,baseRevision,action:'save',
    value:{title:'Vé tham quan riêng',kind:'booking',daysBefore:0,cancellation:null,zone:null,code,contact:'',note:'',
      reservation:{kind:'admission',state:'confirmed',manager:'',stopIds:[],zone,
        amounts:{total:81000,currency:'VND',deposit:0,refunded:0,installments:[]}}}},200);
  const book=await read(timing),id=book.items.find(item=>item.code===code).id;
  await post(headers,path+'/expenses',{operationId:key(),independentPrivate:true,baseRevision,visibility:'private',
    currency:'VND',originalAmount:81000,category:'Khác',note:'',splitWith:[],booking:{id,version:book.version}},200);
  const count=async()=>(await list()).items.filter(item=>item.originalAmount===81000).length;
  for(const separate of [false,true]){
    await context.setOffline(true);await add(p,'81000');
    await context.setOffline(false);await send.waitFor();
    const blocked=p.waitForResponse(r=>r.url().endsWith(path+'/expenses') && r.request().method()==='POST');
    await send.click();const result=await blocked;assert.equal(result.status(),409);
    const resolve=btn(p,separate?'Đây là khoản khác, tôi muốn ghi thêm.':'Đã ghi rồi, bỏ khoản chờ này');
    await resolve.waitFor();await status('Cần xử lý');await resolve.scrollIntoViewIfNeeded();
    assert.equal(await count(),1);
    assert(!(await p.locator('body').innerText()).includes(code));
    if(!separate)await p.screenshot({path:out+'booking-review.png'});
    await resolve.click();await p.getByText('Chờ gửi · 0').waitFor();
    await status('Đã đồng bộ');assert.equal(await count(),separate?2:1);
    if(separate){
      await post(headers,path+'/expenses',result.request().postDataJSON(),200);
      assert.equal(await count(),2);
    }
  }
  c.booking={first:409,ignoredRows:1,confirmedRows:2,replay:200,codeVisible:false};
  await context.setOffline(true);await add(p,'53000');
  await context.setOffline(false);await send.waitFor();
  await post(A2.headers,path+'/apply',{operationId:key(),action:'save-stop',stopId:'offline-stop',baseRevision:plan.trip.revision,fields:{
    title:'Đi bộ dọc bờ hồ',date:null,time:null,dayIndex:null,placeId:null,sharedNote:''},privateNote:''},200);
  const conflict=p.waitForResponse(r=>r.url().endsWith(path+'/expenses') && r.request().method()==='POST');
  await send.click();assert.equal((await conflict).status(),409);
  await btn(p,'Xác nhận theo lịch mới').waitFor();
  await status('Cần xử lý');
  await p.screenshot({path:out+'conflict.png'});
  assert(!(await list()).items.some(item=>item.originalAmount===53000));
  await btn(p,'Xác nhận theo lịch mới').click();await p.getByText('Chờ gửi · 0').waitFor();
  assert.equal((await list()).items.filter(item=>item.originalAmount===53000).length,1);
  console.log('revision conflict resolved');c.conflict={stale:409,explicit:true,viewerExcluded:true,wrongActor:403,changedAmount:409};
  const locked=tab=>tab.getByText('Bản tải đã bị khóa.',{exact:false});
  const companion=B.tab;const group=companion.context();
  await companion.goto('/today');await download(companion);
  const access=await read(path,B.headers);
  await group.setOffline(true);await add(companion,'48000');
  const root=db.doc('beta2Trips/'+f.tripId);
  const grant=root.collection('grants').doc('beta2-demo-companion');
  const old=await grant.get();
  await grant.update({state:'REVOKED'});
  const attempts=[];
  companion.on('request',r=>{if(r.url().endsWith(path+'/expenses')&&r.method()==='POST')attempts.push(true)});
  await group.setOffline(false);
  await locked(companion).waitFor();await wait(500);
  assert.equal(attempts.length,0);assert(!/Quầy hỗ trợ|48.000|Xuân Hương/.test(await companion.locator('body').innerText()));
  await companion.screenshot({path:out+'locked.png'});
  await group.setOffline(true);await companion.reload();await locked(companion).waitFor();
  const revoked={...sent[0],operationId:key(),baseRevision:plan.trip.revision+1,originalAmount:48000,offlineGrant:access.offlineGrant};
  await post(B.headers,path+'/expenses',revoked,403);
  await grant.set(old.data());
  await post(B.headers,path+'/expenses',revoked,403);
  await group.setOffline(false);await companion.reload();await locked(companion).waitFor();
  assert(!(await read(path+'/expenses?visibility=private',B.headers)).items.some(i=>i.originalAmount===48000));
  console.log('revocation locked');c.revoke={beforeOnline:true,sends:0,lockedOnReload:true,regrant:403};
  const sibling=await context.newPage();
  await sibling.goto('/settings');
  await btn(sibling,'Đăng xuất').click();
  await p.getByText('Đăng nhập lại để mở bản đã tải.').waitFor();
  assert(!/Xuân Hương|Quầy hỗ trợ/.test(await p.locator('body').innerText()));
  await sibling.goto('/trips');
  await sibling.locator('[name=email]').fill(f.accounts[2]);await sibling.locator('[name=password]').fill(f.password);
  await btn(sibling,'Đăng nhập').click();await sibling.waitForURL('**/trips');
  await p.getByText('Chưa có bản tải cho tài khoản này.',{exact:false}).waitFor();
  assert(!/Xuân Hương|Quầy hỗ trợ/.test(await p.locator('body').innerText()));
  c.logout={locked:true,viewerNoData:true};
  const owner=A2.tab;
  await owner.goto('/today');await download(owner);
  const own=owner.context();
  await own.setOffline(true);
  await owner.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      if(this.name==='packs')throw new DOMException('Browser storage full','QuotaExceededError');
      return put.apply(this,args);
    };
  });
  await amount(owner).fill('20000');await btn(owner,'Lưu trên máy').click();
  await owner.getByText('Không thể lưu trên trình duyệt này.',{exact:false}).waitFor();
  assert.equal(await amount(owner).inputValue(),'20000');
  await owner.reload();await owner.getByText('Chờ gửi · 0').waitFor();
  await add(owner,'27000');
  await owner.clock.setFixedTime(new Date(Date.now()+25*3600000));await owner.reload();
  await owner.getByText('Bản tải đã hết hạn.',{exact:false}).waitFor();
  assert(!(await owner.locator('body').innerText()).includes('Quầy hỗ trợ'));
  await owner.clock.setFixedTime(new Date());await owner.reload();
  await owner.getByText('Bản tải đã hết hạn.',{exact:false}).waitFor();
  assert(!/Quầy hỗ trợ|27.000|Xuân Hương/.test(await owner.locator('body').innerText()));
  await own.setOffline(false);
  await btn(owner,'Xác nhận lại khoản riêng').waitFor();
  assert(!(await list()).items.some(item=>item.originalAmount===27000));
  await btn(owner,'Xóa bản tải').click();await btn(owner,'Xác nhận xóa').click();
  await owner.getByText('Đã xóa bản tải.').waitFor();await owner.reload();await owner.getByText('Chưa có bản tải cho tài khoản này.',{exact:false}).waitFor();
  await owner.clock.setFixedTime(new Date());await own.setOffline(false);
  await owner.goto('/today');
  await btn(owner,'Mang theo khi mất mạng').click();
  const unavailable=owner.locator('.tm-road-dialog');
  await unavailable.locator('[name=stop]').first().check();
  await owner.evaluate(()=>Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('Storage unavailable','SecurityError')}}));
  await btn(unavailable,'Tải điểm đã chọn').click();
  await unavailable.getByText('Không thể lưu trên trình duyệt này.',{exact:false}).waitFor();
  assert(await unavailable.locator('[name=stop]').first().isChecked());
  c.storage={quotaNoFalseSuccess:true,expired:true,rollbackLocked:true,privateExpenseRetained:true,removed:true,unavailable:true};
}

async function verifyReplacement({p,path,btn,out,c}){
  await p.setViewportSize({width:390,height:844});
  const dialog=p.locator('.tm-road-dialog');
  const contact=dialog.locator('[name=contact]');
  const notes=dialog.locator('[name=notes]');
  const submit=btn(dialog,'Tải điểm đã chọn');
  const open=async label=>{
    await btn(p,'Mang theo khi mất mạng').click();
    await dialog.locator('[name=stop]').first().check();
    await notes.check();
    await contact.fill(label);
  };
  const done=dialog.getByText('Đã tải.',{exact:false});
  const close=async()=>{
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
  };
  const probe=async()=>{
    const tab=await p.context().newPage();
    try{
      await tab.goto('/road.html');
      await tab.getByText('Tản bộ quanh hồ Xuân Hương',{exact:false}).first().waitFor();
      const text=await tab.locator('body').innerText();
      return {old:text.includes('Quầy cũ'),submitted:text.includes('Quầy xanh'),
        edited:text.includes('Quầy đỏ'),note:text.includes('Tập trung gần bờ hồ')};
    }finally{await tab.close()}
  };
  await open('Quầy cũ');
  await submit.click();
  await done.waitFor({timeout:22000});
  await close();
  await open('Quầy xanh');
  const report=c.replace={};
  const started=Promise.withResolvers(),release=Promise.withResolvers();
  const intercept=async route=>{
    started.resolve();
    await release.promise;
    await route.continue().catch(()=>{});
  };
  await p.route('**'+path,intercept);
  try{
    const checking=p.waitForRequest(r=>r.url().endsWith(path)&&r.method()==='GET');
    await submit.click();
    await checking;
    await Promise.race([started.promise,p.waitForTimeout(5000).then(()=>{throw Error('Download request not intercepted')})]);
    await p.waitForTimeout(360);
    const stop=btn(dialog,'Hủy tải');
    Object.assign(report,{contactLocked:await contact.isDisabled(),notesLocked:await notes.isDisabled(),
      oldLink:!!await dialog.locator('a[href="/road.html"]').count(),canCancel:await stop.isVisible(),
      status:await dialog.getByRole('status').allTextContents(),premature:await done.isVisible()});
    if(!report.contactLocked)await contact.fill('Quầy đỏ');
    if(!report.notesLocked)await notes.uncheck();
    await p.screenshot({path:out+'replacing.png'});
    if(report.canCancel)await stop.click();
  }finally{
    release.resolve();
    await p.unroute('**'+path,intercept);
  }
  if(!report.canCancel)await done.waitFor();
  await p.waitForTimeout(400);
  report.stored=await probe();
  assert(report.contactLocked&&report.notesLocked&&!report.oldLink&&report.canCancel&&!report.premature,JSON.stringify(report));
  assert(report.status.some(s=>s.includes('Đang kiểm tra quyền')));
  assert.deepEqual(report.stored,{old:true,submitted:false,edited:false,note:true});
  assert.equal(await contact.inputValue(),'Quầy xanh');
  assert(await notes.isChecked());
  assert(await submit.evaluate(n=>document.activeElement===n));
  const fail=route=>route.fulfill({status:503,json:{code:'authority-unavailable'}});
  await p.route('**'+path,fail,{times:1});
  await submit.click();
  await dialog.getByRole('alert').waitFor();
  await p.screenshot({path:out+'replace-failed.png'});
  report.failed=await probe();
  assert.deepEqual(report.failed,report.stored);
  assert.equal(await contact.inputValue(),'Quầy xanh');
  assert(await notes.isChecked());
  await contact.fill('Quầy đỏ');
  await notes.uncheck();
  await submit.click();
  await done.waitFor();
  report.retry=await probe();
  assert.deepEqual(report.retry,{old:false,submitted:false,edited:true,note:false});
  await close();
  await p.setViewportSize({width:1440,height:900});
}
