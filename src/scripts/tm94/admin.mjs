import {verifyInsights} from './insights.mjs';
import {verifyOperations} from './operations.mjs';
import {verifySupport} from './support.mjs';
import {verifyPrivacy} from './privacy.mjs';
import {verifyRanking} from './ranking.mjs';
import {verifyContent} from './content.mjs';
import {verifyAtlas} from './atlas.mjs';
import {reportAndMerge,verifyModeration} from './moderation.mjs';
import {verifyRoles} from './admin-roles.mjs';
import {assertReviewTrial,verifyReviewModeration} from './dalat-review-admin.mjs';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {provision} from './provision.mjs';
import {manualAdmin,openAdminPreview} from './admin-preview.mjs';
async function verify(tab,button){
  const result=tab.waitForResponse(r=>new URL(r.url()).pathname==='/v1/admin/session/finish',{timeout:9500});
  await tab.getByRole('button',{name:button,exact:true}).click();
  const response=await result;
  assert.equal(response.status(),200);
  await tab.getByRole('button',{name:'Khóa phiên'}).waitFor();
}
export async function run({p,f,login,shot,record,wait,mail,advanceOtp,baseURL}){
  const reviews=process.env.TRIPMATE_TM94_FOCUS==='reviews';
  if(reviews)assertReviewTrial(p,baseURL);
  const db=await provision(f);
  if(reviews)return verifyReviewModeration({p,baseURL,login,verify,db,shot,record});
  if(manualAdmin())return openAdminPreview({p,login,verify,postId:f.photoPostId});
  let tab=p;
  try{
    if(process.env.TRIPMATE_TM94_FOCUS==='insights')return await verifyInsights({login,verify,record,shot});
    if(process.env.TRIPMATE_TM94_FOCUS==='support')return await verifySupport({login,verify,db,shot,record,f});
    if(process.env.TRIPMATE_TM94_FOCUS==='privacy')return await verifyPrivacy({login,verify,db,shot,record,f,mail,advanceOtp});
    if(process.env.TRIPMATE_TM94_FOCUS==='ranking')return await verifyRanking({login,verify,db,shot,record});
    if(process.env.TRIPMATE_TM94_FOCUS==='content')return await verifyContent({login,verify,db,shot,record});
    if(process.env.TRIPMATE_TM94_FOCUS==='places')return await verifyAtlas({login,f,verify,db,shot,record});
    const users=await reportAndMerge({db,login,f,shot,record});
    await p.goto('/admin');
    await p.getByRole('heading',{name:'Cần quyền nhân viên'}).waitFor();
    await record({id:'AD-10',denied:'trip owner'});
    const support=await login(3);
    tab=support.tab;
    const cdp=await tab.context().newCDPSession(tab);
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    await tab.setViewportSize({width:390,height:844});
    await tab.goto('/admin');
    const control=name=>tab.getByRole('button',{name,exact:true});
    await control('Đăng ký khóa truy cập').waitFor();
    await shot(tab,'enroll-390');
    await verify(tab,'Đăng ký khóa truy cập');
    await record({id:'AD-10',passkey:'enroll'});
    await control('Khóa phiên').click();
    await verify(tab,'Dùng khóa truy cập');
    await record({id:'AD-10',passkey:'verify'});
    await tab.reload();await control('Khóa phiên').waitFor();
    const current=()=>tab.request.get('/v1/admin/session',{headers:support.headers});
    const session=await (await current()).json();
    assert.deepEqual(session.modules,['AD-01','AD-02','AD-03','AD-07']);
    const desk=await tab.request.get('/v1/admin/cases',{headers:support.headers});
    assert.equal(desk.status(),200);
    assert.equal((await tab.request.get('/v1/admin/operations',{headers:support.headers})).status(),403);
    const queue=await desk.json();
    assert.equal(queue.counts.all,2);
    assert.deepEqual(queue.items.map(r=>r.id),['DL-01','BC-17']);
    assert.equal((await tab.request.get('/v1/admin/cases/HT-01',{headers:support.headers})).status(),404);
    const cases=path=>tab.request.get('/v1/admin/cases'+path,{headers:support.headers});
    assert.equal((await cases('?after=HT-01')).status(),404);
    // A conflict on the last item of a page may block detail access, but
    // must not strand a staff member at that page. Use an isolated fixture.
    const conflict=db.doc('adminCases/BC-CURSOR');
    await conflict.create({...queue.items[1],id:conflict.id,target:session.staff.id,closed:false,
      title:'Vụ thử phân trang',evidence:[],dueAt:queue.items[0].dueAt-1});
    try{
      const first=await cases('?limit=1');
      assert.equal(first.status(),200);
      const {items,next}=await first.json();
      assert.equal(next,conflict.id);
      assert.equal(items[0].target,undefined);
      assert.equal((await cases('/'+next)).status(),404);
      assert.equal((await cases('?sameOwner='+next)).status(),404);
      const more=await cases('?after='+next);
      assert.equal(more.status(),200);
      assert.deepEqual((await more.json()).items,queue.items);
    }finally{await conflict.delete()}
    await record({id:'AD-01',scope:'support-north',rows:queue.items.length,conflictDetail:404,conflictCursor:200,outsideCursor:404});
    await db.doc('adminStaff/beta2-demo-ux4').update({enabled:false,version:2});
    assert.equal((await current()).status(),403);
    await tab.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await tab.getByRole('heading',{name:'Cần quyền nhân viên'}).waitFor();
    await wait(120);await shot(tab,'revoked-390');
    await record({id:'AD-10',oldSession:'revoked'});
    const ops=await login(7);
    tab=ops.tab;
    const operator=await tab.context().newCDPSession(tab);
    await operator.send('WebAuthn.enable');
    await operator.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    await tab.setViewportSize({width:1440,height:900});
    await tab.goto('/admin');await verify(tab,'Đăng ký khóa truy cập');
    const row=tab.locator('.tm-admin-rows li');
    await row.first().waitFor();assert.equal(await row.count(),7);
    await shot(tab,'queue-1440');await tab.setViewportSize({width:390,height:844});await wait(250);
    await shot(tab,'queue-390');
    assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await tab.getByRole('button',{name:/Quá hạn/}).first().click();
    await row.first().waitFor();assert.equal(await row.count(),1);
    await row.first().locator('a').click();await control('Phân loại').waitFor();
    const act=async action=>{
      await control(action).click();
      await tab.getByLabel('Lý do').fill('Kiểm tra hồi quy trên máy thử');
      if(action==='Xác minh kết quả')await tab.getByLabel('Mã bằng chứng').fill('TM-076');
      await control('Xác nhận · '+action).click();
      await tab.getByText('Đã ghi nhận · '+action,{exact:true}).waitFor();
    };
    await act('Phân loại');
    const post=data=>tab.request.post('/v1/admin/cases/VH-03/actions',{headers:ops.headers,data});
    const op=()=>randomBytes(10).toString('hex');
    const command={action:'assign',expectedVersion:2,reason:'Chuyển đến nhóm giao diện'};
    const bodies=[{...command,operationId:op()},{...command,operationId:op()}];
    const replies=await Promise.all(bodies.map(post));
    assert.deepEqual(replies.map(r=>r.status()).sort(),[200,409]);
    const accepted=bodies[replies.findIndex(r=>r.status()===200)];
    assert.equal((await post(accepted)).status(),200);
    assert.equal((await post({...accepted,reason:'Thay đổi ý định thao tác'})).status(),409);
    await tab.reload();
    await act('Bắt đầu xác minh');await act('Xác minh kết quả');await act('Đóng vụ việc');
    await control('Mở lại').waitFor();await shot(tab,'incident-closed');await act('Mở lại');
    await control('Bắt đầu xác minh').waitFor();
    const saved=(await db.doc('adminCases/VH-03').get()).data();
    assert.equal(saved.state,'assigned');assert.equal(saved.version,7);
    assert.deepEqual(saved.evidence,['TM-076']);
    await record({id:'AD-08',scenario:'VH-03',conflict:409,replay:true,reopened:true,version:saved.version});
    await verifyOperations({ops,support,db,shot,record});
    if(process.env.TRIPMATE_TM94_FOCUS==='operations')return;
    const staff=await verifyRoles({login,record,db,tab,headers:ops.headers,verify,shot});
    await verifyModeration({users,staff,record,db,login,verify,shot,f});
    const editor=await verifyAtlas({login,f,verify,db,shot,record,staff,reader:users.first});
    const study=await verifyContent({login,verify,db,shot,record,editor,reviewer:staff.reviewer});
    await verifyRanking({login,verify,db,shot,record,editor,...study});
    const subjects=await verifyPrivacy({login,verify,db,shot,record,f,mail,advanceOtp,support});
    await verifySupport({login,verify,db,shot,record,f,reviewer:staff.reviewer,...subjects});
    await verifyInsights({login,verify,record,shot,analyst:study.analyst,editor});
  }catch(e){
    await shot(tab,'failure');await record({id:'AD-10',failure:String(e).slice(0,240)});throw e;
  }
}
