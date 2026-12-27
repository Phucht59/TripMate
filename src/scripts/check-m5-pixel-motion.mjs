// Only called in the isolated QA AVD, after sign-in and the Gboard check.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function measureInteractions({p,f,baseURL,record,log,wait,touch,button,search}){
  const trials=record.trials=[];
  const locate=s=>p.locator(s).first();
  const escape=()=>p.keyboard.press('Escape');
  const visit=async(path,ready)=>{
    log('load '+path.split('/')[1]);
    await p.goto(baseURL+path);
    await locate(ready).waitFor();
    await wait(650);
  };
  async function sample(name,act,verify){
    log(name);
    await p.evaluate(()=>{
      const start=performance.now();
      const data={reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
        frames:[],events:[],entries:[]};
      const t=n=>Math.round(n*10)/10;
      const stats=[];
      for(const kind of ['event','longtask','long-animation-frame']){
        if(!PerformanceObserver.supportedEntryTypes.includes(kind))continue;
        const observer=new PerformanceObserver(list=>{
          for(const e of list.getEntries()){
            if(e.startTime>=start)data.entries.push([kind,e.name,t(e.startTime-start),t(e.duration),t((e.processingEnd??0)-(e.processingStart??0))]);
          }
        });
        observer.observe({type:kind,durationThreshold:16});stats.push(observer);
      }
      const types=['pointerdown','click','keydown','change','input','transitionrun','transitioncancel','transitionend','animationstart','animationend','animationcancel'];
      const event=e=>data.events.push([e.type,t(performance.now()-start),e.propertyName||e.animationName||'',t((e.elapsedTime||0)*1000)]);
      for(const type of types)document.addEventListener(type,event,true);
      let frame;
      function draw(n){
        data.frames.push(t(n-start));
        frame=requestAnimationFrame(draw);
      }
      frame=requestAnimationFrame(draw);
      window.finishSample=()=>{
        cancelAnimationFrame(frame);
        for(const type of types)document.removeEventListener(type,event,true);
        for(const o of stats)o.disconnect();
        return data;
      };
    });
    await wait(120);
    await act();
    await wait(850);
    const data=await p.evaluate(()=>window.finishSample());
    assert(data.frames.length>=3,name);
    trials.push({name,...data});
    await verify();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,name);
  }
  async function tap(name,target,verify){
    log('target '+name);
    await target.waitFor();
    await target.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(300);
    assert(await target.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),name+' occluded');
    await sample(name,()=>touch(target),verify);
  }
  const place=locate('.tm-moment[data-kind=place] button.tm-save-action[aria-disabled=false]');
  await place.waitFor();
  const pressed=el=>el.getAttribute('aria-pressed');
  async function toggle(name,el){
    const was=await pressed(el);
    assert(['true','false'].includes(was));
    await tap(name,el,async()=>{
      assert.equal(await pressed(el),String(was==='false'));
      assert.notEqual(await el.getAttribute('aria-busy'),'true');
    });
  }
  await toggle('save',place);
  await toggle('unsave',place);
  await sample('search',()=>search.fill('hoi an'),()=>p.locator('.tm-moment[data-kind=place]').filter({hasText:'Hội An'}).first().waitFor());
  await escape();
  log('seed local story');
  const {getFirebaseAdmin,usesFirebaseEmulators}=await import('../services/api/lib/firebase-admin.mjs');
  assert(usesFirebaseEmulators());
  const {auth,db}=getFirebaseAdmin();
  const {uid}=await auth.getUserByEmail(f.accounts[0]);
  const {bytes,sha256}=(await db.doc('beta2Media/demo-hoi-an-photo').get()).data();
  const operationId=crypto.randomUUID().replaceAll('-','').slice(0,20);
  const photoId='m1-story-photo';
  await db.doc('beta2Media/'+photoId).create({uid,scope:'post',bytes,sha256,targetId:operationId});
  const feed=p.waitForRequest(r=>r.url().startsWith(baseURL+'/v1/trips')&&!!r.headers().authorization);
  await visit('/trips','.tm-trip-hub-card');
  const headers={authorization:(await feed).headers().authorization};
  const post=await p.request.post(baseURL+'/v1/stories',{ignoreHTTPSErrors:true,headers,
    data:{operationId,photoId,caption:'Phố cổ Hội An lúc lên đèn'}});
  assert.equal(post.status(),200);
  await visit('/community','.tm-story-chip');
  const tab=n=>p.locator('.tm-community-header .tm-page-tabs button').nth(n);
  for(const reduced of [false,true]){
    await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
    for(const i of [2,0]){
      await tap((reduced?'reduce-':'')+(i?'groups':'feed'),tab(i),async()=>{
        assert.equal(await pressed(tab(i)),'true');
        await locate(i?'.tm-group-boards':'.tm-feed-entry').waitFor();
      });
    }
  }
  await p.emulateMedia({reducedMotion:null});
  const chip=locate('.tm-story-chip'),story=locate('.tm-story-viewer');
  await tap('story',chip,()=>story.getByText('Phố cổ Hội An lúc lên đèn',{exact:true}).waitFor());
  await sample('dismiss-story',escape,()=>story.waitFor({state:'hidden'}));
  const like=locate('.tm-feed-entry .tm-heart');
  await toggle('heart',like);
  await toggle('unheart',like);
  const dialog=locate('.tm-dialog-post-detail[open]');
  await tap('discussion',locate('.tm-feed-entry a.tm-post-action-icon'),()=>dialog.waitFor());
  await sample('dismiss-discussion',escape,()=>dialog.waitFor({state:'hidden'}));
  const picker=locate('.tm-audience-picker summary');
  await tap('compose',button('Chia sẻ ảnh'),()=>picker.waitFor());
  await tap('audience',picker,()=>button('Chỉ mình tôi').waitFor());
  await tap('choose-private',button('Chỉ mình tôi'),async()=>assert.match(await picker.innerText(),/Chỉ mình tôi/));
  const photos=await Promise.all(['da-lat','hoi-an-evening'].map(async name=>({
    name:name+'.webp',mimeType:'image/webp',buffer:await readFile('apps/web/public/assets/catalog/'+name+'.webp')
  })));
  const files=locate('.tm-composer-form input[type=file]');
  const images=p.locator('.tm-order-roll img');
  await sample('add-photos',()=>files.setInputFiles(photos),()=>images.nth(1).waitFor());
  const thumbnail=locate('.tm-order-roll .tm-strip-pick');
  const previous=await images.first().getAttribute('alt');
  assert.equal(previous,'da-lat.webp');
  await sample('reorder-photos',()=>thumbnail.press('Alt+ArrowRight'),async()=>{
    assert.equal(await images.nth(1).getAttribute('alt'),previous);
  });
  await escape();
  await button('Bỏ bản nháp').click();
  await visit('/trips/'+f.tripId+'/planner','.tm-plan-step');
  const manage=p.getByLabel('Quản lý chuyến đi',{exact:true}).first();
  const panel=locate('.tm-plan-toolbar details[open] .tm-action-menu-panel');
  await tap('manage',manage,()=>panel.waitFor());
  await sample('dismiss-manage',escape,async()=>{
    await panel.waitFor({state:'hidden'});
    assert(await manage.evaluate(el=>document.activeElement===el));
  });
  await visit('/settings','.tm-appearance button');
  const theme=i=>p.locator('.tm-appearance button').nth(i);
  for(const i of [0,1,2]){
    await tap('theme-'+['dark','light','system'][i],theme(i),async()=>{
      assert.equal(await pressed(theme(i)),'true');
      assert.equal(await p.locator('.tm-appearance [aria-pressed=true]').count(),1);
    });
  }
  await visit('/today','main');
  const download=button('Mang theo khi mất mạng');
  const stop=locate('.tm-road-dialog [name=stop]');
  await tap('offline-options',download,()=>stop.waitFor());
  await sample('offline-select',()=>stop.check(),async()=>{
    assert(await stop.isChecked());
    assert(await button('Tải điểm đã chọn').isEnabled());
  });
  await sample('offline-dismiss',escape,()=>stop.waitFor({state:'hidden'}));
  await visit('/inbox/'+f.threadId,'.tm-chat-composer textarea');
  const message='Hẹn ở cổng lúc 7 giờ nhé.';
  await locate('.tm-chat-composer textarea').fill(message);
  await wait(600);
  await sample('send-demo',()=>locate('.tm-chat-composer button[aria-label="Gửi"]').click(),async()=>{
    await p.locator('.tm-chat-list article').filter({hasText:message}).first().waitFor();
    await locate('.tm-chat-sending').waitFor({state:'hidden'});
  });
}
