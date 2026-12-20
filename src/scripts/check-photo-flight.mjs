import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium, firefox, webkit} from 'playwright-core';

process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const before=process.argv.includes('--before');
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});
const bytes=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
const author={handle:'mai-an',displayName:'Mai An'};
const list=items=>({items,nextCursor:null});
async function run(browser,mode){
  const p=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark'});
  p.setDefaultTimeout(10000);
  const post={id:'post-one',kind:'photo',author,body:'Hội An',visibility:'public',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()};
  if(mode==='group') Object.assign(post,{visibility:'private',groupId:'team'});
  let requests=0,detail=0;
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname.slice(3);
    if(path.endsWith('/media/one')){
      requests++;
      await new Promise(ok=>setTimeout(ok,1000));
      if(p.isClosed())return;
      if(mode==='withdraw')return route.fulfill({status:410,json:{}});
      return route.fulfill({body:bytes,contentType:'image/webp'});
    }
    if(path==='/posts/post-one'){
      detail++;
      if(mode==='deny'||(mode==='withdraw'&&detail>1))return route.fulfill({status:404,json:{}});
    }
    return route.fulfill({json:({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':author,'/capabilities':{stories:false,media:true}})[path]??list([])});
  });
  const firstRequest=p.waitForRequest(req=>req.url().endsWith('/media/one')).then(()=>Date.now());
  await p.goto('http://127.0.0.1:4198/community');
  await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
  const link=p.locator('.tm-photo-story a').first();
  await link.waitFor();
  const started=await firstRequest;
  await p.waitForTimeout(Math.max(0,400-(Date.now()-started)));
  assert.equal(await link.locator('img').count(),0);
  const start=Date.now();
  await link.click();
  const modal=p.locator('.tm-dialog-post-detail');
  if(mode==='deny'){
    await p.waitForTimeout(1300);
    assert.equal(await modal.locator('img').count(),0);
    assert.equal(await p.locator('.tm-photo-story img').count(),0);
  }else{
    await modal.locator('.tm-detail-photo').waitFor();
    if(mode==='close'){
      await p.keyboard.press('Escape');
      await modal.waitFor({state:'detached'});
      await link.locator('img').waitFor();
    }else if(mode==='withdraw'){
      await p.waitForTimeout(1500);
      assert.equal(await p.locator('.tm-detail-photo img,.tm-photo-story img').count(),0);
      assert(detail>=2);
    }else{
      await modal.locator('.tm-detail-photo img').evaluate(img=>img.decode());
      const feed=await link.locator('img').getAttribute('src');
      assert.equal(await modal.locator('.tm-detail-photo img').getAttribute('src')===feed,mode!=='group');
    }
  }
  const elapsed=Date.now()-start;
  assert(detail>0);
  assert.deepEqual(errors,[]);
  console.log(browser.browserType().name(),mode,'GET',requests,'elapsed',elapsed,'ms');
  assert.equal(requests,mode==='group'||(before&&mode==='open')?2:1);
  await p.close();
}
try{
  await server.listen();
  for(const engine of [chromium,webkit,firefox]){
    const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
    try{for(const mode of before?['open']:['open','close','deny','withdraw','group'])await run(browser,mode)}
    finally{await browser.close()}
  }
}finally{await server.close()}
