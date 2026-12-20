// Isolate session restoration and route loading with a delayed JS chunk and a guest.
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
process.env.VITE_API_BASE_URL='';
process.env.VITE_FIREBASE_PROJECT_ID='';
const switchUser=process.argv.includes('--switch');
const catalog=process.argv.includes('--catalog');
assert(!catalog||!switchUser);
const overlap=catalog||switchUser||process.argv.includes('--overlap');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
assert(!switchUser||variant==='after');
const server=await createServer({root:'apps/web',cacheDir:'node_modules/.vite-feed-entry',plugins:[{
  name:'guest-entry',enforce:'pre',
  load(id){
    if(catalog){
      const file=id.split('/apps/web/src/features/')[1];
      if(variant==='before'&&['Community.tsx','PostCard.tsx'].includes(file))
        return execFileSync('git',['show','07de1ff:src/apps/web/src/features/'+file],{encoding:'utf8'});
      return;
    }
    if(variant==='before'&&id.endsWith('/features/Community.tsx'))
      return execFileSync('git',['show','90c8f0b:src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
    if(variant==='before'&&overlap){
      const file=id.split('/apps/web/src/')[1];
      if(file==='App.tsx')
        return execFileSync('git',['show','90c8f0b:src/apps/web/src/'+file],{encoding:'utf8'});
      return;
    }
    if(variant==='before'&&id.endsWith('/src/App.tsx'))return execFileSync('git',['show','093e087:src/apps/web/src/App.tsx'],{encoding:'utf8'});
  },
  transform(code,id){
    // Match production effect counts. Vite dev StrictMode aborts and replays the first GET.
    if(id.endsWith('/src/main.tsx'))return code.replaceAll('StrictMode>', '>');
    if(id.endsWith('/src/lib/session.ts'))return code.replace('ready: !firebaseAuth','ready: false');
  }
}],server:{host:'127.0.0.1',port:4387,strictPort:true,hmr:false}});
try{
  await server.listen();
  for(const engine of [chromium,webkit,firefox]){
    const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
    try{
      const samples=[],visible=[];
      for(let i=0;i<(switchUser?1:3);i++){
        const page=await browser.newPage({viewport:{width:390,height:844}});
        const tagged=catalog&&i===1,empty=catalog&&i===2;
        let places=0;
        const names=Promise.withResolvers();
        let ready=false,early=0,feed=0,prepared=false,released=false,parallel=false;
        const {promise:restored,resolve:restore}=Promise.withResolvers();
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.route('**/features/Community.tsx*',async route=>{
          prepared=!ready;
          if(overlap)await restored;
          await page.waitForTimeout(overlap?550:250);
          released=true;
          await route.continue();
        });
        await page.route('**/v1/**',async route=>{
          if(!ready)early++;
          if(catalog&&new URL(route.request().url()).pathname==='/v1/places'){
            places++;
            if(tagged)await names.promise;
            return route.fulfill({json:{items:[{id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',photo:'/assets/catalog/hoi-an.webp'}],nextCursor:null}});
          }
          if(new URL(route.request().url()).pathname==='/v1/account'){
            return route.fulfill({json:{profile:{handle:'reader',displayName:'QA',tastes:[]}}});
          }
          if(new URL(route.request().url()).pathname==='/v1/community'){
            const signed=!!route.request().headers().authorization;
            if(switchUser)assert.equal(signed,feed===0);
            feed++;
            parallel=!released;
            if(overlap){
              await page.waitForTimeout(350);
              return route.fulfill({json:{items:empty?[]:[{id:'one',body:signed?'Chỉ phiên cũ':'Đi Hội An',kind:'status',author:{handle:'qa',displayName:'QA'},createdAt:Date.now(),visibility:signed?'followers':'public',mediaIds:[],placeIds:tagged?['hoi-an']:[],heartCount:0,hearted:false}],nextCursor:null}});
            }
          }
          return route.fulfill({json:{items:[],nextCursor:null}});
        });
        await page.goto('http://127.0.0.1:4387/community',{waitUntil:overlap?'commit':'load'});
        if(overlap){
          for(let j=0;!prepared&&j<1000;j++)await page.waitForTimeout(10);
          assert(prepared);
        }else await page.waitForTimeout(400);
        const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/community',{timeout:10000});
        const start=Date.now();
        ready=true;
        if(!switchUser)restore();
        await page.evaluate(async signed=>{
          const {useSession}=await import('/src/lib/session.ts');
          const started=performance.now();
          requestAnimationFrame(function frame(){
            const post=document.querySelector('.tm-feed .tm-post');
            if(post?.getBoundingClientRect().height&&post.innerText.includes('Đi Hội An')){
              window.firstPost=Math.round(performance.now()-started);
            }else requestAnimationFrame(frame);
          });
          useSession.setState({ready:true,user:signed?{uid:'reader',getIdToken:async()=>'local'}:null,verified:signed,generation:signed?1:0});
        },switchUser);
        await (await response).finished();
        if(switchUser){
          assert(!released);
          await page.evaluate(async()=>{
            window.leak=false;
            new MutationObserver(()=>{if(document.body.textContent.includes('Chỉ phiên cũ'))window.leak=true})
              .observe(document.body,{subtree:true,childList:true,characterData:true});
            (await import('/src/lib/session.ts')).useSession.setState({user:null,verified:false,generation:2});
          });
          restore();
        }
        samples.push(Date.now()-start);
        if(catalog){
          if(!empty)await page.waitForFunction(()=>window.firstPost>0,null,{timeout:8000});
          if(tagged){
            const link=page.locator('.tm-post a[href="/places/hoi-an"]');
            const position=()=>page.locator('.tm-feed .tm-post').evaluate(el=>el.getBoundingClientRect().height);
            const height=await position();
            const initial=await link.elementHandle({timeout:5000});
            await initial.focus();
            assert(await initial.evaluate(el=>el===document.activeElement));
            names.resolve();
            await link.filter({hasText:'Phố cổ Hội An'}).waitFor({timeout:5000});
            const change=(await position())-height;
            const retained=await initial.evaluate(el=>el.isConnected);
            console.log('tag',engine.name(),variant,change,retained);
            assert.equal(retained,variant==='after');
            assert.equal(await initial.evaluate(el=>el===document.activeElement),retained);
            if(retained)assert.equal(change,0);
          }
          if(empty)await page.locator('.tm-postcard[href="/places/hoi-an"]').waitFor({timeout:5000});
          assert.deepEqual(errors,[]);
          assert(parallel);
        }else if(overlap){
          await page.waitForFunction(()=>window.firstPost>0,null,{timeout:8000});
          visible.push(await page.evaluate(()=>window.firstPost));
          assert.equal(parallel,variant==='after');
          assert.deepEqual(errors,[]);
        }
        await page.waitForLoadState('networkidle');
        if(catalog){
          assert.equal(places,Number(variant==='before'||tagged||empty));
          console.log('PASS',engine.name(),variant,empty?'empty':tagged?'tagged':'untagged','catalog requests',places);
        }
        assert.equal(early,0);
        assert.equal(feed,switchUser?2:1);
        if(switchUser)assert.equal(await page.evaluate(()=>window.leak),false);
        assert.equal(prepared,overlap||variant==='after');
        await page.close();
      }
      if(catalog)continue;
      if(switchUser){console.log('PASS',engine.name(),'signed to guest before code ready');continue;}
      if(overlap)console.log(engine.name(),variant,'visible',visible,'median',visible.sort((a,b)=>a-b)[1]);
      console.log(engine.name(),variant,samples,'median',samples.sort((a,b)=>a-b)[1]);
    }finally{await browser.close()}
  }
}finally{await server.close()}
