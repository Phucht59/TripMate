import assert from 'node:assert/strict';
const tabs=['/community','/explore','/trips','/today','/saved'];
const names=['Tạo','Tin nhắn','Thông báo','Hồ sơ','Cài đặt'];
const hrefs=['/community?create=post','/community?create=story','/trips/new','/guides/new'];
export async function run({p,record,shot,wait,cdp,login}){
  const before=process.env.TRIPMATE_TM94_BEFORE==='on';
  const open=p.locator('[data-create-trigger]:visible');
  const icons=p.locator('.tm-topbar>div .tm-nav-link');
  const dock=p.locator('.tm-mobile-bottom');
  const menu=p.locator('#tm-create-actions:not([inert])');
  const show=async (width,height=844)=>{await p.setViewportSize({width,height});await wait(350)};
  const geometry=()=>menu.evaluate(el=>{
    const rect=el.getBoundingClientRect();
    return {inner:innerWidth,usable:Math.min(document.documentElement.clientWidth,document.body.clientWidth),
      left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,viewport:innerHeight,
      links:[...el.querySelectorAll('a')].map(a=>a.offsetHeight)};
  });
  const close=async()=>{
    await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
    assert.ok(await open.evaluate(e=>e===document.activeElement));
  };
  try{
    await show(1440,900);await p.goto('/community?feed=following');await open.waitFor();await wait(600);
    if(process.env.TRIPMATE_TM94_FOCUS==='appearance')return await appearance({p,login,record,shot,wait,cdp,show,goto:async url=>{await p.goto(url);await open.waitFor()}});
    if(before){
      await icons.nth(1).hover();await wait(550);
      await record({id:'TM-001',tooltips:await icons.locator('.tm-nav-tooltip:visible').count()});
      await shot(p,'before-tooltip');
      await show(390);
      await p.addStyleTag({content:'html{scrollbar-gutter:stable;overflow-y:scroll}'});
      await wait(300);
      await record({id:'TM-006',labels:await dock.locator('.tm-nav-label:visible').count()});
      await open.click();await menu.waitFor();await wait(300);
      await record({id:'TM-007',...await geometry()});
      await shot(p,'before-create-390');
      await close();await show(375);
      await open.click();await menu.waitFor();await wait(300);
      await record({id:'TM-007',...await geometry()});
      await shot(p,'before-create-375');return;
    }
    await inspect({p,login,record,shot,wait,cdp,open,icons,dock,menu,show,geometry,close});
  }catch(error){await shot(p,'failure');throw error}
}

