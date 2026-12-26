import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
export async function run({p,login,wait,record,shot}){
 const id='vn-bao-tang-quang-ninh',name='Bảo tàng Quảng Ninh';
 const path='/v1/saved/place/'+id;
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const actor={tab:p,headers:{authorization:(await incoming).headers().authorization}};
 const other=await login(1),same=await login(0);
 const row=page=>page.locator('.tm-library-item').filter({hasText:name});
 const current=who=>call(who,path);
 const action=p.locator('.tm-place-tasks [data-save-kind=place]');
 const ready=v=>p.locator('.tm-place-tasks [data-save-kind=place][aria-pressed='+v+'][aria-disabled=false]').waitFor();
 const library=async page=>{await page.goto('/saved');await row(page).waitFor()};
 const btn=(page,name)=>page.getByRole('button',{name,exact:true}).first();
 try{
  p.setDefaultTimeout(7500);same.tab.setDefaultTimeout(7500);
  await p.bringToFront();await p.setViewportSize({width:390,height:844});
  assert.equal(await current(actor),null);await p.goto('/places/'+id);await ready(false);
  let writes=0,probes=0;
  await p.route('**'+path,async r=>{
    if(r.request().method()==='PUT'){
      writes++;const saved=await r.fetch();assert.equal(saved.status(),200);return r.abort('connectionreset');
    }
    probes++;await r.continue();
  });
  await action.click();await ready(true);await wait(500);
  assert.equal(writes,1);assert.equal(probes,1);await p.unroute('**'+path);
  await shot(p,'confirmed');
  assert.equal((await current(same)).id,id);assert.equal(await current(other),null);
  await library(same.tab);await same.tab.reload();await row(same.tab).waitFor();await shot(same.tab,'independent');
  await library(p);await p.reload();await row(p).waitFor();
  const search=p.getByRole('searchbox',{name:'Tìm trong Đã lưu'});await search.fill('bao tang');
  await row(p).locator('summary').click();await row(p).getByRole('button',{name:'Bỏ lưu',exact:true}).click();
  const undo=btn(p,'Đã bỏ lưu · Hoàn tác');await undo.waitFor();
  assert.equal(await current(same),null);await shot(p,'undo');
  await undo.click();await row(p).waitFor();await wait(380);
  assert.equal((await current(same)).id,id);assert.equal(await current(other),null);
  await same.tab.reload();await row(same.tab).waitFor();
  await p.reload();await row(p).waitFor();await shot(p,'saved');
  await record({id:'TM-043',writes,probes,connection:'reset after commit',sameAccountContexts:2,other:0,unbookmarked:true,undo:true,reloaded:true});
 }catch(e){await shot(p,'failure');throw e}
}
