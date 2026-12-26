import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {newPlan,ownerOf,key} from './trip-fixture.mjs';

export async function run({p,login,shot,record,wait,dir}){
 const owner=await ownerOf(p),friend=await login(3),q=friend.tab;
 const title='Sớm mai ở Đà Lạt';
 const {id,trip,read,apply,add}=await newPlan(owner,{title});
 const planner='/trips/'+id+'/planner',handle='demo-ux4';
 const room='/inbox/'+(await call(owner,'/v1/inbox',{handle})).id,chat='/v1'+room,messages=chat+'/messages';
 const chatShot=name=>q.screenshot({path:dir+'/'+name+'.png',animations:'disabled',mask:[q.locator('.tm-chat-content p').filter({hasText:'Gặp nhau sáng mai'})],maskColor:'#727780'});
 const packet=attachment=>({messageId:key(),operationId:key(),text:'',attachment});
 const attachment={type:'trip',id};
 const btn=(name,root=p)=>root.getByRole('button',{name,exact:true}).first();
 const previews=async()=> (await call(friend,messages)).items.filter(row=>row.attachment).map(row=>row.attachment);
 const noAccess=async(count)=>{
  assert.deepEqual(await previews(),Array.from({length:count},()=>({available:false})));
  await call(friend,trip,undefined,'GET',404);
  // A prior member keeps the unavailable trip pointer only. No title, dates, role or balance.
  const retained=(await call(friend,'/v1/trips')).items.filter(row=>row.id===id);
  assert.deepEqual(retained,count===1?[]:[{id,available:false}]);
  await q.goto(room);await q.locator('.tm-chat-list').getByText(/Nội dung này hiện không khả dụng/).first().waitFor();
  assert.equal(await q.locator('.tm-chat-list [data-kind=trip]').count(),0);assert.ok(!(await q.locator('body').innerText()).includes(title));
 };
 const photoStatus=async(actor,url)=>(await actor.tab.request.get(url,{headers:actor.headers})).status();
 const groups=async()=> (await call(owner,'/v1/inbox')).items.filter(x=>x.kind==='trip').map(x=>x.id).sort();
 try{
  p.setDefaultTimeout(9300);q.setDefaultTimeout(9300);await p.bringToFront();
  await p.setViewportSize({width:390,height:844});await q.setViewportSize({width:390,height:844});
  await call(owner,messages,{...packet(null),text:'Gặp nhau sáng mai'});await call(friend,chat+'/accept',{},'POST');
  await add({time:'08:00',title:'Tản bộ',placeId:'da-lat'},'','lake');await apply({action:'check-in',stopId:'lake',confirmedEarly:true});
  await p.goto('/trips/'+id+'/memories');await btn('Thêm ảnh hoặc ghi chú').click();
  const popup=p.locator('dialog[open]').last();
  await popup.locator('input[type=file]').setInputFiles('apps/web/public/assets/catalog/da-lat.webp');
  await btn('Lưu kỷ niệm',popup).click();await p.locator('.tm-memory-open img').waitFor({timeout:25000});
  const memory=(await call(owner,'/v1/memories?tripId='+id)).items[0],entry='/v1/memories/'+memory.id;
  const scope=(await call(owner,entry+'/sharing')).items[0];
  await call(owner,entry+'/sharing',{...scope,operationId:key(),revision:memory.revision,audience:'group',showDay:false},'PUT');
  const photo=(await call(owner,trip+'/album')).items[0],source=trip+'/album/'+photo.id+'/'+photo.version;
  assert.equal(await photoStatus(owner,source),200);assert.equal(await photoStatus(friend,source),404);
  const before=await groups();
  await p.goto(planner);await p.locator('.tm-trip-share button').first().click();
  const preview=p.locator('.tm-trip-link-preview');await preview.waitFor();
  assert.ok((await preview.innerText()).includes(title));assert.match(await preview.innerText(),/Nội dung này hiện không khả dụng/);
  assert.equal(await preview.locator('img').count(),0);await shot(p,'preview');
  await p.locator('a[href="/inbox?trip='+id+'"]').click();
  await p.locator('.tm-thread-link[href="'+room+'?trip='+id+'"]').click();
  await p.locator('.tm-chat-draft-attachment').filter({hasText:title}).waitFor();
  const delivered=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith(messages));
  await btn('Gửi').click();const sent=await delivered;assert.equal(sent.status(),200);
  const request=sent.request().postDataJSON();assert.equal(request.text,'');assert.deepEqual(request.attachment,attachment);
  await call(owner,messages,request);assert.equal((await call(friend,messages)).items.length,2);
  await q.bringToFront();await noAccess(1);await chatShot('outsider');
  await q.goto(planner);await q.getByText('Chuyến đi không còn khả dụng',{exact:true}).waitFor();
  await call(friend,trip,undefined,'GET',404);await shot(q,'blocked');
  const invite=await call(owner,trip+'/invites',{operationId:key(),handle,role:'COMPANION'});
  await call(friend,'/v1/invites/'+invite.id+'/accept',{});
  await call(owner,messages,packet(attachment));
  const opened={type:'trip',id,title,available:true,href:planner};assert.deepEqual(await previews(),[opened,opened]);
  await q.goto(room);
  const link=q.locator('.tm-chat-list [data-kind=trip]').first();await link.waitFor();assert.equal(await link.locator('img').count(),0);
  await wait(280);await chatShot('permitted');await link.click();await q.locator('.tm-trip-workspace[data-role=COMPANION]').waitFor();
  assert.equal(await photoStatus(friend,source),200);
  assert.equal(await photoStatus(friend,entry+'/media/'+scope.mediaId),404);
  await call(owner,trip+'/members/beta2-demo-ux4',{role:null,grantVersion:(await read(friend)).grantVersion},'PUT');
  await call(friend,messages,packet(attachment),'POST',404);
  await call(owner,messages,packet(attachment));
  assert.equal(await photoStatus(friend,source),404);await noAccess(3);await chatShot('revoked');
  assert.deepEqual(await groups(),before);
  await record({id:'TM-069',autoJoin:false,groupsCreated:0,delivered:['before','member','revoked'],retrySingle:true,attachmentKeys:Object.keys(attachment),hiddenBefore:true,afterInvite:true,revokedRedacted:true,retainedKeys:['id','available'],photoByGrant:[404,200,404],privatePhoto:404,revokedSender:404});
 }catch(e){await shot(p,'failure-owner');await shot(q,'failure-reader');throw e}finally{await q.context().close()}
}
