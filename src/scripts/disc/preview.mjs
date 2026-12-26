import {metrics as measureVisits} from './metrics.mjs';
import assert from 'node:assert/strict';
import {makePhotoPost,call} from '../m6-pilot.mjs';
import {itemRef} from '../../services/api/src/disc/outbox.ts';
import {drain} from '../../services/api/src/disc/worker.ts';
import {compact,sweep} from '../../services/api/src/disc/feedback.ts';

import {monitor} from './monitor.mjs';

export async function openPreview({db,p,reader,writer,story,model,report,login,shot,wait,metrics}){
  const smoke=process.argv.includes('--preview-smoke');
  const vision=process.env.TRIPMATE_DISC_VISION==='on';
  const work=()=>drain(db,{batch:12,model:vision?model:undefined});
  const operator=await login(3);
  const lake=await makePhotoPost(writer,{body:'🌄',files:[['m6-morning','Ảnh hồ Xuân Hương · Diane Selwyn']],placeIds:['da-lat']});
  const examples=process.env.TRIPMATE_DISC_EXAMPLES==='on'
    ?await (await import('./examples.mjs')).seedExamples({db,reader,writer}):null;
  await wait(600);
  const ready=await work();
  if(examples){
    ready.push(...await work());
    report.examples=await examples();
    if(smoke && vision){
      assert.equal(report.examples.portrait,'community_only');
      assert.equal(report.examples.cover,3);
      assert.equal(report.examples.ridge,'testing');
      assert.equal(report.examples.food,'testing');
    }
    if(smoke && !vision)assert.equal(metrics.length,0);
  }
  assert(ready.some(r=>r.result==='ready'));
  const supply=process.env.TRIPMATE_DISC_SUPPLY==='on';
  if(supply){
    const {fixtures,simulatedGuide}=await import('./supply-v2.mjs');
    const {id}=await call(writer,'/v1/guides',{...simulatedGuide,operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),distribute:true});
    await fixtures(db);await wait(600);await work();
    assert((await itemRef(db,'guide',id).get()).get('listed'));
    report.supply={prompts:54,guide:true};
  }
  const pages=[p,writer.tab,operator.tab];
  if(smoke)for(const tab of pages)await tab.setViewportSize({width:1280,height:800});
  for(const tab of pages.slice(1))tab.on('pageerror',e=>report.errors.push(e.name));
  const stop=[monitor(db,'discJobs',300,work,report.errors),
    monitor(db,'discFeedback',30000,()=>compact(db),report.errors)];
  const cleanup=setInterval(()=>sweep(db).catch(e=>report.errors.push(e.name)),3600000);
  try{
    await Promise.all(pages.map((tab,i)=>tab.goto(['/explore','/community','/settings/discovery-review'][i])));
    await operator.tab.locator('.tm-disc-review article').first().waitFor();
    await p.bringToFront();
    await p.locator(examples||supply?'.tm-moment[data-feed-id]':'[data-feed-id="'+story.id+'"]').first().waitFor({state:'attached',timeout:15000});
    if(smoke){
      await wait(750);
      if(examples && vision){
        const album=p.locator('.tm-moment[data-kind=post]').filter({hasText:'Biển sáng ở Bãi Sao'});
        const place=p.locator('[data-result="place-bai-sao"]');
        // The larger edition can put the album and its parent on different
        // pages. Use the real continuation button before checking both.
        for(let next=0;next<3 && (!await album.count() || !await place.count());next++){
          const more=p.getByRole('button',{name:'Xem thêm gợi ý',exact:true});
          if(!await more.isVisible())break;
          const n=await p.locator('.tm-moment').count();
          await more.click();
          await p.waitForFunction(before=>document.querySelectorAll('.tm-moment').length>before,n);
        }
        await album.waitFor({state:'attached',timeout:8000});
        await place.waitFor({state:'attached',timeout:8000});
        assert.equal(await place.locator('img').count(),0,'duplicate catalog image beside album');
        assert.match(await place.locator('a').first().getAttribute('href'),/^\/places\/bai-sao/);
        report.examples.duplicateRemoved=true;
      }
      await shot('reader');await shot('operator',operator.tab);
      if(process.env.TRIPMATE_DISC_PARALLEL==='on'){
        const probes=[];
        const url='/v1/discovery?limit=3&session=reader-switch';
        async function get(path){
          const response=await reader.tab.request.get(path,{headers:reader.headers});
          assert.equal(response.status(),200);
          assert.equal(response.headers()['cache-control'],'private, no-store');
          probes.push(response.headers()['x-tripmate-preview']??'first');
          return response.json();
        }
        const front=await get(url);
        assert(front.nextCursor);
        const next=await get(url+'&cursor='+front.nextCursor);
        assert.equal(new Set(probes).size,2);
        assert.equal(new Set([...front.items,...next.items].map(x=>x.kind+'_'+x.id)).size,6);
        report.readers={probes,distinct:6,private:true};
      }
      const ref=itemRef(db,'post',lake.id);
      await call(writer,'/v1/posts/'+lake.id,{operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),visibility:'public',baseRevision:0,
        body:'🌄 Sáng sớm trên hồ Xuân Hương, Đà Lạt.'},'PATCH');
      for(let n=0;n<40 && (await ref.get()).get('revision')!==1;n++)await wait(250);
      assert.equal((await ref.get()).get('revision'),1);
      assert(report.screens.every(s=>s.overflow===0));
      report.preview={pages:pages.map(tab=>new URL(tab.url()).pathname),vision,images:metrics.reduce((n,x)=>n+x.images,0),
        refreshed:true,initial:ready.map(x=>x.result)};
      assert.deepEqual(report.preview.pages,['/explore','/community','/settings/discovery-review']);
    }else{
      console.log('Đã mở Khám phá, Cộng đồng và duyệt bài. Đóng cả ba cửa sổ để dừng.');
      await Promise.all(pages.map(tab=>tab.isClosed()?null:tab.waitForEvent('close',{timeout:0})));
    }
    report.sessions=await measureVisits(db);
  }finally{stop.forEach(off=>off());clearInterval(cleanup)}
}
