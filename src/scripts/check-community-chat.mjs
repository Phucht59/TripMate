import {execFileSync} from 'node:child_process';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const frames=process.argv.includes('--frames');
const lateStory=process.argv.includes('--late-story');
const lateShelf=lateStory||process.argv.includes('--late-shelf');
const deep=process.argv.includes('--deep-library');
const menu=process.argv.includes('--library-menu');
const library=menu||deep||process.argv.includes('--library-actions');
const shared=library||process.argv.includes('--shared-actions');
const marker=process.argv.includes('--marker');
const saves=marker||process.argv.includes('--saves');
const opening=process.argv.includes('--opening');
const reordered=process.argv.includes('--reordered');
const signals=process.argv.includes('--signals');
const historyTest=process.argv.includes('--history');
const before=process.argv.includes('--before');
process.env.VITE_API_BASE_URL='';
process.env.VITE_FIREBASE_PROJECT_ID='';
const server=await createServer({root:'apps/web',plugins:frames && before?[{
  name:'qa-v4-before',enforce:'pre',
  load(id){
    const file=id.split('/apps/web/src/')[1];
    // Keep the route compatible with the historical postOpen exports.
    if(['App.tsx'].includes(file))
      return execFileSync('git',['show','5146dc1:src/apps/web/src/'+file],{encoding:'utf8'});
    if(['features/Connections.tsx','features/Community.tsx','lib/postOpen.ts','journal.css'].includes(file))
      return execFileSync('git',['show','58efed8:src/apps/web/src/'+file],{encoding:'utf8'});
  }
}]:lateShelf && before?[{
  name:'qa-before-shelf-anchor', enforce:'pre',
  transform(_,id){
    if(id.endsWith('/features/Community.tsx'))return execFileSync('git',['show','ea1fd3c:src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
  }
}]:saves && before ? [{
  name:'qa-before-save',enforce:'pre',
  transform(_,id){
    if(id.endsWith('/tripmate/SaveButton.tsx'))return execFileSync('git',['show','09d04a0:src/apps/web/src/components/tripmate/SaveButton.tsx'],{encoding:'utf8'});
  }
}]:signals?[{
  name:'qa-chat-notification',enforce:'pre',
  transform(code,id){
    if(!id.endsWith('/lib/chatSignal.ts'))return;
    return code.slice(0,code.indexOf('async function listen'))+
      `async function listen(uid,thread,wake,fallback){
        fallback(false);
        window.chatWake=wake;
        wake('msg');
        return ()=>{if(window.chatWake===wake)delete window.chatWake};
      }
`+code.slice(code.indexOf('// Only the user'));
  }
}]:[],server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});
const img=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
const author={handle:'mai-an',displayName:'Mai An'};
const thread={id:'group',kind:'trip',title:'Miền Trung',members:[author],canManage:false};
const other={...thread,id:'other',title:'Đà Lạt'};
const list=items=>({items,nextCursor:null});
const posts=Array.from({length:saves?20:6},(_,i)=>({id:'entry'+i,kind:'photo',author,body:'Phố cổ buổi tối '+i,visibility:'public',mediaIds:['img'+i],placeIds:[],trip:null,heartCount:1,hearted:false,createdAt:Date.now()}));
async function run(engine,width){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
    const page=await browser.newPage({viewport:{width,height:740},reducedMotion:'reduce'});
    page.setDefaultTimeout(8000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    let releaseShelf,shelfGate;
    let reads=0,changed=false,denied=false;
    const paths=[];
    let saved=library,failNext=false,folder='spring';
    let version='msg',requests=0;
    const aborted=[];
    page.on('requestfailed',req=>{if(req.url().endsWith('/group/messages'))aborted.push(req.failure()?.errorText)});
    const older=Array.from({length:19},(_,i)=>({id:'id'+i,text:'Điểm hẹn số '+i+' ở Hội An.',sender:author,mine:false,createdAt:Date.now()-600000*(i+1)}));
    await page.route('**/v1/**',async route=>{
      const path=new URL(route.request().url()).pathname.slice(3);
      paths.push(path);
      if(frames && path==='/inbox' && !new URL(route.request().url()).search)return route.fulfill({json:{firstId:'group',items:[author]}});
      if(frames && path==='/posts/entry2'){
        await new Promise(ok=>setTimeout(ok,360));
        return route.fulfill(denied?{status:404,json:{}}:{json:posts[2]});
      }
      if(frames && path==='/inbox' && new URL(route.request().url()).searchParams.has('box')){
        const resume=new URL(route.request().url()).searchParams.get('openThread');
        await new Promise(ok=>setTimeout(ok,300));
        const messages=list([{id:'msg',text:'Đợi nhau ở cầu',sender:author,mine:false,createdAt:Date.now()}]);
        return route.fulfill({json:{...list(denied?[other]:[other,thread]),...(!denied&&resume==='group'&&{opening:{threadId:resume,messages}})}});
      }
      if(lateStory && path==='/capabilities')return route.fulfill({json:{stories:true,media:true}});
      if(lateStory && path==='/stories'){
        if(shelfGate)await shelfGate;
        return route.fulfill({json:list(shelfGate?[{id:'new-story',author,caption:'Buổi chiều',createdAt:Date.now(),expiresAt:Date.now()+600000}]:[])});
      }
      if(lateStory && path==='/stories/new-story/photo')return route.fulfill({body:img,contentType:'image/webp'});
      if(lateShelf && !lateStory && path==='/guides'){
        if(shelfGate)await shelfGate;
        return route.fulfill({json:{items:[{id:'guide',title:'Phố cổ Hội An',days:2,cover:'/assets/catalog/hoi-an-thumb.webp',handle:'mai-an'}]}});
      }
      if(library && path==='/saved-collections')return route.fulfill({json:list([{id:'spring',title:'Hội An'}])});
      if(deep && path.startsWith('/posts/keep'))return route.fulfill({json:{...posts[0],id:path.split('/')[2],mediaIds:[],kind:'status'}});
      if(deep && path==='/saved' && !new URL(route.request().url()).searchParams.has('cursor')){
        const rows=Array.from({length:20},(_,i)=>({kind:'post',id:'keep'+i,title:'Phố khác '+i,available:true,collectionId:'spring',postPreview:{cover:null,author}}));
        return route.fulfill({json:{items:rows,nextCursor:'second'}});
      }
      if(library && path==='/saved')return route.fulfill({json:list(saved?[{kind:'post',id:'entry0',title:'Phố cổ',available:true,collectionId:folder,postPreview:{cover:null,author,photo:{id:'img0',count:1,publicPost:true}}}]:[])});
      if(shared && path==='/posts/entry0')return route.fulfill({json:posts[0]});
      if(shared && path==='/posts/entry0/heart')return route.fulfill({json:{hearted:true,heartCount:2}});
      if((shared||saves) && path.startsWith('/saved/post/')){
        const compact=route.request().headers().accept==='application/vnd.tripmate.bookmark+json';
        if(marker&&route.request().method()==='GET'){
          assert(compact);
          return route.fulfill({contentType:'application/vnd.tripmate.bookmark+json',
            body:JSON.stringify(path==='/saved/post/entry0'||(saved&&path==='/saved/post/entry19'))});
        }
        if(route.request().method()==='PUT'){
          assert(!compact);
          saved=route.request().postDataJSON().enabled;
          folder=route.request().postDataJSON().collectionId??'default';
          await new Promise(ok=>setTimeout(ok,220));
          if(failNext){failNext=false;return route.fulfill({status:503,json:{}})}
          return route.fulfill({json:{ok:true}});
        }
        return route.fulfill({contentType:'application/json',body:JSON.stringify(saved && path===(shared?'/saved/post/entry0':'/saved/post/entry19')?{kind:'post'}:null)});
      }
      if(opening && path==='/inbox' && new URL(route.request().url()).searchParams.has('box')){
        await new Promise(ok=>setTimeout(ok,350));
        return route.fulfill({json:list(reordered?[other,thread]:[thread,other])});
      }
      if(opening && path==='/inbox/other/messages'){
        await new Promise(ok=>setTimeout(ok,180));
        return route.fulfill({json:list([{id:'private',text:'Hẹn ở Huế',sender:author,mine:false,createdAt:Date.now()}])});
      }
      if(signals && path==='/inbox/group/messages'){
        const snapshot=version;
        requests++;
        await new Promise(ok=>setTimeout(ok,520));
        return route.fulfill({json:list([{id:snapshot,text:snapshot,sender:author,mine:false,createdAt:Date.now()}])});
      }
      await new Promise(ok=>setTimeout(ok,180));
      if(path.includes('/media/')){
        reads++;if(reads>6)console.log('media',new URL(page.url()).pathname);
        await new Promise(ok=>setTimeout(ok,320));
        return route.fulfill({body:img,contentType:'image/webp'});
      }
      if(denied&&path.startsWith('/inbox/group'))return route.fulfill({status:404,json:{}});
      const json=({'/community':list(denied?posts.slice(3):posts),'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/profiles/mai-an':author,'/capabilities':{stories:false,media:true},
        '/inbox':list(denied?[other]:changed?[other,thread]:[thread,other]),'/inbox/group':thread,'/inbox/other':other,
        '/inbox/group/messages':list([{id:changed?'new-msg':'msg',text:changed?'Đã đến nơi':'Đợi nhau ở cầu',sender:author,mine:false,createdAt:Date.now()},...(historyTest?older:[])])})[path]??list([]);
      await route.fulfill({json});
    });
    await page.goto('http://127.0.0.1:4198/'+(library?'saved':'community'));
    await page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'test'},verified:true,generation:1})});
    const getPost=()=>page.locator('.tm-feed-entry').filter({hasText:'Phố cổ buổi tối 2'});
    const photo=getPost().locator('.tm-photo-story img');
    if(library){
      if(deep){
        await page.locator('.tm-result-next button').click();
        await page.getByRole('searchbox').fill('Phố');
      }
      const card=page.locator('.tm-saved-image-card').filter({hasText:'Phố cổ'});
      const modal=page.locator('.tm-dialog-post-detail');
      if(menu){
        const actions=page.locator('.tm-saved-item-menu summary');
        await actions.click();
        await page.getByText('Chuyển vào Chưa phân loại',{exact:true}).click();
        await page.locator('.tm-saved-collection-card small').filter({hasText:'0 mục'}).waitFor();
        assert.equal(folder,'default');
        assert.equal(paths.filter(p=>p==='/saved').length,1);
        await actions.click();
        failNext=true;
        await page.locator('.tm-saved-item-menu button').filter({hasText:'Bỏ lưu'}).click();
        await page.getByText(/Bạn chưa lưu/).waitFor();
        assert.equal(await card.count(),0);
        assert.equal(paths.filter(p=>p==='/saved').length,1);
        assert.equal(paths.filter(p=>p==='/saved/post/entry0').length,3);
        assert.equal(await page.locator('[role=alert]').count(),0);
        assert.deepEqual(errors,[]);
        console.log(engine.name(),width,'move + uncertain remove');
        return;
      }
      await card.click();
      await modal.locator('.tm-view-toggle').click();
      await modal.locator('button[aria-label="Bỏ lưu"]').click();
      await page.keyboard.press('Escape');
      await modal.waitFor({state:'hidden'});
      await card.waitFor({state:'detached'});
      console.log(engine.name(),width,'saved',saved,'visible',await card.count());
      assert.equal(saved,false);
      assert.equal(await card.count(),0);
      if(deep){
        assert.equal(await page.locator('.tm-saved-image-card').count(),20);
        assert.equal(await page.getByRole('searchbox').inputValue(),'Phố');
        assert(await page.evaluate(()=>scrollY)>0);
        await page.locator('.tm-saved-collection-card small').filter({hasText:'20 mục'}).waitFor();
        assert.equal(paths.filter(p=>p==='/saved').length,2);
        assert.deepEqual(errors,[]);
        return;
      }
      await page.getByText(/Bạn chưa lưu/).waitFor();
      await page.locator('.tm-saved-collection-card small').filter({hasText:'0 mục'}).waitFor();
      assert.equal(paths.filter(p=>p==='/saved').length,1);
      assert.deepEqual(errors,[]);
      return;
    }
    if(shared){
      const feed=page.locator('.tm-feed-entry').first();
      const modal=page.locator('.tm-dialog-post-detail');
      const save='.tm-post-actions button[aria-label="Lưu bài viết"]';
      await feed.locator(save+'[aria-pressed=false]').waitFor();
      await feed.locator('.tm-photo-story img[src^="blob:"]').first().waitFor();
      await feed.locator('.tm-post-actions a[href="/posts/entry0"]').first().click();
      await modal.locator('.tm-heart').click();
      await modal.locator(save+'[aria-pressed=false]').click();
      await page.keyboard.press('Escape');
      await modal.waitFor({state:'hidden'});
      await page.waitForLoadState('networkidle');
      const undo=feed.locator('button[aria-label="Bỏ lưu"]');
      await undo.waitFor();
      const state=[await feed.locator('.tm-heart').getAttribute('aria-pressed'),await feed.locator('button[aria-label="Bỏ lưu"]').count(),paths.filter(p=>p==='/saved/post/entry0').length,paths.filter(p=>p==='/posts/entry0/media/img0').length];
      console.log(engine.name(),width,state);
      assert.deepEqual(state,['true',1,2,1]);
      failNext=true;
      await undo.click();
      await feed.locator('.tm-post-actions [role=alert] button').click();
      await feed.locator(save+'[aria-pressed=false]').waitFor();
      assert.equal(paths.filter(p=>p==='/saved/post/entry0').length,4);
      await page.evaluate(async()=>{
        const {useSession}=await import('/src/lib/session.ts');
        useSession.setState({user:{uid:'second',getIdToken:async()=>'second'},verified:true,generation:2});
      });
      await feed.locator('.tm-heart[aria-pressed=false]').waitFor();
      await feed.locator(save+'[aria-pressed=false]').waitFor();
      assert(paths.filter(p=>p==='/saved/post/entry0').length>=5);
      await feed.locator('.tm-photo-story img[src^="blob:"]').first().waitFor();
      await page.goto('about:blank');
      assert.deepEqual(errors,[]);
      return;
    }
    if(saves){
      const count=()=>paths.filter(path=>path.startsWith('/saved/post/')).length;
      await page.locator('.tm-feed-entry').last().waitFor();
      await page.waitForLoadState('networkidle');
      if(marker)await page.locator('.tm-feed-entry').first().getByRole('button',{name:'Bỏ lưu'}).waitFor();
      const first=count();
      console.log('SAVES',engine.name(),width,first);
      if(!before)assert(first<5 && !paths.includes('/saved/post/entry19'));
      const last=page.locator('.tm-feed-entry').last();
      const action=last.getByRole('button',{name:'Lưu bài viết'});
      await action.focus();
      await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-pressed')==='false');
      const picture=last.locator('.tm-photo-story img[src^="blob:"]').first();
      await picture.waitFor();
      const src=await picture.getAttribute('src');
      const readsOfLast=()=>paths.filter(p=>p==='/posts/entry19/media/img19').length;
      assert.equal(readsOfLast(),1);
      await action.press('Enter');
      await last.getByRole('button',{name:'Bỏ lưu'}).waitFor();
      assert.equal(saved,true);
      assert.equal(await picture.getAttribute('src'),src);
      assert.equal(readsOfLast(),1);
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.waitForTimeout(400);
      await last.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      assert.equal(paths.filter(path=>path==='/saved/post/entry19').length,before?3:2);
      await page.waitForLoadState('networkidle');
      assert.equal(await picture.getAttribute('src'),src);
      assert.equal(readsOfLast(),1);
      assert.deepEqual(errors,[]);
      return;
    }
    await getPost().scrollIntoViewIfNeeded();
    await photo.waitFor({state:'attached'});
    await page.waitForLoadState('networkidle');
    const top=await getPost().evaluate(e=>{window.scrollBy(0,e.getBoundingClientRect().top-100);return e.getBoundingClientRect().top});
    const first=reads;
    const nav=name=>page.locator('a.tm-nav-link:visible').filter({hasText:name}).first();
    const inbox=()=>page.locator('a.tm-nav-link[href^="/inbox"]:visible').first().click();
    const community=async()=>{
      if(!await nav('Cộng đồng').isVisible())await page.locator('.tm-inbox-back:visible').first().click();
      await nav('Cộng đồng').click();
    };
    const input=page.locator('.tm-chat-composer textarea');
    const open=()=>page.locator('.tm-inbox a[href^="/inbox/group"]').first().click();
    if(frames){
      const label=engine.name()+'-'+width+'-'+(before?'before':'after');
      const shot=kind=>page.screenshot({path:'.local/launch/'+label+'-'+kind+'.png'});
      const link=getPost().locator('.tm-photo-story a').first();
      const waitFrame=async selector=>page.evaluate(selector=>new Promise((resolve,reject)=>{
        let previous=performance.now(),gap=0;
        function tick(){
          const now=performance.now();
          gap=Math.max(gap,now-previous);previous=now;
          const el=document.querySelector(selector);
          if(now-window.tap>8000)return reject(new Error('Frame timeout'));
          if(!el || (el instanceof HTMLImageElement && !el.naturalWidth))return requestAnimationFrame(tick);
          resolve([Math.round(now-window.tap),Math.round(gap)]);
        }
        requestAnimationFrame(tick);
      }),selector);
      const arm=()=>page.evaluate(()=>document.addEventListener('click',()=>{window.tap=performance.now()},{capture:true,once:true}));
      for(let i=0;i<6;i++){
        await arm();
        paths.length=0;
        await link.click();
        const frame=waitFrame('.tm-detail-photo img');
        if(!i){await page.locator('.tm-opening-photo').waitFor({state:'attached'});await shot('pending')}
        console.log(label,'post',i,await frame);
        assert.equal(paths.filter(p=>p==='/posts/entry2').length,1);
        assert(!paths.some(p=>p.endsWith('/media/img2')));
        if(!i)await shot('photo');
        await page.keyboard.press('Escape');
        await link.waitFor();
        await page.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
      }
      if(width>1000){
        await page.locator('.tm-inbox-avatars').first().waitFor();
        await inbox();
        await open();
        await input.fill('Chiều nay');
        for(let i=0;i<6;i++){
          await community();
          await page.locator('.tm-inbox-avatars').first().waitFor();
          paths.length=0;
          await arm();await inbox();
          const frame=await waitFrame('.tm-chat-bubble');
          assert.equal(await input.inputValue(),'Chiều nay');
          assert.match(await page.locator('.tm-chat-bubble').first().innerText(),/Đợi nhau/);
          console.log(label,'resume',i,frame,paths.filter(p=>p.startsWith('/inbox')));
          if(!before)assert.deepEqual(paths.filter(p=>p.startsWith('/inbox')),['/inbox']);
        }
        await community();await photo.waitFor();
      }
      denied=true;
      await link.click();
      await page.waitForResponse(r=>r.url().endsWith('/posts/entry2')&&r.status()===404);
      await photo.waitFor({state:'detached'});
      assert.equal(await page.locator('.tm-detail-photo img').count(),0);
      assert.deepEqual(errors,[]);
      return;
    }
    if(opening){
      assert(!paths.some(p=>p.endsWith('/messages')));
      paths.length=0;
      await page.evaluate(()=>{
        window.seen=[];
        new MutationObserver(()=>{
          for(const row of document.querySelectorAll('.tm-chat-bubble'))window.seen.push(row.textContent);
        }).observe(document.body,{childList:true,subtree:true});
      });
      const start=Date.now();
      await inbox();
      if(width<768){
        await page.locator('.tm-thread-link').first().waitFor();
        assert(!paths.some(p=>p.endsWith('/messages')));
        await page.locator('.tm-thread-link').first().click();
      }
      const expected=reordered?'Hẹn ở Huế':'Đợi nhau ở cầu';
      await page.locator('.tm-chat-bubble').filter({hasText:expected}).first().waitFor();
      const elapsed=Date.now()-start;
      await page.waitForLoadState('networkidle');
      const seen=await page.evaluate(()=>window.seen);
      assert(seen.length && seen.every(text=>text.includes(expected)));
      const chat=paths.filter(p=>p.startsWith('/inbox'));
      console.log('OPEN',engine.name(),width,elapsed,JSON.stringify(chat),reordered?'reordered':'same');
      if(!before&&width===1440){
        assert.equal(chat.filter(p=>p==='/inbox/group').length,0);
        assert.equal(chat.filter(p=>p==='/inbox/group/messages').length,1);
        assert.equal(chat.filter(p=>p==='/inbox/other/messages').length,reordered?1:0);
      }
      assert.deepEqual(errors,[]);
      return;
    }
    await inbox();
    if(width<768)await open();
    await page.locator('.tm-chat-bubble').first().waitFor();
    if(lateShelf){
      await input.fill('Chiều nay ra bến thuyền nhé');
      shelfGate=new Promise(resolve=>{releaseShelf=resolve});
      await community();
      await photo.waitFor();
      const offset=()=>getPost().evaluate(e=>e.getBoundingClientRect().top);
      await page.waitForFunction(()=>window.scrollY>0);
      const restored=await offset();
      // Stop any automatic restore and continue reading while guides load.
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(380);
      const reading=await offset();
      const transfers=reads;
      releaseShelf();
      await page.locator(lateStory?'.tm-story-chip':'.tm-guide-teaser').first().waitFor();
      await page.waitForLoadState('networkidle');
      const drift=(await offset())-reading;
      if(process.argv.includes('--capture'))await page.screenshot({path:'.local/launch/'+(lateStory?'story':'shelf')+'-return-'+engine.name()+'-'+width+'-'+(before?'before':'after')+'.png'});
      console.log(engine.name(),width,{top,restored,reading,drift,extra:reads-transfers});
      assert(Math.abs(top-restored)<3);
      if(!before){
        assert(Math.abs(drift)<3);
        assert.equal(reads,transfers);
      }
      await inbox();
      await input.waitFor();
      assert.equal(await input.inputValue(),'Chiều nay ra bến thuyền nhé');
      assert.deepEqual(errors,[]);
      return;
    }
    if(signals){
      await input.fill('Nháp chưa gửi');
      const bubble=text=>page.locator('.tm-chat-bubble').filter({hasText:text}).first().waitFor();
      const push=key=>page.evaluate(key=>window.chatWake(key),key);
      await bubble('msg');
      const first=requests;
      if(!before){assert.equal(first,1);assert.deepEqual(aborted,[])}
      await push('msg');
      await page.waitForTimeout(260);
      if(!before)assert.equal(requests,first);
      version='incoming';
      await push('incoming');
      await bubble('incoming');
      await community();
      await photo.waitFor();
      version='msg';
      const initial=requests;
      const next=page.waitForRequest(req=>req.url().endsWith('/group/messages'));
      await inbox();
      await next;
      await page.waitForFunction(()=>typeof window.chatWake==='function');
      version='arrived-during-read';
      await push(version);
      await bubble(version);
      assert.equal(await input.inputValue(),'Nháp chưa gửi');
      console.log('SIGNAL',engine.name(),width,{first,requests,race:requests-initial,aborted:aborted.length});
      if(!before){assert.deepEqual(aborted,[]);assert.equal(requests-initial,2)}
      assert.deepEqual(errors,[]);
      return;
    }
    await input.fill('Nháp chưa gửi');
    const log=page.locator('.tm-chat-list');
    const mark=page.locator('.tm-chat-bubble').filter({hasText:'Điểm hẹn số 12 '});
    const offset=()=>mark.evaluate(e=>e.getBoundingClientRect().top-e.parentElement.getBoundingClientRect().top);
    let prior;
    if(historyTest){
      await mark.evaluate(e=>e.parentElement.scrollTop+=e.getBoundingClientRect().top-e.parentElement.getBoundingClientRect().top-75);
      prior=await offset();
      assert(Math.abs(prior-75)<2);
    }
    changed=true;paths.length=0;
    const start=Date.now();
    await community();
    await photo.waitFor({state:'attached'});
    const feedMs=Date.now()-start;
    await page.waitForLoadState('networkidle');
    const newTop=await getPost().evaluate(e=>e.getBoundingClientRect().top);
    const back=Date.now();
    await inbox();
    await page.locator('.tm-inbox a[href^="/inbox/group"]').first().waitFor({state:'attached'});
    const automatic=await page.evaluate(()=>location.pathname.endsWith('/group')||document.querySelector('.tm-inbox-conversation-heading')?.innerText.includes('Miền Trung')||false);
    if(!automatic)await open();
    await page.locator('.tm-chat-bubble').filter({hasText:'Đã đến nơi'}).waitFor();
    assert.equal(await input.inputValue(),'Nháp chưa gửi');
    console.log(engine.name(),width,JSON.stringify({feedMs,chatMs:Date.now()-back,automatic,top,newTop,extra:reads-first,paths:paths.filter(x=>x.startsWith('/inbox')||x==='/community')}));
    if(historyTest){
      const now=await offset();
      console.log('history',engine.name(),width,prior,now);
      await page.screenshot({path:'.local/launch/history-'+(before?'before':'after')+'-'+engine.name()+'-'+width+'.png'});
      if(!before){
        assert(Math.abs(now-prior)<3);
        const updated=page.waitForResponse(r=>r.url().endsWith('/group/messages')&&r.request().method()==='GET');
        await page.locator('.tm-chat-catchup').click();
        const response=await updated;
        assert.equal(response.status(),200);
        assert.equal((await response.json()).items[0].id,'new-msg');
        await page.waitForFunction(()=>{const list=document.querySelector('.tm-chat-list');return list.scrollHeight-list.scrollTop-list.clientHeight<3});
        assert(await log.isVisible());
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if(!before){
      assert(automatic);assert(Math.abs(top-newTop)<3);assert.equal(reads,first);
      await community();
      await photo.waitFor();
      const go=async path=>{
        await page.locator('a.tm-nav-link[href^="/'+path+'"]:visible').first().click();
        await page.waitForURL(url=>url.pathname==='/'+path);
        await page.waitForLoadState('networkidle');
      };
      await go('saved');
      await page.locator('.tm-library-tools input').fill('Biển');
      await go('explore');
      const search=page.locator('input[type=search]:visible').first();
      await search.fill('Huế');
      await go('trips');
      await go('today');
      await go('saved');
      assert.equal(await page.locator('.tm-library-tools input').inputValue(),'Biển');
      await go('explore');
      assert.equal(await search.inputValue(),'Huế');
      if(width>1000) {
        await go('profile');
        await page.getByText('Cẩm nang',{exact:true}).first().click();
        await go('trips');
        await go('profile');
        assert.equal(new URL(page.url()).searchParams.get('tab'),'guides');
      }
      await community();
      await photo.waitFor();
      assert.equal(reads,first);
      console.log('sections PASS',engine.name(),width);
      await inbox();
      await input.waitFor();
      denied=true;
      await community();
      await page.waitForLoadState('networkidle');
      assert.equal(await getPost().count(),0);
      await inbox();
      await page.waitForLoadState('networkidle');
      assert.equal(await page.locator('.tm-chat-bubble').count(),0);
      assert.equal(await input.count(),0);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
try{
  await server.listen();
  for(const engine of process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])for(const width of [1440,390])await run(engine,width);
}finally{await server.close()}
