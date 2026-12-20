// Called only by check-public-opens.mjs with the demo Auth and Firestore
// emulators. Feed chrome is synthetic. Media and opening requests go through
// the real API handler with the emulator identity, never a browser credential.
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import assert from 'node:assert/strict';

export async function checkOpeningFrame({api,viewer,data,gate,grant,priorOpening}){
  process.env.VITE_API_BASE_URL='';
  process.env.VITE_FIREBASE_PROJECT_ID='';
  const server=await createServer({root:'apps/web',cacheDir:'node_modules/.vite-opening-frame',
    server:{host:'127.0.0.1',port:4212,strictPort:true,hmr:false}});
  const browser=await chromium.launch({channel:'msedge'});
  try{
    await server.listen();
    const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
    const errors=[],calls=[];
    page.setDefaultTimeout(8000);
    page.on('pageerror',err=>errors.push(err.message));
    const path='/v1/posts/'+data.id+'/media/'+data.mediaIds[0];
    const opening='application/vnd.tripmate.photo-opening+json';
    await page.route('**/v1/**',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.pathname.startsWith('/v1/posts/')){
        assert.equal(url.pathname,path);
        const accept=req.headers().accept;
        const start=performance.now();
        const result=await api.request(path,{headers:{...viewer,accept}});
        const body=Buffer.from(await result.arrayBuffer());
        calls.push({accept,status:result.status,ms:Math.round(performance.now()-start)});
        return route.fulfill({status:result.status,body,contentType:result.headers.get('content-type')});
      }
      const json=url.pathname==='/v1/account'?{profile:{displayName:'Linh',handle:'linh',tastes:[]}}
        :{items:url.pathname==='/v1/community'?[data]:[],nextCursor:null};
      return route.fulfill({json});
    });
    await page.goto('http://127.0.0.1:4212/auth');
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},generation:1,verified:true});
      history.pushState({},'','/community');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    const link=page.locator('.tm-feed .tm-post .tm-photo-story a').first();
    await link.waitFor();
    await link.locator('img').evaluate(el=>el.decode());
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(calls.length,1);
    assert.equal(calls[0].status,200);
    assert.notEqual(calls[0].accept,opening);
    const frames=[],times=[],decoded=[];
    for(let i=0;i<=10;i++){
      const denied=i===10;
      if(denied)await gate.delete();
      await page.evaluate(()=>{
        window.result=null;
        document.addEventListener('click',()=>{
          const start=performance.now();
          requestAnimationFrame(function tick(){
            const photo=document.querySelector('.tm-detail-photo img');
            const refused=document.querySelector('.tm-dialog-post-detail [role=alert]');
            if(refused){
              window.result={denied:!photo};
            }else if(photo?.naturalWidth&&photo.getBoundingClientRect().height){
              const ms=Math.round(performance.now()-start);
              void photo.decode().then(()=>requestAnimationFrame(()=>{
                const box=photo.getBoundingClientRect();
                const visible=photo.isConnected&&photo.checkVisibility({opacityProperty:true,visibilityProperty:true})
                  &&document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===photo;
                window.result={ms,decoded:Math.round(performance.now()-start),denied:false,visible};
              }));
            }else requestAnimationFrame(tick);
          });
        },{capture:true,once:true});
      });
      await link.click();
      const frame=await (await page.waitForFunction(()=>window.result)).jsonValue();
      assert.equal(frame.denied,denied);
      assert.equal(calls.length,i+2);
      const last=calls.at(-1);
      assert.equal(last.accept,opening);
      assert.equal(last.status,denied?404:200);
      if(denied){
        await grant();
        assert.equal(await page.locator('.tm-detail-photo img').count(),0);
        break;
      }
      assert.equal(frame.visible,true);
      decoded.push(frame.decoded);
      frames.push(frame.ms);
      times.push(last.ms);
      if(!i)await page.screenshot({path:'.local/launch/v4-'+data.id+'-frame-'+(priorOpening?'before':'after')+'.png'});
      await page.keyboard.press('Escape');
      await page.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
      await link.waitFor();
    }
    const stats=values=>{
      const sorted=[...values].sort((a,b)=>a-b);
      return [values[0],(sorted[4]+sorted[5])/2,sorted[8],sorted[9],values.filter(ms=>ms<=200).length];
    };
    assert.deepEqual(errors,[]);
    console.log('FRAME',data.id,JSON.stringify(stats(frames)),JSON.stringify(stats(times)),'decoded',JSON.stringify(stats(decoded)),'denied',calls.at(-1).status);
  }finally{
    await browser.close();
    await server.close();
  }
}
