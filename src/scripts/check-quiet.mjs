// Run from src. The Android target is the isolated API 35 AVD from check-android-v5.
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

// --transport explicitly exercises public search and routing with public QA landmarks.
const audit=process.argv.includes('--audit');
const timing=process.argv.includes('--hours');
const pins=timing || process.argv.includes('--pins');
const transport=pins || process.argv.includes('--transport');
const android=process.argv.includes('--android');
const origin='http://127.0.0.1:4188';
const adb=(...args)=>execFileSync('adb',['-s','emulator-5584',...args],{maxBuffer:16000000});
const list=items=>({items,nextCursor:null});
const {catalog}=await import('../services/api/src/catalog.ts');
const places=['dai-noi','thien-mu','son-tra','hoi-an','da-lat','ha-long'].map((id,n)=>({
  ...catalog.get(id),time:['08:00','16:00','06:30','18:15'][n]
}));
const author={handle:'mai-an',displayName:'Mai An',tastes:['Đi bộ','Nhiếp ảnh'],bio:'Mình thích những thành phố có sông và những buổi chiều không cần xem giờ.'};
const guide={id:'central',title:'Ba ngày qua miền Trung',cover:places[0].photo,destination:'Miền Trung',version:1,author,visibility:'public',
 publishedAt:Date.now()-86400000,summary:'Mình dành ngày đầu ở Huế, men theo đường biển vào Đà Nẵng rồi khép lại chuyến đi ở Hội An.',
 itinerary:[[0,1],[2],[3]].map((ns,i)=>({label:'Ngày '+(i+1),placeIds:ns.map(n=>places[n].id),stops:ns.map(n=>({placeId:places[n].id,title:places[n].name,time:places[n].time}))}))};
const activities=guide.itinerary.flatMap((day,k)=>day.stops.map(stop=>({...stop,id:stop.placeId,date:'2027-06-1'+(k+2)})));
const posts=[3,1,2].map((n,k)=>({id:'post-'+k,kind:'photo',author,visibility:'public',mediaIds:[k===0?'hoi-an-evening':places[n].id],location:places[n].destination,
 body:['Khi phố lên đèn. Mình rẽ vào một con hẻm nhỏ khi những chiếc đèn đầu tiên vừa sáng. Mùi bánh nướng theo gió bay ra tận bờ sông.','Chiều bên sông Hương.','Một vòng qua núi.'][k],heartCount:128,hearted:false,createdAt:Date.now()-7200000,trip:null,placeIds:[]}));
