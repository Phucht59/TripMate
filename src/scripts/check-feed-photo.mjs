// Build with build-cloud-web.mjs stg --probe. Run check-public-opens.mjs --compact
// under the Auth + Firestore emulators. Every browser request is intercepted.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import sharp from 'sharp';
import {chromium,webkit,firefox} from 'playwright-core';
import {observeFeedFrame,feedVariant} from './observe-feed-frame.mjs';
import {feedPhotoRepresentation} from '@tripmate/api-contract/social';

export async function checkFeedPhoto({api,db,writer,uid,viewer}){
  const source=await readFile('apps/web/public/assets/catalog/dai-noi.webp');
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  const post=db.doc('beta2Posts/entry'),file=db.doc('beta2Media/cover');
  const path='/v1/posts/entry/media/cover';
  const headers={accept:feedPhotoRepresentation};
  const preview=()=>api.request(path,{headers});
  await post.create({uid:writer,body:'Đi Huế',kind:'photo',visibility:'public',
    withdrawn:false,placeIds:[],mediaIds:['cover'],guideId:null,createdAt:Date.now(),heartCount:0});
  await file.create({postId:'entry',uid:writer,sha256:digest(source),bytes:source.length});
  const original=globalThis.fetch;
  let downloads=0,storage=source,onDownload;
  delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
  process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
  process.env.TRIPMATE_MEDIA_SUPABASE_KEY='sb_secret_fixture';
  globalThis.fetch=async(input,options)=>{
    if(new URL(String(input)).hostname!=='storage.example.test')return original(input,options);
    downloads++;
    if(onDownload)await onDownload();
    return new Response(storage,{headers:{'content-type':'image/webp'}});
  };
  // Use the probe bundle so mount counts match production, with all connections intercepted.
  const before=process.argv.includes('--prior-close');
  const baseline=process.argv.includes('--lazy-lead');
  const shader=process.argv.includes('--shader-dock');
  const priorScroll=process.argv.includes('--prior-scroll');
  const scroll=priorScroll||process.argv.includes('--scroll');
  const priorTablet=process.argv.includes('--prior-tablet');
  const tablet=priorTablet||process.argv.includes('--tablet');
  const variants=process.argv.includes('--variants');
  const priorDesktop=process.argv.includes('--prior-desktop');
  const priorScale=process.argv.includes('--prior-scale');
  const scale=priorScale||process.argv.includes('--scale');
  const desktop=scale||priorDesktop||process.argv.includes('--desktop');
  const root=desktop?'.local/launch/desktop-feed-'+(priorDesktop?'before':'after'):variants?'.local/launch/hosting-stg/public':priorTablet?'.local/launch/probe-bb6b177':priorScroll?'.local/launch/probe-cb6fa69':shader?'.local/launch/probe-47e5fc1':baseline?'.local/launch/probe-2ac5d04':before?'.local/launch/hosting-stg/public':'.local/launch/probe-hosting-stg/public';
  if(desktop){
    const {build}=await import('vite');
    const {resolve}=await import('node:path');
    const {execFileSync}=await import('node:child_process');
    await build({root:'apps/web',envFile:false,logLevel:'error',build:{outDir:resolve(root)},
      define:Object.fromEntries(Object.entries({
        VITE_FIREBASE_PROJECT_ID:'fixture-tripmate',VITE_FIREBASE_AUTH_DOMAIN:'auth.example.test',
        VITE_FIREBASE_API_KEY:'local-fixture',VITE_FIREBASE_APP_ID:'fixture',VITE_API_BASE_URL:'https://api.example.test',
      }).map(([key,value])=>['import.meta.env.'+key,JSON.stringify(value)])),
      plugins:priorDesktop||priorScale?[{name:'prior-desktop',enforce:'pre',load(id){
        if(id.endsWith('/components/tripmate/PrivatePhoto.tsx'))return execFileSync('git',
          ['show',priorScale?'e0e1fe2:src/apps/web/src/components/tripmate/PrivatePhoto.tsx':'d40b44f:src/apps/web/src/components/tripmate/PrivatePhoto.tsx'],{encoding:'utf8'});
      }}]:[]});
  }
  if(variants)assert.equal(JSON.parse(await readFile(root+'/release.json','utf8')).release,process.env.TRIPMATE_RELEASE);
  if(priorTablet)assert.equal(JSON.parse(await readFile(root+'/release.json','utf8')).release,
    'bb6b177bd7cb061c93b9e50a07453225819830d1');
  if(priorScroll)assert.equal(JSON.parse(await readFile(root+'/release.json','utf8')).release,
    'cb6fa69891f1175590dccb5550cb1d5ba8d1be2d');
  if(shader)assert.equal(JSON.parse(await readFile(root+'/release.json','utf8')).release,
    '47e5fc198631a4461a87d79398f8533801f1e159');
  if(baseline)assert.equal(JSON.parse(await readFile(root+'/release.json','utf8')).release,
    '2ac5d049c5398224b62022956c6d52403acc47a3');
  if(before)assert.equal(JSON.parse(await readFile(root+'/release.json','utf8')).release,
    '767e2395bb32627ef37dd011cd586c2efa44d187');
  const origin='https://local.invalid';
  try{
    const full=await api.request(path);
    assert.deepEqual(Buffer.from(await full.arrayBuffer()),source);
    const prior=db.getAll;
    let reads=0;
    db.getAll=async(...refs)=>{reads++;return prior.apply(db,refs)};
    const start=performance.now();
    const [a,b]=await Promise.all([preview(),preview()]);
    const small=Buffer.from(await a.arrayBuffer());
    assert.equal(a.headers.get('content-type'),feedPhotoRepresentation);
    assert.match(a.headers.get('vary'),/accept/i);
    assert.match(a.headers.get('cache-control'),/no-store/);
    assert.deepEqual(Buffer.from(await b.arrayBuffer()),small);
    const info=await sharp(small).metadata();
    assert.equal(info.width,840);
    assert.equal(info.height,630);
    assert(!info.exif&&!info.xmp&&!info.icc);
    assert(small.length<=.75*source.length);
    const cold=reads;
    reads=0;
    assert.deepEqual(Buffer.from(await (await preview()).arrayBuffer()),small);
    const warm=reads;
    assert(cold>=2*warm+2);
    db.getAll=prior;
    assert.equal(downloads,1);
    console.log('PASS compact',source.length,small.length,'batches',cold,warm,'total ms',Math.round(performance.now()-start));
    const block=db.doc('beta2Accounts/'+writer+'/blocks/'+uid);
    await block.create({enabled:true});
    assert.equal((await api.request(path,{headers:{...viewer,...headers}})).status,404);
    await block.delete();
    await post.update({visibility:'followers'});
    assert.equal((await preview()).status,404);
    await db.doc('beta2Accounts/'+uid+'/following/'+writer).create({enabled:true});
    const restricted=await api.request(path,{headers:{...viewer,...headers}});
    assert.equal(restricted.headers.get('content-type'),'image/webp');
    assert.deepEqual(Buffer.from(await restricted.arrayBuffer()),source);
    await post.update({visibility:'public'});
    await file.update({removedAt:Date.now()});
    assert.equal((await preview()).status,404);
    await file.update({removedAt:null});
    console.log('PASS denied reader, restricted original and removed attachment');
    // Force an attachment change between the first batch and the recheck
    // on a cached original that has no compact version yet.
    const alternate=db.doc('beta2Media/second');
    await alternate.create({postId:'entry',uid:writer,sha256:digest(source),bytes:source.length});
    await post.update({mediaIds:['cover','second']});
    const other='/v1/posts/entry/media/second';
    assert.equal((await api.request(other)).status,200);
    let changed=false;
    db.getAll=async(...refs)=>{
      const docs=await prior.apply(db,refs);
      if(!changed&&refs.some(ref=>ref.path===alternate.path)){
        changed=true;
        await alternate.update({removedAt:Date.now()});
      }
      return docs;
    };
    try{
      const denied=await api.request(other,{headers});
      assert(changed);
      assert.equal(denied.status,404);
      assert.equal(denied.headers.get('server-timing'),null);
    }finally{db.getAll=prior}
    await post.update({mediaIds:['cover']});
    console.log('PASS removal during generation with original already in memory');
    if(process.argv.includes('--cold-variant')){
      // Revoke the viewer after the first access check, while storage is
      // serving a previously unseen file. The derivative must not be sent.
      const coldFile=db.doc('beta2Media/cold');
      await coldFile.create({postId:'entry',uid:writer,sha256:digest(source),bytes:source.length});
      await post.update({mediaIds:['cover','cold']});
      const coldPath='/v1/posts/entry/media/cold';
      const count=downloads;
      const request=()=>api.request(coldPath,{headers:{...viewer,...headers}});
      onDownload=()=>block.create({enabled:true});
      try{
        const denied=await request();
        assert.equal(downloads,count+1);
        assert.equal(denied.status,404);
        assert.equal(denied.headers.get('server-timing'),null);
        assert.equal((await request()).status,404);
        await block.delete();
        onDownload=undefined;
        const restored=await request();
        assert.equal(restored.headers.get('content-type'),feedPhotoRepresentation);
        assert.deepEqual(Buffer.from(await restored.arrayBuffer()),small);
        assert.equal(downloads,count+1);
        await coldFile.update({removedAt:Date.now()});
        assert.equal((await request()).status,404);
        console.log('PASS cold compact blocked during download, restored, removed');
      }finally{
        onDownload=undefined;
        await block.delete();
        await post.update({mediaIds:['cover']});
        await coldFile.delete();
      }
      return;
    }
    const shell=(await readFile(root+(desktop?'/index.html':'/community.html'),'utf8')).replace(/<link rel="preconnect"[^>]*>/,'');
    const phases=process.argv.includes('--phases');
    // A plain page with the same blob and transfer delay isolates browser
    // scheduling from React, the session gate and feed viewport observers.
    const control=phases&&process.argv.includes('--plain');
    const flat=phases&&process.argv.includes('--flat');
    const sheet=flat?'<style>*,:before,:after{animation:none!important;transition:none!important;backdrop-filter:none!important;filter:none!important;box-shadow:none!important;will-change:auto!important}</style>':'';
    const documentBody=control?`<!doctype html><meta name="viewport" content="width=device-width">
      <div class="tm-photo-story"></div><script>
      (async()=>{
        await new Promise(resolve=>setTimeout(resolve,${process.argv.includes('--delay-entry')?500:0}));
        const response=await fetch('https://fixture.invalid${path}',{headers:{Accept:'${feedPhotoRepresentation}'}});
        const img=new Image();
        img.width=360;
        img.loading='${baseline?'lazy':'eager'}';
        img.src=URL.createObjectURL(await response.blob());
        document.querySelector('div').append(img);
      })();
      </script>`:shell.replace('</head>',sheet+'</head>');
    if(flat)assert(documentBody.includes(sheet));
    for(const engine of phases?[chromium]:[chromium,webkit,firefox]){
      const args=phases&&process.argv.includes('--software')?['--disable-gpu']:[];
      const browser=await engine.launch(engine===chromium?{channel:'msedge',args}:{});
      try{
        const closing=process.argv.includes('--closing');
        const catalog=process.argv.includes('--catalog');
        const modes=scale?['scaled','edgeScaled','scaled','wideScaled','scaled','largeScaled','retina','tallScaled','laptopScaled']:desktop?['regular','edge','regular','large','regular','retina','scaled','ultra']:variants?['legacy','compact','fits','tiny','desktop','second-first']:tablet?['compact','narrow','compact','wide','desktop','compact','dense',...(priorTablet?[]:['denied','interrupted','rotate'])]:scroll?['compact','compact','compact','desktop',...(priorScroll?[]:['dense','denied','interrupted'])]:phases?Array(6).fill('compact'):catalog?['compact','tagged-reply','desktop']:closing?['close-denied','reopen','settled','leave']:['legacy','compact','dense','denied','interrupted','desktop','compact','legacy','legacy','compact'];
        const reuse=phases&&process.argv.includes('--same-tab');
        const tab=reuse?await browser.newPage({viewport:{width:390,height:844}}):null;
        for(const mode of modes){
          const held=Promise.withResolvers(),release=Promise.withResolvers();
          const dense=closing||['dense','denied','interrupted','rotate'].includes(mode);
          const width=desktop?({edge:1024,edgeScaled:1024,laptopScaled:1366,wideScaled:1536,largeScaled:1920,large:1920,ultra:2560}[mode]??1440):tablet?({narrow:481,wide:1023,desktop:1024}[mode]??(dense?820:768)):mode==='desktop'?1440:390;
          const race=mode==='second-first';
          if(race){
            await alternate.update({removedAt:null});
            await post.update({mediaIds:['cover','second']});
          }
          if(variants){
            storage=mode==='fits'?small:mode==='tiny'?await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp'):source;
            await file.update({sha256:digest(storage),bytes:storage.length});
          }
          const page=tab??await browser.newPage({...(variants&&engine===chromium&&mode!=='desktop'?{isMobile:true,hasTouch:true}:{}),viewport:{width,height:mode==='rotate'?360:scale&&mode!=='tallScaled'?720:844},deviceScaleFactor:mode==='retina'?2:mode.toLowerCase().endsWith('scaled')?1.25:dense?(tablet?2:3):1});
          page.setDefaultTimeout(10000);
          const files=[],errors=[];
          const observed=new Map();
          if(variants){
            await page.addInitScript(observeFeedFrame);
            page.on('response',res=>{
              if(res.url().endsWith(path)||res.url().endsWith(other))observed.set(res.url(),{request:res.request(),
                compact:res.headers()['content-type']?.replaceAll(' ','')===feedPhotoRepresentation});
            });
          }
          const timing={};
          if(phases&&(!tab||page.url()==='about:blank'))await page.addInitScript(noGlass=>{
            if(noGlass)Object.defineProperty(window,'WebGL2RenderingContext',{value:undefined});
            const marks=window.photoMarks={hidden:Number(document.hidden)};
            document.addEventListener('visibilitychange',()=>{if(document.hidden)marks.hidden++});
            const record=key=>marks[key]??=performance.now();
            const selector='.tm-photo-story img';
            let last=performance.now();
            marks.gap=0;
            requestAnimationFrame(function tick(){
              const now=performance.now();
              if(marks.insert)marks.gap=Math.max(marks.gap,now-Math.max(last,marks.insert));
              last=now;
              if(!marks.frame)requestAnimationFrame(tick);
            });
            new MutationObserver((_,observer)=>{
              if(!document.querySelector(selector))return;
              observer.disconnect();
              record('insert');
            }).observe(document,{childList:true,subtree:true});
            document.addEventListener('load',event=>{
              if(!event.target.matches?.(selector))return;
              record('load');
              event.target.decode().then(()=>{
                record('decoded');
                requestAnimationFrame(()=>requestAnimationFrame(()=>record('frame')));
              });
            },true);
            const read=window.fetch;
            window.fetch=async(...args)=>{
              const response=await read(...args);
              if(response.url.endsWith('/media/cover'))record('headers');
              return response;
            };
          },process.argv.includes('--no-glass'));
          let reject=false,details=0,catalogReads=0;
          page.on('pageerror',e=>errors.push(e.name));
          await page.route('**/*',async route=>{
            const url=new URL(route.request().url());
            if(url.protocol==='blob:')return route.continue();
            if(url.origin===origin){
              if(url.pathname==='/community')return route.fulfill({body:documentBody,contentType:'text/html'});
              if(url.pathname.startsWith('/assets/'))return route.fulfill({path:root+url.pathname});
              return route.abort();
            }
            const headers={'Access-Control-Allow-Origin':origin};
            const accept=route.request().headers().accept;
            if(catalog&&url.pathname==='/v1/places'){
              catalogReads++;
              const res=await api.request('/v1/places');
              return route.fulfill({headers,json:await res.json()});
            }
            if(mode==='tagged-reply'&&url.pathname==='/v1/posts/entry/comments'){
              return route.fulfill({headers,json:{items:[{id:'reply',author:{handle:'visitor',displayName:'QA'},
                body:'Hẹn ở đây',createdAt:Date.now(),placeIds:['hoi-an'],placeNames:[]}],nextCursor:null}});
            }
            if(race&&url.pathname===other){
              const res=await api.request(other,{headers:{accept}});
              return route.fulfill({headers,status:res.status,contentType:res.headers.get('content-type'),body:Buffer.from(await res.arrayBuffer())});
            }
            if(url.pathname==='/v1/community'||url.pathname==='/v1/posts/entry'||url.pathname===path){
              if(url.pathname==='/v1/posts/entry')details++;
              if(closing&&url.pathname===path&&accept!==feedPhotoRepresentation){
                held.resolve();
                await release.promise;
              }
              if(url.pathname===path&&reject&&accept!==feedPhotoRepresentation){
                await post.update({withdrawn:true});
              }
              if(url.pathname===path&&mode==='interrupted'&&files.length===1){
                files.push({status:503});
                await delay(200);
                return route.fulfill({headers,status:503,json:{code:'media-unavailable'}});
              }
              const start=Date.now();
              const res=await api.request(url.pathname+url.search,{headers:mode==='legacy'||(race&&url.pathname===path)?{}:{accept}});
              if(scroll&&url.pathname==='/v1/community'){
                const feed=await res.json();
                const entry=feed.items.find(item=>item.id==='entry');
                assert(entry);
                const text=Array.from({length:12},(_,i)=>({...entry,id:'text-'+i,kind:'status',mediaIds:[],body:'Dạo phố Huế. '.repeat(18)}));
                return route.fulfill({headers,json:{items:[...text,entry],nextCursor:null}});
              }
              const body=Buffer.from(await res.arrayBuffer());
              const type=res.headers.get('content-type');
              if(url.pathname===path){
                files.push({accept,size:body.length,status:res.status});
                if(race)await release.promise;
                const sent=Date.now();
                await delay(150+body.length/400);
                if(phases){
                  timing.start=start;
                  timing.api=sent-start;
                  timing.transfer=Date.now()-sent;
                  const begin=Date.now();
                  await route.fulfill({headers,status:res.status,contentType:type,body});
                  timing.fulfill=Date.now()-begin;
                  return;
                }
              }
              return route.fulfill({headers,status:res.status,contentType:type,body});
            }
            return route.fulfill({headers,json:{items:[],nextCursor:null}});
          });
          await page.goto(origin+'/community',{waitUntil:race?'domcontentloaded':'load'});
          if(race){
            try{
              await page.waitForFunction(()=>window.feedTiming.photo);
              assert.equal(await page.evaluate(()=>window.feedTiming.lead),undefined);
            }finally{release.resolve()}
            await page.waitForFunction(()=>window.feedTiming.lead);
          }
          if(scroll){
            const grid=page.locator('.tm-photo-story');
            await grid.waitFor();
            await page.waitForTimeout(300);
            assert.equal(files.length,0);
            await grid.evaluate(el=>{
              window.scrollStart=performance.now();
              el.scrollIntoView({block:'center',behavior:'instant'});
            });
          }
          await page.waitForFunction(()=>document.querySelector('.tm-photo-story img')?.naturalWidth);
          const elapsed=await page.evaluate(()=>Math.round(performance.now()-performance.getEntriesByType('resource')
            .find(r=>r.name.includes('/media/cover')).startTime));
          const thumb=page.locator('.tm-photo-story img').first();
          const oldDesktop=priorDesktop||before||baseline||shader||variants&&process.env.TRIPMATE_RELEASE?.startsWith('c454f2f');
          const smallLaptop=scale&&!priorScale&&['scaled','edgeScaled','laptopScaled'].includes(mode);
          const largeDesktop=mode==='retina'||mode==='ultra'||mode.toLowerCase().endsWith('scaled')&&!smallLaptop;
          const requestsPreview=!priorTablet&&!priorScroll&&!(width>=1024&&(oldDesktop||priorScale&&largeDesktop));
          const compact=requestsPreview&&mode!=='legacy';
          assert.equal(files.length,1);
          assert.equal(files[0].accept===feedPhotoRepresentation,requestsPreview);
          if(scroll){
            const total=await page.evaluate(()=>Math.round(performance.now()-window.scrollStart));
            console.log('SCROLL',engine.name(),mode,files[0].size,elapsed,total);
            assert.equal(await thumb.getAttribute('loading'),'lazy');
          }
          if(variants){
            await page.waitForFunction(()=>window.feedTiming?.lead&&window.feedTiming.photo);
            const frame=await page.evaluate(()=>window.feedTiming);
            if(race){
              assert(frame.photo<frame.lead);
              assert(frame.source.endsWith(other)&&frame.leadSource.endsWith(path));
              const lead=observed.get(frame.leadSource);
              assert.equal(feedVariant(lead.request,lead.compact,frame.leadCategory),'large-original');
              await post.update({mediaIds:['cover']});
            }else assert.equal(frame.source,frame.leadSource);
            const {request,compact:sent}=observed.get(frame.source);
            const result=feedVariant(request,sent,frame.firstCategory);
            const expected={'second-first':'compact',legacy:'large-original',compact:'compact',fits:'fits-dimensions',tiny:'below-byte-threshold',desktop:requestsPreview?'compact':'not-requested'};
            assert.equal(result,expected[mode]);
            if(!race)assert.equal(feedVariant(request,sent,frame.leadCategory),expected[mode]);
            assert.equal(files[0].size,mode==='compact'||mode==='desktop'&&requestsPreview?small.length:storage.length);
            assert.deepEqual(errors,[]);
            console.log('PASS variant',engine.name(),mode,result);
            await page.close();
            continue;
          }
          assert.equal(files[0].size,compact?small.length:source.length);
          assert.equal(await thumb.evaluate(el=>el.naturalWidth),compact?840:1350);
          if(phases){
            await page.waitForFunction(()=>window.photoMarks.frame>0);
            const marks=await page.evaluate(()=>{
              const resource=performance.getEntriesByType('resource').find(r=>r.name.includes('/media/cover'));
              return {...window.photoMarks,origin:performance.timeOrigin,start:resource.startTime,end:resource.responseEnd};
            });
            assert.equal(marks.hidden,0);
            assert.equal(await thumb.evaluate(img=>img.loading),baseline?'lazy':'eager');
            const {origin:epoch,start,end,headers,insert,load,decoded,frame,gap}=marks;
            const engineFiles=await page.evaluate(()=>performance.getEntriesByType('resource').filter(entry=>entry.name.includes('/engine-')).length);
            if(!control){
              assert.equal(await page.locator('.tm-mobile-bottom nav a').count(),5);
              assert(await page.locator('.tm-mobile-bottom').isVisible());
              if(!baseline&&!shader)assert.equal(engineFiles,0);
              if(process.argv.includes('--dock-shot')){
                await page.screenshot({path:'.local/launch/v4-dock-'+(shader?'before':'after')+'.png'});
              }
            }
            const row={elapsed,start,engineFiles,dispatch:timing.start-epoch-start,api:timing.api,transfer:timing.transfer,
              fulfill:timing.fulfill,headers:headers-start,response:end-start,insert:insert-end,
              load:load-insert,decode:decoded-load,frames:frame-decoded,gap,total:frame-start};
            assert(Object.values(row).every(Number.isFinite));
            assert.deepEqual(errors,[]);
            console.log('PHASE',JSON.stringify(Object.fromEntries(Object.entries(row).map(([k,v])=>[k,Math.round(v)]))));
            if(tab){
              await page.unrouteAll({behavior:'wait'});
              page.removeAllListeners('pageerror');
            }else await page.close();
            continue;
          }
          if(tablet||desktop){
            const metrics=await thumb.evaluate(async el=>{
              await el.decode();
              await new Promise(resolve=>requestAnimationFrame(resolve));
              const box=el.getBoundingClientRect();
              const loaded=performance.getEntriesByType('resource').find(r=>r.name.includes('/media/cover'));
              return [Math.round(performance.now()-loaded.startTime),Math.round(box.width),Math.round(box.height),document.documentElement.scrollWidth-innerWidth];
            });
            console.log(desktop?'DESKTOP':'TABLET',engine.name(),mode,width,files[0].size,...metrics);
            assert.equal(metrics[3],0);
            if(desktop&&compact)assert(metrics[1]<=840);
            if(scale&&engine===chromium&&mode==='scaled')await thumb.screenshot({path:'.local/launch/v4-scaled-cover-'+(priorScale?'before':'after')+'.png'});
            if(desktop&&engine===chromium&&mode==='regular')await thumb.screenshot({path:'.local/launch/v4-desktop-cover-'+(priorDesktop?'before':'after')+'.png'});
            if(engine===chromium&&mode==='compact')await thumb.screenshot({path:'.local/launch/v4-tablet-cover-'+(priorTablet?'before':'after')+'.png'});
          }
          if(!tablet&&!scroll&&engine===chromium&&['legacy','compact'].includes(mode)){
            await thumb.screenshot({path:'.local/launch/v4-feed-photo-'+mode+'.png'});
          }
          const tile=await thumb.getAttribute('src');
          reject=mode==='denied'||mode==='close-denied';
          await thumb.click();
          const slide=page.locator('.tm-detail-photo img');
          await slide.waitFor();
          assert.equal(await slide.getAttribute('src'),tile);
          if(mode==='rotate'){
            await page.waitForTimeout(350);
            assert.equal(files.length,1);
            await page.setViewportSize({width:360,height:820});
            await page.waitForTimeout(350);
            assert.equal(files.length,1);
            assert.equal(await slide.getAttribute('src'),tile);
            await page.setViewportSize({width:820,height:1180});
          }
          if(closing){
            await Promise.race([held.promise,delay(4000).then(()=>{throw Error('Missing original request')})]);
            await page.goBack();
            await slide.waitFor({state:'detached'});
            assert.equal(await thumb.getAttribute('src'),tile);
            if(mode==='leave'){
              await page.locator('a[href="/explore"]:visible').first().click();
              await page.waitForURL('**/explore');
              await thumb.waitFor({state:'detached'});
              release.resolve();
              await page.waitForTimeout(1400);
              await page.goBack();
              await thumb.waitFor();
              assert.notEqual(await thumb.getAttribute('src'),tile);
              assert.equal(files.filter(f=>f.accept===feedPhotoRepresentation).length,before?1:2);
            }else if(!reject){
              if(mode==='settled'){
                release.resolve();
                await page.waitForTimeout(1550);
              }
              await thumb.click();
              await slide.waitFor();
              await page.waitForTimeout(150);
            }
            release.resolve();
            if(reject){
              for(let i=0;i<60&&files.length<2;i++)await page.waitForTimeout(50);
              assert.equal(files.at(-1).status,404);
              await page.waitForTimeout(700);
              const visible=await thumb.count();
              console.log('late denial',engine.name(),visible);
              assert.equal(visible,before?1:0);
              if(!before)assert.equal(await page.evaluate(async url=>{try{return (await fetch(url)).ok}catch{return false}},tile),false);
              await post.update({withdrawn:false});
            }else if(mode!=='leave'){
              assert.equal(details,2);
              await page.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth===1350);
              console.log('joined download',engine.name(),files.length);
              assert.equal(files.length,before?3:2);
            }
          }else if(reject){
            await slide.waitFor({state:'detached'});
            await thumb.waitFor({state:'detached'});
            assert.equal(files.at(-1).status,404);
            await post.update({withdrawn:false});
          }else if(mode==='interrupted'){
            await page.waitForTimeout(450);
            assert.equal(files.at(-1).status,503);
            assert.equal(await slide.getAttribute('src'),tile);
            assert.equal(await slide.evaluate(el=>el.naturalWidth),840);
          }else{
            const upgrade=compact&&!priorTablet&&await slide.evaluate(el=>
              Math.min(el.clientWidth/840,el.clientHeight/630)*devicePixelRatio>1);
            if(upgrade)await page.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth===1350);
            await page.waitForTimeout(300);
            assert.equal(files.length,upgrade?2:1);
            await page.goBack();
            assert.equal(await thumb.getAttribute('src'),tile);
            await thumb.click();
            await slide.waitFor();
            if(upgrade)await page.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth===1350);
            assert.equal(files.length,upgrade?2:1);
          }
          if(catalog){
            assert.equal(catalogReads,process.argv.includes('--prior-catalog')||mode==='desktop'?1:0);
            await page.locator('.tm-view-toggle').click();
            await page.locator(mode==='tagged-reply'?'.tm-reply':'.tm-first-comment').waitFor();
            if(mode==='tagged-reply')await page.locator('.tm-reply a[href="/places/hoi-an"]').waitFor();
            await page.waitForTimeout(250);
            const prior=process.argv.includes('--prior-catalog');
            assert.equal(catalogReads,!prior&&mode==='compact'?0:1);
            console.log('PASS catalog count',engine.name(),mode,catalogReads);
          }
          assert.deepEqual(errors,[]);
          console.log('PASS',engine.name(),mode,elapsed,files.length);
          await page.close();
        }
      }finally{await browser.close()}
    }
    storage=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
    await file.update({sha256:digest(storage),bytes:storage.length});
    const replacement=await preview();
    assert.equal(replacement.headers.get('content-type'),'image/webp');
    assert.deepEqual(Buffer.from(await replacement.arrayBuffer()),storage);
    console.log('PASS changed digest and small source');
  }finally{
    globalThis.fetch=original;
  }
}