async function inspect({p,login,record,shot,wait,cdp,open,icons,dock,menu,show,geometry,close}){
  const key=k=>p.keyboard.press(k);
  const focus=el=>el.evaluate(e=>e===document.activeElement);
  const tip=i=>icons.nth(i).locator('.tm-nav-tooltip');
  const checkHint=async i=>{
    const icon=icons.nth(i);
    assert.equal(await icon.getAttribute('aria-label'),names[i]);
    assert.equal(await tip(i).innerText(),names[i]);
    await tip(i).waitFor({timeout:1800});
    const box=await tip(i).boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=p.viewportSize().width);
    assert.equal(await icon.evaluate(e=>e.offsetWidth===44 && e.offsetHeight===44),true);
    if(i)assert.equal(await icon.evaluate(e=>new URL(e.href).pathname.split('/')[1]),namesToPath[i]);
  };
  const namesToPath=['create','inbox','notifications','profile','settings'];
  const goto=async url=>{await p.goto(url);await open.waitFor();await wait(360)};
  const positions=()=>p.locator('.tm-topbar .tm-nav-link').evaluateAll(nodes=>nodes.map(n=>[n.offsetLeft,n.offsetTop,n.offsetWidth,n.offsetHeight]));
  const sideNav=async()=>{
    const rows=await p.locator('.tm-topbar .tm-nav-link').evaluateAll(nodes=>nodes.map(n=>{
      const {x,y,width,height}=n.getBoundingClientRect();
      return {x,y,width,height,label:n.querySelector('.tm-nav-label')?.innerText};
    }));
    assert.equal(rows.length,10);
    assert.deepEqual(rows.slice(5).map(r=>r.label),names);
    assert.equal(await p.locator('.tm-topbar .tm-nav-label:visible').count(),10);
    assert.ok(rows.every((r,i)=>r.width>=140 && r.height>=44 && r.x===rows[0].x &&
      (!i || r.y>=rows[i-1].y+rows[i-1].height-1)));
    assert.equal(await p.locator('.tm-topbar').evaluate(n=>getComputedStyle(n).position),'fixed');
    await open.click();await menu.waitFor();await wait(240);
    const box=await geometry();
    assert.ok(box.left>=rows[5].x+rows[5].width && box.right<=box.usable && box.top>=0 && box.bottom<=box.viewport);
    await shot(p,'sidebar-'+p.viewportSize().width);
    await close();
  };
  await sideNav();await show(1024,768);await sideNav();await show(1440,900);
  await goto('/trips');
  const expected=await positions();
  const toggle=p.locator('.tm-side-toggle');
  await toggle.click();await wait(300);
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  for(let i=0;i<5;i++){
    await icons.nth(i).hover();await wait(480);await checkHint(i);
    if(i===1)await shot(p,'hover');
  }
  await p.mouse.move(10,205);
  await p.locator('.tm-topbar nav a').last().focus();
  for(let i=0;i<5;i++){
    await key('Tab');assert.ok(await focus(icons.nth(i)));await checkHint(i);
    if(i===4){await wait(140);await shot(p,'tab')}
  }
  await show(1024,768);
  await checkHint(4);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await show(1440,900);
  await toggle.click();await wait(300);
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.deepEqual(await positions(),expected);
  await record({id:'TM-001',hover:5,tab:5,targets:namesToPath,hit:44,positions:expected});
  const tap=async loc=>{
    const b=await loc.boundingBox();assert.ok(b);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  const validate=async()=>{
    await menu.waitFor();await wait(230);
    assert.equal(await p.locator('#tm-create-actions').count(),1);
    assert.deepEqual(await menu.locator('a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),hrefs);
    assert.equal(await menu.locator('svg').count(),0);
    assert.deepEqual(await menu.locator('a').allInnerTexts(),['Viết bài','Khoảnh khắc','Tạo chuyến đi','Viết cẩm nang']);
    assert.ok(await focus(menu.locator('a').first()));
  };
  for(const url of tabs){
    await goto(url);
    assert.deepEqual(await positions(),expected);
    await open.click();await validate();await close();
    await key('Enter');await validate();
    await key('End');assert.ok(await focus(menu.locator('a').last()));await close();
    await show(390);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    await tap(open);await validate();
    const prior=p.url();
    await tap(dock.locator('nav a[href="/trips"]'));
    await menu.waitFor({state:'hidden',timeout:1500});await wait(210);
    assert.equal(p.url(),prior);assert.ok(await focus(open));
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await record({id:'TM-003',url,mouse:true,enter:true,touch:true,outsideRestored:true,links:hrefs.length});
    await show(1440,900);
  }
  for(const [i,url] of hrefs.entries()){
    await goto('/community?feed=following');await open.click();await validate();
    await menu.locator('a').nth(i).click();await p.waitForURL('**'+url,{timeout:3000});
    await menu.waitFor({state:'hidden'});await wait(260);
    if(i===1)await p.locator('.tm-story-compose[open]').waitFor();
    await record({id:'TM-003',selected:url});
  }
  await goto('/community?feed=following');await p.locator('.tm-discover-authors').waitFor();
  await p.addStyleTag({content:'html{scrollbar-gutter:stable;overflow-y:scroll}'});
  const targets=['Cộng đồng','Khám phá','Chuyến đi','Tạo','Thông báo','Tin nhắn','Hồ sơ'];
  for(const width of [320,375,390,430]){
    await show(width);
    assert.equal(await dock.locator('.tm-nav-label:visible').count(),0);
    const cells=await dock.locator('.tm-nav-link:visible').evaluateAll(nodes=>nodes.map(n=>{
      const {width,height}=n.getBoundingClientRect();
      return [n.getAttribute('aria-label'),Math.floor(width),Math.floor(height),n.hasAttribute('aria-current') && getComputedStyle(n.parentElement,'::before').display !== 'none' && getComputedStyle(n).color !== getComputedStyle(n.nextElementSibling).color];
    }));
    assert.deepEqual(cells.map(c=>c[0]),targets);
    assert.ok(cells.every(c=>c[1]>=Math.min(44,Math.floor((width-27)/7))&&c[2]>=44));assert.ok(cells[0][3]);
    const utility=await dock.locator('.tm-mobile-links a:visible').evaluateAll(rows=>rows.map(n=>n.getAttribute('href')));
    assert.deepEqual(utility,['/notifications','/inbox','/profile']);
    await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await wait(180);
    const last=await p.locator('.tm-discover-authors .tm-actions a').last().boundingBox();
    const bar=await dock.boundingBox();
    assert.ok(Math.abs(bar.y)<1 && bar.height>=44 && last.y>=bar.y+bar.height);
    const clearance=Math.floor(p.viewportSize().height-last.y-last.height);
    await record({id:'TM-006',width,cells,clearance,utility});
    assert.ok(clearance>=0);
    if(width===320)await shot(p,'dock-320');
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await open.click();await validate();
    const loc=await geometry();
    await record({id:'TM-007',...loc});
    assert.ok(loc.left>=12 && loc.right<=loc.usable-12 && loc.links.every(h=>h>=44));
    if(width===390){assert.equal(loc.usable,375);await shot(p,'create-390')}
    await close();
  }
  await show(390);
  await open.click();await validate();
  for(const [width,height,scale] of [[844,390,1],[390,286,1],[390,844,2],[390,844,1]]){
    await show(width,height);
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:scale});await wait(330);
    const loc=await menu.evaluate(e=>{
      const r=e.getBoundingClientRect(),v=visualViewport;
      return [r.left-v.offsetLeft,v.offsetLeft+v.width-r.right,r.top-v.offsetTop,v.offsetTop+v.height-r.bottom].map(Math.round);
    });
    await record({id:'TM-007',width,height,scale,insets:loc});
    assert.ok(loc.every(n=>n>=0));
    for(let i=0;i<4;i++){
      await key(i?'ArrowDown':'Home');await wait(75);
      const ok=await menu.locator('a').nth(i).evaluate(n=>{
        const b=n.getBoundingClientRect();
        return document.activeElement===n && n.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
      });
      assert.ok(ok);
    }
    if(height===286)await shot(p,'short');
  }
  await close();await wait(260);
  for(const reducedMotion of ['no-preference','reduce']){
    await p.emulateMedia({reducedMotion});
    await p.evaluate(()=>{
      const frames=[];
      function read(t){
        const el=document.querySelector('#tm-create-actions');
        if(el)frames.push([Math.round(t),+getComputedStyle(el).opacity,el.inert]);
        window.frameId=requestAnimationFrame(read);
      }
      window.frameId=requestAnimationFrame(read);
      window.trace=()=>{cancelAnimationFrame(window.frameId);return frames};
    });
    await key('Enter');await validate();await close();await wait(260);
    const frames=await p.evaluate(()=>window.trace());
    assert.ok(frames.length && frames.some(r=>r[1]===1));
    assert.equal(frames.some(r=>r[1]>0&&r[1]<1),reducedMotion==='no-preference');
    await record({id:'TM-003',reducedMotion,frames});
    await open.dblclick({delay:25});await wait(300);assert.equal(await p.locator('#tm-create-actions').count(),0);
  }
  await appearance({p,login,record,shot,wait,cdp,show,goto});
}
async function appearance({p,login,record,shot,wait,cdp,show,goto}){
  await p.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
  await show(1440,900);await goto('/settings');
  await p.addInitScript(()=>{
    const snapshots=window.palettes=[];
    function inspect(){
      if(document.body && getComputedStyle(document.body).getPropertyValue('--tm-bg-canvas')){
        snapshots.push([document.documentElement.dataset.theme,getComputedStyle(document.body).backgroundColor]);
      }
      if(snapshots.length<32)requestAnimationFrame(inspect);
    }
    requestAnimationFrame(inspect);
  });
  const choice=p.locator('.tm-theme-options');
  const palette=async name=>{await p.waitForFunction(v=>document.documentElement.dataset.theme===v,name,{timeout:2000})};
  for(const [name,mode,system] of [['Sáng','light','dark'],['Tối','dark','light'],['Theo hệ thống','light','light']]){
    const item=choice.getByRole('button',{name,exact:true});
    await item.click();await p.emulateMedia({colorScheme:system});await palette(mode);
    assert.equal(await item.getAttribute('aria-pressed'),'true');
    await p.reload();await item.waitFor();await wait(380);
    const frames=await p.evaluate(()=>window.palettes);
    await record({id:'TM-005',name,mode,system,count:frames.length,colors:[...new Set(frames.map(s=>s.join(' ')))]});
    assert.ok(frames.length && frames.every(([theme,bg])=>theme===mode && bg===frames[0][1]));
    assert.equal(await item.getAttribute('aria-pressed'),'true');
    await shot(p,'theme-'+mode+'-'+system);
  }
  await p.emulateMedia({colorScheme:'dark'});await palette('dark');
  const actor=await login(1);
  const body='Những buổi chiều ở Huế, nắng đổ xuống bờ sông Hương. Đường phố yên ắng, mùi bưởi thoảng qua từng ngõ nhỏ. '.repeat(5).trim();
  const res=await actor.tab.request.post('/v1/community',{headers:actor.headers,data:{
    operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),kind:'status',body,visibility:'public',placeIds:['hoi-an'],mediaIds:[],guideId:null}});
  assert.ok(res.ok(),'text post '+res.status());
  await actor.tab.context().close();
  await goto('/community?feed=following');
  await p.getByRole('button',{name:'Theo dõi @demo-companion'}).click();
  const entries=p.locator('.tm-feed .tm-post .tm-post-body');
  const long=entries.filter({hasText:'Những buổi chiều'}).first();
  await long.waitFor();
  for(const colorScheme of ['dark','light']){
    await p.emulateMedia({colorScheme});await palette(colorScheme);
    for(const [width,height,scale] of [[1440,900,1],[720,450,2],[390,844,1]]){
      await show(width,height);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false});
      await wait(380);
      const more=long.locator('..').locator('.tm-caption-toggle').first();
      if(await more.isVisible()&&await more.getAttribute('aria-expanded')==='false')await more.click();
      await long.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await wait(300);
      const measures=await entries.evaluateAll(ns=>ns.map(n=>{
        const s=getComputedStyle(n);
        return [s.fontSize,s.lineHeight,n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight];
      }));
      await record({id:'TM-002',width,scale,colorScheme,measures});
      assert.ok(measures.length>=2 && measures.every(([size,line,w])=>size==='16px'&&line==='24px'&&w<=1));
      assert.equal(await long.evaluate(n=>n.scrollHeight-n.clientHeight),0);
      await shot(p,'text-'+colorScheme+'-'+width);
    }
  }
  await cdp.send('Emulation.clearDeviceMetricsOverride');
}
