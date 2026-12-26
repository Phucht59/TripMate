import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {adminEnabled,purgeExpiredAuditReads} from '../../services/api/src/admin/access.ts';

const op=()=>randomBytes(10).toString('hex');
async function verifyReadRetention(db,search){
  assert.ok(adminEnabled());
  const log=db.collection('adminAudit');
  const window=30*86400000,now=Date.now();
  const staffRead=(await log.where('action','==','list-staff').limit(1).get()).docs[0];
  assert.equal(staffRead.get('expiresAt')-staffRead.get('at'),window);
  const target='QA-'+op().toUpperCase(),actor='qa-retention';
  const batch=db.batch();
  const add=(action,at,extra={})=>{
    const ref=log.doc();
    batch.create(ref,{action,target,actor,at,roles:['access'],correlationId:ref.id,
      reason:'QA-retention',outcome:'allowed',...extra});
    return ref;
  };
  const recent=add('view-photo',now,{expiresAt:now+window});
  const expired=Array.from({length:26},(_,i)=>add('view-photo',now-window-1000-i,{expiresAt:now-1000-i}));
  const decisions=Array.from({length:26},(_,i)=>add('approve',now-window-2000-i));
  await batch.commit();
  const query=cursor=>search({case:target,actor,...(cursor && {cursor})});
  const first=await query();
  assert.equal(first.status(),200);
  const page=await first.json();
  assert.equal(page.items.length,25);
  assert.equal(page.next,decisions[23].id);
  assert.equal((await query(expired[0].id)).status(),404);
  const last=await (await query(page.next)).json();
  assert.equal(last.next,null);
  const all=page.items.concat(last.items);
  assert.deepEqual(all.map(row=>row.correlationId),[recent,...decisions].map(ref=>ref.id));
  assert.ok(all.every(row=>!('expiresAt' in row)));
  assert.equal(await purgeExpiredAuditReads(target),25);
  assert.equal(await purgeExpiredAuditReads(target),1);
  assert.equal(await purgeExpiredAuditReads(target),0);
  assert.ok((await db.getAll(recent,...decisions)).every(row=>row.exists));
  assert.ok((await db.getAll(...expired)).every(row=>!row.exists));
  return {days:30,expiredCursor:404,pages:[25,2],purged:[25,1,0],decisionsRetained:26};
}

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
  // Exercise the access workflow itself. No direct staff role mutations in fixtures.
  const ops={tab:operator,headers:opsHeaders};
  const propose=async (from,target,roles,expectedVersion)=>{
    const response=await send(from,'/staff/changes',{target,roles,expectedVersion,operationId:op(),
      enabled:true,regions:['VN'],reason:'Kiểm tra phê duyệt độc lập theo phạm vi'});
    assert.equal(response.status(),200);
    return (await response.json()).id;
  };
  const decide=async (ticket,action,expectedVersion,status=200,actor=reviewer)=>{
    const response=await send(actor,'/cases/'+ticket+'/actions',{action,expectedVersion,operationId:op(),reason});
    assert.equal(response.status(),status,action);
    return response.json();
  };
  // Both proposals can be approved but only one may update the same staff version.
  const accessGrant=await propose(admin,original.id,['operations','access'],3);
  const parallel=await propose(admin,original.id,['operations','analysis'],3);
  for(const ticket of [accessGrant,parallel])await decide(ticket,'approve',1);
  await decide(accessGrant,'apply',2);
  assert.equal((await decide(parallel,'apply',2,409)).code,'staff-version-changed');
  const blocked=await (await get(reviewer,'/cases/'+parallel)).json();
  assert.equal(blocked.state,'remediation');assert.equal(blocked.version,3);
  assert.ok(blocked.actions.includes('return'));
  assert.equal(blocked.history[0].action,'remediation');
  await decide(parallel,'return',3);
  await decide(parallel,'close',4,200,admin);
  const logged=await (await send(admin,'/audit/search',{case:parallel})).json();
  assert.ok(logged.items.some(row=>row.action==='apply' && row.outcome==='conflict'));
  assert.ok(logged.items.some(row=>row.action==='return' && row.outcome==='allowed'));
  assert.equal((await get(ops,'/staff')).status(),403);
  await operator.goto('/admin');await verify(operator,'Dùng khóa truy cập');
  const opsSession=await (await get(ops,'/session')).json();
  assert.deepEqual(opsSession.staff.roles,['operations','access']);
  assert.equal(opsSession.staff.version,4);
  // A second manager proposes a new reviewer for BC-18. The target cannot grant it to itself.
  const reviewGrant=await propose(ops,'beta2-demo-ux10',['access','review'],1);
  await decide(reviewGrant,'approve',1);
  await decide(reviewGrant,'apply',2);
  assert.equal((await get(admin,'/staff')).status(),403);
  await admin.tab.goto('/admin');await verify(admin.tab,'Dùng khóa truy cập');
  assert.deepEqual((await (await get(admin,'/session')).json()).staff.roles,['access','review']);
  const revertOps=await propose(admin,original.id,original.roles,4);
  await decide(revertOps,'approve',1);
  await decide(revertOps,'apply',2);
  assert.equal((await get(ops,'/staff')).status(),403);
  assert.deepEqual((await db.doc('adminStaff/'+original.id).get()).get('roles'),original.roles);
  await record({id:'AD-10',approvedConflict:409,recovery:['remediation','returned','closed'],
    winnerPreserved:true,conflictAudit:true,reviewGrantedByPeer:true,temporaryAccessRemoved:true});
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
  await decide(next.split('/').at(-1),'approve',1,403,admin);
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
  const retention=await verifyReadRetention(db,filter=>send(admin,'/audit/search',filter));
  await record({id:'AD-10',multiRoleSelfApproval:403,retention,ui:{submit:true,returned:true,roleUnchanged:true,audit:true}});
  return {admin,reviewer};
}
