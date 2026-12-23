// Chrome Android on the isolated QA AVD. Observe real event dispatch, style
// updates and frame callbacks separately, without polling layout in the loop.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

export async function profileMenu({p,cdp,record,out,wait,variant}){
  const menu='.tm-create-popover';
  const button='[data-create-trigger]';
  const trials=record.trials=[];
  const tap=async(x,y)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  async function measure(name,action){
    await p.evaluate(({menu,button})=>{
      const start=performance.now();
      const d=window.menuTiming={frames:[],events:[],entries:[],mutations:[]};
      const round=t=>Math.round(t*10)/10;
      const track=e=>{
        const target=e.target.closest?.(button)?'button':e.target.closest?.(menu)?'menu':'other';
        d.events.push([e.type,target,round(e.timeStamp-start),round(performance.now()-start),e.propertyName]);
      };
      const types=['pointerdown','pointerup','click','keydown','focusin','transitionrun','transitionend'];
      for(const type of types)document.addEventListener(type,track,true);
      const stats=[];
      for(const kind of ['longtask','long-animation-frame','event']){
        if(!PerformanceObserver.supportedEntryTypes.includes(kind))continue;
        const o=new PerformanceObserver(list=>{
          for(const e of list.getEntries()){
            if(e.startTime<start)continue;
            d.entries.push({kind,name:e.name,start:round(e.startTime-start),duration:round(e.duration),
              delay:e.processingStart?round(e.processingStart-e.startTime):undefined,
              exec:e.processingEnd?round(e.processingEnd-e.processingStart):undefined,
              render:e.renderStart?round(e.renderStart-start):undefined,
              scripts:e.scripts?.map(s=>[s.sourceFunctionName,round(s.duration),round(s.forcedStyleAndLayoutDuration)])});
          }
        });
        o.observe({type:kind,durationThreshold:16});
        stats.push(o);
      }
      const changes=new MutationObserver(()=>{
        const popup=document.querySelector(menu);
        const value=!popup?'absent':popup.inert?'inert':'active';
        if(d.mutations.at(-1)?.[1]!==value)d.mutations.push([round(performance.now()-start),value]);
      });
      changes.observe(document.querySelector('.tm-shell'),{childList:true,subtree:true,attributes:true,attributeFilter:['inert']});
      let frame;
      function sample(t){
        d.frames.push([round(t-start),round(performance.now()-start)]);
        frame=requestAnimationFrame(sample);
      }
      frame=requestAnimationFrame(sample);
      window.stopMenuTiming=()=>{
        cancelAnimationFrame(frame);
        changes.disconnect();
        for(const o of stats)o.disconnect();
        for(const type of types)document.removeEventListener(type,track,true);
        delete window.stopMenuTiming;
        delete window.menuTiming;
        return d;
      };
    },{button,menu});
    await wait(100);
    await action();
    await wait(760);
    const data=await p.evaluate(()=>window.stopMenuTiming());
    const click=data.events.find(([kind])=>kind==='click'||kind==='keydown');
    assert(click,name+' action');
    const gaps=data.frames.slice(1).map(([time],i)=>Math.round((time-data.frames[i][0])*10)/10);
    const max=Math.max(...gaps);
    const at=data.frames[gaps.indexOf(max)][0];
    const next=data.frames.find(([,time])=>time>=click[3]);
    const row={name,max,at,dispatch:click[3],nextCallback:next?.[1],...data};
    trials.push(row);
    console.log(name,'max',max,'at',at,'input',click[3],'mutations',JSON.stringify(data.mutations),
      'callback',next?.[1],'long',data.entries.filter(e=>e.kind==='longtask').length);
    await writeFile(out+'profile.json',JSON.stringify(record,null,2)+'\n');
  }
  // Only persist durations and engine event names. Never save browser trace
  // arguments, page content, URLs or data from the authentication steps.
  async function traceOpen(callback){
    const rows=[];
    const onChunk=({value})=>{
      for(const e of value){
        if(e.ph!=='X'||e.dur<4000||!/^[A-Za-z0-9_.: ()/-]{1,128}$/.test(e.name)||e.name.includes('://'))continue;
        rows.push({thread:e.pid+'.'+e.tid,name:e.name,start:e.ts,duration:e.dur});
      }
    };
    cdp.on('Tracing.dataCollected',onChunk);
    try{
      await cdp.send('Tracing.start',{categories:'devtools.timeline,cc,gpu,viz,blink,disabled-by-default-gpu.service',transferMode:'ReportEvents'});
      await callback();
    }finally{
      const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
      await cdp.send('Tracing.end');
      await done;
      cdp.off('Tracing.dataCollected',onChunk);
    }
    const start=Math.min(...rows.map(r=>r.start));
    const threads=[...new Set(rows.map(r=>r.thread))];
    record.engine=rows.sort((a,b)=>a.start-b.start).map(r=>[threads.indexOf(r.thread),r.name,Math.round((r.start-start)/100)/10,Math.round(r.duration/100)/10]);
  }
  const variants={
    base:'',
    trace:'',
    solid:'.tm-mobile-bottom,.tm-mobile-utility {backdrop-filter:none!important;background:var(--tm-surface-base)!important}',
    promote:'.tm-mobile-bottom [data-create-trigger] svg {will-change:transform}',
    still:'[data-create-trigger] svg {transform:none!important;transition:none!important}',
    fade:'.tm-create-popover {transform:none!important}',
    plain:'.tm-create-popover {box-shadow:none!important}',
    static:'.tm-create-popover,[data-create-trigger] svg {transition:none!important}',
    ready:'.tm-create-popover{will-change:transform,opacity} .tm-mobile-bottom [data-create-trigger] svg {will-change:transform}',
    scale:'.tm-create-popover {opacity:1!important}',
    cross:'.tm-create-popover {transition:none!important}',
  };
  if(variant)assert(Object.hasOwn(variants,variant));
  const order=variant?[variant]:['base','solid','promote','still','fade','plain','base','plain','fade','still','promote','solid','base'];
  for(const [i,key] of order.entries()){
    if(i){
      await p.reload({waitUntil:'domcontentloaded'});
      await p.locator('.tm-moment[data-kind=place]').first().waitFor();
      const search=p.locator('.tm-explore-search input');
      if(await search.inputValue()!=='da lat'){
        await search.fill('da lat');
        await search.blur();
      }
    }
    await p.locator('.tm-moment[data-kind=place]').filter({hasText:'Hồ Xuân Hương'}).first().waitFor();
    await p.addStyleTag({content:variants[key]||'/* original */'});
    await wait(1400);
    const trigger=p.locator(button+':visible');
    const info=await trigger.evaluate(el=>{
      const b=el.getBoundingClientRect();
      const dock=getComputedStyle(el.closest('.tm-mobile-bottom'));
      return {x:b.x+b.width/2,y:b.y+b.height/2,width:innerWidth,height:innerHeight,
        visual:visualViewport.height,filter:dock.backdropFilter,willChange:getComputedStyle(el.querySelector('svg')).willChange,
        items:document.querySelectorAll('.tm-moment').length,query:document.querySelector('.tm-explore-search input').value};
    });
    console.log('surface',JSON.stringify(info));
    assert.equal(info.query,'da lat');
    assert(info.visual>600 && info.items===11);
    const name=i+'-'+key;
    const open=()=>measure(name+'-open',()=>tap(info.x,info.y));
    if(key==='trace')await traceOpen(open);
    else await open();
    trials.at(-1).surface=info;
    assert.equal(await p.locator(menu+' a').count(),4);
    await measure(name+'-close',()=>p.keyboard.press('Escape'));
    assert.equal(await p.locator(menu).count(),0);
    assert(await trigger.evaluate(el=>document.activeElement===el));
    if(i===0){
      await measure('warm-open',()=>tap(info.x,info.y));
      await measure('warm-close',()=>p.keyboard.press('Escape'));
    }
  }
  assert.deepEqual(record.errors,[]);
  record.profileComplete=true;
  await writeFile(out+'profile.json',JSON.stringify(record,null,2)+'\n');
}
