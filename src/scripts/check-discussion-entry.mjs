import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const reopen=process.argv.includes('--cold-reopen');
const coldThread=reopen||process.argv.includes('--cold-thread');
const album=process.argv.includes('--album-resume');
const resume=album||process.argv.includes('--resume');
const restored=process.argv.includes('--restored');
const direct=restored||process.argv.includes('--direct');
const notice=process.argv.includes('--notice');
const before=process.argv.includes('--before');
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',cacheDir:direct?'node_modules/.vite-direct-entry':'node_modules/.vite-entry-discussion',
  server:{host:'127.0.0.1',port:direct?4396:4395,strictPort:true,hmr:false},
  plugins:direct?[{name:'wait-for-session',enforce:'pre',transform(code,id){
    if(restored&&before){
      const file=id.split('/apps/web/src/')[1];
      if(['App.tsx','lib/postOpen.ts','features/Community.tsx'].includes(file))
        return execFileSync('git',['show','62f95ba:src/apps/web/src/'+file],{encoding:'utf8'});
    }
    if(id.endsWith('/lib/session.ts')){
      assert(code.includes('ready: !firebaseAuth'));
      return code.replace('ready: !firebaseAuth','ready: false');
    }
  }}]:before?[{name:'entry-baseline',enforce:'pre',load(id){
    const file=id.split('/apps/web/src/')[1];
    if(album)return ['features/Community.tsx','lib/postReading.ts'].includes(file)
      ?execFileSync('git',['show','86af29d:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
    if(coldThread)return file==='lib/postOpen.ts'
      ?execFileSync('git',['show','960badb:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
    if(resume)return file==='features/Community.tsx'
      ?execFileSync('git',['show','04c8078:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
    // Keep the route compatible with the historical postOpen exports.
    if(!notice&&['App.tsx'].includes(file))
      return execFileSync('git',['show','5146dc1:src/apps/web/src/'+file],{encoding:'utf8'});
    if(notice)return file==='features/Notifications.tsx'
      ?execFileSync('git',['show','ce58f1e:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
    if(['features/Community.tsx','features/PostCard.tsx','lib/postOpen.ts'].includes(file))
      return execFileSync('git',['show','d36bc8b:src/apps/web/src/'+file],{encoding:'utf8'});
  }}]:[]});
const author={handle:'mai-an',displayName:'Mai An',tastes:[]};
const post={id:'river',kind:'status',author,body:'Hẹn ở bến thuyền',visibility:'followers',mediaIds:[],
  placeIds:[],heartCount:0,hearted:false,createdAt:Date.now()-60000};
const saved={id:post.id,kind:'post',collectionId:'default',available:true,title:post.body,
  postPreview:{author,cover:null,photo:null}};
const list=items=>({items,nextCursor:null});

async function invalidate(page,mode){
  await page.evaluate(event=>{
    window.dispatchEvent(event==='media'
      ?new CustomEvent('tripmate:post-media-denied',{detail:{postId:'river',mediaId:'cover'}})
      :new CustomEvent('tripmate:following',{detail:{enabled:false,handle:'mai-an'}}));
  },mode);
}

async function directEntry(browser,engine,mode){
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const photo=mode==='photo';
  const code=Promise.withResolvers(),waiting=Promise.withResolvers();
  const reads=[],errors=[];
  let denied=false;
  p.on('pageerror',error=>errors.push(error.message));
  p.setDefaultTimeout(7000);
  const session=actor=>p.evaluate(async name=>{
    const {useSession}=await import('/src/lib/session.ts');
    const {useWorkspace}=await import('/src/state/workspace.ts');
    useWorkspace.getState().setActor(name);
    const user=name?{uid:name,getIdToken:async()=>name}:null;
    useSession.setState(s=>({user,verified:!!user,ready:true,generation:s.generation+1}));
  },actor);
  try{
    await p.route('**/features/Community.tsx*',async route=>{
      waiting.resolve();
      await code.promise;
      await route.continue();
    });
    await p.route('**/v1/**',async route=>{
      const request=route.request(),path=new URL(request.url()).pathname;
      if(path.startsWith('/v1/posts/')){
        reads.push([path,request.headers().authorization]);
        if(photo){
          if(path.endsWith('/media/second'))return route.fulfill({path:'apps/web/public/assets/catalog/hoi-an.webp',contentType:'image/webp'});
          return route.fulfill({json:{...post,kind:'photo',mediaIds:['first','second']}});
        }
        if(restored&&mode==='authorized')await delay(260);
        if(denied)return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
        if(path.endsWith('/comments'))return route.fulfill({json:list([{id:'r',author,body:'Hẹn lúc sáu giờ',placeIds:[],createdAt:Date.now()}])});
        return route.fulfill({json:post});
      }
      return route.fulfill({json:path==='/v1/account'?{profile:author}:list([])});
    });
    const url='http://127.0.0.1:4396/posts/river';
    if(restored){
      // Reload a real history entry. No JS request or grant survives it.
      await p.route(url,route=>route.fulfill({contentType:'text/html',body:'<title>Saved</title>'}),{times:1});
      await p.goto(url);
      await p.evaluate(photo=>{
        history.replaceState({idx:1,key:'restored-key',usr:{opening:'old-press',from:'/saved',
          photoId:photo?'second':undefined,
          background:{pathname:'/saved',search:'',hash:'',state:null,key:'prior'}}},'');
      },photo);
      await p.reload({waitUntil:'commit'});
    }else await p.goto(url,{waitUntil:'commit'});
    if(restored&&before)await p.getByText('Đang tải…',{exact:true}).first().waitFor();
    else await Promise.race([waiting.promise,delay(6000).then(()=>{throw Error('route not requested')})]);
    await p.waitForTimeout(100);
    assert.deepEqual(reads,[]);
    await p.evaluate(()=>{
      window.exposed=false;
      new MutationObserver(()=>{
        if(document.querySelector('.tm-reply,.tm-discussion-compose textarea')||document.body.innerText.includes('Hẹn ở bến thuyền'))window.exposed=true;
      }).observe(document.body,{childList:true,subtree:true});
    });
    const start=performance.now();
    await session('first');
    if(photo){
      await p.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/v1/posts/river')));
      assert.deepEqual(reads,[['/v1/posts/river','Bearer first']]);
      code.resolve();
      await p.locator('.tm-detail-photo img').waitFor();
      assert.deepEqual(reads,[['/v1/posts/river','Bearer first'],['/v1/posts/river/media/second','Bearer first']]);
      assert.deepEqual(errors,[]);
      console.log('PASS restored photo',engine.name());
      return;
    }
    if(restored&&mode==='authorized'){
      await delay(400);
      assert.equal(reads.length,before?0:2);
      assert.equal(await p.evaluate(()=>window.exposed),false);
      code.resolve();
    }
    await p.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/v1/posts/river')).length===2);
    assert.equal(reads.length,2);
    assert(reads.every(([,auth])=>auth==='Bearer first'));
    if(!restored||mode!=='authorized')assert.equal(await p.evaluate(()=>window.exposed),false);
    denied=mode!=='authorized';
    if(mode==='switch')await session('second');
    if(mode==='hidden')await p.evaluate(()=>{
      for(const value of [true,false]){
        Object.defineProperty(document,'hidden',{value,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
      }
    });
    if(mode==='history')await p.evaluate(()=>window.dispatchEvent(new PopStateEvent('popstate',{state:history.state})));
    if(mode==='unfollow'||mode==='media')await invalidate(p,mode);
    if(mode==='expired')await p.waitForTimeout(1100);
    code.resolve();
    if(denied){
      await p.waitForFunction(()=>window.exposed||document.querySelector('.tm-dialog-post-detail [role=alert]'));
      assert.equal(await p.evaluate(()=>window.exposed),false,mode);
      await p.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
      assert.equal(reads.length,4);
      assert(reads.slice(2).every(([,auth])=>auth===(mode==='switch'?'Bearer second':'Bearer first')));
    }else{
      await p.locator('.tm-reply').waitFor();
      if(restored)console.log('TIME',engine.name(),Math.round(performance.now()-start));
      await p.locator('.tm-discussion-compose textarea:enabled').waitFor();
      // Keep the route mock alive through the bookmark check on WebKit.
      await p.waitForLoadState('networkidle');
      assert.equal(reads.length,2);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS direct',engine.name(),mode,reads.length);
  }finally{code.resolve();await p.close()}
}

async function sample(browser,engine,run){
  const p=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
  const errors=[],requests=[],marks=[];
  let mediaReads=0;
  let returning=false;
  const origin=notice?'/notifications':'/saved';
  p.on('pageerror',error=>errors.push(error.message));
  p.setDefaultTimeout(10000);
  let opened=false,loaded=false,denied=false;
  const interrupt=typeof run==='string';
  const retry=run==='revoked'||run==='offline';
  const replyGate=Promise.withResolvers();
  const detailGate=Promise.withResolvers();
  const code=Promise.withResolvers();
  const path='/v1/posts/river';
  try{
    await p.route('**/features/Community.tsx*',async route=>{
      await code.promise;
      loaded=true;
      await route.continue();
    });
    await p.route('**/v1/**',async route=>{
      const url=new URL(route.request().url()).pathname;
      if(url==='/v1/notifications')return route.fulfill({json:list([{id:'n1',type:'mention',href:'/posts/river',
        label:'Mai An đã nhắc đến bạn trong bài viết.',read:marks.length>0,createdAt:Date.now()}])});
      if(url==='/v1/notifications/n1/read'){
        marks.push(route.request().method());
        return route.fulfill({json:{ok:true}});
      }
      if(album&&url===path+'/media/cover'){
        mediaReads++;
        return route.fulfill({path:'apps/web/public/assets/catalog/hoi-an-evening.webp',contentType:'image/webp'});
      }
      if(url===path||url===path+'/comments'){
        requests.push({reply:url!==path,loaded,opened});
        if(coldThread&&requests.length<=2){
          await (url===path?detailGate:replyGate).promise;
          if(url!==path&&run!=='slow'&&run!=='allow-back')
            return route.fulfill({status:run==='offline-back'?503:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
        }
        if(returning){
          const fail=(run==='deny-post'&&url===path)||(run==='deny-replies'&&url!==path);
          await delay(fail?100:350);
          if(fail)return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
        }
        if(retry&&requests.length<=2){
          if(url===path)await detailGate.promise;
          else return route.fulfill({status:run==='revoked'?404:503,json:{code:'unavailable',requestId:crypto.randomUUID()}});
        }
        if(denied)return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
        if(!interrupt&&!resume)await delay(350);
        return route.fulfill({json:url===path?(album?{...post,kind:'photo',mediaIds:['cover']}:post):list([{author,id:'reply',body:'Hẹn lúc sáu giờ',createdAt:Date.now(),placeIds:[]}])});
      }
      await route.fulfill({json:url==='/v1/account'?{profile:author}:url==='/v1/saved'?list([saved]):list([])});
    });
    await p.goto('http://127.0.0.1:4395'+origin);
    await p.evaluate(async()=>{
      const {useWorkspace}=await import('/src/state/workspace.ts');
      useWorkspace.getState().setActor('linh');
      const {useSession}=await import('/src/lib/session.ts');
      useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
    });
    const link=p.locator(notice?'.tm-notice-row a[href="/posts/river"]':'.tm-saved-image-card[href="/posts/river"]');
    if(notice)await link.waitFor();
    else await link.getByText('@mai-an',{exact:false}).waitFor();
    await p.evaluate(()=>document.fonts.ready);
    assert.deepEqual(requests,[]);
    assert.deepEqual(marks,[]);
    if(coldThread){
      const detail=p.waitForResponse(r=>new URL(r.url()).pathname===path);
      const response=p.waitForResponse(r=>new URL(r.url()).pathname===path+'/comments');
      if(reopen)void response.catch(()=>{}); // The next visit cancels this read.
      opened=true;
      await link.click();
      await p.waitForURL('**/posts/river');
      for(let i=0;i<100&&requests.length<2;i++)await delay(15);
      assert.equal(requests.length,2);
      assert(!loaded);
      const dialog=p.locator('.tm-dialog-post-detail');
      if(run==='slow'||run==='slow-deny'){
        await delay(1150);
        code.resolve();
        await dialog.waitFor({state:'attached'});
        await delay(250);
        assert.equal(await dialog.locator('.tm-reply,textarea').count(),0);
        replyGate.resolve();
        if(!before)await (await response).finished();
        if(run==='slow-deny')await dialog.locator('[role=alert]').first().waitFor();
        detailGate.resolve();
        if(run==='slow')await dialog.locator('.tm-reply').waitFor();
        else {
          await delay(200);
          assert.equal(await dialog.locator('.tm-reply,textarea').count(),0);
        }
        console.log(engine.name(),run,requests.length);
        for(const reply of [true,false])assert.equal(requests.filter(r=>r.reply===reply).length,before?2:1);
      }else{
        detailGate.resolve();
        await (await detail).finished();
        await delay(100);
        if(run==='deny-first'){
          replyGate.resolve();
          await (await response).finished();
        }
        await p.goBack();
        await p.waitForURL('**'+origin);
        if(reopen){
          if(run==='new-tap'){
            await link.click();
            await p.waitForURL('**/posts/river');
            code.resolve();
            await dialog.locator('.tm-reply').waitFor();
            await p.goBack();
            await link.waitFor();
          }else{
            await p.evaluate(async()=>{
              const {useSession}=await import('/src/lib/session.ts');
              useSession.setState({user:{uid:'new',getIdToken:async()=>'local'},verified:true,generation:2});
            });
          }
          replyGate.resolve();
          await delay(300);
          assert.equal(await p.evaluate(async()=>{
            const {useWorkspace}=await import('/src/state/workspace.ts');
            return useWorkspace.getState().withdrawnPosts.includes('river');
          }),false);
          assert(await link.isVisible());
          assert.equal(requests.length,run==='new-tap'?4:2);
          assert.deepEqual(errors,[]);
          console.log('PASS stale comments',engine.name(),run);
          return;
        }
        replyGate.resolve();
        await (await response).finished();
        await delay(250);
        const visible=await link.isVisible();
        console.log(engine.name(),run,'saved',visible);
        if(engine===chromium&&run==='deny-back')await p.screenshot({path:'.local/launch/v4-thread-back-'+(before?'before':'after')+'.png'});
        assert.equal(visible,before||['allow-back','offline-back'].includes(run));
        assert.equal(requests.length,2);
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if(album){
      const {changeVisibility}=await import('./page-transition.mjs');
      code.resolve();
      await link.click();
      const dialog=p.locator('.tm-dialog-post-detail');
      const toggle=dialog.locator('.tm-view-toggle');
      const image=dialog.locator('.tm-detail-photo img');
      const reply=dialog.locator('.tm-reply');
      const text=dialog.locator('textarea');
      const note='Gặp nhau lúc nào?';
      await reply.waitFor();
      await text.fill(note);
      await toggle.click();
      await image.evaluate(img=>img.decode());
      const first=await image.elementHandle();
      await toggle.click();
      await reply.waitFor();
      assert.equal(await text.inputValue(),note);
      await toggle.click();
      await image.waitFor();
      assert(await first.evaluate(img=>img.isConnected));
      assert.equal(requests.length,2);
      assert.equal(mediaReads,1);
      returning=true;
      if(run==='history'){
        await p.goBack();
        await p.waitForURL('**/saved');
        await dialog.waitFor({state:'detached'});
        await p.goForward();
      }else{
        await changeVisibility(p,true,run==='page');
        await image.waitFor({state:'detached'});
        await changeVisibility(p,false,run==='page');
      }
      const alert=dialog.locator('[role=alert]').first();
      if(run==='deny-post'){
        await alert.waitFor();
        assert.equal(await image.count(),0);
        assert.equal(mediaReads,1);
        assert.equal(requests.length,3);
      }else{
        await image.waitFor();
        await image.evaluate(img=>img.decode());
        await delay(480);
        const reads=requests.filter(r=>r.reply).length;
        console.log('ALBUM',engine.name(),run,'replies on return',reads-1,'media',mediaReads);
        assert.equal(reads,before?2:1);
        assert.equal(requests.length,2+reads);
        assert.equal(mediaReads,2);
        if(!before){
          assert.equal(await reply.count(),0);
          await toggle.click();
          if(run==='deny-replies'){
            await alert.waitFor();
            assert.equal(await image.count(),0);
            assert.equal(await text.count(),0);
          }else{
            await reply.waitFor();
            assert.equal(await text.inputValue(),note);
            await toggle.click();
            await image.waitFor();
          }
          assert.equal(requests.length,4);
          assert.equal(mediaReads,2);
        }
      }
      assert.deepEqual(errors,[]);
      console.log('PASS album',engine.name(),run);
      return;
    }
    if(resume){
      const {changeVisibility}=await import('./page-transition.mjs');
      code.resolve();
      await link.click();
      const dialog=p.locator('.tm-dialog-post-detail');
      await dialog.locator('.tm-reply').waitFor();
      await dialog.locator('textarea').fill('Gặp nhau lúc nào?');
      await changeVisibility(p,true);
      await dialog.locator('.tm-reply').waitFor({state:'detached'});
      assert.equal(requests.length,2);
      returning=true;
      await p.evaluate(()=>{
        window.start=performance.now();
        window.exposed=false;
        const visible=()=>document.querySelector('.tm-dialog-post-detail .tm-reply,.tm-dialog-post-detail textarea')||
          document.querySelector('.tm-dialog-post-detail')?.innerText.includes('Hẹn ở bến thuyền');
        new MutationObserver(()=>{if(visible())window.exposed=true}).observe(document.body,{childList:true,subtree:true});
        requestAnimationFrame(function frame(){
          if(document.querySelector('.tm-dialog-post-detail .tm-reply')?.getBoundingClientRect().height&&
            document.querySelector('.tm-dialog-post-detail textarea:enabled')?.value==='Gặp nhau lúc nào?'){
            window.ready=Math.round(performance.now()-window.start);
          }else requestAnimationFrame(frame);
        });
      });
      await changeVisibility(p,false);
      if(interrupt){
        await dialog.locator('[role=alert]').first().waitFor();
        await delay(420);
        assert.equal(await p.evaluate(()=>window.exposed),false);
      }else await p.waitForFunction(()=>window.ready);
      const result=await p.evaluate(()=>({ms:window.ready,reads:performance.getEntriesByType('resource')
        .filter(r=>r.name.includes('/v1/posts/river')&&r.startTime>=window.start)
        .map(r=>Math.round(r.startTime-window.start))}));
      assert.equal(requests.filter(r=>r.reply).length,2);
      assert.equal(requests.filter(r=>!r.reply).length,2);
      if(!interrupt){
        assert.equal(result.reads.length,2);
        if(before)assert(result.reads[1]-result.reads[0]>=340);
      }
      // Let the profile badge finish before closing the intercepted page.
      await delay(120);
      assert.deepEqual(errors,[]);
      console.log('RESUME',engine.name(),run,result);
      return result.ms;
    }
    if(interrupt){
      const response=p.waitForResponse(r=>new URL(r.url()).pathname===path+'/comments');
      const detail=p.waitForResponse(r=>new URL(r.url()).pathname===path);
      opened=true;
      await link.click();
      if(retry){
        await (await response).finished();
        assert(!loaded);
        code.resolve();
        const dialog=p.locator('.tm-dialog-post-detail');
        const retryButton=dialog.locator('[role=alert] button');
        if(run==='revoked')await retryButton.waitFor();
        detailGate.resolve();
        await (await detail).finished();
        await retryButton.waitFor();
        await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        assert.equal(await dialog.locator('.tm-reply').count(),0);
        assert.equal(await dialog.locator('textarea').count(),run==='revoked'?0:1);
        assert.equal(requests.length,2);
        // Once the detail is authorized again, the withdrawn Saved card
        // remounts behind it. Its author preview needs an independent read.
        await retryButton.click();
        await dialog.locator('.tm-reply').waitFor();
        await dialog.locator('textarea:enabled').waitFor();
        assert.equal(requests.filter(r=>r.reply).length,2);
        if(!notice&&run==='revoked')await link.getByText('@mai-an',{exact:false}).waitFor();
        assert.equal(requests.filter(r=>!r.reply).length,run==='revoked'?(notice?2:3):1);
        assert.deepEqual(errors,[]);
        console.log('PASS retry',engine.name(),run,requests.length);
        return;
      }
      await Promise.all([response,detail].map(async r=>(await r).finished()));
      assert(!loaded);
      denied=true;
      if(run==='unfollow'||run==='media')await invalidate(p,run);
      else if(run==='back'){
        await p.goBack();
        await p.waitForURL('**'+origin);
        await p.goForward();
        await p.waitForURL('**/posts/river');
      }else{
        await p.evaluate(()=>{
          for(const hidden of [true,false]){
            Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
          }
        });
      }
      await p.evaluate(()=>{
        window.leaked=false;
        new MutationObserver(()=>{
          if(document.querySelector('.tm-dialog-post-detail .tm-reply,.tm-dialog-post-detail textarea'))window.leaked=true;
        }).observe(document.body,{childList:true,subtree:true});
      });
      code.resolve();
      await p.waitForFunction(()=>document.querySelector('.tm-dialog-post-detail [role=alert]')||window.leaked);
      console.log('Interrupted read',engine.name(),run,requests.length,'exposed',await p.evaluate(()=>window.leaked));
      await p.locator('.tm-dialog-post-detail [role=alert]').first().waitFor({timeout:3500});
      assert.equal(await p.evaluate(()=>window.leaked),false);
      assert.equal(requests.filter(r=>r.loaded&&!r.reply).length,1);
      assert.equal(requests.filter(r=>r.loaded&&r.reply).length,1);
      assert.deepEqual(errors,[]);
      console.log('PASS interrupted',engine.name(),run);
      return;
    }
    const tap=Promise.withResolvers();
    await p.exposeFunction('startClock',()=>tap.resolve());
    await link.evaluate(el=>el.addEventListener('click',()=>{
      const start=performance.now();
      void window.startClock();
      requestAnimationFrame(function frame(){
        const reply=document.querySelector('.tm-reply');
        const input=document.querySelector('.tm-discussion-compose textarea');
        if(reply?.getBoundingClientRect().height&&reply.textContent.includes('Hẹn lúc sáu giờ')&&input&&!input.disabled)
          window.elapsed=Math.round(performance.now()-start);
        else requestAnimationFrame(frame);
      });
    },{once:true}));
    opened=true;
    const release=tap.promise.then(async()=>{
      await delay(300);
      code.resolve();
      if(run===1&&engine===chromium){
        await delay(250);
        await p.screenshot({path:'.local/launch/v4-'+(notice?'notice-entry':'thread-entry')+'-'+(before?'before':'after')+'.png'});
      }
    });
    await link.click();
    await release;
    await p.waitForFunction(()=>window.elapsed);
    const ms=await p.evaluate(()=>window.elapsed);
    console.log('ENTRY',engine.name(),run,ms,JSON.stringify(requests));
    assert.equal(requests.length,2);
    assert.equal(requests.filter(r=>r.reply).length,1);
    assert(requests.every(r=>r.opened&&r.loaded===before));
    assert.deepEqual(errors,[]);
    if(notice){
      assert.deepEqual(marks,['PUT']);
      await p.keyboard.press('Escape');
      await link.waitFor();
      assert.equal(new URL(p.url()).pathname,origin);
      assert.equal(await p.locator('.tm-mark-read').count(),0);
      assert.deepEqual(marks,['PUT']);
      assert.deepEqual(errors,[]);
    }
    return ms;
  }finally{replyGate.resolve();detailGate.resolve();code.resolve();await p.close()}
}
try{
  await server.listen();
  for(const engine of [chromium,webkit,firefox]){
    const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
    try{
      if(direct){
        if(restored){
          if(!before)await directEntry(browser,engine,'photo');
          for(let i=0;i<2;i++)await directEntry(browser,engine,'authorized');
        }
        for(const mode of restored&&before?['authorized']:['authorized','switch','hidden','history','expired','unfollow','media'])await directEntry(browser,engine,mode);
        continue;
      }
      if(coldThread){
        for(const run of reopen?['new-tap','switch']:notice?['slow','slow-deny']:['deny-back','deny-first','slow','slow-deny','allow-back','offline-back'])await sample(browser,engine,run);
        continue;
      }
      if(album){
        for(const run of ['tab','page','history',...before?[]:['deny-post','deny-replies']])await sample(browser,engine,run);
        continue;
      }
      if(resume&&!before){
        for(const run of ['deny-post','deny-replies'])await sample(browser,engine,run);
      }
      if(process.argv.includes('--interrupt')){
        for(const event of ['revoked','offline','hidden','back','unfollow','media'])await sample(browser,engine,event);
        continue;
      }
      const results=[];
      for(let i=0;i<4;i++)results.push(await sample(browser,engine,i));
      console.log('ENTRY summary',engine.name(),results);
    }finally{await browser.close()}
  }
}finally{await server.close()}
