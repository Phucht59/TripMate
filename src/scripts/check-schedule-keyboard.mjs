import assert from 'node:assert/strict';
import {simulateViewport} from './simulate-viewport.mjs';

export async function checkScheduleKeyboard(page,field,action,variant,tag){
  const sheet=field.locator('xpath=ancestor::dialog[1]');
  const initial=await field.inputValue();
  const rows=[];
  for(const [w,h,top,bottom,side,offset,visible] of [
    [390,844,47,34,0,0,510],[390,844,47,34,0,40,410],[320,568,20,0,0,0,288],
    [844,390,0,21,47,15,175],[568,320,0,0,0,0,160],
  ]){
    await simulateViewport(page,w,h,top,bottom,side,0,h);
    await field.focus();
    await simulateViewport(page,w,h,top,bottom,side,offset,visible);
    const check=el=>el.evaluate((node,{top,side,offset,visible})=>{
      const rect=node.getBoundingClientRect();
      const inside=rect.top>=offset+top-1&&rect.bottom<=offset+visible+1&&rect.left>=side-1&&rect.right<=innerWidth-side+1;
      const hit=[3,rect.height/2,rect.height-3].every(y=>node.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+y)));
      return inside&&hit;
    },{top,side,offset,visible});
    const input=await check(field);
    const close=await check(sheet.locator('.tm-dialog-header button').last());
    assert.equal(await field.inputValue(),initial);
    assert(await field.evaluate(el=>document.activeElement===el));
    if(tag.endsWith('chromium-light')&&w===844)
      await page.screenshot({path:'.local/launch/v4-'+tag+'-'+variant+'.png',clip:{x:0,y:offset,width:w,height:visible}});
    await action.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.waitForTimeout(100);
    rows.push({w,input,close,action:await check(action)});
    await field.blur();
    await simulateViewport(page,w,h,top,bottom,side,0,h);
    assert.equal(await field.inputValue(),initial);
  }
  const failed=rows.filter(r=>!r.input||!r.close||!r.action);
  console.log(tag,variant,rows.length,'failures',JSON.stringify(failed));
  if(variant==='after')assert.deepEqual(failed,[]);
}
