import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {createAuthority} from '../../services/api/index.ts';
import {call} from '../m6-pilot.mjs';
import {newPlan,key} from './trip-fixture.mjs';

// Numbers are scripted purchases, not survey data. Indices in a subgroup are zero-based.
const people=[
 ['Huy','Trưởng chuyến ứng tiền phòng','Nghỉ dưỡng',129000,'Lưu trú',3200000,[],'Nhóm mình hẹn ở sảnh lúc bảy giờ nhé.'],
 ['An','Biên tập lịch, thuê xe cho nhóm nhỏ','Đi tự túc',32000,'Di chuyển',615000,[1,2,3,4,5],'Đi từ hồ lên ga mất bao lâu nếu đi xe máy?'],
 ['Vy','Trông quỹ, ứng bữa sáng','Ẩm thực',55000,'Ăn uống',529001,[],'Mình sẽ gom hóa đơn bữa sáng, ai ăn chay báo trước nhé.'],
 ['Mai','Đi bộ tiết kiệm, mua nước cho hai người','Đi bộ',15000,'Ăn uống',35000,[3,7],'Có lối đi bộ nào ít dốc quanh hồ không?'],
 ['Bảo','Mua vé hộ ba người','Văn hóa',80000,'Vé tham quan',360000,[2,4,8],'Cả nhóm nhớ mang giấy tờ để nhận vé.'],
 ['Lan','Mua sắm riêng, chia quà chung','Nghỉ dưỡng',1250000,'Mua sắm',413500,[0,5,6],'Mứt dâu loại ít đường ở đâu ngon nhỉ?'],
 ['Nam','Trả hộ người khác','Nhiếp ảnh',210000,'Khác',310000,[7,8],'Đã đặt hai chỗ chụp hình cho hai bạn đi sau.'],
 ['Thu','Đi cà phê theo cặp','Cà phê',68000,'Ăn uống',121001,[3,7],'Quán nào có chỗ ngồi ngoài trời vào buổi sáng?'],
 ['Kiên','Thanh toán ngoại tệ','Đi tự túc',120000,'Di chuyển',23.45,[0,8,9],'Mình thanh toán chuyến xe bằng đô, mọi người nhớ tách tiền tệ nhé.'],
 ['Ngọc','Đến muộn, chỉ đi một chặng','Thiên nhiên',44000,'Di chuyển',97000,[0,9],'Mình tới sau, cho mình xin điểm hẹn cuối ngày nhé.']
].map(([name,style,taste,own,category,amount,subset,body],i)=>({
 name,style,taste,own,category,amount,subset,body,currency:i===8?'USD':'VND',
 handle:'tour'+(i+10),uid:'demo-tour-'+(i+10),role:i===0?'OWNER':i===1?'EDITOR':'COMPANION'
}));
const button=(tab,name)=>tab.getByRole('button',{name,exact:true}).first();
async function register(person,password){
 const {auth,db}=getFirebaseAdmin();
 const {uid,handle, name:displayName,taste}=person;
 const email=handle+'@tripmate.example.test';
 await auth.createUser({uid,email,password,emailVerified:true});
 await db.doc('members/'+uid).create({enabled:true,status:'active'});
 const r=await fetch('http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{
   method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 assert.ok(r.ok);
 const {idToken}=await r.json();
 const onboarding=await createAuthority().request('/v1/account/onboarding',{method:'POST',headers:{authorization:'Bearer '+idToken,'content-type':'application/json'},body:JSON.stringify({handle,displayName,tastes:[taste]})});
 assert.equal(onboarding.status,200);
 return email;
}
export async function run({login,f,record,shot,wait}){
 assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
 const cast=[],errors=[],issues=[];
 const check=async (task,fn)=>{
   try{await fn();await record({task,passed:true})}
   catch(e){const issue={task,error:e.message.split('\n')[0].slice(0,150),line:e.stack.match(/tenpeople.mjs:\d+/)?.[0]};
     issues.push(issue);await record(issue);console.log(issue);
     const active=cast.find(a=>task.endsWith(a.handle));
     if(active)await shot(active.tab,'failure-'+task).catch(()=>{});}
 };
 const see=async(actor,url,ready)=>{
   const t=actor.tab;await t.bringToFront();await t.goto(url);await t.locator(ready).first().waitFor();await t.evaluate(()=>document.fonts.ready);await wait(220);
 };
 const snap=async(actor,name)=>{
   const tab=actor.tab;await wait(230);
   const view=await tab.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,broken:[...document.images].filter(i=>i.complete&&i.currentSrc&&!i.naturalWidth).length}));
   await record({handle:actor.handle,screen:name,...view});await shot(tab,name);
   assert.ok(view.overflow<=1 && view.broken===0,'layout or image error '+name);
 };
 for(const [i,person] of people.entries()){
   const email=await register(person,f.password);
   const actor=await login(f.accounts.push(email)-1);
   const t=actor.tab;t.setDefaultTimeout(7000);
   await t.setViewportSize(i===0?{width:1440,height:900}:i===3?{width:320,height:700}:{width:390,height:844});
   await t.emulateMedia({colorScheme:i%2?'dark':'light',reducedMotion:'reduce'});
   t.on('pageerror',e=>errors.push([person.handle,e.name]));
   await t.waitForURL('**/trips');
   cast.push({...actor,...person});await record({registered:person.handle,login:true});
 }
 await record({people});
 const [lead,editor,manager]=cast;
 const plan=await newPlan(lead,{title:'Đà Lạt cùng mười người bạn',destination:'Đà Lạt'});
 const {trip,path,read,date,add}=plan;
 const revision=async()=>(await read()).trip.revision;
 const apply=async(actor,change)=>call(actor,trip+'/apply',{operationId:key(),baseRevision:await revision(),...change});
 for(const user of cast.slice(1)){
   const {id}=await call(lead,trip+'/invites',{operationId:key(),handle:user.handle,role:user.role});
   await call(user,'/v1/invites/'+id+'/accept',{});
   assert.equal((await read(user)).role,user.role);
 }
 await record({joined:cast.length});
 await add({title:'Ăn sáng ở chợ',location:'Chợ Đà Lạt',time:'07:30',sharedNote:'Hẹn ở cửa chính'},'Mã phòng riêng 384','breakfast');
 await add({title:'Ra hồ',time:'09:00',placeId:'da-lat'},'','lake');
 await check('schedule',async()=>{
   const fields={title:'Chụp ảnh',time:'09:30',date:date(1),dayIndex:null,location:'Ven hồ',placeId:null,sharedNote:'Mang chân máy'};
   const command={action:'save-stop',stopId:'camera',fields,privateNote:'Ống kính của An',operationId:key(),baseRevision:await revision()};
   await call(cast[3],trip+'/apply',command,'POST',403);
   await call(editor,trip+'/apply',command);
   await call(lead,trip+'/apply',{...command,stopId:'stale',operationId:key()},'POST',409);
   assert.equal((await read(manager)).activities.length,3);
   await see(editor,path,'.tm-plan-row');await editor.tab.locator('.tm-overlap').first().waitFor();
   await snap(editor,'overlap');
   const actions=editor.tab.locator('.tm-itinerary-actions');
   assert.ok(!await actions.isVisible());
   await button(editor.tab,'Công cụ ngày').click();await actions.waitFor();
   await snap(editor,'arrange-open');
   await button(editor.tab,'Công cụ ngày').click();
   await apply(editor,{...command,baseRevision:await revision(),operationId:key(),fields:{...fields,time:'10:30'}});
   await see(lead,path,'.tm-plan-row');assert.equal(await lead.tab.locator('.tm-overlap').count(),0);
   await snap(lead,'plan');
 });
 for(const actor of cast)await check('planner-'+actor.handle,async()=>{
   await see(actor,path,'.tm-plan-line .tm-plan-row');
   const text=await actor.tab.locator('main').innerText();
   assert.match(text,/Ăn sáng ở chợ/);assert.match(text,/10:30/);assert.doesNotMatch(text,/Mã phòng riêng|Ống kính của An/);
   assert.equal(await actor.tab.locator('.tm-itinerary-tools').count(),Number(actor.role!=='COMPANION'));
   if(actor===cast[3]){
     await snap(actor,'companion');
     await actor.tab.locator('.tm-plan-row').filter({hasText:'Chụp ảnh'}).first().click();
     const dialog=actor.tab.locator('dialog.tm-change-preview');
     await dialog.waitFor();assert.match(await dialog.innerText(),/Người chỉnh sửa đổi lịch/);
     assert.doesNotMatch(await dialog.innerText(),/Ống kính của An/);
     await snap(actor,'change-preview');
     await actor.tab.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   }
   if(actor===editor){
     await actor.tab.locator('.tm-plan-row').filter({hasText:'Chụp ảnh'}).first().click();
     const note=actor.tab.locator('.tm-activity-note .tm-slot-change');
     await note.waitFor();assert.match(await note.innerText(),/Người chỉnh sửa đổi lịch/);
     await actor.tab.keyboard.press('Escape');await note.waitFor({state:'hidden'});
   }
   await actor.tab.locator('.tm-plan-day-list button').nth(1).click();await actor.tab.locator('.tm-day-start').waitFor();
 });
 const ledger=trip+'/expenses',overview=(actor=lead)=>call(actor,ledger+'/overview');
 const permission=async manage=>call(lead,trip+'/finance/permissions',{...(await overview()).finance.permissions.find(x=>x.uid===manager.uid),manage,operationId:key()},'PUT');
 await check('budget',async()=>{
   const budget=async(actor,status)=>call(actor,trip+'/budget',{operationId:key(),amount:5500000,currency:'VND',baseRevision:await revision()},'PUT',status);
   await budget(editor,403);await budget(manager,403);await permission(true);await budget(manager,200);
   assert.equal((await overview(manager)).canManage,true);await permission(false);await budget(manager,403);
   assert.equal((await overview()).budget.amount,5500000);
 });
 for(const [i,actor] of cast.entries())await check('private-'+actor.handle,async()=>{
   const t=actor.tab;
   await see(actor,ledger.slice(3),'.tm-expense-page,button[aria-pressed]');
   await button(t,'Chỉ mình tôi').click();await button(t,'Ghi nhanh chi phí').click();
   const form=t.locator('.tm-expense-sheet');
   await form.locator('[name=vnd-display]').fill(String(actor.own));
   await button(form,actor.category).click();
   await form.locator('details summary').first().click();
   await form.locator('[name=note]').fill('Khoản riêng '+actor.name);
   if(i===3||i===5)await snap(actor,'private-'+actor.handle);
   await button(t,'Lưu khoản chi').click();
   await form.waitFor({state:'hidden'});
   assert.equal((await overview(actor)).privateActual.VND,actor.own);
 });
 const expected={VND:cast.map(()=>0),USD:cast.map(()=>0)},totals={VND:0,USD:0};
 for(const [i,actor] of cast.entries())await check('shared-'+actor.handle,async()=>{
   const {category,amount:originalAmount,currency}=actor;
   const group=actor.subset.length?actor.subset:cast.map((_,j)=>j);
   const order=group.map(j=>cast[j].uid).sort();
   const input={operationId:key(),baseRevision:await revision(),originalAmount,currency,category,visibility:'shared',note:actor.style,splitWith:actor.subset.map(j=>cast[j].uid)};
   const saved=await call(actor,ledger,input);
   assert.deepEqual(await call(actor,ledger,input),saved);
   const units=Math.round(originalAmount*(currency==='USD'?100:1));
   totals[currency]+=units;expected[currency][i]+=units;
   for(const j of group)expected[currency][j]-=Math.floor(units/group.length)+Number(order.indexOf(cast[j].uid)<units%group.length);
 });
 const splitNet=rows=>{
   const amounts={VND:cast.map(()=>0),USD:cast.map(()=>0)};
   for(const row of rows){
     const from=cast.findIndex(a=>a.uid===row.from),to=cast.findIndex(a=>a.uid===row.to);
     assert.ok(from>=0&&to>=0);
     amounts[row.currency][from]-=row.minorAmount;amounts[row.currency][to]+=row.minorAmount;
   }
   return amounts;
 };
 await see(cast[8],ledger.slice(3),'#trip-transfers');await snap(cast[8],'multi-currency');
 await check('net-preview',async()=>{
   const lines=cast[8].tab.locator('.tm-net-line');assert.equal(await lines.count(),2);
   assert.match((await lines.allInnerTexts()).join(' '),/15,63/);
   assert.match((await lines.allInnerTexts()).join(' '),/647.900/);
   const round=cast[8].tab.locator('.tm-rounding').first();await round.locator('summary').click();
   await round.scrollIntoViewIfNeeded();await snap(cast[8],'rounding');
 });
 await see(cast[3],ledger.slice(3),'#trip-transfers');await snap(cast[3],'balance');
 const first=await overview();
 await record({totals,expected,actual:first.sharedActual,balances:splitNet(first.split),transfers:first.split.length});
 for(const actor of cast)await check('ledger-'+actor.handle,async()=>{
   const chart=await overview(actor);
   const mine=await call(actor,ledger+'?visibility=private'),shared=await call(actor,ledger);
   assert.equal(chart.members.length,10);
   assert.equal(mine.items.length,1);assert.equal(mine.items[0].note,'Khoản riêng '+actor.name);
   assert.equal(shared.items.length,10);assert.ok(!JSON.stringify(shared).includes('Khoản riêng'));
   assert.deepEqual(chart.sharedActual,totals);assert.equal(chart.privateActual.VND,actor.own);
   assert.deepEqual(splitNet(chart.split),expected);
 });
 await check('reconcile',async()=>{
   const url=trip+'/finance/reconcile';
   const {proposalVersion,...entry}=first.split.find(x=>x.currency==='VND');
   const payer=cast.find(a=>a.uid===entry.from),recipient=cast.find(a=>a.uid===entry.to);
   const unrelated=cast.find(a=>a!==payer && a!==recipient);
   const send=async()=>{
     const {proposalVersion,...row}=(await overview(payer)).split.find(x=>x.from===entry.from&&x.to===entry.to&&x.currency===entry.currency);
     const data={...row,operationId:key(),version:proposalVersion,action:'propose'};
     await call(payer,url,data);await call(payer,url,data);
   };
   const decide=async(actor,action,status=200)=>{
     const {id,version}=(await overview(recipient)).finance.pending[0];
     await call(actor,url,{id,version,operationId:key(),action},'POST',status);
   };
   await send();await decide(payer,'confirm',403);await decide(unrelated,'dispute',403);
   await decide(recipient,'dispute');assert.deepEqual(splitNet((await overview()).split),expected);
   await see(payer,ledger.slice(3),'#trip-transfers');await payer.tab.locator('.tm-money-state').first().scrollIntoViewIfNeeded();
   await snap(payer,'dispute');
   const panel=payer.tab.locator('#trip-transfers');
   const mine=panel.getByRole('button',{name:/Liên quan đến tôi/});
   await mine.click();assert.equal(await mine.getAttribute('aria-pressed'),'true');
   await snap(payer,'mine');
   await record({personalFilter:await panel.innerText()});
   await mine.click();
   await decide(payer,'cancel');assert.deepEqual(splitNet((await overview()).split),expected);
   await send();await decide(recipient,'confirm');
   const settled=structuredClone(expected);
   settled.VND[cast.indexOf(payer)]+=entry.minorAmount;settled.VND[cast.indexOf(recipient)]-=entry.minorAmount;
   assert.deepEqual(splitNet((await overview()).split),settled);assert.deepEqual((await overview()).sharedActual,totals);
   await see(payer,ledger.slice(3),'#trip-transfers');
   assert.match(await payer.tab.locator('.tm-net-line').innerText(),/15,63/);
   await snap(payer,'after-confirm');
   await record({paidBy:payer.handle,receivedBy:recipient.handle,confirmed:entry.minorAmount});
 });
 await check('split-preview',async()=>{
   const user=cast[3],t=user.tab;
   await see(user,ledger.slice(3),'#trip-transfers');
   await button(t,'Chi phí chung').click();await button(t,'Ghi nhanh chi phí').click();
   const form=t.locator('.tm-expense-sheet');
   await form.locator('[name=vnd-display]').fill('35000');
   await button(form,'Ăn uống').click();
   const options=form.locator('details summary').first();
   await snap(user,'default-split');
   const initial=await options.innerText();
   await options.click();
   await button(form,'Chọn người').click();
   const boxes=form.locator('fieldset input[type=checkbox]');
   await boxes.first().waitFor({state:'attached'});
   const select=form.locator('fieldset label').filter({hasText:'Thu'}).locator('input[type=checkbox]');
   await select.check();const one=await options.innerText();
   await select.uncheck();const none=await options.innerText();
   await snap(user,'no-selection');await record({initial,one,none});
   assert.match(none,/Chưa chọn ai/);
   assert.ok(await button(t,'Chọn người để chia').isDisabled());
   await select.check();await form.locator('fieldset label').filter({hasText:'Mai'}).locator('input').check();
   assert.match(await t.locator('.tm-save-count').innerText(),/Chia 2 người/);
   await button(form,'Cả nhóm').click();
   assert.match(await t.locator('.tm-save-count').innerText(),/Chia 10 người/);
   await t.keyboard.press('Escape');
   assert.deepEqual((await overview()).sharedActual,totals);
 });
 await check('actions',async()=>{
   const actor=cast[3], t=actor.tab;
   await see(actor,'/community?feed=following','.tm-discover-authors');
   await snap(actor,'before-follow');
   await t.locator('[data-create-trigger]:visible').first().click();
   await t.locator('#tm-create-actions:not([inert])').waitFor();
   await snap(actor,'add-menu');await t.keyboard.press('Escape');
 });
 const posts=[];
 for(const [i,actor] of cast.entries())await check('post-'+actor.handle,async()=>{
   const t=actor.tab;
   await see(actor,'/community?create=post','dialog.tm-dialog-composer[open]');
   const form=t.locator('dialog.tm-dialog-composer[open]');
   await form.getByRole('textbox',{name:'Nội dung'}).fill(actor.body);
   if(actor.body.endsWith('?'))await form.locator('.tm-post-purpose select').selectOption('question');
   const sent=t.waitForResponse(r=>new URL(r.url()).pathname==='/v1/community'&&r.request().method()==='POST');
   await button(form,'Đăng bài').click();const response=await sent;assert.equal(response.status(),200);
   const {id}=await response.json();assert.ok(id);posts[i]=id;
   await form.waitFor({state:'hidden'});
 });
 for(const [i,actor] of cast.entries())await check('feed-'+actor.handle,async()=>{
   const n=(i+1)%10,friend=cast[n],post=posts[n];
   assert.ok(post);
   await call(actor,'/v1/profiles/'+friend.handle+'/follow',{enabled:true},'PUT');
   await see(actor,'/community?feed=following','.tm-feed-entry .tm-post');
   const rows=actor.tab.locator('.tm-feed-entry .tm-post');
   assert.equal(await rows.count(),1);assert.ok((await rows.first().innerText()).includes(friend.body));
   const box=await rows.first().boundingBox();
   await record({feed:actor.handle,author:friend.handle,top:box.y,end:box.y+box.height,viewport:actor.tab.viewportSize()});
   if(i===3)assert.ok(box.y<200,'first post at '+box.y);
   if(i===2||i===3)await snap(actor,i===2?'following':'following-small');
   if(i===0){
     await wait(1100);
     const rail=actor.tab.locator('.tm-community-rail section').filter({hasText:'Người cùng gu du lịch'});
     await record({railShown:await rail.isVisible(),railPeople:await rail.locator('.tm-rail-person').count(),sharedTaste:friend.taste===actor.taste});
     await snap(actor,'following-wide');assert.equal(await rail.isVisible(),false);
   }
   const reply='Mình đã đọc, hẹn gặp ở Đà Lạt nhé. '+actor.name;
   await call(actor,'/v1/posts/'+post+'/comments',{operationId:key(),body:reply,placeIds:[]});
   await see(friend,'/posts/'+post,'.tm-post-detail .tm-post-content');
   await friend.tab.locator('.tm-post-detail').getByText(reply,{exact:false}).first().waitFor();
   if(i===2)await snap(friend,'comments');
 });
 await check('following-multiple',async()=>{
   const user=cast[3],t=user.tab;
   await call(user,'/v1/profiles/'+cast[5].handle+'/follow',{enabled:true},'PUT');
   await see(user,'/community?feed=following','.tm-feed-entry .tm-post');
   const rows=t.locator('.tm-feed-entry .tm-post');
   const verify=async()=>{
     await rows.nth(1).waitFor();
     const bodies=await rows.allInnerTexts();
     assert.equal(bodies.length,2);
     for(const i of [4,5])assert.ok(bodies.some(text=>text.includes(cast[i].body)));
   };
   await verify();await snap(user,'following-many');
   const tabs=t.locator('.tm-page-tabs');
   await button(tabs,'Dành cho bạn').click();await t.waitForURL('**/community?feed=for-you');
   await button(tabs,'Đang theo dõi').click();await t.waitForURL('**/community?feed=following');
   await verify();await t.reload();await verify();
 });
 let groupHref;
 const directChat=new Map();
 const packet=text=>({text,attachment:null,operationId:key(),messageId:key()});
 await check('group',async()=>{
   const {id}=await call(lead,'/v1/inbox',{tripId:plan.id});
   const api='/v1/inbox/'+id;
   groupHref='/inbox/'+id;
   for(const other of cast.slice(1))await call(lead,api+'/members/'+other.handle,{enabled:true,grantVersion:(await call(lead,api)).grantVersion},'PUT');
   for(const actor of cast){
     const data=packet(actor.name+' đã xem lịch và phần chia.');
     await call(actor,api+'/messages',data);await call(actor,api+'/messages',data);
   }
   const messages=await call(editor,api+'/messages');
   for(const actor of cast)assert.equal(messages.items.filter(msg=>msg.text===actor.name+' đã xem lịch và phần chia.').length,1);
   await see(cast[3],'/inbox/'+id,'.tm-chat-content p');await snap(cast[3],'group');
   await record({groupSenders:cast.length,visibleMessages:messages.items.length});
 });
 for(let i=0;i<10;i+=2)await check('dm-'+cast[i].handle,async()=>{
   const sender=cast[i],other=cast[i+1];
   const {id}=await call(sender,'/v1/inbox',{handle:other.handle});
   const api='/v1/inbox/'+id,url='/inbox/'+id;
   directChat.set(other.handle,url);directChat.set(sender.handle,url);
   const hello=other.name+' ơi, xác nhận giúp mình giờ hẹn nhé.';
   await call(sender,api+'/messages',packet(hello));
   const t=other.tab;
   await see(other,url,'.tm-chat-content p');
   await t.getByText(hello,{exact:false}).first().waitFor();
   const accept=button(t,'Chấp nhận');if(await accept.isVisible())await accept.click();
   const reply='Mình đồng ý, hẹn lúc bảy giờ. '+other.name;
   await t.locator('textarea[placeholder="Nhắn tin…"]').fill(reply);await button(t,'Gửi').click();
   await t.locator('.tm-chat-content p').filter({hasText:reply}).first().waitFor();
   await see(sender,url,'.tm-chat-content p');await sender.tab.locator('.tm-chat-content p').filter({hasText:reply}).first().waitFor();
   if(!i||i===2)await snap(sender,i?'dm-mobile':'dm');
   const persisted=await call(sender,api+'/messages');
   assert.equal(persisted.items.filter(m=>m.text===reply).length,1);
   await call(cast[(i+2)%10],api+'/messages',undefined,'GET',404);
 });
 for(const [i,actor] of cast.entries())await check('discover-'+actor.handle,async()=>{
   const t=actor.tab;
   await see(actor,'/explore','.tm-moment');await t.locator('.tm-explore-search input').first().fill('da lat');
   const result=t.locator('[data-result="place-da-lat"] a .tm-moment-photo').first();
   await result.click();await t.locator('.tm-place-tasks').waitFor();
   await t.locator('.tm-place-tasks [data-save-kind=place][aria-disabled=false]').click();
   await t.locator('.tm-place-tasks [aria-pressed=true][data-save-kind=place]').waitFor();
   await t.reload();await t.locator('.tm-place-tasks [aria-pressed=true][data-save-kind=place]').waitFor();
   if(i===5)await snap(actor,'place');
 });
 await check('ratings',async()=>{
   const url='/v1/places/da-lat/review';
   for(const [i,actor] of cast.entries()){
     const body={stars:1+i%5,text:actor.name+' thích đi quanh hồ buổi sớm.',baseUpdatedAt:null};
     await call(actor,url,body,'PUT');await call(actor,url,body,'PUT');
   }
   const rows=(await call(lead,url+'s')).items;
   assert.equal(rows.length,10);assert.equal(rows.reduce((sum,r)=>sum+r.stars,0),30);
   await see(cast[4],'/places/da-lat?chapter=reviews','.tm-rating-summary');
   assert.match(await cast[4].tab.locator('.tm-rating-summary').innerText(),/3\/5/);
   await snap(cast[4],'scores');
 });
 await check('collections',async()=>{
   const actor=cast[6],t=actor.tab;
   const group=await call(actor,'/v1/saved-collections',{operationId:key(),title:'Góc chụp buổi sớm'});
   await call(actor,'/v1/saved/place/da-lat',{enabled:true,collectionId:group.id},'PUT');
   await see(actor,'/saved/'+group.id,'.tm-library-item');
   await snap(actor,'saved');
   assert.ok(!(await call(editor,'/v1/saved-collections')).items.some(row=>row.id===group.id));
 });
 await check('fund',async()=>{
   await permission(true);
   const api=trip+'/finance/reconcile';
   const pay={action:'propose',from:lead.uid,to:manager.uid,currency:'VND',fund:'contribute',minorAmount:500000,version:(await overview()).finance.version,operationId:key()};
   await call(lead,api,pay);
   assert.equal((await overview()).finance.fund.incoming,0);
   const pending=(await overview(manager)).finance.pending.find(x=>x.from===lead.uid);
   const ok={action:'confirm',id:pending.id,version:pending.version,operationId:key()};
   await call(manager,api,ok);await call(manager,api,ok);
   assert.equal((await overview()).finance.fund.incoming,500000);
   assert.deepEqual((await overview()).sharedActual,totals);
   await record({fundConfirmed:500000});
 });
 await check('privacy-after-role-change',async()=>{
   const actor=cast[9],member=trip+'/members/'+actor.uid;
   const before=splitNet((await overview()).split);
   const t=lead.tab;
   await see(lead,trip.slice(3)+'/members','.tm-trip-workspace');
   await button(t,'Quản lý Ngọc').click();
   const select=t.locator('.tm-member-actions select');
   await select.scrollIntoViewIfNeeded();
   await snap(lead,'role-picker');
   await select.selectOption('VIEWER');
   const warning=t.locator('dialog[open]').filter({hasText:'Xác nhận đổi quyền'});
   await warning.getByText(/324.400/).first().waitFor();
   await snap(lead,'role-confirm');
   await button(warning,'Hủy').click();await warning.waitFor({state:'hidden'});
   assert.equal((await read(actor)).role,'COMPANION');
   await select.selectOption('VIEWER');await warning.getByText(/324.400/).first().waitFor();
   const response=t.waitForResponse(r=>r.url().endsWith(member)&&r.request().method()==='PUT');
   await button(warning,'Xác nhận đổi quyền').click();
   assert.equal((await response).status(),200);
   const next=await overview(),after=splitNet(next.split);
   await record({roleChange:{role:(await read(actor)).role,oldVND:before.VND[9],oldUSD:before.USD[9],newVND:after.VND[9],newUSD:after.USD[9]}});
   await see(lead,ledger.slice(3),'#trip-transfers');
   const transfers=t.locator('#trip-transfers');
   await transfers.scrollIntoViewIfNeeded();
   assert.equal(next.former.find(r=>r.uid===actor.uid).viewer,true);assert.deepEqual(before,after);
   await record({afterRoleText:await transfers.innerText()});await snap(lead,'after-role');
   await call(actor,ledger+'/overview',undefined,'GET',404);
   await see(actor,path,'.tm-reader');
   assert.equal(await actor.tab.locator('.tm-add-day-stop,.tm-plan-spend,.tm-activity-note').count(),0);
   await snap(actor,'reader');
   if(groupHref){
     await see(actor,groupHref,'body');
     await wait(1200);
     await record({groupAfterViewer:{messages:await actor.tab.locator('.tm-chat-content p').count(),composer:await actor.tab.locator('.tm-chat-composer textarea').isVisible()}});
     await snap(actor,'group-after-role');
   }
 });
 const screens=[
   ['/today','today'],['/settings','preferences'],['/settings/privacy','privacy'],['/notifications','alerts'],
   ['/profile','profile'],['/settings/notifications','notifications'],['/guides/new','guide'],
   [trip.slice(3)+'/members','members'],[trip.slice(3)+'/memories','album'],['/trips/new','newtrip']
 ];
 for(const [i,[url,label]] of screens.entries())await check('visit-'+label,async()=>{
   const actor=cast[i];
   await see(actor,url,'main');await wait(600);
   const text=await actor.tab.locator('main').innerText();
   assert.ok(text.trim().length>10);assert.doesNotMatch(text,/Đã có lỗi xảy ra|Không tìm thấy trang/);
   await snap(actor,label);
 });
 await check('notifications-context',async()=>{
   const user=cast[3],chat=directChat.get(user.handle);
   assert.ok(chat);
   const unread=async()=>(await call(user,'/v1/notifications?mode=unread')).items.filter(n=>n.type==='message')
     .map(n=>n.href===chat?'direct':n.href===groupHref?'group':'other');
   await call(cast[2],'/v1'+chat+'/messages',packet('Đã sửa giờ rồi nhé.'));
   await call(lead,'/v1'+groupHref+'/messages',packet('Hẹn gặp cả nhóm nhé.'));
   const labels=(await call(user,'/v1/notifications?mode=unread')).items.filter(n=>n.type==='message').map(n=>n.label);
   assert.deepEqual(labels.sort(),['Tin nhắn nhóm','Tin nhắn riêng']);
   await see(user,'/notifications','.tm-notice-mode');await snap(user,'message-sources');
   const before=await unread();
   const receipt=(await call(user,'/v1/notifications?mode=unread')).items.find(n=>n.href===chat);
   assert.ok(receipt.version);
   await call(user,'/v1/notifications/'+receipt.id+'/read?version='+encodeURIComponent(receipt.version)+'&seenMessage='+key(),{},'PUT',409);
   // Background apps may first lose focus without becoming hidden.
   await user.tab.addInitScript(()=>{document.hasFocus=()=>false});
   await see(user,chat,'.tm-chat-content p');
   await wait(1200);
   assert.deepEqual((await unread()).sort(),['direct','group']);
   await user.tab.evaluate(()=>{
     Object.defineProperty(document,'hidden',{configurable:true,value:true});
     document.dispatchEvent(new Event('visibilitychange'));
   });
   await wait(1100);assert.deepEqual((await unread()).sort(),['direct','group']);
   await user.tab.evaluate(()=>{
     delete document.hidden;delete document.hasFocus;
     document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));
   });
   await user.tab.locator('.tm-chat-content p').first().waitFor();
   await wait(1400);
   const after=await unread();
   await record({messageNotices:{before,after}});
   await see(user,'/notifications','.tm-notice-mode');
   await snap(user,'notices-after-read');
   assert.deepEqual(before.sort(),['direct','group']);assert.deepEqual(after,['group']);
 });
 await check('weekend',async()=>{
   const user=cast[9],t=user.tab;
   await button(t,'Cuối tuần này').click();
   const choice={start:await t.locator('input[name=startDate]').inputValue(),end:await t.locator('input[name=endDate]').inputValue()};
   await record({weekend:choice,today:date(0)});await snap(user,'weekend');if(choice.start<date(0))assert.ok(await t.locator('.tm-date-past').isVisible());
 });
 await record({errors,issues,done:true});
 assert.equal(issues.length,0,'see tenpeople/results.json');assert.deepEqual(errors,[]);
}
