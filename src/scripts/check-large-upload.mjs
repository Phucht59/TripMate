import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {selectLargePhotos} from './check-upload-ui.mjs';

export async function checkLargeUpload(page){
  assert.equal(new URL(page.url()).hostname,'127.0.0.1');
  const button=name=>page.getByRole('button',{name,exact:true});
  const times=[],posts=[],retired=[],sent=new Map();
  const repairFull=process.argv.includes('--repair-full');
  const unavailable=process.argv.includes('--missing-slot');
  const reloadMissing=!repairFull&&process.argv.includes('--reload-missing');
  const recovery=repairFull||reloadMissing||process.argv.includes('--recover-upload');
  const late=process.argv.includes('--late-put');
  const deleted=Promise.withResolvers();
  const revisit=hours=>page.evaluate(async hours=>{
    const now=Date.now;
    Date.now=()=>now()+hours*3600000;
    try {
      await (await import('/src/state/postOutbox.ts')).resumeCleanup();
      return (await import('/src/state/postDrafts.ts')).pendingRetirements('local');
    } finally { Date.now=now; }
  },hours);
  let deleteAttempts=0;
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let fail=true,cancel=false,started;
  page.setDefaultTimeout(30000);
  // WebKit omits Blob PUT bodies from intercepted requests. Inspect the
  // outgoing bytes at the fetch boundary in both engines.
  const observeUpload=()=>page.evaluate(()=>{
    const original=window.fetch;
    window.encoded={};
    window.fetch=async(url,options)=>{
      if(String(url).startsWith('/qa-upload/')){
        const bytes=await options.body.arrayBuffer();
        const digest=await crypto.subtle.digest('SHA-256',bytes);
        window.encoded[url]={hash:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),
          metadata:new TextDecoder().decode(bytes).includes('GPS-TEST-SENTINEL')};
      }
      return original(url,options);
    };
  });
  await observeUpload();
  await page.route('**/v1/media/upload-intent',async r=>{
    const {index,bytes,sha256}=r.request().postDataJSON();
    assert(bytes<=1048576);
    const id=(cancel?'cancel':'slot')+index;
    times.push(['intent',index,Date.now()-started,bytes]);
    if(sent.has(id))assert.equal(sent.get(id),sha256);
    await delay(150);
    await r.fulfill({json:{id,uploadUrl:sent.has(id)?null:'/qa-upload/'+id}});
  });
  await page.route('**/qa-upload/*',async r=>{
    const id=r.request().url().split('/').pop();
    if(cancel&&late){
      await deleted.promise;
      sent.set(id,'late');
      return r.fulfill({status:200,body:''}).catch(()=>{});
    }
    const {hash,metadata}=await page.evaluate(id=>window.encoded['/qa-upload/'+id],id);
    assert.equal(metadata,false);
    await delay(cancel?1500:500);
    if(id==='slot2' && fail)return r.fulfill({status:503,body:''});
    sent.set(id,hash);
    times.push(['sent',id,Date.now()-started]);
    await r.fulfill({status:200,body:''});
  });
  await page.route('**/v1/media/cancel*',r=>{
    assert.equal(r.request().method(),'DELETE');
    deleteAttempts++;
    if(process.argv.includes('--delete-failure') && deleteAttempts===1){
      return r.fulfill({status:503,json:{code:'media-unavailable',requestId:crypto.randomUUID()}});
    }
    retired.push(r.request().url().split('/').pop());
    sent.delete(retired.at(-1));
    deleted.resolve();
    return r.fulfill({json:{ok:true}});
  });
  await page.route('**/v1/community',async r=>{
    if(r.request().method()!=='POST')return r.fallback();
    posts.push(r.request().postDataJSON());
    times.push(['publish',Date.now()-started]);
    if(recovery && (posts.length===1||!sent.has("slot1"))){
      sent.delete('slot1');
      if(repairFull)await page.evaluate(()=>{
        const put=IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put=function(row,...args){
          const request=put.call(this,row,...args);
          if(this.name==='drafts'&&row.scope?.startsWith('outbox:')&&!row.mediaIds){
            IDBObjectStore.prototype.put=put;
            this.transaction.abort();
          }
          return request;
        };
      });
      return r.fulfill({status:unavailable?422:404,json:{code:unavailable?'media-unavailable':'media-missing',requestId:crypto.randomUUID()}});
    }
    if(recovery && posts.length===2)return r.abort();
    await delay(300);
    await r.fulfill({json:{id:'album'}});
  });
  await button('Chia sẻ ảnh').click();
  if(process.argv.includes('--codec-times'))await page.evaluate(()=>{
    const calls=window.nativeCalls=[];
    const original=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(...args){
      const start=performance.now();
      const result=original.apply(this,args);
      if(args[1]==='image/webp')calls.push({start,duration:Math.round(performance.now()-start)});
      return result;
    };
    window.longTasks=[];
    if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
      new PerformanceObserver(list=>{
        for(const {startTime,duration} of list.getEntries())window.longTasks.push({start:startTime,duration});
      }).observe({type:'longtask'});
    }
  });
  const brokenWorker=process.argv.includes('--worker-failure');
  let workerFailures=0;
  if(brokenWorker)await page.route('**/camera.worker.ts*',route=>{
    workerFailures++;
    return route.fulfill({contentType:'text/javascript',body:'self.onmessage=e=>{e.data.close();self.postMessage(null)}'});
  });
  const sizes=await selectLargePhotos(page);
  assert.equal(sizes.length,5);
  assert(sizes.every(n=>n>1048576));
  await page.locator('.tm-roll img').nth(4).waitFor();
  await page.evaluate(timing=>{
    document.addEventListener('submit',()=>{
      const start=performance.now();
      if(timing){
        window.codecSubmit=start;
        const frames=window.earlyFrames=[];
        requestAnimationFrame(function record(){
          frames.push(Math.round(performance.now()-start));
          if(frames.length<4)requestAnimationFrame(record);
        });
        new MutationObserver((_,observer)=>{
          if(document.querySelector('dialog[open]'))return;
          window.closedMs=Math.round(performance.now()-start);
          observer.disconnect();
        }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
        const events=window.codecEvents=[];
        const original=window.fetch;
        window.fetch=async(url,options)=>{
          const path=new URL(url,location.href).pathname;
          const name=path.includes('/qa-upload/')?'upload':path.endsWith('/upload-intent')?'intent':
            path.endsWith('/community')&&options?.method==='POST'?'publish':null;
          const at=Math.round(performance.now()-start);
          const result=await original(url,options);
          if(name)events.push({name,at,end:Math.round(performance.now()-start),status:result.status});
          return result;
        };
        const observer=new MutationObserver(()=>{
          if(!document.querySelector('.tm-outbox a'))return;
          observer.disconnect();
          requestAnimationFrame(()=>requestAnimationFrame(()=>{window.confirmedFrame=Math.round(performance.now()-start)}));
        });
        observer.observe(document.body,{subtree:true,childList:true});
      }
      function sample(){
        if(document.querySelector('dialog[open]'))return requestAnimationFrame(sample);
        requestAnimationFrame(()=>{window.feedMs=Math.round(performance.now()-start)});
      }
      requestAnimationFrame(sample);
    },{capture:true,once:true});
  },process.argv.includes('--codec-times'));
  started=Date.now();
  await button('Đăng bài').click();
  await page.waitForFunction(()=>window.feedMs>0);
  await page.locator('.tm-outbox').getByRole('button',{name:'Thử lại',exact:true}).waitFor();
  assert.equal(posts.length,0);
  const completed=new Set(sent.keys());
  const retryStart=times.length;
  fail=false;
  await page.locator('.tm-outbox').getByRole('button',{name:'Thử lại',exact:true}).click();
  if(recovery){
    const retry=page.locator('.tm-outbox').getByRole('button',{name:'Thử lại',exact:true});
    await retry.waitFor();
    assert.equal(posts.length,1);
    assert.equal(sent.size,4);
    if(repairFull)await page.locator('.tm-outbox').getByText('Giữ tab này mở').waitFor();
    const repairStart=times.length;
    const restore=async()=>{
      await page.reload();
      await observeUpload();
      await page.evaluate(async()=>{
        const {useSession}=await import('/src/lib/session.ts');
        const {useWorkspace}=await import('/src/state/workspace.ts');
        useWorkspace.getState().setActor('local');
        useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
      });
    };
    if(reloadMissing)await restore();
    const reissued=page.waitForRequest(r=>r.url().endsWith('/v1/community')&&r.method()==='POST');
    if(reloadMissing)await page.locator('.tm-outbox').getByText('Tiếp tục').click();
    else await retry.click();
    await reissued;
    await retry.waitFor();
    assert.equal(posts.length,2);
    assert.deepEqual(posts[1],posts[0]);
    if(reloadMissing&&process.argv.includes('--before')){
      assert.equal(sent.size,4);
      assert.deepEqual(times.slice(repairStart).map(row=>row[0]),['publish']);
      console.log('REPRODUCED missing file after reload, no repair');
      return;
    }
    assert.equal(sent.size,5);
    assert.deepEqual(times.slice(repairStart).filter(([kind])=>kind==='sent').map(row=>row[1]),['slot1']);
    if(reloadMissing)console.log('PASS reload repairs missing file before publish');
    if(process.argv.includes('--lost-publish-cancel')){
      await page.route('**/v1/media/slot*',r=>{
        assert.equal(r.request().method(),'DELETE');
        retired.push(r.request().url().split('/').pop());
        return r.fulfill({status:409,json:{code:'media-slot-in-use',requestId:crypto.randomUUID()}});
      });
      await button('Bỏ khỏi hàng chờ').click();
      await page.waitForTimeout(1200);
      assert.deepEqual(retired,posts[1].mediaIds);
      assert.deepEqual(await revisit(3),[]);
      assert.deepEqual(retired,posts[1].mediaIds);
      assert.equal(posts.length,2);
      assert.equal(sent.size,5);
      console.log('PASS lost publish reply, protected slots never retried');
      return;
    }
    const beforeReplay=times.length;
    await restore();
    await page.locator('.tm-outbox').getByText('Tiếp tục').click();
    await page.locator('.tm-outbox a').waitFor();
    assert.deepEqual(posts,[posts[0],posts[0],posts[0]]);
    assert.deepEqual(times.slice(beforeReplay).map(row=>row[0]),['publish']);
    console.log('PASS missing asset repaired, exact POST replayed on reload after lost reply');
    return;
  }
  await page.locator('.tm-outbox a').waitFor();
  assert.equal(posts.length,1);
  const renewed=times.slice(retryStart).filter(([kind])=>kind==='intent').map(([,index])=>index);
  assert.deepEqual(renewed.sort(),[0,1,2,3,4].filter(i=>!completed.has('slot'+i)));
  assert.deepEqual(posts[0].mediaIds,['slot0','slot1','slot2','slot3','slot4']);
  console.log('LARGE',JSON.stringify({sizes,feed:await page.evaluate(()=>window.feedMs),confirmed:Date.now()-started,times}));
  if(process.argv.includes('--codec-times')){
    await page.waitForFunction(()=>window.confirmedFrame>0);
    const timeline=await page.evaluate(()=>({feed:window.feedMs,frame:window.confirmedFrame,events:window.codecEvents}));
    console.log('PAINT',JSON.stringify(await page.evaluate(()=>{
      const relative=rows=>rows.map(({start,duration})=>[Math.round(start-window.codecSubmit),duration]).filter(([at,ms])=>at+ms>=0);
      return {closed:window.closedMs,frames:window.earlyFrames,native:relative(window.nativeCalls),tasks:relative(window.longTasks)};
    })));
    assert.equal(timeline.events.filter(e=>e.name==='publish').length,1);
    assert.equal(timeline.events.filter(e=>e.name==='upload'&&e.status===200).length,5);
    console.log('SUBMIT',page.context().browser().browserType().name(),JSON.stringify(timeline));
    const metrics=await page.evaluate(async()=>{
      const rows=[];
      for(const {file,output,start,decoded,scaled,end,worker} of window.codecSamples){
        const canvas=document.createElement('canvas');
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const source=await createImageBitmap(file);
        const actual=await createImageBitmap(output);
        const {width,height}=actual;
        canvas.width=width;canvas.height=height;
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(source,0,0,width,height);
        const reference=ctx.getImageData(0,0,width,height).data;
        ctx.drawImage(actual,0,0);
        const pixels=ctx.getImageData(0,0,width,height).data;
        let error=0;
        for(let i=0;i<pixels.length;i+=4)for(let c=i;c<i+3;c++)error+=(pixels[c]-reference[c])**2;
        rows.push({width,height,psnrDb:+(10*Math.log10(255**2*width*height*3/error)).toFixed(2),
          begin:Math.round(start-window.codecSubmit),end:Math.round(end-window.codecSubmit),
          decode:Math.round(decoded-start),...(worker?{workerResizeAndEncode:Math.round(end-decoded)}:
            {resize:Math.round(scaled-decoded),encode:Math.round(end-scaled)})});
        source.close();actual.close();canvas.width=canvas.height=0;
      }
      delete window.codecSamples;
      return rows;
    });
    console.log('CODEC',page.context().browser().browserType().name(),JSON.stringify(metrics));
    assert.equal(metrics.length,5);
    if(page.context().browser().browserType().name()==='chromium'){
      if(brokenWorker)assert(workerFailures>0);
      assert(metrics.every(row=>('workerResizeAndEncode' in row)===!brokenWorker));
    }
    assert(metrics.every(row=>row.width===1600&&row.height===1200&&Number.isFinite(row.psnrDb)));
    return;
  }
  if(process.argv.includes('--published-view')){
    let reads=0,extra=0;
    await page.route('**/v1/posts/album',route=>{
      reads++;
      return route.fulfill({json:{...posts[0],id:'album',author:{displayName:'An',handle:'an'},
        visibility:'private',hearted:false,heartCount:0,createdAt:Date.now(),body:'Phố cổ',trip:null}});
    });
    await page.route('**/v1/posts/album/media/*',r=>{extra++;return r.abort()});
    await page.locator('.tm-outbox a').click();
    await page.locator('.tm-view-toggle').waitFor();
    const photo=page.locator('.tm-detail-photo img').first();
    const prior=process.argv.includes('--prior');
    if(!prior)await photo.waitFor({timeout:5000});
    await page.screenshot({path:'.local/launch/published-'+page.context().browser().browserType().name()+'-'+(prior?'before':'after')+'.png'});
    console.log('post confirmation opens image',await photo.isVisible(),'reads',reads,'extra',extra);
    if(!prior){
      assert(await photo.isVisible());
      await button('Ảnh tiếp theo').click();
      await photo.evaluate(img=>img.decode());
      assert.equal(extra,0);
      assert.equal(reads,1);
      await page.goBack();
      await page.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
    }
    return;
  }
  await button('Đóng thông báo').click();
  cancel=true;
  await button('Chia sẻ ảnh').click();
  await page.locator('.tm-roll input').setInputFiles('apps/web/public/assets/catalog/hoi-an.webp');
  await button('Lưu nháp').click();
  await button('Viết tiếp bản nháp').click();
  const upload=page.waitForRequest('**/qa-upload/cancel0');
  await button('Đăng bài').click();
  await upload;
  if(process.argv.includes('--reload-cancel')){
    await page.waitForFunction(async()=>{
      const {useWorkspace}=await import('/src/state/workspace.ts');
      return useWorkspace.getState().outbox[0]?.saved;
    });
    await page.reload();
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      const {useWorkspace}=await import('/src/state/workspace.ts');
      useWorkspace.getState().setActor('local');
      useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
    });
    await button('Bỏ khỏi hàng chờ').click();
  }else await button('Hủy gửi bài').click();
  await page.waitForTimeout(1800);
  if(process.argv.includes('--delete-failure')){
    assert.equal(deleteAttempts,1);
    assert.deepEqual(await page.evaluate(async()=> (await import('/src/state/postDrafts.ts')).pendingRetirements('local')),['cancel0']);
    if(!process.argv.includes('--switch-account'))await page.reload();
    else await page.evaluate(async()=>{
      const {putDraft,rememberSlots}=await import('/src/state/postDrafts.ts');
      await putDraft('local','main',{files:[],body:'private draft'},()=>true);
      await rememberSlots('local','outbox:other-operation',['unused'],()=>true);
    });
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      const {useWorkspace}=await import('/src/state/workspace.ts');
      useWorkspace.getState().setActor('other');
      useSession.setState({verified:true,user:{uid:'other',getIdToken:async()=>'other-fixture'}});
      const {resumeCleanup}=await import('/src/state/postOutbox.ts');
      await resumeCleanup();
    });
    assert.equal(deleteAttempts,1);
    assert.deepEqual(await page.evaluate(async()=> (await import('/src/state/postDrafts.ts')).pendingRetirements('local')),['cancel0']);
    assert.equal(await page.locator('.tm-outbox').count(),0);
    assert.deepEqual(await page.evaluate(async()=>{
      const {readDrafts,pendingRetirements}=await import('/src/state/postDrafts.ts');
      return [await readDrafts('local'),await pendingRetirements('other')];
    }),[[],[]]);
    await page.reload();
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      const {useWorkspace}=await import('/src/state/workspace.ts');
      useWorkspace.getState().setActor('local');
      useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
    });
    // Verify both the network retry and its committed IndexedDB removal.
    // A promise returned by an async frame predicate can settle too early.
    const pending=()=>page.evaluate(async()=> (await import('/src/state/postDrafts.ts')).pendingRetirements('local'));
    const deadline=Date.now()+5000;
    while(Date.now()<deadline&&(deleteAttempts<2||(await pending()).length))await page.waitForTimeout(50);
    assert.deepEqual(await pending(),[]);
    assert.equal(await page.locator('.tm-outbox').count(),0);
    assert.equal(deleteAttempts,2);
    console.log('PASS retry cancellation under original account only, no queued delete left');
  }
  assert.deepEqual(retired,['cancel0']);
  if(late){
    assert.equal(sent.get('cancel0'),'late');
    assert.deepEqual(await revisit(1),[]);
    assert.equal(retired.length,1);
    assert.deepEqual(await revisit(3),[]);
    assert.deepEqual(await revisit(4),[]);
    const before=process.argv.includes('--before');
    assert.equal(retired.length,before?1:2);
    assert.equal(sent.has('cancel0'),before);
    assert(posts[0].mediaIds.every(id=>sent.has(id)));
    console.log('LATE PUT',retired.length,'deletes, remaining',sent.has('cancel0'));
  }
  assert.equal(posts.length,1);
  assert.equal(await page.evaluate(async()=> (await (await import('/src/state/postDrafts.ts')).readDrafts('local')).length),0);
  console.log('PASS five photos, retry, order, cancel and draft move');
}

