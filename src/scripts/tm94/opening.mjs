import assert from 'node:assert/strict';
import {newPlan,ownerOf} from './trip-fixture.mjs';

// Open an authenticated document on the local HTTPS preview, using the
// normal browser cache. Time ends at a visible post or actual itinerary item.
export async function run({p,record,shot}){
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  const visit=await newPlan(await ownerOf(p));
  const title='Cà phê ven hồ';
  await visit.add({title,time:'09:00'});
  const measure=async(path,locator)=>{
    const start=performance.now();
    await p.goto(path,{waitUntil:'domcontentloaded'});
    await locator.first().waitFor({state:'visible',timeout:14000});
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const ms=Math.round(performance.now()-start);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path);
    return ms;
  };
  for(const width of [390,1440]){
    await p.setViewportSize({width,height:width===390?844:900});
    await p.emulateMedia({colorScheme:width===390?'light':'dark'});
    const feed=[],planner=[];
    for(let i=0;i<5;i++){
      feed.push(await measure('/community',p.locator('.tm-feed .tm-post')));
      if(!i)await shot(p,'feed-'+width);
      planner.push(await measure(visit.path,p.locator('.tm-plan-timeline').getByText(title).filter({visible:true})));
      if(!i)await shot(p,'planner-'+width);
    }
    await record({width,feed,planner,errors});
    assert.deepEqual(errors,[]);
    for(const row of [feed,planner])assert.ok([...row].sort((a,b)=>a-b)[2]<2000,JSON.stringify(row));
  }
}
