import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {installMeter,measurePage} from '../m6-meter.mjs';
import {invalidate} from '../../services/api/src/disc/feed.ts';
import {drain} from '../../services/api/src/disc/worker.ts';
import {pilot} from '../m6-pilot.mjs';

export async function journey(ctx){
  const {p,stage,db,model,report,metrics,shot,wait,cdp}=ctx;
  if(stage==='d2-story')assert.equal(process.env.VITE_TRIPMATE_DISC_OPENING,'story');
  await p.bringToFront();
  report.baseCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  report.runLabel=stage;
  report.localChanges=!!execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim();
  if(stage==='d2-design-before'||stage==='d2-design-after')return (await import('./design-review.mjs')).review(ctx);
  if(stage==='d2-film')return (await import('./film-v2.mjs')).film(ctx);
  if(stage==='d2-search')return (await import('./search-v2.mjs')).search(ctx);
  if(stage==='d2-m12')return (await import('../m12-journey.mjs')).check(ctx);
  if(stage==='d2-viewport')return (await import('./viewport-v2.mjs')).viewport(ctx);
  if(stage==='d2-extended')return (await import('./viewport-v2.mjs')).extended(ctx);
  if(stage==='d2-operations')return (await import('./operations-v2.mjs')).operations(ctx);
  if(stage==='d2-budget')return (await import('./budget-v2.mjs')).budget(ctx);
  if(stage==='d2-mobile')return (await import('./viewport-v2.mjs')).mobile(ctx);
  if(stage==='d2-supply')return (await import('./supply-v2.mjs')).supply(ctx);
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'no-preference'});
  if(stage==='d2-editor')return (await import('./editor-qa.mjs')).testEditor(ctx);
  if(stage==='d2-route')return (await import('./route-v2.mjs')).route(ctx);
  if(stage==='d2-bench'){
    const {story}=await pilot(ctx);
    await p.bringToFront();
    await wait(600);
    report.ingest=await drain(db,{batch:12,model});
    const meter=installMeter(),count=metrics.length;
    report.runs=[];
    try{
      for(const width of [390,1440]){
        await p.setViewportSize({width,height:width===390?844:900});
        for(let i=0;i<10;i++)for(const pass of ['cold','warm']){
          if(pass==='cold'){invalidate(db);await cdp.send('Network.clearBrowserCache')}
          const sdk=meter.start(),start=Date.now();
          await p.goto('/explore');
          await p.locator('.tm-moment').first().waitFor({timeout:15000});
          const grid=Date.now()-start;
          await wait(850);meter.end();
          const data=await p.evaluate(()=>{
            const rows=performance.getEntriesByType('resource');
            const disc=rows.filter(e=>new URL(e.name).pathname==='/v1/discovery');
            const img=rows.filter(e=>e.initiatorType==='img'||e.name.includes('/media/'));
            return {apiMs:disc.map(e=>Math.round(e.duration)),firstImage:Math.round(Math.min(...img.map(e=>e.responseEnd))),
              imageTransfer:img.reduce((sum,e)=>sum+e.transferSize,0)};
          });
          report.runs.push({width,i,pass,grid,sdk,...data,...await measurePage(p),
            storyPresent:!!await p.locator('[data-feed-id="'+story.id+'"]').count()});
          if(i===0 && pass==='cold')await shot('pilot-'+width);
          const link=p.locator('.tm-moment a[href^="/places/"]').first();
          const at=Date.now();await link.click();await p.locator('.tm-place-index').waitFor();
          report.runs.at(-1).detail=Date.now()-at;
        }
      }
      report.inferences=metrics.length-count;
      assert.equal(report.inferences,0);
    }finally{meter.close()}
    return;
  }
  if(stage!=='d2-album'){
    report.grid=[];
    for(const width of [320,390,1440]){
      await cdp.send('Network.clearBrowserCache');
      await p.setViewportSize({width,height:width===320?700:width===390?844:900});
      await p.goto('/explore');await p.locator('.tm-moment').first().waitFor({timeout:15000});
      await wait(700);await shot('explore-'+width);
      const layout=await p.locator('.tm-moment').evaluateAll(cards=>cards.filter(el=>{
        const r=el.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight-(innerWidth<768?70:0);
      }).map(el=>el.dataset.result));
      report.grid.push({width,layout,...await measurePage(p),items:await p.locator('.tm-moment a[href]').evaluateAll(links=>links.map(a=>a.getAttribute('href')))});
    }
  }
  if(stage==='d2-grid'||stage==='d2-story'){
    const grid=p.locator('.tm-moment');
    const links=()=>grid.evaluateAll(els=>els.map(el=>el.querySelector('a').getAttribute('href')));
    const first=await links();assert.equal(first.length,20);
    await p.getByRole('button',{name:'Xem thêm gợi ý'}).click();
    await p.waitForFunction(()=>document.querySelectorAll('.tm-moment').length>20);
    const all=await links();
    report.ideas=all;
    assert.equal(new Set(all).size,37);
    const food=p.locator('a[href="/places/hoi-an?note=buoi-sang"]');
    const src=await food.locator('img').getAttribute('src');
    assert.match(src,/cao-lau/);
    await food.click();
    await p.locator('#note-buoi-sang[data-match=true]').waitFor();
    await wait(550);await shot('breakfast');await p.goBack();
    await food.waitFor();await wait(600);
    report.focus=await food.evaluate(a=>document.activeElement===a);
    await p.getByRole('button',{name:'Làm mới gợi ý'}).click();
    await p.waitForFunction(()=>document.querySelectorAll('.tm-moment').length===20);
    const refreshed=await links();report.freshVsFirst=refreshed.filter(x=>!first.includes(x)).length;
    report.freshVsServed=refreshed.filter(x=>!all.includes(x)).length;
    assert.equal(report.freshVsServed,0);
    await p.getByText(/Bạn đã xem hết gợi ý mới/i).first().waitFor({timeout:4000});
    return;
  }
  report.album=[];
  await p.setViewportSize({width:390,height:844});
  const note=p.locator('#note-tren-vinh'),trigger=note.locator('.tm-note-photo').first();
  const frame=p.locator('.tm-full-frame img');
  const read=()=>note.evaluate(n=>({id:n.id,y:n.querySelector('h3').getBoundingClientRect().top,
    sticky:document.querySelector('.tm-place-index').getBoundingClientRect().height,
    scroll:scrollY,focus:document.activeElement?.className,restored:document.activeElement===n.querySelector('.tm-note-photo'),
    top:document.querySelector('.tm-photo-launch')?.getBoundingClientRect().height}));
  for(const mode of ['Escape','Back','button'])for(const moved of [false,true]){
    await p.emulateMedia({reducedMotion:mode==='button'?'reduce':'no-preference'});
    if(!moved)await cdp.send('Network.clearBrowserCache');
    await p.goto('/places/ha-long?note=tren-vinh');
    await note.waitFor();await wait(650);
    await p.locator('.tm-place-index button').first().click();
    await p.locator('.tm-chapter-links button').filter({hasText:'Ăn & chơi'}).click();
    await wait(700);
    const before=await read();
    if(mode==='Escape'&&!moved)await shot('kayak');
    await trigger.click();await frame.waitFor();await wait(300);
    const caption=await p.locator('.tm-album-footer strong').innerText();
    assert.match(caption,/2\s*\/\s*4.*Vách đá nhìn từ thuyền kayak/);
    if(moved){await p.keyboard.press('ArrowRight');await wait(350);assert.match(await p.locator('.tm-album-footer strong').innerText(),/3\s*\/\s*4/)}
    if(mode==='Escape')await p.keyboard.press(mode);
    else if(mode==='Back')await p.goBack();
    else await p.locator('.tm-place-lightbox button[aria-label^="Đóng"]').first().click();
    await frame.waitFor({state:'hidden'});await wait(360);
    const after=await read();await wait(650);
    const late=await read();
    report.album.push({mode,moved,before,after,late,delta:Math.max(Math.abs(after.y-before.y),Math.abs(late.y-before.y))});
    if(mode==='Escape'&&!moved)await shot('return');
  }
  assert(report.album.every(r=>r.delta<=4&&r.late.restored),'Kayak return shifts or loses focus');
}
