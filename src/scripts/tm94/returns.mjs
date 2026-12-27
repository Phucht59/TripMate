import assert from 'node:assert/strict';
import {ownerOf,newPlan,key} from './trip-fixture.mjs';
import {call,makePhotoPost} from '../m6-pilot.mjs';

export async function run({p:root,login,wait,baseURL,browser,shot,record}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const me=await ownerOf(root);
  const friend=await login(1),third=await login(2);
  const civil=n=>new Date(Date.now()+7*3600000+n*86400000).toISOString().slice(0,10);
  const now=await newPlan(me,{startDate:civil(-1),endDate:civil(1)});
  await now.add({date:civil(-1),title:'Đi bộ ven hồ',placeId:'da-lat'});
  const past=await newPlan(me,{title:'Một ngày bên hồ',startDate:civil(-4),endDate:civil(-3)});
  await past.add({date:civil(-4),title:'Ghé hồ',placeId:'da-lat'},'','lake');
  await past.apply({action:'check-in',stopId:'lake',confirmedEarly:true});
  for(const [name,label,body,place] of [
    ['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0','Một ngày ở Cửa Vạn','ha-long'],
    ['m6-rock','Đảo · Radek Kucharski · CC BY 2.0','Giữa những đảo đá','ha-long'],
    ['da-lat','Hồ Xuân Hương','Sáng bên hồ','da-lat']
  ])await makePhotoPost(me,{body,files:[[name,label]],placeIds:[place],sharedVisit:place});
  const post=(actor,body,purpose,visibility='public')=>call(actor,'/v1/community',{
    operationId:key(),body,purpose,kind:'status',placeIds:['da-lat'],guideId:null,visibility,mediaIds:[]});
  const ask=await post(friend,'Đà Lạt sáng sớm nên ghé đâu để ngắm hồ?','question');
  await post(third,'Có xe điện dọc hồ vào buổi sáng.');
  await post(friend,'Chỉ dành cho nhật ký riêng',undefined,'private');
  for(let i=0;i<3;i++)await post(me,'Ghi chú của tôi '+i);
  const latest=await post(me,'Bài vừa đăng');
  const state=await root.context().storageState({indexedDB:true});
  const issues=[];
  for(const width of [390,1440,320]){
    const mobile=width<1024;
    const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,storageState:state,
      viewport:{width,height:width===320?664:mobile?844:900},isMobile:mobile,hasTouch:mobile,timezoneId:'Asia/Ho_Chi_Minh',
      locale:'vi-VN',colorScheme:width===390?'light':'dark',reducedMotion:width===320?'reduce':'no-preference'});
    const p=await context.newPage();
    const press=target=>mobile?target.first().tap():target.first().click();
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>issues.push(e.message));
    const check=async(name,run)=>{
      try{
        await run();
        await wait(350);
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        await shot(p,name+'-'+width);
        assert.ok(overflow<=1,'overflow '+overflow);
        await record({name,width,overflow});
      }catch(error){
        const reason=error.message.slice(0,220);
        console.log(width,name,reason);
        issues.push({name,width,reason});
        await shot(p,name+'-fail-'+width);
        await record({name,width,reason});
      }
    };
    try{
      await check('feed',async()=>{
        await p.goto('/community');
        const tiles=p.locator('.tm-feed .tm-post[data-feed-id]');
        await tiles.nth(4).waitFor();
        const ids=()=>tiles.evaluateAll(items=>items.map(item=>item.dataset.feedId));
        const first=await ids();
        assert.ok(first.slice(0,3).includes(ask.id),'question missing from opening rows');
        assert.equal(new Set(first).size,first.length);
        assert.equal(await p.getByText('Chỉ dành cho nhật ký riêng').count(),0);
        const sort=p.locator('.tm-feed-order select');
        await sort.selectOption('recent');
        assert.equal((await ids())[0],latest.id);
        await sort.selectOption('unread');
        await tiles.first().evaluate(node=>node.scrollIntoView({block:'center'}));
        await wait(1500);
        assert.deepEqual(await ids(),first,'no reordering in place');
        await press(p.locator('.tm-order-status .tm-inline-action'));
        const refreshed=await ids();
        assert.notEqual(refreshed[0],first[0],'read post remained first after refresh');
        assert.deepEqual(new Set(refreshed),new Set(first));
        await sort.selectOption('suggested');
        await p.evaluate(()=>window.scrollTo(0,0));
        assert.deepEqual(await ids(),first);
      });
      await check('profile',async()=>{
        await p.goto('/profile?view=photos');
        await p.locator('.tm-profile-grid img').first().waitFor();
        await press(p.locator('.tm-profile-tabs button').nth(2));
        await p.locator('.tm-visit-stage').waitFor();
        const buttons=p.locator('.tm-studio-places button');
        await buttons.nth(1).waitFor();
        await press(buttons.nth(1));
        await p.locator('.tm-visit-gallery .tm-profile-grid img').first().waitFor();
      });
      await check('story',async()=>{
        await p.goto('/profile');
        await press(p.getByRole('button',{name:'Tạo tin',exact:true}));
        const dialog=p.locator('.tm-story-compose[open]');
        await dialog.locator('input[type=file]').setInputFiles('apps/web/public/assets/catalog/da-lat.webp');
        await dialog.locator('.tm-story-fit').waitFor();
        await press(dialog.getByText('Lấp đầy',{exact:true}));
        await dialog.locator('input[type=range]').waitFor();
        await press(dialog.getByText('Trọn ảnh',{exact:true}));
        assert.equal(await dialog.locator('.tm-story-preview img').evaluate(e=>getComputedStyle(e).objectFit),'contain');
        assert.equal(await dialog.locator('input[type=range]').count(),0);
      });
      await check('trips',async()=>{
        await p.goto('/trips');
        await p.locator('.tm-card-next').first().waitFor();
      });
      await check('planner',async()=>{
        let release, before;
        const ready=new Promise(resolve=>{release=resolve;});
        const places=/\/v1\/places(\?|$)/;
        const delay=async route=>{
          await ready;
          if(!route.request().failure())await route.continue();
        };
        const action=p.locator('.tm-day-start .tm-add-day-stop');
        if(!mobile){
          await p.goto('about:blank');
          await p.route(places,delay);
        }
        try{
          await p.goto('/trips/'+now.id+'/planner?day='+civil(0));
          if(!mobile){
            await p.locator('.tm-itinerary-page > .tm-atlas[aria-busy=true]').waitFor();
            await action.waitFor();
            await wait(360);
            before=await action.boundingBox();
            await shot(p,'planner-pending-'+width);
          }
        }finally{
          release();
          if(!mobile)await p.unrouteAll({behavior:'wait'});
        }
        const idea=p.locator('.tm-day-choice .tm-start-saved');
        await idea.waitFor();
        if(!mobile){
          await p.locator('.tm-itinerary-page > .tm-atlas:not([aria-busy=true])').waitFor();
          await wait(360);
          const after=await action.boundingBox();
          assert.ok(before && after);
          const shift=Math.max(Math.abs(after.x-before.x),Math.abs(after.y-before.y));
          console.log('Planner button shift',shift);
          assert.ok(shift<=2,'planner button moved '+shift+'px');
        }
        const previous=await idea.innerText();
        await press(p.locator('.tm-day-choice .tm-icon-button'));
        const next=await idea.innerText();
        assert.notEqual(next,previous);
        await press(p.locator('.tm-trip-tabs a[href*="/memories"]'));
        await p.waitForURL('**/memories*');
        await press(p.locator('.tm-trip-tabs a[href*="/planner"]'));
        await idea.waitFor();
        assert.equal(await idea.innerText(),next);
        assert.equal((await now.read()).activities.length,1);
      });
      await check('recap',async()=>{
        await p.goto('/trips/'+past.id+'/memories');
        await press(p.getByRole('button',{name:'Tổng kết',exact:true}));
        await press(p.getByRole('button',{name:'Bắt đầu từ các điểm này',exact:true}));
        assert.ok(await p.locator('input[name=recapTitle]').inputValue());
        assert.equal(await p.locator('input[name=place]:checked').count(),1);
        assert.equal(await p.locator('input[name=cost]:checked').count(),0);
        assert.ok(!(await call(me,past.trip+'/recap')).draft);
      });
      await check('settings',async()=>{
        await p.goto('/settings');
        await p.locator('.tm-settings-nav nav small').first().waitFor({state:'attached'});
      });
      await check('privacy',async()=>{
        await p.goto('/settings/privacy');
        const stats=p.getByRole('checkbox',{name:'Thống kê riêng những lần quay lại'});
        assert.equal(await stats.isChecked(),false);
        await stats.check();await p.getByText(/Gợi ý đã mở/).waitFor();
        await stats.uncheck();
        assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('tripmate.metrics.local.')).length),0);
      });
      await check('notices',async()=>{
        await p.goto('/settings/notifications');
        await press(p.locator('.tm-settings-content a[href="/notifications"]'));
        await p.locator('.tm-notice-mode').waitFor();
        if(!mobile)await p.locator('dialog.tm-notice-drawer[open]').waitFor();
      });
      await check('saved',async()=>{
        await p.goto('/saved');await p.locator('.tm-saved-body').waitFor();await wait(400);
      });
      await check('expense',async()=>{
        await p.goto('/trips/'+now.id+'/expenses');await p.locator('.tm-spend-card').waitFor();
      });
      await check('place',async()=>{
        await p.goto('/places/hoi-an');await p.locator('.tm-place-tasks').waitFor();
      });
    }finally{await context.close();}
  }
  await record({complete:true,issues});
  assert.deepEqual(issues,[]);
}
