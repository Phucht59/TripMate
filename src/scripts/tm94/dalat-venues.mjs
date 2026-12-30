import assert from 'node:assert/strict';
import {ownerOf} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';

export async function checkVenues({p,shot,record,baseURL},width){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const owner=await ownerOf(p);
  const details=await call(owner,'/v1/places/da-lat');
  const note=details.notes.find(row=>row.id==='ca-phe');
  assert.deepEqual(note.venues,[{name:'Cà phê Tùng',placeId:'vn-ca-phe-tung'},{name:'Là Việt',noteId:'la-viet'}]);
  const multi='/places/da-lat?note=ca-phe';
  const choices=p.locator('.tm-note-detail .tm-venue-choices');
  await p.goto(multi);
  const one=choices.getByRole('link',{name:'Cà phê Tùng'});
  await one.waitFor();
  assert.equal(await one.getAttribute('href'),'/places/vn-ca-phe-tung');
  await one.scrollIntoViewIfNeeded();
  await shot(p,'dalat-cafes-'+width);
  await one.click();
  await p.getByRole('heading',{level:1,name:'Cà phê Tùng',exact:true}).waitFor();
  await p.goBack();
  await choices.getByRole('link',{name:/Là Việt/}).click();
  await p.waitForURL(url=>url.searchParams.get('note')==='la-viet');
  await p.locator('.tm-note-detail h3').filter({hasText:'Là Việt Coffee'}).waitFor();
  await choices.getByText('Chưa có ghim riêng',{exact:true}).waitFor();
  assert.equal(await choices.locator('a').count(),0);
  assert.equal(await p.locator('.tm-note-detail [href*="directions"]').count(),0);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await shot(p,'dalat-coffee-unpinned-'+width);
  await record({id:'A15',width,options:2,canonical:true,areaUsedAsPin:false,articlePreserved:true});
}

