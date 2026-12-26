import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
const key=()=>randomBytes(10).toString('hex');
export async function route({p,report,shot,wait}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await auth).headers().authorization}};
  const pref=await call(reader,'/v1/account/discovery');
  assert.equal(pref.personalized,false);
  report.sessions=[];
  for(const [width,place,id,title,destination,time] of [
    [390,'ha-long','tren-vinh','Chèo kayak ở Hạ Long','Hạ Long','09:00'],
    [1440,'hoi-an','buoi-sang','Ăn cao lầu ở Hội An','Hội An','07:30'],
  ]){
    const prefix=width+'-';
    const log={width,place,id,title,time};report.sessions.push(log);
    const trip=await call(reader,'/v1/trips',{operationId:key(),title:'Một ngày ở '+destination,destination,
      timezone:'Asia/Ho_Chi_Minh',startDate:'2030-12-26',endDate:'2030-12-27',savedPlaceIds:[]});
    const path='/v1/trips/'+trip.id;
    await p.setViewportSize({width,height:width===390?844:900});
    await p.goto('/explore');
    const button=name=>p.getByRole('button',{name,exact:true});
    await p.locator('.tm-moment').first().waitFor();
    await shot(prefix+'home');
    await Promise.all([p.waitForResponse(r=>r.url().includes('/v1/discovery?')&&r.url().includes('round=1')),button('Làm mới gợi ý').click()]);
    await p.locator('.tm-moment').first().waitFor();
    const link=p.locator('.tm-moment a[href="/places/'+place+'?note='+id+'"]');
    if(!await link.count())await button('Xem thêm gợi ý').click();
    await link.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(1100);await shot(prefix+'choice');
    await link.click();
    const note=p.locator('#note-'+id+'[data-match=true]');
    await note.waitFor();await wait(600);await shot(prefix+'open');
    if(width===390){
      await note.locator('.tm-note-photo').click();await p.locator('.tm-full-frame img').waitFor();await shot(prefix+'album');
      await p.keyboard.press('Escape');await p.locator('.tm-full-frame').waitFor({state:'hidden'});await wait(460);
      await shot(prefix+'back');
    }
    await note.getByRole('button',{name:'Giữ riêng',exact:true}).click();
    await p.locator('dialog textarea').fill('Hỏi trước khi chốt lịch');
    await shot(prefix+'keep');
    await button('Lưu riêng').click();
    await p.getByRole('link',{name:'Xem ý tưởng của tôi'}).click();
    await p.locator('.tm-personal-ideas article').first().waitFor();await p.reload();
    const saved=p.locator('.tm-personal-ideas article').filter({hasText:title});
    await saved.waitFor();await shot(prefix+'saved');
    assert.equal((await call(reader,path)).activities.length,0);
    await saved.getByRole('button',{name:'Thêm vào chuyến đi'}).click();
    const form=p.locator('dialog').last();
    await form.locator('select').first().selectOption(trip.id);
    await form.locator('[type=date]').fill('2030-12-26');
    await form.locator('[type=time]').fill(time);
    await shot(prefix+'plan');
    const [write]=await Promise.all([p.waitForResponse(r=>r.url().endsWith(path+'/apply')),form.locator('button[type=submit]').click()]);
    assert.equal(write.status(),200);
    await wait(700);await shot(prefix+'added');
    await p.reload();
    const plan=await call(reader,path);
    assert.equal(plan.activities.length,1);
    const row=plan.activities[0];
    assert.deepEqual(row.editorial,{place,note:id,choice:'general'});
    assert.equal(row.title,title);
    assert.equal(row.placeId,null);assert.equal(row.time,time);
    assert.equal(row.date,'2030-12-26');assert(!JSON.stringify(plan).includes('Hỏi trước khi chốt lịch'));
    log.reloaded=true;log.activities=plan.activities.length;log.privateNoteKeptOut=true;
  }
}
