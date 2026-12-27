import assert from 'node:assert/strict';

const primary = ['community','explore','trips','profile'];
const extra = ['today','saved','notifications','inbox','settings'];
const screens = {
  community:'.tm-feed-page', explore:'.tm-discover-page', trips:'.tm-trips-home',
  profile:'.tm-profile-tabs', today:'.tm-today-header', saved:'.tm-saved-body',
  notifications:'.tm-notice-mode', inbox:'.tm-inbox-list', settings:'.tm-settings-nav',
};

// Check the actual painted area of controls. Offscreen slides inside carousels
// do not count as covered by the rail when their scrollport clips them.
function inspectBar(bar) {
  const rect=bar.getBoundingClientRect();
  const desktop=bar.matches('header');
  const topEdge=document.querySelector('.tm-mobile-utility')?.getBoundingClientRect().bottom??0;
  const covered=[];
  for (const node of document.querySelectorAll('.tm-main :is(h1,h2,a[href],button,summary,input,textarea,select,[role=tab])')) {
    const box=node.getBoundingClientRect();
    if (box.width<5 || box.height<5 || box.bottom<=0 || box.top>=innerHeight || box.right<=0 ||
        node.closest('[inert],[hidden],[aria-hidden=true]') || !node.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
    let left=box.left, top=box.top;
    if (desktop ? left>=rect.right-1 : top>=topEdge-1) continue;
    for (let parent=node.parentElement; parent && parent!==document.body; parent=parent.parentElement) {
      const css=getComputedStyle(parent);
      if (css.overflowX!=='visible') left=Math.max(left,parent.getBoundingClientRect().left);
      if (css.overflowY!=='visible') top=Math.max(top,parent.getBoundingClientRect().top);
    }
    if (left>=box.right || top>=box.bottom) continue;
    if (desktop ? left<rect.right-1 : (scrollY<2 && top<topEdge-1)) {
      covered.push({node:node.className||node.tagName,left:Math.round(left),top:Math.round(top)});
    }
  }
  return {position:getComputedStyle(bar).position,left:rect.left,top:rect.top,barWidth:rect.width,bottomGap:innerHeight-rect.bottom,
    right:rect.right,overflow:document.documentElement.scrollWidth-innerWidth,covered:covered.slice(0,6)};
}

export async function run({p,baseURL,wait,shot,record}) {
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  p.setDefaultTimeout(5000);
  const issues=[];
  p.on('pageerror',error=>issues.push({error:error.message}));
  const rail=p.locator('.tm-shell[data-side] > header.tm-topbar');
  const dock=p.locator('.tm-mobile-bottom');
  const toggle=rail.locator('.tm-side-toggle');
  const expanded=async()=>await toggle.getAttribute('aria-expanded')==='true';
  const visibleInViewport=async node=>node.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.left>=-1 && r.right<=innerWidth+1 && r.top>=-1 && r.bottom<=innerHeight+1;
  });
  const inspect=async(bar,width,route,view=route)=>{
    await p.locator('.tm-main '+screens[route]).first().waitFor();
    await wait(250);
    await shot(p,view+'-'+width);
    const data=await bar.evaluate(inspectBar);
    await record({width,route,view,...data});
    const anchored=width>=1024 ? data.position==='fixed' && Math.abs(data.left)<2 :
      data.position==='fixed' && data.bottomGap>=-1 && data.bottomGap<36 && data.right<=width+1;
    if (!anchored || data.overflow>1 || data.covered.length) issues.push({width,route,view,...data});
  };
  try {
    for (const [width,height] of [[1440,900],[1024,720],[390,844],[320,640]]) {
      const desktop=width>=1024, bar=desktop?rail:dock;
      await p.setViewportSize({width,height});
      await p.goto('/community');
      await bar.locator('[data-create-trigger]').waitFor();
      if (desktop) {
        await toggle.waitFor();
        if (!await expanded()) { await toggle.click(); await wait(350); }
        const links=rail.locator('.tm-nav-link:visible');
        assert.equal(await links.count(),10);
        assert.equal(await links.locator('.tm-nav-label:visible').count(),10);
        assert.ok(await links.evaluateAll(xs=>xs.every(x=>x.getAttribute('aria-label')?.trim())));
        const full=(await rail.boundingBox()).width;
        await toggle.click(); await wait(350);
        assert.equal(await toggle.getAttribute('aria-expanded'),'false');
        const narrow=(await rail.boundingBox()).width;
        assert.ok(narrow<full);
        await p.reload(); await toggle.waitFor(); await wait(250);
        assert.equal(await toggle.getAttribute('aria-expanded'),'false');
        assert.ok(Math.abs((await rail.boundingBox()).width-narrow)<2);
        assert.equal(await links.count(),10);
        await inspect(rail,width,'community','compact');
        await toggle.click(); await wait(350);
        assert.ok(await expanded());
        assert.ok(Math.abs((await rail.boundingBox()).width-full)<2);
      } else {
        const links=dock.locator('nav > a:visible');
        assert.deepEqual(await links.evaluateAll(links=>links.map(a=>a.pathname)),primary.map(n=>'/'+n));
        const utility=p.locator('.tm-mobile-utility nav a:visible');
        assert.deepEqual(await utility.evaluateAll(links=>links.map(a=>a.pathname)),['/today','/saved','/notifications','/inbox']);
        assert.ok(await p.locator('.tm-mobile-utility .tm-brand').isVisible());
        for (const action of [...await links.all(),...await utility.all(),dock.locator('[data-create-trigger]')]) {
          assert.ok(await visibleInViewport(action),'Navigation action outside '+width);
        }
        assert.equal(await dock.locator('.tm-more-mobile').count(),0);
        assert.equal(await dock.locator('.tm-mobile-links a:visible').count(),0);
        const center=await dock.locator('[data-create-trigger]').boundingBox();
        assert.ok(center.x>width*.7 && center.width>=44 && center.height>=44);
        const centers=await dock.locator('svg:visible').evaluateAll(icons=>icons.map(icon=>{
          const {y,height}=icon.getBoundingClientRect();return y+height/2;
        }));
        assert.ok(Math.max(...centers)-Math.min(...centers)<2,'bottom buttons aligned '+centers);
      }
      await inspect(bar,width,'community');
      const create=bar.locator('[data-create-trigger]');
      await create.click();
      const actions=p.locator('#tm-create-actions:not([inert])');
      await actions.waitFor(); await wait(220);
      await shot(p,'create-'+width);
      assert.ok(await visibleInViewport(actions));
      await p.keyboard.press('Escape'); await actions.waitFor({state:'hidden'});
      assert.ok(await create.evaluate(el=>el===document.activeElement));
      const initial=(await bar.boundingBox()).y;
      await p.evaluate(()=>window.scrollTo({top:350,behavior:'instant'})); await wait(150);
      assert.ok(Math.abs((await bar.boundingBox()).y-initial)<2);
      if(!desktop){
        const links=await dock.locator('nav a').evaluateAll(items=>items.map(a=>a.getBoundingClientRect().width));
        assert.ok(links.length===4&&links.every(size=>size>=44),'all four destinations stay tappable on scroll');
      }
      await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      const routes=width===320 ? ['explore','settings'] : [...primary.slice(1),...extra];
      for (const route of routes) {
        if (!desktop && route==='settings') await p.goto('/settings');
        else if (!desktop && extra.includes(route)) await p.locator('.tm-mobile-utility nav a[href^="/'+route+'"]').click();
        else await bar.locator('a.tm-nav-link[href^="/'+route+'"]').click();
        await p.waitForURL(url=>url.pathname==='/'+route);
        if(desktop && route==='notifications'){
          const drawer=p.locator('dialog.tm-dialog-drawer[open]');
          await drawer.locator('.tm-notice-mode').waitFor();await wait(360);
          await shot(p,route+'-'+width);
          const panel=await drawer.boundingBox(),side=await rail.boundingBox();
          assert.ok(Math.abs(panel.x-side.width)<=1 && side.width>150 && panel.x+panel.width<=width);
          const activeBehind=rail.locator('.tm-nav-link[aria-current]:not([href^="/notifications"])');
          assert.ok(await activeBehind.evaluateAll(items=>items.every(el=>getComputedStyle(el,'::after').display==='none')));
          await record({route,width,drawer:panel.x});
          await p.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});await wait(350);
          assert.ok(await expanded());
          continue;
        }
        await inspect(bar,width,route);
      }
    }
    assert.deepEqual(issues,[]);
  } catch (error) {
    await shot(p,'failure').catch(()=>{});
    throw error;
  }
}
