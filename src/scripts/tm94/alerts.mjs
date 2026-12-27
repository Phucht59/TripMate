import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {ownerOf,newPlan,key} from './trip-fixture.mjs';

export async function run({p,login,record,shot,wait,f}){
 const owner=await ownerOf(p),host=await login(3);
 const {db}=getFirebaseAdmin();
 const settings='/settings/notifications';
 const now=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const plan=await newPlan(host,{title:'Bình minh Đà Lạt',startDate:now,endDate:now});
 const inbox='/v1/notifications?mode=unread',all='/v1/notifications?mode=all';
 const invite=async trip=>call(host,trip+'/invites',{handle:'demo-owner',role:'COMPANION',operationId:key()});
 const notice=async()=> (await call(owner,inbox)).items;
 const button=(name,page=p)=>page.getByRole('button',{name,exact:true}).first();
 const pause=async()=>wait(240);
 const priority=p.locator('.tm-notice-priority[data-priority=schedule]');
 const task=p.locator('.tm-notice-priority[data-priority=task]');
 const schedule='/notifications?type=schedule';
 const checkbox='.tm-task-notices input',hour='input[name=taskReminderTime]';
 const phone={width:390,height:844};
 let mirror,device;
 try{
  p.setDefaultTimeout(9100);
  const invitation=await invite(plan.trip);await call(owner,'/v1/invites/'+invitation.id+'/accept',{});
  const fields=time=>({title:'Ra ga',date:now,dayIndex:null,placeId:null,sharedNote:'',time});
  await plan.add(fields('08:15'),'','train');
  const edit={action:'save-stop',fields:fields('09:15'),stopId:'train',privateNote:'',operationId:key(),baseRevision:(await plan.read()).trip.revision};
  await plan.apply(edit);await plan.apply(edit);assert.equal((await plan.read()).trip.revision,edit.baseRevision+1);
  // A later write for this evening must not displace an imminent departure.
  await plan.add({...fields('20:45'),title:'Xem phố đêm'},'','evening');
  await plan.apply({action:'save-stop',fields:{...fields('21:15'),title:'Xem phố đêm'},stopId:'evening',privateNote:''});
  const {proposalId}=await plan.apply({action:'suggest',location:'Cầu gỗ bên hồ'},200,owner);
  await plan.apply({action:'accept-suggestion',suggestionId:proposalId,day:1,time:'14:30'});
  const board=plan.trip+'/team-tasks';
  const member=(await call(host,board)).members.find(x=>x.name==='Linh Nguyễn');
  await call(host,board,{action:'assign',suggestionId:proposalId,operationId:key(),title:'Chuẩn bị vé',daysBefore:0,member:member.id,baseRevision:(await plan.read()).trip.revision,expected:'initial'});
  const pending=await newPlan(host,{title:'Buổi sáng ở chợ'});await invite(pending.trip);
  const room='/v1/inbox/'+(await call(host,'/v1/inbox',{handle:'demo-owner'})).id;
  const send=()=>call(host,room+'/messages',{text:'QA',operationId:key(),messageId:key(),attachment:null});
  await send();await call(owner,room+'/accept',{});await send();
  const post=async(actor,body)=>call(actor,'/v1/community',{kind:'status',visibility:'public',operationId:key(),body,placeIds:[],mediaIds:[],guideId:null});
  const mine=await post(owner,'Đi dạo quanh hồ trước bình minh');
  await call(host,'/v1/posts/'+mine.id+'/comments',{operationId:key(),body:'Nên đến trước sáu giờ.',placeIds:[]});
  await post(host,'Hẹn @demo-owner sáng mai ở hồ.');
  await call(host,'/v1/trips/copy',{operationId:key(),guideId:f.guideId,startDate:null,version:1});
  const events=await notice();
  const groups={comment:'Bình luận',mention:'Nhắc đến bạn',invite:'Lời mời',guide:'Cẩm nang',message:'Tin nhắn',schedule:'Lịch trình'};
  const scheduleHref='/trips/'+plan.id+'/planner?stop=train';
  assert.equal(events.filter(x=>x.href===scheduleHref).length,1);
  const timetable=events.filter(x=>x.schedule?.tripId===plan.id);
  assert.deepEqual(timetable.filter(x=>x.schedule.time).map(x=>x.schedule.time),['21:15','09:15']);
  assert.deepEqual([...new Set(events.filter(x=>x.href).map(x=>x.type))].sort(),Object.keys(groups).sort());
  // Backfill only retired QA pointers to force a second chronological page.
  const batch=db.batch();
  for(let i=0;i<21;i++)batch.set(db.doc('beta2Accounts/beta2-demo-owner/notifications/tm94-'+i),{type:'comment',targetId:'tm94-unavailable',actor:'beta2-demo-ux4',read:false,createdAt:Date.now()-10000000-i});
  await batch.commit();
  await p.bringToFront();await p.setViewportSize(phone);
  await p.clock.setFixedTime(new Date(now+'T09:00:00+07:00'));
  await p.context().grantPermissions([],{origin:'https://127.0.0.1:4173'});
  assert.equal(await p.evaluate(()=>Notification.permission),'denied');
  await p.goto('/settings');await p.locator('.tm-settings-nav a[href="/settings/notifications"]').click();
  await p.locator(hour).fill('10:00');await p.reload();await p.locator(hour).waitFor();assert.equal(await p.locator(hour).inputValue(),'10:00');
  await p.goto(schedule);await priority.first().waitFor();assert.equal(await task.count(),0);
  await p.goto(settings);await p.locator(hour).fill('08:30');await shot(p,'time');
  await p.goto(schedule);await task.waitFor();await shot(p,'due');
  await p.locator(checkbox).uncheck();await task.waitFor({state:'detached'});await p.reload();
  await priority.first().waitFor();assert.equal(await task.count(),0);assert.equal(await p.locator(checkbox).isChecked(),false);
  device=await login(0);const second=device.tab;second.setDefaultTimeout(8000);
  await second.goto(settings);assert.equal(await second.locator(hour).inputValue(),'09:00');
  assert.ok(await second.locator(checkbox).isChecked());await second.locator(checkbox).uncheck();await second.reload();await second.locator(checkbox).waitFor();assert.ok(!(await second.locator(checkbox).isChecked()));
  await second.locator(checkbox).check();
  await p.bringToFront();assert.equal(await p.locator(checkbox).isChecked(),false);await p.locator(checkbox).check();await task.waitFor();
  await record({id:'TM-087',permission:'denied',twoDevices:true,persisted:true,localHour:'09:00',before:'10:00',after:'08:30',prioritized:true});
  await p.goto('/notifications');await priority.first().waitFor();
  const list=p.locator('.tm-notice-row');
  assert.equal(await list.first().locator('a').getAttribute('href'),scheduleHref);
  assert.equal(await p.locator('.tm-notice-trip').filter({hasText:'Bình minh Đà Lạt'}).count(),1);
  await shot(p,'priority');
  for(const width of [320,1440]){
    await p.setViewportSize({width,height:width===320?700:900});await pause();
    const pick=p.locator('select.tm-notice-filters');
    await pick.selectOption('mention');await p.locator('.tm-notice-row[data-kind=mention]').first().waitFor();
    const rect=await pick.boundingBox();assert.ok(rect.width>=44&&rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const count=await list.count();
    assert.match(await p.locator('.tm-notice-mode button').first().innerText(),new RegExp('\\('+count+'[+)]'));
    await shot(p,'filter-'+width);
    await pick.selectOption('all');await priority.first().waitFor();
    if(width===1440)await shot(p,'priority-1440');
  }
  await p.setViewportSize(phone);await pause();await priority.first().waitFor();
  assert.ok(await list.first().evaluate(row=>{
    const r=row.getBoundingClientRect(),check=row.querySelector('.tm-mark-read').getBoundingClientRect();
    return !!document.elementFromPoint(r.left+17,r.top+25)?.closest('a') &&
      !!document.elementFromPoint(check.left+22,check.top+22)?.closest('.tm-mark-read');
  }));
  await record({compactFilter:[320,390,1440],independentReadAction:true});
  await button('Tải thêm').click();await list.nth(20).waitFor();
  const total=await list.count();assert.equal(total,events.length+21);
  const unread=page=>page.locator('.tm-notice-mode button').first().innerText();
  assert.ok((await unread(p)).includes('('+total+')'));
  await record({id:'TM-085',unique:total,initialPage:20,grouped:true,scheduleFirst:true,revisionAfterReplay:1});
  mirror=await p.context().newPage();mirror.setDefaultTimeout(8400);await mirror.goto('/notifications');
  await mirror.locator('.tm-notice-row').first().waitFor();await mirror.locator('.tm-notice-row').first().locator('.tm-mark-read').click();
  await mirror.locator('.tm-notice-row a[href="'+scheduleHref+'"]').waitFor({state:'detached'});
  await p.bringToFront();
  await p.locator('.tm-notice-row a[href="'+scheduleHref+'"]').waitFor({state:'detached'});
  await p.locator('.tm-notice-row').first().waitFor();await pause();
  if(await button('Tải thêm').isVisible())await button('Tải thêm').click();
  await list.nth(total-2).waitFor();assert.equal(await list.count(),total-1);
  assert.ok((await unread(p)).includes('('+(total-1)+')'));
  await record({id:'TM-085',twoTabs:true,unreadBefore:total,unreadAfter:total-1});
  await mirror.close();mirror=null;
  for(const [kind,label] of Object.entries(groups)){
   await p.goto('/notifications?mode=all');await p.locator('select.tm-notice-filters').selectOption({label});
   const link=p.locator('.tm-notice-row[data-kind='+kind+'] a').first();
   await link.waitFor();assert.equal(await p.locator('.tm-notice-row[data-kind]:not([data-kind='+kind+'])').count(),0);
   const href=await link.getAttribute('href');await link.click();
   await p.waitForURL(url=>url.pathname===new URL(href,'https://127.0.0.1:4173').pathname);
   await record({id:'TM-085',kind,filtered:true,opened:true});
  }
  await call(host,plan.trip+'/members/beta2-demo-owner',{role:null,grantVersion:(await plan.read(owner)).grantVersion},'PUT');
  const oldNotices=(await call(owner,all)).items;
  for(const item of timetable){
   const old=oldNotices.find(x=>x.id===item.id);
   assert.ok(old);assert.equal(old.href,null);assert.equal(old.schedule,undefined);assert.equal(old.taskId,undefined);
   assert.equal(old.label,'Nội dung này hiện không khả dụng.');
  }
  await record({id:'TM-085',imminentBeforeRecent:true,redactedAfterRevocation:timetable.length});
  await second.bringToFront();
  const empty=await login(7);try{
   const tab=empty.tab;tab.setDefaultTimeout(8500);await tab.bringToFront();await tab.setViewportSize(phone);
   const pending=Promise.withResolvers();
   await tab.route('**/v1/notifications?mode=unread',async r=>{await pending.promise;await r.fulfill({status:503,json:{code:'unavailable'}})},{times:1});
   const done=tab.getByText('Bạn đã đọc hết thông báo.',{exact:true});
   try{
    await tab.goto('/notifications');await tab.locator('.tm-notice-list .tm-loading').waitFor();
    assert.equal(await done.count(),0);await shot(tab,'loading');
   }finally{pending.resolve()}
   await tab.locator('.tm-notice-list [role=alert]').waitFor();assert.equal(await done.count(),0);await shot(tab,'failed');
   await button('Kiểm tra & thử lại',tab).click();await done.waitFor();await shot(tab,'read');
   await button('Xem lịch sử thông báo',tab).click();
   await tab.locator('.tm-notice-mode button[aria-pressed=true]').filter({hasText:'Tất cả'}).waitFor();
   await tab.locator('select.tm-notice-filters').selectOption('schedule');
   await tab.getByText('Chưa có thông báo trong nhóm này.',{exact:true}).waitFor();assert.equal(await done.count(),0);await shot(tab,'filter-empty');
   await button('Xem mọi loại thông báo',tab).click();await tab.waitForURL(url=>url.searchParams.get('type')==='all');
   assert.equal((await call(empty,all)).items.length,0);
   const privateChat='/v1/inbox/'+(await call(host,'/v1/inbox',{handle:'demo-ux8'})).id;
   const ping=()=>call(host,privateChat+'/messages',{text:'QA',operationId:key(),messageId:key(),attachment:null});
   await ping();await call(empty,privateChat+'/accept',{});
   await tab.goto(privateChat.slice(3));await button('Thông tin hội thoại',tab).click();
   await tab.locator('.tm-mute-option input:visible').check();await ping();
   assert.equal((await call(empty,inbox)).items.length,1);
   await tab.goto('/notifications');await tab.getByText('Chỉ còn thông báo đã tắt trên thiết bị này.',{exact:true}).waitFor();
   assert.equal(await done.count(),0);await shot(tab,'muted');
   await record({id:'TM-086',states:['loading','503','all read','filter empty','muted unread'],noFalseRead:true});
  }finally{await tabClose(empty)}
 }catch(e){if(!p.url().includes('/inbox'))await shot(p,'failure');throw e}
 finally{await mirror?.close();await tabClose(device);await tabClose(host)}
}
async function tabClose(actor){if(actor)await actor.tab.context().close()}
