import { checkLargeUpload, checkWaitingPost } from './check-large-upload.mjs';
import { checkPhotoSharing } from './check-photo-sharing.mjs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';
import { webkit, chromium, firefox } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const output = '.local/mobile-review';
await mkdir(output, { recursive: true });
// Instrument the real encoder only in the explicit local benchmark. Hold the
// synthetic output for dimensions checks after the measured interval.
const pins=process.argv.includes('--post-pins');
const albumCheck=process.argv.includes('--album-check');
const enterPlace=process.argv.includes('--enter-place');
const locationTap=process.argv.includes('--location-tap');
const relink=process.argv.includes('--relink');
const audienceView=process.argv.includes('--audience-view');
const audiencePages=process.argv.includes('--audience-pages');
const tagGroup=process.argv.includes('--tag-group');
const recipients=process.argv.includes('--recipients');
const address=recipients||tagGroup||audienceView||audiencePages||relink||locationTap||enterPlace||albumCheck||pins||process.argv.includes('--post-address');
const press=process.argv.includes('--feed-press');
const timing=process.argv.includes('--codec-times');
const server = await createServer({root:'apps/web', envDir:false,
 plugins:(press||address||process.argv.includes('--reload-missing')||process.argv.includes('--queue')||process.argv.includes('--late-put'))&&process.argv.includes('--before')?[{
   name:'queue-baseline',enforce:'pre',load(id){
     const file=id.replaceAll('\\','/').split('/apps/web/src/')[1];
     if(press){
       if(file==='features/Stories.tsx')return execFileSync('git',['show','ed7456c:src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(locationTap){
       if(file==='features/LocationHint.tsx')return execFileSync('git',['show',(process.argv.includes('--gps-area')?'86e750c':'578c667')+':src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(recipients){
       if(file==='features/PostInteraction.tsx'||file==='features/Community.tsx')return execFileSync('git',['show','9dcad46:src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(tagGroup){
       if(file==='features/Community.tsx')return execFileSync('git',['show','a3ebc42:src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(audienceView){
       if(['features/Community.tsx','field-notes.css'].includes(file))return execFileSync('git',['show','cf48209:src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(audiencePages){
       if(['features/Community.tsx','components/tripmate/ActionMenu.tsx'].includes(file))
         return execFileSync('git',['show','f396147:src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(address){
       if(file==='features/Community.tsx')return execFileSync('git',['show',(relink?'c42591b':enterPlace?'3c67529':albumCheck?'805fe96':pins?'14e528b':'802eada')+':src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(['lib/api.ts','lib/media.ts','state/postOutbox.ts','state/workspace.ts','state/postDrafts.ts','components/tripmate/PostOutbox.tsx'].includes(file))
       return execFileSync('git',['show',(process.argv.includes('--queue-tabs')?'37cb2ef':process.argv.includes('--reload-missing')?'d78d3c8':process.argv.includes('--dismiss-close')?'2570519':process.argv.includes('--close-intent')||process.argv.includes('--switch-intent')?'64c8aa9':process.argv.includes('--lost-intent')?'a0525ce':process.argv.includes('--late-put')?'1a9705c':process.argv.includes('--cancel-intent')?'b95cfee':'54bf48b')+':src/apps/web/src/'+file],{encoding:'utf8'});
   }
 }]:timing?[{name:'qa-codec-times',enforce:'pre',transform(code,id){
   if(!id.endsWith('/lib/photoCodec.ts'))return;
   return code.replace("let image = await decode(file);",`
     const start=performance.now();
     let image = await decode(file);
     const decoded=performance.now();
     let scaled=decoded;`)
    .replace('const camera =', 'scaled=performance.now(); const camera =')
    .replace(/return await plainFrame\((blob|result)\);/g,`{
      const output=await plainFrame($1);
      const end=performance.now();
      (window.codecSamples??=[]).push({start,decoded,scaled,end,output,file,worker:'$1'==='result'});
      return output;
    }`);
 }}]:[], server:{host:'127.0.0.1',port:4243,strictPort:true,hmr:false,
   // A closing page can release intercepted requests. Never forward fixtures to the dev API.
   proxy:{'/v1':{bypass:()=>false}}}});
await server.listen();
const origin='http://127.0.0.1:4243';
try {
 for(const engine of press||address||process.argv.includes('--story-retry')||process.argv.includes('--queue')?[webkit,chromium,firefox]:[webkit,chromium]){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try {
   const context=await browser.newContext({hasTouch:locationTap,baseURL:origin,viewport:{width:390,height:844},colorScheme:engine===webkit?'light':'dark'});
   const page=await context.newPage();
   if((recipients||tagGroup||audienceView||audiencePages)&&process.argv.includes('--english')){
     await page.addInitScript(()=>localStorage.setItem('tripmate.language','en'));
     await page.setViewportSize(process.argv.includes('--desktop')?{width:1440,height:900}:{width:320,height:700});
   }
   page.setDefaultTimeout(8000);
   const errors=[], sent=[];
   let populated=false, saved=false, showTrips=false, deepSearch=false;
   const cursors=[];
   let following=false;
   const author={handle:'linh',displayName:'Linh Trần'};
   page.on('pageerror',e=>{errors.push(e.message); console.error(e.message)});
   const thread={id:'friends',kind:'direct',participant:{displayName:'Linh Trần',handle:'linh'},canAccept:false,pending:false};
   await page.route('**/v1/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/messages') && route.request().method()==='POST') sent.push(route.request().postDataJSON().text);
    const places=['hoi-an-evening','ha-long','da-lat'].map((key,i)=>({
      id:i?key:'hoi-an',name:['Phố cổ Hội An','Vịnh Hạ Long','Hồ Xuân Hương'][i],
      destination:['Hội An','Hạ Long','Đà Lạt'][i],photo:'/assets/catalog/'+key+'.webp'
    }));
    if(path==='/v1/profiles/linh')return route.fulfill({json:{...author,following,tastes:[]}});
    if(path==='/v1/profiles/linh/follow' && route.request().method()==='PUT'){
      following=route.request().postDataJSON().enabled;
      return route.fulfill({json:{ok:true}});
    }
    if(path==='/v1/inbox' && route.request().method()==='POST'){
      assert.equal(route.request().postDataJSON().handle,'linh');
      return route.fulfill({json:{id:thread.id}});
    }
    if(path.endsWith('/media/view'))return route.fulfill({path:'apps/web/public/assets/catalog/hoi-an-evening.webp',contentType:'image/webp'});
    if(path==='/v1/saved/post/visit'){
     if(route.request().method()==='PUT'){
      saved=route.request().postDataJSON().enabled;
      return route.fulfill({json:{ok:true}});
     }
     return route.fulfill({body:JSON.stringify(saved?{id:'visit'}:null),contentType:'application/json'});
    }
    if(deepSearch && path==='/v1/community'){
      const cursor=new URL(route.request().url()).searchParams.get('cursor')||'0';
      cursors.push(cursor);
      if(Number(cursor)<5)return route.fulfill({json:{items:[],nextCursor:String(Number(cursor)+1)}});
    }
    if (populated && path==='/v1/community' && new URL(route.request().url()).searchParams.get('handle')==='linh') {
      const posts=places.map((place,i)=>({
        id:'spot-'+i,kind:'photo',mediaIds:[place.id,'extra'],author,createdAt:Date.now(),visibility:i?'followers':'public',
        placeIds:[],location:place.name,body:''
      }));
      return route.fulfill({json:{items:following?posts:posts.slice(0,1),nextCursor:null}});
    }
    if (path==='/v1/posts/spot-0') return route.fulfill({json:{
      id:'spot-0',kind:'photo',mediaIds:['hoi-an'],author,createdAt:Date.now(),visibility:'public',
      placeIds:[],location:'Quán nhỏ bên sông Hoài',body:'',heartCount:0,hearted:false,
    }});
    if (path.includes('/posts/spot-') && path.includes('/media/')) {
      const place = places.find(place=>path.endsWith('/'+place.id));
      assert(place,'Unexpected non-cover media request');
      return route.fulfill({path:'apps/web/public'+place.photo,contentType:'image/webp'});
    }
    if(populated && path==='/v1/community')return route.fulfill({json:{items:[{
      id:'visit',kind:'photo',mediaIds:['view'],author,createdAt:Date.now()-3600000,visibility:'public',placeIds:pins?[]:['hoi-an'],
      body:'Rẽ vào con hẻm nhỏ bên sông Hoài lúc lên đèn. Cả nhóm ngồi lại đến tận khi phố vắng.'
    }],nextCursor:null}});
    if(populated && path==='/v1/guides')return route.fulfill({json:{items:[{
      id:'weekend',title:'Hai ngày ở Hội An',author,cover:places[0].photo,itinerary:[{},{}]
    }],nextCursor:null}});
    if(path==='/v1/places/hoi-an')return route.fulfill({json:{...places[0],photoCredit:{author:'Demo',url:'/',license:'Demo'}}});
    if(path==='/v1/saved'){
      const query=new URL(route.request().url()).searchParams;
      const paged=query.get('kind')==='place' && !query.has('cursor');
      const place=query.has('cursor')?places[0]:places[1];
      const rows=(query.has('kind')?[place]:places).map(p=>({kind:'place',id:p.id,title:p.name,available:true,collectionId:'default'}));
      return route.fulfill({json:{items:rows,nextCursor:paged?'page-two':null}});
    }
    if(showTrips && path==='/v1/trips'){
      const date=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
      const items=[0,relink?0:7,null,-7].map((offset,i)=>({
        available:true,id:'trip'+i,role:'OWNER',trip:{id:'trip'+i,title:['Phố lên đèn','Cuối tuần ở Đà Lạt','Hẹn nhau ở Hạ Long','Tháng trước ở Hội An'][i],
        destination:['Hội An','Đà Lạt','Hạ Long','Hội An'][i],state:'OPEN',timezone:'UTC',startDate:offset===null?null:date(offset),endDate:offset===null?null:date(offset+1)}
      }));
      return route.fulfill({json:{items,nextCursor:null}});
    }
    const json=path==='/v1/places'?{items:new URL(route.request().url()).searchParams.get('query')==='Măng Đen'?[]:places,nextCursor:null}:path==='/v1/account'?{profile:{displayName:'An',handle:'an',tastes:[]}}:path==='/v1/inbox/friends'?thread:
      {items:path==='/v1/inbox'?[thread]:[],nextCursor:null};
    return route.fulfill({json});
   });
   const shot=name=>page.screenshot({path:output+'/'+engine.name()+'-'+name+'.png',animations:'disabled'});
   try {
    if(process.argv.includes('--sharing')){
      if(process.argv.includes('--story-retry'))await page.route('**/v1/capabilities',r=>r.fulfill({json:{stories:true,media:true}}));
      let release;
      const ready=new Promise(done=>{release=done});
      if(press)await page.route('**/v1/capabilities',async route=>{
        await ready;
        await route.fulfill({json:{stories:false,media:true}});
      });
      populated=true;showTrips=true;
      await page.goto('/community');
      await page.evaluate(async()=>{
        const {useSession}=await import('/src/lib/session.ts');
        const {useWorkspace}=await import('/src/state/workspace.ts');
        useWorkspace.getState().setActor('local');
        useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
      });
      if(recipients){
        const before=process.argv.includes('--before');
        const english=process.argv.includes('--english');
        const fail=process.argv.includes('--fail');
        const group=process.argv.includes('--to-group');
        const direct={...thread,id:'namesake',participant:{...author,handle:'linh-hue'}};
        const shared={handle:'minh',displayName:'Minh'};
        const room=(id,handle)=>({id,kind:'trip',title:'Nhóm Phố lên đèn',members:[shared,author,{handle,displayName:'An'}]});
        const rooms=[direct,thread,room('north','an-ha-noi'),room('south','an-sai-gon')];
        let reads=0;
        const writes=[];
        await page.route('**/v1/inbox?box=main',route=>{
          if(++reads===1&&fail)return route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
          return route.fulfill({json:{items:rooms,nextCursor:null}});
        });
        page.on('request',r=>{
          if(r.method()==='POST'&&r.url().endsWith('/messages'))writes.push([new URL(r.url()).pathname,r.postDataJSON().attachment]);
        });
        await page.locator('.tm-post .tm-forward').first().click();
        const dialog=page.getByRole('dialog');
        if(fail)await dialog.getByRole('button',{name:english?'Check & retry':'Kiểm tra & thử lại'}).click();
        const rows=dialog.locator('.tm-send-to');
        await rows.nth(3).waitFor();
        assert.equal(await rows.count(),4);
        await page.waitForTimeout(300);
        const names=await rows.allInnerTexts();
        assert.equal(new Set(names).size,before?2:4);
        assert.equal(reads,fail?2:1);
        assert.deepEqual(writes,[]);
        if(engine===chromium&&!english&&!fail&&!group)await page.screenshot({path:'.local/launch/v4-recipients-'+(before?'before':'after')+'.png'});
        if(!before){
          assert(await rows.evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1&&el.clientHeight>=44)));
          const target=rows.filter({hasText:group?'@an-sai-gon':'@linh-hue'});
          await target.click();
          const roomId=group?'south':'namesake';
          await page.waitForURL('**/inbox/'+roomId);
          assert.deepEqual(writes,[['/v1/inbox/'+roomId+'/messages',{type:'post',id:'visit'}]]);
        }
        console.log('PASS recipients',engine.name(),before?'before':'after',new Set(names).size,reads,writes.length);
      }
      else if(press){
        await page.evaluate(async()=>{
          const {useWorkspace}=await import('/src/state/workspace.ts');
          const state=useWorkspace.getState();
          state.update('composer',{...state.composer,body:'Hẹn nhau'});
        });
        const draft=page.getByRole('button',{name:'Viết tiếp bản nháp'});
        await page.locator('.tm-story-wait').waitFor();
        await page.locator('[data-feed-id="visit"]').waitFor();
        await draft.hover();
        const y=async()=>Math.round((await draft.boundingBox()).y);
        const top=await y();
        await page.mouse.down();
        const received=page.waitForResponse(res=>res.url().endsWith('/v1/capabilities'));
        release();
        await (await received).finished();
        await page.waitForFunction(async()=> (await import('/src/state/workspace.ts')).useWorkspace.getState().storyLayout==='hidden');
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        const shift=top-await y();
        const before=process.argv.includes('--before');
        if(engine===chromium)await page.screenshot({path:'.local/launch/v4-feed-press-'+(before?'before':'after')+'.png'});
        const drag=process.argv.includes('--drag');
        if(drag)await page.mouse.move(100,420,{steps:5});
        await page.mouse.up();
        await page.locator('.tm-story-row').waitFor({state:'hidden'});
        if(before||drag)assert.equal(await page.locator('dialog').count(),0);
        else assert.equal(await page.locator('dialog textarea').inputValue(),'Hẹn nhau');
        console.log(engine.name(),{shift,drag,opened:await page.locator('dialog').count()});
        assert(before?shift>40:shift===0);
      }
      else if(process.argv.includes('--story-retry'))await storyRetry(page,engine.name());
      else if(process.argv.includes('--queue'))await checkWaitingPost(page);
      else if(process.argv.includes('--large'))await checkLargeUpload(page);
      else await checkPhotoSharing(page,shot);
      assert.deepEqual(errors,[]);
      continue;
    }
    await page.goto('/auth');
    await page.locator('.tm-photo-origin').waitFor();
    await page.waitForLoadState('networkidle');
    await shot('login');
    await page.locator('.tm-guest-entry').click();
    await page.locator('.tm-community').waitFor();
    await page.evaluate(async()=>{
      const {useSession,firebaseAuth}=await import('/src/lib/session.ts');
      if(firebaseAuth)throw Error('Tests require the isolated local Vite server');
      const {useWorkspace}=await import('/src/state/workspace.ts');
      useWorkspace.getState().setActor('local');
      useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
    });
    await page.locator('.tm-mobile-bottom button').waitFor();
    for(const width of [320,375,390,768,1024,1440]){
     await page.setViewportSize({width,height:844});
     await page.evaluate(()=>document.fonts.ready);
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
     assert.equal(await page.locator('.tm-mobile-bottom').isVisible(),width<1024);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.tm-inspiration img').first().waitFor();
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await shot('feed');
    await page.locator('.tm-route-start').first().click();
    await page.locator('.tm-first-place').waitFor();
    assert.equal(await page.locator('[name=destination]').inputValue(),'Hội An');
    await page.getByLabel('Chưa chốt ngày').check();
    assert.equal(await page.locator('[name=startDate]').count(),0);
    assert.equal(await page.locator('[name=title]').inputValue(),'Hội An');
    await page.locator('.tm-journey-settings summary').click();
    await page.locator('[name=title]').fill('Đi dạo lúc lên đèn');
    await page.locator('.tm-journey-settings summary').click();
    await page.getByLabel('Chưa chốt ngày').uncheck();
    assert.equal(await page.locator('[name=title]').inputValue(),'Đi dạo lúc lên đèn');
    await page.locator('input[name=startDate]').fill('2027-02-10');
    await page.locator('input[name=endDate]').fill('2027-02-14');
    await page.getByText('5 ngày · 4 đêm').waitFor();
    await page.locator('[name=endDate]').blur();
    await shot('itinerary');
    await page.getByRole('button',{name:'Bỏ điểm',exact:true}).click();
    assert.equal(await page.locator('.tm-first-place').count(),0);
    await page.goBack();
    await page.locator('.tm-inspiration').waitFor();
    await page.locator('.tm-mobile-bottom button').click();
    await page.locator('.tm-create-options').waitFor();
    await shot('create');
    await page.getByRole('button',{name:'Đóng',exact:true}).click();
    await page.locator('.tm-mobile-utility a[href="/inbox"]').click();
    await page.locator('.tm-thread-link').first().click();
    const input=page.locator('.tm-chat-input textarea');
    await input.fill('Hẹn nhau ở phố cổ lúc 8 giờ nhé!');
    for(const [height,offsetTop] of [[410,0],[360,454],[312,90],[844,0]]){
     await page.evaluate(([height,offsetTop])=>{
       Object.defineProperties(visualViewport,{height:{configurable:true,value:height},offsetTop:{configurable:true,value:offsetTop}});
       visualViewport.dispatchEvent(new Event('resize'));
       visualViewport.dispatchEvent(new Event('scroll'));
     },[height,offsetTop]);
     await shot('chat-'+height);
     for(const loc of [input,page.locator('.tm-chat-input button[aria-label="Gửi"]')]){
       const rect=await loc.boundingBox();
       assert(rect && rect.y>=offsetTop && rect.y+rect.height<=offsetTop+height+1 && rect.x+rect.width<=390,JSON.stringify({height,offsetTop,rect}));
     }
     assert(!await page.locator('.tm-mobile-bottom').isVisible());
    }
    await page.locator('.tm-chat-input button[aria-label="Gửi"]').click();
    await page.waitForFunction(()=>document.querySelector('.tm-chat-input textarea')?.value==='');
    assert.deepEqual(sent,['Hẹn nhau ở phố cổ lúc 8 giờ nhé!']);
    await page.locator('.tm-inbox-back').click();
    populated=true;
    await page.locator('.tm-mobile-bottom a[href="/community"]').click();
    await page.locator('.tm-photo-story img').waitFor();
    await page.locator('.tm-pocket-guides .tm-guide-teaser').waitFor();
    await shot('post');
    assert(await page.locator('.tm-post [aria-label="Lưu bài viết"] svg').isVisible());
    const forward=page.getByRole('button',{name:'Gửi qua tin nhắn'});
    await forward.click();
    await page.locator('.tm-send-to').first().waitFor();
    await shot('forward');
    const [forwarded]=await Promise.all([page.waitForRequest(r=>r.url().endsWith('/inbox/friends/messages')&&r.method()==='POST'),page.locator('.tm-send-to').first().click()]);
    assert.deepEqual(forwarded.postDataJSON().attachment,{type:'post',id:'visit'});
    await page.waitForURL('**/inbox/friends');
    await page.locator('.tm-inbox-back').click();
    await page.locator('.tm-mobile-bottom a[href="/community"]').click();
    await page.locator('.tm-photo-story img').waitFor();
    await page.locator('.tm-author-photo').first().click();
    await page.getByRole('button',{name:'Theo dõi',exact:true}).click();
    await page.getByRole('button',{name:'Bỏ theo dõi',exact:true}).waitFor();
    assert(following);
    const gallery=page.locator('.tm-profile-story');
    await gallery.nth(2).locator('img').waitFor();
    await shot('author');
    await gallery.first().click();
    await page.locator('.tm-dialog-post-detail .tm-detail-photo img').waitFor();
    await page.locator('.tm-dialog-post-detail .tm-view-toggle').click();
    await page.locator('.tm-dialog-post-detail .tm-post-follow').waitFor();
    await shot('journal-detail');
    await page.locator('.tm-dialog-post-detail button.tm-location').click();
    await page.getByRole('link',{name:'Tạo chuyến đi với địa điểm này'}).waitFor();
    await page.locator('.tm-primary[href="/trips/new"]').waitFor();
    await shot('named-stop');
    await page.getByRole('button',{name:'Đóng',exact:true}).last().click();
    await page.locator('.tm-dialog-post-detail').getByRole('button',{name:'Đóng',exact:true}).click();
    await page.waitForURL('**/u/linh');
    await page.getByRole('button',{name:'Bỏ theo dõi',exact:true}).click();
    await page.getByRole('button',{name:'Theo dõi',exact:true}).waitFor();
    await gallery.first().locator('img').waitFor();
    assert.equal(await gallery.count(),1);
    await shot('public-author');
    await page.locator('.tm-profile-tabs').getByRole('button',{name:'Cẩm nang'}).click();
    await page.waitForURL('**/u/linh?tab=guides');
    await page.getByRole('button',{name:'Quay lại',exact:true}).click();
    await page.waitForURL('**/community');
    await page.locator('.tm-author-photo').first().click();
    await page.getByRole('button',{name:'Theo dõi',exact:true}).click();
    await gallery.nth(2).locator('img').waitFor();
    await page.locator('summary[aria-label="Tùy chọn hồ sơ"]').click();
    await page.getByRole('button',{name:'Chặn',exact:true}).click();
    await page.getByRole('alertdialog').waitFor();
    await page.getByRole('button',{name:'Hủy',exact:true}).click();
    await page.getByRole('alertdialog').waitFor({state:'hidden'});
    assert(following);
    await page.getByRole('button',{name:'Nhắn tin',exact:true}).click();
    await page.waitForURL('**/inbox/friends');
    await page.locator('.tm-inbox-back').click();
    await page.locator('.tm-mobile-bottom a[href="/community"]').click();
    await page.getByRole('button',{name:'Lưu bài viết',exact:true}).click();
    await page.getByRole('button',{name:'Bỏ lưu',exact:true}).waitFor();
    assert(saved);
    assert.equal(await page.locator('.tm-post a[href="/places/hoi-an"]').count(),1);
    await page.locator('.tm-byline-place').click();
    await page.waitForURL('**/places/hoi-an');
    await page.locator('.tm-place-hero img').waitFor();
    await page.locator('.tm-mobile-utility a[href="/saved"]').click();
    await page.getByRole('button',{name:'Chọn nhiều'}).click();
    await page.getByRole('checkbox',{name:'Phố cổ Hội An'}).check();
    await shot('selected');
    await page.locator('.tm-selection-bar .tm-primary').click();
    await page.getByText('1 địa điểm sẽ vào', {exact:false}).waitFor();
    assert.equal(await page.locator('[name=destination]').inputValue(),'Hội An');
    assert.equal(await page.locator('[name=title]').inputValue(),'Hội An');
    await shot('from-saved');
    await page.locator('.tm-writing-header a').click();
    await page.locator('.tm-mobile-bottom').waitFor();
    deepSearch=true;
    await page.locator('.tm-mobile-bottom a[href="/explore"]').click();
    const search=page.getByRole('searchbox');
    await search.fill('hoi an');
    await page.getByRole('button',{name:'Tải thêm',exact:true}).waitFor();
    assert.deepEqual(cursors,['0','1','2','3','4']);
    await page.getByRole('button',{name:'Tải thêm',exact:true}).click();
    await page.locator('.tm-byline-place').waitFor();
    assert.deepEqual(cursors,['0','1','2','3','4','5']);
    deepSearch=false;
    await shot('search');
    await page.getByRole('button',{name:'Bài viết',exact:true}).click();
    await page.locator('.tm-byline-place').waitFor();
    await search.fill('Măng Đen');
    await page.getByRole('button',{name:'Xem mọi bài viết'}).waitFor();
    await page.getByRole('button',{name:'Tất cả',exact:true}).click();
    await page.getByRole('link',{name:'Mở bản đồ Măng Đen'}).waitFor();
    await shot('gazetteer');
    await page.getByRole('link',{name:'Lên lịch ở Măng Đen'}).click();
    assert.equal(await page.locator('[name=destination]').inputValue(),'Măng Đen');
    await page.locator('[name=destination]').fill('sai gon');
    await page.locator('.tm-geo-row button').filter({hasText:'TP Hồ Chí Minh'}).first().click();
    assert.equal(await page.locator('[name=destination]').inputValue(),'TP Hồ Chí Minh');
    await shot('departure');
    showTrips=true;
    await page.locator('.tm-writing-header a').click();
    await page.locator('.tm-mobile-bottom a[href="/trips"]').click();
    await page.locator('.tm-trip-hub-card').nth(3).waitFor();
    for(const [index,target] of ['planner','planner','planner?dates=1','memories'].entries()){
      const link=page.locator('.tm-trip-hub-card').nth(index).locator('.tm-primary');
      assert.equal(await link.getAttribute('href'),'/trips/trip'+index+'/'+target);
    }
    assert.equal(await page.locator('.tm-day-launch').getAttribute('href'),'/today');
    await shot('trips');
    populated=false;
    await page.locator('.tm-mobile-bottom a[href="/profile"]').click();
    await page.getByText('Viết bài đầu tiên').waitFor();
    await shot('profile');
    await page.locator('.tm-profile-tabs').getByRole('button',{name:'Cẩm nang'}).click();
    await page.getByRole('link',{name:'Viết cẩm nang'}).click();
    await page.waitForURL('**/guides/new');
    await page.getByRole('button',{name:'Xuất bản cẩm nang'}).waitFor();
    const point=i=>page.getByLabel('Điểm dừng '+i,{exact:true}).first();
    const time=i=>page.getByLabel('Giờ ghé điểm '+i,{exact:true}).first();
    const button=name=>page.getByRole('button',{name,exact:true});
    await page.locator('[name=title]').fill('Một buổi sáng trong phố cổ');
    const city=page.locator('[name=destination]');
    await city.fill('hoi an');
    const matches=page.locator('.tm-stop-matches button');
    await matches.first().waitFor();
    assert.equal(await matches.count(),1);
    assert.match(await matches.first().innerText(),/Phố cổ Hội An/);
    await shot('guide-city');
    await matches.first().click();
    await time(1).fill('09:00');
    await button('Thêm điểm dừng').click();
    await point(2).fill('Cà phê ven sông');
    await time(2).fill('07:30');
    await page.locator('summary[aria-label="Tùy chọn điểm 2"]').click();
    await button('Đưa lên').click();
    assert.equal(await point(1).inputValue(),'Cà phê ven sông');
    assert.equal(await time(1).inputValue(),'07:30');
    await city.fill('Măng Đen');
    assert.equal(await point(2).inputValue(),'Phố cổ Hội An');
    await button('Thêm ngày').click();
    assert.equal(await matches.count(),0);
    await page.locator('.tm-guide-stops').last().locator('input[type=text]').fill('da lat');
    await matches.first().click();
    await button('Bỏ ngày').last().click();
    await button('Giữ lại').click();
    assert.equal(await page.locator('.tm-guide-stops').count(),2);
    await button('Bỏ ngày').last().click();
    await page.getByRole('alertdialog').getByRole('button',{name:'Bỏ ngày'}).click();
    await city.fill('Hội An');
    await page.locator('.tm-writing-header a').click();
    await page.waitForURL('**/community');
    await page.goBack();
    await page.waitForURL('**/guides/new');
    assert.equal(await point(2).inputValue(),'Phố cổ Hội An');
    assert.equal(await time(2).inputValue(),'09:00');
    for(const width of [320,375,390,768,1440]){
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'guide '+width);
    }
    await page.setViewportSize({width:390,height:844});
    await shot('guide-day');
    await button('Thêm điểm dừng').click();
    const paste=lines=>point(3).evaluate((el,text)=>{
      const event=new Event('paste',{bubbles:true,cancelable:true});
      Object.defineProperty(event,'clipboardData',{value:{getData:()=>text}});
      el.dispatchEvent(event);
    },lines);
    await paste('Ăn trưa\n'.repeat(11));
    await page.getByText('Mỗi ngày tối đa 12 điểm.',{exact:false}).waitFor();
    assert.equal(await point(3).inputValue(),'');
    await paste('Ăn trưa\r\n\n Dạo ven sông');
    assert.equal(await point(3).inputValue(),'Ăn trưa');
    assert.equal(await point(4).inputValue(),'Dạo ven sông');
    await button('Xóa nháp').click();
    await page.getByRole('alertdialog').getByRole('button',{name:'Xóa nháp'}).click();
    await page.waitForURL('**/community');
    await checkPhotoSharing(page,shot);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'PASS navigation, visual viewport, draft, send, return, saved, discovery, four trip phases');
   } catch(e){if(!page.isClosed())await shot('error');throw e}
  } finally {await browser.close()}
 }
} finally {await server.close()}

async function storyRetry(page,engine){
 const writes=[];
 let intents=0,uploads=0;
 await page.route('**/v1/media/upload-intent',route=>{
   intents++;
   return writes.length ? route.fulfill({status:409,json:{code:'media-slot-in-use'}})
     : route.fulfill({json:{id:'local-file',uploadUrl:'/qa-story'}});
 });
 await page.route('**/qa-story',route=>{uploads++;return route.fulfill({status:200,body:''})});
 await page.route('**/v1/stories',route=>{
   if(route.request().method()!=='POST')return route.fulfill({json:{items:[],nextCursor:null}});
   writes.push(route.request().postDataJSON());
   return writes.length===1?route.abort():route.fulfill({json:{id:'local-story'}});
 });
 await page.locator('.tm-new-story').click();
 const form=page.locator('.tm-story-compose');
 await form.locator('input[type=file]').setInputFiles('apps/web/public/assets/catalog/hoi-an-evening.webp');
 await form.locator('input[maxlength="200"]').fill('Đêm bên sông');
 const publish=form.locator('button[type=submit],button.tm-primary').first();
 await publish.click();
 await form.locator('[role=alert]').waitFor();
 await page.screenshot({path:'.local/launch/story-retry-'+engine+(process.argv.includes('--prior')?'-before':'-after')+'.png'});
 if(!process.argv.includes('--prior')){
   for(const language of ['vi','en']){
    await page.evaluate(async language=>(await import('/src/lib/language.ts')).useLanguage.getState().select(language),language);
    await form.getByRole('button',{name:language==='vi'?'Thử lại':'Try again',exact:true}).waitFor();
    assert.match(await form.locator('[role=alert]').innerText(),language==='vi'?/Chưa xác nhận/:/Story not confirmed/);
    for(const [width,height] of [[320,568],[568,320],[1440,900],[390,844]]){
     await page.setViewportSize({width,height});
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
     assert(await publish.evaluate(el=>{
       const rect=el.getBoundingClientRect();
       return rect.bottom<=innerHeight && rect.top>=0 && rect.height>=44 &&
         el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
     }),engine+' retry '+width);
     assert(await form.locator('input[maxlength="200"]').isDisabled());
     assert.equal(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
     assert(await form.locator('[role=alert]').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    }
   }
 }
 await publish.click();
 if(process.argv.includes('--prior'))await form.locator('[role=alert]').waitFor();
 else await form.waitFor({state:'detached'});
 console.log(engine,'story',intents,uploads,writes.length,'open',await form.isVisible());
 if(!process.argv.includes('--prior')){
   assert.equal(intents,1);assert.equal(uploads,1);assert.equal(writes.length,2);
   assert.deepEqual(writes[1],writes[0]);
   await page.locator('.tm-new-story').click();
   assert.equal(await form.locator('[role=alert]').count(),0);
   assert.equal(await form.locator('input[maxlength="200"]').inputValue(),'');
   await page.route('**/v1/media/upload-intent',r=>r.fulfill({json:{id:'abandoned-story',uploadUrl:'/qa-abort'}}));
   await page.route('**/qa-abort',r=>r.abort());
   let deletes=0;
   await page.route('**/v1/media/abandoned-story',r=>{
     assert.equal(r.request().method(),'DELETE');
     return ++deletes===1?r.fulfill({status:503,json:{code:'media-unavailable'}}):r.fulfill({json:{ok:true}});
   });
   await form.locator('input[type=file]').setInputFiles('apps/web/public/assets/catalog/hoi-an-evening.webp');
   await publish.click();
   await form.locator('[role=alert]').waitFor();
   const first=page.waitForResponse(r=>r.url().endsWith('/v1/media/abandoned-story'));
   await page.keyboard.press('Escape');
   assert.equal((await first).status(),503);
   const next=page.waitForResponse(r=>r.url().endsWith('/v1/media/abandoned-story'));
   await page.evaluate(()=>window.dispatchEvent(new Event('online')));
   assert.equal((await next).status(),200);
   assert.equal(deletes,2);
   assert.equal(writes.length,2);
   console.log(engine,'PASS abandoned Story slot on reconnect');
 }
}
