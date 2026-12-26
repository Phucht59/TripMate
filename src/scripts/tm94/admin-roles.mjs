import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';

const op=()=>randomBytes(10).toString('hex');
export async function verifyRoles({login,record,db,tab:operator,headers:opsHeaders,verify,shot}){
  const accounts=[];
  for(const index of [9,8]){
    const account=await login(index);
    const {tab}=account;
    const cdp=await tab.context().newCDPSession(tab);
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    await tab.setViewportSize({width:1440,height:900});await tab.goto('/admin');
    await verify(tab,'Đăng ký khóa truy cập');
    accounts.push(account);
  }
  const [admin,reviewer]=accounts;
  const path='/v1/admin';
  const send=(actor,route,data)=>actor.tab.request.post(path+route,{headers:actor.headers,data});
  const get=(actor,route)=>actor.tab.request.get(path+route,{headers:actor.headers});
  const access=await get(admin,'/staff');
  assert.equal(access.status(),200);
  const {items}=await access.json();
  assert.equal(items.length,7);
  assert.ok(!items.some(item=>'enrollUntil' in item || 'publicKey' in item));
  assert.equal((await get(reviewer,'/staff')).status(),403);
  const reason='Thu hồi quyền trong ca kiểm chứng';
  const newChange=(target,roles)=>({target,roles,reason,operationId:op(),expectedVersion:1,regions:['VN'],enabled:false});
  const last=await send(admin,'/staff/changes',newChange('beta2-demo-ux10',['access']));
  assert.equal(last.status(),409);assert.equal((await last.json()).code,'last-access-admin');
  const proposal=newChange('beta2-demo-ux8',['operations']);
  const result=await send(admin,'/staff/changes',proposal);assert.equal(result.status(),200);
  const {id}=await result.json();
  assert.equal((await (await send(admin,'/staff/changes',proposal)).json()).id,id);
  const cmd=(actor,action,expectedVersion)=>send(actor,'/cases/'+id+'/actions',{action,expectedVersion,operationId:op(),reason});
  const profile=db.doc('adminStaff/beta2-demo-ux10');
  await profile.update({roles:['access','review']});
  assert.equal((await cmd(admin,'approve',1)).status(),403);
  const review=await get(reviewer,'/staff/changes/'+id);
  assert.equal(review.status(),200);assert.equal((await review.json()).after.enabled,false);
  assert.equal((await cmd(reviewer,'approve',1)).status(),200);
  const session=db.doc('adminSessions/beta2-demo-ux9');
  await session.update({confirmUntil:0});
  const stale=await cmd(reviewer,'apply',2);
  assert.equal(stale.status(),403);assert.equal((await stale.json()).code,'staff-confirmation-required');
  assert.ok((await db.doc('adminStaff/beta2-demo-ux8').get()).get('enabled'));
  await reviewer.tab.goto('/admin');
  await reviewer.tab.getByRole('button',{name:'Khóa phiên'}).click();
  await verify(reviewer.tab,'Dùng khóa truy cập');
  assert.equal((await cmd(reviewer,'apply',2)).status(),200);
  assert.equal((await operator.request.get(path+'/cases',{headers:opsHeaders})).status(),403);
  assert.equal((await db.doc('adminSessions/beta2-demo-ux8').get()).exists,false);
  assert.equal((await send(reviewer,'/audit/search',{case:id})).status(),403);
  const history=await send(admin,'/audit/search',{case:id});
  assert.equal(history.status(),200);
  const {items:events}=await history.json();
  assert.ok(events.some(row=>row.action==='approve' && row.outcome==='denied'));
  assert.ok(events.some(row=>row.action==='apply' && row.outcome==='allowed'));
  assert.ok(!JSON.stringify(events).match(/credential|challenge|cookie|password|Bearer/i));
  await record({id:'AD-10',independentReview:true,lastAdminProtected:true,staleSessionRejected:true,
    stepUp:true,revoked:true,events:events.length,rolesSeparated:true});
  const directory=admin.tab;
  await directory.goto('/admin/access');
  const person=directory.locator('.tm-admin-person').filter({hasText:'beta2-demo-ux6'});
  await person.waitFor();await shot(directory,'access-1440');
  await person.getByRole('button',{name:'Chỉnh sửa'}).click();
  await directory.getByRole('checkbox',{name:'Phân tích'}).check();
  await directory.getByLabel('Lý do').fill('Bổ sung phân tích theo kế hoạch thử');
  await directory.getByRole('button',{name:'Gửi duyệt'}).click();
  await directory.locator('.tm-admin-change').waitFor();
  const next=new URL(directory.url()).pathname;
  assert.match(next,/^\/admin\/cases\/PQ-/);
  assert.equal(await directory.getByRole('button',{name:'Phê duyệt',exact:true}).count(),0);
  const page=reviewer.tab;
  await page.goto(next);
  await page.getByRole('button',{name:'Trả lại',exact:true}).click();
  await page.getByLabel('Lý do').fill('Cần bổ sung căn cứ theo vùng');
  await page.getByRole('button',{name:'Xác nhận · Trả lại'}).click();
  await page.getByText('Đã ghi nhận · Trả lại',{exact:true}).waitFor();
  await shot(page,'returned');
  assert.deepEqual((await db.doc('adminStaff/beta2-demo-ux6').get()).get('roles'),['places']);
  await directory.goto('/admin/audit');
  await directory.getByLabel('Mã vụ việc').fill(next.split('/').at(-1));
  await directory.getByRole('button',{name:'Tra cứu'}).click();
  await directory.locator('article').filter({hasText:'return'}).first().waitFor();
  await shot(directory,'audit');
  await record({id:'AD-10',ui:{submit:true,returned:true,roleUnchanged:true,audit:true}});
  // Restore via a second, independently approved proposal. A stale session must stay unusable.
  const original=(await review.json()).before;
  const restore={target:original.id,operationId:op(),expectedVersion:2,roles:original.roles,
    regions:original.regions,enabled:true,reason:'Phục hồi quyền trước lần thu hồi thử'};
  const conflict=await send(admin,'/staff/changes',{...restore,operationId:op(),expectedVersion:1});
  assert.equal(conflict.status(),409);
  const rollback=await send(admin,'/staff/changes',restore);
  assert.equal(rollback.status(),200);
  const changeId=(await rollback.json()).id;
  for(const [action,expectedVersion] of [['approve',1],['apply',2]]){
    const outcome=await send(reviewer,'/cases/'+changeId+'/actions',{action,expectedVersion,operationId:op(),reason:restore.reason});
    assert.equal(outcome.status(),200);
  }
  const retrieved=(await db.doc('adminStaff/'+original.id).get()).data();
  assert.equal(retrieved.enabled,true);assert.equal(retrieved.version,3);
  assert.deepEqual(retrieved.roles,original.roles);assert.deepEqual(retrieved.regions,original.regions);
  assert.equal((await operator.request.get(path+'/cases',{headers:opsHeaders})).status(),403);
  await operator.goto('/admin');await verify(operator,'Dùng khóa truy cập');
  assert.equal((await operator.request.get(path+'/cases',{headers:opsHeaders})).status(),200);
  await record({id:'AD-10',restored:true,version:3,staleWrite:409,oldSession:403,reauth:200});
  return {admin,reviewer};
}