export async function checkNear({p,record,shot},width){
  await p.context().grantPermissions([],{origin:'https://127.0.0.1:4173'});
  const probe=await p.context().newPage();
  await probe.setViewportSize(p.viewportSize());
  await probe.addInitScript(()=>{
    window.locationRequests=0;
    for(const method of ['getCurrentPosition','watchPosition']){
      const original=navigator.geolocation[method].bind(navigator.geolocation);
      navigator.geolocation[method]=(...args)=>{window.locationRequests++;return original(...args)};
    }
  });
  try{
    p=probe;
    await p.goto('/explore');
    await p.locator('.tm-moment').first().waitFor();
    const field=p.locator('.tm-explore-search input[type=search]').first();
    const anchor='Dalat Palace Heritage Hotel';
    const term='cà phê gần '+anchor;
    const wait=p.waitForResponse(r=>{
      const url=new URL(r.url());
      return url.pathname==='/v1/places' && url.searchParams.get('query')===term;
    });
    await field.fill(term);
    const {items}=await (await wait).json();
    assert(items.length>=2);
    for(const item of items){
      assert.equal(item.destination,'Đà Lạt');
      assert.equal(item.category,'Cà phê');
      assert.match(item.lead,/Dalat Palace Heritage Hotel.*theo đường thẳng/i);
      assert.equal(item.nearby.anchor,anchor);
      assert(item.nearby.meters>=0 && item.nearby.meters<=2000);
      await p.locator('.tm-moment[data-result="place-'+item.id+'"]').first().waitFor();
    }
    assert.equal(await p.evaluate(async()=>(await navigator.permissions.query({name:'geolocation'})).state),'denied');
    const landmark=p.locator('.tm-search-landmark');
    await landmark.filter({hasText:anchor}).waitFor();
    await field.press('Enter');
    await p.locator('.tm-moment[data-nearby]').first().waitFor();
    const inspect=async()=>{
      const card=p.locator('.tm-moment[data-nearby]').first();
      const map=card.locator('.tm-location-link');
      await map.waitFor();
      assert.doesNotMatch(await card.innerText(),/Dalat Palace|Cách ghim/);
      assert.match(await map.innerText(),/\d+ m/);
      const category=landmark.locator('.tm-vicinity-title h2');
      assert.equal(await category.innerText(),'4 quán cà phê');
      assert.deepEqual(await landmark.locator('.tm-venue-type').allTextContents(),[
        'Ven hồ Xuân Hương','Gần Trần Quốc Toản','Gần Phan Bội Châu','Khu Hòa Bình',
      ]);
      assert(await category.evaluate(el=>el.clientWidth>=el.scrollWidth-1),'Category should fit in full');
      assert.match(await map.getAttribute('aria-label'),/đường thẳng.*Dalat Palace/);
      const geometry=await card.evaluate(el=>{
        const box=q=>el.querySelector(q).getBoundingClientRect();
        const save=box('.tm-save-action'),pin=box('.tm-location-link'),title=box('a strong');
        return {top:Math.round(el.getBoundingClientRect().top),overflow:document.documentElement.scrollWidth-innerWidth,
          minTarget:Math.min(save.width,save.height,pin.width,pin.height),
          clear:(pin.top>=title.bottom-1 || pin.left>=title.right-1) && (pin.right<=save.left+1 || pin.top>=save.bottom-1 || save.top>=pin.bottom-1)};
      });
      assert(geometry.overflow<=1 && geometry.clear && geometry.minTarget>=43.5,JSON.stringify(geometry));
      return geometry;
    };
    const sketch=landmark.locator('.tm-neighbourhood[data-ready=true]');
    const inspectPins=async()=>{
      const pins=sketch.locator('.tm-number-pin');
      await pins.last().waitFor();
      assert.deepEqual(await pins.allTextContents(),['1','2','3','4']);
      assert.deepEqual(await landmark.locator('.tm-vicinity-row .tm-index').allTextContents(),['1','2','3','4']);
      assert.match(await landmark.locator('.tm-vicinity-origin').innerText(),/theo đường thẳng/);
      assert.match(await landmark.locator('.tm-vicinity-row').nth(2).innerText(),/Phan Bội Châu/);
      const hitboxes=await pins.evaluateAll(els=>els.map(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return {x,y,width,height,button:el.contains(document.elementFromPoint(x+width/2,y+height/2))};
      }));
      for(const [i,pin] of hitboxes.entries()){
        assert(pin.button && pin.width>=44 && pin.height>=44,JSON.stringify(hitboxes));
        assert(hitboxes.slice(0,i).every(other=>Math.abs(pin.x-other.x)>=43.9 || Math.abs(pin.y-other.y)>=43.9));
        assert((await pins.nth(i).getAttribute('aria-label')).includes(items[i].name));
      }
      assert.equal(await sketch.locator('.tm-sketch-credit').getAttribute('href'),'https://www.openstreetmap.org/copyright');
      // A displaced number is only useful if a tap at the actual venue or
      // anywhere along the leader still selects that same result.
      const misses=await sketch.evaluate(root=>{
        const rect=root.getBoundingClientRect();
        const hit=(x,y)=>document.elementFromPoint(rect.left+x,rect.top+y)?.closest('.tm-number-pin')?.textContent ?? '-';
        return [...root.querySelectorAll('.tm-pin-leaders line')].flatMap(line=>{
          const [x,y,px,py]=['x2','y2','x1','y1'].map(k=>Number(line.getAttribute(k)));
          const number=hit(x,y);
          if(number==='-')return [{width:innerWidth,number,actual:'missing center'}];
          const samples=[[px,py],[(px+x)/2,(py+y)/2],[px+3,py],[px-3,py],[px,py+3],[px,py-3]];
          return samples.flatMap(([a,b])=>hit(a,b)===number?[]:[{width:innerWidth,number,actual:hit(a,b)}]);
        });
      });
      assert.deepEqual(misses,[],'Venue dot opens a different pin '+JSON.stringify(misses));
    };
    await inspectPins();
    const layout=await inspect();
    const summary=p.locator('.tm-search-scope');
    const checkScope=async()=>{
      assert.equal(await field.inputValue(),term);
      assert.equal(await summary.isVisible(),width===390);
      if(width!==390)return;
      assert.deepEqual(await summary.locator('span').allTextContents(),['cà phê','Đà Lạt']);
      assert(await summary.locator('span').evaluateAll(parts=>parts.every(el=>el.scrollWidth<=el.clientWidth+1)));
      assert(await summary.evaluate(el=>{
        const term=el.firstElementChild.getBoundingClientRect();
        const city=el.lastElementChild.getBoundingClientRect();
        const pin=el.querySelector('svg').getBoundingClientRect();
        return Math.abs((term.top+term.bottom-city.top-city.bottom)/2)<2 &&
          Math.abs((pin.top+pin.bottom-city.top-city.bottom)/2)<3 && city.height<25;
      }),'The pin and city should share the search baseline');
      assert(!await landmark.locator('.tm-origin-city').isVisible());
      await field.click();
      assert(!await summary.isVisible());
      assert.equal(await field.inputValue(),term);
      assert.equal(await field.evaluate(el=>getComputedStyle(el).opacity),'1');
      await field.press('Enter');
      await summary.waitFor();
    };
    await checkScope();
    const compare=landmark.getByRole('button',{name:'So sánh',exact:true});
    const other=p.locator('.tm-other-sources');
    const optional=other.locator('summary');
    const openMap=other.getByRole('button',{name:'Tìm trên bản đồ',exact:true});
    await optional.waitFor({state:'attached'});
    assert(!await openMap.isVisible());
    assert(!await p.locator('.tm-understood').count());
    assert.equal(await p.locator('.tm-filter-line .tm-data-suggest').count(),1);
    await compare.waitFor();
    const photo=p.locator('.tm-vicinity-origin img');
    await photo.evaluate(el=>el.decode());
    assert.match(await photo.getAttribute('src'),/dalat-palace\.webp/);
    assert.equal(await landmark.locator('.tm-vicinity-origin a').getAttribute('href'),'/places/dalat-palace');
    assert.equal(await landmark.locator('.tm-vicinity-row img, .tm-compass-rose').count(),0);
    const typography=await landmark.evaluate(async el=>{
      await document.fonts.ready;
      const face=getComputedStyle(el.querySelector('.tm-vicinity-row strong')).fontFamily;
      const files=performance.getEntriesByType('resource').filter(r=>/inter-.*\.woff2/.test(r.name));
      return {face,loaded:Array.from(document.fonts).filter(f=>f.family.includes('Inter Variable') && f.status==='loaded').length,
        files:files.map(f=>({file:new URL(f.name).pathname.split('/').pop(),bytes:f.encodedBodySize}))};
    });
    assert(typography.face.includes('Inter Variable') && typography.loaded>=2,JSON.stringify(typography));
    await shot(p,'dalat-near-'+width);
    const hero=await sketch.boundingBox();
    assert((await photo.boundingBox()).height<=54);
    const list=await p.locator('.tm-vicinity-list').boundingBox();
    assert(width===390 ? list.y>=hero.y+hero.height-1 : hero.x>=list.x+list.width-1);
    const fits=async()=>assert(await p.locator('.tm-moment[data-nearby]').nth(3).evaluate(el=>
      el.getBoundingClientRect().bottom<=document.querySelector('.tm-mobile-bottom').getBoundingClientRect().top-8));
    if(width===390)await fits();
    const buttons=sketch.locator('.tm-number-pin');
    const callout=p.locator('.tm-atlas .tm-place-callout a');
    const opened=[];
    for(const [index,item] of items.entries()){
      const pin=buttons.nth(index);
      if(index===1){
        await pin.focus();
        await landmark.locator('.tm-vicinity-row[data-hot=true]').filter({hasText:item.name}).waitFor();
        const bearing=sketch.locator('.tm-vicinity-bearing');
        await bearing.waitFor({state:'attached'});
        assert(await bearing.evaluate(path=>Number.isFinite(path.getTotalLength()) && path.getTotalLength()>0));
        await shot(p,'nearby-selected-'+width);
        await pin.press('Enter');
      }else await pin.click();
      await callout.waitFor();
      assert.equal(await callout.getAttribute('href'),'/places/'+item.id);
      await p.locator('.tm-atlas-toggle').click();
      await sketch.waitFor();
      assert.equal(await field.inputValue(),term);
      opened.push(item.id);
    }
    await compare.click();
    const compareDialog=p.getByRole('dialog',{name:'So sánh địa điểm'});
    await compareDialog.waitFor();
    const marker=compareDialog.locator('.tm-compare-landmark');
    assert.match(await marker.innerText(),/Dalat Palace/);
    const distances=compareDialog.locator('.tm-compare-origin');
    const ratios=async()=>distances.locator('.tm-compare-range i').evaluateAll(nodes=>nodes.map(n=>Number(n.style.transform.slice(7,-1))));
    const bars=await ratios();
    assert.equal(bars.length,2);
    assert.equal(await compareDialog.locator('.tm-compare-origin[data-closer=true]').count(),1);
    assert(bars.every(x=>x>0 && x<=1) && Math.max(...bars)===1);
    await shot(p,'compare-origin-'+width);
    const left=compareDialog.locator('.tm-compare-head select').first();
    await left.selectOption(items.at(-1).id);
    const updated=await ratios();
    assert.equal(updated[0],1);
    assert(updated[1]<1);
    assert(await compareDialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await p.keyboard.press('Escape');
    await p.getByRole('dialog',{name:'So sánh địa điểm'}).waitFor({state:'hidden'});
    let outgoing=0;
    p.on('request',req=>{if(new URL(req.url()).pathname.endsWith('/world/landmarks'))outgoing++});
    await optional.click();
    await openMap.waitFor();
    await other.getByText(/Photon/).waitFor();
    await optional.click();
    assert(!await openMap.isVisible());
    assert.equal(outgoing,0);
    await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    const sizes=[];
    if(width===1440){
      for(const [w,h] of [[320,700],[360,800],[390,844],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]]){
        await p.setViewportSize({width:w,height:h});
        await p.emulateMedia({colorScheme:w===430 || w===1440?'dark':'light',reducedMotion:'reduce'});
        await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        await p.waitForTimeout(290);
        await inspectPins();
        assert(await landmark.evaluate(el=>el.scrollWidth<=el.clientWidth+1 &&
          document.documentElement.scrollWidth<=innerWidth+1),'horizontal scroll at '+w);
        assert.equal(await p.locator('.tm-credit-osm:visible').count(),0);
        if(w===1024){
          assert(await summary.isVisible());
          const a=await landmark.locator('.tm-vicinity-list').boundingBox();
          const b=await sketch.boundingBox();
          assert(b.x>=a.x+a.width-1 && a.y+a.height<h,JSON.stringify([a,b]));
        }
        await shot(p,'dalat-near-width-'+w);
        sizes.push(w);
      }
      await p.setViewportSize({width,height:900});
      await p.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
    }
    if(width===390){
      // The photo is the location link. Keep the anchor and all four rows on screen.
      assert(hero.y<300 && layout.top<480);
      await p.locator('.tm-explore-search').scrollIntoViewIfNeeded();
      await p.setViewportSize({width:320,height:700});
      await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
      await p.waitForTimeout(350);
      await inspect();
      await checkScope();
      assert(await landmark.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await shot(p,'dalat-near-dark-320');
      await inspectPins();
      await fits();
      await p.setViewportSize({width:390,height:844});
    }
    // Exercise the small source and the full-size fallback failing in sequence.
    await photo.dispatchEvent('error');
    if(await photo.count())await photo.dispatchEvent('error');
    await photo.waitFor({state:'detached'});
    assert.equal(await landmark.locator('.tm-vicinity-origin strong').innerText(),anchor);
    await inspect();
    assert.equal(await landmark.locator('.tm-vicinity-row').count(),items.length);
    await landmark.getByRole('button',{name:/Bỏ mốc tìm kiếm/}).click();
    assert.equal(await field.inputValue(),'cà phê');
    assert.equal(await summary.count(),0);
    await landmark.waitFor({state:'hidden'});
    assert.equal(await p.evaluate(()=>window.locationRequests),0);
    await record({id:'C09',width,anchor,permission:'denied',places:items.length,straightLine:true,layout,sizes,opened,typography,interactivePins:items.length,compactQuery:width===390,coverFallback:true,comparison:true,externalLookups:outgoing,removedAnchor:true,locationRequests:0});
  }finally{
    await probe.context().clearPermissions();
    await probe.close();
  }
}
