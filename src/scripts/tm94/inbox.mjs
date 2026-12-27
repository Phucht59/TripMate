import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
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
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.screenshot({path:dir+'/conversation-'+width+'.png',animations:'disabled'});
  }
  await p.setViewportSize({width:390,height:844});
  await call(owner,plan.trip+'/members/beta2-demo-ux4',{role:null,grantVersion:(await plan.read(sender)).grantVersion},'PUT');
  assert.deepEqual((await call(sender,messages)).items[0].attachment,{available:false});
  await sender.tab.bringToFront();await sender.tab.setViewportSize({width:390,height:844});await sender.tab.goto(room);
  await sender.tab.locator('.tm-chat-list').getByText(/Nội dung này hiện không khả dụng/).first().waitFor({timeout:8000});
  assert.equal(await sender.tab.locator('.tm-chat-list [data-kind=trip]').count(),0);
  await sender.tab.screenshot({path:dir+'/revoked.png',mask:[sender.tab.locator('.tm-chat-content p')]});
  await record({id:'TM-083',pending:1,repeatBeforeAccept:403,declineProtected:409,markedRead:true,retries:2,uniqueSend:1,ordered:4,delivered:['text','text','place','trip'],noDuplicateNotice:true,tripRedacted:true});
  const group='/v1/inbox/'+(await call(owner,'/v1/inbox',{tripId:plan.id})).id;
  await call(owner,group+'/members/demo-ux4',{enabled:true,grantVersion:(await call(owner,group)).grantVersion},'PUT');
  await call(sender,group+'/leave',{operationId:key(),grantVersion:(await call(sender,group)).grantVersion});
  await call(sender,group,undefined,'GET',404);await call(sender,group+'/messages',packet('QA-C'),'POST',404);
  await call(owner,'/v1/profiles/demo-ux4/block',{enabled:true},'PUT');
  await call(sender,'/v1/inbox',{handle:'demo-owner'},'POST',404);
  await call(owner,'/v1/inbox',{handle:'demo-ux4'},'POST',404);await call(sender,messages,undefined,'GET',404);
  await record({id:'TM-084',createdAtOpen:0,parallelOpen:2,threads:1,self:404,unknown:404,blockedBothWays:404,afterLeavingGroup:[404,404]});
 }finally{await sender.tab.context().close()}
}
