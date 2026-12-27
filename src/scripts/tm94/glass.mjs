import assert from 'node:assert/strict';
import {newPlan,ownerOf} from './trip-fixture.mjs';

export async function run({p,cdp,wait,record,shot}) {
  const errors=[];
  p.on('pageerror',e=>errors.push(e.name));
  const {path,add}=await newPlan(await ownerOf(p));
  await add({title:'Cà phê bên hồ',time:'08:30',placeId:'da-lat'});
  p.setDefaultTimeout(9500);
  const open=p.locator('[data-create-trigger]:visible');
  const menu=p.locator('#tm-create-actions');
  const bar=p.locator('.tm-mobile-bottom nav');
  const days=p.locator('.tm-plan-day-list button');
  const pressed=p.locator('.tm-community-header button[aria-pressed=true]');
  const overflow=()=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  const glass=loc=>loc.evaluate(el=>{
    const style=getComputedStyle(el);
    return {blur:style.backdropFilter,fill:style.backgroundColor,motion:style.transitionDuration};
  });
  const slide=loc=>loc.evaluate(n=>getComputedStyle(n,'::after').animationName);
  try{
    for(const width of [390,1440,320,1024]){
      const mobile=width<1024;
      await p.setViewportSize({width,height:mobile?844:900});
      await p.emulateMedia({colorScheme:width===390||width===1024?'light':'dark',reducedMotion:'no-preference'});
      await p.goto('/community?feed=for-you');
      await p.locator('.tm-post').first().waitFor();
      await p.locator('.tm-community-header button').nth(1).click();
      await p.waitForURL('**/community?feed=following');
      await wait(390);
      assert.equal(await slide(pressed),'tm-selection-slide');
      await open.click();await menu.waitFor();await wait(370);
      const style=await glass(menu);
      assert.match(style.blur,/blur/);
      assert.equal(await menu.locator('svg').count(),0);
      assert.ok(await menu.locator('a').evaluateAll(links=>links.length===4 && links.every(n=>n.offsetHeight>=44)));
      assert.ok(await overflow()<=1);
      await shot(p,'menu-'+width);
      await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
      assert.ok(await open.evaluate(e=>e===document.activeElement));
      if(mobile)assert.match((await glass(bar)).blur,/blur/);
      else {
        await p.locator('.tm-topbar nav a[href="/trips"]').click();
        await p.waitForURL('**/trips');
        assert.equal(await slide(p.locator('.tm-topbar nav [aria-current]')),'tm-selection-slide');
      }
      await p.goto(path);await days.nth(1).waitFor();await wait(400);
      await shot(p,'planner-'+width);
      await days.nth(1).click();await wait(360);
      assert.equal(await slide(days.nth(1)),'tm-selection-slide');
      assert.ok(await overflow()<=1);
      await p.emulateMedia({reducedMotion:'reduce'});
      await days.first().click();
      assert.equal(await slide(days.first()),'none');
      await record({width,style,day:true,source:true,reduceMotion:true});
    }
    await p.setViewportSize({width:390,height:844});
    await cdp.send('Emulation.setEmulatedMedia',{features:[
      {name:'prefers-reduced-transparency',value:'reduce'},{name:'prefers-reduced-motion',value:'reduce'}]});
    await p.goto('/community');await open.click();await menu.waitFor();
    const solid=await glass(menu);
    assert.equal(solid.blur,'none');assert.equal((await glass(bar)).blur,'none');
    assert.equal((await glass(p.locator('.tm-mobile-bottom'))).fill,'rgba(0, 0, 0, 0)');
    assert.equal(solid.motion,'0s');assert.deepEqual(errors,[]);
    await record({solid,errors});await shot(p,'solid');
  }catch(error){await shot(p,'failure').catch(()=>{});throw error}
}
