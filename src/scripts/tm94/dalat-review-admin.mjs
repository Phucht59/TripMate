import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {action,act,button,fits,get,onboard,op,payload,reason} from './staff.mjs';

// The admin preview deliberately uses localhost for WebAuthn. Verify all
// boundaries before provisioning any disposable staff or submitting content.
const local='https://localhost:4173';
export function assertReviewTrial(p,baseURL){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.TRIPMATE_TM94,'admin');
  assert.equal(process.env.TRIPMATE_TM94_FOCUS,'reviews');
  assert.equal(process.env.TRIPMATE_ADMIN,'on');
  assert.equal(process.env.VITE_TRIPMATE_ADMIN,'on');
  assert.equal(baseURL,local);
  assert.equal(new URL(p.url()).origin,local);
  assert.ok(usesFirebaseEmulators());
  assert.equal(getFirebaseAdmin().projectId,'demo-tripmate-foundation');
}
const desktop={width:1440,height:900},phone={width:390,height:844};
const placeId='vn-bao-tang-quang-ninh',place='/places/'+placeId;
const reviewPath='/v1'+place+'/review',listPath=reviewPath+'s';
const text='Mình đi bộ tới bảo tàng từ bến xe. Nên dành thêm thời gian đi dạo ven biển.';
const control='Khu trưng bày rộng, mình dành cả buổi sáng để xem.';
const reportReason='Đề nghị xác minh thông tin bến xe trong đánh giá thử nghiệm.';
const requests=(page,path,method)=>page.waitForResponse(r=>
  new URL(r.url()).origin===local && new URL(r.url()).pathname===path && r.request().method()===method);
const row=(page,body)=>page.locator('.tm-place-review').filter({hasText:body});
const read=(actor,path)=>payload(actor.tab.request.get(path,{headers:actor.headers}));
const list=actor=>read(actor,listPath);
const showReviews=async page=>{
  const loaded=requests(page,listPath,'GET');
  await page.goto(place+'?chapter=reviews');
  assert.equal((await loaded).status(),200);
  await page.locator('#reviews').waitFor();
};

async function receipt(actor,id,status,audience){
  const {items}=await read(actor,'/v1/account/safety');
  const entry=items.find(item=>item.id===id);
  assert.ok(entry);
  assert.equal(entry.type,'review');
  assert.equal(entry.audience,audience);
  assert.equal(entry.status,status);
  assert.doesNotMatch(JSON.stringify(entry),/reason|reporterUid|operationId|statement|assignee|decisionBy|caseId|beta2-demo/);
  if(audience==='reporter')assert.equal(entry.targetId,undefined);
  return entry;
}

