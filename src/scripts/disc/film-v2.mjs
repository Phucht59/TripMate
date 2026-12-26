import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';

function installTrace(){
  window.steps=[];
  window.watchStep=(name,selector)=>{
    window.addEventListener('click',()=>{
      const start=performance.now();
      const row={name,animations:[],frames:[]};
      window.steps.push(row);
      const seen=new Set();
      let last=start;
      function frame(now){
        if(now<start){requestAnimationFrame(frame);return}
        const elapsed=Math.round(now-start);
        row.frames.push(Math.round(now-last));last=now;
        const node=document.querySelector(selector);
        if(row.appeared===undefined && node?.getClientRects().length){
          row.appeared=elapsed;
          requestAnimationFrame(paint=>row.paintBound=Math.round(paint-start));
        }
        for(const animation of document.getAnimations()){
          if(seen.has(animation))continue;
          seen.add(animation);
          const duration=animation.effect?.getComputedTiming().duration;
          if(Number.isFinite(duration) && duration>0)row.animations.push({at:elapsed,duration,
            type:animation.transitionProperty??animation.animationName??'WAAPI'});
        }
        if(elapsed<750 || (row.paintBound===undefined && elapsed<6500))requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    },{capture:true,once:true});
  };
}
export async function film({p,wait,report,shot,baseURL,dir}){
  const token=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await token).headers().authorization}};
  assert.equal((await call(reader,'/v1/account/discovery')).personalized,false);
  const storageState=await p.context().storageState({indexedDB:true});
  report.films=[];
  for(const [width,height,place,id,title,destination,time] of [
    [390,844,'ha-long','tren-vinh','Chèo kayak ở Hạ Long','Hạ Long','09:00'],
    [1440,900,'hoi-an','buoi-sang','Ăn cao lầu ở Hội An','Hội An','07:30'],
  ]){
    const trip=await call(reader,'/v1/trips',{operationId:randomBytes(10).toString('hex'),title:'Một ngày ở '+destination,destination,
      timezone:'Asia/Ho_Chi_Minh',startDate:'2030-12-26',endDate:'2030-12-27',savedPlaceIds:[]});
    const path='/v1/trips/'+trip.id;
    const viewport={width,height};
    const ctx=await p.context().browser().newContext({baseURL,ignoreHTTPSErrors:true,storageState,viewport,
      colorScheme:'light',locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',serviceWorkers:'block',
      recordVideo:{dir:'.local/d2-film-raw',size:viewport}});
    const tab=await ctx.newPage(),recording=tab.video();
    await tab.addInitScript(installTrace);
    tab.setDefaultTimeout(11000);
    tab.on('pageerror',e=>report.errors.push(e.name));
    const tap=async (name,node,selector)=>{
      await node.scrollIntoViewIfNeeded();await wait(250);
      await tab.evaluate(([name,selector])=>window.watchStep(name,selector),[name,selector]);
      await node.click();await tab.locator(selector).first().waitFor();await wait(940);
    };
    const button=name=>tab.getByRole('button',{name,exact:true});
    const log={width,height};report.films.push(log);
    try{
      await tab.goto('/explore');
      const menu=tab.locator('.tm-disc-options').first();
      await menu.waitFor();await wait(1200);
      await tap('menu',menu,'.tm-disc-actions');
      await tab.keyboard.press('Escape');await wait(650);
      const loaded=tab.waitForResponse(r=>r.url().includes('/v1/discovery?') && r.url().includes('round=1'));
      await button('Làm mới gợi ý').click();assert((await loaded).ok());
      await tab.locator('.tm-moment').first().waitFor();await wait(1250);
      const link=tab.locator('.tm-moment a[href="/places/'+place+'?note='+id+'"]');
      if(!await link.count())await button('Xem thêm gợi ý').click();
      await link.evaluate(a=>a.scrollIntoView({block:'center',behavior:'smooth'}));await wait(1600);
      const target='#note-'+id+'[data-match=true]';
      await tap('detail',link,target);
      const note=tab.locator(target);
      await wait(800);
      if(width===390){
        const trigger=note.locator('.tm-note-photo');
        const top=()=>note.locator('h3').evaluate(el=>el.getBoundingClientRect().top);
        await trigger.scrollIntoViewIfNeeded();await wait(400);
        const y=await top();
        await tap('album',trigger,'.tm-full-frame img');
        await button('Ảnh tiếp theo').last().click();await wait(1080);
        await tab.keyboard.press('Escape');await wait(1000);
        log.delta=Math.abs(y-await top());
        assert(log.delta<=4);
      }
      await tap('keep',note.getByRole('button',{name:'Giữ riêng',exact:true}),'dialog textarea');
      await tab.locator('dialog textarea').pressSequentially('Hỏi trước khi chốt lịch',{delay:45});
      await tap('save',button('Lưu riêng'),'a[href*="ideas=1"]');
      assert.equal((await call(reader,path)).activities.length,0);
      await tab.getByRole('link',{name:'Xem ý tưởng của tôi'}).click();
      const entry=tab.locator('.tm-personal-ideas article').filter({hasText:title});
      await entry.waitFor();await wait(1050);
      await tap('plan',entry.getByRole('button',{name:'Thêm vào chuyến đi'}),'dialog select');
      const form=tab.locator('dialog').last();
      await form.locator('select').first().selectOption(trip.id);
      await form.locator('[type=date]').fill('2030-12-26');
      await form.locator('[type=time]').fill(time);await wait(1000);
      await form.locator('button[type=submit]').click();
      await tab.waitForURL('**/trips/'+trip.id+'**');
      await tab.getByText(title,{exact:true}).filter({visible:true}).first().waitFor();await wait(1550);
      const plan=await call(reader,path);
      assert.equal(plan.activities.length,1);assert.equal(plan.activities[0].title,title);
      assert.equal(plan.activities[0].time,time);
      assert(!JSON.stringify(plan).includes('Hỏi trước khi chốt lịch'));
      log.steps=await tab.evaluate(()=>window.steps);
      console.log('film',width,log.steps.map(s=>[s.name,s.appeared,s.paintBound]));
      assert.equal(log.steps.length,width===390?6:5);
      assert(log.steps.every(row=>Number.isFinite(row.paintBound)));
      for(const [name,duration] of [['menu',180],['keep',160]]){
        const step=log.steps.find(s=>s.name===name);
        assert(step.animations.some(a=>a.type==='tm-lift-in' && Math.abs(a.duration-duration)<1),name);
      }
      log.activity={title,time};
    }catch(e){await shot('film-failure-'+width,tab);throw e}
    finally{await ctx.close();await recording.saveAs(dir+'journey-'+width+'.webm');await recording.delete()}
  }
  await p.setViewportSize({width:390,height:844});
  await p.bringToFront();
  await p.route('**/assets/catalog/vn-map.json',r=>r.abort(),{times:1});
  await p.goto('/explore');
  const by=name=>p.getByRole('button',{name,exact:true});
  await by('Địa điểm').click();
  await p.locator('.tm-location-link').first().waitFor();
  await by('Xem bản đồ').click();
  const retry=by('Tải lại bản đồ');
  await retry.waitFor();await shot('map-offline');
  const response=p.waitForResponse(r=>r.url().endsWith('vn-map.json'));
  await retry.click();assert((await response).ok());
  await p.locator('.tm-map-recovery').waitFor({state:'hidden'});
  await wait(550);await shot('map-restored');
  report.mapRecovery=true;
}
