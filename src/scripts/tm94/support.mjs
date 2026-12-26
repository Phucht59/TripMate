import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {op,get,button,action,payload,onboard,act,fits,reason} from './staff.mjs';

export async function verifySupport({login,verify,db,shot,record,f,reviewer,support,owner,other}){
  support??=await onboard(login,verify,3);
  reviewer??=await onboard(login,verify,8);
  owner??=await login(1);
  other??=await login(0);
  const {uid}=await getFirebaseAdmin().auth.getUserByEmail(f.accounts[1]);
  const membership=async()=>(await db.doc('members/'+uid).get()).data();
  const roles=await membership();
  const post=(actor,key=op())=>actor.tab.request.post('/v1/community',{headers:actor.headers,data:{
    operationId:key,body:'Kiểm tra quyền đăng trong môi trường thử',visibility:'private',kind:'status',mediaIds:[],placeIds:[],guideId:null,
  }});
  const inspect=()=>payload(owner.tab.request.get('/v1/account/support',{headers:owner.headers}));
  const request=()=>payload(owner.tab.request.post('/v1/account/support',{headers:owner.headers,data:{operationId:op()}}));
  const resolve=async id=>{
    for(const [version,name] of [[1,'triage'],[2,'assign'],[3,'investigate']])await payload(action(support,id,name,version));
  };
  const execute=async id=>{
    for(const [actor,version,name] of [[support,5,'submit'],[reviewer,6,'approve'],[reviewer,7,'apply'],
      [support,8,'verify'],[support,9,'close']])await payload(action(actor,id,name,version,{evidence:['QA-SUPPORT']}));
  };
  const view=async id=>payload(get(support,'/cases/'+id));
  const key=op(),before=await payload(post(owner,key));
  const user=owner.tab,desk=support.tab;
  await user.setViewportSize({width:390,height:844});
  await user.goto('/settings/privacy#posting-status');
  await button(user,'Yêu cầu kiểm tra quyền đăng bài').click();
  await user.getByText(/Đang chờ hỗ trợ/).waitFor();
  const id=(await inspect()).pending;
  assert.equal((await request()).id,id);
  assert.equal((await get(support,'/cases/HT-01')).status(),404);
  assert.equal((await get(reviewer,'/cases/HT-01')).status(),200);
  await desk.setViewportSize({width:1440,height:900});
  await desk.goto('/admin?kind=user');
  await desk.getByLabel('Mã vụ việc').fill(id);
  await desk.getByLabel('Mã vụ việc').press('Enter');
  await desk.waitForURL(/search=HT-/);
  await desk.locator('a[href*="/admin/cases/HT-"]').first().click();
  await desk.getByText(/TV-.*Đang hoạt động/).waitFor();
  const detail=await view(id);
  assert.ok(!JSON.stringify(detail).includes(uid));
  assert.ok(!/email|phone|message|otp|token|password|note/i.test(JSON.stringify(detail)));
  for(const label of ['Phân loại','Giao việc','Bắt đầu xác minh'])await act(desk,label);
  const limit={action:'limit',hours:1,category:'spam',revision:0};
  const proposal=(id,supportChange)=>action(support,id,'propose',4,{support:supportChange,evidence:['QA-SUPPORT']});
  assert.ok([400,422].includes((await proposal(id,{...limit,hours:25})).status()));
  assert.equal((await action(support,id,'propose',4,{support:limit})).status(),422);
  await button(desk,'Đề xuất').click();
  await desk.locator('select[name=support]').selectOption('limit');
  await desk.locator('select[name=category]').selectOption('spam');
  await desk.locator('input[name=evidence]').fill('QA-SUPPORT');
  await desk.locator('textarea[name=reason]').fill(reason);
  await fits(desk);await shot(desk,'support-review');
  await button(desk,'Xác nhận · Đề xuất').click();
  await act(desk,'Gửi duyệt');
  assert.equal((await action(support,id,'approve',6)).status(),403);
  assert.equal((await inspect()).active,false);
  await payload(action(reviewer,id,'approve',6));
  await payload(action(reviewer,id,'apply',7));
  assert.equal((await inspect()).active,true);
  assert.equal((await payload(post(owner,key))).id,before.id);
  const blocked=await post(owner);
  assert.equal(blocked.status(),403);
  assert.equal((await blocked.json()).code,'new-posts-paused');
  assert.equal((await post(other)).status(),200);
  assert.equal((await owner.tab.request.get('/v1/trips',{headers:owner.headers})).status(),200);
  await user.reload();await user.getByText(/Tạm dừng đăng bài mới đến/).waitFor();
  await user.locator('#posting-status').evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));
  assert.ok((await user.locator('#posting-status').boundingBox()).y>=60);await fits(user);await shot(user,'posting-390');
  await payload(action(support,id,'verify',8,{evidence:['QA-403']}));
  await payload(action(support,id,'close',9));
  const second=(await request()).id;
  assert.notEqual(second,id);await resolve(second);
  assert.equal((await proposal(second,{action:'restore',revision:0})).status(),409);
  await payload(proposal(second,{action:'restore',revision:1}));await execute(second);
  assert.equal((await inspect()).active,false);
  assert.equal((await post(owner)).status(),200);
  const third=(await request()).id;
  await resolve(third);await payload(proposal(third,{...limit,revision:2}));await execute(third);
  assert.equal((await post(owner)).status(),403);
  await db.doc('adminPosting/'+uid).update({until:Date.now()-1});
  assert.equal((await post(owner)).status(),200);
  assert.equal((await inspect()).active,false);
  assert.deepEqual((await inspect()).notices.map(n=>n.action),['limit','restore','limit']);
  assert.deepEqual(await membership(),roles);
  const history=await db.collection('adminPosting/'+uid+'/history').get();
  assert.equal(history.size,3);
  await record({id:'AD-02',limited:'new-posts',sameCase:true,scopes:[404,200],denied:403,replay:true,
    otherAccount:200,trips:200,memberRecordUnchanged:true,stale:409,restored:200,expired:200,notifications:3});
}
