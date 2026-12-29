// A07, A10 and the keyboard portion of C14, on signed-in emulator sessions.
// Text scaling and a shorter visual area are separate synthetic checks. Neither
// emulates a hardware safe area, a native keyboard or a spoken screen reader.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const local='https://127.0.0.1:4173';
const expected=[
  ['Viết bài','/community?create=post'],
  ['Khoảnh khắc','/community?create=story'],
  ['Tạo chuyến đi','/trips/new'],
  ['Viết cẩm nang','/guides/new'],
];
const portrait=fileURLToPath(new URL('../../apps/web/public/assets/catalog/da-lat.webp',import.meta.url));
const settled=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
const focused=locator=>locator.evaluate(node=>node===document.activeElement);
const fit=async page=>{
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=1,'Horizontal overflow '+overflow+' at '+page.viewportSize().width+' on '+new URL(page.url()).pathname);
};
async function scale(page,percent){
  const actual=await page.evaluate(value=>{
    const root=document.documentElement;
    root.style.setProperty('font-size',value+'%','important');
    return parseFloat(getComputedStyle(root).fontSize);
  },percent);
  assert.equal(actual,16*percent/100);
  await settled(page);
}

async function target(locator,{focus=false,outline=false}={}){
  await locator.scrollIntoViewIfNeeded();
  const data=await locator.evaluate(node=>{
    const style=getComputedStyle(node),box=node.getBoundingClientRect();
    const point=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
    return {
      label:node.getAttribute('aria-label')||node.innerText.trim(),
      width:box.width,height:box.height,
      inView:box.left>=-1 && box.right<=innerWidth+1 && box.top>=-1 && box.bottom<=innerHeight+1,
      reachable:point!==null && node.contains(point),focused:node===document.activeElement,
      outline:node.matches(':focus-visible') && style.outlineStyle!=='none' && parseFloat(style.outlineWidth)>=1,
    };
  });
  const message=JSON.stringify(data);
  assert.ok(data.label && data.width>=43.9 && data.height>=43.9,message);
  assert.ok(data.inView && data.reachable,message);
  if(focus)assert.ok(data.focused,message);
  if(outline)assert.ok(data.outline,message);
  return data;
}

export async function inspectBar(p,width){
  const selector=width>=1024?'.tm-topbar':'.tm-mobile-utility,.tm-mobile-bottom';
  const bars=p.locator(selector);
  const actions=bars.locator('a:visible, button:visible');
  const sizes=[];
  for(const action of await actions.all())sizes.push(await target(action));
  const labels=sizes.map(row=>row.label);
  const core=['TripMate','Cộng đồng','Hôm nay','Khám phá','Chuyến đi','Đã lưu','Tin nhắn','Thông báo','Tạo','Hồ sơ','Cần giúp?'];
  for(const label of core)assert.equal(labels.filter(name=>name===label).length,1,'Missing or duplicate '+label);
  assert.equal(await bars.locator('[aria-current=page]:visible').count(),1);
  const overflow=await bars.evaluateAll(nodes=>Math.max(...nodes.map(n=>n.scrollWidth-n.clientWidth)));
  assert.ok(overflow<=1,'Navigation overflow '+overflow+' at '+width);
  return {controls:sizes.length,minWidth:Math.floor(Math.min(...sizes.map(t=>t.width))),
    minHeight:Math.floor(Math.min(...sizes.map(t=>t.height)))};
}

