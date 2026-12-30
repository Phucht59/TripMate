import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {ownerOf,newPlan,key,joinPlan} from './trip-fixture.mjs';

export async function run({p,login,record,dir}){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
 const owner=await ownerOf(p),plan=await newPlan(owner),sender=await joinPlan(owner,login,plan.trip,3,'COMPANION');
 const btn=name=>p.getByRole('button',{name,exact:true}).first();
 const screenshot=async name=>p.screenshot({path:dir+'/'+name+'.png',animations:'disabled',mask:[p.locator('.tm-chat-content p,.tm-chat-composer textarea,.tm-send-failure p')]});
 const incoming='Mai ngắm bình minh ở hồ Xuân Hương nhé?',outgoing='Ừ, hẹn nhau lúc 6 giờ. Mình gửi lịch trình luôn nha.';
 const packet=(text='',attachment=null)=>({text,attachment,operationId:key(),messageId:key()});
 p.setDefaultTimeout(9800);
 try{
  await p.bringToFront();await p.setViewportSize({width:390,height:844});await p.goto('/inbox');
  await btn('Tin nhắn mới').click();await p.locator('[name=recipient]').fill('demo-owner');
  const self=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/v1/inbox'));
  await btn('Mở cuộc trò chuyện').click();assert.equal((await self).status(),404);await screenshot('self');await p.keyboard.press('Escape');
  await call(owner,'/v1/inbox',{handle:'never-registered-tm94'},'POST',404);
  const chats=await Promise.all([0,1].map(()=>call(sender,'/v1/inbox',{handle:'demo-owner'})));
  const id=chats[0].id,room='/inbox/'+id,api='/v1'+room,messages=api+'/messages';
  assert.equal(chats[1].id,id);
  assert.equal((await call(sender,messages)).items.length,0);
  const waiting=await call(owner,'/v1/inbox?box=waiting&unread=1');
  assert.equal(waiting.items.filter(x=>x.id===id).length,1);
  assert.equal(waiting.items.find(x=>x.id===id).unreadNotice,undefined);
  const pin=(actor,pinned,revision,status=200)=>call(actor,api+'/pin',{pinned,revision},'PUT',status);
  const directory='/v1/inbox?box=main&pinOrder=1';
  await pin(owner,true,0,404);await pin(sender,true,0,404);
  const first=packet(incoming);await call(sender,messages,first);await call(sender,messages,packet(outgoing),'POST',403);
  await p.reload();await btn('Tin nhắn chờ').click();
  const link=p.locator('.tm-thread-link[href="'+room+'"]');await link.waitFor();
  assert.equal(await link.getAttribute('data-unread'),'true');
  await link.click();await btn('Từ chối').click();await btn('Đưa về tin chờ').waitFor();
  await call(owner,api+'/accept',{},'POST',409);
  await btn('Đưa về tin chờ').click();await btn('Chấp nhận').click();
  const composer=p.locator('textarea[placeholder="Nhắn tin…"]');await composer.waitFor();
  const mark=p.locator('.tm-thread-read');assert.equal((await call(owner,api+'?unread=1')).unreadNotice,undefined);
  const deliveries=[];
  await p.route('**'+messages,async r=>{
   if(r.request().method()!=='POST')return r.continue();
   deliveries.push(r.request().postDataJSON().messageId);
   if(deliveries.length===1)return r.abort('internetdisconnected');
   await r.continue();
  });
  await composer.fill(outgoing);await btn('Gửi').click();
  const retry=p.locator('.tm-send-failure button').first();await retry.waitFor();
  await retry.click();await p.locator('.tm-chat-content p').filter({hasText:outgoing}).waitFor();
  assert.equal(deliveries.length,2);assert.equal(deliveries[0],deliveries[1]);
  const place=packet('',{type:'place',id:'da-lat'}),trip=packet('',{type:'trip',id:plan.id});
  await call(sender,messages,place);await call(owner,messages,trip);await call(owner,messages,trip);
  const notice=actor=>call(actor,api+'?unread=1');
  const prior=(await notice(owner)).unreadNotice;
  await call(sender,messages,place);assert.deepEqual((await notice(owner)).unreadNotice,prior);
  await p.context().setOffline(true);await p.context().setOffline(false);await p.reload();
  await p.locator('.tm-chat-list [data-kind=trip]').first().waitFor();
  const saved=(await call(sender,messages)).items;
  assert.equal(saved.length,4);
  assert.deepEqual(saved.map(x=>x.attachment?.type??'text'),['trip','place','text','text']);
  assert.ok(saved[2].text===outgoing && saved[3].text===incoming);
  assert.deepEqual(await p.locator('.tm-chat-list [data-message-id]').evaluateAll(rows=>rows.map(x=>x.dataset.messageId)),saved.map(x=>x.id).reverse());
  await mark.click();await mark.waitFor({state:'hidden'});assert.equal((await notice(owner)).unreadNotice,undefined);
  await screenshot('connected');
  // Capture only this new thread, after verifying its synthetic messages.
  for(const width of [390,1440]){
    await p.setViewportSize({width,height:844});
    await p.locator('.tm-chat-list [data-kind=trip]').first().waitFor();
    const lines=await p.locator('.tm-chat-content p').allTextContents();
    assert.deepEqual(lines,[incoming,outgoing]);
    assert.equal(await composer.inputValue(),'');
    assert.equal(await p.locator('.tm-chat-bubble[data-time=true]').count(),1);
    const second=p.locator('.tm-chat-bubble').nth(1);
    await second.locator('p').click();
    assert.equal(await second.getAttribute('data-time'),'true');
    await second.locator('p').click();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width>=1024){
      const [log,box]=await Promise.all(['.tm-chat-list','.tm-chat-composer'].map(s=>p.locator('.tm-inbox-thread '+s).first().boundingBox()));
      assert.ok(Math.abs(log.x-box.x)<2 && Math.abs(log.width-box.width)<2,'Conversation and reply box should align');
      const last=await p.locator('.tm-chat-bubble').last().boundingBox();
      const gap=box.y-last.y-last.height;
      assert.ok(gap>=0 && gap<=48,'Short conversation too far from reply box: '+gap);
    }
    await p.screenshot({path:dir+'/conversation-'+width+'.png',animations:'disabled'});
  }
  await p.setViewportSize({width:390,height:844});
  await btn('Thông tin hội thoại').click();
  const another=await login(0),desktop=another.tab;
  try {
    await desktop.setViewportSize({width:1440,height:900});
    await desktop.goto('/inbox');
    const deskLink=desktop.locator('.tm-thread-link[href="'+room+'"]');
    const pinBadge=deskLink.locator('[aria-label="Đã ghim"]');
    await deskLink.waitFor();assert.equal(await pinBadge.count(),0);
    await p.bringToFront();
    const revision=(await call(owner,directory)).pinRevision;
    await btn('Ghim hội thoại').click();await btn('Bỏ ghim hội thoại').waitFor();
    await desktop.bringToFront();await pinBadge.waitFor({timeout:12500});
    assert.equal(await desktop.locator('.tm-thread-link').first().getAttribute('href'),room);
    assert.ok(!(await call(sender,directory)).items.find(item=>item.id===id).pinned);
    assert.equal((await pin(owner,true,revision)).revision,revision+1);
    await pin(owner,false,revision,409);
    await desktop.reload();await pinBadge.waitFor();
    await deskLink.click();
    await desktop.getByRole('button',{name:'Mở thông tin',exact:true}).click();
    await desktop.getByRole('button',{name:'Bỏ ghim hội thoại',exact:true}).click();
    await desktop.getByRole('button',{name:'Ghim hội thoại',exact:true}).waitFor();
    await p.bringToFront();await btn('Ghim hội thoại').waitFor({timeout:12500});
    await btn('Ghim hội thoại').click();await btn('Bỏ ghim hội thoại').waitFor();
    assert.equal((await call(owner,directory)).pinRevision,revision+3);
    await record({id:'pin-sync',independentSessions:2,phoneToDesktop:true,desktopToPhone:true,reload:true,conflict:409});
  }finally{await desktop.context().close()}
  await screenshot('info-390');
  await p.keyboard.press('Escape');
  // Opening a thread in the inbox should pop the current entry instead of adding one.
  await p.getByRole('button',{name:'Về hộp thư',exact:true}).click();
  await p.waitForURL(url=>url.pathname==='/inbox');
  await p.locator('.tm-inbox-back').waitFor({state:'detached'});
  await p.locator('.tm-mobile-bottom a[href^="/community"]').click();
  await p.locator('.tm-mobile-utility a[href="/inbox"]').click();
  await p.waitForURL(url=>url.pathname==='/inbox');
  await link.waitFor();assert.ok(await link.isVisible());
  assert.equal(await p.locator('.tm-inbox-thread:visible').count(),0);
  await screenshot('return-390');
  await p.setViewportSize({width:1440,height:880});await btn('Tin nhắn chờ').click();
  await p.locator('.tm-room-welcome').getByText('Không có tin nhắn chờ.',{exact:true}).waitFor();
  await screenshot('waiting-1440');
  await p.locator('.tm-room-welcome').getByRole('button',{name:'Về hộp thư',exact:true}).click();
  await link.waitFor();
  assert.equal(await p.locator('[name=recipient]').count(),0);
  await btn('Tin nhắn mới').click();
  await p.locator('[name=recipient]').waitFor();
  await p.keyboard.press('Escape');await p.setViewportSize({width:390,height:844});
  await call(owner,plan.trip+'/members/beta2-demo-ux4',{role:null,grantVersion:(await plan.read(sender)).grantVersion},'PUT');
  assert.deepEqual((await call(sender,messages)).items[0].attachment,{available:false});
  await sender.tab.bringToFront();await sender.tab.setViewportSize({width:390,height:844});await sender.tab.goto(room);
  await sender.tab.locator('.tm-chat-list').getByText(/Nội dung này hiện không khả dụng/).first().waitFor({timeout:8000});
  assert.equal(await sender.tab.locator('.tm-chat-list [data-kind=trip]').count(),0);
  await sender.tab.screenshot({path:dir+'/revoked.png',mask:[sender.tab.locator('.tm-chat-content p')]});
  await record({id:'TM-083',pending:1,repeatBeforeAccept:403,declineProtected:409,markedRead:true,retries:2,uniqueSend:1,ordered:4,delivered:['text','text','place','trip'],noDuplicateNotice:true,tripRedacted:true});
  const group='/v1/inbox/'+(await call(owner,'/v1/inbox',{tripId:plan.id})).id;
  await call(owner,group+'/members/demo-ux4',{enabled:true,grantVersion:(await call(owner,group)).grantVersion},'PUT');
  await call(sender,group+'/pin',{pinned:true,revision:(await call(sender,directory)).pinRevision},'PUT');
  assert.ok((await call(sender,directory)).items[0].pinned);
  await call(sender,group+'/leave',{operationId:key(),grantVersion:(await call(sender,group)).grantVersion});
  assert.ok(!(await call(sender,directory)).items.some(t=>t.pinned));
  await call(sender,group,undefined,'GET',404);await call(sender,group+'/messages',packet('QA-C'),'POST',404);
  await call(owner,'/v1/profiles/demo-ux4/block',{enabled:true},'PUT');
  await pin(owner,true,0,404);
  assert.ok(!(await call(owner,directory)).items.some(t=>t.id===id));
  await call(sender,'/v1/inbox',{handle:'demo-owner'},'POST',404);
  await call(owner,'/v1/inbox',{handle:'demo-ux4'},'POST',404);await call(sender,messages,undefined,'GET',404);
  await record({id:'TM-084',createdAtOpen:0,parallelOpen:2,threads:1,self:404,unknown:404,blockedBothWays:404,afterLeavingGroup:[404,404]});
  // Synthetic rooms exist only in this disposable demo project. Exercise
  // a pin outside the first two pages, concurrent updates, and a full page of pins.
  assert.ok(usesFirebaseEmulators());
  const {db}=getFirebaseAdmin(),uid='beta2-demo-owner';
  const ids=Array.from({length:43},(_,i)=>'ffff'+String(i).padStart(28,'0'));
  async function addRooms(rooms){
    const fixture=db.batch();
    for(const rid of rooms){
      fixture.create(db.doc('beta2Accounts/'+uid+'/threads/'+rid),{box:'main'});
      fixture.create(db.doc('beta2Threads/'+rid),{people:[uid,'beta2-demo-companion'],startedBy:uid,pendingRecipient:null});
    }
    await fixture.commit();
  }
  await addRooms(ids.slice(0,1));
  await p.bringToFront();
  await p.goto('/inbox/'+ids[0]);
  const starters=p.locator('.tm-chat-intro button');
  for(const [width,height] of [[320,690],[390,844],[1440,880]]){
    await p.setViewportSize({width,height});
    await p.locator('.tm-chat-hello').waitFor();
    const actions=width>=1280?p.locator('.tm-chat-tools > button:visible'):starters;
    await actions.last().waitFor();
    if(width>=1280)assert(!await starters.first().isVisible());
    assert.equal(await actions.count(),2);
    assert(await actions.evaluateAll(nodes=>nodes.every(el=>{
      const box=el.getBoundingClientRect();
      return box.left>=0 && box.right<=innerWidth && box.bottom<=innerHeight && el.scrollWidth<=el.clientWidth+1;
    })));
    assert.equal(await composer.inputValue(),'');
    assert(await actions.evaluateAll(([a,b])=>Math.abs(a.getBoundingClientRect().top-b.getBoundingClientRect().top)<2));
    await p.screenshot({path:dir+'/first-'+width+'.png',animations:'disabled'});
    for(const i of [0,1]){
      await actions.nth(i).click();
      const picker=p.locator('.tm-attachment-sheet');
      await picker.waitFor();
      await p.keyboard.press('Escape');
      await picker.waitFor({state:'hidden'});
    }
    await composer.fill('Đi đâu nhỉ?');
    await starters.first().waitFor({state:'hidden'});
    await composer.fill('');
    await actions.first().waitFor();
  }
  assert.equal((await call(owner,'/v1/inbox/'+ids[0]+'/messages')).items.length,0);
  await record({case:'empty-direct',widths:[320,390,1440],place:true,trip:true,sent:0});
  await addRooms(ids.slice(1));
  const initial=await call(owner,directory);
  assert.ok(!initial.items.some(t=>ids.slice(-2).includes(t.id)));
  const race=await Promise.all(ids.slice(-2).map(rid=>owner.tab.request.put('/v1/inbox/'+rid+'/pin',{
    headers:owner.headers,data:{pinned:true,revision:initial.pinRevision}
  })));
  assert.deepEqual(race.map(r=>r.status()).sort(),[200,409]);
  const firstPinned=await call(owner,directory),winner=ids.slice(-2)[race.findIndex(r=>r.status()===200)];
  assert.equal(firstPinned.items[0].id,winner);assert.ok(firstPinned.items[0].pinned);
  const expected=[...ids.slice(0,21).reverse(),winner];
  await db.doc('beta2Accounts/'+uid).update({inboxPins:{ids:expected,revision:firstPinned.pinRevision+1}});
  await call(owner,directory+'&cursor='+firstPinned.nextCursor,undefined,'GET',409);
  const allRooms=[];let cursor=null,rounds=0;
  do{
    const page=await call(owner,directory+(cursor?'&cursor='+cursor:''));
    assert.ok(page.items.length<=20&&page.items.length>0);
    allRooms.push(...page.items);cursor=page.nextCursor;assert.ok(++rounds<6);
  }while(cursor);
  assert.deepEqual(allRooms.filter(t=>t.pinned).map(t=>t.id),expected);
  assert.equal(new Set(allRooms.map(t=>t.id)).size,allRooms.length);
  assert.deepEqual(allRooms.filter(t=>ids.includes(t.id)).map(t=>t.id).sort(),ids);
  await record({case:'pin-pages',deepPin:true,simultaneous:[200,409],stalePage:409,rooms:ids.length,pins:expected.length,pages:rounds,duplicates:0});
 }finally{await sender.tab.context().close()}
}
