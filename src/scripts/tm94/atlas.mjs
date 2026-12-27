import {createRequire} from 'node:module';
const {FieldValue}=createRequire(new URL('../../services/api/package.json',import.meta.url))('firebase-admin/firestore');
import {migratePlaces} from './migrate.mjs';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const op=()=>randomBytes(10).toString('hex');
const get=(actor,path)=>actor.tab.request.get('/v1'+path,{headers:actor.headers});
const send=(actor,path,data)=>actor.tab.request.post('/v1'+path,{headers:actor.headers,data});
const button=(page,name)=>page.getByRole('button',{name,exact:true});

export async function verifyAtlas({login,f,verify,db,shot,record,staff,reader}){
  const onboard=async index=>{
    const actor=await login(index);
    const page=actor.tab;
    const dev=await page.context().newCDPSession(page);
    await dev.send('WebAuthn.enable');
    await dev.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    await page.goto('/admin');await verify(page,'Đăng ký khóa truy cập');
    return actor;
  };
  const editor=await onboard(5);
  const reviewer=staff?.reviewer??await onboard(8);
  const user=reader??await login(0);
  const issue=async id=>{
    const result=await send(editor,'/admin/places/issues',{id,issue:'duplicate',reason:'Đối chiếu mã điểm trong dữ liệu thử',operationId:op()});
    assert.equal(result.status(),200);
    return (await result.json()).id;
  };
  const source={reference:'QA-42',checkedAt:'2026-12-20'};
  const action=(actor,id,action,expectedVersion,payload={})=>send(actor,'/admin/cases/'+id+'/actions',{
    operationId:op(),reason:'Đối chiếu ghim trong kho thử',action,expectedVersion,...payload});
  const proposal=async(id,revision,fact)=>{
    const place={fact,expectedRevision:revision,source};
    const result=await action(editor,id,'propose',1,{place,evidence:[source.reference]});
    assert.equal(result.status(),200);
    for(const [actionName,version,who] of [['submit',2,editor],['approve',3,reviewer],['apply',4,reviewer]]){
      const outcome=await action(who,id,actionName,version);
      assert.equal(outcome.status(),200,actionName);
    }
  };
  const detail=async id=>{
    const res=await get(user,'/places/'+id);
    assert.equal(res.status(),200);
    return res.json();
  };
  let page=editor.tab;
  const act=async label=>{
    await button(page,label).click();
    await page.getByLabel('Lý do').fill('Xác minh từ nguồn bản đồ thử');
    if(label==='Xác minh kết quả')await page.getByLabel('Mã bằng chứng').fill('QA-VERIFY');
    await button(page,'Xác nhận · '+label).click();
    await page.getByText('Đã ghi nhận · '+label,{exact:true}).waitFor();
  };
  try{
    await page.setViewportSize({width:390,height:844});
    await page.goto('/admin/places?issue=incorrect');
    await button(page,'Hồ Xuân Hương · da-lat').click();
    await page.getByText('Ghim tham quan',{exact:true}).first().waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot(page,'place-issues-390');
    const old=await detail('da-lat');
    const overdue=await get(editor,'/admin/places?search=da-lat&issue=outdated');
    assert.equal(overdue.status(),200);
    assert.ok(!(await overdue.json()).items.some(row=>row.id==='da-lat'),'undated place shown as overdue');
    const ticket=await get(editor,'/admin/places?search=hoi-an');
    assert.equal(ticket.status(),200);
    const town=(await ticket.json()).items.find(row=>row.id==='hoi-an');
    assert.deepEqual(town.facts.find(f=>f.field==='hours'),{field:'hours',source:null,checkedAt:null});
    assert.ok(town.facts.find(f=>f.field==='admission').source);
    await page.goto('/admin/cases/DD-42');
    await act('Phân loại');await act('Giao việc');await act('Bắt đầu xác minh');
    const expired=await send(editor,'/admin/places/cases/DD-42/preview',{
      expectedRevision:0,fact:{field:'hours',value:'09:00 – 17:00'},source:{...source,checkedAt:'2020-01-01'}});
    assert.equal(expired.status(),200);
    const preview=await expired.json();
    assert.ok(!preview.before.issues.includes('outdated'));
    assert.ok(preview.after.issues.includes('outdated'));
    assert.deepEqual(preview.after.facts.find(f=>f.field==='hours'),{field:'hours',source:source.reference,checkedAt:'2020-01-01'});
    assert.deepEqual(preview.after.facts.find(f=>f.field==='coordinates'),preview.before.facts.find(f=>f.field==='coordinates'));
    assert.equal((await action(editor,'DD-42','propose',4,{evidence:['QA-42']})).status(),422);
    assert.equal((await detail('da-lat')).entrance,undefined);
    await button(page,'Đề xuất').click();
    await page.locator('select[name=kind]').selectOption('pier');
    await page.getByLabel('Tên ghim').fill('Bến thử nghiệm');
    await page.getByLabel('Vĩ độ').fill('11.941');
    await page.getByLabel('Kinh độ').fill('108.445');
    await page.getByLabel('Mã nguồn').fill(source.reference);
    await page.getByLabel('Ngày kiểm').fill(source.checkedAt);
    await button(page,'Xem ảnh hưởng').click();
    await page.locator('.tm-admin-impact').waitFor();
    await page.locator('.tm-admin-impact').scrollIntoViewIfNeeded();
    await shot(page,'place-preview-390');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByLabel('Lý do').fill('Thêm bến vào theo nguồn thử');
    await button(page,'Xác nhận · Đề xuất').click();
    await button(page,'Gửi duyệt').waitFor();
    const proposed=(await db.doc('adminPlaceChanges/DD-42').get()).data();
    assert.ok(proposed.plans>0 && proposed.saves>0,'missing usage counts '+JSON.stringify([proposed.plans,proposed.saves]));
    await act('Gửi duyệt');
    assert.equal((await action(editor,'DD-42','approve',6)).status(),403);
    page=reviewer.tab;
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/admin/cases/DD-42');
    await button(page,'Phê duyệt').waitFor();
    await shot(page,'place-review-1440');
    await act('Phê duyệt');await act('Thi hành');
    const now=await detail('da-lat');
    assert.deepEqual(now.coordinates,old.coordinates);
    assert.equal(now.entrance.kind,'pier');
    assert.deepEqual(now.entrance.coordinates,[11.941,108.445]);
    await act('Xác minh kết quả');await act('Đóng vụ việc');
    page=user.tab;
    await page.setViewportSize({width:390,height:844});
    await page.goto('/places/da-lat');
    await page.locator('.tm-place-index [data-chapter=practical]').click();
    const details=page.locator('#practical .tm-visit-details');
    await details.waitFor();
    if(await details.getAttribute('open')===null)await details.locator('summary').click();
    const landing=page.locator('[data-fact=entrance]').filter({hasText:'Bến thử nghiệm'});
    await landing.waitFor({state:'visible'});
    await landing.scrollIntoViewIfNeeded();
    assert.match(await landing.innerText(),/11[.]941, 108[.]445/);
    assert.equal(await landing.getAttribute('data-state'),'checked');
    const link=await page.locator('#practical a[href*="maps/search"]').getAttribute('href');
    assert.equal(new URL(link).searchParams.get('query'),'11.941,108.445');
    await shot(page,'place-entrance-390');
    await proposal(await issue('da-lat'),1,{field:'undo',revision:1});
    assert.equal((await detail('da-lat')).entrance,undefined);
    await record({id:'AD-04',case:'DD-42',saves:proposed.saves,plans:proposed.plans,missingSource:422,selfApproval:403,
      originalPin:true,entrance:true,rollback:true,fieldSources:true,undatedExcluded:true,expiredPreview:true});
    await verifyMerge({user,editor,reviewer,issue,proposal,detail,source,db,f,record});
    return editor;
  }catch(error){await shot(page,'places-failure');throw error}
}

