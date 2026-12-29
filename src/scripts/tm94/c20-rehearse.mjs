import assert from 'node:assert/strict';
import {readRows} from './c20-log.mjs';

// Exercise setup and recording without ever persisting a participant, or scoring a person.
export async function rehearse(env,fixture,session){
  const before=await readRows();
  for(const [id,index] of [['P01',0],['P02',1],['P03',0],['P04',1],['P05',0]]){
    const expire=id==='P05';
    let commits=0;
    const current=await session(env,id,fixture,async row=>{
      assert.equal(row.id,id);
      assert.equal(row.observed,false);
      assert.equal(row.saved,2);
      assert(row.secondMs>0 && row.elapsedMs>=row.secondMs);
      if(expire)assert.equal(row.elapsedMs,180000);
      commits++;
      return {total:0,target:null};
    });
    const {desk}=current;
    desk.setDefaultTimeout(9000);
    const errs=[];
    desk.on('pageerror',error=>errs.push(error.name));
    const click=selector=>desk.locator('#'+selector).click();
    const select=(selector,value)=>desk.locator('#'+selector).selectOption(value);
    const shot=part=>env.shot(desk,'c20-check-'+part);
    try{
      await desk.setViewportSize({width:index?390:760,height:844});
      await click('open');
      assert.equal(current.participant(),undefined);
      await desk.locator('#consent').check();
      await desk.locator('#first').check();
      await select('device',String(index));
      if(id==='P01'||id==='P02')await shot('start-'+index);
      await click('open');
      await desk.locator('#watch').waitFor({timeout:22000});
      const tab=current.participant();
      assert(tab && tab.url()==='about:blank');
      if(index===0)await tab.setViewportSize({width:1440,height:900});
      const frame=await tab.evaluate(()=>({width:innerWidth,height:innerHeight}));
      assert.deepEqual(frame,index?{width:390,height:844}:{width:1440,height:900});
      if(id==='P01'||id==='P02')await env.shot(tab,'c20-check-brief-'+index);
      await tab.locator('#start').click();
      await tab.waitForURL('**/community');
      await tab.locator('.tm-shell').waitFor();
      assert.equal(await tab.evaluate(()=>new Date().toISOString()),new Date(fixture.asOf).toISOString());
      assert.deepEqual(await tab.evaluate(()=>({width:innerWidth,height:innerHeight})),frame);
      for(const place of ['da-lat','vn-ca-phe-tung']){
        await tab.goto('/places/'+place);
        const area=tab.locator('.tm-place-tasks');
        const save=area.locator('[data-save-kind=place][aria-disabled=false][aria-pressed=false]');
        const url='/v1/saved/place/'+place;
        await save.waitFor();
        const ack=tab.waitForResponse(r=>new URL(r.url()).pathname===url && r.request().method()==='PUT');
        await save.click();
        assert.equal((await ack).status(),200);
        await area.locator('[data-save-kind=place][aria-pressed=true]').waitFor();
      }
      await desk.locator('#count').filter({hasText:'Đủ hai nơi'}).waitFor();
      if(expire){
        await desk.locator('#review').waitFor({timeout:190000});
        assert.equal(await desk.locator('#result').inputValue(),'1');
        assert.match(await desk.locator('#elapsed').innerText(),/Hết giờ/);
      }else if(index)await tab.close();
      else await click('end');
      await desk.locator('#review').waitFor();
      assert(tab.isClosed());
      assert.equal(await desk.locator('#saved').inputValue(),'2');
      await select('result','1');
      await select('hint','0');
      await select('block','1');
      for(const field of ['retry','away'])await desk.locator('#'+field).fill('0');
      if(id==='P01'||id==='P02')await shot('review-'+index);
      await click('save');
      await desk.locator('#finish').waitFor();
      assert.equal(commits,1);
      assert.deepEqual(errs,[]);
      await env.record({scope:'C20 setup only',synthetic:true,...frame,
        fresh:true,confirmedSaves:2,stop:expire?'180s deadline':index?'close participant':'observer',participantWrites:0});
    }catch(e){
      console.error(e.stack?.split('\n').filter(l=>l.includes('c20-')).slice(0,2));
      console.error((await desk.locator('[role=alert]').textContent().catch(()=>''))?.slice(0,90));
      throw e;
    }finally{await current.close()}
  }
  assert.deepEqual(await readRows(),before);
}
