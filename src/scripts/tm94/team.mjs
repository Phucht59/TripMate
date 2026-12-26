import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {ownerOf,newPlan,joinPlan,key} from './trip-fixture.mjs';
export async function run({p,login,record,shot}){
 const owner=await ownerOf(p),{path,trip,apply,read}=await newPlan(owner);
 const friend=await joinPlan(owner,login,trip,1,'COMPANION'),api=trip+'/team-tasks';
 const board=(actor=owner)=>call(actor,api);
 const notice=async()=> (await call(friend,'/v1/notifications?mode=all')).items.filter(item=>item.href===path.split('?')[0]+'?tasks=1').length;
 const button=name=>p.getByRole('button',{name,exact:true}).first();
 const form=p.locator('.tm-manual-idea'),field=name=>form.locator('[name='+name+']');
 try{
  p.setDefaultTimeout(7700);await p.bringToFront();await p.setViewportSize({width:390,height:844});await p.goto(path);
  await p.locator('.tm-plan-drawer summary').click();await button('Ý tưởng và việc nhóm').click();
  await button('Đề xuất nơi tự nhập').click();await field('location').fill('Quầy vé trước ga');await field('note').fill('Đến lúc tám giờ');
  await button('Gửi đề xuất').click();await form.waitFor({state:'hidden'});
  await button('Dán liên kết').click();await p.locator('.tm-link-idea [name=link]').fill('https://www.google.com/maps/search/?api=1&query=11.9404%2C108.4432');
  await button('Xem địa điểm').click();await field('location').fill('Cầu gỗ bên hồ');assert.equal(await field('lat').inputValue(),'11.9404');
  assert.ok(await button('Gửi đề xuất').isDisabled());await field('reviewed').check();await shot(p,'pin');
  await button('Gửi đề xuất').click();await form.waitFor({state:'hidden'});
  const suggestions=(await call(owner,trip+'/suggestions')).items;assert.equal(suggestions.length,2);
  const suggestionId=suggestions[0].id;await apply({action:'accept-suggestion',suggestionId,day:1,time:'08:00'});
  const members=(await board()).members;
  const next=members.find(x=>x.name==='Minh Trần'),first=members.find(x=>x.id!==next.id);
  const assign=async(member,expected)=>call(owner,api,{action:'assign',suggestionId,operationId:key(),title:'Đặt xe đi cùng nhóm',daysBefore:1,member:member.id,baseRevision:(await read()).trip.revision,expected});
  await assign(first,'initial');assert.equal(await notice(),0);
  await assign(next,(await board()).items[0].version);assert.equal(await notice(),1);
  const done=async state=>call(friend,api,{action:'done',suggestionId,operationId:key(),expected:(await board(friend)).items[0].version,done:state});
  await done(true);assert.equal(await notice(),0);
  const tasks=path.split('?')[0]+'?tasks=1';await p.goto(tasks);await p.locator('.tm-team-item').first().click();
  await button('Mở lại việc').waitFor();await shot(p,'done');await button('Mở lại việc').click();
  await button('Đánh dấu đã xong').waitFor();await p.reload();await p.locator('.tm-team-item').first().click();
  await button('Đánh dấu đã xong').waitFor();await shot(p,'reopened');
  const remaining=(await board(friend)).items;assert.equal(remaining.length,1);assert.ok(remaining[0].mine&&!remaining[0].done);assert.equal(await notice(),1);
  await call(owner,trip+'/members/beta2-demo-companion',{role:null,grantVersion:(await read(friend)).grantVersion},'PUT');
  await call(friend,api,undefined,'GET',404);assert.equal(await notice(),0);
  await record({id:'TM-060',suggestions:2,confirmedPin:true,assigned:true,reassigned:true,reloaded:true,notices:[0,1,0,1,0],revoked:404});
 }catch(e){await shot(p,'failure');throw e}finally{await friend.tab.context().close()}
}
