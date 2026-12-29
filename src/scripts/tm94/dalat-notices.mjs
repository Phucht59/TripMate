import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan} from './trip-fixture.mjs';

export async function checkNotices({p:main,login,record,shot,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  // Account 7 must not gain another departure before the mobile Today check.
  const host=await login(9);
  const {trip,date,read}=await newPlan(host);
  const index=width===390?5:6;
  const reader=await joinPlan(host,login,trip,index,'COMPANION');
  const p=reader.tab;
  p.setDefaultTimeout(10000);
  const clock=(day,time,tab=p)=>tab.clock.setFixedTime(new Date(date(day)+'T'+time+':00+07:00'));
  const board=trip+'/team-tasks',path='/notifications?type=schedule';
  const active='Đón bạn tại ga',expired='Đặt xe hôm trước';
  const row=(page,title)=>page.locator('.tm-notice-row').filter({hasText:title});
  const link=page=>page.locator('.tm-notice-row a[href="'+trip.slice(3)+'/planner?tasks=1"]');
  const readTasks=async()=> (await call(reader,'/v1/notifications?mode=unread')).items.filter(n=>n.taskId && n.schedule?.tripId===trip.slice(10));
  const profile=(await call(reader,'/v1/account')).profile;
  let second;
  try{
    await p.bringToFront();
    await p.setViewportSize({width,height:width===390?844:900});
    const room='/v1/inbox/'+(await call(host,'/v1/inbox',{handle:profile.handle})).id;
    const messages=room+'/messages';
    const packet={text:'Bạn đến ga nào?',operationId:key(),messageId:key(),attachment:null};
    await call(host,messages,packet);
    await call(host,messages,packet);
    assert.equal((await call(reader,messages)).items.length,1);
    await p.goto(room.slice(3));
    const decline=p.getByRole('button',{name:'Từ chối',exact:true});
    await decline.click();
    await p.getByRole('button',{name:'Đưa về tin chờ',exact:true}).waitFor();
    await call(host,messages,{...packet,operationId:key(),messageId:key()},'POST',403);
    assert.equal((await call(reader,messages)).items.length,1);
    const target=(await call(host,board)).members.find(m=>m.name===profile.displayName);
    assert.ok(target);
    for(const [title,daysBefore] of [[expired,1],[active,0]]){
      const assignment={action:'assign',taskId:'task-'+key(),expected:'initial',baseRevision:(await read()).trip.revision,
        operationId:key(),title,member:target.id,daysBefore};
      await call(host,board,assignment);
      await call(host,board,assignment);
    }
    assert.equal((await readTasks()).length,2);
    await clock(0,'23:15');
    await p.goto('/settings/notifications');
    const quiet=p.locator('[name=quietTasks]');
    await quiet.check();
    await p.locator('[name=quietStart]').fill('21:30');
    await p.locator('[name=quietEnd]').fill('08:30');
    await p.reload();
    assert(await quiet.isChecked());
    assert.equal(await p.locator('[name=quietEnd]').inputValue(),'08:30');
    assert.equal(await p.evaluate(()=>new Date().getHours()),23);
    await p.goto(path);
    const resting=p.locator('.tm-resting-notices');
    await resting.getByText('Giờ yên lặng',{exact:true}).waitFor();
    assert.deepEqual(await resting.locator('time').allTextContents(),['21:30','08:30']);
    assert.equal(await link(p).count(),0);
    const toggle=p.locator('.tm-task-notices input');
    assert(await toggle.isChecked());
    assert(await toggle.evaluate(el=>getComputedStyle(el).appearance==='none' && el.getBoundingClientRect().width>=44));
    await shot(p,'dalat-quiet-'+width);
    const history=resting.getByRole('button',{name:'Xem lịch sử nhắc việc',exact:true});
    assert(await history.evaluate(el=>el.getBoundingClientRect().height>=44));
    await history.click();
    await p.waitForURL(url=>url.searchParams.get('mode')==='all' && url.searchParams.get('type')==='schedule');
    await row(p,expired).waitFor();
    assert.equal(await link(p).count(),2);
    assert.equal(await p.locator('[data-priority=task]').count(),0);
    await clock(1,'09:00');
    await p.goto(path);
    await row(p,active).waitFor();
    assert.equal(await link(p).count(),1);
    assert.equal(await row(p,expired).count(),0);
    await row(p,active).locator('[data-priority=task]').waitFor();
    await shot(p,'dalat-morning-'+width);
    second=await p.context().newPage();
    second.setDefaultTimeout(10000);
    await second.setViewportSize(p.viewportSize());
    await clock(1,'09:00',second);
    await second.goto(path);
    await row(second,active).locator('.tm-mark-read').click();
    await row(second,active).waitFor({state:'detached'});
    await p.bringToFront();
    await row(p,active).waitFor({state:'detached'});
    await p.reload();
    await resting.getByText('Việc đã quá hạn',{exact:true}).waitFor();
    assert.equal(await resting.locator('time').count(),0);
    assert.equal(await link(p).count(),0);
    assert.equal((await readTasks()).length,1);
    await record({id:'A36',width,received:1,declinedNext:403,repeatTasks:0,quiet:0,missedInMorning:0,activeInMorning:1,afterRead:0,devices:1,tabs:2});
  }catch(error){
    await shot(p,'dalat-notice-failure-'+width);
    throw error;
  }finally{
    await p.context().close();
    await host.tab.context().close();
    await main.bringToFront();
  }
}
