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
  // For a category search the city must be visible, including on touch
  // screens. A city that is only in the map button's aria-label is lost.
  const response=p.waitForResponse(r=>{
    const u=new URL(r.url());
    return u.pathname==='/v1/places' && u.searchParams.get('query')==='cà phê';
  });
  await query.fill('cà phê');
  const {items}=await (await response).json();
  const venues=items.filter(place=>!place.match && place.coordinates);
  assert(new Set(venues.map(place=>place.destination)).size>1);
  await p.locator('[data-result="place-vn-ca-phe-tung"] .tm-location-link').waitFor();
  const related=p.locator('.tm-related-reading');
  await related.waitFor();
  assert.equal(await related.evaluate(node=>node.open),false);
  await related.locator('summary').press('Enter');
  await p.locator('.tm-moment[data-note=true]').first().waitFor();
  await p.evaluate(()=>document.fonts.ready);
  await query.blur();
  await p.mouse.move(0,0);
  await shot(p,'dalat-all-cafes-'+width);
  const listed=await p.locator(canonical).evaluateAll(els=>els.map(el=>{
    const pin=el.querySelector('.tm-location-link');
    const meta=el.querySelector('.tm-venue-type');
    return {
      id:el.dataset.result.slice(6),pin:pin.getAttribute('aria-label'),
      caption:[pin,meta].filter(n=>n && n.getBoundingClientRect().height>0 && parseFloat(getComputedStyle(n).fontSize)>=12)
        .map(n=>n.innerText).join(' ')
    };
  }));
  for(const venue of venues){
    const item=listed.find(v=>v.id===venue.id);
    assert(item?.caption.includes(venue.destination) && item.pin.includes(venue.destination),
      JSON.stringify({expected:venue.destination,actual:item}));
  }
  const rows=p.locator('.tm-category-venues .tm-moment');
  assert.equal(await rows.count(),venues.length);
  const reading=p.locator('.tm-category-results aside');
  assert.equal(await reading.locator('.tm-location-link').count(),0);
  assert.equal(await reading.locator('[data-note=true]').count(),items.filter(v=>v.match).length);
  assert.doesNotMatch(await reading.innerText(),/Chưa có ghim riêng/i);
  const sizes=[];
  const originalView=p.viewportSize();
  try{
    for(const viewport of width===390?[originalView,{width:320,height:700}]:[originalView,{width:1024,height:768},{width:768,height:1024}]){
      await p.setViewportSize(viewport);
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      const fit=await rows.evaluateAll(els=>{
        const foot=document.querySelector('.tm-mobile-bottom')?.getBoundingClientRect();
        const edge=foot?.height?foot.top:innerHeight;
        const all=els.map(el=>{
          const box=s=>el.querySelector(s).getBoundingClientRect();
          const title=box('a'),pin=box('.tm-location-link'),save=box('.tm-save-action');
          return {min:Math.min(pin.width,pin.height,save.width,save.height),visible:el.getBoundingClientRect().bottom<=edge,
            clear:title.right<=pin.left+1 && pin.right<=save.left+1 && save.right<=innerWidth+1};
        });
        return {width:innerWidth,shown:all.filter(item=>item.visible).length,overflow:document.documentElement.scrollWidth-innerWidth,
          min:Math.min(...all.map(item=>item.min)),clear:all.every(item=>item.clear)};
      });
      sizes.push(fit);
      assert(fit.shown>=4 && fit.min>=43.5 && fit.clear && fit.overflow<=1,JSON.stringify(fit));
      if(viewport!==originalView)await shot(p,'dalat-all-cafes-'+viewport.width);
    }
  }finally{await p.setViewportSize(originalView)}
  const first=rows.first();
  await first.locator('a').first().focus();
  for(const target of ['.tm-location-link','.tm-save-action']){
    await p.keyboard.press('Tab');
    assert(await first.locator(target).evaluate(el=>el===document.activeElement),target);
  }
  await first.locator('.tm-location-link').click();
  assert((await map.locator('.tm-place-callout a').getAttribute('href')).endsWith('/'+listed[0].id));
  await button(p,'Ẩn bản đồ').click();
  await reading.getByRole('link',{name:/Là Việt/}).last().click();
  await p.waitForURL(url=>url.searchParams.get('note')==='la-viet');
  await p.goBack();
  await rows.first().waitFor();
  assert.equal(await query.inputValue(),'cà phê');
  await query.fill('da lat');
  await p.locator('[data-result="place-da-lat"] .tm-location-link').first().waitFor();
  await record({id:'A13',width,pins:visited,unmappedExplained:true,retainedQuery:'da lat',afterReset:original.length,
    directory:{sizes,cities:new Set(venues.map(v=>v.destination)).size,places:listed.length,tabAndBack:true}});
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
  const details=[],writes=[],walks=[];
  const routeURL=/\/route\?json=/;
  const routeFailure=async route=>{
    const req=route.request();
    if(req.method()==='GET')walks.push(JSON.parse(new URL(req.url()).searchParams.get('json')));
    await route.abort('failed');
  };
  await p.route(routeURL,routeFailure);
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
    const disclosure=sheet.locator('.tm-compare-disclosure');
    const openCriteria=async()=>{
      await disclosure.focus();
      await p.keyboard.press('Enter');
      assert.equal(await disclosure.getAttribute('aria-expanded'),'true');
    };
    assert.equal(await disclosure.getAttribute('aria-expanded'),'false');
    assert.equal(await sheet.locator('input').count(),0);
    assert.match(await disclosure.innerText(),/Chưa rõ/);
    await p.mouse.move(1,1);
    await capture(disclosure,'coffee-compact');
    await openCriteria();
    await sheet.locator('input[type=time]').fill(missing.input.arrival);
    assert.equal(await sheet.locator('input[inputmode=numeric]').count(),0);
    await disclosure.click();
    assert.equal(await sheet.locator('input').count(),0);
    await openCriteria();
    assert.equal(await sheet.locator('input[inputmode=numeric]').count(),0);
    assert.match(await sheet.innerText(),/191 m theo đường thẳng/);
    // A straight line isn't a walking estimate. Never fetch routes before explicit consent.
    assert.deepEqual(walks,[]);
    const between=sheet.locator('.tm-compare-distance');
    assert.doesNotMatch(await between.innerText(),/\d+\s*(phút|giờ)/);
    const walk=button(between,'Tính thời gian đi bộ');
    await walk.waitFor();
    assert.equal(await walk.getAttribute('title'),'Valhalla');
    const shared=sheet.locator('.tm-drink-note[data-both-missing]');
    assert.equal(await shared.count(),1);
    assert.match(await shared.innerText(),/Chưa rõ giờ mở cửa, phí vào cửa và giá đồ uống của cả hai quán/);
    assert.equal(await cards.locator('[data-field]').count(),0);
    for(const [index,card] of (await cards.all()).entries()){
      const host=index===0?'www.openstreetmap.org':'en.wikivoyage.org';
      assert.equal(new URL(await card.locator('.tm-visit-evidence a').getAttribute('href')).hostname,host);
      assert.equal(await card.locator('[data-field] a').count(),0);
    }
    const headers=sheet.locator('.tm-compare-head');
    assert.deepEqual(await headers.locator('strong').allTextContents(),['Cà phê Tùng','100 Roofs Cafe']);
    assert.deepEqual(await headers.locator('small').allTextContents(),['Khu Hòa Bình','Gần Phan Bội Châu']);
    assert.equal(await sheet.locator('input[type=time]').inputValue(),missing.input.arrival);
    const rects=await headers.evaluateAll(rows=>rows.map(row=>{
      const rect=el=>el.getBoundingClientRect();
      const choice=rect(row.querySelector('select')),detail=rect(row.querySelector('a'));
      return {x:choice.x,y:choice.y,minTarget:Math.min(choice.width,choice.height,detail.width,detail.height),gap:detail.left-choice.right};
    }));
    assert(rects.every(r=>r.minTarget>=43.5 && r.gap>=0),JSON.stringify(rects));
    assert(width>767 ? rects[1].x>rects[0].x && Math.abs(rects[1].y-rects[0].y)<1 :
      rects[1].y>rects[0].y && Math.abs(rects[1].x-rects[0].x)<1,JSON.stringify(rects));
    await capture(cards.first(),'coffee');
    const sizes=p.viewportSize();
    const measureActions=async()=>sheet.evaluate(el=>{
      const rows=Array.from(el.querySelectorAll('.tm-compare-pair .tm-actions'),row=>{
        const [map,add]=Array.from(row.querySelectorAll('button'),el=>el.getBoundingClientRect());
        return {height:Math.min(map.height,add.height),gap:add.left-map.right,overflow:row.scrollWidth-row.clientWidth};
      });
      // Composite the actual CSS foreground and solid surface colours,
      // including the translucent action tint. No screenshot parsing.
      const ctx=document.createElement('canvas').getContext('2d');
      const paint=c=>{ctx.fillStyle=c;ctx.fillRect(0,0,1,1)};
      const luminance=()=>{
        const [r,g,b]=Array.from(ctx.getImageData(0,0,1,1).data,n=>n/255)
          .map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
        return .2126*r+.7152*g+.0722*b+.05;
      };
      const ratios=Array.from(el.querySelectorAll('.tm-compare-head strong,.tm-drink-note,.tm-compare-disclosure span,.tm-compare-evidence a,.tm-compare-pair .tm-actions button'),node=>{
        const surfaces=[];
        for(let p=node;p;p=p.parentElement)surfaces.unshift(getComputedStyle(p).backgroundColor);
        ctx.clearRect(0,0,1,1);
        surfaces.forEach(paint);
        if(ctx.getImageData(0,0,1,1).data[3]!==255)throw Error('Missing solid comparison surface');
        const base=luminance();
        paint(getComputedStyle(node).color);
        const ink=luminance();
        return Math.round(100*Math.max(ink,base)/Math.min(ink,base))/100;
      });
      return {width:innerWidth,rows,ratios,unitLines:el.querySelector('.tm-compare-distance strong span').getClientRects().length,
        overflow:Math.max(...Array.from(el.querySelectorAll('.tm-dialog-body,.tm-compare-pair'),e=>e.scrollWidth-e.clientWidth))};
    });
    const light=await measureActions();
    await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    if(width===390)await p.setViewportSize({width:320,height:700});
    await disclosure.click();
    assert(await disclosure.evaluate(el=>el===document.activeElement && el.getBoundingClientRect().height>=44));
    await capture(disclosure,'coffee-compact-dark');
    await openCriteria();
    assert(await disclosure.evaluate(el=>{
      const field=el.nextElementSibling;
      return field.getBoundingClientRect().top-el.getBoundingClientRect().bottom>=7;
    }),'Focus outline must not touch the next label');
    await capture(cards.first(),'coffee-dark');
    const dark=await measureActions();
    const font=await p.evaluate(()=>document.documentElement.style.fontSize);
    await p.evaluate(()=>{document.documentElement.style.fontSize='150%'});
    const large=await measureActions();
    await p.evaluate(value=>{document.documentElement.style.fontSize=value},font);
    for(const sample of [light,dark,large]){
      assert.equal(sample.rows.length,2);
      assert.equal(sample.unitLines,1);
      assert(sample.overflow<=1 && sample.rows.every(row=>row.height>=43.5 && row.gap>=4 && row.gap<=12 && row.overflow<=1),JSON.stringify(sample));
      assert(sample.ratios.length>=9 && sample.ratios.every(v=>v>=4.5),JSON.stringify(sample));
    }
    await p.setViewportSize(sizes);
    await p.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='light');
    assert.equal(details.length,beforeInput,'editing a time or price should not fetch the same details again');
    assert.deepEqual(walks,[]);
    await walk.click();
    await button(between,'Chưa có tuyến · Thử lại').waitFor();
    assert.equal(walks.length,1);
    assert.equal(walks[0].costing,'pedestrian');
    assert.equal(walks[0].locations.length,2);
    assert(walks[0].locations.every(point=>Object.keys(point).sort().join(',')==='lat,lon'));
    assert.doesNotMatch(await between.innerText(),/\d+\s*(phút|giờ)/);
    // A non-café makes the per-venue evidence necessary again. Keep the
    // user's criteria and the original incomplete record intact.
    await b.selectOption('da-lat');
    await sheet.locator('.tm-compare-evidence[data-place="da-lat"]').waitFor();
    assert.equal(await shared.count(),0);
    await sheet.locator('input[inputmode=numeric]').fill('50000');
    const original=cards.first();
    assert.equal(await original.locator('[data-field=hours] [data-fit]').getAttribute('data-fit'),missing.expect.openAtArrival);
    assert.equal(await original.locator('[data-field=admission] [data-fit]').getAttribute('data-fit'),missing.expect.withinBudget);
    assert.equal(await original.locator('[data-field][data-state=missing]').count(),2);
    assert.equal(await original.locator('[data-field=hours] [data-fit=unknown]').innerText(),'Chưa rõ · 09:15');
    assert.equal(await original.locator('[data-field=admission] [data-fit=unknown]').innerText(),'Chưa rõ');
    await b.selectOption(second);
    await shared.waitFor();
    assert.equal(await sheet.locator('input[inputmode=numeric]').count(),0);
    await b.selectOption('da-lat');
    assert.equal(await sheet.locator('input[inputmode=numeric]').inputValue(),'50000');
    await b.selectOption(second);
    await shared.waitFor();
    // The fixture predates the 30 December source snapshot. Exercise the
    // same two cafés in and after their validity period as well.
    const changeDate=async date=>{
      await p.clock.setFixedTime(new Date(date));
      await b.selectOption('da-lat');
      await sheet.locator('.tm-compare-evidence[data-place="da-lat"]').waitFor();
      await b.selectOption(second);
      await sheet.locator('.tm-compare-evidence[data-place="'+second+'"]').waitFor();
    };
    await changeDate('2026-12-30T10:00:00+07:00');
    const menus=sheet.locator('.tm-cafe-facts');
    await menus.nth(1).waitFor();
    const budget=sheet.locator('input[inputmode=numeric]');
    assert.equal(await budget.inputValue(),'');
    await budget.fill('90000');
    assert.match(await menus.first().innerText(),/Trong mức chi/);
    assert.match(await menus.nth(1).innerText(),/Vượt mức chi/);
    await b.selectOption('da-lat');
    await sheet.locator('.tm-compare-evidence[data-place="da-lat"]').waitFor();
    assert.equal(await budget.inputValue(),'50000');
    // A ticket ceiling cannot be evaluated as a spending limit at the remaining café.
    assert.doesNotMatch(await menus.first().innerText(),/Trong mức chi|Tùy món|Vượt mức chi/);
    await b.selectOption(second);
    await menus.nth(1).waitFor();
    assert.equal(await budget.inputValue(),'90000');
    await changeDate('2027-04-01T10:00:00+07:00');
    await menus.nth(1).waitFor();
    assert((await menus.allTextContents()).every(text=>text.includes('Cần cập nhật') && !text.includes('₫')));
    assert.equal(await budget.count(),0);
    await changeDate(fixture.asOf);
    await shared.waitFor();
    assert.equal(await menus.count(),0);
    await cards.first().getByRole('link',{name:'Xem hỏi đáp tại đây'}).click();
    await p.locator('#questions').waitFor();
    assert.equal(new URL(p.url()).pathname,'/places/'+first);
    assert.deepEqual(writes,[]);
    await record({id:'A14',width,places:[first,second],arrival:missing.input.arrival,admissionLimitVnd:50000,
      hours:'unknown',admission:'unknown',straightLineMetres:191,travelTime:'unknown',initialDetailReads:openingReads,
      sharedMissing:true,reselected:true,collapsedByDefault:true,keyboardDisclosure:true,light,dark,large,writes:0});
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
    await p.unroute(routeURL,routeFailure);
    await p.clock.setFixedTime(new Date());
  }
}
