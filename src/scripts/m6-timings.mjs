import assert from 'node:assert/strict';
import {installMeter,measurePage,instrument} from './m6-meter.mjs';

export async function runTimings({p,shot,metrics,wait}){
  const meter=installMeter();
  await instrument(p);
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Network.enable');
  metrics.runs=[];
  const legacy=process.env.TRIPMATE_M6_BASELINE==='1';
  metrics.legacy=legacy;
  for(const width of [390,1440]){
    await p.setViewportSize({width,height:width===390?844:900});
    for(const pass of ['cold','warm']){
      if(pass==='cold')await cdp.send('Network.clearBrowserCache');
      const row={width,pass,steps:[]};metrics.runs.push(row);
      const open=async(path,selector)=>{
        const sdk=meter.start(),start=Date.now();
        await p.goto(path);await p.locator(selector).first().waitFor();
        const visibleMs=Date.now()-start;
        await wait(850);meter.end();
        return {...await measurePage(p),visibleMs,sdk};
      };
      async function step(target,button,expected){
        await button.scrollIntoViewIfNeeded();await wait(240);
        await p.evaluate(([target,expected])=>window.measureNext(target,expected),[target,expected]);
        const sdk=meter.start();
        await button.click();
        await p.locator(expected).first().waitFor();
        await p.waitForFunction(()=>window.timings.at(-1)?.content>0);
        await wait(360);meter.end();
        const result=await p.evaluate(()=>window.finishMeasure());
        row.steps.push({...result,sdk});
        console.log(width,pass,target,result.paint,result.content,sdk.keys,sdk.results);
      }
      row.explore=await open('/explore','.tm-moment');
      const tip=p.locator('.tm-moment[data-kind=post] a').filter({hasText:'Hạ Long buổi sáng'}).first();
      await step('story',tip,legacy?'dialog[open]':'.tm-place-story .tm-story-copy');
      if(!legacy)await step('discussion',p.getByRole('link',{name:'Thảo luận',exact:true}).first(),'dialog[open]');
      await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'hidden'});
      row.place=await open('/places/ha-long',legacy?'.tm-place-hero img':'.tm-photo-launch img');
      if(!legacy){
        await step('album',p.locator('.tm-photo-launch'),'.tm-full-frame img');await p.keyboard.press('Escape');
        await p.locator('dialog').waitFor({state:'hidden'});
        await step('index',p.locator('.tm-place-index>button').first(),'.tm-chapter-links');
        await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'hidden'});
      }
      const selector='.tm-place-intro button[aria-pressed][aria-label*="lưu" i]';
      const save=p.locator(selector).first();
      const was=await save.getAttribute('aria-pressed');
      assert(['true','false'].includes(was));
      await step('save-toggle',save,selector+'[aria-pressed="'+(was==='false')+'"]');
      await shot('bench-'+width+'-'+pass);
    }
  }
  meter.close();
}
