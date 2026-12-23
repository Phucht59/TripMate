import sharp from 'sharp';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Only sample text pixels whose location can be confirmed in both masks.
// Unrendered or offscreen text stays in the review counts.
export async function checkPaint(page,targets){
  const checked=new Set(),attempted=new Set();
  const result={flagged:targets.length,measured:0,minimum:null,below:[],unmeasured:[]};
  // Keep the initial viewport as the first sample. Move only to unresolved
  // content, then restore even nested scroll containers before keyboard checks.
  try{
    while(checked.size<targets.length){
      const pending=targets.filter(s=>!checked.has(s));
      const paint=await measureViewport(page,pending,checked);
      result.measured=checked.size;
      if(paint.minimum!==null)result.minimum=Math.min(result.minimum??Infinity,paint.minimum);
      result.below.push(...paint.below);
      const next=targets.find(s=>!checked.has(s) && !attempted.has(s));
      if(!next)break;
      attempted.add(next);
      await page.evaluate(selector=>{
        const el=document.querySelector(selector);
        if(!el)return;
        const memo=window.__tmScroll??=new Map();
        for(let parent=el.parentElement;parent;parent=parent.parentElement){
          if(!memo.has(parent))memo.set(parent,[parent.scrollLeft,parent.scrollTop]);
        }
        el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
      },next);
      await page.waitForTimeout(160);
    }
  }finally{
    await page.evaluate(()=>{
      for(const [el,[left,top]] of window.__tmScroll??[])el.scrollTo({left,top,behavior:'instant'});
      delete window.__tmScroll;
    });
  }
  result.unmeasured=targets.filter(s=>!checked.has(s)).map(s=>s.replace(/[a-f0-9]{20,}/gi,'<id>'));
  return result;
}

async function measureViewport(page,targets,checked){
  const rows=await page.evaluate(selectors=>selectors.flatMap(selector=>{
    const el=document.querySelector(selector);
    if(!el)return [];
    const css=getComputedStyle(el), color=css.webkitTextFillColor.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
    if(!color)return [];
    const min=parseFloat(css.fontSize)>=(Number(css.fontWeight)>=700?18.667:24)?3:4.5;
    const rects=[];
    for(const text of el.childNodes){
      if(text.nodeType!==Node.TEXT_NODE || !text.textContent.trim())continue;
      const range=new Range();range.selectNodeContents(text);
      for(const box of range.getClientRects()){
        if(box.bottom<0 || box.right<0 || box.top>=innerHeight || box.left>=innerWidth)continue;
        rects.push([Math.max(0,Math.floor(box.left)),Math.max(0,Math.floor(box.top)),
          Math.min(innerWidth,Math.ceil(box.right)),Math.min(innerHeight,Math.ceil(box.bottom))]);
      }
    }
    if(!rects.length)return [];
    el.setAttribute('data-qa-contrast','');
    return [{selector,rects,min,color:color.slice(1).map(Number)}];
  }),targets);
  const paint={flagged:targets.length,measured:0,minimum:null,below:[]};
  if(!rows.length)return paint;
  const shot=async fill=>sharp(await page.screenshot({animations:'disabled',scale:'css',
    style:'[data-qa-contrast] {-webkit-text-fill-color:'+fill+' !important;text-shadow:none !important}'}))
      .removeAlpha().raw().toBuffer({resolveWithObject:true});
  const light=rgb=>{
    const values=rgb.map(c=>c/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
    return .2126*values[0]+.7152*values[1]+.0722*values[2]+.05;
  };
  try{
    const {data:paper,info}=await shot('transparent'),{data:white}=await shot('white'),{data:black}=await shot('black');
    for(const {color,rects,selector,min} of rows){
      let lowest=Infinity,bg;
      const ink=light(color);
      for(const [left,top,right,bottom] of rects)for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
        const i=(y*info.width+x)*3;
        if(white[i]-black[i]<140 || white[i+1]-black[i+1]<140 || white[i+2]-black[i+2]<140)continue;
        const sample=[paper[i],paper[i+1],paper[i+2]];
        const base=light(sample),ratio=Math.max(ink/base,base/ink);
        if(ratio<lowest){lowest=ratio;bg=sample;}
      }
      if(!Number.isFinite(lowest))continue;
      checked.add(selector);
      paint.measured++;
      const ratio=Number(lowest.toFixed(3));
      paint.minimum=Math.min(paint.minimum??Infinity,ratio);
      if(lowest<min)paint.below.push({selector:selector.replace(/[a-f0-9]{20,}/gi,'<id>'),color,bg,ratio,min});
    }
  }finally{
    await page.evaluate(()=>document.querySelectorAll('[data-qa-contrast]').forEach(el=>el.removeAttribute('data-qa-contrast')));
  }
  return paint;
}

