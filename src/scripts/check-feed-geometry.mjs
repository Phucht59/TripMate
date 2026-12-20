import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium,firefox,webkit} from 'playwright-core';
import sharp from 'sharp';

const before=process.argv.includes('--before');
const output='.local/launch/feed-geometry/'+(before?'before':'after');
await mkdir(output,{recursive:true});
process.env.VITE_API_BASE_URL='';
process.env.VITE_FIREBASE_PROJECT_ID='';
const server=await createServer({root:'apps/web',envDir:false,server:{host:'127.0.0.1',port:4182,strictPort:true,hmr:false},
  plugins:[{name:'feed-geometry',enforce:'pre',transform(code,id){
    // Count production-style requests without React's development remount.
    if(id.endsWith('/src/main.tsx'))return code.replace('<StrictMode>','<>').replace('</StrictMode>','</>');
  },load(id){
    if(!before)return;
    const file=id.split('/apps/web/src/')[1];
    if(['features/PostCard.tsx','components/tripmate/PrivatePhoto.tsx','coast.css'].includes(file))return execFileSync('git',['show','ffd6bc9:src/apps/web/src/'+file],{encoding:'utf8'});
  }}]});
const list=items=>({items,nextCursor:null});
const base={kind:'photo',author:{handle:'mai-an',displayName:'Mai An'},visibility:'public',placeIds:[],trip:null,heartCount:1,hearted:false,createdAt:Date.now()};
async function run(browser,name,layout,width,height){
  const page=await browser.newPage({viewport:{width,height},colorScheme:'light',reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  try{
    const bytes=await readFile('apps/web/public/assets/catalog/'+(layout==='portrait'?'thien-mu':'hoi-an-thumb')+'.webp');
    const meta=await sharp(bytes).metadata();
    const posts=[{...base,id:'one',mediaIds:['photo'],body:'Buổi sáng bên sông',
      ...(!before&&layout!=='legacy'&&{photoSize:{width:meta.width,height:meta.height}})},
      {...base,id:'two',kind:'status',mediaIds:[],body:'Chiều nay mình gặp nhau ở đâu?'}];
    let release,count=0;
    let gate=new Promise(resolve=>{release=resolve});
    await page.route('**/v1/**',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.includes('/media/')){
        count++;
        await gate;
        return route.fulfill({body:bytes,contentType:'image/webp'});
      }
      const json=path==='/v1/account'?{profile:{handle:'another',displayName:'An',tastes:[]}}:path==='/v1/community'?list(posts):path==='/v1/capabilities'?{stories:false,media:true}:list([]);
      return route.fulfill({json});
    });
    const waiting=page.waitForRequest('**/media/photo');
    await page.goto('http://127.0.0.1:4182/community');
    await waiting;
    const tile=page.locator('.tm-photo-story');
    await tile.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const measure=()=>page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const grid=document.querySelector('.tm-photo-story').getBoundingClientRect();
      const next=document.querySelector('[data-feed-id=two]').getBoundingClientRect();
      return {height:grid.height,next:next.top,overflow:document.body.scrollWidth-innerWidth};
    });
    const shot=stage=>page.screenshot({path:output+'/'+name+'-'+width+'-'+layout+'-'+stage+'.png'});
    const pending=await measure();
    if(layout==='portrait')await shot('pending');
    release();
    const photo=tile.locator('img');
    await photo.evaluate(img=>img.decode());
    const ready=await measure();
    if(layout==='portrait')await shot('ready');
    console.log(name,width,layout,'height',pending.height,ready.height,'next shift',ready.next-pending.next,'reads',count);
    assert.equal(count,1);
    assert(ready.overflow<1);
    if(width===390){
      assert.equal(await photo.evaluate(img=>getComputedStyle(img).objectFit),'contain');
      assert(Math.abs(ready.height-Math.min(width*meta.height/meta.width,height*.64))<2);
    }
    if(layout!=='legacy'&&!before){
      assert(Math.abs(ready.height-pending.height)<1);
      assert(Math.abs(ready.next-pending.next)<1);
    }
    if(layout==='legacy'){
      await page.locator('a.tm-nav-link[href="/explore"]:visible').first().click();
      await tile.waitFor({state:'detached'});
      await page.evaluate(()=>{
        window.waitingHeights=[];
        new MutationObserver(()=>{
          const grid=document.querySelector('.tm-photo-story');
          if(grid?.querySelector('.tm-photo-status'))window.waitingHeights.push(grid.getBoundingClientRect().height);
        }).observe(document.body,{childList:true,subtree:true});
      });
      await page.goBack();
      await photo.evaluate(img=>img.decode());
      const heights=await page.evaluate(()=>window.waitingHeights);
      console.log(name,'legacy return',heights[0],'ready',ready.height,'reads',count);
      assert.equal(count,1);
      assert(heights.length>0);
      if(!before){
        assert(heights.every(height=>Math.abs(height-ready.height)<1));
        await page.locator('a.tm-nav-link[href="/explore"]:visible').first().click();
        await tile.waitFor({state:'detached'});
        await page.evaluate(async()=>{
          const {useSession}=await import('/src/lib/session.ts');
          useSession.setState({generation:1,user:{uid:'another',getIdToken:async()=>'local'},verified:true});
        });
        gate=new Promise(resolve=>{release=resolve});
        const again=page.waitForRequest('**/media/photo');
        await page.goBack();
        await again;
        assert.equal(await tile.locator('img').count(),0);
        assert.equal(await tile.evaluate(el=>el.style.getPropertyValue('--tm-photo-ratio')),'');
        release();
        await photo.evaluate(img=>img.decode());
        assert.equal(count,2);
        console.log(name,'new session requested its own image');
      }
    }
    if(before&&width===390&&layout==='portrait')assert(ready.next-pending.next>200);
  }finally{await page.close()}
}
try{
  await server.listen();
  for(const engine of [chromium,webkit,firefox]){
    const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
    try{
      for(const layout of ['portrait','landscape','legacy'])await run(browser,engine.name(),layout,390,844);
      await run(browser,engine.name(),'portrait',1440,900);
    }finally{await browser.close()}
  }
}finally{await server.close()}
