import assert from 'node:assert/strict';
import {newPlan,ownerOf,joinPlan} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';
import {catalog} from '../../services/api/src/catalog.ts';

export async function run({p,wait,shot,f,record,login}){
  const owner=await ownerOf(p);
  const {path,add,trip,read,date}=await newPlan(owner);
  const place=[...catalog.values()].find(c=>c.name==='Vườn hoa thành phố Đà Lạt');
  await call(owner,'/v1/saved/place/'+place.id,{enabled:true},'PUT');
  await add({time:'07:30',title:'Ăn sáng',location:'Gần chợ',sharedNote:'Gặp nhau ở cổng phía nam'},'Chỉ mình tôi','breakfast');
  await add({time:'09:30',title:'Hồ Xuân Hương',placeId:'da-lat'},'','lake');
  const failures=[];
  p.on('pageerror',e=>failures.push(e.name));
  p.setDefaultTimeout(9000);
  const at=async(width,height,theme='light')=>{
    await p.setViewportSize({width,height});
    await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
  };
  const check=async(name,area)=>{
    await p.evaluate(()=>document.fonts.ready);await wait(370);
    const data=await p.evaluate(area=>{
      const rows=[...document.querySelectorAll(area)].map(el=>el.getBoundingClientRect()).filter(b=>b.width>1);
      const bottom=document.querySelector('.tm-mobile-bottom')?.getBoundingClientRect();
      const floor=bottom?.height?bottom.top:innerHeight;
      const root=document.documentElement;
      return {width:innerWidth,theme:root.dataset.theme,top:Math.round(rows[0]?.top??-1),count:rows.length,
        visible:rows.filter(r=>r.top+44<floor&&r.top>=0).length,overflow:root.scrollWidth-innerWidth,
        broken:[...document.images].filter(i=>i.complete&&i.currentSrc&&!i.naturalWidth).length};
    },area);
    await record({name,...data});
    if(data.overflow>1||!data.count||data.broken)failures.push(name);
    if(name.startsWith('plan-')){
      const toggle=p.locator('.tm-arrange-toggle');
      const collapsed=await toggle.isVisible();
      if(collapsed){
        assert.ok(!await p.locator('.tm-itinerary-actions').isVisible());
        await toggle.click();await p.locator('.tm-itinerary-actions').waitFor();
        await shot(p,name+'-actions');
      }
      const metrics=await p.evaluate(()=>{
        const days=document.querySelector('.tm-plan-day-list');
        const buttons=[...document.querySelectorAll('.tm-itinerary-actions button')];
        const row=document.querySelector('.tm-itinerary-page .tm-plan-line .tm-plan-row');
        return {daysOverflow:days.scrollWidth-days.clientWidth,actions:buttons.length,
          tooSmall:buttons.filter(b=>b.offsetWidth<44||b.offsetHeight<44).length,
          missingIcon:buttons.filter(b=>!b.querySelector('svg')?.getBoundingClientRect().width).length,
          firstStop:Math.round(row.getBoundingClientRect().top)};
      });
      await record({controls:name,...metrics});if(collapsed)await toggle.click();
      if(data.visible<1 || metrics.tooSmall || metrics.missingIcon || metrics.actions<3 ||
         metrics.daysOverflow>1 || (data.width===390 && data.visible<2))failures.push(name+' controls');
    }
    await shot(p,name);
  };
  const rows='.tm-plan-line .tm-plan-row';
  for(const [width,height,theme] of [[390,844,'light'],[390,844,'dark'],[320,700,'light'],[768,1024,'light'],[1024,768,'dark'],[1440,900,'light'],[1528,643,'dark']]){
    const tag=width+'-'+theme;
    await at(width,height,theme);
    await p.goto('/trips/'+f.tripId+'/planner');
    await p.locator(rows).nth(1).waitFor();await wait(450);
    await check('plan-'+tag,rows);
    if(width<1024)assert.equal(await p.getByRole('button',{name:'Xem bản đồ',exact:true}).count(),1);
    if(width===390||width===1440){
      await p.locator('.tm-plan-day-list button').nth(1).click();
      await check('second-'+tag,rows);
      await p.locator(rows).first().click();await p.locator('.tm-activity-note').waitFor();
      await check('edit-'+tag,'.tm-activity-note');
      await p.keyboard.press('Escape');
    }
    await p.goto('/community?feed=following');
    await p.locator('.tm-discover-authors article').first().waitFor();await wait(300);
    await check('following-'+tag,'.tm-discover-authors article');
    await p.locator('[data-create-trigger]:visible').click();
    await p.locator('#tm-create-actions:not([inert])').waitFor();await check('plus-'+tag,'#tm-create-actions a');
    await p.keyboard.press('Escape');
  }
  await at(390,844);
  await p.goto(path);await p.locator(rows).nth(1).waitFor();await wait(280);
  await check('pins',rows);
  await p.locator('.tm-plan-drawer summary').click();await check('tools','.tm-plan-kit button');
  await p.locator('.tm-plan-drawer summary').click();
  await p.locator('.tm-plan-day-list button').nth(1).click();
  await p.locator('.tm-start-saved').waitFor();await check('empty','.tm-start-saved');
  await p.locator('.tm-start-saved').click();await p.locator('.tm-activity-note').waitFor();
  await check('new','.tm-activity-note');
  await p.goto('/community?feed=following&questions=1');
  const panel=p.locator('.tm-question-watch');
  const authors=p.locator('.tm-discover-authors');
  await panel.waitFor();await authors.locator('article').first().waitFor();
  assert.ok((await panel.boundingBox()).y<(await authors.boundingBox()).y);
  await record({questionLinkFirst:true});
  await p.goto('/community?feed=following');
  await p.getByRole('button',{name:'Theo dõi @demo-companion'}).click();
  await p.locator('.tm-feed .tm-post').first().waitFor();
  await check('subscribed','.tm-feed .tm-post');
  assert.equal(await p.locator('.tm-daily-question').count(),0);
  const followingPosts=p.locator('.tm-feed .tm-post');
  assert.equal(await followingPosts.filter({has:p.locator('a[href="/u/demo-companion"]')}).count(),await followingPosts.count());
  const questions=p.getByRole('button',{name:'Câu hỏi đang theo dõi',exact:true});
  await questions.click();await p.getByRole('button',{name:'Cập nhật câu trả lời'}).waitFor();
  assert.equal(await questions.getAttribute('aria-expanded'),'true');
  await questions.click();assert.equal(await questions.getAttribute('aria-expanded'),'false');
  await record({questionToggle:true,onlyFollowingPosts:true});
  // Test navigation and mutation boundaries separately from the visual baseline.
  await p.goto(path.split('?')[0]);await p.locator(rows).nth(1).waitFor();
  const days=p.locator('.tm-plan-day-list button');
  await days.first().focus();await p.keyboard.press('ArrowRight');
  assert.ok(await days.nth(1).evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');await p.locator('.tm-start-saved').waitFor();
  assert.equal(new URL(p.url()).searchParams.get('day'),date(2));
  await p.reload();await p.locator('.tm-start-saved').waitFor();
  await days.first().click();await p.locator(rows).nth(1).waitFor();
  const reorder=p.getByRole('button',{name:'Xếp lại hoạt động',exact:true});
  const change=p.locator('.tm-day-order');
  if(!await reorder.isVisible())await p.locator('.tm-arrange-toggle').click();
  await reorder.click();await change.waitFor();
  const move=async()=>change.getByRole('button',{name:'Đưa xuống · Ăn sáng'}).click();
  await move();
  await check('reorder','.tm-day-order li');
  assert.ok((await change.innerText()).includes(date(1).split('-').reverse().join('/')));
  assert.equal((await read()).activities.find(x=>x.id==='breakfast').time,'07:30');
  await p.keyboard.press('Escape');await change.waitFor({state:'hidden'});
  assert.equal((await read()).activities.find(x=>x.id==='breakfast').time,'07:30');
  await reorder.click();await move();
  await change.getByRole('button',{name:'Áp dụng',exact:true}).click();
  await change.waitFor({state:'hidden'});
  await p.locator(rows).first().filter({hasText:'Hồ Xuân Hương'}).waitFor();
  assert.equal((await read()).activities.find(x=>x.id==='breakfast').time,'09:30');
  await record({keyboard:true,explicitDayReload:true,oneTapReorder:true,cancelUnchanged:true,applied:true});
  const viewer=await joinPlan(owner,login,trip,2,'VIEWER');
  try {
    const page=viewer.tab;
    await page.setViewportSize({width:390,height:844});
    await page.goto(path);await page.locator('.tm-reader-day').first().waitFor();await wait(380);
    await shot(page,'reader');
    assert.equal(await page.locator('.tm-appointment,.tm-itinerary-tools,.tm-plan-costs,.tm-activity-note').count(),0);
    assert.ok(!(await page.locator('main').innerText()).includes('Chỉ mình tôi'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await record({readOnly:true,privateNoteHidden:true});
  }finally{await viewer.tab.context().close()}
  await p.bringToFront();
  const active=await newPlan(owner,{startDate:date(-1),endDate:date(12)});
  await active.add({date:date(0),time:'14:00',title:'Hoạt động hôm nay',placeId:'da-lat'},'','current');
  await p.goto(active.path.split('?')[0]);await p.locator(rows).first().waitFor();
  assert.equal(await days.nth(1).getAttribute('aria-current'),'date');
  await days.nth(1).focus();await p.keyboard.press('End');await p.keyboard.press('Enter');
  await p.locator('.tm-day-start').waitFor();
  assert.equal(new URL(p.url()).searchParams.get('day'),date(12));
  await check('long-trip','.tm-day-start');
  assert.ok(await days.last().evaluate(b=>{
    const {left,right}=b.getBoundingClientRect(),box=b.parentElement.getBoundingClientRect();
    return left>=box.left-1 && right<=box.right+1;
  }));
  await p.goto(active.path.split('?')[0]+'?stop=current');await p.locator('.tm-plan-row[aria-current=location]').waitFor();
  assert.equal(await days.nth(1).getAttribute('aria-current'),'date');
  await record({activeLocalDay:true,longTripKeyboard:true,stopLinkFirst:true});
  await at(320,700);
  await p.goto('/trips/'+f.tripId+'/planner');
  await p.locator(rows).first().waitFor();
  await p.addStyleTag({content:'html {font-size:125% !important}'});
  await check('large-planner',rows);
  const bigTextOverflow=await p.locator('.tm-plan-day-list').evaluate(list=>list.scrollWidth-list.clientWidth);
  await record({bigTextOverflow});assert.ok(bigTextOverflow<=1);
  await p.locator(rows).first().click();
  await p.locator('.tm-activity-note').waitFor();
  await check('large-editor','.tm-activity-note');
  await p.keyboard.press('Escape');
  await p.goto('/community?feed=following');
  await p.locator('.tm-feed .tm-post').first().waitFor();
  await p.addStyleTag({content:'html {font-size:125% !important}'});
  await check('large-subscribed','.tm-feed .tm-post');
  const start=await p.locator('.tm-feed .tm-post').first().boundingBox();
  assert.ok(start.y<200,'large text following at '+start.y);
  const tools=await p.locator('.tm-feed-tools').first().boundingBox();
  assert.ok(tools.height<65,'wrapped toolbar at 125%');
  await p.locator('[data-create-trigger]:visible').click();
  await p.locator('#tm-create-actions:not([inert])').waitFor();
  await check('large-plus','#tm-create-actions a');
  await p.keyboard.press('Escape');
  await record({failures});assert.deepEqual(failures,[]);
}