export async function verifyReviewModeration({p,baseURL,login,verify,db,shot,record}){
  assertReviewTrial(p,baseURL);
  assert.equal(db,getFirebaseAdmin().db);
  const sessions=[],errors=[];
  const account=async index=>{
    const actor=await login(index);
    sessions.push(actor);
    assertReviewTrial(actor.tab,baseURL);
    actor.tab.on('pageerror',err=>errors.push(err.name));
    return actor;
  };
  let active=p;
  const front=async(actor,viewport)=>{
    active=actor.tab;
    await active.bringToFront();
    await active.setViewportSize(viewport);
    return active;
  };
  try{
    const author=await account(1),reporter=await account(2);
    assert.ok(!(await list(author)).ownReview && !(await list(reporter)).ownReview,'Expected fresh review fixtures');
    // The second rating is a control to catch accidentally hiding a whole place.
    assert.equal((await reporter.tab.request.put(reviewPath,{headers:reporter.headers,
      data:{stars:5,text:control,baseUpdatedAt:null}})).status(),200);
    const a=await front(author,phone);
    await showReviews(a);
    await button(a.locator('#reviews'),'Viết đánh giá').click();
    const form=a.locator('dialog.tm-visit-editor[open] .tm-review-editor');
    await form.locator('textarea').fill(text);
    await form.locator('input[name=stars][value="4"]').check();
    const writing=requests(a,reviewPath,'PUT');
    await button(form,'Gửi đánh giá').click();
    assert.equal((await writing).status(),200);
    await row(a,text).waitFor();
    await row(a,text).scrollIntoViewIfNeeded();
    await shot(a,'dalat-admin-review-written-390');

    const b=await front(reporter,desktop);
    await showReviews(b);
    const before=await list(reporter);
    const target=before.items.find(item=>item.text===text);
    assert.equal(target.stars,4);
    assert.ok(!target.mine);
    await button(row(b,text),'Báo cáo đánh giá').click();
    const dialog=b.getByRole('dialog',{name:'Báo cáo đánh giá',exact:true});
    await dialog.getByRole('textbox',{name:'Lý do'}).fill(reportReason);
    const reporting=requests(b,'/v1/account/reports','POST');
    await button(dialog,'Gửi báo cáo').click();
    const result=await reporting,{receipt:receiptId}=await payload(result);
    assert.ok(receiptId);
    const data=result.request().postDataJSON();
    assert.equal(data.type,'review');
    assert.equal(data.placeId,placeId);
    assert.equal(data.targetId,target.id);
    await dialog.getByText('Đã gửi báo cáo.',{exact:true}).waitFor();
    await shot(b,'dalat-admin-review-report-1440');
    const report=await db.doc('beta2Reports/'+receiptId).get(),id=report.get('caseId');
    assert.match(id,/^BC-[A-F0-9]{18}$/);
    const path='/cases/'+id;
    await receipt(reporter,receiptId,'received','reporter');
    const replay=await payload(b.request.post('/v1/account/reports',{headers:reporter.headers,data}));
    assert.equal(replay.receipt,receiptId);
    assert.equal((await a.request.post('/v1/account/reports',{headers:author.headers,data:{...data,operationId:op()}})).status(),404);

    const mod=await onboard(account,verify,4);
    const reviewer=await onboard(account,verify,8);
    const m=(await payload(get(mod,'/session'))).staff;
    const r=(await payload(get(reviewer,'/session'))).staff;
    assert.deepEqual(m.roles,['moderation']);
    assert.deepEqual(r.roles,['review']);
    assert.notEqual(m.id,r.id);
    const initial=await payload(get(mod,path));
    assert.equal(initial.kind,'report');
    assert.equal(initial.region,'VN');
    assert.equal(initial.state,'received');
    assert.equal(initial.version,1);
    assert.ok(!JSON.stringify(initial).includes(reportReason));
    const operator=await front(mod,desktop);
    await operator.goto('/admin'+path);
    await act(operator,'Phân loại');
    await receipt(reporter,receiptId,'reviewing','reporter');
    await act(operator,'Giao việc');
    await act(operator,'Bắt đầu xác minh');
    await operator.locator('.tm-admin-change').getByText(text,{exact:true}).waitFor();
    const evidence=(await payload(get(mod,path))).proof;
    assert.equal(evidence.type,'review');
    assert.equal(evidence.current,true);
    assert.equal(evidence.excerpt,text);
    assert.ok(!JSON.stringify(evidence).includes(reportReason));
    await button(operator,'Đề xuất').click();
    await operator.locator('select[name=outcome]').selectOption('hold');
    await operator.locator('input[name=hours]').fill('1');
    await operator.getByLabel('Lý do').fill(reason);
    await button(operator,'Xác nhận · Đề xuất').click();
    await operator.getByText('Đã ghi nhận · Đề xuất',{exact:true}).waitFor();
    await act(operator,'Gửi duyệt');
    await shot(operator,'dalat-admin-review-proposal-1440');
    assert.equal((await action(mod,id,'approve',6)).status(),403);
    assert.equal((await action(reviewer,id,'approve',5)).status(),409);
    assert.ok((await list(reporter)).items.some(i=>i.id===target.id));
    const approver=await front(reviewer,phone);
    await approver.goto('/admin'+path);
    await approver.locator('.tm-admin-change').getByText(text,{exact:true}).waitFor();
    await fits(approver);
    await shot(approver,'dalat-admin-review-independent-390');
    await act(approver,'Phê duyệt');
    assert.ok((await list(reporter)).items.some(i=>i.id===target.id));
    assert.equal((await action(mod,id,'apply',7)).status(),403);
    await act(approver,'Thi hành');
    await button(approver,'Xác minh kết quả').waitFor();

    const limited=await receipt(reporter,receiptId,'limited','reporter');
    assert.ok(limited.until>Date.now() && limited.until<=Date.now()+3600000);
    const authorNotice=await receipt(author,id,'limited','author');
    assert.equal(authorNotice.targetId,target.id);
    assert.equal(authorNotice.until,limited.until);
    const after=await list(reporter);
    assert.deepEqual(after.items,before.items.filter(i=>i.id!==target.id));
    assert.ok(after.items.some(i=>i.text===control));
    assert.ok(!JSON.stringify(after).includes(reportReason));
    const guest=await payload(b.request.get(listPath));
    assert.ok(guest.items.some(i=>i.text===control));
    assert.ok(!guest.items.some(i=>i.id===target.id));
    assert.equal((await list(author)).ownReview.text,text);
    for(const viewport of [phone,desktop]){
      await front(reporter,viewport);
      await showReviews(b);
      await row(b,control).waitFor();
      assert.equal(await row(b,text).count(),0);
      await row(b,control).scrollIntoViewIfNeeded();
      await shot(b,'dalat-admin-review-hidden-'+viewport.width);
    }
    await front(reviewer,phone);
    await act(approver,'Xác minh kết quả','QA-REVIEW');
    await act(approver,'Đóng vụ việc');
    const closed=await db.doc('adminCases/'+id).get();
    assert.equal(closed.get('state'),'closed');
    assert.equal(closed.get('version'),10);
    assert.equal(closed.get('proposer'),m.id);
    assert.equal(closed.get('decisionBy'),r.id);
    const audit=await db.collection('adminAudit').where('target','==',id).get();
    for(const name of ['approve','apply','verify','close'])
      assert.ok(audit.docs.some(doc=>doc.get('action')===name && doc.get('actor')===r.id && doc.get('outcome')==='allowed'),name);
    for(const [actor,viewport,token] of [[reporter,desktop,receiptId.slice(0,12)],[author,phone,target.id]]){
      const page=await front(actor,viewport);
      await page.goto('/settings/privacy#reports');
      const card=page.locator('.tm-report-status article').filter({hasText:token});
      await card.getByText('Đánh giá · Đã tạm ẩn',{exact:true}).waitFor();
      assert.equal(await card.locator('summary').count(),actor===author?1:0);
      await card.scrollIntoViewIfNeeded();
      await shot(page,'dalat-admin-review-notice-'+viewport.width);
    }
    assert.deepEqual(errors,[]);
    await record({id:'A17',scope:'admin-review',viewports:[390,1440],reporterReceipt:true,authorNotice:true,
      reviewType:evidence.type,replayedReport:true,selfReport:404,selfApproval:403,staleApproval:409,
      independentApproval:true,heldOnlyAfterApply:true,controlRatingVisible:true,guestReviewHidden:true,
      holdHours:1,verified:true,closed:true,auditChecked:true});
  }catch(error){
    await shot(active,'dalat-admin-review-failure');
    throw error;
  }finally{
    for(const actor of sessions)await actor.tab.context().close();
    await p.bringToFront();
  }
}