// Hold a PUT while a second photo post is composed and submitted.
export async function checkWaitingPost(page){
  assert.equal(new URL(page.url()).hostname,'127.0.0.1');
  const tabs=process.argv.includes('--queue-tabs');
  const before=!tabs&&process.argv.includes('--before');
  const intents=[],published=[],removed=[],puts=[];
  const cancelIntent=process.argv.includes('--cancel-intent');
  const lost=cancelIntent&&process.argv.includes('--lost-intent');
  const restore=lost&&process.argv.includes('--restore-intent');
  const closing=restore&&process.argv.includes('--close-intent');
  const dismissClose=closing&&process.argv.includes('--dismiss-close');
  const switching=restore&&process.argv.includes('--switch-intent');
  const resume=restore&&process.argv.includes('--retry-intent');
  let recovering=false;
  const lateCommit=lost&&process.argv.includes('--late-commit');
  const keyFor=(targetId,index)=>lost
    ?createHash('sha256').update(JSON.stringify(['local','post:'+targetId+':'+index])).digest('hex').slice(0,32)
    :targetId+'-'+index;
  const triple=cancelIntent&&process.argv.includes('--three-intents');
  const unauthorized=cancelIntent&&process.argv.includes('--late-401');
  const retryCleanup=cancelIntent&&process.argv.includes('--delete-failure');
  const late=Promise.withResolvers();
  let rejectedDelete=false;
  const gate=Promise.withResolvers();
  const button=name=>page.getByRole('button',{name,exact:true});
  page.setDefaultTimeout(15000);
  const handlers=[];
  const routes={route:(path,handle)=>{
    handlers.push([path,handle]);
    return page.route(path,handle);
  }};
  await routes.route('**/v1/media/upload-intent',async r=>{
    const {targetId,index,sha256}=r.request().postDataJSON();
    intents.push({targetId,index,sha256});
    const id=targetId+'-'+index;
    if(recovering){
      const recovered=keyFor(targetId,index);
      return r.fulfill({json:{id:recovered,uploadUrl:'/qa-upload/'+recovered}});
    }
    if(cancelIntent&&targetId===intents[0].targetId){
      await late.promise;
      if(lost)return r.abort('failed').catch(()=>{});
      if(unauthorized)return r.fulfill({status:401,json:{code:'unauthorized'}});
    }
    return r.fulfill({json:{id,uploadUrl:'/qa-upload/'+id}});
  });
  await routes.route('**/qa-upload/*',async r=>{
    puts.push(r.request().url().split('/').pop());
    await gate.promise;
    await r.fulfill({body:'ok'}).catch(()=>{});
  });
  await routes.route(lost||unauthorized?'**/v1/media/*':'**/v1/media/*-*',r=>{
    if(r.request().method()!=='DELETE')return r.fallback();
    if(switching)assert.equal(r.request().headers().authorization,'Bearer local-fixture');
    if(lateCommit&&!rejectedDelete){
      rejectedDelete=true;
      return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
    }
    if(retryCleanup&&!rejectedDelete){
      rejectedDelete=true;
      return r.fulfill({status:503,json:{code:'media-unavailable',requestId:crypto.randomUUID()}});
    }
    removed.push(r.request().url().split('/').pop());
    return r.fulfill({json:{ok:true}});
  });
  await routes.route('**/v1/community',r=>{
    if(r.request().method()!=='POST')return r.fallback();
    published.push(r.request().postDataJSON());
    return r.fulfill({json:{id:'sent'+published.length}});
  });
  async function compose(text,files){
    await button('Chia sẻ ảnh').click();
    await page.locator('.tm-roll input').setInputFiles(files.map(name=>'apps/web/public/assets/catalog/'+name+'.webp'));
    await page.locator('dialog textarea').fill(text);
    await button('Đăng bài').click();
    await page.locator('.tm-dialog-composer').waitFor({state:'detached'});
  }
  const slotFull=process.argv.includes('--slot-storage-full');
  if(slotFull)await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    window.failSlots=true;
    IDBObjectStore.prototype.put=function(row,...rest){
      if(row.reserved&&window.failSlots)throw new DOMException('Full','QuotaExceededError');
      return put.call(this,row,...rest);
    };
  });
  const noSpace=process.argv.includes('--queue-storage-full');
  if(noSpace)await page.evaluate(()=>{
    const original=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(row,...rest){
      if(row.post?.body==='Bài thứ hai'&&!window.onceFull){
        window.onceFull=true;
        throw new DOMException('Full','QuotaExceededError');
      }
      return original.call(this,row,...rest);
    };
  });
  const first=page.waitForRequest(cancelIntent?'**/v1/media/upload-intent':'**/qa-upload/*');
  await compose('Bài đầu',triple?['hoi-an','thien-mu','ha-long','da-lat','hoi-an']:['hoi-an']);
  await first;
  if(restore){
    const deadline=Date.now()+8000;
    while(intents.length<3&&Date.now()<deadline)await page.waitForTimeout(40);
    assert.equal(intents.length,3);
    const operation=intents[0].targetId;
    const expected=Array.from({length:3},(_,index)=>keyFor(operation,index)).sort();
    if(closing||switching){
      await page.evaluate(async()=>{
        const {useWorkspace}=await import('/src/state/workspace.ts');
        const deadline=Date.now()+12000;
        while(!useWorkspace.getState().outbox[0]?.saved){
          if(Date.now()>deadline)throw new Error('Missing outbox checkpoint');
          await new Promise(resolve=>setTimeout(resolve,40));
        }
      });
      if(slotFull){
        await page.getByText('Giữ tab này mở',{exact:true}).waitFor();
        await page.evaluate(()=>{window.failSlots=false});
        late.resolve();
        await button('Bỏ khỏi hàng chờ').waitFor();
        await page.getByText('Giữ tab này mở',{exact:true}).waitFor({state:'detached'});
      }
      const actor=name=>page.evaluate(async uid=>{
        const {useSession}=await import('/src/lib/session.ts');
        const {useWorkspace}=await import('/src/state/workspace.ts');
        useWorkspace.getState().setActor(uid);
        useSession.setState(s=>({generation:s.generation+1,verified:true,user:{uid,getIdToken:async()=>uid+'-fixture'}}));
      },name);
      if(dismissClose){
        await button('Hủy gửi bài').click();
        await page.locator('.tm-outbox').waitFor({state:'detached'});
        // Isolate loss after a committed dismissal, not a killed transaction.
        await page.evaluate(async()=>{
          const {readDrafts}=await import('/src/state/postDrafts.ts');
          const deadline=Date.now()+4000;
          while((await readDrafts('local')).length){
            if(Date.now()>deadline)throw new Error('Dismissal did not commit');
          }
        });
        assert.deepEqual([puts,published,removed],[[],[],[]]);
      }
      if(switching&&!dismissClose){
        await actor('second');
        late.resolve();
        await page.waitForTimeout(500);
        assert.equal(await page.locator('.tm-outbox').count(),0);
        assert.deepEqual([puts,published,removed],[[],[],[]]);
        assert.deepEqual(await page.evaluate(async()=>{
          const {readDrafts,pendingRetirements}=await import('/src/state/postDrafts.ts');
          return [await readDrafts('local'),await readDrafts('second'),await pendingRetirements('second')];
        }),[[],[],[]]);
        await actor('local');
        await page.waitForTimeout(750);
        assert.deepEqual(removed.sort(),before?[]:expected);
        assert.equal(await page.locator('.tm-outbox').count(),0);
        assert.deepEqual([puts,published],[[],[]]);
        console.log('SWITCH',page.context().browser().browserType().name(),removed.length);
        return;
      }
      if(switching){
        await actor('second');
        late.resolve();
        await page.waitForTimeout(500);
        assert.deepEqual([puts,published,removed],[[],[],[]]);
      }
      const old=page;
      page=await old.context().newPage();
      await old.close();
      assert(old.isClosed());
      late.resolve();
      await page.route('**/v1/**',r=>{
        const path=new URL(r.request().url()).pathname;
        if(path.startsWith('/v1/media/')||r.request().method()!=='GET')return r.fallback();
        return r.fulfill({json:path==='/v1/account'?{profile:{displayName:'An',handle:'an',tastes:[]}}:{items:[],nextCursor:null}});
      });
      for(const [path,handle] of handlers)await page.route(path,handle);
      await page.goto('/community');
    }else{
      late.resolve();
      await button('Bỏ khỏi hàng chờ').waitFor();
      assert.deepEqual([puts,published,removed],[[],[],[]]);
      await page.reload({waitUntil:'domcontentloaded'});
    }
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      const {useWorkspace}=await import('/src/state/workspace.ts');
      useWorkspace.getState().setActor('local');
      useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
    });
    if(dismissClose){
      for(const hours of [0,1,3,4]){
        const drafts=await page.evaluate(async h=>{
          const {resumeCleanup}=await import('/src/state/postOutbox.ts');
          const {readDrafts}=await import('/src/state/postDrafts.ts');
          const now=Date.now;
          Date.now=()=>now()+h*3600000;
          try{
            await resumeCleanup();
            return (await readDrafts('local')).length;
          }finally{Date.now=now}
        },hours);
        assert.equal(drafts,0);
        assert.deepEqual(removed.sort(),before||hours<3?[]:expected);
      }
      assert.deepEqual([intents.length,puts,published],[3,[],[]]);
      assert.equal(await page.locator('.tm-outbox').count(),0);
      console.log('DISMISS CLOSE',page.context().browser().browserType().name(),removed.length);
      return;
    }
    await button('Tiếp tục').waitFor();
    const current=await page.evaluate(async()=>{
      const {useWorkspace}=await import('/src/state/workspace.ts');
      const [job]=useWorkspace.getState().outbox;
      return [job.post.files.length,job.post.operationId,job.done,job.reserved?.sort()??[]];
    });
    assert.deepEqual(current,[5,operation,0,before?[]:expected]);
    assert.deepEqual([puts,published,removed],[[],[],[]]);
    const engine=page.context().browser().browserType().name();
    if(resume){
      recovering=true;
      gate.resolve();
      await button('Tiếp tục').click();
      await button('Đóng thông báo').waitFor();
      const ids=Array.from({length:5},(_,i)=>keyFor(operation,i));
      assert.equal(published.length,1);
      assert.equal(published[0].operationId,operation);
      assert.deepEqual(published[0].mediaIds,ids);
      assert.deepEqual(puts.sort(),ids.sort());
      assert.deepEqual(removed,[]);
      assert.equal(intents.length,8);
    }else{
      await button('Bỏ khỏi hàng chờ').click();
      await page.locator('.tm-outbox').waitFor({state:'detached'});
      await page.waitForTimeout(500);
      assert.deepEqual(removed.sort(),before?[]:expected);
      assert.equal(intents.length,3);
      assert.deepEqual([puts,published],[[],[]]);
    }
    console.log('RESTORE intent',engine,'reserved',current[3].length,'removed',removed.length,'PUT',puts.length,'published',published.length);
    return;
  }
  await compose('Bài thứ hai',['thien-mu','ha-long','hoi-an','da-lat','thien-mu']);
  const queue=()=>page.evaluate(async()=>{
    const {useWorkspace}=await import('/src/state/workspace.ts');
    return useWorkspace.getState().outbox.map(({post,state,saved})=>[post.body,post.operationId,post.files.length,state,!!saved]);
  });
  if(cancelIntent){
    const cancelled=intents[0].targetId;
    const slots=triple?3:1;
    assert.equal(intents.length,slots);
    await button('Hủy gửi bài').click();
    gate.resolve();
    // A new post must be able to finish while the first response is delayed.
    await button('Đóng thông báo').waitFor();
    assert.equal(published.length,1);
    assert.equal(published[0].body,'Bài thứ hai');
    assert.equal(puts.length,5);
    assert(!puts.some(id=>id.startsWith(cancelled)));
    assert.equal(removed.length,0);
    const cleanup=before||unauthorized?null:page.waitForResponse(r=>r.url().endsWith('/media/'+keyFor(cancelled,0))&&r.request().method()==='DELETE');
    late.resolve();
    if(cleanup)await cleanup;
    await page.waitForTimeout(600);
    if(retryCleanup){
      assert(rejectedDelete);
      assert.equal(removed.length,slots-1);
      await page.evaluate(async()=>{
        const {resumeCleanup}=await import('/src/state/postOutbox.ts');
        await Promise.all([resumeCleanup(),resumeCleanup(),resumeCleanup()]);
      });
    }
    if(lateCommit){
      assert.equal(slots,1);
      assert(rejectedDelete);
      assert.deepEqual(removed,[]);
      const revisit=hours=>page.evaluate(async h=>{
        const now=Date.now;
        Date.now=()=>now()+h*3600000;
        try{
          const {resumeCleanup}=await import('/src/state/postOutbox.ts');
          await resumeCleanup();
        }finally{Date.now=now}
      },hours);
      await revisit(1);
      assert.deepEqual(removed,[]);
      await revisit(3);
      await revisit(4);
    }
    if(unauthorized)await page.evaluate(async()=>{
      const {resumeCleanup}=await import('/src/state/postOutbox.ts');
      const now=Date.now;
      Date.now=()=>now()+3*3600000;
      try{await resumeCleanup()}finally{Date.now=now}
    });
    console.log('LATE',page.context().browser().browserType().name(),'removed',removed.length,'published',published.length,'PUT',puts.length);
    assert.deepEqual(removed.sort(),before||unauthorized?[]:Array.from({length:slots},(_,index)=>keyFor(cancelled,index)).sort());
    assert.equal(puts.length,5);
    assert.equal(intents.length,slots+5);
    assert.equal(published.length,1);
    assert.deepEqual(await page.evaluate(async()=>{
      const {readDrafts,pendingRetirements}=await import('/src/state/postDrafts.ts');
      return [await readDrafts('local'),await pendingRetirements('local')];
    }),[[],[]]);
    return;
  }
  if(noSpace){
    const deadline=Date.now()+12000;
    while(Date.now()<deadline&&!await page.evaluate(()=>window.onceFull))await page.waitForTimeout(50);
    assert(await page.evaluate(()=>window.onceFull));
    await page.getByText('Giữ tab này mở',{exact:true}).waitFor();
    const waiting=await queue();
    assert.equal(waiting[1][3],'queued');
    assert.equal(waiting[1][4],false);
    assert.equal(intents.length,1);
    gate.resolve();
    const end=Date.now()+15000;
    while(Date.now()<end&&published.length<2)await page.waitForTimeout(50);
    assert.deepEqual(published.map(post=>post.operationId),waiting.map(job=>job[1]));
    assert.deepEqual(published.map(post=>post.mediaIds.length),[1,5]);
    await page.getByText('Giữ tab này mở',{exact:true}).waitFor({state:'detached'});
    assert.equal(intents.length,6);
    console.log('PASS storage warning, ordered in-memory recovery and six upload intents');
    return;
  }
  if(before)await page.waitForTimeout(2000);
  else {
    const deadline=Date.now()+12000;
    while(Date.now()<deadline&&!(await queue()).every(job=>job[4]))await page.waitForTimeout(50);
  }
  const live=await queue();
  assert.deepEqual(live.map(r=>r.slice(2)),[[1,'uploading',true],[5,'queued',!before]]);
  assert.equal(intents.length,1);
  assert.equal(published.length,0);
  page.once('dialog',d=>d.accept());
  await page.reload({waitUntil:'domcontentloaded'});
  gate.resolve();
  await page.evaluate(async()=>{
    const {useSession}=await import('/src/lib/session.ts');
    const {useWorkspace}=await import('/src/state/workspace.ts');
    useWorkspace.getState().setActor('local');
    useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
  });
  await button('Tiếp tục').waitFor();
  const restored=await queue();
  console.log('RESTORED',page.context().browser().browserType().name(),restored.map(r=>[r[0],r[2],r[3]]));
  assert.deepEqual(restored,live.slice(0,before?1:2).map(r=>[...r.slice(0,3),'paused',true]));
  assert.equal(intents.length,1);
  assert.equal(published.length,0);
  if(tabs){
    const prior=process.argv.includes('--before');
    const peer=await page.context().newPage();
    try{
      await peer.route('**/v1/**',r=>r.fulfill({json:{items:[],nextCursor:null}}));
      for(const [path,handle] of handlers)await peer.route(path,handle);
      await peer.goto('/community');
      await peer.evaluate(async()=>{
        const {useSession}=await import('/src/lib/session.ts');
        const {useWorkspace}=await import('/src/state/workspace.ts');
        useWorkspace.getState().setActor('local');
        useSession.setState({verified:true,user:{uid:'local',getIdToken:async()=>'local-fixture'}});
      });
      const peerButton=name=>peer.getByRole('button',{name,exact:true});
      const rows=()=>page.evaluate(async()=> (await (await import('/src/state/postDrafts.ts')).readDrafts('local')).length);
      const waitRows=async count=>{
        const deadline=Date.now()+5000;
        while(await rows()!==count&&Date.now()<deadline)await page.waitForTimeout(40);
        assert.equal(await rows(),count);
      };
      const engine=page.context().browser().browserType().name();
      const noLocks=process.argv.includes('--no-locks');
      if(noLocks)for(const tab of [page,peer]){
        await tab.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined})&&true);
      }
      await peerButton('Bỏ khỏi hàng chờ').click();
      await waitRows(1);
      await button('Tiếp tục').click();
      if(prior){
        const end=Date.now()+5000;
        while(!published.length&&Date.now()<end)await page.waitForTimeout(50);
        assert.equal(published.length,1);
        assert.equal(published[0].operationId,live[0][1]);
        console.log('REPRODUCED stale resume published discarded post',engine);
        return;
      }
      await page.locator('.tm-outbox').getByText(/5 ảnh ·/).waitFor();
      assert.equal(intents.length,1);
      assert.equal(published.length,0);
      if(noLocks){
        await peerButton('Tiếp tục').click();
        await peerButton('Đóng thông báo').waitFor();
        await waitRows(0);
        await button('Bỏ khỏi hàng chờ').click();
        await page.locator('.tm-outbox').waitFor({state:'detached'});
        assert.equal(published.length,1);
        assert.equal(intents.length,6);
        assert.deepEqual(removed,[live[0][1]+'-0']);
        console.log('PASS no Web Locks, stale retry and removal after completion',engine);
        return;
      }
      const held=Promise.withResolvers();
      await peer.route('**/qa-upload/*',async r=>{await held.promise;await r.fallback()});
      const started=peer.waitForRequest('**/qa-upload/*');
      await peerButton('Tiếp tục').click();
      await started;
      const busy=page.locator('.tm-outbox').getByText('Bài đang được xử lý ở tab khác');
      await button('Tiếp tục').click();
      await busy.waitFor();
      await button('Bỏ khỏi hàng chờ').click();
      await busy.waitFor();
      assert.deepEqual(removed,[live[0][1]+'-0']);
      held.resolve();
      await peerButton('Đóng thông báo').waitFor();
      await waitRows(0);
      await button('Thử lại').click();
      await page.locator('.tm-outbox').waitFor({state:'detached'});
      assert.equal(intents.length,6);
      assert.equal(published.length,1);
      assert.equal(published[0].operationId,live[1][1]);
      assert.deepEqual(removed,[live[0][1]+'-0']);
      console.log('PASS two tabs, stale discard, busy retry and cancel, stale success',engine);
      return;
    }finally{await peer.close()}
  }
  const outbox=page.locator('.tm-outbox');
  const engine=page.context().browser().browserType().name();
  await page.setViewportSize({width:320,height:740});
  await page.locator('.tm-feed .tm-photo-story img').first().evaluate(img=>img.decode());
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({path:'.local/mobile-review/'+engine+'-queue-'+(before?'before':'after')+'.png'});
  if(before)return;
  assert.match(await outbox.innerText(),/1 ảnh · [0-9]+:[0-9]+:[0-9]+/);
  assert(await outbox.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await button('Bỏ khỏi hàng chờ').click();
  await outbox.getByText(/5 ảnh ·/).waitFor();
  await button('Tiếp tục').click();
  await button('Đóng thông báo').waitFor();
  assert.deepEqual(removed,[live[0][1]+'-0']);
  assert.equal(intents.length,6);
  assert.equal(published.length,1);
  assert.equal(published[0].operationId,live[1][1]);
  assert.equal(published[0].body,'Bài thứ hai');
  assert.deepEqual(published[0].mediaIds,Array.from({length:5},(_,i)=>live[1][1]+'-'+i));
  const remaining=()=>page.evaluate(async()=> (await (await import('/src/state/postDrafts.ts')).readDrafts('local')).length);
  const deadline=Date.now()+5000;
  while(Date.now()<deadline&&await remaining())await page.waitForTimeout(50);
  assert.equal(await remaining(),0);
  console.log('PASS queued photos, pause, cancel first and resume second once');
}
