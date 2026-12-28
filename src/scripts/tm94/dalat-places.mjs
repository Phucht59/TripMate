import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {key,ownerOf} from './trip-fixture.mjs';

function localOnly(p,baseURL){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
}

export async function checkFilters({p,baseURL,record,shot},width){
  localOnly(p,baseURL);
  const button=(node,name)=>node.getByRole('button',{name,exact:true});
  const query=p.locator('.tm-explore-search input').first();
  const canonical='.tm-moment[data-kind=place][data-note=false]:has(.tm-location-link)';
  const list=()=>p.locator(canonical).evaluateAll(els=>els.map(el=>el.dataset.result.slice(6)).sort());
  const expected=['vn-ca-phe-tung','vn-thuy-ta','vn-thanh-thuy','vn-100-roofs-cafe'].sort();
  const map=p.locator('.tm-discover-page .tm-atlas');
  await p.bringToFront();
  await p.goto('/explore');
  await p.locator('.tm-moment').first().waitFor();
  await query.fill('da lat');
  await p.locator('[data-result="place-da-lat"] .tm-location-link').first().waitFor();
  await p.locator('[data-result="place-vn-ca-phe-tung"] .tm-location-link').first().waitFor();
  const original=await list();
  assert(original.length>expected.length);
  await button(p,'Xem tất cả bộ lọc').click();
  const filters=p.locator('.tm-filter-sheet[open]');
  await filters.locator('select[aria-label="Điểm đến"]').selectOption('Đà Lạt');
  await button(filters.locator('.tm-interest-row'),'Cà phê & Chill').click();
  await p.locator('.tm-pin-count').filter({hasText:'4 điểm có ghim'}).waitFor();
  assert.deepEqual(await list(),expected);
  assert.equal(await query.inputValue(),'da lat');
  const unmapped=await p.locator('.tm-moment[data-kind=place]:not(:has(.tm-location-link))').count();
  if(unmapped)assert.match(await p.locator('.tm-unmapped-results').innerText(),/chưa có ghim riêng/);
  await button(p,'Xem bản đồ').click();
  const label=map.locator('.tm-place-callout a');
  const active=p.locator(canonical+' .tm-location-link[aria-pressed=true]');
  const visited=[];
  for(let i=0;i<expected.length;i++){
    await label.waitFor();
    const id=(await label.getAttribute('href')).split('/').at(-1);
    assert.equal(await active.count(),1);
    assert.equal(await p.locator('[data-result="place-'+id+'"] .tm-location-link').getAttribute('aria-pressed'),'true');
    assert.match(await map.locator('.tm-pin-pager span').innerText(),/\/\s*4$/);
    visited.push(id);
    if(id==='vn-thuy-ta')await shot(p,'dalat-coffee-map-'+width);
    if(i<expected.length-1){
      await button(map,'Điểm tiếp theo').click();
      await map.locator('.tm-place-callout a:not([href="/places/'+id+'"])').waitFor();
    }
  }
  assert.deepEqual(visited.sort(),expected);
  await button(p,'Ẩn bản đồ').click();
  await button(p,'Xóa mọi bộ lọc').click();
  await p.locator('[data-result="place-da-lat"] .tm-location-link').first().waitFor();
  assert.equal(await query.inputValue(),'da lat');
  assert.deepEqual(await list(),original);
  assert.equal(await p.locator('.tm-clear-area,.tm-interest-row [aria-pressed=true]').count(),0);
  // Explicitly exercise a note without a separate pin even if plain city search has none.
  await query.fill('Là Việt');
  await p.locator('.tm-unmapped-results').filter({hasText:'chưa có ghim riêng'}).first().waitFor();
  const note=p.locator('.tm-moment[data-note=true]').filter({hasText:'Là Việt'}).first();
  await note.waitFor();
  assert.equal(await note.locator('.tm-location-link').count(),0);
  await shot(p,'dalat-no-pin-'+width);
  await query.fill('da lat');
  await p.locator('[data-result="place-da-lat"] .tm-location-link').first().waitFor();
  await record({id:'A13',width,pins:visited,unmappedExplained:true,retainedQuery:'da lat',afterReset:original.length});
}

