import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

function observeTimers(){
  const timers=new Map(), counters={added:0,removed:0,active:0};
  for(const key of ['setTimeout','setInterval']){
    const original=window[key];
    window[key]=function(callback,ms,...args){
      if(typeof callback!=='function')return original(callback,ms,...args);
      const id=original(function(...params){
        if(key==='setTimeout')timers.delete(id);
        return callback.apply(this,params);
      },ms,...args);
      timers.set(id,key);
      return id;
    };
  }
  for(const key of ['clearTimeout','clearInterval']){
    const original=window[key];
    window[key]=function(id){timers.delete(id);return original(id)};
  }
  for(const target of [window,document]){
    const add=target.addEventListener.bind(target),remove=target.removeEventListener.bind(target);
    target.addEventListener=(type,...args)=>{counters.added++;return add(type,...args)};
    target.removeEventListener=(type,...args)=>{counters.removed++;return remove(type,...args)};
  }
  window.qatimers=()=>({timers:timers.size,intervals:[...timers.values()].filter(v=>v==='setInterval').length,
    added:counters.added,removed:counters.removed,subscribed:window.qaStore?.added,unsubscribed:window.qaStore?.removed,
    subscriptions:window.qaStore?.added-window.qaStore?.removed});
}

const button='Chuẩn bị · Hành lý và đặt chỗ';
export async function run({p,login,shot,dir,wait,record,f}){
  const member=(await login(1)).tab;
  const task='Nhắc riêng mang bình nước';
  for(const [tab,role] of [[p,'owner'],[member,'companion']]){
    const events=[],inflight=new Set();
    let requests=0,peak=0;
    const file=dir+'/'+role+'.json';
    const flush=()=>writeFile(file,JSON.stringify(events,null,1));
    tab.on('request',req=>{
      if(new URL(req.url()).pathname.startsWith('/v1/')){
        inflight.add(req);requests++;peak=Math.max(peak,inflight.size);
      }
    });
    for(const name of ['requestfailed','requestfinished'])tab.on(name,req=>inflight.delete(req));
    const cdp=await tab.context().newCDPSession(tab);
    await cdp.send('Performance.enable');
    await tab.addInitScript(observeTimers);
    await tab.setViewportSize({width:1440,height:900});
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
    const instant=new Date(today+'T20:00:00+07:00');
    await tab.clock.setFixedTime(instant);
    const rail=tab.locator('.tm-today-rail:visible');
    const btn=name=>tab.getByRole('button',{name,exact:true});
    const prep=tab.getByRole('button',{name:new RegExp('^'+button)});
    const choose=async title=>{
      const trigger=tab.locator('.tm-today-header summary').first();
      await trigger.waitFor();
      if((await trigger.innerText()).includes(title))return;
      await trigger.click();
      const target=title==='Từ Đà Lạt' && role==='companion'?/Từ Đà Lạt.*Bạn đồng hành/:title;
      await tab.locator('.tm-today-option').filter({hasText:target}).click();
      await tab.locator('.tm-local-time').waitFor();
      await prep.first().waitFor();
    };
    const settle=async()=>{
      await tab.waitForTimeout(80);
      for(let i=0;i<120 && inflight.size;i++)await tab.waitForTimeout(40);
    };
    const sample=async(step,full=false)=>{
      await prep.first().waitFor();
      await settle();
      const count=await prep.count();
      const {nodes}=await cdp.send('Accessibility.getFullAXTree');
      const ax=nodes.filter(n=>n.role?.value==='button' && n.name?.value?.startsWith(button)).length;
      const row={step,count,ax,requests,peak,inflight:inflight.size,...await tab.evaluate(()=>window.qatimers())};
      if(full){
        await cdp.send('HeapProfiler.collectGarbage');
        const {metrics}=await cdp.send('Performance.getMetrics');
        row.listeners=metrics.find(m=>m.name==='JSEventListeners')?.value;
        row.height=await rail.evaluate(el=>el.offsetHeight);
      }
      events.push(row);peak=0;
      assert.equal(count,1,step+' DOM');
      assert.equal(ax,1,step+' AX');
      assert.ok(row.subscriptions>0,step+' subscriptions');
      assert.equal(row.inflight,0,step+' requests');
      if(full)await flush();
    };
    const go=async()=>{
      await tab.goto('/today');
      await choose('Hai điểm bên hồ');
      await tab.locator('.tm-today-history').waitFor();
      await prep.first().waitFor();
    };
    const reload=async()=>{
      const done=tab.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips/'+f.todayId);
      await btn('Tải lại lịch').click();await done;
      await btn('Tải lại lịch').waitFor();
    };
    const openDialog=async()=>{
      await prep.click();
      const dialog=tab.getByRole('dialog');
      await dialog.first().waitFor();assert.equal(await dialog.count(),1);
      await tab.keyboard.press('Escape');await dialog.first().waitFor({state:'hidden'});
    };
    try{
      await go();
      await sample('entry',true);
      assert.ok((await tab.locator('main').innerText()).includes('Đã qua giờ'));
      assert.equal(await tab.getByText(task,{exact:true}).count(),0);
      for(let i=0;i<10;i++){
        await reload();await sample('reload-'+i,true);
        for(const name of ['Mấy giờ nên đi?','Nếu trời mưa','Thay đổi trong lịch hôm nay']){
          const summary=tab.locator('summary').filter({hasText:name});
          await summary.click();await sample(name+'-'+i);await summary.click();
        }
        await reload();
        await tab.locator('a[href="/notifications"]:visible').first().click();
        await btn('Tất cả').click();await btn('Lịch trình').click();
        await tab.keyboard.press('Escape');await tab.waitForURL('**/today');
        await sample('notices-'+i);
        await openDialog();
        await choose('Từ Đà Lạt');await sample('other-trip-'+i);
        await choose('Hai điểm bên hồ');await sample('return-'+i);
        await (role==='owner'?member:p).bringToFront();await wait(55);await tab.bringToFront();
        // Align just before a minute, then let the real scheduled timeout advance the view.
        await tab.clock.setFixedTime(new Date(+instant+(i+1)*60000-900));
        await tab.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
        await tab.clock.setFixedTime(new Date(+instant+(i+1)*60000));
        await tab.locator('.tm-local-time').filter({hasText:'20:'+String(i+1).padStart(2,'0')}).waitFor({timeout:4000});
        await sample('minute-'+i);
        await tab.clock.setFixedTime(new Date(+instant+12*3600000));
        await tab.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
        await sample('day-'+i);
        await tab.clock.setFixedTime(instant);
        await tab.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
        await tab.locator('.tm-today-history').waitFor();await sample('cycle-'+i,true);
      }
      const stable=events.filter(e=>e.step.startsWith('cycle-'));
      for(const key of ['height','listeners','timers','intervals','subscriptions']){
        const vals=stable.map(e=>e[key]);
        assert.ok(!vals.slice(1).every((n,i)=>n>vals[i]),key+' growing '+vals);
        assert.ok(vals.at(-1)<=vals[0]+(key==='listeners'?10:key==='timers'?4:0),key+' drift '+vals);
      }
      await shot(tab,role+'-1440');
      // Let the old request finish only after changing trips.
      let release,received;
      const barrier=new Promise(r=>release=r),seen=new Promise(r=>received=r);
      await tab.route('**/v1/trips/'+f.todayId,async r=>{
        const response=await r.fetch();received();await barrier;
        await r.fulfill({response}).catch(()=>{});
      },{times:1});
      await btn('Tải lại lịch').click();await seen;
      await choose('Từ Đà Lạt');release();await sample('late');
      assert.equal(await tab.locator('.tm-today-history').count(),0);
      await choose('Hai điểm bên hồ');await sample('late-return');
      if(role==='owner'){
        await tab.getByRole('textbox',{name:'Việc cần nhớ'}).fill(task);
        await btn('Thêm việc').click();
        const reminder=tab.getByRole('checkbox',{name:task});
        await reminder.click();await settle();
        await tab.locator('.tm-reminders input:checked').waitFor();
        await reload();await settle();assert.ok(await reminder.isChecked());
      }else assert.equal(await tab.getByText(task,{exact:true}).count(),0);
      await tab.setViewportSize({width:390,height:844});
      await sample('mobile');await openDialog();
      await rail.scrollIntoViewIfNeeded();await shot(tab,role+'-390');
      for(const dest of ['members','expenses','memories']){
        await rail.locator('a[href$="/'+dest+'"]').click();
        await tab.waitForURL('**/'+dest);await tab.goBack();await tab.locator('.tm-today-history').waitFor();await sample('back-'+dest);
      }
      await record({id:'TM-076/077',role,checks:events.length,cycles:stable,dialogs:11,late:true,privateReminder:true,links:3});
    }catch(e){
      await record({role,step:events.at(-1)?.step,error:String(e).slice(0,310)});
      await shot(tab,'failure');throw e;
    }finally{await flush()}
  }
}
