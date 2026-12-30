import assert from 'node:assert/strict';
import {makePhotoPost,call} from '../m6-pilot.mjs';
import {ownerOf,newPlan,key} from './trip-fixture.mjs';

// Observe actual Web Animations and CSS events. Record names and times only.
function observe() {
  window.trace=[];
  window.wideLayers=[];
  window.movingTiles=0;
  // Measure frame gaps while TripMate transitions run. A synthetic Edge run
  // measures this test environment only, never the traveller's device.
  window.motionFrames=[];
  window.wholeFeedFades=0;
  window.exploreArrivals=[];
  let running=false;
  const active=new Set();
  function sample(animation) {
    active.add(animation);
    const done=()=>active.delete(animation);
    animation.finished.then(done,done);
    if(running)return;
    running=true;
    const frames=[];
    const group={frames,start:animation.id};
    window.motionFrames.push(group);
    let previous;
    function frame(time) {
      if(previous!==undefined)frames.push(Math.round((time-previous)*10)/10);
      previous=time;
      if(frames.length<180 && active.size){
        requestAnimationFrame(frame);
      }else running=false;
    }
    requestAnimationFrame(frame);
  }
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(...args) {
    const item=animate.apply(this,args);
    if (item.id.startsWith('tm-')) {
      if(item.id.startsWith('tm-arrive-') && this.matches('.tm-feed-page,.tm-feed'))window.wholeFeedFades++;
      if(location.pathname==='/explore' && item.id.startsWith('tm-arrive-')){
        window.exploreArrivals.push(this.matches('.tm-explore-header')?'search':'other');
      }
      if(innerWidth>=1024 && item.id.startsWith('tm-arrive-') &&
        this.matches('.tm-screen,.tm-profile-grid,.tm-studio-map,.tm-feed,.tm-trip-content,.tm-settings-content')){
        window.wideLayers.push(item.id);
      }
      if(this.matches('.tm-profile-grid > .tm-log-entry') && /^tm-(arrive|row)-profile$/.test(item.id))window.movingTiles++;
      sample(item);
      window.trace.push([item.id,item.effect.getTiming().duration]);
    }
    return item;
  };
  document.addEventListener('animationstart',e=>{
    if(e.animationName.startsWith('tm-'))window.trace.push([e.animationName,e.elapsedTime]);
  },true);
}