export async function checkPlacePosts({p,baseURL,record,shot},width){
  localOnly(p,baseURL);
  const {usesFirebaseEmulators,getFirebaseAdmin}=await import('../../services/api/lib/firebase-admin.mjs');
  assert(usesFirebaseEmulators());
  const {db,projectId}=getFirebaseAdmin();
  assert.equal(projectId,'demo-tripmate-foundation');
  const {languageVersion}=await import('../../services/api/src/disc/evidence.ts');
  const {itemRef}=await import('../../services/api/src/disc/outbox.ts');
  const owner=await ownerOf(p);
  const suffix=key();
  const posts=[['ed1','public','Chèo kayak trên vịnh Hạ Long'],['ed2','public','Góc ngắm vịnh từ boong tàu'],
    ['member','public','Một buổi dạo bờ biển Hạ Long'],['private','private','Chỉ dành riêng cho người viết']];
  const created=[];
  const batch=db.batch();
  const create=(ref,value)=>{batch.create(ref,value);created.push(ref)};
  const ids=[];
  // A synthetic, isolated projection tests the reader. It never changes the
  // eligibility of any preexisting document and is removed with its fixture.
  for(const [index,[role,visibility,caption]] of posts.entries()){
    const id='0000a18-'+role+'-'+suffix;
    const uid=(role.startsWith('ed')?'tm-ed-v1-':'a18-member-')+key();
    const profile={handle:'a18-'+role+'-'+suffix.slice(0,9),displayName:'Mẫu '+role,tastes:[]};
    const source={uid,body:'[Mẫu A18] '+caption,createdAt:Date.now()-index,kind:'status',visibility,
      mediaIds:[],photoDescriptions:[],placeIds:['ha-long'],guideId:null,heartCount:0};
    create(db.doc('members/'+uid),{enabled:true,status:'active',profileId:profile.handle});
    create(db.doc('beta2Accounts/'+uid),profile);
    create(db.doc('beta2Profiles/'+profile.handle),{uid,...profile});
    create(db.doc('beta2Posts/'+id),source);
    if(visibility==='public'){
      // Keep fixtures out of discovery ranking pools. Only direct source reads use them.
      create(itemRef(db,'post',id),{id,kind:'post',owner:uid,revision:0,generation:key(),rank:1,
        summary:{languageVersion,state:'eligible',type:'story',topics:[]}});
    }
    ids.push(id);
  }
  await batch.commit();
  try{
    const listing=await call(owner,'/v1/community?placeId=ha-long&mode=discovery');
    assert(listing.items.some(item=>item.id===ids[0] && item.editorial));
    assert(listing.items.some(item=>item.id===ids[1] && item.editorial));
    assert(listing.items.some(item=>item.id===ids[2] && !item.editorial));
    assert(!listing.items.some(item=>item.id===ids[3]));
    await call(owner,'/v1/posts/'+ids[3],undefined,'GET',404);
    await p.goto('/places/ha-long?chapter=stories');
    const panel=p.locator('#stories');
    const photo=panel.getByRole('button',{name:'Có ảnh',exact:true});
    const counts=panel.locator('.tm-story-counts');
    const verify=async photosOnly=>{
      await counts.waitFor();
      const shown=listing.items.filter(item=>item.purpose!=='question' && (!photosOnly || item.mediaIds.length));
      for(const source of ['member','editorial']){
        const expected=shown.filter(row=>!!row.editorial===(source==='editorial')).map(row=>row.id).sort();
        const label=source==='member'?'Thành viên':'Biên tập TripMate';
        await counts.getByText(label+' · '+expected.length,{exact:true}).waitFor();
        const cards=panel.locator('[data-source="'+source+'"] .tm-story-teaser');
        assert.deepEqual(await cards.evaluateAll(els=>els.map(el=>el.dataset.feedId).sort()),expected);
      }
      assert.equal(await panel.locator('[data-feed-id="'+ids[3]+'"]').count(),0);
      assert.doesNotMatch(await panel.innerText(),/Chưa có bài viết về nơi này|Chỉ dành riêng cho người viết/);
      if(!shown.length)assert.match(await panel.innerText(),/Các bài đã tải về nơi này chưa có ảnh/);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      return shown.length;
    };
    const all=await verify(false);
    await counts.scrollIntoViewIfNeeded();
    await shot(p,'dalat-halong-stories-'+width);
    await photo.click();
    const photos=await verify(true);
    await shot(p,'dalat-halong-filter-'+width);
    if(!photos)await panel.getByRole('button',{name:'Xem tất cả bài viết ('+all+')',exact:true}).click();
    else await photo.click();
    assert.equal(await verify(false),all);
    await record({id:'A18',width,fixture:{editorial:2,member:1,privateExcluded:1},all,photos,sourceCountsMatch:true});
  }finally{
    const cleanup=db.batch();
    for(const ref of created)cleanup.delete(ref);
    await cleanup.commit();
  }
}

