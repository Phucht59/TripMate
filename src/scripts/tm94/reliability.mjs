import {run as trips} from './trips.mjs';
import assert from 'node:assert/strict';
import {run as discovery} from './discovery.mjs';
import {run as navigation} from './navigation.mjs';
export async function run(env){
  const {p,wait,shot,record}=env;
  const errors=[];
  for(const [suite,test] of Object.entries({dates,trips,discovery,navigation})){
    try{await test(env)}
    catch(error){
      errors.push(suite);
      await record({suite,error:String(error.stack).replace(/\x1b\[[0-9;]*m/g,'').slice(0,400)});
      await shot(p,'failure-'+suite);
    }finally{await p.unrouteAll({behavior:'ignoreErrors'});await wait(100)}
  }
  assert.deepEqual(errors,[]);
}
async function dates({p,shot,record,wait}){
  const button=name=>p.getByRole('button',{name,exact:true});
  const clock=async day=>p.clock.setFixedTime(new Date(day+'T12:00:00+07:00'));
  const check=async(name,start,end)=>{
    await button(name).click();
    const dates=await p.locator('.tm-date-pair input').evaluateAll(xs=>xs.map(x=>x.value));
    assert.deepEqual(dates,[start,end]);await record({id:'TM-048',name,dates});
  };
  try{
    for(const day of ['2026-12-26','2026-12-27']){
      await clock(day);
      await p.setViewportSize({width:1440,height:900});
      await p.goto('/trips/new');
      await check('Cuối tuần này','2026-12-26','2026-12-27');
      await check('Cuối tuần tới','2027-01-02','2027-01-03');
      await wait(450);await shot(p,'dates-1440');
      await p.setViewportSize({width:390,height:844});await wait(450);
      await shot(p,'dates-390');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await check('Trong ngày','2027-01-02','2027-01-02');
      await p.locator('.tm-travel-date-title input').check();
      assert.equal(await p.locator('.tm-date-pair input').count(),0);
    }
  }finally{await p.clock.setFixedTime(new Date())}
}
