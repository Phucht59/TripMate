import assert from 'node:assert/strict';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {ownerOf,key} from './trip-fixture.mjs';

export async function run({p,login,record,shot,wait}){
 const owner=await ownerOf(p),guest=await login(7),other=guest.tab;
 p.setDefaultTimeout(8500);other.setDefaultTimeout(8500);
 const profile='.tm-profile-content',tabs='.tm-profile-tabs button';
 const btn=name=>p.getByRole('button',{name,exact:true}).first();
 const privatePost=await makePhotoPost(owner,{body:'Ảnh riêng kiểm tra hồ sơ',visibility:'private',placeIds:['da-lat'],files:[['da-lat','Bên hồ']]});
 await makePhotoPost(owner,{body:'Ảnh công khai kiểm tra hồ sơ',placeIds:['ha-long'],files:[['ha-long','Vịnh · lumoplank · CC0']]});
 const hasMap=(await call(owner,'/v1/account')).profileMap;
 const scenarios=[
   ['',/\/v1\/community\?handle=demo-owner/ ,'.tm-profile-story',/Bức ảnh đầu tiên/],
   ['guides',/\/v1\/guides\?handle=demo-owner/,'.tm-authored-guide',/Nếu chỉ có một ngày/],
   ['memories',/\/v1\/memories(?:\?|$)/,'.tm-footprint-summary',/để tạo album/],
   ['map',hasMap?/\/v1\/footprints$/:/\/v1\/memories(?:\?|$)/,hasMap?'.tm-atlas-entry':'.tm-footprint-map',/Chưa có dấu ghé hiển thị|để xem các điểm dừng trên bản đồ/],
   ['private',/\/v1\/community\?mode=private/,'.tm-profile-story[data-feed-id="'+privatePost.id+'"]',/Chưa có bài riêng tư/]
 ];
 try{
  await p.bringToFront();await p.setViewportSize({width:390,height:844});
  const edit=async()=>{await btn('Chỉnh sửa hồ sơ').click();await p.locator('.tm-cover-picker button').first().waitFor()};
  await p.goto('/profile?view=visits');
  const firstVisit=p.getByRole('link',{name:'Viết bài check-in',exact:true});
  await firstVisit.waitFor();
  await shot(p,'first-visit-390');
  await firstVisit.click();
  await p.locator('dialog.tm-dialog-composer[open] .tm-location-field input').waitFor();
  assert.equal(await p.locator('.tm-visit-consent input:checked').count(),0);
  await p.goto('/profile?view=visits');await p.setViewportSize({width:1440,height:900});await firstVisit.waitFor();
  await shot(p,'first-visit-1440');
  await p.locator('.tm-first-visit button').click();
  await p.locator('.tm-private-title').waitFor();
  await p.setViewportSize({width:390,height:844});
  await p.goto('/profile?tab=private');await p.locator('.tm-profile-tabs').waitFor();
  await p.route('**/assets/catalog/da-lat.webp',r=>r.abort('failed'),{times:1});
  await edit();
  const choices=p.locator('.tm-cover-picker button');
  const entirelyVisible=choice=>choice.evaluate(button=>{
   const strip=button.parentElement.getBoundingClientRect(),tile=button.getBoundingClientRect();
   return tile.left>=strip.left+5 && tile.right<=strip.right-5 && tile.right<=innerWidth;
  });
  const bio=p.locator('.tm-edit-travel textarea[name=bio]');
  const draft='Mình đang lên lịch cho chuyến đi biển.';
  await bio.fill(draft);
  const broken=choices.filter({hasText:'Tải lại'}).first();await broken.waitFor();
  await wait(400);await shot(p,'cover-retry');await broken.focus();await p.keyboard.press('Enter');
  const lake=p.getByRole('button',{name:'Đà Lạt · Hồ Xuân Hương',exact:true});await lake.waitFor();
  await p.waitForFunction(()=>document.querySelector('.tm-cover-picker [aria-label="Đà Lạt · Hồ Xuân Hương"] img')?.naturalWidth>0);
  assert.equal(await bio.inputValue(),draft);
  await record({coverRetryKeptDraft:true});
  const labels=await choices.evaluateAll(items=>items.map(x=>x.getAttribute('aria-label')));
  assert.ok(labels.every(Boolean));assert.equal(new Set(labels).size,labels.length);
  assert.ok(labels.filter(label=>label.startsWith('Đà Lạt · ')).length>=2);
  const original=(await call(owner,'/v1/account')).profile.coverId;
  await lake.focus();await wait(220);assert.ok(await entirelyVisible(lake),'focused cover is clipped');
  await p.keyboard.press('Space');assert.equal(await lake.getAttribute('aria-pressed'),String(original!=='da-lat'));
  await wait(360);
  const width=await p.locator('.tm-edit-travel').evaluate(el=>({
   overflow:el.scrollWidth-el.clientWidth,
   chipsVisible:[...el.querySelectorAll('.tm-chip')].every(b=>b.getBoundingClientRect().right<=innerWidth)
  }));
  await shot(p,'cover-choice');assert.ok(width.overflow<=1&&width.chipsVisible);
  assert.ok(await entirelyVisible(lake),'chosen tile is clipped');
  await p.setViewportSize({width:320,height:700});await wait(220);
  assert.ok(await entirelyVisible(lake),'resized tile is clipped');
  await p.keyboard.press('Tab');await wait(220);assert.ok(await entirelyVisible(choices.nth(3)),'next tile is clipped');
  await p.setViewportSize({width:390,height:844});await p.keyboard.press('Escape');await choices.first().waitFor({state:'hidden'});
  assert.equal((await call(owner,'/v1/account')).profile.coverId,original);
  await edit();const selected=original==='da-lat'?p.getByRole('button',{name:'Hội An · Phố cổ Hội An',exact:true}):lake;
  await selected.focus();await p.keyboard.press('Enter');assert.equal(await selected.getAttribute('aria-pressed'),'true');
  const request=p.waitForResponse(r=>r.url().endsWith('/v1/account/onboarding')&&r.request().method()==='POST');
  await btn('Lưu hồ sơ').click();assert.equal((await request).status(),200);
  await choices.first().waitFor({state:'hidden'});await p.reload();
  await p.locator('.tm-profile-landscape').waitFor();await edit();assert.equal(await selected.getAttribute('aria-pressed'),'true');await wait(260);
  assert.ok(await entirelyVisible(selected),'restored tile is clipped');
  await p.keyboard.press('Escape');
  await record({id:'TM-090',focusedTileFullyVisible:true,narrowWidth:320,...width,uniqueLabels:labels.length,sameCity:labels.filter(x=>x.startsWith('Đà Lạt · ')).length,failedThenRetried:true,keyboard:true,cancelled:true,saved:true,reloaded:true});
  await other.bringToFront();await other.setViewportSize({width:390,height:844});
  for(const [key,,,empty] of scenarios){
   await other.goto('/profile?tab='+key);await other.locator(profile).getByText(empty).first().waitFor();
   await shot(other,'empty-'+(key||'posts'));
   if(!key){
    const firstAction=(name)=>other.locator('.tm-profile-start').getByRole('link',{name,exact:true});
    assert.equal(await firstAction('Chọn ảnh').getAttribute('href'),'/community?create=post&pick=photo');
    await other.locator(tabs+'[aria-label="Bài chữ"]').click();
    await other.locator(profile).getByText(/Nơi nào khiến bạn muốn quay lại/).waitFor();
    assert.equal(await firstAction('Viết bài đầu tiên').getAttribute('href'),'/community?create=post');
    await shot(other,'empty-text');
    await other.locator(tabs+'[aria-label="Ảnh"]').click();
    await firstAction('Chọn ảnh').waitFor();
   }
  }
  await p.bringToFront();await p.setViewportSize({width:1440,height:900});
  for(const [index,[key,re,content]] of scenarios.entries()){
   let release;
   const gate=new Promise(resolve=>{release=resolve});
   await p.route(re,async r=>{await gate;await r.fulfill({status:503,json:{code:'unavailable'}})},{times:1});
   try{
    // Select Photos explicitly. An automatic opening waits for this deliberately held first page.
    await p.goto(key?'/profile?tab='+key:'/profile?view=photos');await p.locator(tabs).nth(3).waitFor();
    await p.locator(profile+' .tm-loading').first().waitFor();if(index<=1)assert.equal(await p.locator(tabs).nth(index===1?3:0).getAttribute('aria-pressed'),'true');
    else assert.equal(await p.locator('.tm-private-title').innerText(),['Kỷ niệm','Bản đồ riêng','Riêng tư'][index-2]);
    if(key==='private')await shot(p,'loading');
   }finally{release()}
   const alert=p.locator(profile+' .tm-message[role=alert]').first();await alert.waitFor();
   if(key==='private')await shot(p,'error');
   const retry=alert.locator('button').first();
   await retry.scrollIntoViewIfNeeded();
   const y=await p.evaluate(()=>scrollY);
   await retry.click();
   await p.locator(content).first().waitFor();await wait(300);
   const scrollShift=await p.evaluate(before=>Math.abs(scrollY-Math.min(before,Math.max(0,document.documentElement.scrollHeight-innerHeight))),y);
   assert.ok(scrollShift<=3,'scroll after retry '+key+' '+scrollShift);
   await shot(p,'self-'+(key||'posts'));
   await record({id:'TM-089',tab:key||'posts',empty:true,loading:true,error:503,retry:true,data:true});
  }
  await other.bringToFront();
  let privateReads=0;
  other.on('request',r=>{if(/\/v1\/(memories|footprints|community\?mode=private)/.test(r.url()))privateReads++});
  const feed=await call(guest,'/v1/community?handle=demo-owner');
  assert.ok(!feed.items.some(x=>x.id===privatePost.id));
  const source='/v1/posts/'+privatePost.id;
  await call(guest,source,undefined,'GET',404);
  const res=await other.request.get(source+'/media/'+privatePost.mediaIds[0],{headers:guest.headers});assert.equal(res.status(),404);
  for(const key of ['map','private','memories']){
   await other.goto('/u/demo-owner?tab='+key);await other.locator('.tm-profile-story').first().waitFor();
   assert.deepEqual((await other.locator(tabs).allInnerTexts()).map(s=>s.trim()),['Ảnh','Bài chữ','Bưu thiếp','Cẩm nang']);
   assert.equal(await other.locator(tabs).nth(2).getAttribute('aria-label'),'Bưu thiếp · Check-in đã chia sẻ');
   const photos=feed.items.filter(row=>row.kind==='photo');
   const notes=feed.items.filter(row=>row.kind==='status');
   const shares=feed.items.filter(row=>row.kind==='trip');
   assert.ok(photos.length>0 && notes.length>0);
   const ids=async()=>other.locator('.tm-profile-grid [data-feed-id]').evaluateAll(rows=>rows.map(row=>row.dataset.feedId).sort());
   assert.deepEqual(await ids(),photos.map(row=>row.id).sort());
   await other.locator(tabs+'[aria-label="Bài chữ"]').click();
   await other.locator('[data-content=text] .tm-profile-story').first().waitFor();
   assert.deepEqual(await ids(),notes.map(row=>row.id).sort());
   assert.equal(await other.locator('.tm-profile-grid [data-text-only=false]').count(),0);
   if(shares.length){
    await other.locator(tabs+'[aria-label="Cẩm nang"]').click();
    // Authored guides group related posts as note links. Other guides have standalone reshares.
    const links=other.locator('.tm-guide-reshare[data-feed-id],.tm-guide-note-link[data-feed-id]');
    await links.first().waitFor();
    assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(node=>node.dataset.feedId).sort()),shares.map(row=>row.id).sort());
    if(key==='map')await shot(other,'guide-shares');
   }
   await other.locator(tabs+'[aria-label="Ảnh"]').click();
   await other.locator('[data-content=photos] .tm-profile-story').first().waitFor();
   assert.equal(await other.locator('.tm-private-title,.tm-self-tools,.tm-passport-nav summary').count(),0);
   assert.equal(await other.locator('.tm-footprint-summary,.tm-atlas-profile,.tm-footprint-map,[data-feed-id="'+privatePost.id+'"]').count(),0);
  }
  assert.equal(privateReads,0);await shot(other,'visitor');
  await record({id:'TM-089',visitorTabs:4,splitFeed:true,privateReads,privateMedia:404,privatePost:404,countMatches:true});
  if(hasMap){
   assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');assert.ok(usesFirebaseEmulators());
   const {db}=getFirebaseAdmin(),base=db.collection('beta2Accounts/beta2-demo-owner/memories');
   const seed=(await base.limit(1).get()).docs[0].data(),id='000-private-stop',target='vn-bao-tang-quang-ninh';
   const test={...seed,stopId:'000-unlinked',checkInId:'demo-checkin',placeId:null,title:'Bảo tàng Quảng Ninh'};
   await base.doc(id).create(test);
   const map=await call(owner,'/v1/footprints');
   assert.ok(map.places.length>=140);assert.ok(map.places.some(x=>x.id===target));
   const projection=async actor=>(await call(actor,'/v1/footprints/visits')).items.find(x=>x.id===id);
   const pending=await projection(owner);assert.equal(pending.suggestedPlaceId,target);
   assert.equal(pending.placeId,null);assert.ok(!('title' in pending));
   await p.bringToFront();await p.setViewportSize({width:390,height:844});
   await p.goto('/profile?tab=map');await p.locator('.tm-unplaced-note button').click();
   const choice=p.locator('.tm-map-place-field select'),search=p.locator('.tm-map-place-field input');
   await search.fill('bao tang quang ninh');assert.equal(await choice.locator('option').count(),2);
   await shot(p,'place-search-390');await search.clear();
   await p.locator('.tm-place-suggestion').click();assert.equal(await choice.inputValue(),target);
   await btn('Lưu dấu ghé').click();await choice.waitFor({state:'detached'});
   assert.equal((await projection(owner)).placeId,target);assert.equal(await projection(guest),undefined);
   assert.deepEqual((await base.doc(id).get()).data(),test);
   await call(owner,'/v1/footprints',{operationId:key(),action:'edit',expected:pending.version,id,placeId:target,day:pending.day,abroad:false},'POST',409);
   await p.reload();await p.locator('.tm-atlas-entry').first().waitFor();
   await p.locator('.tm-profile-tabs').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
   await wait(440);await shot(p,'private-map-390');
   await p.setViewportSize({width:320,height:700});await wait(300);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await shot(p,'private-map-320');
   await p.setViewportSize({width:1440,height:900});await wait(550);await shot(p,'private-map-1440');
   await record({privateMap:true,places:map.places.length,suggested:true,confirmed:true,stale:409,crossActor:false,unchangedSource:true});
  }
 }catch(e){await shot(p,'failure');await shot(other,'other-failure');throw e}finally{await other.context().close()}
}