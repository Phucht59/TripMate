// Run from src with node --experimental-strip-types scripts/check-profile-transfer.mjs.
// Real UI, decoder and photo handler, fake storage and read latency. No remote writes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright-core';
import sharp from 'sharp';
import {readAttachedMedia} from '../services/api/src/media.ts';
import {tilePhotoRepresentation as tile} from '@tripmate/api-contract/social';
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
delete process.env.VERCEL;
delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
process.env.TRIPMATE_MEDIA_SUPABASE_KEY='fixture';
process.env.TRIPMATE_DISC_RERANK='on';
const names=['hoi-an-evening','ha-long','cau-dat','dai-noi','m6-boat','hoi-an','da-lat'];
const local=key=>readFile('apps/web/public/assets/catalog/'+key+'.webp');
const photos=await Promise.all(names.map(async name=>sharp(await local(name)).resize(1100,1400,{fit:'cover'}).webp({quality:84}).toBuffer()));
const original=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
  const target=new URL(String(url));
  if(target.hostname!=='storage.example.test')return original(url,options);
  await wait(85);
  const index=Number(target.pathname.match(/photo-(\d+).webp/)[1]);
  return new Response(photos[index],{headers:{'content-type':'image/webp'}});
};
const author={handle:'reader',displayName:'Mai An',bio:'Đi vội, ghi chậm.',tastes:['Ẩm thực','Đi bộ']};
const items=photos.slice(0,6).map((_,i)=>({
  id:'entry-'+i,kind:'photo',author,body:'Khung hình '+(i+1),visibility:'public',mediaIds:['photo-'+i,...(i===0?['photo-6']:[])],
  placeIds:[],location:['Hội An','Vịnh Hạ Long','Đồi chè Cầu Đất','Huế','Cửa Vạn','Phố Hội'][i],canDelete:true,trip:null,heartCount:2,hearted:false,createdAt:Date.now()-i*1800000,
}));
items.push(...['Đừng đi vội. Đường lên đồi sau mưa trong veo. Mình vừa ngồi hết một buổi sáng ở đây.','Ai còn nhớ quán nhỏ cạnh bến thuyền không?'].map((body,i)=>({...items[i],body,kind:'status',id:'status-'+i,mediaIds:[]})));
const contacts=['Thanh Nga','Lan Anh','Bảo Lâm','Đức Phan','Linh Nguyễn'].map((displayName,i)=>({displayName,handle:'travel'+i}));
const profileImage=(await sharp(await local('da-lat')).resize(164,164).webp().toBuffer()).toString('base64');
const list=items=>({items,nextCursor:null});
const screens=process.argv.includes('--screens');
const engine=process.argv.includes('--webkit')?webkit:chromium;
const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
const dir='.local/profileworld/'+engine.name();
await mkdir(dir,{recursive:true});
const port=4674;
const server=await createServer({root:'apps/web',cacheDir:'node_modules/.vite-profile-transfer',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
try{
  await server.listen();
  for(const width of screens?[390,1440,320]:[390,1440]){
    const samples=[],mobile=width<500;
    for(let trial=0;trial<(screens?1:6);trial++){
      const p=await b.newPage({viewport:{width,height:width===320?690:mobile?844:960},deviceScaleFactor:1,hasTouch:mobile,colorScheme:width===390?'light':'dark',locale:'vi-VN'});
      p.setDefaultTimeout(18000);
      const shot=async key=>{await wait(390);await p.screenshot({path:dir+'/'+key+'-'+width+'.png'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow on '+key)};
      const size=[],errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(()=>{window.gridStart=performance.now();document.addEventListener('load',e=>{
        const img=e.target;
        if(img.matches?.('.tm-profile-grid[data-content=photos] .tm-profile-story img'))img.decode().then(()=>requestAnimationFrame(()=>{window.gridTimes??=[];window.gridTimes.push(Math.round(performance.now()-window.gridStart))}));
      },true)});
      let display={avatar:profileImage,grid:[],version:0,defaultView:'photos',covers:[]};
      const store={doc:path=>({get:async()=>{
        const index=Number(path.split('-').at(-1)),bytes=photos[index];
        await wait(35);
        return {data:()=>({postId:'entry-'+(index===6?0:index),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})};
      }})};
      await p.route('**/v1/**',async r=>{
        const req=r.request(),path=new URL(req.url()).pathname;
        await wait(110);
        if(path.includes('/media/') && !req.headers().accept?.includes('application/')){
          const result=await readAttachedMedia(store,path.split('/').at(-1),path.split('/')[3],undefined,true,req.headers().accept===tile?'tile':false);
          if(result.waited)await wait(35);
          const body=result.preview??result.bytes;
          size.push(body.length);
          await wait(body.length/525);
          return r.fulfill({body,contentType:result.preview?tile:'image/webp'});
        }
        if(path==='/v1/account/display')display={...display,...req.postDataJSON(),version:display.version+1};
        const json=({'/v1/account':{profile:author},'/v1/profiles/reader':author,'/v1/community':list(items),'/v1/capabilities':{media:true,stories:true},'/v1/profiles/reader/display':display,
          '/v1/account/display':display,'/v1/account/relationships/followers':list(contacts),'/v1/account/relationships/following':list(contacts.slice(2)),
          ...Object.fromEntries(items.map(item=>['/v1/posts/'+item.id,item]))})[path]??list([]);
        return r.fulfill({json});
      });
      try{
        await p.goto('http://127.0.0.1:'+port+'/u/reader?view=photos');
        await p.waitForFunction(()=>window.gridTimes?.length>=6);
        const frames=await p.evaluate(()=>window.gridTimes);
        const bytes=size.reduce((a,c)=>a+c,0);
        assert.equal(size.length,6);
        if(trial)samples.push({first:frames[0],all:frames[5],bytes});
        if(screens){
          await p.evaluate(async()=>{
            const {useSession}=await import('/src/lib/session.ts');
            const {useWorkspace}=await import('/src/state/workspace.ts');
            useWorkspace.getState().setActor('reader');
            useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
          });
          await p.locator('.tm-self-tools').waitFor();
          await p.locator('.tm-profile-story img').nth(4).waitFor();await shot('photos');
          await p.locator('[data-feed-id="entry-0"]').first().click();
          await p.locator('dialog.tm-profile-reader').waitFor();
          await p.locator('dialog.tm-profile-reader .tm-media-grid img').first().waitFor();await shot('open');
          if(!mobile){
            const overlay=await p.locator('dialog.tm-profile-reader .tm-gallery-nav').first().evaluate(el=>getComputedStyle(el).backdropFilter);
            assert.ok(!overlay||overlay==='none','album navigation obscures image');
            await p.locator('dialog.tm-profile-reader .tm-post-step button').first().click();
            await p.waitForURL('**/posts/entry-1');
            await p.locator('dialog.tm-profile-reader .tm-media-grid img').first().waitFor();await shot('next');
          }
          await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'hidden'});
          await p.locator('.tm-studio-portrait button').click();await p.locator('.tm-portrait-sheet').waitFor();
          await p.locator('.tm-portrait-sheet input[type=file]').setInputFiles({name:'hoi-an.webp',mimeType:'image/webp',buffer:photos[0]});
          await p.locator('.tm-studio-sliders input').first().fill('1.75');
          await p.locator('.tm-studio-crop img').evaluate(img=>img.decode());
          await p.locator('.tm-studio-crop').waitFor();await wait(300);
          const box=await p.locator('.tm-studio-crop').boundingBox();
          await p.mouse.move(box.x+80,box.y+90);await p.mouse.down();await p.mouse.move(box.x+120,box.y+100,{steps:5});await p.mouse.up();
          await p.waitForFunction(()=>Number(document.querySelectorAll('.tm-studio-sliders input')[1].value)<50);
          await shot('portrait');await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'hidden'});
          await p.locator('.tm-studio-network button').first().click();await p.locator('.tm-studio-contacts a').first().waitFor();await shot('people');
          await p.locator('.tm-contact-kind button').last().click();
          await p.locator('.tm-contact-filter input').fill('duc');
          await p.locator('.tm-studio-contacts a').filter({hasText:'Đức Phan'}).waitFor();
          assert.equal(await p.locator('.tm-studio-contacts a').count(),1);await p.locator('.tm-contact-filter input').blur();
          await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'hidden'});
          await p.locator('.tm-profile-tabs [aria-label="Bài chữ"]').click();await shot('text');
          await p.locator('.tm-studio-arrange').click();
          await p.locator('.tm-studio-choices button').first().click();await p.locator('.tm-studio-choices button[aria-label="Ảnh 2"]').click();
          await p.locator('button[aria-label*="Khung hình 2"]').click();await p.getByRole('button',{name:'Đưa lên',exact:true}).click();await shot('grid');
          await p.getByRole('button',{name:'Lưu thứ tự',exact:true}).click();
          await p.locator('dialog[open]').waitFor({state:'hidden'});
          assert.deepEqual(display.grid,['entry-1','entry-0']);assert.equal(display.covers[1].index,1);
          await p.locator('.tm-profile-tabs [aria-label="Ảnh"]').click();
          await p.locator('[data-feed-id="entry-0"] img').first().waitFor();await shot('pinned');
        }
        assert.deepEqual(errors,[]);
      }catch(e){console.log(errors,size);await shot('failure');throw e}
      finally{await p.close()}
    }
    const median={};
    if(!screens)for(const key of Object.keys(samples[0]))median[key]=samples.map(row=>row[key]).sort((a,b)=>a-b)[2];
    console.log(engine.name(),width,JSON.stringify({samples,median}));
  }
}finally{globalThis.fetch=original;await b.close();await server.close()}