export async function inspectMenu(p,width,percent,shot,short=true){
  const trigger=p.locator('[data-create-trigger]:visible');
  const menu=p.locator('#tm-create-actions:not([inert])');
  const links=menu.locator('a');
  const checkFocus=async index=>{
    const link=links.nth(index);
    // Don't scroll the target into view here. The menu itself must reveal it.
    await settled(p);
    const state=await link.evaluate(node=>{
      const box=node.getBoundingClientRect();
      const point=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
      const style=getComputedStyle(node);
      return {focused:node===document.activeElement,visible:point!==null && node.contains(point),
        outline:node.matches(':focus-visible') && style.outlineStyle!=='none' && parseFloat(style.outlineWidth)>=1};
    });
    assert.deepEqual(state,{focused:true,visible:true,outline:true},'Keyboard focus on '+expected[index][0]);
  };
  const key=k=>p.keyboard.press(k);
  const before=p.url();
  await trigger.focus();
  await trigger.scrollIntoViewIfNeeded();
  await settled(p);
  const offset=await p.evaluate(()=>scrollY);
  const returned=async()=>{
    await p.locator('#tm-create-actions').waitFor({state:'detached'});
    assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    assert.ok(await focused(trigger),'Quick create did not restore focus');
    assert.equal(p.url(),before);
    assert.ok(Math.abs(await p.evaluate(()=>scrollY)-offset)<=1,'Quick create moved the page');
  };
  await key('Enter');
  await menu.waitFor();
  if(percent===200){
    assert.ok(await menu.evaluate(node=>{
      const durations=(value)=>value.split(',').map(duration=>parseFloat(duration)*(duration.trim().endsWith('ms')?1:1000));
      return matchMedia('(prefers-reduced-motion:reduce)').matches &&
        [node,...node.querySelectorAll('strong')].every(item=>{
          const style=getComputedStyle(item);
          return Math.max(...durations(style.animationDuration),...durations(style.transitionDuration))<=1;
        });
    }),'Quick create still animates in reduced motion mode');
  }
  await menu.evaluate(async node=>{await Promise.allSettled(node.getAnimations().map(animation=>animation.finished))});
  assert.equal(await trigger.getAttribute('aria-expanded'),'true');
  assert.equal(await trigger.getAttribute('aria-controls'),'tm-create-actions');
  const geometry=await menu.evaluate(node=>{
    const r=node.getBoundingClientRect();
    const wholeScreenBlur=Array.from(document.querySelectorAll('body *')).some(el=>{
      const rect=el.getBoundingClientRect();
      if(rect.width<innerWidth*.95 || rect.height<innerHeight*.95)return false;
      const style=getComputedStyle(el);
      return style.filter.includes('blur(') || style.backdropFilter.includes('blur(');
    });
    return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,
      inside:r.left>=0 && r.top>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1,
      overflow:node.scrollWidth-node.clientWidth,wholeScreenBlur,
      motion:[...node.getAnimations({subtree:true})].some(a=>Number(a.effect?.getTiming().duration)>1),
      links:Array.from(node.querySelectorAll('a'),link=>[link.getAttribute('aria-label'),link.getAttribute('href'),link.offsetHeight])};
  });
  assert.deepEqual(geometry.links.map(a=>a.slice(0,2)),expected);
  assert.ok(geometry.inside && geometry.overflow<=1 && !geometry.wholeScreenBlur,JSON.stringify(geometry));
  assert.ok(geometry.links.every(([, ,height])=>height>=44));
  if(percent===200)assert.equal(geometry.motion,false);
  await checkFocus(0);
  for(const [k,index] of [['Tab',1],['Shift+Tab',0],['ArrowUp',3],['ArrowDown',0],['End',3],['Home',0]]){
    await key(k);await checkFocus(index);
  }
  await shot(p,'dalat-create-'+width+'-'+percent);
  await key('Escape');
  await returned();
  await trigger.click();
  await menu.waitFor();
  const outside=width>=1024?p.locator('.tm-topbar a[href="/trips"]'):p.locator('.tm-mobile-bottom a[href="/trips"]');
  await outside.click();
  await returned();
  if(short && width===390 && percent===200){
    const original=p.viewportSize();
    await key('Enter');
    await menu.waitFor();
    await p.setViewportSize({width:390,height:310});
    await settled(p);
    for(const [k,index] of [['Home',0],['ArrowDown',1],['ArrowDown',2],['End',3]]){
      await key(k);await checkFocus(index);
    }
    await shot(p,'dalat-create-short-390');
    await key('Escape');
    await p.setViewportSize(original);
    await settled(p);
    assert.ok(await focused(trigger));
  }
  return {offset,links:geometry.links.length,wholeScreenBlur:geometry.wholeScreenBlur};
}