export async function run({p,record,shot,wait,dir,browser,baseURL}) {
  const owner=await ownerOf(p);
  const trip=await newPlan(owner);
  await trip.add({title:'Cà phê bên hồ',time:'08:30',placeId:'da-lat'});
  const post=await call(owner,'/v1/community',{operationId:key(),kind:'status',purpose:'question',
    body:'Có chỗ nào ngắm bình minh trên vịnh từ bờ không?',visibility:'public',placeIds:['ha-long'],mediaIds:[],guideId:null});
  for(const [name,label,body] of [
    ['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0','Một ngày ở Cửa Vạn'],
    ['m6-rock','Đảo · Radek Kucharski · CC BY 2.0','Giữa những đảo đá'],
    ['ha-long','Vịnh · lumoplank · CC0','Hạ Long trong nắng'],
  ])await makePhotoPost(owner,{body,files:[[name,label]],placeIds:['ha-long'],sharedVisit:'ha-long'});

  const errors=[];
  p.on('pageerror',e=>errors.push(e.name));
  p.setDefaultTimeout(9500);
  await p.addInitScript(observe);
  const reset=()=>p.evaluate(()=>{window.trace=[]});
  const observed=()=>p.evaluate(()=>window.trace);
  const expectMotion=async(...names)=>{
    await p.waitForFunction(list=>list.every(name=>window.trace.some(([key])=>key===name)),names,{timeout:2100})
      .catch(async()=>assert.fail(JSON.stringify({names,observed:await observed()})));
  };
  const labels=['Ảnh','Bài chữ','Bưu thiếp · Check-in đã chia sẻ','Cẩm nang'];
  const tabs=p.locator('.tm-profile-tabs');
  const choose=i=>tabs.getByRole('button',{name:labels[i],exact:true}).click();
  const data=p.locator('.tm-profile-grid[data-content=text]');
  const top=async()=>Math.round((await tabs.boundingBox()).y);
  const menu=p.locator('#tm-create-actions');
  const plus=p.locator('[data-create-trigger]:visible');
  const primary=(page,wide,route)=>page.locator((wide?'.tm-topbar':'.tm-mobile-bottom')+' a.tm-nav-link[href^="/'+route+'"]').first();
  const clean=async()=>{
    await wait(420);
    assert.deepEqual(await p.evaluate(()=>document.getAnimations().filter(a=>a.id.startsWith('tm-')).map(a=>a.id)),[]);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  };
  try {
    for(const width of [390,1440]) {
      const wide=width>1023;
      await p.setViewportSize({width,height:wide?900:844});
      await p.emulateMedia({reducedMotion:'no-preference',colorScheme:wide?'dark':'light'});
      await p.goto('/profile?view=photos');
      await p.locator('.tm-profile-grid[data-content=photos] img').first().waitFor();
      await clean();
      assert.ok(!(await observed()).some(([key])=>key.startsWith('tm-arrive-')));
      const y=await top();
      await reset();await choose(1);await data.waitFor();
      await expectMotion('tm-selection','tm-arrive-profile','tm-row-profile');
      assert.equal(await p.evaluate(()=>window.movingTiles),Math.min(3,await data.locator(':scope > .tm-log-entry').count()));
      assert.equal(await data.locator('.tm-log-entry').evaluateAll(nodes=>
        nodes.some(node=>getComputedStyle(node).animationName.includes('tm-line-in'))),false);
      assert.equal(await data.locator('[data-text-only=false]').count(),0);
      assert.ok(Math.abs(await top()-y)<2);
      await clean();
      await shot(p,'text-'+width);
      const note=data.locator('[data-feed-id="'+post.id+'"]');
      await reset();await note.click();
      await p.locator('dialog.tm-dialog-post-detail[open]').waitFor();
      await p.goBack();await note.waitFor();await clean();
      assert.ok(!(await observed()).some(([key])=>key.startsWith('tm-arrive-')));
      await choose(2);await p.locator('.tm-studio-map').waitFor();
      await choose(3);await wait(160);
      assert.ok(Math.abs(await top()-y)<2,'stable highlights and tabs');
      for(const i of [0,1,0,1])await choose(i);
      await clean();
      assert.equal(await tabs.locator('[aria-pressed=true]').getAttribute('aria-label'),'Bài chữ');
      assert.equal(new URL(p.url()).searchParams.get('view'),'text');
      await reset();await plus.click();await menu.waitFor();
      await expectMotion('tm-menu-label');
      await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
      assert.ok(await plus.evaluate(el=>el===document.activeElement));
      await reset();await primary(p,wide,'community').click();
      await p.locator('.tm-feed-page .tm-feed').waitFor();await expectMotion('tm-arrive-tab');
      await reset();await p.locator('.tm-community-header button').nth(1).click();
      await expectMotion('tm-arrive-feed','tm-selection-slide');await clean();
      assert.equal(await p.evaluate(()=>window.wholeFeedFades),0,'Do not fade the whole photo stream');
      const gaps=await p.evaluate(()=>window.motionFrames.flatMap(g=>g.frames).sort((a,b)=>a-b));
      assert(gaps.length>0,'No transition frame timings recorded');
      const spans=await p.evaluate(()=>window.motionFrames.filter(g=>g.frames.length).map(g=>({
        start:g.start,count:g.frames.length,worst:Math.max(...g.frames),
      })));
      const frames={spans,samples:gaps.length,over33ms:gaps.filter(g=>g>33.4).length,
        median:gaps[Math.floor(gaps.length/2)],p95:gaps[Math.floor(gaps.length*.95)],worst:gaps.at(-1)};
      await record({width,profile:true,overlay:true,quickCreate:true,feed:true,frames});

      // Check a repeat visit separately. Keep the first result above, including
      // work the browser does for the very first paint of the stream.
      const sources=p.locator('.tm-community-header button');
      await sources.first().click();
      await p.locator('.tm-feed-entry').first().waitFor();
      await clean();
      await primary(p,wide,'profile').click();
      await tabs.waitFor();
      await clean();
      await p.evaluate(()=>{window.motionFrames=[];window.trace=[]});
      await primary(p,wide,'community').click();
      await p.locator('.tm-feed-page .tm-feed').waitFor();
      await expectMotion('tm-arrive-tab');
      assert.equal(await sources.first().getAttribute('aria-pressed'),'true');
      await reset();
      await sources.nth(1).click();
      await expectMotion('tm-arrive-feed','tm-selection-slide');
      await clean();
      const warm=await p.evaluate(()=>window.motionFrames.flatMap(g=>g.frames).sort((a,b)=>a-b));
      assert(warm.length>0);
      assert.equal(await p.locator('.tm-community-header button').nth(1).getAttribute('aria-pressed'),'true');
      await record({width,repeatVisit:true,samples:warm.length,p95:warm[Math.floor(warm.length*.95)],worst:warm.at(-1)});

      const checkLayers=async()=>assert.deepEqual(await p.evaluate(()=>window.wideLayers),[]);
      await checkLayers();
      if(wide){
        await reset();
        await primary(p,true,'trips').click();
        await p.locator('.tm-trips-home').waitFor();
        await expectMotion('tm-arrive-tab','tm-selection-slide');
        await primary(p,true,'community').click();
        await p.locator('.tm-community-header').waitFor();
        await clean();
        await checkLayers();
        assert.equal(await primary(p,true,'community').getAttribute('aria-current'),'page');
        await record({width,sidebar:true,wholePageFades:0});
      }
      await reset();
      await primary(p,wide,'explore').click();
      await p.locator('.tm-explore-search input[type=search]').waitFor();
      await expectMotion('tm-arrive-tab');
      await clean();
      assert.deepEqual(await p.evaluate(()=>window.exploreArrivals),['search']);
      await checkLayers();
      await record({width,explore:true,searchOnly:true});

      await p.goto(trip.path);
      const days=p.locator('.tm-plan-day-list button');
      await days.nth(1).waitFor();await reset();await days.nth(1).click();
      await expectMotion('tm-panel-day','tm-selection-slide');
      await reset();await p.locator('.tm-trip-tabs a[href*="/expenses"]').click();
      await expectMotion('tm-arrive-workspace','tm-selection-slide');
      await clean();await checkLayers();await record({width,workspace:true,day:true});

      await p.goto('/settings');
      const privacy=p.locator('.tm-settings-nav a[href="/settings/privacy"]');
      await privacy.waitFor();await reset();await privacy.click();
      await p.waitForURL('**/settings/privacy');await expectMotion('tm-arrive-forward','tm-heading-forward');
      await reset();await p.goBack();await privacy.waitFor();await expectMotion('tm-arrive-back');
      await clean();await checkLayers();await record({width,settings:true,back:true});

      await p.goto('/inbox');await p.locator('.tm-inbox-list .tm-segments').waitFor();
      await reset();await p.locator('.tm-inbox-list .tm-segments button').last().click();
      await expectMotion('tm-panel-mailbox','tm-selection-slide');
      await reset();await p.locator('.tm-inbox-list [type=search]').fill('Huế');
      await wait(260);
      assert.ok(!(await observed()).some(([key])=>/^tm-(arrive|panel|heading|row)/.test(key)));
      await p.goto('/profile?view=photos');await tabs.waitFor();
      await p.emulateMedia({reducedMotion:'reduce'});await reset();
      await choose(1);await note.waitFor();
      await plus.click();await menu.waitFor();await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
      await primary(p,wide,'trips').click();await p.locator('.tm-trips-home').waitFor();await clean();
      await primary(p,wide,'explore').click();await p.locator('.tm-explore-header').waitFor();await clean();
      assert.deepEqual((await observed()).filter(([key])=>/^tm-(arrive|panel|heading|row|selection|menu-label)/.test(key)),[]);
      await record({width,inbox:true,typing:true,reduced:true});
    }
    if(process.env.TRIPMATE_MOTION_FILM==='on') {
      for(const width of [390,1440]) {
        const wide=width>1023,viewport={width,height:wide?900:844};
        const context=await browser.newContext({baseURL,viewport,ignoreHTTPSErrors:true,locale:'vi-VN',
          timezoneId:'Asia/Ho_Chi_Minh',storageState:await p.context().storageState({indexedDB:true}),
          colorScheme:wide?'dark':'light',reducedMotion:'no-preference',recordVideo:{dir,size:viewport}});
        await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
        const tab=await context.newPage();
        tab.setDefaultTimeout(9000);
        const film=tab.video();
        try {
          await tab.goto('/profile?view=photos');
          await tab.locator('.tm-profile-grid img').first().waitFor();await wait(940);
          for(const i of [1,2,3,0]){
            await tab.locator('.tm-profile-tabs button').nth(i).click();
            await wait(1250);
          }
          await tab.locator('[data-create-trigger]:visible').click();await wait(1060);
          await tab.keyboard.press('Escape');await wait(650);
          await primary(tab,wide,'community').click();
          await tab.locator('.tm-feed').waitFor();await wait(1200);
          await primary(tab,wide,'profile').click();await wait(1250);
        }finally{await context.close()}
        await film.saveAs(dir+'/motion-'+width+'.webm');
        await film.delete();
      }
    }
    assert.deepEqual(errors,[]);
    await record({errors});
  } catch(error) {
    await shot(p,'failure').catch(()=>{});
    await record({error:error.message.slice(0,650),errors,trace:await observed()});
    throw error;
  }
}