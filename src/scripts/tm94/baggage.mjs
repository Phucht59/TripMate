import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {ownerOf,newPlan,joinPlan,key} from './trip-fixture.mjs';
export async function run({p,login,record,shot}){
 const owner=await ownerOf(p),{path,trip,add,apply,read,date}=await newPlan(owner,{title:'Đi bộ buổi sáng'});
 const other=await joinPlan(owner,login,trip,1,'COMPANION');
 const api=trip+'/preparation',details=actor=>call(actor,api+'?details=yes');
 const dialog=p.locator('.tm-prep-dialog'),field=name=>dialog.locator('[name='+name+']');
 const button=(name,scope=dialog)=>scope.getByRole('button',{name,exact:true}).first();
 const open=async()=>{await p.goto(path);await p.locator('.tm-plan-drawer summary').click();await p.locator('.tm-prep-open').click();await button('Thêm mục riêng').waitFor()};
 const submit=async name=>{
  const posting=p.waitForResponse(r=>r.url().endsWith(api)&&r.request().method()==='POST');
  await button(name).click();const res=await posting;assert.equal(res.status(),200);await button('Thêm mục riêng').waitFor();return res.request().postDataJSON();
 };
 try{
  await add({title:'Đi dạo bên hồ',time:'08:00',placeId:'da-lat'});
  await add({title:'Thăm phố cổ',time:'14:00',placeId:'hoi-an'});
  await p.bringToFront();p.setDefaultTimeout(8000);await p.setViewportSize({width:390,height:844});
  await open();await button('Thêm mục riêng').click();
  await field('title').fill('Vé riêng Hoa Ban');await field('days').fill('1');await field('code').fill('TM-TEST-486');
  const save=await submit('Lưu riêng');await call(owner,api,save);
  assert.equal((await details(owner)).items.length,1);
  const today=async()=>{
   await p.goto('/today');await p.locator('.tm-today-header summary').first().click();
   await p.locator('.tm-today-option').filter({hasText:'Đi bộ buổi sáng'}).first().click();
   const prep=p.locator('.tm-prep-open');await prep.waitFor();return prep;
  };
  const due=await today();await due.filter({hasText:'Cần xem 1'}).waitFor();await shot(p,'today');
  const shift={action:'dates',startDate:date(2),endDate:date(3),operationId:key(),baseRevision:(await read()).trip.revision};
  await apply(shift);await apply(shift);assert.equal((await read()).trip.revision,shift.baseRevision+1);
  const updated=await today();await updated.click();await dialog.getByText('Vé riêng Hoa Ban').waitFor();
  assert.match(await dialog.innerText(),new RegExp(date(1).split('-').reverse().join('/')));await shot(p,'moved');
  await p.keyboard.press('Escape');await updated.waitFor();
  await open();await button('Gợi ý hành lý').click();
  assert.match(await dialog.innerText(),/chưa có dự báo thời tiết/);
  await field('style').selectOption('beach');await field('weather').selectOption('sun');
  assert.match(await dialog.innerText(),/Đồ bơi/);assert.match(await dialog.innerText(),/Mũ che nắng/);
  await field('style').selectOption('hike');await field('weather').selectOption('rain');
  assert.doesNotMatch(await dialog.innerText(),/Đồ bơi|Mũ che nắng/);
  const checks=await field('pack').all();for(const check of checks)if(!['Giày đi bộ','Áo mưa'].includes(await check.inputValue()))await check.uncheck();
  await shot(p,'pack');const pack=await submit('Thêm món đã chọn');assert.equal(pack.titles.length,2);
  await call(owner,api,pack);await call(owner,api,{...pack,version:(await details(owner)).version,operationId:key()});
  const after=await details(owner);assert.equal(after.items.length,3);
  await record({id:'TM-062',presets:['city','beach','hike'],weather:['unknown','sun','rain'],assumption:true,selected:2,replays:2,unique:2});
  const safe=obj=>assert.doesNotMatch(JSON.stringify(obj),/TM-TEST-486|Vé riêng Hoa Ban|Áo mưa|Giày đi bộ/);
  assert.deepEqual((await details(other)).items,[]);
  await call(other,api+'?details=yes&uid=beta2-demo-owner',undefined,'GET',422);
  for(const endpoint of [trip,api,trip+'/private','/v1/notifications?mode=all','/v1/guides?query='+encodeURIComponent('Hoa Ban'),'/v1/trips'])safe(await call(other,endpoint));
  await p.setViewportSize({width:1440,height:900});await p.goto(path);
  await p.locator('.tm-trip-publish').click();
  const publish=p.locator('dialog[open]').last();
  await publish.locator('textarea[name=summary]').fill('Một buổi dạo quanh hồ');
  await publish.locator('textarea[name=tips]').fill('Mang theo nước uống');
  await button('Xem trước',publish).click();await button('Đăng cho thành viên',publish).waitFor();
  safe(await publish.innerText());await shot(p,'guide');
  const posting=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/share/guide'));
  await button('Đăng cho thành viên',publish).click();const res=await posting;assert.equal(res.status(),200);safe(res.request().postDataJSON());
  await p.waitForURL('**/guides/*');safe(await call(other,'/v1/guides/'+new URL(p.url()).pathname.split('/').pop()));
  await record({id:'TM-061',booking:1,shiftReplayed:true,dueCountBefore:1,newDueOffset:1,others:0,substitution:422,checked:['members','guide','search','today','notifications','private','context']});
 }catch(e){await shot(p,'failure');throw e}finally{await other.tab.context().close()}
}