// Exercise the actual public place API on the emulator. Move the browser
// clock beyond an existing field's freshness window, without modifying data.
export async function checkPlaces({p,record,shot,baseURL},width){
  localOnly(p,baseURL);
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const missing=fixture.cases.find(c=>c.id==='source-missing');
  const button=(node,name)=>node.getByRole('button',{name,exact:true});
  const details=[],writes=[];
  const observe=r=>{
    const url=new URL(r.url());
    if(url.origin!==baseURL)return;
    if(r.method()==='GET' && /^\/v1\/places\/[\w-]+$/.test(url.pathname))details.push(url.pathname.split('/').at(-1));
    if(r.method()==='POST' && /^\/v1\/(community$|trips(?:$|\/[^/]+\/apply$))/.test(url.pathname))writes.push(url.pathname);
  };
  const capture=async (node,name)=>{
    await node.scrollIntoViewIfNeeded();
    const overflow=await node.evaluate(el=>Math.max(el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-innerWidth));
    await shot(p,'dalat-places-'+name+'-'+width);
    assert(overflow<=1,'horizontal overflow in '+name);
  };
  const sheet=p.locator('.tm-compare-sheet[open]');
  const cards=sheet.locator('.tm-compare-evidence');
  const practical=p.locator('#practical');
  const facts=practical.locator('.tm-visit-evidence');
  const museum='vn-bao-tang-quang-ninh';
  const bay='ha-long';
  await p.bringToFront();
  p.on('request',observe);
  try{
    await p.clock.setFixedTime(new Date(fixture.asOf));
    await p.goto('/explore');
    await p.locator('.tm-moment').first().waitFor();
    const query=p.locator('.tm-explore-search input').first();
    await query.fill('da lat');
    await p.locator('[data-result="place-vn-ca-phe-tung"]').first().waitFor();
    await p.locator('[data-result="place-vn-100-roofs-cafe"]').first().waitFor();
    const initial=details.length;
    await button(p,'So sánh').click();
    await cards.nth(1).waitFor();
    const a=sheet.locator('select').first(),b=sheet.locator('select').nth(1);
    const defaults=await sheet.locator('select').evaluateAll(inputs=>inputs.map(el=>el.value));
    assert(details.slice(initial).every(id=>defaults.includes(id)),'unselected place details were prefetched');
    assert(details.length-initial<=2);
    const openingReads=details.length-initial;
    const first='vn-ca-phe-tung',second='vn-100-roofs-cafe';
    if(await b.inputValue()===first){
      const other=await b.locator('option:enabled').evaluateAll(rows=>rows.find(o=>o.value!=='vn-ca-phe-tung')?.value);
      assert(other);
      await b.selectOption(other);
    }
    await a.selectOption(first);
    await b.selectOption(second);
    for(const id of [first,second])await sheet.locator('.tm-compare-evidence[data-place="'+id+'"]').waitFor();
    const beforeInput=details.length;
    await sheet.locator('input[type=time]').fill(missing.input.arrival);
    await sheet.locator('input[inputmode=numeric]').fill('50000');
    assert.match(await sheet.innerText(),/191 m theo đường thẳng/);
    assert.match(await sheet.innerText(),/Chưa có thời gian di chuyển/);
    for(const [index,card] of (await cards.all()).entries()){
      const status=async field=>card.locator('[data-field="'+field+'"] [data-fit]').getAttribute('data-fit');
      assert.equal(await status('hours'),missing.expect.openAtArrival);
      assert.equal(await status('admission'),missing.expect.withinBudget);
      assert.equal(await card.locator('[data-field=hours] [data-fit=unknown]').innerText(),'Chưa rõ · 09:15');
      assert.equal(await card.locator('[data-field=admission] [data-fit=unknown]').innerText(),'Chưa rõ');
      assert.equal(await card.locator('[data-field][data-state=missing]').count(),2);
      const host=index===0?'www.openstreetmap.org':'en.wikivoyage.org';
      assert.equal(new URL(await card.locator('.tm-visit-evidence a').getAttribute('href')).hostname,host);
      assert.equal(await card.locator('[data-field] a').count(),0);
    }
    const headers=sheet.locator('.tm-compare-head');
    assert.deepEqual(await headers.locator('strong').allTextContents(),['Cà phê Tùng','100 Roofs Cafe']);
    assert.deepEqual(await headers.locator('small').allTextContents(),['Khu Hòa Bình','Gần Phan Bội Châu']);
    assert.match(await sheet.innerText(),/Chưa có giá đồ uống/);
    const rects=await headers.evaluateAll(rows=>rows.map(row=>{
      const rect=el=>el.getBoundingClientRect();
      const choice=rect(row.querySelector('select')),detail=rect(row.querySelector('a'));
      return {x:choice.x,y:choice.y,minTarget:Math.min(choice.width,choice.height,detail.width,detail.height),gap:detail.left-choice.right};
    }));
    assert(rects.every(r=>r.minTarget>=43.5 && r.gap>=0),JSON.stringify(rects));
    assert(width>767 ? rects[1].x>rects[0].x && Math.abs(rects[1].y-rects[0].y)<1 :
      rects[1].y>rects[0].y && Math.abs(rects[1].x-rects[0].x)<1,JSON.stringify(rects));
    await capture(cards.first(),'coffee');
    assert.equal(details.length,beforeInput,'editing a time or price should not fetch the same details again');
    await cards.first().getByRole('link',{name:'Xem hỏi đáp tại đây'}).click();
    await p.locator('#questions').waitFor();
    assert.equal(new URL(p.url()).pathname,'/places/'+first);
    assert.deepEqual(writes,[]);
    await record({id:'A14',width,places:[first,second],arrival:missing.input.arrival,admissionLimitVnd:50000,
      hours:'unknown',admission:'unknown',straightLineMetres:191,travelTime:'unknown',initialDetailReads:openingReads,
      writes:0});
    await p.goto('/places/'+bay+'?chapter=practical');
    await facts.locator('[data-field=hours][data-state=missing]').waitFor();
    assert.equal(await facts.locator('[data-field=admission][data-state=missing]').count(),1);
    await capture(facts,'bay');
    await p.goto('/places/'+museum+'?chapter=practical');
    await facts.locator('[data-field=hours][data-state=checked]').waitFor();
    assert.match(await facts.innerText(),/08:00/);
    assert.match(await facts.innerText(),/40\.000 ₫/);
    assert.match(await facts.innerText(),/27\/12\/2026/);
    await capture(facts,'current');
    await p.clock.setFixedTime(new Date('2027-07-01T10:00:00+07:00'));
    await p.reload();
    await facts.locator('[data-field=hours][data-state=stale]').waitFor();
    for(const field of ['hours','admission']){
      const row=facts.locator('[data-field="'+field+'"]');
      assert.equal(await row.getAttribute('data-state'),'stale');
      assert.match(await row.innerText(),/Chưa xác nhận · Quá hạn kiểm tra/);
      assert.match(await row.innerText(),/27\/12\/2026/);
      assert.match(await row.locator('a').getAttribute('href'),/^https:\/\/travel\.quangninh\.gov\.vn\//);
    }
    await capture(facts,'expired');
    await practical.locator('.tm-visit-details>summary').click();
    assert.doesNotMatch(await practical.locator('.tm-practical-ticket').innerText(),/08:00|40\.000/);
    assert.doesNotMatch(await p.locator('.tm-story-head .tm-visit-brief').innerText(),/08:00|40\.000/);
    await button(practical,'Xem hỏi đáp tại đây').click();
    await p.locator('#questions').waitFor();
    assert.deepEqual(writes,[]);
    await record({id:'A16',width,missingPlace:bay,expiredPlace:museum,checkedAt:'2026-12-27',
      simulatedDate:'2027-07-01',expiredHidden:true,sourcesRetained:true,writes:0});

    // Feed two synthetic publications through the real atlas projection. No
    // admin login, persistent edits or call to the venue are needed here.
    assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
    const {publicPlace,revisedPlace}=await import('../../services/api/src/admin/atlas.ts');
    const {placeDetail,detailSchema}=await import('../../services/api/src/place-detail.ts');
    const now=Date.parse(fixture.asOf);
    await p.clock.setFixedTime(new Date(now));
    const atlas=new Map();
    const publish=async (expectedRevision,reference,checkedAt)=>{
      const patch=await revisedPlace(null,null,atlas,museum,{
        expectedRevision,fact:{field:'hours',value:'10:00 – 16:00'},source:{reference,checkedAt},
      },now);
      atlas.set(museum,patch);
      const response=detailSchema.parse(placeDetail(publicPlace(atlas,museum,now)));
      assert.doesNotMatch(JSON.stringify(response),/INTERNAL-HOURS|confirmedHours|reference"/);
      return response;
    };
    let payload=await publish(0,'INTERNAL-HOURS-A','2026-12-27');
    assert.equal(payload.hours,null);
    assert.deepEqual(payload.evidence.hours.sources.map(s=>s.kind),['catalog','editorial']);
    const endpoint=url=>url.origin===baseURL && url.pathname==='/v1/places/'+museum;
    const serve=route=>route.fulfill({json:payload});
    await p.route(endpoint,serve);
    try{
      await p.goto('/places/'+museum+'?chapter=practical');
      const row=facts.locator('[data-field=hours]');
      await row.locator('[data-hour-source=editorial]').waitFor();
      assert.equal(await row.getAttribute('data-state'),'disputed');
      assert.match(await row.innerText(),/Chưa xác nhận · Hai nguồn ghi giờ khác nhau/);
      assert.equal(await row.locator('[data-hour-source]').count(),2);
      assert.match(await row.locator('[data-hour-source=catalog] a').getAttribute('href'),/^https:\/\/travel\.quangninh\.gov\.vn\//);
      assert.match(await row.locator('[data-hour-source=editorial]').innerText(),/Ban biên tập TripMate · Kiểm tra 27\/12\/2026/);
      assert.match(await facts.innerText(),/40\.000 ₫/);
      const summary=p.locator('.tm-story-head .tm-visit-brief');
      assert.match(await summary.innerText(),/Chưa xác nhận giờ mở cửa/);
      await practical.locator('.tm-visit-details>summary').click();
      const visible=await practical.locator('.tm-practical-ticket').innerText();
      assert.doesNotMatch(visible+await summary.innerText(),/08:00|10:00|INTERNAL-HOURS/);
      await capture(facts,'conflicting-hours');
      payload=await publish(1,'INTERNAL-HOURS-B','2026-12-28');
      assert.equal(payload.hours,'10:00 – 16:00');
      await p.reload();
      await facts.locator('[data-field=hours][data-state=checked]').waitFor();
      assert.equal(await row.locator('[data-hour-source]').count(),0);
      assert.match(await row.innerText(),/10:00 – 16:00/);
      assert.match(await row.innerText(),/Ban biên tập TripMate · Kiểm tra 28\/12\/2026/);
      assert.doesNotMatch(await row.innerText(),/08:00|Chưa xác nhận/);
      await capture(facts,'confirmed-hours');
      assert.deepEqual(writes,[]);
      await record({id:'C15-hours',width,fixture:'in-memory atlas',sources:['catalog','editorial'],
        conflict:'disputed',confirmed:'2026-12-28',feeUnaffected:true,writes:0});
    }finally{await p.unroute(endpoint,serve);}
  }finally{
    p.off('request',observe);
    await p.clock.setFixedTime(new Date());
  }
}
