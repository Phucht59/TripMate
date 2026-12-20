import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {readFile,mkdir} from 'node:fs/promises';
import {checkDiscussion} from './check-live-discussion.mjs';
const threadFirst=process.argv.includes('--thread-first');
const before=process.argv.includes('--before');
process.env.VITE_API_BASE_URL='';
process.env.VITE_FIREBASE_PROJECT_ID='';
await mkdir('.local/launch',{recursive:true});
const srv=await createServer({root:'apps/web',plugins:threadFirst?[{
  name:'direct-thread',enforce:'pre',
  transform(code,id){
    if(id.endsWith('/lib/session.ts'))return code+`
      if (location.search.includes('restoring'))useSession.setState({ready:false});
      else if (!location.search.includes('guest'))useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
    `;
  },
  load(id){
    const file=id.split('/apps/web/src/')[1];
    if(before&&['App.tsx','features/Community.tsx'].includes(file))return execFileSync('git',['show','4d9c2e0:src/apps/web/src/'+file],{encoding:'utf8'});
  }
}]:[],server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});
const origin='http://127.0.0.1:4198';
const image=await readFile('apps/web/public/assets/catalog/'+(threadFirst?'hoi-an.webp':'hoi-an-thumb.webp'));
const author={handle:'mai-an',displayName:'Mai An'};
const me={handle:'linh',displayName:'Linh',tastes:[]};
const post={id:'post-one',kind:'photo',author,body:'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(6),visibility:'public',mediaIds:['one'],placeIds:['hoi-an'],trip:null,heartCount:2,hearted:false,createdAt:Date.now()};
const list=items=>({items,nextCursor:null});
try{
  await srv.listen();
  for(const engine of [chromium,webkit,firefox]){
    const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
    try{
      const page=await browser.newPage({viewport:{width:844,height:390},colorScheme:'dark'});
      page.setDefaultTimeout(8000);
      const replies=[];
      let media=0,denied=false,feeds=0,other=0,holdProfile;
      const reads=[];
      const unrelated={...post,id:'other-post',mediaIds:['two','three','four','five','six']};
      await page.route('**/v1/**',async route=>{
        const path=new URL(route.request().url()).pathname.slice(3);
        if(path==='/account'&&holdProfile)await holdProfile;
        if(path==='/posts/post-one'||path==='/posts/post-one/comments'){
          reads.push({path,signed:!!route.request().headers().authorization});
        }
        if(threadFirst&&path==='/community'){
          feeds++;
          return route.fulfill({json:list([unrelated])});
        }
        if(path.includes('/media/')){
          if(path.startsWith('/posts/other-post/'))other++;
          else media++;
          if(denied)return route.fulfill({status:404,json:{code:'unavailable'}});
          return route.fulfill({body:image,contentType:'image/webp'});
        }
        if(path.endsWith('/comments')){
          if(route.request().method()==='POST'){
            const id='confirmed-'+replies.length;
            replies.push({...route.request().postDataJSON(),author:me,createdAt:Date.now(),id});
            return route.fulfill({json:{id}});
          }
          return route.fulfill({json:list(replies)});
        }
        if(denied&&path==='/posts/post-one')return route.fulfill({status:404,json:{code:'unavailable'}});
        const json=({'/places':list([{id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An'}]),'/account':{profile:me},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':author,'/capabilities':{stories:false,media:true}})[path]??list([]);
        await route.fulfill({json});
      });
      if(threadFirst){
        for(const scenario of ['toggle','resize','revoked']){
          if(before&&scenario==='revoked')continue;
          media=feeds=other=0;
          denied=false;
          await page.setViewportSize({width:390,height:844});
          await page.goto(origin+'/posts/post-one');
          const modal=page.locator('.tm-dialog-post-detail');
          const draft=modal.locator('textarea');
          const toggle=modal.locator('.tm-view-toggle');
          const photo=modal.locator('.tm-detail-photo img');
          await draft.fill('Hẹn ở đây nhé');
          await page.waitForTimeout(400);
          assert.equal(await photo.isVisible(),false);
          console.log('THREAD',engine.name(),scenario,'hidden reads',media,'feeds',feeds,'other',other,'bytes',image.length*(media+other));
          assert.equal(media,before?1:0);
          assert(before?feeds>0:feeds===0);
          if(!before)assert.equal(other,0);
          if(scenario==='toggle')await page.screenshot({path:'.local/launch/thread-'+engine.name()+(before?'-before':'-after')+'.png'});
          await draft.blur();
          denied=scenario==='revoked';
          if(scenario==='resize')await page.setViewportSize({width:1024,height:768});
          else await toggle.click();
          if(denied){
            await modal.locator('[role=alert]').waitFor();
            assert.equal(await photo.count(),0);
            assert.equal(media,1);
            continue;
          }
          await photo.waitFor();
          await photo.evaluate(img=>{window.originalImage=img;return img.decode()});
          if(scenario==='resize')await page.setViewportSize({width:390,height:844});
          else await toggle.click();
          assert.equal(await draft.inputValue(),'Hẹn ở đây nhé');
          await toggle.click();
          await photo.waitFor();
          assert(await photo.evaluate(img=>img===window.originalImage));
          assert.equal(media,1);
        }
        await page.goto('about:blank');
        denied=false;
        media=feeds=other=0;
        await page.setViewportSize({width:390,height:844});
        if(!before){
          reads.length=0;
          let release;
          holdProfile=new Promise(resolve=>{release=resolve});
          try{
            await page.goto(origin+'/posts/post-one/?restoring');
            await page.waitForTimeout(400);
            assert.equal(reads.length,0);
            const profile=page.waitForRequest('**/v1/account');
            await page.evaluate(async()=>{
              const {useSession}=await import('/src/lib/session.ts');
              useSession.setState({ready:true,user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
            });
            await profile;
            await page.locator('.tm-dialog-post-detail textarea').waitFor();
            assert(reads.every(r=>r.signed));
            assert.deepEqual([...new Set(reads.map(r=>r.path))].sort(),['/posts/post-one','/posts/post-one/comments']);
            assert.equal(media+feeds+other,0);
            console.log('RESTORE',engine.name(),'signed thread before profile');
          }finally{release();holdProfile=undefined}
        }
        await page.goto(origin+'/posts/post-one?guest');
        const guest=page.locator('.tm-dialog-post-detail');
        await guest.locator('.tm-detail-discussion').waitFor();
        await page.waitForTimeout(400);
        assert.equal(await guest.locator('textarea').count(),0);
        console.log('GUEST',engine.name(),'hidden reads',media,'feeds',feeds,'other',other);
        if(!before)assert.equal(media+feeds+other,0);
        await page.keyboard.press('Escape');
        await page.waitForURL('**/community');
        await page.locator('.tm-feed .tm-photo-story img').first().waitFor();
        assert(feeds>0);
        continue;
      }
      await page.goto(origin+'/community');
      await page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
      await page.locator('.tm-feed [aria-label="Thảo luận"]').first().click();
      const modal=page.locator('.tm-dialog-post-detail');
      await modal.locator('.tm-detail-photo img').evaluate(img=>{window.originalImage=img;return img.decode()});
      const prefix='comment-'+(before?'before':'after')+'-'+engine.name();
      console.log(prefix);
      await checkDiscussion(page,modal,origin+'/v1/posts/post-one/comments',prefix,before);
    }finally{await browser.close()}
  }
}finally{await srv.close()}
