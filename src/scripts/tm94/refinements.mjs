import assert from 'node:assert/strict';
import {ownerOf,newPlan} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';
export async function run({p:root,f,baseURL,browser,shot,record,wait}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const owner=await ownerOf(root);
  const plan=await newPlan(owner,{title:'Phố Hội đêm đèn lồng'});
  await plan.add({title:'Đi dạo phố cổ',placeId:'hoi-an'});
  await newPlan(owner,{title:'Đà Lạt trong mưa'});
  for(const id of ['hoi-an','da-lat'])await call(owner,'/v1/saved/place/'+id,{enabled:true},'PUT');
  const state=await root.context().storageState({indexedDB:true});
  const title=(await call(owner,'/v1/inbox/'+f.threadId)).title;
  const term=title.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLowerCase();
  for(const width of [390,1440,320]){
    const mobile=width<1024;
    const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,storageState:state,
      viewport:{width,height:width===320?664:mobile?844:900},isMobile:mobile,hasTouch:mobile,timezoneId:'Asia/Ho_Chi_Minh',
      locale:'vi-VN',colorScheme:width===390?'light':'dark',reducedMotion:width===320?'reduce':'no-preference'});
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(8500);
    p.on('pageerror',e=>errors.push(e.message));
    const press=el=>mobile?el.first().tap():el.first().click();
    const button=name=>p.getByRole('button',{name,exact:true});
    const picture=async name=>{
      await wait(390);
      await shot(p,name+'-'+width);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflows '+width);
      await record({name,width,errors});
    };
    try{
      await p.goto('/community?feed=groups');
      const search=p.locator('.tm-group-index input');
      await search.fill('zzzz000');
      await press(p.locator('.tm-group-index button'));
      await search.fill(term);
      await p.locator('.tm-group-boards a[href*="groupId="]').first().waitFor();
      await picture('groups');
      await p.goto('/inbox');
      const filter=p.locator('.tm-unread-filter');
      const field=p.locator('.tm-directory-search input');
      await field.fill(term);
      await p.locator('.tm-thread-link[href="/inbox/'+f.threadId+'"]').waitFor();
      await picture('inbox');
      await press(filter);
      assert.equal(await filter.getAttribute('aria-pressed'),'true');
      await press(filter);
      assert.equal(await filter.getAttribute('aria-pressed'),'false');
      await p.goto('/trips/'+f.tripId+'/members');
      await press(p.locator('.tm-roster-heading button'));
      await p.locator('.tm-roster-roles').waitFor();
      await picture('members');
      await press(p.locator('.tm-roster-heading button'));
      await p.locator('.tm-roster-roles').waitFor({state:'hidden'});
      await p.goto('/saved');
      await press(button('Chọn điểm dừng'));
      const choices=p.locator('.tm-compare-plan select');
      await choices.selectOption(plan.id);
      const hide=p.locator('.tm-compare-filter');
      await hide.waitFor();
      const count=()=>p.locator('.tm-saved-check input').count();
      const before=await count();
      assert.ok(before>=2);
      await press(hide);
      await picture('saved');
      assert.equal(await count(),before-1);
      await press(hide);
      assert.equal(await count(),before);
      assert.deepEqual(errors,[]);
    }catch(e){await shot(p,'fail-'+width);throw e}
    finally{await context.close()}
  }
}
