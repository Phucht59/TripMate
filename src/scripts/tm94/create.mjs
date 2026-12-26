import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,record,shot,login,wait,f}){
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const owner={tab:p,headers:{authorization:(await incoming).headers().authorization}},other=await login(3);
 const trip=id=>call(owner,'/v1/trips/'+id);
 const list=async()=> (await call(owner,'/v1/trips')).items.map(x=>x.id);
 const initial=await list();
 const btn=name=>p.getByRole('button',{name,exact:true}).first();
 const clash=p.locator('.tm-date-clash'),submit=p.locator('.tm-create-submit');
 const dates=async(start,end)=>{
  await p.locator('input[name=startDate]').fill(start);
  await p.locator('input[name=endDate]').fill(end);await wait(520);
 };
 const title=async name=>{
  await p.locator('.tm-voyage-settings summary').click();
  await p.locator('[name=title]').fill(name);
 };
 try{
  p.setDefaultTimeout(8500);await p.bringToFront();await p.setViewportSize({width:390,height:844});
  const main=await trip(f.tripId),{startDate,endDate}=main.trip;
  const distant='2029-09-10';
  const otherName='Chuyến riêng tài khoản khác';
  await call(other,'/v1/trips',{operationId:key(),title:otherName,destination:'Huế',timezone:'Asia/Ho_Chi_Minh',startDate:distant,endDate:distant,savedPlaceIds:[]});
  await p.goto('/trips/new');await p.locator('[name=destination]').fill('Hà Nội');
  await dates(endDate,endDate);await clash.waitFor();assert.ok((await clash.innerText()).includes(main.trip.title));
  await shot(p,'boundary');await dates(startDate,endDate);await clash.waitFor();await shot(p,'overlap');
  await dates(distant,distant);assert.equal(await clash.count(),0);assert.ok(!(await p.locator('body').innerText()).includes(otherName));
  await p.locator('.tm-travel-date-title input').check();assert.equal(await clash.count(),0);
  await p.locator('.tm-writing-header a,.tm-writing-header button').first().click();await wait(420);
  assert.deepEqual(await list(),initial);
  await p.goto('/trips/new');await p.locator('[name=destination]').fill('Hà Nội');
  await dates(startDate,endDate);await title('Đi bộ ở Hà Nội');await clash.waitFor();
  const attempts=[];
  await p.route('**/v1/trips',async r=>{
    if(r.request().method()!=='POST')return r.continue();
    attempts.push(r.request().postDataJSON().operationId);
    if(attempts.length===1){const result=await r.fetch();assert.equal(result.status(),200);return r.abort('connectionreset')}
    return r.continue();
  });
  await submit.click();await btn('Tiếp tục tạo chuyến').waitFor();await shot(p,'lost');
  await p.reload();await btn('Tiếp tục tạo chuyến').click();await p.waitForURL('**/planner*');
  await p.unroute('**/v1/trips');
  assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1]);
  const created=await list();assert.equal(created.length,initial.length+1);
  const first=await trip(created.find(id=>!initial.includes(id)));
  assert.equal(first.trip.title,'Đi bộ ở Hà Nội');
  await record({id:'TM-049',oneDay:true,full:true,disjoint:true,undated:true,hiddenOther:true,deliberateSubmit:true});
  await record({id:'TM-047',source:'manual',cancelled:true,attempts:2,sameOperation:true,created:1});
  for(const place of ['da-lat','ha-long'])await call(owner,'/v1/saved/place/'+place,{enabled:true},'PUT');
  await p.goto('/trips/new?from=saved');await btn('Hồ Xuân Hương').click();await btn('Vịnh Hạ Long').click();
  await p.locator('.tm-picked-order select').first().selectOption({label:'2'});
  await p.locator('.tm-travel-date-title input').check();await title('Từ biển lên núi');
  await shot(p,'saved');
  const posted=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips'&&r.request().method()==='POST');
  await submit.click();const saved=await posted;assert.equal(saved.status(),200);
  const places=saved.request().postDataJSON().savedPlaceIds;
  assert.deepEqual(places,['ha-long','da-lat']);await p.waitForURL('**/planner?ideas=1*');
  const second=await trip((await saved.json()).id);assert.equal(second.trip.title,'Từ biển lên núi');
  assert.equal(second.activities.length,2);assert.ok(second.activities.every(x=>!x.date&&!x.dayIndex));
  await record({id:'TM-047',source:'saved',places,ideas:2});
  await p.setViewportSize({width:1440,height:900});
  await p.goto('/guides/'+f.guideId);await btn('Tạo chuyến riêng').click();
  const modal=p.locator('dialog[open]').last();await modal.locator('.tm-copy-stop').first().waitFor();
  const n=await modal.locator('.tm-copy-stop').count();assert.ok(n>=2);
  await wait(420);await shot(p,'copy');await p.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
  assert.equal((await list()).length,initial.length+2);
  await btn('Tạo chuyến riêng').click();await modal.locator('.tm-copy-stop').first().waitFor();
  const copied=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips/copy'&&r.request().method()==='POST');
  await modal.locator('.tm-copy-line .tm-primary').click();
  const copy=await copied;assert.equal(copy.status(),200);
  const third=await trip((await copy.json()).id);
  assert.equal(third.activities.length,n);assert.ok(third.activities.every(x=>!x.privateNote));
  assert.equal((await list()).length,initial.length+3);
  await record({id:'TM-047',source:'guide',count:n,cancelled:true,created:1,privateCopied:false});
 }catch(e){await shot(p,'failure');throw e}
}
