// Run via check-public-opens.mjs --tiles. No real credentials in the page.
import {observeFeedFrame,signedFeedStages} from './observe-feed-frame.mjs';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {postRepresentation} from '@tripmate/api-contract/social';

export async function checkPublicTiles({api,db,writer,viewer,priorAccount}){
  process.env.VITE_FIREBASE_PROJECT_ID='';
  process.env.VITE_API_BASE_URL='';
  const host='127.0.0.1',port=4298;
  const plugins=process.argv.includes('--prior-mount')?[{
    name:'prior-feed-mount',enforce:'pre',
    load(id){
      const file=id.split('/apps/web/src/')[1];
      if(['features/CommunityRoute.tsx','lib/api.ts'].includes(file))
        return execFileSync('git',['show','4fc4d8f:src/apps/web/src/'+file],{encoding:'utf8'});
    },
  }]:[];
  const server=await createServer({root:'apps/web',plugins,server:{host,port,strictPort:true,hmr:false}});
  const source=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
  const post=db.doc('beta2Posts/tiles'),asset=db.doc('beta2Media/day');
  await post.create({uid:writer,body:'Hội An',kind:'photo',visibility:'public',withdrawn:false,
    placeIds:[],mediaIds:['day'],guideId:null,createdAt:Date.now(),heartCount:0});
  await asset.create({postId:post.id,uid:writer,sha256:createHash('sha256').update(source).digest('hex'),bytes:source.length});
  const original=globalThis.fetch;
  delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
  process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
  process.env.TRIPMATE_MEDIA_SUPABASE_KEY='sb_secret_fixture';
  globalThis.fetch=async(input,options)=>new URL(String(input)).hostname==='storage.example.test'
    ? new Response(source,{headers:{'content-type':'image/webp'}}):original(input,options);
  try{
    await server.listen();
    for(const engine of [chromium,webkit,firefox]){
      const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
      try{
        const combined=process.argv.includes('--combined-feed');
        const rootEntry=combined&&process.argv.includes('--root-entry');
        if(rootEntry){
          const guest=await b.newPage();
          await guest.goto('http://'+host+':'+port+'/');
          await guest.waitForURL('**/auth');
          await guest.close();
        }
        if(priorAccount||combined){
          await asset.update({removedAt:null});
          for(let i=0;i<6;i++)for(const old of i%2?[true,false]:[false,true]){
            const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
            const calls=[],errors=[];
            page.on('pageerror',e=>errors.push(e.message));
            await page.route('**/v1/**',async route=>{
              const url=new URL(route.request().url()),path=url.pathname;
              const {accept,authorization}=route.request().headers();
              const observed=['/v1/account','/v1/community','/v1/posts/tiles/media/day'].includes(path);
              if(!authorization||!observed)return route.fulfill({json:{items:[],nextCursor:null}});
              calls.push(path);
              const server=old && priorAccount && path==='/v1/account'?priorAccount:api;
              const query=path==='/v1/account'&&(!combined||old)?'':url.search;
              if(combined)await new Promise(resolve=>setTimeout(resolve,200));
              const response=await server.request(path+query,{headers:{...viewer,accept}});
              await route.fulfill({status:response.status,body:Buffer.from(await response.arrayBuffer()),
                headers:Object.fromEntries(response.headers)});
            });
            if(rootEntry)await page.route('**/src/lib/session.ts*',async route=>{
              // Hold Firebase initialization until the simulated identity arrives.
              const response=await route.fetch();
              const body=(await response.text()).replace(/ready:\s*!firebaseAuth/,'ready: false');
              await route.fulfill({response,body});
            });
            await page.goto('http://'+host+':'+port+(rootEntry?'/':'/community'));
            await page.waitForLoadState('networkidle');
            const stages=combined&&process.argv.includes('--stages');
            if(stages)await page.evaluate(observeFeedFrame,'session');
            const frame=await page.evaluate(async root=>{
              const {useSession}=await import('/src/lib/session.ts');
              const {useWorkspace}=await import('/src/state/workspace.ts');
              useWorkspace.getState().setActor('reader');
              if(root&&(useSession.getState().ready||location.pathname!=='/'))throw Error('root session already resolved');
              const start=performance.now();
              if(window.feedTiming)window.feedTiming.start=start;
              useSession.setState({ready:true,user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
              const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
              while(performance.now()-start<8000){
                await next();
                const image=document.querySelector('.tm-photo-story img');
                if(!image?.complete || !image.naturalWidth)continue;
                await image.decode();
                await next();
                const r=image.getBoundingClientRect();
                if(r.width && r.height && r.top<innerHeight && r.bottom>0 &&
                   document.elementFromPoint(r.x+r.width/2,(Math.max(0,r.top)+Math.min(r.bottom,innerHeight))/2)===image)
                  return Math.round(performance.now()-start);
              }
              return 0;
            },rootEntry);
            assert.equal(new URL(page.url()).pathname,'/community');
            console.log('FRAME',engine.name(),i,old?'before':'after',frame,calls.length);
            assert.deepEqual(errors,[]);
            assert.deepEqual(calls,combined&&!old?['/v1/account','/v1/posts/tiles/media/day']:
              ['/v1/account','/v1/community','/v1/posts/tiles/media/day']);
            assert(frame>0);
            if(stages){
              const start=await page.evaluate(()=>window.feedTiming.start);
              const timing=await page.evaluate(signedFeedStages,{origin:new URL(page.url()).origin,start});
              console.log('FRAME stages',engine.name(),i,old?'separate':'combined',JSON.stringify(timing));
              assert(timing.combinedRequested);
              assert.deepEqual(timing.counts,[1,Number(old),1]);
              assert(timing.post>=timing.account[1]&&timing.photo>=timing.post);
              assert(timing.photo>=timing.media[1]);
            }
            await page.close();
          }
        }
        if(combined)continue;
        for(const signed of [false,true]){
          const page=await b.newPage({viewport:{width:390,height:844}});
          page.setDefaultTimeout(12000);
          const requests=[],errors=[];
          page.on('pageerror',e=>errors.push(e.message));
          await asset.update({removedAt:null});
          await page.route('**/v1/**',async route=>{
            const url=new URL(route.request().url()),path=url.pathname;
            const {accept,authorization}=route.request().headers();
            const empty={items:[],nextCursor:null};
            if(path==='/v1/community'&&signed&&!authorization)return route.fulfill({json:empty});
            if(path==='/v1/community'||path.startsWith('/v1/posts/')){
              const response=await api.request(path+url.search,{headers:{...(authorization?viewer:{}),accept}});
              if(path!=='/v1/community')requests.push([path,accept===postRepresentation,response.status,!!authorization]);
              return route.fulfill({status:response.status,body:Buffer.from(await response.arrayBuffer()),
                headers:Object.fromEntries(response.headers)});
            }
            if(path.startsWith('/v1/saved/'))return route.fulfill({body:'null',contentType:'application/json'});
            return route.fulfill({json:path==='/v1/account'?{profile:{handle:'reader',displayName:'Linh',tastes:[]}}:empty});
          });
          await page.goto('http://'+host+':'+port+'/community');
          if(signed)await page.evaluate(async()=>{
            const {useSession}=await import('/src/lib/session.ts');
            const {useWorkspace}=await import('/src/state/workspace.ts');
            useWorkspace.getState().setActor('reader');
            useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
          });
          const tile=page.locator('.tm-photo-story img').first();
          await tile.click();
          await page.locator('.tm-detail-photo img').first().evaluate(im=>im.decode());
          await page.goBack();
          await tile.waitFor();
          await asset.update({removedAt:Date.now()});
          await tile.click();
          await tile.waitFor({state:'detached'});
          assert.equal(await page.locator('.tm-detail-photo img').count(),0);
          await page.goBack();
          await page.waitForURL('**/community');
          assert.equal(await page.locator('.tm-photo-story img').count(),0);
          const path='/v1/posts/tiles/media/day';
          assert.deepEqual(requests,[[path,false,200,signed],[path,true,200,signed],[path,true,404,signed]]);
          assert.deepEqual(errors,[]);
          await page.close();
          console.log('PASS tiles',engine.name(),signed?'signed':'guest');
        }
      }finally{await b.close()}
    }
  }finally{
    globalThis.fetch=original;
    await server.close();
    await Promise.all([post.delete(),asset.delete()]);
  }
}
