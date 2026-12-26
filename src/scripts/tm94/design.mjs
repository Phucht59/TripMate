import assert from 'node:assert/strict';

export async function run({p,record,shot,wait}){
  const sizes=[[390,844],[1440,900],[320,700],[768,1024],[1024,768],[1528,643]];
  const routes=[
    ['feed','/community','.tm-feed .tm-post'],
    ['following','/community?feed=following','.tm-discover-authors article'],
    ['trips','/trips','.tm-trip-hub-card'],
    ['today','/today','.tm-today-rail'],
    ['explore','/explore','.tm-moment'],
    ['saved','/saved','.tm-library-item'],
  ];
  const failures=[];
  const tabPositions=new Map();
  p.setDefaultTimeout(11000);
  p.on('pageerror',e=>failures.push(e.name));
  await p.setViewportSize({width:390,height:844});
  for(const id of ['vn-bao-tang-quang-ninh','dai-noi','hoi-an']){
    await p.goto('/places/'+id);
    const save=p.locator('.tm-place-tasks [data-save-kind=place][aria-disabled=false]').first();
    await save.waitFor();
    if(await save.getAttribute('aria-pressed')!=='true')await save.click();
    await p.locator('.tm-place-tasks [data-save-kind=place][aria-pressed=true][aria-disabled=false]').first().waitFor();
  }
  for(const [route,path,selector] of routes){
    await p.goto(path);await p.locator(selector).first().waitFor({state:'attached'});
    await p.evaluate(()=>document.fonts.ready);await wait(480);
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height});await wait(240);
      for(const colorScheme of (width===390||width===1440?['dark','light']:['light'])){
        await p.emulateMedia({colorScheme,reducedMotion:'reduce'});
        await wait(190);await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
        const name=[route,width,colorScheme].join('-');
        const row=await p.evaluate(selector=>{
          const el=document.querySelector(selector),box=el.getBoundingClientRect();
          const round=n=>Math.round(n*100)/100;
          const icons={};
          for(const [key,sel] of Object.entries({
            saved:'.tm-saved-item-menu summary',post:'.tm-post-menu summary',
            create:'.tm-topbar [data-create-trigger],.tm-mobile-bottom>[data-create-trigger]',
            dock:'.tm-mobile-bottom nav .tm-nav-link',camera:'.tm-composer-trigger .tm-icon-button',
          })){
            for(const button of document.querySelectorAll(sel)){
              const svg=button.querySelector('svg');
              if(!button.offsetWidth || !svg || button.innerText.trim())continue;
              const a=button.getBoundingClientRect(),b=svg.getBoundingClientRect();
              const offset=Math.max(Math.abs(a.left+a.right-b.left-b.right),Math.abs(a.top+a.bottom-b.top-b.bottom))/2;
              icons[key]=Math.max(icons[key]??0,round(offset));
            }
          }
          const selected=document.querySelector('.tm-explore-filters [aria-pressed=true],.tm-community-header .tm-page-tabs button[aria-pressed=true],.tm-library-tools .tm-chip[aria-pressed=true]');
          let contrast;
          if(selected){
            const ctx=document.createElement('canvas').getContext('2d');
            const lum=color=>{
              ctx.clearRect(0,0,1,1);
              ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
              const [r,g,b,a]=Array.from(ctx.getImageData(0,0,1,1).data,n=>n/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
              if(a<1)throw Error('Need to composite '+color+' before measuring contrast');
              return .2126*r+.7152*g+.0722*b;
            };
            const bg=lum(getComputedStyle(selected.querySelector('.tm-selection')||selected).backgroundColor);
            const fg=lum(getComputedStyle(selected).color);
            contrast=round((Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05));
          }
          const albums=[...document.querySelectorAll('.tm-album-index .tm-saved-collection-card')].slice(0,2);
          const clippedAlbum=innerWidth<1024 && albums.some(a=>a.getBoundingClientRect().right>a.parentElement.getBoundingClientRect().right+1);
          const tabs=[...document.querySelectorAll('.tm-community-header .tm-page-tabs button')].map(b=>[b.offsetLeft,b.offsetWidth]);
          return {icons,contrast,clippedAlbum,tabs,overflow:document.documentElement.scrollWidth-innerWidth,top:Math.round(box.top),width:Math.round(box.width),
            theme:document.documentElement.dataset.theme,below:box.top>=innerHeight-36,
            broken:[...document.images].filter(i=>i.currentSrc&&i.complete&&!i.naturalWidth).length};
        },selector);
        await record({name,...row});
        if(route==='feed')tabPositions.set(width+colorScheme,row.tabs);
        if(route==='following' && JSON.stringify(tabPositions.get(width+colorScheme))!==JSON.stringify(row.tabs))failures.push(name+' tab positions');
        if(Object.values(row.icons).some(d=>d>1.5) || row.clippedAlbum || row.theme!==colorScheme ||
          (['feed','following','explore','saved'].includes(route) && !(row.contrast>=4.5)))failures.push(name+' details');
        if(row.overflow>1 || row.broken || (['feed','following','trips','explore'].includes(route)&&row.below))failures.push(name);
        if([390,1440,320,768].includes(width)||failures.includes(name))await shot(p,name);
      }
    }
  }
  await p.setViewportSize({width:390,height:844});
  const menu=p.locator('.tm-saved-item-menu').first();
  await menu.locator('summary').click();
  await p.locator('.tm-saved-item-menu[open]').first().waitFor();
  await wait(230);
  const panel=menu.locator('.tm-action-menu-panel');
  assert.ok(await panel.evaluate(el=>{
    const box=el.getBoundingClientRect();
    return box.left>=8 && box.right<=innerWidth-8 && box.top>=0 && box.bottom<=innerHeight &&
      el.scrollWidth<=el.clientWidth+1 && [...el.querySelectorAll('button')].every(button=>button.offsetHeight>=44);
  }));
  await menu.locator('button[data-current=true]:disabled').waitFor();
  await shot(p,'saved-menu');
  await p.keyboard.press('Escape');
  await p.locator('.tm-saved-item-menu[open]').first().waitFor({state:'hidden'});
  await p.goto('/community');
  const link=p.locator('.tm-post-place').first();
  await link.locator('img').waitFor();
  await link.locator('small').waitFor();
  const path=await link.getAttribute('href');
  const imgPath=await link.locator('img').evaluate(el=>new URL(el.currentSrc||el.src).pathname);
  assert.ok(path.startsWith('/places/'));
  assert.ok(imgPath.startsWith('/assets/catalog/'));
  await link.click();await p.waitForURL('**'+path);await p.locator('.tm-place-tasks').first().waitFor();
  await p.route('**'+imgPath,r=>r.abort());
  await p.goto('/community');
  await link.locator('.tm-post-place-copy>span').waitFor();
  await p.locator('.tm-post-place[data-image=false][href="'+path+'"]').first().waitFor();
  assert.equal(await link.getAttribute('href'),path);
  assert.equal(await link.locator('img').count(),0);
  await shot(p,'feed-fallback');
  await record({savedEscape:true,placeLink:true,failedImageFallback:true});
  await p.unroute('**'+imgPath);
  await p.setViewportSize({width:320,height:700});
  for(const [route,path,selector] of routes){
    await p.goto(path);
    await p.locator(selector).first().waitFor({state:'attached'});
    await p.addStyleTag({content:'html {font-size:125% !important}'});
    await wait(520);
    const zoom=await p.evaluate(()=>{
      // A heading for assistive technology is intentionally clipped to one pixel.
      // Record every discrepancy and distinguish it from clipped visible text.
      const details=[...document.querySelectorAll('.tm-page-header h1,.tm-page-tabs button,.tm-choose-stops,.tm-hub-wallet strong,.tm-today-content .tm-next-stop button')].flatMap(b=>{
        if(!b.offsetWidth)return [];
        const dx=b.scrollWidth-b.clientWidth,dy=b.scrollHeight-b.clientHeight;
        const box=b.getBoundingClientRect(),style=getComputedStyle(b);
        const hiddenLabel=b.offsetWidth===1 && b.offsetHeight===1 && style.clipPath==='inset(50%)';
        const cropped=!hiddenLabel && (box.left < -1 || box.right>innerWidth+1 ||
          (dx>1 && style.overflowX!=='visible') || (dy>1 && style.overflowY!=='visible'));
        return dx>1||dy>1||cropped ? [{tag:b.tagName,dx,dy,hiddenLabel,cropped,overflow:style.overflow}]:[];
      });
      return {root:getComputedStyle(document.documentElement).fontSize,overflow:document.documentElement.scrollWidth-innerWidth,details};
    });
    await record({zoomed:route,...zoom});
    if(zoom.root!=='20px'||zoom.overflow>1||zoom.details.some(el=>el.cropped))failures.push(route+' zoom');
    await shot(p,route+'-large-text');
  }
  await record({failures});assert.deepEqual(failures,[]);
}
