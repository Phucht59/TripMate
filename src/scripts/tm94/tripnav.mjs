import assert from 'node:assert/strict';
import { newPlan, ownerOf } from './trip-fixture.mjs';

// Enter from the trip list using the same route as a returning member.
// A second, empty day exercises the add buttons and the map simultaneously.
export async function run({p,baseURL,wait,record,shot}) {
  assert.equal(baseURL, 'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-tripmate-foundation');
  const owner = await ownerOf(p);
  const day = n=>new Date(Date.now()+7*3600000+n*86400000).toISOString().slice(0,10);
  const trip = await newPlan(owner,{title:'QA TripMate – Đà Lạt',startDate:day(-1),endDate:day(0)});
  await trip.add({title:'Cà phê buổi sáng',date:day(-1),time:'08:30',placeId:'da-lat'});
  await trip.add({title:'Tản bộ ven hồ',date:day(-1),time:'16:30'});
  const issues=[];
  p.on('pageerror',e=>issues.push(e.message));
  p.setDefaultTimeout(6500);
  await p.emulateMedia({colorScheme:'dark'});
  const side=p.locator('header.tm-topbar'),toggle=side.locator('.tm-side-toggle');
  const tabs=p.locator('.tm-trip-tabs');
  const dayButtons=p.locator('.tm-plan-day-list button');
  const size=async (name,mode,width)=>{
    await wait(420);
    const geometry=await p.evaluate(()=>{
      const el=q=>document.querySelector(q);
      const box=q=>{const r=el(q)?.getBoundingClientRect();return r&&[r.x,r.y,r.width,r.height].map(Math.round)};
      const nav=el('.tm-shell > header.tm-topbar');
      const bad=[];
      for(const b of document.querySelectorAll('.tm-trip-header :is(a,button),.tm-topbar .tm-side-toggle,.tm-plan-toolbar>button,.tm-day-start button')){
        const r=b.getBoundingClientRect();if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||b.closest('[inert]'))continue;
        if(r.left< -1||r.right>innerWidth+1||(!b.closest('.tm-topbar')&&r.left<nav.getBoundingClientRect().right-1))bad.push(b.className);
      }
      return {side:el('.tm-shell')?.dataset.side,rail:box('.tm-topbar'),main:box('.tm-main'),header:box('.tm-trip-header'),
        tabs:box('.tm-trip-tabs'),atlas:box('.tm-plan-layout>.tm-atlas'),dock:box('.tm-mobile-bottom'),active:el('.tm-topbar nav a[aria-current]')?.pathname,
        overflow:document.documentElement.scrollWidth-innerWidth,bad};
    });
    await shot(p,name+'-'+mode+'-'+width);
    const {side:state,rail,main,active,overflow,bad,dock}=geometry;
    const ok=mode==='phone' ? !rail[2]&&dock[2]>0 :
      state===mode && rail[0]===0 && rail[1]===0 && rail[3]===p.viewportSize().height &&
      (mode==='compact'?rail[2]===76:rail[2]>170) && main[0]>=rail[2]-1 && active==='/trips';
    await record({name,mode,width,...geometry});
    if(!ok||overflow>1||bad.length)issues.push({name,mode,width,...geometry});
  };
  for(const [width,height] of [[1536,696],[1440,900],[1280,720],[1024,768],[1920,880],[390,844],[320,650]]){
    await p.setViewportSize({width,height});
    const mobile=width<1024;
    await p.goto('/trips');
    const open=p.locator('a[href*="/trips/'+trip.id+'/planner"]:visible').first();
    await open.waitFor();
    if(!mobile && await toggle.getAttribute('aria-expanded')==='false'){await toggle.click();await wait(320)}
    await open.click();await dayButtons.first().waitFor();
    if(await dayButtons.nth(1).getAttribute('aria-current')===null)await dayButtons.nth(1).click();
    await p.locator('.tm-day-start').first().waitFor();
    for(const mode of mobile?['phone']:['full','compact']){
      if(mode==='compact'){
        await toggle.click();await wait(350);
        if(width===1536){await p.reload();await dayButtons.first().waitFor()}
      }
      await size('planner',mode,width);
      if((width===1536 || width===390) && mode!=='compact'){
        const choice=p.locator('.tm-day-choice .tm-start-saved');
        await choice.waitFor();
        const label=choice.locator('span');
        const name=()=>label.evaluate(el=>el.lastChild.textContent);
        const first=await name();
        assert.notEqual(first,'Hồ Xuân Hương');
        await p.locator('.tm-day-choice .tm-icon-button').click();
        const next=await name();
        assert.ok(next && next!==first && next!=='Hồ Xuân Hương');
        await choice.click();
        const title=p.locator('.tm-activity-note .tm-writing-title input');
        await title.waitFor();await wait(400);
        assert.equal(await title.inputValue(),next);
        await shot(p,'draft-'+width);
        // On desktop Esc focuses the close button when the draft isn't blank.
        if(mobile)await p.keyboard.press('Escape');
        else await p.locator('.tm-planner-inspector header button').click();
        await title.waitFor({state:'hidden'});
        assert.equal((await trip.read()).activities.length,2);
        await record({name:'review-suggestion',width,first,next,persisted:false});
      }
      if(width===1536||width===1024||width===390){
        await dayButtons.first().click();await wait(310);
        await size('filled',mode,width);
        await dayButtons.nth(1).click();await wait(330);
        if(!mobile){
          await side.locator('[data-create-trigger]').click();
          await p.locator('#tm-create-actions:not([inert])').waitFor();await wait(320);
          await shot(p,'create-'+mode+'-'+width);await p.keyboard.press('Escape');await wait(280);
          await side.locator('a[href^="/notifications"]').click();
          const drawer=p.locator('dialog.tm-dialog-drawer[open]');await drawer.waitFor();await wait(380);
          const x=(await drawer.boundingBox()).x,rail=(await side.boundingBox()).width;
          if(Math.abs(x-rail)>1)issues.push({width,mode,x,rail});
          await shot(p,'notices-'+mode+'-'+width);
          await p.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});await wait(400);
        }
        await p.locator('button[aria-label="Thêm hoạt động"]:visible').first().click();await wait(580);
        await shot(p,'editor-'+mode+'-'+width);
        await p.keyboard.press('Escape');await wait(360);
      }
      for(const tab of ['expenses','memories','members','planner']){
        const link=tabs.locator('a[href*="/'+tab+'"]');
        await link.click();await tabs.locator('a[href*="/'+tab+'"][aria-current]').waitFor();
        if(tab==='planner')await dayButtons.first().waitFor();
        await size(tab==='planner'?'back':tab,mode,width);
      }
      if(mode==='compact'){
        await side.locator('a[href="/trips"]').click();await open.waitFor();
        assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      }
    }
    if(width===1536 || width===390){
      await p.goto('/trips');
      await p.locator('.tm-trip-hub-card').filter({has:open}).locator('.tm-day-launch').click();
      const place=p.locator('.tm-today-idea');
      await place.waitFor();await wait(500);
      const href=await place.getAttribute('href');
      assert.ok(href?.startsWith('/places/') && href!=='/places/da-lat');
      await shot(p,'today-'+width);
      await place.click();
      await p.locator('.tm-place-page').waitFor();
      assert.equal(new URL(p.url()).pathname,href);
      await p.goBack();await place.waitFor();
      assert.equal(await place.getAttribute('href'),href);
      await record({name:'today-return',width,href});
    }
    console.log('tripnav',width,issues.length);
  }
  await record({complete:true,issues});
  assert.deepEqual(issues,[]);
}
