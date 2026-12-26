import assert from 'node:assert/strict';

export function observeJourney(p,api){
  // Correlate retries with the original write without logging IDs, query strings or payloads.
  const started=Date.now(), inflight=new WeakMap(), aliases=new Map();
  const alias=id=>{
    if(!aliases.has(id))aliases.set(id,aliases.size+1);
    return aliases.get(id);
  };
  let phase='start';
  p.on('request',request=>{
    if(!request.url().startsWith(api+'/v1/'))return;
    const [, , resource, id, child]=new URL(request.url()).pathname.split('/');
    const kind=['posts','trips','stories','operations','media','guides','community','places'].includes(resource)?resource:'other';
    const part=['media','photo','expenses','review','heart','mutations','activities','apply'].includes(child)?child:'';
    let operation=kind==='operations'?id:undefined;
    if(['POST','PUT','PATCH'].includes(request.method()) && request.headers()['content-type']?.includes('application/json')){
      operation=request.postDataJSON()?.operationId;
    }
    const event={at:Date.now()-started,phase,method:request.method(),kind,part,
      ref:id?alias(id):undefined,op:operation?alias(operation):undefined};
    inflight.set(request,event);
  });
  p.on('requestfailed',request=>{
    const event=inflight.get(request);
    if(event?.op)console.log('JourneyHTTP',JSON.stringify({...event,end:Date.now()-started,status:'interrupted'}));
  });
  p.on('response',r=>{
    const event=inflight.get(r.request());
    if(event && (r.status()>=400 || event.op || event.part==='media')){
      console.log('JourneyHTTP',JSON.stringify({...event,end:Date.now()-started,atResponse:phase,status:r.status()}));
    }
  });
  return {
    enter(name){phase=name;},
    deleting(id){
      console.log('JourneyHTTP',JSON.stringify({phase,at:Date.now()-started,method:'DELETE',kind:'posts',ref:alias(id)}));
    }
  };
}