const trip={id:'central',revision:1,title:'Miền Trung cùng bạn',destination:'Miền Trung',state:'OPEN',startDate:'2027-06-12',endDate:'2027-06-14',timezone:'Asia/Ho_Chi_Minh'};
const routes=[
 ['community','.tm-photo-story img'],['explore','.tm-atlas-row'],['places/dai-noi','.tm-place-intro'],
 ['guides/central','.tm-guide-cover'],['trips/central/planner','.tm-plan-timeline'],['u/mai-an','.tm-profile-feature']
];
async function exercise(p,dir){
 if(audit)dir=dir.replace('.local/quiet/app','.local/audit-ui');
 if(transport)dir=dir.replace('.local/quiet/app',timing?'.local/hours':pins?'.local/pins':'.local/modes');
 const errors=[];
 const schedule=structuredClone(activities);
 const model={...trip};
 const testPosts=audit?[{...posts[0],placeIds:['hoi-an']},...posts.slice(1)]:posts;
 const writes=[];
 if(transport)p.on('response',res=>{
   if(/valhalla1|photon\.komoot/.test(res.url()))console.log(new URL(res.url()).hostname,res.status());
 });
 const streets=process.argv.includes('--streets');
 // The large matrix exercises network failure without requesting public tiles.
 const blockTiles=route=>route.abort();
 await p.route('https://tile.openstreetmap.org/**',blockTiles);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await mkdir(dir,{recursive:true});
 await p.route('**/v1/**',async r=>{
  const path=new URL(r.request().url()).pathname.slice(3);
  if(audit && path==='/trips/copy'){
    const request=r.request().postDataJSON();
    assert.equal(request.guideId,guide.id);
    assert.equal(request.version,guide.version);
    writes.push(request);
    return r.fulfill({json:{id:trip.id}});
  }
  if((audit||transport) && path.startsWith('/operations/'))return r.fulfill({status:404,json:{code:'unavailable',requestId:'qa'}});
  if((audit||transport) && path==='/trips/central/apply'){
    const {mutation}=await import('../packages/api-contract/journey.ts');
    const input=mutation.parse(r.request().postDataJSON());
    assert.equal(input.baseRevision,model.revision);
    if(input.action==='save-stop'){
      if(audit)writes.push(input);else assert(input.fields.coordinates);
      const prior=schedule.findIndex(s=>s.id===input.stopId);
      const row={...input.fields,id:input.stopId};
      if(prior<0)schedule.push(row);
      else schedule[prior]=row;
    }else if(input.action==='reorder-day'){
      const {reorderDay}=await import('../services/api/src/trips.ts');
      const {stops}=reorderDay(schedule,input.stopIds,model.revision+1,'OWNER',input.times);
      schedule.splice(0,schedule.length,...stops);
    }else{
      assert.equal(input.action,'set-transport');
      schedule.find(x=>x.id===input.stopId).arrival=input.arrival;
    }
    console.log(input.action,input.arrival?.mode??input.fields?.coordinates??input.stopIds);
    return r.fulfill({json:{operationId:input.operationId,status:'confirmed',revision:++model.revision}});
  }
  if(path.includes('/media/'))return r.fulfill({body:await readFile('apps/web/public/assets/catalog/'+path.split('/').at(-1)+'.webp'),contentType:'image/webp'});
  const query=new URL(r.request().url()).searchParams.get('query');
  if(audit && query && ['/places','/guides'].includes(path)){
    return r.fulfill({json:list(path==='/places'?places.filter(place=>place.name.includes(query)):[])});
  }
  const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/profiles/mai-an':author,'/profiles/mai-an/featured-guide':{guide},
    '/trips':list([{id:trip.id,trip:model,role:'OWNER',available:true}]),
    '/trips/central/expenses/overview':{budget:null,actual:{},sharedActual:{},members:[{uid:'reader',name:'Linh'}],split:[],canManage:true},
    '/saved':list([{id:places[2].id,kind:'place',title:places[2].name,available:true}]),
    '/community':list(testPosts),'/places':list(places),'/guides':list([guide]),'/guides/central':guide,
    '/trips/central':{trip:model,activities:schedule,role:'OWNER'},'/trips/central/private':{stopNotes:{}},
    '/capabilities':{stories:true,media:true},'/posts/post-0':testPosts[0],
    ...Object.fromEntries(places.map(place=>['/places/'+place.id,place]))})[path]??(path.startsWith('/saved/')?null:list([]));
  await r.fulfill({body:JSON.stringify(json),contentType:'application/json'});
 });
 p.setDefaultTimeout(android?30000:14000);
 const pause=()=>p.waitForTimeout(android?1100:230);
 async function shot(name){
   await pause();
   if(name.includes('community'))await p.locator('.tm-photo-story img').first().waitFor();
   await p.waitForFunction(()=>Array.from(document.images).every(img=>{
     const r=img.getBoundingClientRect();
     return r.top>=innerHeight || !r.width || r.bottom<=0 || (img.complete && img.naturalWidth>0);
   }));
   if(android){
     // Wait for Chrome's compositor as well as the DOM before screencap.
     await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
     // Chrome briefly offers translation on the first navigation.
     await p.waitForTimeout(name.includes('community')?6500:1400);
   }
   const path=dir+'/'+name+'.png';
   if(android)await writeFile(path,adb('exec-out','screencap','-p'));else await p.screenshot({path});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
 }
 async function hit(target){
  const el=p.locator(target).first();
  if(android){
    await el.evaluate(node=>node.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
    await pause();
    assert(await el.evaluate(node=>{
      const rect=node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    }),target+' covered');
    const box=await el.boundingBox();
    assert(box);
    const session=await p.context().newCDPSession(p);
    try{
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }finally{await session.detach()}
   }else await el.click();
  await pause();
 }
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 if(audit){
   const jump=async path=>{
     await p.evaluate(path=>{history.pushState({},'','/'+path);dispatchEvent(new PopStateEvent('popstate'));window.scrollTo(0,0)},path);
     await pause();
   };
   await p.locator('.tm-byline-place').first().waitFor();
   await hit('.tm-byline-place');
   await p.locator('.tm-place-insight a[href*="guides"]').waitFor();
   await hit('.tm-place-insight a[href*="guides"]');
   await p.locator('.tm-guide-visit[data-linked=true]').waitFor();
   assert.match(await p.locator('.tm-guide-day').innerText(),/Phố cổ Hội An/);
   await shot('linked-guide');
   if(!android){
     await hit('.tm-guide-nav button');
     await p.locator('.tm-place-intro').waitFor();
     await hit('.tm-guide-nav button');
     await p.locator('.tm-byline-place').first().waitFor();
     assert.match(await p.locator('.tm-byline-place').first().innerText(),/Hội An/);
     await hit('.tm-byline-place');
     await hit('.tm-place-insight a[href*="guides"]');
     await p.locator('.tm-guide-visit[data-linked=true]').waitFor();
   }
   await hit('.tm-guide-intro .tm-primary');
   await p.locator('.tm-linked-place').waitFor();
   assert.match(await p.locator('.tm-linked-place').innerText(),/Ngày 3/);
   await shot('copy');
   await hit('dialog[open] form .tm-primary');
   await p.locator('.tm-plan-timeline').waitFor();
   assert.equal(writes.length,1);
   await p.locator('.tm-transfer').first().waitFor();
   await hit('.tm-add-day-stop');
   const editor=p.locator('.tm-activity-note');
   const title=editor.locator('.tm-writing-title input');
   const time=editor.locator('.tm-slot-time input');
   await title.waitFor();
   await shot('add');
   if(android)await hit('.tm-writing-title input');
   await title.fill('Ăn trưa ở Huế');
   assert(await p.locator('.tm-plan-save button').isEnabled());
   if(android){
     await p.waitForTimeout(1600);
     await shot('keyboard');
     const room=await p.evaluate(()=>({viewport:visualViewport.height,top:visualViewport.offsetTop,bottom:document.querySelector('.tm-plan-save button').getBoundingClientRect().bottom}));
     console.log('keyboard',room);
     assert(room.bottom<=room.viewport+room.top+2);
     await title.blur();await pause();
   }
   await time.fill('12:00');
   await time.blur();
   assert.deepEqual(await editor.locator('ol time').allTextContents(),['08:00','12:00','16:00']);
   await shot('noon');
   if(!android && p.viewportSize().width<500){
     await p.evaluate(()=>document.documentElement.style.fontSize='200%');
     await pause();
     const over=await editor.evaluate(el=>[el,...el.querySelectorAll('summary,.tm-slot-editor,button')].filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.scrollWidth,n.clientWidth]));
     assert.deepEqual(over,[],'Clipped editor at 200%: '+JSON.stringify(over));
     await p.evaluate(()=>document.documentElement.style.fontSize='');
   }
   await time.fill('16:00');await time.blur();
   assert.match(await editor.locator('[data-clash=true]').innerText(),/Thiên Mụ/);
   assert(await editor.locator('.tm-overlap').isVisible());
   await shot('clash');
   await time.fill('');await time.blur();
   await hit('.tm-plan-save button');
   await editor.waitFor({state:'hidden'});
   assert.equal(writes.at(-1).fields.date,trip.startDate);
   assert.equal(writes.at(-1).fields.time,null);
   await p.locator('.tm-plan-step').filter({hasText:'Ăn trưa ở Huế'}).waitFor();
   await hit('.tm-add-day-stop');
   await hit('.tm-stop-field summary');
   await hit('.tm-saved-stops summary');
   await hit('.tm-saved-stops button.tm-place-match');
   assert.match(await title.inputValue(),/Sơn Trà/);
   await hit('.tm-stop-field:has(.tm-plan-notes) summary');
   await editor.locator('textarea').fill('Cả nhóm gặp ở cổng');
   await hit('.tm-plan-notes button:last-child');
   await editor.locator('textarea').fill('Nhớ mang máy ảnh');
   await editor.locator('textarea').blur();
   await hit('.tm-slot-date');
   await hit('.tm-slot-editor [role=group] button:nth-child(2)');
   await hit('.tm-plan-save button');
   await editor.waitFor({state:'hidden'});
   assert.equal(writes.at(-1).fields.date,'2027-06-13');
   assert.equal(writes.at(-1).fields.placeId,'son-tra');
   assert.equal(writes.at(-1).fields.sharedNote,'Cả nhóm gặp ở cổng');
   assert.equal(writes.at(-1).privateNote,'Nhớ mang máy ảnh');
   assert(!(await p.locator('.tm-plan-timeline').innerText()).includes('Nhớ mang máy ảnh'));
   if(!android && [390,1440].includes(p.viewportSize().width)){
     await jump('explore');
     await p.locator('.tm-explore-lead').waitFor();
     const search=p.locator('.tm-explore-search input');
     await search.fill('zzNoSuchPlace');
     await p.locator('.tm-manual-destination').waitFor();
     assert.equal(await p.locator('.tm-explore-lead').count(),0);
     await search.fill('Chùa Thiên Mụ');
     await p.locator('.tm-atlas-row').filter({hasText:'Chùa Thiên Mụ'}).waitFor();
     assert.equal(await p.locator('.tm-atlas-row').count(),1);
     for(const path of ['trips','trips/new','trips/central/expenses','trips/central/memories','trips/central/members','profile','saved','today','create','notifications','inbox','settings']){
       console.log(dir,path);await jump(path);await pause();
       await shot(path.replaceAll('/','-'));
     }
   }
   assert.deepEqual(errors,[]);
   console.log('audit passed',dir);return;
 }
 for(const [index,[path,selector]] of routes.entries()){
  if(transport && index!==0 && index!==4)continue;
  console.log(dir,path);
  if(index)await p.evaluate(path=>{history.pushState({},'','/'+path);dispatchEvent(new PopStateEvent('popstate'));window.scrollTo(0,0)},path);
  await p.locator(selector).first().waitFor();
  const compact=await p.evaluate(()=>innerWidth<1024);
  const waitForMap=async()=>{
   await p.locator('.tm-map-pin').first().waitFor();
   if(index===4)await p.locator('.tm-atlas[data-legs="3"]').waitFor();
   await p.waitForFunction(()=>{
     const el=document.querySelector('.tm-atlas[data-ready=true] canvas');
     return el && el.clientWidth>=Math.min(innerWidth*.8,300) && el.width>=el.clientWidth && el.height>=el.clientHeight;
   });
  };
  if(index===2 || (!compact && [1,4].includes(index)))await waitForMap();
  await p.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0)});
  if(index===4){
    await p.locator('.tm-transfer').first().waitFor();
    const y=await p.locator('.tm-plan-thumb').first().evaluate(el=>el.getBoundingClientRect().top);
    console.log(dir,'first stop',y);
    if(await p.evaluate(()=>innerWidth===390))assert(y<340);
  }
  await shot('0'+(index+1)+'-'+path.split('/')[0]);
  if(!android && p.viewportSize().width<=390){
    await p.evaluate(()=>document.documentElement.style.fontSize='200%');
    await pause();
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' overflow at double text size');
    if(index===0)assert(await p.locator('.tm-new-story,.tm-composer-trigger>button:first-child').evaluateAll(
      nodes=>nodes.length>0 && nodes.every(el=>el.scrollWidth<=el.clientWidth+1)
    ),'Clipped creation controls');
    if(index===3)assert(await p.locator('.tm-guide-cover h1').evaluate(el=>el.offsetHeight>=el.scrollHeight-1 &&
      el.getBoundingClientRect().top>=el.parentElement.getBoundingClientRect().top),'Clipped guide title');
    await p.evaluate(()=>document.documentElement.style.fontSize='');
    await pause();
  }
  if(index===0 && !compact){
    assert.equal(await p.locator('.tm-masthead').count(),0);
    const side=p.locator('.tm-sidebar');
    const initial=await side.evaluate(el=>el.clientWidth);
    await hit('.tm-sidebar .tm-collapse');
    await p.waitForTimeout(450);
    const changed=await side.evaluate(el=>el.clientWidth);
    if(transport)await p.screenshot({path:dir+'/sidebar.png'});
    assert(Math.min(initial,changed)<=80 && Math.max(initial,changed)>180);
    assert.equal(await side.locator('.tm-nav-label').first().isVisible(),changed>180);
    await hit('.tm-sidebar .tm-collapse');
    await p.waitForTimeout(450);
    await p.evaluate(()=>localStorage.removeItem('tripmate.sidebar'));
  }
  if(index===0){
    const toolbar=p.locator('.tm-feed-tools');
    const controls=await toolbar.locator('.tm-new-story,.tm-composer-trigger>button').evaluateAll(nodes=>
      nodes.map(el=>({width:el.offsetWidth,height:el.offsetHeight,top:el.getBoundingClientRect().top})));
    assert.equal(controls.length,3);
    assert(controls.every(el=>el.width>=44 && el.height>=44 && Math.abs(el.top-controls[0].top)<2),
      'Story, text and photo must fit on one row with full hit targets: '+JSON.stringify(controls));
  }
  if(index===0 && !android){
    await hit('.tm-post-actions .tm-forward');
    await p.locator('.tm-forward-sheet [aria-label="Chia sẻ bài viết"]').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.tm-forward-sheet').waitFor({state:'hidden'});
  }
  if(index===1){
    const chips=p.locator('.tm-explore-filters button:visible');
    assert.equal(await chips.count(),4);
    assert(await chips.evaluateAll(buttons=>buttons.every(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && el.scrollWidth<=el.clientWidth+1;
    })),'Filter clipped');
    await hit('.tm-filter-toggle');
    assert.equal(await chips.count(),10);
    await hit('.tm-filter-toggle');
  }
  if(index===4){
    assert(await p.locator('.tm-plan-toolbar summary').evaluate(el=>el.offsetWidth>=44 && el.offsetHeight>=44),'Menu too small');
    assert(await p.locator('.tm-plan-row').first().evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left+r.width/2,r.bottom-2));
    }),'First stop obscured');
  }
  if(compact && [1,4].includes(index)){
    assert.equal(await p.locator('.tm-atlas').count(),0);
    await hit('.tm-atlas-toggle');
    await waitForMap();
  }
  if(index===1){
    const motion=async()=>p.locator('.tm-pin-label').evaluate(el=>getComputedStyle(el).animationName);
    if(!android){
      await p.emulateMedia({reducedMotion:'reduce'});
      await hit('.tm-pin-pager button:last-child');
      assert.equal(await motion(),'none');
      await hit('.tm-pin-pager button:first-child');
      await p.emulateMedia({reducedMotion:'no-preference'});
    }
    await hit('.tm-pin-pager button:last-child');
    assert.match(await p.locator('.tm-place-callout').innerText(),/Thiên Mụ/);
    if(!android)assert.equal(await motion(),'tm-reveal-stop');
    await hit('.tm-zoom button:first-child');
    if(!android){
      const box=await p.locator('.tm-atlas canvas').boundingBox();
      await p.mouse.move(box.x+box.width*.25,box.y+box.height*.48);
      await p.mouse.down();
      await p.mouse.move(box.x+box.width*.32,box.y+box.height*.51,{steps:5});
      await p.mouse.up();
      await hit('.tm-zoom button[aria-label="Về vị trí đã chọn"]');
    }
    await hit('.tm-zoom button:nth-child(2)');
    await hit('.tm-atlas-row button[aria-label*="Sơn Trà"]');
    assert.match(await p.locator('.tm-place-callout').innerText(),/Sơn Trà/);
    await hit('.tm-place-callout a');
    await p.locator('.tm-place-intro').waitFor();
    assert.match(await p.locator('.tm-place-intro h1').innerText(),/Sơn Trà/);
  }
  if(index===2){
    const ruler=p.locator('.tm-map-scale');
    if(compact)assert.equal(await ruler.count(),0);
    else {
      // Consecutive zoom levels can use the same round label on a longer ruler.
      const pixelsPerKm=el=>el.getBoundingClientRect().width/(parseFloat(el.textContent)*(el.textContent.endsWith(' km')?1:.001));
      const initial=await ruler.evaluate(pixelsPerKm);
      await hit('.tm-zoom button:first-child');
      assert(await ruler.evaluate(pixelsPerKm)>initial*1.2);
      await hit('.tm-zoom button:nth-child(2)');
      assert(Math.abs(await ruler.evaluate(pixelsPerKm)/initial-1)<.02);
    }
    assert.match(await p.locator('.tm-open-map').getAttribute('href'),/openstreetmap/);
    if(await p.evaluate(()=>innerWidth>=360 && innerHeight>=780)){
      assert(await p.locator('.tm-place-intro .tm-primary').evaluate(el=>{
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.bottom-4));
      }),'Add to trip obscured');
    }
  }
  if(index===3){
    assert(await p.locator('.tm-guide-intro .tm-primary').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.bottom-3));
    }),'Guide action obscured');
    if(!android){
      const title=p.locator('.tm-guide-cover h1');
      const original=await title.textContent();
      for(const length of [30,79,120]){
        await title.evaluate((el,n)=>{el.textContent='Bốn ngày khám phá miền Trung cùng gia đình từ Huế qua Đà Nẵng đến phố cổ Hội An và những làng nghề truyền thống ven sông Hương'.slice(0,n)},length);
        await pause();
        assert(await title.evaluate(el=>{
          const r=el.getBoundingClientRect(), parent=el.parentElement.getBoundingClientRect();
          return r.top>=parent.top-1 && r.bottom<=parent.bottom+1 && el.scrollWidth<=el.clientWidth+1;
        }),length+' character title clipped');
      }
      await title.evaluate((el,value)=>{el.textContent=value},original);
    }
    await hit('.tm-chapters button:nth-child(2)');
    assert.match(await p.locator('.tm-guide-day:visible h3').innerText(),/Đà Nẵng/);
    assert.match(await p.locator('.tm-guide-day:visible').innerText(),/Sơn Trà/);
  }
  if(index===4){
    const summary=p.locator('.tm-road-info summary');
    assert.match(await summary.innerText(),/173[,.]5 km/);
    await hit('.tm-road-info summary');
    assert.equal(await p.locator('.tm-road-info article').count(),3);
    assert.match(await p.locator('.tm-road-info article').first().innerText(),/316 m/);
    await hit('.tm-road-info summary');
    if(pins){
      await p.unroute('https://tile.openstreetmap.org/**',blockTiles);
      async function gesture(x,y,dx=0,dy=0){
        const session=android?await p.context().newCDPSession(p):null;
        try{
          if(session)await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
          else {await p.mouse.move(x,y);await p.mouse.down();}
          for(let i=1;i<=6 && (dx || dy);i++){
            const point={x:x+dx*i/6,y:y+dy*i/6};
            if(session)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
            else await p.mouse.move(point.x,point.y);
          }
          if(session)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          else await p.mouse.up();
        }finally{await session?.detach();}
        await pause();
      }
      await hit('.tm-pick-stop');
      const picker=p.locator('.tm-picker-map[data-ready=true]');
      await picker.waitFor();
      await hit('.tm-picker-controls button:nth-child(2)');
      await picker.waitFor();
      const box=await picker.boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      await gesture(x+24,y+30);
      const marker=p.locator('.tm-drop-pin');
      await marker.waitFor();
      const pos=await marker.boundingBox();
      await gesture(pos.x+pos.width/2,pos.y+pos.height/2,55,34);
      const coords=await p.locator('.tm-picker-caption span').textContent();
      assert(Number(coords.split(',')[1])>107.59,coords);
      await shot('pin');
      await hit('.tm-picker .tm-primary');
      const editor=p.locator('.tm-activity-note');
      await editor.locator('input[type=time]').fill('10:30');
      await editor.locator('.tm-writing-title input').fill('Dạo phố Huế');
      if(timing){
        if(android)await editor.evaluate(()=>document.activeElement?.blur());
        await hit('.tm-visit-fields summary');
        await editor.locator('.tm-visit-fields input[type=number]').fill('75');
        await editor.locator('.tm-visit-fields select').selectOption('hours');
        const times=editor.locator('.tm-hours-row input');
        await times.nth(0).fill('11:00');
        await times.nth(1).fill('13:00');
        await editor.evaluate(()=>document.activeElement?.blur());
        await editor.locator('.tm-visit-fields').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await shot('hours');
      }
      if(android)await editor.evaluate(()=>document.activeElement?.blur());
      await hit('.tm-plan-save button[type=submit]');
      await editor.waitFor({state:'hidden'});
      await p.locator('.tm-atlas[data-legs="4"]').waitFor({timeout:45000});
      await hit('.tm-plan-toolbar button[aria-pressed]');
      await p.locator('.tm-atlas[data-streets="ready"]').waitFor();
      await p.locator('.tm-atlas').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await pause();
      const original=p.locator('.tm-map-pin[aria-pressed=true]');
      const pin=await original.boundingBox();
      await gesture(pin.x+pin.width/2,pin.y+pin.height/2,45,-22);
      await picker.waitFor();
      assert.match(await p.locator('.tm-picker h2').innerText(),/Di chuyển ghim/);
      await shot('move');
      await hit('.tm-picker .tm-dialog-footer button:first-child');
      assert.equal(model.revision,2);
      // Add a fourth stop east of the river after the western pagoda.
      // This creates a backtrack that a single swap can remove.
      await gesture(pin.x+pin.width/2+85,pin.y+pin.height/2+70);
      await picker.waitFor();
      await hit('.tm-picker .tm-primary');
      await editor.locator('input[type=time]').fill('18:00');
      await editor.locator('.tm-writing-title input').fill('Công viên ven sông');
      if(android)await editor.evaluate(()=>document.activeElement?.blur());
      await hit('.tm-plan-save button[type=submit]');
      await editor.waitFor({state:'hidden'});
      await p.locator('.tm-atlas[data-legs="5"]').waitFor({timeout:45000});
      await hit('.tm-sort-day');
      await p.locator('.tm-order-gain,.tm-optimize [role=alert]').waitFor({timeout:65000});
      console.log(await p.locator('.tm-optimize').innerText());
      if(timing){
        const visit=p.locator('.tm-optimize li').filter({hasText:'Dạo phố Huế'});
        assert.match(await visit.innerText(),/75 phút · 11:00–13:00/);
        const [start,end]=(await visit.locator('div:last-child strong').innerText()).split('–');
        assert(start>='11:00' && end<='13:00');
      }
      await shot('optimize');
      if(!android){
        await hit('.tm-locks summary');
        await hit('.tm-locks label:first-of-type input');
        await hit('.tm-optimize .tm-primary');
        await p.locator('.tm-order-gain').waitFor({timeout:45000});
        assert.match(await p.locator('.tm-optimize li:first-child').innerText(),/Đại Nội Huế/);
        assert.equal(await p.locator('.tm-locks input:checked').count(),1);
      }
      await hit('.tm-optimize .tm-primary');
      await p.locator('.tm-optimize').waitFor({state:'hidden'});
      await p.locator('.tm-atlas[data-legs="5"][data-streets="ready"]').waitFor();
      assert.equal(model.revision,4);
      if(timing){
        const walk=schedule.find(s=>s.title==='Dạo phố Huế');
        assert(walk.time>='11:00' && walk.time<='11:45');
        assert.equal(walk.visit.minutes,75);
      }else assert.deepEqual(schedule.slice(0,2).concat(schedule.slice(4)).map(s=>s.time),['08:00','10:30','16:00','18:00']);
      assert.notEqual(schedule.find(s=>s.id==='thien-mu').time,'16:00');
      await p.locator('.tm-atlas').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await shot('sorted');
      if(!android){
        const saved=await original.boundingBox();
        await gesture(saved.x+saved.width/2,saved.y+saved.height/2,45,-22);
        await picker.waitFor();
        await hit('.tm-picker .tm-primary');
        assert.equal(await editor.locator('.tm-writing-title input').inputValue(),'Đại Nội Huế');
        await hit('.tm-plan-save button[type=submit]');
        await editor.waitFor({state:'hidden'});
        assert.equal(model.revision,5);
        assert.equal(schedule[0].placeId,null);
        assert(Math.abs(schedule[0].coordinates[0]-16.471531)<.0001);
        assert.equal(schedule[0].time,'08:00');
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if(transport){
      await hit('.tm-add-day-stop');
      const editor=p.locator('.tm-activity-note');
      await hit('.tm-stop-field summary');
      await editor.locator('input[placeholder="Tên hoặc địa chỉ"]').fill('Chợ Đông Ba, Huế');
      await hit('.tm-stop-search button');
      await p.locator('.tm-stop-match').first().waitFor();
      await hit('.tm-stop-match');
      await editor.locator('input[type=time]').fill('12:00');
      await editor.locator('.tm-writing-title input').fill('Chợ Đông Ba');
      if(android)await editor.evaluate(()=>document.activeElement?.blur());
      await hit('.tm-plan-save button[type=submit]');
      await editor.waitFor({state:'hidden'});
      if(compact && !(await p.locator('.tm-atlas').count()))await hit('.tm-atlas-toggle');
      const ready=()=>p.locator('.tm-atlas[data-legs="4"]').waitFor({timeout:45000});
      await ready();
      if(!await p.locator('.tm-road-info[open]').count())await hit('.tm-road-info summary');
      for(const [leg,option] of [[1,2],[2,3],[1,1],[1,2]]){
        const button='.tm-road-info article:nth-of-type('+leg+') .tm-leg-modes button:nth-child('+option+')';
        await hit(button);
        await p.locator(button+'[aria-pressed=true]').waitFor();
        await ready();
      }
      await p.locator('.tm-road-info>div').evaluate(el=>el.scrollTop=0);
      await p.locator('.tm-atlas').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await pause();
      console.log(await p.locator('.tm-road-info').innerText());
      const capture=async name=>{
        const file=dir+'/'+name+'.png';
        if(android)await writeFile(file,adb('exec-out','screencap','-p'));else await p.screenshot({path:file});
      };
      await capture('modes');
      await hit('.tm-road-info summary');
      await p.locator('.tm-atlas').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await pause();await capture('route');
      if(streets){
        await p.unroute('https://tile.openstreetmap.org/**',blockTiles);
        await hit('.tm-plan-toolbar button[aria-pressed]');
        await p.locator('.tm-atlas[data-legs="4"][data-streets="ready"]').waitFor();
        await p.locator('.tm-atlas').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await pause();await capture('streets');
      }
      assert.deepEqual(errors,[]);
      return;
    }
    const ideas=p.locator('.tm-plan-ideas-trigger');
    if(await ideas.isVisible()){
      await hit('.tm-plan-ideas-trigger');
      assert(await p.locator('.tm-plan-ideas').isVisible());
      await hit('.tm-plan-ideas-trigger');
      assert(!await p.locator('.tm-plan-ideas').isVisible());
    }
    await hit('.tm-plan-day-list button:nth-child(3)');
    assert.match(await p.locator('.tm-place-callout').innerText(),/Hội An/);
    await hit('.tm-place-callout button:last-child');
    assert.match(await p.locator('.tm-plan-timeline').innerText(),/Đại Nội/);
    if(streets){
      await p.unroute('https://tile.openstreetmap.org/**',blockTiles);
      p.on('requestfailed',r=>{if(r.url().includes('tile.openstreetmap.org'))console.log(r.failure()?.errorText);});
      p.on('response',r=>{if(r.url().includes('tile.openstreetmap.org'))console.log('Tile',r.status());});
    }
    const capture=async name=>{
      await p.locator('.tm-atlas').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await pause();
      await mkdir('.local/roads',{recursive:true});
      const path='.local/roads/'+dir.split('/').pop()+'-'+name+'.png';
      if(android)await writeFile(path,adb('exec-out','screencap','-p'));else await p.screenshot({path});
    };
    if(streets){
      await capture('overview');
      await hit('.tm-road-info summary');
      await capture('legs');
      await hit('.tm-road-info summary');
    }
    await hit('.tm-plan-toolbar button[aria-pressed]');
    await p.locator('.tm-atlas[data-legs="3"][data-streets="'+(streets?'ready':'error')+'"]').waitFor();
    if(streets)await capture('streets');
    else assert(await p.locator('.tm-road-credit button').isVisible());
    await hit('.tm-plan-toolbar button[aria-pressed]');
  }
 }
 assert.deepEqual(errors,[]);
}
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4188,strictPort:true,hmr:false,proxy:{'/v1':{bypass:()=>false}}}});
await server.listen();
try{
 if(android){
   assert.equal(adb('shell','getprop','ro.boot.qemu.avd_name').toString().trim(),'TripMate_Pixel_API35');
   const b=await chromium.connectOverCDP('http://127.0.0.1:9423',{noDefaults:true});
   try{
     const pages=b.contexts()[0].pages();
     const targets=await (await fetch('http://127.0.0.1:9423/json/list')).json();
     const page=pages.find(p=>p.url().startsWith(origin+'/') || (pages.length===1 &&
       p.url().startsWith('chrome-error:') && targets.some(x=>x.url.startsWith(origin+'/'))));
     assert(page,'Open 127.0.0.1:4188/community in the QA emulator');
     await page.bringToFront();
     await exercise(page,'.local/quiet/app/android');
   }finally{await b.close()}
 }else {
  const browsers=process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium];
  const runs=await Promise.allSettled(browsers.map(async engine=>{
  const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
   for(const width of process.argv.includes('--all')?[1440,390,320,1024,768,360,412,1200,1279,1280]:audit?[390,1440,320,1200]:[390,1440]){
     const theme=width===320||width===1024?'dark':'light';
     const page=await b.newPage({viewport:{width,height:width===360?740:width===412?786:width===1280?720:width<768?844:900},colorScheme:theme});
     await exercise(page,'.local/quiet/app/'+engine.name()+'-'+width);
     await page.close();
   }
  }finally{await b.close()}
  }));
  for(const run of runs)if(run.status==='rejected'){console.error(run.reason);process.exitCode=1;}
 }
}finally{await server.close()}