async function inspectAvatar(p,width,shot){
  const changes=[];
  const watch=req=>{
    if(new URL(req.url()).pathname==='/v1/account/display' && req.method()!=='GET')changes.push(req.method());
  };
  p.on('request',watch);
  let sawFallback=false;
  let noteBroken;
  const sentBroken=new Promise(resolve=>{noteBroken=resolve});
  const invalid=async route=>{
    const names=new URL(route.request().url()).searchParams.get('names')?.split(',')??[];
    await route.fulfill({json:{items:names.map(handle=>({handle,avatar:'YWJj'}))}});
    noteBroken();
  };
  const endpoint='**/v1/portraits?**';
  await p.route(endpoint,invalid);
  try{
    await p.goto('/profile');
    const change=p.getByRole('button',{name:'Đổi ảnh đại diện',exact:true});
    await change.waitFor();
    const dialog=p.locator('dialog.tm-portrait-sheet[open]');
    await scale(p,200);
    const avatar=change.locator('.tm-avatar');
    if(await avatar.count()){
      let timer;
      try{
        await Promise.race([sentBroken,new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Missing fixture portrait request')),5000);
        })]);
      }finally{clearTimeout(timer)}
      await settled(p);
      await avatar.locator('img').waitFor({state:'detached'});
      assert.ok((await avatar.getAttribute('data-initials'))?.trim());
      assert.equal(await avatar.getAttribute('aria-hidden'),'true');
      sawFallback=true;
    }
    await fit(p);
    await change.focus();
    await target(change,{focus:true});
    await p.keyboard.press('Enter');
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(node=>node.contains(document.activeElement)));
    const file=dialog.locator('input[type=file]');
    await file.setInputFiles({name:'khong-phai-anh.txt',mimeType:'text/plain',buffer:Buffer.from('abc')});
    await dialog.getByRole('alert').filter({hasText:'Chọn ảnh JPG, PNG hoặc WebP tối đa 15 MB.'}).waitFor();
    await file.setInputFiles(portrait);
    await dialog.locator('.tm-studio-crop img').evaluate(img=>img.decode());
    await dialog.getByRole('alert').waitFor({state:'hidden'});
    for(const label of ['Thu phóng','Trái và phải','Trên và dưới']){
      const slider=dialog.getByRole('slider',{name:label});
      await slider.focus();
      const before=Number(await slider.inputValue());
      await p.keyboard.press('ArrowRight');
      assert.ok(Number(await slider.inputValue())>before,'Keyboard crop '+label);
      assert.ok(await focused(slider));
    }
    await target(dialog.getByRole('button',{name:'Lưu ảnh đại diện',exact:true}));
    assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await shot(p,'dalat-avatar-crop-'+width);
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.ok(await focused(change));
    assert.deepEqual(changes,[]);
    return {failedImageFallback:sawFallback,keyboardSliders:3,invalidFileAlert:true,avatarWrites:0};
  }finally{
    p.off('request',watch);
    await p.unroute(endpoint,invalid);
  }
}

export async function checkShell({p,record,shot,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  assert.equal(baseURL,local);
  assert.equal(new URL(p.url()).origin,local);
  const size=p.viewportSize();
  const previous=p.url();
  const reduced=await p.evaluate(()=>matchMedia('(prefers-reduced-motion:reduce)').matches);
  const widths=width===390?[320,768,390]:width===1440?[1280,1440]:[width];
  let current=width;
  try{
    await p.bringToFront();
    for(const w of widths){
      current=w;
      await p.setViewportSize({width:w,height:w===320?640:w===390?844:w===768?1024:900});
      await p.goto('/explore');
      await p.locator('.tm-moment:visible').first().waitFor();
      await p.evaluate(()=>document.fonts.ready);
      const toggle=p.locator('.tm-side-toggle');
      if(w>=1024 && await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
      const checks=[];
      for(const percent of [100,200]){
        await p.emulateMedia({reducedMotion:percent===200?'reduce':'no-preference'});
        await scale(p,percent);
        await fit(p);
        const bar=await inspectBar(p,w);
        const help=p.locator('.tm-help-entry:visible');
        await help.focus();await p.keyboard.press('Enter');
        const panel=p.getByRole('dialog',{name:'Cần giúp?',exact:true});
        await panel.waitFor();
        assert.ok(await panel.evaluate(node=>node.contains(document.activeElement) && node.scrollWidth<=node.clientWidth+1));
        await p.keyboard.press('Escape');
        assert.ok(await focused(help));
        await p.evaluate(()=>scrollTo({top:220,behavior:'instant'}));
        await settled(p);
        const menu=await inspectMenu(p,w,percent,shot);
        checks.push({percent,...bar,...menu});
      }
      await record({id:'A07',width:w,escape:true,clickOutside:true,tab:true,arrowKeys:true,checks});
      if(w>=1024){
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-expanded'),'false');
        await inspectBar(p,w);
        await toggle.click();
      }
      const profile=await inspectAvatar(p,w,shot);
      await record({id:'A10-shell',width:w,textSize:[100,200],navigation:true,avatar:profile,viewportShortened:w===390});
      await record({id:'C14-shell',width:w,keyboard:true,reducedMotion:true,profile,
        unmeasured:['screen-reader speech','physical keyboard and device insets','browser chrome zoom']});
    }
  }catch(error){
    await shot(p,'dalat-shell-failure-'+current);
    throw error;
  }finally{
    await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
    if(size)await p.setViewportSize(size);
    await p.goto(previous);
  }
}