export async function verifyAccessibility({p,f,c,wait,shot,data}){
  const script=await readFile('.local/polish/node_modules/axe-core/axe.min.js','utf8');
  const routes=[
    ['community','/community','.tm-feed-entry'],
    ['explore','/explore','.tm-moment[data-kind=place]'],
    ['place','/places/da-lat','main h1'],
    ['trips','/trips','.tm-trip-hub-card'],
    ['planner','/trips/'+f.tripId+'/planner','.tm-trip-workspace[data-role=OWNER]'],
    ['expenses','/trips/'+f.tripId+'/expenses','#trip-transfers'],
    ['today','/today','.tm-today-header time'],
    ['members','/trips/'+f.tripId+'/members','.tm-trip-workspace[data-role=OWNER]'],
    ['inbox','/inbox','.tm-inbox-list'],
    ['notifications','/notifications','.tm-notice-filters'],
    ['settings','/settings','.tm-settings-grid'],
  ];
  const scan=async(name,width,theme)=>{
    const result=await p.evaluate(async()=>{
      const report=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
      return {targets:report.incomplete.filter(i=>i.id==="color-contrast").flatMap(i=>i.nodes.map(n=>n.target[0])),axe:report.testEngine.version,overflow:document.documentElement.scrollWidth-innerWidth,
        pass:report.passes.length,incomplete:report.incomplete.map(i=>[i.id,i.nodes.length]),
        review:report.incomplete.map(i=>({id:i.id,samples:i.nodes.slice(0,3).map(n=>({
          selector:n.target.join(' ').replace(/[a-f0-9]{20,}/gi,'<id>'),reason:n.failureSummary?.slice(0,200)}))})),
        violations:report.violations.map(v=>({id:v.id,count:v.nodes.length,
          samples:v.nodes.slice(0,6).map(n=>({selector:n.target.join(' ').replace(/[a-f0-9]{20,}/gi,'<id>'),reason:n.failureSummary?.slice(0,260)}))}))};
    });
    result.paint=await checkPaint(p,result.targets);
    delete result.targets;
    if(result.paint.below.length)console.log('Contrast',name,width,theme,JSON.stringify(result.paint.below.slice(0,3)));
    console.log(name,width,theme,result.overflow,result.violations.map(v=>v.id+' '+v.count).join(' '));
    data.metrics.push({name,width,theme,...result});
    if(result.violations.length || result.overflow || result.paint.below.length || ['trips','expenses'].includes(name))await shot(name+'-'+width+'-'+theme);
  };
  const keyboard=[],filters=[];
  for(const [width,theme] of [[1440,'light'],[390,'dark'],[1440,'dark'],[390,'light']]){
    await p.setViewportSize({width,height:width>400?900:844});
    await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    for(const [name,path,selector] of routes){
      await p.goto(path);
      await p.locator(selector).first().waitFor();await wait(480);
      await p.locator('html[data-theme='+theme+']').waitFor({state:'attached'});
      await p.addScriptTag({content:script});
      await scan(name,width,theme);
      if(name==='notifications'){
        const rail=p.locator('.tm-notice-filters'),next=p.locator('.tm-notice-strip > button').last();
        const first=p.locator('.tm-notice-strip > button').first();
        const dims=await rail.evaluate(e=>({excess:e.scrollWidth-e.clientWidth,bar:getComputedStyle(e).scrollbarWidth}));
        assert.equal(dims.bar,'none');
        if(dims.excess>1){
          assert(await next.isEnabled());
          await next.click();
          await p.waitForFunction(()=>document.querySelector('.tm-notice-filters').scrollLeft>0);
          assert(await first.isEnabled());
        }
        const chips=rail.getByRole('button');
        assert.equal(await chips.count(),7);
        await chips.first().focus();
        for(let i=1;i<7;i++)await p.keyboard.press('Tab');
        await p.keyboard.press('Enter');
        await p.waitForURL(/type=schedule/);
        await p.waitForFunction(()=>document.querySelector('.tm-notice-filters button:last-child')?.getAttribute('aria-pressed')==='true');
        await wait(360);
        const end=await chips.last().evaluate(e=>{
          const box=e.getBoundingClientRect(),rail=e.parentElement.getBoundingClientRect();
          return {shown:box.left>=rail.left-1 && box.right<=rail.right+1,focused:document.activeElement===e,
            height:box.height,overflow:document.documentElement.scrollWidth-innerWidth};
        });
        filters.push({width,theme,...dims,...end});
        console.log('notice',JSON.stringify(filters.at(-1)));
        await shot('notices-'+width+'-'+theme);
      }
      if(name==='community'){
        const trigger=p.getByRole('button',{name:'Tạo',exact:true}).first();
        await trigger.focus();await p.keyboard.press('Enter');await p.locator('.tm-create-popover').waitFor();
        await scan('create',width,theme);
        await p.keyboard.press('Escape');await p.locator('.tm-create-popover').waitFor({state:'hidden'});
        assert(await trigger.evaluate(e=>e===document.activeElement));
        const time=p.locator('.tm-feed-entry .tm-post-clock').first();
        await time.waitFor();
        const complete=await time.getAttribute('title');
        assert(complete && complete!==await time.innerText());
        await time.focus();
        assert((await time.getAttribute('aria-label')).endsWith(complete));
        await p.keyboard.press('Enter');
        assert.equal(await time.innerText(),complete);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
        await shot('time-'+width+'-'+theme);
        await p.keyboard.press('Escape');
        assert.notEqual(await time.innerText(),complete);
        await time.click();
        assert.equal(await time.innerText(),complete);
        await time.blur();
        assert.notEqual(await time.innerText(),complete);
        // Isolated size comparison made from the in-use SVG. Remove before navigating.
        const brand=await p.evaluate(()=>{
          const original=[...document.querySelectorAll('.tm-brand-mark')].find(e=>e.clientWidth);
          const strip=document.createElement('div');strip.id='qa-logo-comparison';
          strip.style.cssText='position:fixed;top:80px;left:8px;z-index:100000;display:flex;align-items:center;gap:16px;padding:16px;background:var(--tm-surface-base)';
          document.querySelector('.tm-shell').append(strip);
          for(const size of [16,28,32,36]){
            const mark=original.cloneNode(true);
            mark.style.cssText='width:'+size+'px;height:'+size+'px';
            strip.append(mark);
          }
          return [...strip.querySelectorAll('svg')].map(svg=>svg.getBoundingClientRect().width);
        });
        assert.deepEqual(brand,[16,28,32,36]);
        await p.locator('#qa-logo-comparison').screenshot({path:'.local/m1/a11y/logo-'+width+'-'+theme+'.png'});
        await p.locator('#qa-logo-comparison').evaluate(e=>e.remove());
        c.brand=brand;
        c.timestamp=(c.timestamp??0)+1;
      }
      if(name==='explore'){
        await p.emulateMedia({colorScheme:theme,forcedColors:'active',reducedMotion:'reduce'});
        await p.locator('.tm-skip-link').focus();
        await p.keyboard.press('Enter');
        await p.waitForFunction(()=>document.activeElement?.id==='main-content');
        await p.keyboard.press('Tab');await wait(140);
        const focus=await p.evaluate(()=>{
          const el=document.activeElement,box=el.getBoundingClientRect(),css=getComputedStyle(el);
          return {focused:el.matches(':focus-visible'),inMain:!!el.closest('main'),top:Math.round(box.top),height:Math.round(box.height),outline:css.outlineWidth};
        });
        keyboard.push({theme,width,...focus});assert(focus.focused && focus.inMain && focus.height>0);
        await shot('contrast-'+width+'-'+theme);
        await p.emulateMedia({colorScheme:theme,forcedColors:'none',reducedMotion:'reduce'});
      }
    }
  }
  c.keyboard=keyboard;
  c.filters=filters;
  c.violations=data.metrics.reduce((n,r)=>n+r.violations.length,0);
  assert.equal(data.metrics.length,48);
  assert.equal(filters.length,4);
  assert(filters.every(x=>x.shown && x.focused && x.overflow===0));
  assert.equal(c.violations,0);
  c.painted=data.metrics.reduce((n,r)=>n+r.paint.measured,0);
  assert(c.painted>0);
  assert(data.metrics.every(r=>!r.paint.below.length));
  assert(data.metrics.every(r=>r.overflow===0 && r.pass>0));
}