async function verifyMerge({user,editor,issue,proposal,detail,source,db,record}){
  const old='vn-ga-da-lat',into='ga-da-lat';
  const base=await detail(old);
  const saved=await user.tab.request.put('/v1/saved/place/'+old,{headers:user.headers,data:{enabled:true}});
  assert.equal(saved.status(),200);
  const created=await send(user,'/trips',{operationId:op(),title:'Thử hai ghim ga',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,savedPlaceIds:[old]});
  assert.equal(created.status(),200);
  const tripId=(await created.json()).id;
  const active=db.doc('beta2Trips/'+tripId+'/plans/current');
  const before=(await active.get()).data();
  assert.ok(before.activities.some(a=>a.placeId===old));
  await active.update({placeIds:FieldValue.delete()});
  assert.equal((await migratePlaces(db)).updated,1);
  assert.equal((await migratePlaces(db)).updated,0);
  assert.deepEqual((await active.get()).data(),before);
  const merge=await issue(old);
  await proposal(merge,0,{field:'merge',into});
  const merged=await detail(old);
  const list=await (await get(user,'/places?query='+encodeURIComponent('Ga Đà Lạt'))).json();
  assert.equal(list.items.filter(item=>item.name==='Ga Đà Lạt').length,1);
  assert.equal(merged.id,old);
  assert.equal(merged.canonical,into);
  assert.equal(merged.name,(await detail(into)).name);
  const change=(await db.doc('adminPlaceChanges/'+merge).get()).data();
  assert.ok(change.saves>=1 && change.plans>=1);
  const probe=async()=>{
    assert.deepEqual((await active.get()).data(),before);
    const result=await (await get(user,'/saved/place/'+old)).json();
    assert.equal(result.available,true);assert.equal(result.id,old);
    assert.equal((await get(user,'/trips/'+tripId)).status(),200);
  };
  await probe();
  const reverse=await issue(into);
  const cycle=await send(editor,'/admin/places/cases/'+reverse+'/preview',{expectedRevision:0,fact:{field:'merge',into:old},source});
  assert.equal(cycle.status(),409);
  await proposal(await issue(old),1,{field:'undo',revision:1});
  assert.deepEqual(await detail(old),base);
  await probe();
  const history=(await db.doc('adminPlaceHistory/'+old+'-1').get()).data();
  assert.equal(history.caseId,merge);
  assert.equal(history.after.canonical,into);
  await record({id:'AD-04',oldAlias:true,cycle:409,history:true,migration:[1,0],searchCount:1,rollback:true,planUnchanged:true,saved:true,plans:change.plans,saves:change.saves});
}
