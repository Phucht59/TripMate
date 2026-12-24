import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
import {call} from './m6-pilot.mjs';

export async function check({login,shot,wait,report,stage}){
  const reader=await login(4),tab=reader.tab;
  tab.on('pageerror',e=>report.errors.push(e.name));
  const {db}=getFirebaseAdmin();
  const authors=new Map(await Promise.all(['owner','companion','viewer'].map(async(name,i)=>['beta2-demo-'+name,await login(i)])));
  const path='/places/ha-long',list='/v1/guides?placeId=ha-long&discovery=1';
  const available=(await call(reader,list)).items;
  assert(available.length);
  const snap=async(label,expected)=>{
    await wait(340);
    const view=await tab.evaluate(()=>{
      const index=document.querySelector('.tm-place-index');
      const current=index.querySelector(':scope>button[aria-current]');
      const focus=document.activeElement?.id;
      const content=[...document.querySelectorAll('.tm-place-sections>section[id]')].map(s=>s.id);
      const selected=current?.dataset.chapter;
      return {width:innerWidth,focus,selected,content,tabs:[...index.querySelectorAll('[data-chapter]')].map(x=>x.dataset.chapter),
        gap:selected?Math.round(document.getElementById(selected).getBoundingClientRect().top-index.getBoundingClientRect().bottom):null,
        end:scrollY+innerHeight>=document.documentElement.scrollHeight-2};
    });
    (report.chapters??=[]).push({label,...view});
    await shot(label,tab);
    if(stage==='before')return view;
    assert.deepEqual(view.tabs,view.content);
    assert(view.selected && view.selected===view.focus,label+' '+JSON.stringify(view));
    if(expected)assert.equal(view.selected,expected);
    assert(view.gap>=11 && (view.end || view.gap<=17));
    return view;
  };
  await tab.setViewportSize({width:1528,height:647});
  await tab.route('**/v1/guides?*',async route=>{await wait(650);await route.continue()},{times:1});
  await tab.goto(path+'?chapter=guide');
  const index=tab.locator('.tm-place-index');
  await index.locator('[data-chapter=guide][aria-current]').waitFor();
  await snap('slow','guide');
  const order=await index.locator('[data-chapter]').evaluateAll(nodes=>nodes.map(n=>n.dataset.chapter));
  for(const [i,id] of [...order,...order.slice().reverse()].entries()){
    await index.locator('[data-chapter='+id+']').click();
    await snap('select-'+i,id);
  }
  await index.locator('[data-chapter=guide]').click();await wait(150);
  await tab.setViewportSize({width:390,height:844});await snap('mobile','guide');
  await tab.setViewportSize({width:1440,height:900});await snap('desktop','guide');
  for(const guide of available){
    const owner=(await db.doc('beta2Guides/'+guide.id).get()).data().ownerUid;
    const author=authors.get(owner);assert(author);
    const response=await author.tab.request.delete('/v1/guides/'+guide.id,{headers:author.headers});
    assert.equal(response.status(),200);
  }
  assert.equal((await call(reader,list)).items.length,0);
  const refreshed=tab.waitForResponse(r=>r.url().includes('/v1/guides?')&&r.status()===200);
  await tab.context().newPage().then(async other=>{
    await other.goto(path);
    await other.evaluate(()=>{const c=new BroadcastChannel('tripmate.recheck-guide.v1');c.postMessage('recheck');c.close()});
    await other.close();
  });
  await refreshed;await index.locator('[data-chapter=guide]').waitFor({state:'detached'});
  await tab.locator('#guide').waitFor({state:'detached'});
  const result=await snap('withdrawn');
  assert(!result.content.includes('guide'));
  await tab.reload();await tab.locator('.tm-missing-chapter').waitFor();
  await shot('deep-withdrawn',tab);
  report.withdrawn=available.length;
  assert(!report.screens.some(s=>s.overflow));
}
