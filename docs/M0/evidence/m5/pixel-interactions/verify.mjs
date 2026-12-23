import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const summary=trials=>trials.map(({name,frames,entries,events,reduced})=>{
 const intervals=frames.slice(1).map((x,i)=>Math.round((x-frames[i])*10)/10);
 const anim=events.filter(e=>e[0].endsWith('end')).map(e=>e[2]+' '+e[3]);
 const clicks=entries.filter(e=>e[0]==='event'&&['click','keydown','change'].includes(e[1]));
 return {name,n:frames.length,gap:Math.max(...intervals),over50:intervals.filter(x=>x>50).length,
 tasks:entries.filter(e=>e[0]==='longtask').length,clicks:clicks.map(x=>x.slice(3).join('/')).join(','),
 end:[...new Set(anim)].join(',').slice(0,80)};
});
const expected=['save','unsave','search','groups','feed','reduce-groups','reduce-feed','story','dismiss-story',
 'heart','unheart','discussion','dismiss-discussion','compose','audience','choose-private','add-photos','reorder-photos',
 'manage','dismiss-manage','theme-dark','theme-light','theme-system','offline-options','offline-select','offline-dismiss','send-demo'];
for(const file of process.argv.length>2?process.argv.slice(2):['result.json','repeat.json','after.json','after-repeat.json']){
  const {completed,release,errors,trials,steps,signIn}=JSON.parse(readFileSync(new URL(file,import.meta.url)));
  assert.equal(completed,true);
  assert.equal(release,'15');
  assert.deepEqual(errors,[]);
  assert.equal(signIn,200);
  assert(steps.every(step=>step.overflow===0));
  assert.deepEqual(trials.map(t=>t.name),expected);
  for(const {name,frames,events,reduced} of trials){
    assert(frames.length>2&&frames.slice(1).every((x,i)=>x>frames[i]),name);
    assert.equal(reduced,name.startsWith('reduce-'));
    if(name==='groups'||name==='feed'){
      for(const ms of [120,190])assert(events.some(e=>e[0]==='transitionend'&&e[2]==='transform'&&e[3]===ms),name);
    }
    if(reduced)assert(!events.some(e=>e[0]==='transitionrun'&&e[2]==='transform'));
  }
  for(const [name,animation,ms] of [['story','tm-story-photo',260],['heart','tm-pop-heart',200],
      ['discussion','tm-read-in',280],['compose','tm-lift-in',280],['audience','tm-anchor-in',210],
      ['add-photos','tm-photo-appear',150],['manage','tm-anchor-in',210],['theme-dark','tm-appearance',180]]){
    const row=trials.find(t=>t.name===name);
    assert(row.events.some(e=>e[0]==='animationend' && e[2]===animation && e[3]===ms),name);
  }
  const rows=summary(trials);
  console.table(rows);
  const total=k=>rows.reduce((sum,row)=>sum+row[k],0);
  console.log(file,{actions:rows.length,intervals:total('n')-rows.length,over50:total('over50'),tasks:total('tasks')});
}