export async function exercise({page:p,api,call,track,uid,identity}) {
  assert.equal(api,'https://tripmate-stg-api-518b6.vercel.app');
  const assets = new Set(), photos = [], stories = [];
  const button = name => p.getByRole('button',{name,exact:true});
  const trace=observeJourney(p,api);
  const shot = async name => {
    trace.enter(name);
    await p.waitForLoadState('networkidle');
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({animations:'disabled',path:'.local/launch/ui-'+name+'.png'});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
  };
  p.setDefaultTimeout(30000);
  p.on('console',m=>{if(/content security policy|Refused to compile/i.test(m.text()))console.log('CSP',m.text().split(' ').slice(0,5).join(' '))});
  p.on('response',async r=>{
    if(r.url()===api+'/v1/media/upload-intent' && r.request().method()==='POST' && r.ok()){
      const id=(await r.json()).id;
      if(!assets.has(id))assets.add(track('beta2Media',id,uid,'uid'));
    }
  });
  async function created(path,click,collection,field='ownerUid'){
    const [r]=await Promise.all([p.waitForResponse(r=>r.url()===api+path&&r.request().method()==='POST',{timeout:90000}), click()]);
    const data=await r.json();
    if(!r.ok())throw Error(path+' '+r.status()+' '+data.code);
    return track(collection,data.id,uid,field);
  }
  const files=['hoi-an-evening','da-lat','ha-long'].map(id=>'apps/web/public/assets/catalog/'+id+'.webp');
  try{
    if (!process.argv.includes('--planner-only')) {
    await shot('community');
    await p.locator('.tm-composer-trigger button').first().click();
    await p.locator('.tm-composer-form textarea').fill('Bản nháp');
    await button('Đóng').click();
    await button('Viết tiếp').waitFor();
    await shot('discard');
    await button('Đóng').click();
    await p.locator('dialog').waitFor({state:'hidden'});
    await button('Viết tiếp bản nháp').click();
    await button('Đóng').click();
    await button('Bỏ bản nháp').click();
    await p.locator('dialog').waitFor({state:'hidden'});
    console.log('PASS dismiss, resume, discard');
    await button('Chia sẻ ảnh').click();
    await p.locator('.tm-composer-author summary').click();
    await button('Chỉ mình tôi').click();
    await p.locator('.tm-roll input').setInputFiles(files);
    await button('Địa điểm').click();
    await p.locator('.tm-location-field input').fill('Chợ đêm Sơn Trà');
    await p.locator('.tm-location-field input').blur();
    await shot('compose');
    await button('Lưu nháp').click();
    await p.locator('dialog').waitFor({state:'hidden'});
    await p.reload();
    await button('Viết tiếp bản nháp').click();
    await p.locator('.tm-roll img').nth(2).waitFor();
    assert.equal(await p.locator('.tm-location-field input').inputValue(),'Chợ đêm Sơn Trà');
    assert.match(await p.locator('.tm-composer-author summary').innerText(),/Chỉ mình tôi/);
    await shot('photo-resume');
    console.log('PASS three photos, custom place and visibility restored after reload');
    const post=await created('/v1/community',()=>button('Đăng bài').click(),'beta2Posts','uid');
    photos.push(post);
    await p.locator('.tm-outbox a[href="/posts/'+post+'"]').click();
    await p.waitForURL('**/posts/'+post);
    await p.locator('.tm-detail-photo img').first().waitFor();
    const detail=await call('/v1/posts/'+post);
    assert.equal(detail.location,'Chợ đêm Sơn Trà');
    assert.equal(detail.mediaIds.length,3);
    assert.equal(detail.visibility,'private');
    await shot('photos');
    console.log('PASS private photo-only post, 3 uploads, custom place');
    await p.goto('/community');
    await button('Tạo Story').click();
    await p.locator('.tm-story-preview input').setInputFiles(files[0]);
    await p.getByLabel('Chú thích').fill('Staging QA');
    await shot('story-compose');
    const story=await created('/v1/stories',()=>button('Đăng Story').click(),'beta2Stories','uid');
    stories.push(story);
    await p.locator('.tm-story-chip').filter({hasText:'Staging QA'}).first().click();
    await p.locator('.tm-story-frame img').waitFor();
    await shot('story');
    await button('Tùy chọn tin').click();
    await button('Xóa tin').click();
    await button('Xác nhận xóa tin').click();
    await p.locator('dialog').waitFor({state:'hidden'});
    await call('/v1/stories/'+story+'/photo',undefined,404);
    console.log('PASS story publish, view and withdraw');
    }
    await p.waitForLoadState('networkidle');
    trace.enter('review');
    await p.goto('/places/hoi-an');
    await button('Đánh giá').click();
    await p.locator('.tm-rating label').nth(3).click();
    assert(await p.locator('.tm-rating input[value="4"]').isChecked());
    await p.locator('textarea[name=text]').fill('Staging QA');
    await shot('rating');
    identity.review=true;
    const [review]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/review')&&r.request().method()==='PUT'),button('Gửi đánh giá').click()]);
    assert(review.ok());
    await p.waitForLoadState('networkidle');
    await button('Thêm vào chuyến đi').click();
    await p.waitForLoadState('networkidle');
    await p.getByText('Tạo chuyến đi với địa điểm này').click();
    await p.locator('input[name=startDate]').fill('2027-02-10');
    await p.locator('input[name=endDate]').fill('2027-02-14');
    await shot('create');
    const id=await created('/v1/trips',()=>button('Tạo chuyến đi').click(),'beta2Trips');
    const path='/v1/trips/'+id;
    await p.waitForURL('**/trips/'+id+'/planner');
    await button('Thêm hoạt động').click();
    await p.getByPlaceholder('Ví dụ, ăn sáng').fill('Gặp nhóm');
    await p.locator('dialog input[type=time]').fill('08:30');
    await p.getByPlaceholder('Tên hoặc địa chỉ').fill('12 Trần Phú');
    await shot('editor');
    await button('Thêm vào lịch').click();
    await p.locator('.tm-plan-timeline').getByText('Gặp nhóm').waitFor();
    await shot('planner');
    const plan=await call(path);
    assert(plan.activities.some(stop=>stop.location==='12 Trần Phú'&&stop.time==='08:30'));
    assert(plan.activities.some(stop=>stop.placeId==='hoi-an'));
    if (photos.length) {
      // The document can already be networkidle when the SPA mounts the planner.
      // Verify each secondary read finishes before replacing the document.
      async function openPlan(action) {
        const paths=['/places','/expenses/overview','/private','/suggestions'];
        const [result]=await Promise.all([
          action(),
          ...paths.map(async suffix=>{
            const r=await p.waitForResponse(r=>r.request().method()==='GET' &&
              r.url().startsWith(api+'/v1/') && new URL(r.url()).pathname.endsWith(suffix));
            assert.equal(r.status(),200,suffix);
            await r.json();
          })
        ]);
        return result;
      }
      await p.goto('/profile');
      const link=p.locator('.tm-profile-story[href="/posts/'+photos[0]+'"]');
      await link.locator('img').waitFor();
      await shot('photo-journal');
      await link.click();
      const pin=p.locator('.tm-dialog-post-detail button.tm-location');
      await pin.click();
      const sheet=p.locator('dialog').filter({hasText:'Tạo chuyến đi với địa điểm này'}).last();
      await sheet.locator('select').waitFor();
      assert.equal(await sheet.locator('select').inputValue(),id);
      assert.equal(new URL(await sheet.getByRole('link',{name:'Bản đồ'}).getAttribute('href')).searchParams.get('query'),'Chợ đêm Sơn Trà');
      await sheet.locator('input[type=date]').fill('2027-02-11');
      await sheet.locator('input[type=time]').fill('19:30');
      await shot('photo-to-trip');
      await openPlan(()=>sheet.getByRole('button',{name:'Thêm vào lịch',exact:true}).click());
      await p.waitForURL('**/trips/'+id+'/planner?stop=*');
      const planned=p.locator('.tm-plan-timeline .tm-plan-row').filter({hasText:'Chợ đêm Sơn Trà'});
      await planned.getByText('19:30').waitFor();
      await p.waitForLoadState('networkidle');
      await openPlan(()=>p.reload());
      await planned.getByText('19:30').waitFor();
      await shot('photo-day-two');
      const picked=(await call(path)).activities.filter(stop=>stop.location==='Chợ đêm Sơn Trà');
      assert.equal(picked.length,1);
      assert.equal(picked[0].date,'2027-02-11');
      assert.equal(picked[0].time,'19:30');
      assert.equal(picked[0].placeId,null);
      assert(!picked[0].mediaIds && !picked[0].postId);
      await p.goto('/posts/'+photos[0]);
      await pin.click();
      await p.getByText('Tạo chuyến đi với địa điểm này').last().click();
      assert.equal(await p.locator('input[name=destination]').inputValue(),'Chợ đêm Sơn Trà');
      await p.locator('input[name=destination]').fill('Đà Nẵng');
      await p.getByLabel('Chưa chốt ngày').check();
      await shot('photo-new-trip');
      const next=await openPlan(()=>created('/v1/trips',()=>button('Tạo chuyến đi').click(),'beta2Trips'));
      await p.waitForURL('**/trips/'+next+'/planner');
      await planned.waitFor();
      await p.waitForLoadState('networkidle');
      await openPlan(()=>p.reload());
      await planned.waitFor();
      const imported=await call('/v1/trips/'+next);
      assert.equal(imported.activities.length,1);
      assert.equal(imported.activities[0].location,'Chợ đêm Sơn Trà');
      assert.equal(imported.activities[0].dayIndex,1);
      assert.equal(imported.trip.destination,'Đà Nẵng');
      await p.locator('.tm-plan-timeline').getByText('Chợ đêm Sơn Trà').first().waitFor();
      await shot('photo-day-one');
      console.log('PASS profile journal to private post, named stop to dated plan and new undated trip');
    }
    await p.goto('/trips/'+id+'/expenses');
    await button('Đặt ngân sách').waitFor();
    await shot('expenses');
    await button('Ghi nhanh chi phí').click();
    await p.locator('.tm-dialog-expense input[inputmode=numeric]').fill('145000');
    await shot('expense-form');
    const [saved]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/expenses')&&r.request().method()==='POST'),button('Lưu khoản chi').click()]);
    assert(saved.ok());
    await p.locator('.tm-expense-row').first().waitFor();
    await button('Đặt ngân sách').waitFor();
    await shot('ledger');
    assert.equal((await call(path+'/expenses/overview')).actual.VND,145000);
    await p.goto('/today');
    await p.getByText('Gặp nhóm').first().waitFor();
    await shot('today');
    console.log('PASS star review, place to 5 days, custom activity, expenses and today');
    await p.goto('/guides/new');
    await p.locator('input[name=title]').fill('Staging QA');
    await p.locator('input[name=destination]').fill('Hội An');
    const suggestion=p.locator('.tm-stop-matches button');
    await suggestion.first().waitFor();
    assert.equal(await suggestion.count(),1);
    assert.match(await suggestion.first().innerText(),/Phố cổ Hội An/);
    await suggestion.first().click();
    await p.getByLabel('Giờ ghé điểm 1',{exact:true}).fill('09:00');
    await button('Thêm điểm dừng').click();
    await p.getByLabel('Điểm dừng 2',{exact:true}).fill('Cà phê ven sông');
    await p.getByLabel('Giờ ghé điểm 2',{exact:true}).fill('07:30');
    await p.locator('summary[aria-label="Tùy chọn điểm 2"]').click();
    await button('Đưa lên').click();
    await button('Thêm điểm dừng').click();
    await p.getByLabel('Điểm dừng 3',{exact:true}).fill('Bến sông Hoài');
    await p.locator('.tm-guide-notes summary').first().click();
    await p.locator('[name=summary]').fill('Đi bộ từ quán cà phê qua phố cổ đến bến sông.');
    await p.locator('[name=tips]').fill('Ghé sớm để tránh nắng và dành thời gian đi bộ.');
    await p.locator('.tm-guide-notes summary').first().click();
    await p.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0)});
    await shot('guide');
    const guide=await created('/v1/guides',()=>button('Xuất bản cẩm nang').click(),'beta2Guides');
    await p.waitForURL('**/guides/'+guide);
    await p.locator('.tm-guide-visit img').waitFor();
    const expected=[['Cà phê ven sông',null,'07:30'],['Phố cổ Hội An','hoi-an','09:00'],['Bến sông Hoài',null,null]];
    const fields=stop=>[stop.title,stop.placeId,stop.time];
    const published=await call('/v1/guides/'+guide);
    assert.deepEqual(published.itinerary[0].stops.map(fields),expected);
    assert.equal(published.visibility,'members');
    assert.equal(published.tier,'explore');
    await p.locator('.tm-guide-credit').getByText('Thành viên TripMate').waitFor();
    const listing=await call('/v1/guides?query=hoi%20an');
    assert(listing.items.some(item=>item.id===guide));
    console.log('PASS mixed guide in discovery, members audience retained');
    await shot('guide-detail');
    await button('Tạo chuyến riêng').click();
    await p.locator('dialog input[type=date]').fill('2027-03-15');
    const copied=await created('/v1/trips/copy',()=>button('Tạo chuyến riêng').click(),'beta2Trips');
    await p.waitForURL('**/trips/'+copied+'/planner');
    await p.locator('.tm-plan-timeline').getByText('Cà phê ven sông').waitFor();
    const cloned=await call('/v1/trips/'+copied);
    assert.deepEqual(cloned.activities.map(fields),expected);
    assert(cloned.activities.every(stop=>stop.date==='2027-03-15'));
    await shot('guide-copy');
    console.log('PASS guide to plan preserves mixed stop order, times, links and chosen date');
    await p.goto('/guides/'+guide);
    await p.getByText('Chia sẻ lên Cộng đồng').click();
    await p.locator('.tm-composer-attachment').waitFor();
    assert(await p.locator('.tm-composer-attachment .tm-post-guide-copy').evaluate(el=>el.clientWidth>=el.parentElement.clientWidth*0.65));
    await shot('share');
    await p.locator('.tm-composer-author summary').click();
    await button('Chỉ mình tôi').click();
    const shared=await created('/v1/community',()=>button('Đăng bài').click(),'beta2Posts','uid');
    photos.push(shared);
    await p.waitForURL('**/posts/'+shared);
    await p.waitForLoadState('networkidle');
    assert.equal((await call('/v1/posts/'+shared)).trip.id,guide);
    console.log('PASS custom guide and private share');
    const today=new Date().toISOString().slice(0,10);
    const current=track('beta2Trips',(await call('/v1/trips',{operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),title:'Hội An hôm nay',destination:'Hội An',timezone:'UTC',startDate:today,endDate:today,savedPlaceIds:[]})).id,uid,'ownerUid');
    await p.goto('/community?create=post');
    await p.locator('.tm-composer-form textarea').fill('Nháp khác ở cộng đồng');
    await button('Lưu nháp').click();
    await p.locator('dialog').waitFor({state:'hidden'});
    await p.goto('/today');
    await p.locator('.tm-capture input').setInputFiles(files[0]);
    await p.locator('.tm-trip-hint').filter({hasText:'Hội An hôm nay'}).waitFor();
    await p.locator('.tm-composer-author summary').click();
    await button('Chỉ mình tôi').click();
    await shot('in-trip');
    await button('Lưu nháp').click();
    await p.locator('dialog').waitFor({state:'hidden'});
    await p.goto('/today');
    await p.locator('.tm-capture a').waitFor();
    await shot('today-resume');
    await p.locator('.tm-capture a').click();
    await p.locator('.tm-roll img').waitFor();
    await p.locator('.tm-trip-hint').filter({hasText:'Hội An hôm nay'}).waitFor();
    assert.equal(await p.locator('.tm-composer-form textarea').inputValue(),'');
    assert.match(await p.locator('.tm-composer-author summary').innerText(),/Chỉ mình tôi/);
    const instant=await created('/v1/community',()=>button('Đăng bài').click(),'beta2Posts','uid');
    photos.push(instant);
    await p.locator('.tm-outbox a[href="/posts/'+instant+'"]').click();
    await p.waitForURL('**/posts/'+instant);
    const posted=await call('/v1/posts/'+instant);
    assert(!posted.location && !posted.body && !posted.albumKey && !posted.albumTripId && !posted.placeIds.length);
    assert.equal((await call('/v1/community?albumTripId='+current)).items[0].id,instant);
    await p.goto('/trips/'+current+'/memories');
    await p.locator('.tm-post .tm-photo-story img').first().waitFor();
    assert.equal(await p.getByText(/Chưa có kỷ niệm|Đăng ảnh kèm chuyến đi/).count(),0);
    for(const enabled of [true,false]){
      const [response]=await Promise.all([
        p.waitForResponse(r=>r.url()===api+'/v1/posts/'+instant+'/heart' && r.request().method()==='PUT'),
        button(enabled?'Thích bài viết':'Bỏ thích').click()
      ]);
      assert.equal(response.status(),200);
      assert.equal((await response.json()).hearted,enabled);
      await button(enabled?'Bỏ thích':'Thích bài viết').waitFor();
      const persisted=await call('/v1/posts/'+instant);
      assert.equal(persisted.heartCount,Number(enabled));
      assert.equal(persisted.hearted,enabled);
      if(enabled) await shot('in-album');
    }
    console.log('PASS Today capture, no preset venue, private album and heart undo');
    await p.goto('/today');
    await p.locator('.tm-capture input').waitFor({state:'attached'});
    assert.equal(await p.locator('.tm-capture a').count(),0);
    await p.goto('/community');
    await button('Viết tiếp bản nháp').click();
    assert.equal(await p.locator('.tm-composer-form textarea').inputValue(),'Nháp khác ở cộng đồng');
    assert.equal(await p.locator('.tm-roll img').count(),0);
    await button('Đóng').click();
    await button('Bỏ bản nháp').click();
    await p.locator('dialog').waitFor({state:'hidden'});
    console.log('PASS capture preserved independent community draft and cleared published trip draft');
  } catch(e) {
    await p.screenshot({path:'.local/launch/ui-error.png'}).catch(()=>{});
    console.error('Journey failure',e.name,e.stack?.split('\n').find(l=>l.includes('check-journey-ui.mjs:'))?.split('mjs:').pop());
    throw e;
  } finally {
    trace.enter('cleanup');
    for(const id of photos){
      trace.deleting(id);
      await call('/v1/posts/'+id,undefined,200,'DELETE');
    }
    for(const id of stories) await call('/v1/stories/'+id,undefined,200,'DELETE');
    for(const id of assets) await call('/v1/media/'+id,undefined,200,'DELETE');
  }
}
