// Run from src/ before and after a change. In-process story API with real
// image decoding and simulated Firestore, storage and client network latency.
// No cloud data or credentials. WebKit or Edge with phone and desktop layouts.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright-core';
import {createRequire} from 'node:module';
const {OpenAPIHono}=createRequire(new URL('../services/api/index.ts',import.meta.url))('@hono/zod-openapi');
import sharp from 'sharp';
import {registerStories} from '../services/api/src/stories.ts';
import {readAttachedMedia} from '../services/api/src/media.ts';
import {feedPhotoRepresentation as preview} from '@tripmate/api-contract/social';
import {storyPortraitRepresentation as portrait} from '@tripmate/api-contract/connection';
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
delete process.env.VERCEL;
delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
process.env.TRIPMATE_MEDIA_SUPABASE_KEY='fixture';
const post=await readFile('apps/web/public/assets/catalog/dai-noi.webp');
const story=await sharp('apps/web/public/assets/catalog/hoi-an.webp').resize(900,1600).webp({quality:88}).toBuffer();
const id=bytes=>({bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
const author={handle:'reader',displayName:'Mai An'};
const item={id:'post-one',kind:'photo',author,body:'Đi chơi Huế.',visibility:'public',mediaIds:['cover'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
const original=globalThis.fetch;
let beforeStorage;
globalThis.fetch=async(url,options)=>{
  const target=new URL(String(url));
  if(target.hostname!=='storage.example.test')return original(url,options);
  beforeStorage?.();
  await delay(85);
  return new Response(target.pathname.endsWith('/cover.webp')?post:story,{headers:{'content-type':'image/webp'}});
};
function fixture(){
  const rows={'beta2Media/cover':{postId:item.id,...id(post)},'members/reader':{enabled:true}};
  const stories=['mai_an','thanh_nga','bao_lan','duc_minh'].map((handle,i)=>{
    const path='beta2Stories/story-'+i;
    rows[path]={uid:handle,photoId:'file-'+i,caption:'Hội An',expiresAt:Date.now()+600000};
    rows['members/'+handle]={enabled:true};
    rows['beta2Accounts/'+handle]={handle,displayName:'Bạn '+i};
    rows['beta2Media/file-'+i]={uid:handle,storyId:'story-'+i,...id(story)};
    return path;
  });
  const snap=path=>({id:path.split('/').at(-1),ref:store.doc(path),exists:!!rows[path],get:k=>rows[path]?.[k],data:()=>rows[path]});
  const store={
    doc:path=>({path,get:async()=>{await delay(35);return snap(path)}}),
    getAll:async(...refs)=>{await delay(35);return refs.map(ref=>snap(ref.path))},
    collection:()=>({orderBy(){return this},limit(){return this},async get(){await delay(35);return {docs:stories.map(snap),size:stories.length}}}),
  };
  const app=new OpenAPIHono();
  app.onError((error,c)=>c.json({code:error.code},error.status??500));
  registerStories({app,db:()=>store,member:async(c,next)=>{c.set('actor',{uid:'reader'});await next()}},true);
  return {store,app,rows};
}
const origin='http://127.0.0.1:4636';
const server=await createServer({root:'apps/web',cacheDir:'node_modules/.vite-social-transfer',server:{host:'127.0.0.1',port:4636,strictPort:true,hmr:false}});
const engine=process.argv.includes('--webkit')?webkit:chromium;
const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
const list=items=>({items,nextCursor:null});
try{
  // Exercise a warm path hint after the slot, author or block state changes.
  const {app,rows}=fixture();
  const storyRoute='/v1/stories/story-0/photo';
  const read=()=>app.request(storyRoute,{headers:{accept:portrait}});
  assert.equal((await (await app.request('/v1/stories')).json()).items.length,4);
  assert.equal((await read()).status,200);
  const record=rows['beta2Stories/story-0'];
  record.photoId='file-1';
  assert.equal((await read()).status,404);
  record.photoId='file-0';
  record.uid='duc_minh';
  assert.equal((await read()).status,404);
  record.uid='mai_an';
  const block='beta2Accounts/mai_an/blocks/reader';
  beforeStorage=()=>{rows[block]={blocked:true}};
  assert.equal((await read()).status,404);
  beforeStorage=()=>assert.fail('Blocked reader reached object storage');
  assert.equal((await read()).status,404);
  delete rows[block];
  record.withdrawn=true;
  assert.equal((await read()).status,404);
  beforeStorage=undefined;
  console.log('PASS changed story, media, block mid-transfer, withdrawal');
  if(!process.argv.includes('--access-only'))await server.listen();
  for(const width of process.argv.includes('--access-only')?[]:[390,1440]){
    const samples=[];
    for(let trial=0;trial<6;trial++){
      const {store,app}=fixture(),mobile=width===390;
      const page=await b.newPage({viewport:{width,height:mobile?844:960},deviceScaleFactor:mobile?2:1.5,hasTouch:mobile});
      page.setDefaultTimeout(6000);
      const errors=[],files=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>document.addEventListener('load',e=>{
        const img=e.target;
        const kind=img.matches?.('.tm-photo-story img')?'feed':img.matches?.('.tm-story-portrait > img')?'strip':img.matches?.('.tm-story-frame > img')?'viewer':null;
        if(kind)img.decode().then(()=>requestAnimationFrame(()=>{window.timings[kind]??=Math.round(performance.now()-window.started)}));
      },true));
      await page.route('**/v1/**',async route=>{
        const req=route.request(), path=new URL(req.url()).pathname, headers=req.headers();
        if(path==='/v1/community'&&!headers.authorization)return route.fulfill({json:list([])});
        await delay(110);
        let body,contentType, json;
        if(path.startsWith('/v1/stories')){
          assert.ok(headers.authorization);
          const response=await app.request(path,{headers});
          assert.equal(response.status,200);
          if(path==='/v1/stories')json=await response.json();
          else{
            body=Buffer.from(await response.arrayBuffer());
            contentType=response.headers.get('content-type');
            if(headers.accept===portrait)assert.equal(contentType,portrait);
            else assert.deepEqual(body,story);
          }
        }else if(path.includes('/media/')){
          const result=await readAttachedMedia(store,'cover',item.id,undefined,true,headers.accept===preview);
          if(result.waited)await delay(35);
          contentType=result.preview?preview:'image/webp';
          body=result.preview??result.bytes;
        }else json=({'/v1/account':{profile:{...author,tastes:[]}},'/v1/community':list([item]),'/v1/capabilities':{media:true,stories:true}})[path]??list([]);
        if(body){
          files.push({contentType,size:body.length});
          await delay(body.length/525); // 4.2 Mbit/s per file
          return route.fulfill({body,contentType});
        }
        return route.fulfill({json});
      });
      await page.goto(origin+'/community');
      await page.locator('.tm-community').first().waitFor();
      await page.evaluate(async()=>{
        const {useSession}=await import('/src/lib/session.ts');
        const {useWorkspace}=await import('/src/state/workspace.ts');
        useWorkspace.getState().setActor('reader');
        window.timings={};window.started=performance.now();
        useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
      });
      try{
        await page.waitForFunction(()=>window.timings.feed&&window.timings.strip);
        await page.locator('.tm-story-portrait > img').nth(3).waitFor();
        await page.evaluate(()=>{window.started=performance.now()});
        await page.locator('.tm-story-chip').first().click();
        await page.waitForFunction(()=>window.timings.viewer);
        assert.equal(files.length,6);
        assert.deepEqual(errors,[]);
        const bytes=files.reduce((n,f)=>n+f.size,0);
        if(trial>0)samples.push({...await page.evaluate(()=>window.timings),bytes});
      }catch(e){console.log(files,errors,await page.evaluate(()=>window.timings));throw e}
      finally{await page.close()}
    }
    const median={};
    for(const name of Object.keys(samples[0]))median[name]=samples.map(row=>row[name]).sort((a,b)=>a-b)[2];
    console.log(engine.name(),width,JSON.stringify({samples,median}));
  }
}finally{globalThis.fetch=original;await b.close();await server.close()}
