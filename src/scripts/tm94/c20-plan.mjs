// Automated feasibility check only. Never touch a participant record or claim a person finished.
import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';

export async function planCheck(env,fixture){
  assert.equal(process.argv[2],'--preview-smoke');
  const expected=['da-lat','vn-ca-phe-tung'];
  for(const [index,width,lose=false] of [[4,1440],[5,390],[6,390,true]]){
    const actor=await env.login(index);
    const page=actor.tab;
    page.setDefaultTimeout(12000);
    const shot=step=>env.shot(page,'c20-plan-'+(lose?'retry-':'')+step+'-'+width);
    const btn=label=>page.getByRole('button',{name:label,exact:true});
    const get=path=>call(actor,path);
    const saved=async()=>(await get('/v1/saved?kind=place')).items.filter(x=>x.available).map(x=>x.id).sort();
    let stage='start',creates=0;
    page.on('request',r=>{if(r.method()==='POST' && new URL(r.url()).pathname==='/v1/trips')creates++});
    try{
      await page.setViewportSize({width,height:width===390?844:900});
      await page.clock.setFixedTime(new Date(fixture.asOf));
      assert.deepEqual(await saved(),[]);
      assert.deepEqual((await get('/v1/trips')).items,[]);
      await page.goto('/community');
      stage='discovery';
      await page.locator('a[href="/explore"]:visible').first().click();
      await page.locator('.tm-explore-search input[type=search]').first().fill('da lat');
      stage='save';
      for(const id of expected){
        const row=page.locator('[data-result="place-'+id+'"]');
        const button=value=>row.locator('[data-save-kind="place"][aria-disabled=false][aria-pressed='+value+']');
        await button(false).click();
        await button(true).waitFor();
      }
      assert.deepEqual(await saved(),expected);
      stage='preview';
      const prompt=page.locator('.tm-saved-plan').filter({hasText:'Đà Lạt'});
      await prompt.scrollIntoViewIfNeeded();
      await shot('offer');
      await prompt.getByRole('button',{name:'Xếp thử',exact:true}).click();
      await page.locator('.tm-route-line').nth(1).waitFor();
      await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      const field=page.locator('textarea[name=destination]');
      const style=await field.evaluate(el=>getComputedStyle(el).resize);
      assert.equal(style,'none');
      await shot('dates');
      assert.equal(await page.locator('.tm-route-target').count(),0);
      assert.equal(await page.locator('.tm-picked-order[open]').count(),0);
      assert.equal(await btn('Xếp thử theo ngày').getAttribute('aria-pressed'),'true');
      await page.locator('.tm-picked-order summary').click();
      const move=page.locator('.tm-picked-order select').first();
      const line=page.locator('.tm-route-line strong');
      const initial=await line.allTextContents();
      await move.selectOption('2');
      assert.deepEqual(await line.allTextContents(),initial.slice().reverse());
      await move.selectOption('2');
      assert.deepEqual(await line.allTextContents(),initial);
      await page.locator('.tm-picked-order summary').click();
      const dates=page.locator('.tm-travel-date-title');
      await dates.getByRole('button',{name:'Chọn ngày đi'}).press('Enter');
      await btn('Cuối tuần này').click();
      await btn('Trong ngày').click();
      const date=fixture.trip.start;
      assert.deepEqual(await page.locator('.tm-date-pair input').evaluateAll(items=>items.map(i=>i.value)),[date,date]);
      const clock=page.locator('.tm-saved-clock');
      await clock.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await shot('unselected');
      await btn('Thêm giờ · Ngày 1').click();
      const submit=page.locator('.tm-create-submit');
      const time=clock.locator('input[type=time]');
      await time.fill('23:00');
      await clock.getByRole('alert').waitFor();
      assert(await submit.isDisabled());
      await btn('Bỏ giờ · Ngày 1').click();
      assert.equal(await page.locator('.tm-saved-time').count(),0);
      await btn('Thêm giờ · Ngày 1').click();
      const shown=page.locator('.tm-saved-time');
      assert.deepEqual(await shown.allTextContents(),['08:00 – 09:00','09:15 – 10:15']);
      await time.fill('08:15');
      await clock.locator('select').first().selectOption('45');
      await clock.locator('select').last().selectOption('20');
      assert.deepEqual(await shown.allTextContents(),['08:15 – 09:00','09:20 – 10:05']);
      const fits=async()=>{
        await clock.evaluate(el=>{
          el.scrollIntoView({block:'center',behavior:'instant'});
          if(innerWidth<500)scrollBy({top:-36,behavior:'instant'});
        });
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        const boxes=await clock.locator('label').evaluateAll(items=>items.map(el=>({
          fits:el.scrollWidth<=el.clientWidth+1,height:el.getBoundingClientRect().height,
        })));
        assert.equal(boxes.length,3);
        assert(boxes.every(b=>b.fits && b.height>=44),JSON.stringify(boxes));
      };
      await dates.getByRole('button',{name:'Để sau'}).click();
      assert.equal(await shown.count(),0);
      assert.equal(await page.locator('.tm-date-pair').count(),0);
      await dates.getByRole('button',{name:'Chọn ngày đi'}).click();
      assert.deepEqual(await shown.allTextContents(),['08:15 – 09:00','09:20 – 10:05']);
      if(width===390 && !lose){
        await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
        await page.setViewportSize({width:320,height:650});
        await clock.locator('select').first().selectOption('120');
        await clock.locator('select').last().selectOption('120');
        await fits();
        await shot('dense');
        await clock.locator('select').first().selectOption('45');
        await clock.locator('select').last().selectOption('20');
        await page.setViewportSize({width,height:844});
        await fits();
        await shot('dark');
        await page.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
      }
      await fits();
      await shot('draft');
      assert.equal(creates,0);
      stage='confirm';
      const attempts=[];
      if(lose){
        await page.route('**/v1/trips',async route=>{
          if(route.request().method()!=='POST')return route.continue();
          attempts.push(route.request().postDataJSON());
          if(attempts.length>1)return route.continue();
          const result=await route.fetch();
          assert.equal(result.status(),200);
          return route.abort('connectionreset');
        });
        await submit.click();
        await btn('Tiếp tục tạo chuyến').waitFor();
        await page.reload();
        await btn('Tiếp tục tạo chuyến').waitFor();
        await page.locator('.tm-resume-stops').getByText(/08:15 – 09:00/).waitFor();
        await page.locator('.tm-resume-stops').getByText(/09:20 – 10:05/).waitFor();
        await shot('recovery');
      }
      const created=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips' && r.request().method()==='POST');
      await (lose?btn('Tiếp tục tạo chuyến'):submit).click();
      const response=await created;
      assert.equal(response.status(),200);
      const {id}=await response.json();
      const path='/trips/'+id+'/planner';
      await page.waitForURL(url=>url.pathname===path);
      const read=async()=> (await get('/v1/trips/'+id)).activities.map(a=>({date:a.date,time:a.time,place:a.placeId,minutes:a.visit?.minutes}));
      const rows=await read();
      console.log('Scheduled',width,rows.map(r=>[r.date,r.time]));
      assert.deepEqual(rows.map(r=>r.place),expected);
      assert.deepEqual(rows.map(r=>r.minutes),[45,45]);
      assert(rows.every(r=>r.date===date));
      stage='reopen';
      await page.locator('.tm-plan-line .tm-plan-row').nth(1).waitFor();
      await shot('schedule');
      await page.reload();
      const displayed=page.locator('.tm-plan-line .tm-plan-row');
      await displayed.nth(1).waitFor();
      assert.deepEqual(await read(),rows);
      const times=await displayed.locator('time.tm-tabular-nums').allTextContents();
      assert.deepEqual(times,rows.map(r=>r.time));
      assert.deepEqual(times,['08:15','09:20']);
      assert(times.length===2 && times.every(t=>/^(0[0-9]|1[01]):[0-5][0-9]$/.test(t)));
      assert.equal(creates,lose?2:1);
      if(lose)assert.deepEqual(attempts[0],attempts[1]);
      assert.deepEqual((await get('/v1/trips')).items.map(t=>t.id),[id]);
      await env.record({scope:'C20 feasibility',synthetic:true,width,confirmed:2,requests:creates,trips:1,
        lostResponse:lose,times,minutes:rows.map(r=>r.minutes),correctDay:true,reopened:true});
    }catch(e){
      await shot('failure-'+stage);
      console.error('C20 plan',stage,width,e.message.slice(0,220));
      throw e;
    }finally{await page.context().close()}
  }
}
