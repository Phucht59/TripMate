import { generateKeyPairSync } from 'node:crypto';
import assert from 'node:assert/strict';

export async function memoryEdits({actor,other,trip,id,db}) {
  const prior=process.argv.includes('--prior');
  const multiple=process.argv.includes('--selection');
  const count=multiple?3:1;
  const lost=multiple&&process.argv.includes('--lost-photo');
  const late=process.argv.includes('--late-memory');
  const indices=[];
  let delayed;
  const context=actor.page.context(), editor=await context.newPage(), second=await context.newPage();
  const pages=[editor,second];
  const address='/'+trip+'/memories';
  const edit=p=>p.getByRole('button',{name:'Thêm ảnh hoặc ghi chú',exact:true}).first();
  const save=p=>p.locator('dialog').getByRole('button',{name:'Lưu kỷ niệm',exact:true});
  const note=p=>p.locator('dialog textarea');
  const photo='apps/web/public/assets/catalog/hoi-an-evening.webp';
  const list=async()=> (await actor.call('memories?tripId='+id)).items[0];
  const resource='memories/'+(await list()).id;
  let uploads=0,requests=0,writes=0;
  const storage=new Map(), original=globalThis.fetch;
  globalThis.fetch=async(input,options)=>{
    const url=new URL(String(input));
    if(url.hostname!=='storage.example.test')return original(input,options);
    if(options.method==='POST')return Response.json({url:'/object/upload/sign/test?token=synthetic'});
    if(options.method==='DELETE'){
      assert.equal(url.pathname,'/functions/v1/tripmate-media');
      const name=options.headers['x-tm-id']+'.webp';
      if(!storage.delete(name))assert.equal(delayed?.name,name);
      return new Response(null,{status:204});
    }
    const file=storage.get(url.pathname.split('/').pop());
    return file?new Response(file,{headers:{'content-type':'image/webp'}}):new Response(null,{status:404});
  };
  const put=async route=>{
    const req=route.request();
    assert.equal(req.method(),'PUT');
    const name=new URL(req.url()).pathname.split('/').pop();
    uploads++;
    if(late&&uploads===count+1){
      delayed={name,bytes:req.postDataBuffer()};
      return route.abort();
    }
    storage.set(name,req.postDataBuffer());
    if(lost&&uploads===2)return route.abort();
    await route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},body:''});
  };
  await context.route('https://storage.example.test/**',put);
  try{
    for(const p of pages){
      p.setDefaultTimeout(15000);
      p.on('request',r=>{if(r.url().endsWith('/media/upload-intent')){requests++;indices.push(r.postDataJSON().index)}});
      await p.goto(address);
      await edit(p).click();
    }
    await note(second).fill('Hẹn gặp ở bến đò');
    await note(editor).fill('Đi bộ lúc 6 giờ');
    const picker=editor.locator('dialog input[type=file]');
    if(multiple){
      await picker.setInputFiles([photo,'apps/web/public/assets/catalog/hoi-an.webp']);
      await picker.setInputFiles(['apps/web/public/assets/catalog/da-lat.webp','apps/web/public/assets/catalog/ha-long.webp']);
      await editor.locator('.tm-memory-selection button').nth(1).click();
      assert.equal(await editor.locator('.tm-memory-selection img').count(),3);
    }else await picker.setInputFiles(photo);
    await editor.route('**/v1/'+resource,async route=>{
      if(route.request().method()!=='PUT')return route.fallback();
      if(++writes!==1)return route.fallback();
      await actor.call(resource,route.request().postDataJSON(),'PUT');
      await route.abort();
    });
    if(!prior){
      await editor.locator('.tm-memory-selection img').first().evaluate(img=>img.decode());
      assert(!await editor.locator('dialog input[type=file]').isVisible());
      await editor.screenshot({path:'.local/launch/memory-selection.png'});
    }
    await save(editor).click();
    await editor.locator('dialog [role=alert]').waitFor();
    if(lost){
      assert.equal(writes,0);
      assert.equal(uploads,2);
      assert.equal((await list()).mediaIds.length,0);
      assert.equal(await editor.locator('.tm-memory-selection img').count(),count);
      const lostWrite=editor.waitForEvent('requestfailed',{predicate:r=>r.method()==='PUT'&&r.url().endsWith(resource)});
      await save(editor).click();
      await lostWrite;
      await editor.locator('dialog [role=alert]').waitFor();
    }
    const initial=await list();
    assert.equal(initial.mediaIds.length,count);
    if(multiple)assert.deepEqual(initial.mediaIds,[...storage.keys()].map(name=>name.replace(/\.webp$/,'')));
    await save(editor).click();
    await note(editor).waitFor({state:'detached'});
    const after=await list();
    console.log('memory retry',{requests,uploads,writes,samePhoto:initial.mediaIds[0]===after.mediaIds[0]});
    if(!prior){
      assert.equal(uploads,count);assert.equal(requests,multiple&&process.argv.includes('--prior-slots')?6:count+Number(lost));
      if(multiple)assert.deepEqual(indices,process.argv.includes('--prior-slots')?[0,0,1,0,1,2]:lost?[0,1,1,2]:[0,1,2]);
      assert.equal(writes,2);
      assert.deepEqual(after,initial);
      await other.call(resource,undefined,'GET',404);
    }
    await save(second).click();
    if(prior)await note(second).waitFor({state:'detached'});
    else await second.locator('dialog [role=alert]').waitFor();
    const stale=await list();
    console.log('memory concurrent',stale.mediaIds.length,stale.note===initial.note);
    await second.screenshot({path:'.local/launch/memory-edit-'+(prior?'before':'after')+'.png'});
    if(!prior){
      assert.deepEqual(stale,initial);
      assert.equal(await note(second).inputValue(),'Hẹn gặp ở bến đò');
      await second.getByRole('button',{name:'Xem bản mới',exact:true}).click();
      await second.locator('dialog').getByText(initial.note,{exact:true}).waitFor();
      await second.screenshot({path:'.local/launch/memory-compare.png'});
      await second.getByRole('button',{name:'Giữ nháp của tôi',exact:true}).click();
      assert.equal(await note(second).inputValue(),'Hẹn gặp ở bến đò');
      await save(second).click();
      await note(second).waitFor({state:'detached'});
      const merged=await list();
      assert.deepEqual(merged.mediaIds,initial.mediaIds);
      assert.equal(merged.note,'Hẹn gặp ở bến đò');
      assert.equal(merged.revision,initial.revision+1);
      await actor.call(resource,{note:initial.note,mediaIds:[],baseRevision:1},'PUT',409);
      // Abandon a second upload before the save reached the server.
      await edit(second).click();
      const remove=second.waitForResponse(res=>res.request().method()==='DELETE' && res.url().includes('/v1/media/'));
      await second.route('**/v1/'+resource,route=>route.request().method()==='PUT'?route.abort():route.fallback());
      await second.locator('dialog input[type=file]').setInputFiles('apps/web/public/assets/catalog/ha-long.webp');
      await save(second).click();
      await second.locator('dialog [role=alert]').waitFor();
      await second.keyboard.press('Escape');
      // The local unsigned storage stub refuses DELETE. Verify that this
      // 503 remains recoverable via a simulated signed provider on reconnect.
      assert.equal((await remove).status(),503);
      const retry=second.waitForResponse(res=>res.request().method()==='DELETE' && res.url().includes('/v1/media/'));
      const fixture=generateKeyPairSync('ed25519').privateKey;
      process.env.TRIPMATE_MEDIA_SIGNING_KEY=fixture.export({format:'der',type:'pkcs8'}).toString('base64');
      await second.evaluate(()=>window.dispatchEvent(new Event('online')));
      const removed=await retry;
      assert.equal(removed.status(),200);
      assert.equal(storage.size,count);
      assert(!removed.url().endsWith('/'+merged.mediaIds[0]));
      assert.deepEqual(await list(),merged);
      console.log('PASS cancelled memory upload retired, earlier photo intact');
      if(process.argv.includes('--reuse-slot')){
        // Switch the stub back to its unsigned read path. Production uses
        // the same object name whichever adapter method creates a ticket.
        delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
        await second.unroute('**/v1/'+resource);
        const previous=indices.at(-1);
        assert.equal(previous,count);
        const offset=indices.length;
        await edit(second).click();
        await second.locator('dialog input[type=file]').setInputFiles('apps/web/public/assets/catalog/thien-mu.webp');
        await save(second).click();
        await note(second).waitFor({state:'detached'});
        const updated=await list();
        assert.equal(updated.mediaIds.length,count+1);
        assert.deepEqual(updated.mediaIds.slice(0,count),merged.mediaIds);
        const replacement=updated.mediaIds.at(-1);
        assert(!removed.url().endsWith('/'+replacement));
        assert.equal(storage.size,count+1);
        assert.deepEqual(indices.slice(offset),Array.from({length:count+1},(_,i)=>i));
        assert(storage.has(replacement+'.webp'));
        assert.equal(updated.revision,merged.revision+1);
        console.log('PASS reclaimed cancelled memory slot with fresh key',previous);
        if(late){
          const oldId=new URL(removed.url()).pathname.split('/').at(-1);
          assert.match(oldId,/^[0-9a-f]{32}$/);
          assert(delayed);
          assert.equal(delayed.name,oldId+'.webp');
          assert(!storage.has(delayed.name));
          storage.set(delayed.name,delayed.bytes);
          // Age just the synthetic cancelled slot and this page's clock.
          const past=Date.now()-3*3600000;
          await db.doc('beta2Media/'+oldId).update({createdAt:past,lastIntentAt:past,removedAt:past+1000});
          process.env.TRIPMATE_MEDIA_SIGNING_KEY=fixture.export({format:'der',type:'pkcs8'}).toString('base64');
          const sweep=second.waitForResponse(res=>res.request().method()==='DELETE'&&res.url()===removed.url(),{timeout:5000});
          await second.evaluate(()=>{
            const now=Date.now;
            Date.now=()=>now()+3*3600000;
            window.restoreTime=()=>{Date.now=now};
            window.dispatchEvent(new Event('online'));
          });
          try{assert.equal((await sweep).status(),200)}
          finally{await second.evaluate(()=>window.restoreTime())}
          assert(!storage.has(oldId+'.webp'));
          assert(storage.has(replacement+'.webp'));
          assert.equal(storage.size,count+1);
          assert.deepEqual(await list(),updated);
          console.log('PASS delayed upload removed without touching the replacement');
        }
      }
      console.log('PASS memory private retry, stale draft and retained photo');
    }
  } finally {
    delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
    for(const p of pages)await p.close();
    await context.unroute('https://storage.example.test/**',put);
    globalThis.fetch=original;
  }
}
