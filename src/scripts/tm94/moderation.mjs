import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const op=()=>randomBytes(10).toString('hex');
const get=(actor,path)=>actor.tab.request.get('/v1'+path,{headers:actor.headers});
const send=(actor,path,data)=>actor.tab.request.post('/v1'+path,{headers:actor.headers,data});
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const notice=async actor=>{
  const reply=await get(actor,'/account/safety');
  assert.equal(reply.status(),200);
  const {items}=await reply.json();
  assert.equal(items.length,1);
  assert.ok(!JSON.stringify(items).match(/alpha|beta2-demo|reason|statement|decisionBy|reporterUid|assignee|source|operationId|caseId/));
  return items[0];
};
export async function reportAndMerge({db,login,f,shot,record}){
  const first=await login(0),second=await login(2);
  const id=f.photoPostId;
  let page=first.tab;
  const submit=async form=>{
    await form.getByRole('textbox',{name:'Lý do',exact:true}).fill('Ảnh thử chưa có sự đồng ý alpha');
    const result=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/account/reports' && r.request().method()==='POST');
    await button(form,'Gửi báo cáo').click();
    const reply=await result;
    assert.equal(reply.status(),200);
    const {receipt}=await reply.json();
    assert.ok(receipt);
    await page.getByText('Đã gửi báo cáo.',{exact:true}).waitFor();
    return {input:reply.request().postDataJSON(),receipt};
  };
  try{
    await page.setViewportSize({width:390,height:844});
    await page.goto('/posts/'+id);
    await page.getByLabel('Tùy chọn bài viết',{exact:true}).first().click();
    await page.getByText('Báo cáo bài viết',{exact:true}).first().click();
    const a=await submit(page.getByRole('dialog',{name:'Báo cáo bài viết'}));
    assert.equal(a.input.targetId,id);
    await shot(page,'report-menu-390');
    assert.equal((await (await send(first,'/account/reports',a.input)).json()).receipt,a.receipt);
    assert.equal((await send(first,'/account/reports',{...a.input,reason:'Đổi nội dung không hợp lệ'})).status(),409);
    page=second.tab;
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/settings/privacy#reports');
    const input=page.locator('input[name=targetId]');
    await input.fill('https://other.invalid/posts/'+id);
    assert.ok(!await input.evaluate(el=>el.checkValidity()));
    await input.fill('https://heytripmate.me/u/demo-companion');
    const select=page.locator('select[name=type]');
    assert.equal(await select.inputValue(),'profile');
    await input.fill('https://heytripmate.me/guides/'+f.guideId+'?version=1');
    assert.equal(await select.inputValue(),'guide');
    await input.fill('https://heytripmate.me/posts/'+id);
    assert.equal(await select.inputValue(),'post');
    assert.equal(await input.inputValue(),id);
    const b=await submit(page.locator('form').filter({has:input}));
    assert.notEqual(a.receipt,b.receipt);
    await page.getByText(/Bài viết · Đã tiếp nhận/).waitFor();
    await shot(page,'report-link-1440');
    const docs=await db.collection('beta2Reports').where('caseId','==','BC-17').get();
    assert.equal(docs.size,2);
    assert.equal((await notice(first)).id,a.receipt);
    assert.equal((await notice(second)).id,b.receipt);
    assert.equal((await db.collection('adminCases').where('kind','==','report').get()).size,1);
    await record({id:'TM-094',case:'BC-17',receipts:2,cases:1,retry:true,changedIntent:409,entry:['menu','link'],foreignLinkRejected:true});
    return {first,second};
  }catch(e){await shot(page,'report-failure');throw e}
}
export async function verifyModeration({users,staff,record,db,login,verify,shot,f}){
  const {admin,reviewer}=staff;
  const {first,second}=users;
  const mod=await login(4),author=await login(1);
  const path='/posts/'+f.photoPostId;
  const media=path+'/media/'+(await db.doc('beta2Posts/'+f.photoPostId).get()).get('mediaIds')[0];
  const checkPublic=async status=>{
    assert.equal((await get(first,path)).status(),status);
    assert.equal((await get(second,media)).status(),status);
    const feed=await (await get(first,'/community?handle=demo-companion')).json();
    assert.equal(feed.items.some(item=>item.id===f.photoPostId),status===200);
  };
  const detail=id=>'/admin/cases/'+id;
  const actions=(id,actor,action,expectedVersion,extra={})=>send(actor,detail(id)+'/actions',{
    action,expectedVersion,reason:'Vụ việc qua kiểm tra giả lập',operationId:op(),...extra});
  let page=mod.tab;
  const act=async(label,decision)=>{
    await button(page,label).click();
    await page.getByLabel('Lý do').fill('Đã đối chiếu ảnh thử và căn cứ');
    if(decision)await page.locator('select[name=outcome]').selectOption(decision);
    if(label==='Xác minh kết quả')await page.getByLabel('Mã bằng chứng').fill('QA-17');
    await button(page,'Xác nhận · '+label).click();
    await page.getByText('Đã ghi nhận · '+label,{exact:true}).waitFor();
  };
  const flow=async(id,choice,approver)=>{
    page=mod.tab;
    await page.goto(detail(id));
    await act('Phân loại');await act('Giao việc');await act('Bắt đầu xác minh');
    await page.locator('img.tm-admin-proof').waitFor();
    assert.equal((await get(reviewer,detail(id)+'/photos/0')).status(),404);
    await act('Đề xuất',choice);await act('Gửi duyệt');
    assert.equal((await actions(id,mod,'approve',6)).status(),403);
    if(id==='BC-18')assert.equal((await actions(id,reviewer,'approve',6)).status(),403);
    page=approver.tab;
    await page.goto(detail(id));
    await page.locator('img.tm-admin-proof').waitFor();
    await page.waitForFunction(()=>document.querySelector('.tm-admin-proof')?.naturalWidth>0);
    if(id==='BC-18')await page.getByText(/SOURCE-18/).waitFor();
    await shot(page,id+'-review');
    await act('Phê duyệt');await act('Thi hành');
    await button(page,'Xác minh kết quả').waitFor();
  };
  try{
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
      hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
    await page.setViewportSize({width:390,height:844});await page.goto('/admin');
    await verify(page,'Đăng ký khóa truy cập');
    await checkPublic(200);
    await flow('BC-17','hold',reviewer);
    await checkPublic(404);
    assert.equal((await notice(first)).status,'limited');
    assert.equal((await notice(second)).status,'limited');
    assert.equal((await notice(author)).audience,'author');
    assert.equal((await db.doc('discItems/post_'+f.photoPostId).get()).exists,false);
    await act('Xác minh kết quả');await act('Đóng vụ việc');
    await record({id:'AD-03',case:'BC-17',photo:true,deniedUnassigned:true,selfApproval:403,post:404,media:404,profileFeed:false,notices:3});
    page=author.tab;
    await page.setViewportSize({width:390,height:844});
    await page.goto('/settings/privacy#reports');
    await page.getByText('Gửi kháng nghị',{exact:true}).click();
    await page.getByLabel('Mã nguồn bằng chứng').fill('SOURCE-18');
    await page.getByLabel('Nội dung kháng nghị').fill('Tác giả đã bổ sung nguồn ảnh thử.');
    const appeals='/account/safety/BC-17/appeals';
    const result=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1'+appeals);
    await button(page,'Gửi để xét lại').click();
    const response=await result;
    assert.equal(response.status(),200);
    const appeal=response.request().postDataJSON();
    assert.equal((await send(first,appeals,appeal)).status(),404);
    assert.equal((await send(author,appeals,appeal)).status(),200);
    assert.equal((await send(author,appeals,{...appeal,operationId:op()})).status(),409);
    await page.getByText(/Bài viết · Đang xét kháng nghị/).waitFor();
    await shot(page,'appeal-390');
    await flow('BC-18','restore',admin);
    await checkPublic(200);
    for(const actor of [first,second,author])assert.equal((await notice(actor)).status,'restored');
    assert.equal((await db.doc('discJobs/post_'+f.photoPostId).get()).get('status'),'pending');
    await act('Xác minh kết quả');await act('Đóng vụ việc');
    const {processJob}=await import('../../services/api/src/disc/worker.ts');
    await page.waitForTimeout(600);
    const projected=await processJob(db,'post_'+f.photoPostId);
    assert.equal(projected.result,'ready');
    assert.equal((await db.doc('discItems/post_'+f.photoPostId).get()).exists,true);
    for(const id of ['BC-17','BC-18']){
      assert.equal((await db.doc('adminCases/'+id).get()).get('state'),'closed');
      const log=await db.collection('adminAudit').where('target','==',id).get();
      assert.ok(log.docs.some(doc=>doc.get('action')==='view-photo'));
      assert.ok(log.docs.some(doc=>doc.get('action')==='apply' && doc.get('outcome')==='allowed'));
    }
    assert.equal((await get(mod,detail('BC-18')+'/photos/0')).status(),404);
    await record({id:'AD-03',case:'BC-18',appealReplay:true,priorReviewer:403,post:200,media:200,profileFeed:true,restored:3,reindex:projected.result,history:true});
    const submit=async(type,targetId)=>{
      const report=await send(second,'/account/reports',{operationId:op(),type,targetId,reason:'Kiểm thử mục công khai.'});
      assert.equal(report.status(),200);
      return (await db.doc('beta2Reports/'+(await report.json()).receipt).get()).get('caseId');
    };
    const decide=async (id,outcome='hold',approver=reviewer)=>{
      for(const [i,name] of ['triage','assign','investigate','propose','submit','approve'].entries()){
        const decision=outcome==='hold'?{outcome,hours:1}:{outcome};
        const result=await actions(id,i===5?approver:mod,name,i+1,name==='propose'?{decision,evidence:['EV-'+id]}:{});
        assert.equal(result.status(),200,name);
      }
      return ()=>actions(id,approver,'apply',7);
    };
    const finish=async(id,approver)=>{
      assert.equal((await actions(id,approver,'verify',8,{evidence:['QA-OK']})).status(),200);
      assert.equal((await actions(id,approver,'close',9)).status(),200);
    };
    // Enter through each public object's UI, then verify the full decision
    // and appeal chain independently of the separate expiry and stale tests.
    for(const [type,targetId,entry,reportLabel,kind] of [
      ['profile','demo-owner','/u/demo-owner','Báo cáo tài khoản','Hồ sơ'],
      ['guide',f.guideId,'/guides/'+f.guideId+'?version=1','Báo cáo cẩm nang','Cẩm nang']
    ]){
      page=second.tab;await page.bringToFront();await page.goto(entry);
      if(type==='profile')await page.getByLabel('Tùy chọn hồ sơ',{exact:true}).click();
      await page.getByRole('link',{name:reportLabel,exact:true}).first().click();
      const form=page.locator('form:has([name=targetId])');
      assert.equal(await form.locator('[name=type]').inputValue(),type);
      assert.equal(await form.locator('[name=targetId]').inputValue(),targetId);
      await form.locator('[name=reason]').fill('Thông tin thử cần được xem xét.');
      const outbound=page.waitForResponse(r=>r.url().endsWith('/v1/account/reports')&&r.request().method()==='POST');
      await button(form,'Gửi báo cáo').click();
      const report=await outbound;assert.equal(report.status(),200);
      const {receipt}=await report.json(),input=report.request().postDataJSON();
      assert.equal(input.type,type);assert.equal(input.targetId,targetId);
      assert.equal((await (await send(second,'/account/reports',input)).json()).receipt,receipt);
      await page.getByText(kind+' · Đã tiếp nhận',{exact:true}).first().waitFor();
      await shot(page,'report-'+type);
      const id=(await db.doc('beta2Reports/'+receipt).get()).get('caseId');
      const apply=await decide(id);
      assert.equal((await apply()).status(),200);await finish(id,reviewer);
      const inspect=async(actor,noticeId,expected)=>{
        const row=(await (await get(actor,'/account/safety')).json()).items.find(n=>n.id===noticeId);
        assert.equal(row.status,expected);
        assert.ok(!/reporterUid|beta2-demo|statement|reason|operationId|caseId/.test(JSON.stringify(row)));
      };
      await inspect(first,id,'limited');await inspect(second,receipt,'limited');
      page=first.tab;await page.bringToFront();
      if(type==='guide'){
        assert.ok(page.url().endsWith('/settings/privacy#reports'));
        const refreshed=page.waitForResponse(r=>r.url().endsWith('/v1/account/safety')&&r.status()===200);
        await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'))});
        await refreshed;
      }else await page.goto('/settings/privacy#reports');
      const card=page.locator('.tm-report-status article').filter({hasText:kind+' · Đã tạm ẩn'}).first();
      await card.locator('summary').click();await card.locator('[name=source]').fill('SOURCE-QA');
      await card.locator('[name=statement]').fill('Tôi đã bổ sung căn cứ cho nội dung này.');
      const appeals='/account/safety/'+id+'/appeals';
      const review=page.waitForResponse(r=>r.url().endsWith('/v1'+appeals)&&r.request().method()==='POST');
      await button(card,'Gửi để xét lại').click();
      const accepted=await review;assert.equal(accepted.status(),200);
      const body=accepted.request().postDataJSON();
      assert.equal((await send(second,appeals,body)).status(),404);
      assert.equal((await send(first,appeals,body)).status(),200);
      await page.getByText(kind+' · Đang xét kháng nghị',{exact:true}).first().waitFor();
      const appealId=(await db.doc('adminResolutions/'+id).get()).get('appeal');
      const restore=await decide(appealId,'restore',admin);
      assert.equal((await restore()).status(),200);await finish(appealId,admin);
      await inspect(first,id,'restored');await inspect(second,receipt,'restored');
      await page.reload();await page.getByText(kind+' · Đã phục hồi',{exact:true}).first().waitFor();
      const publicPath=type==='guide'?entry:'/profiles/'+targetId;
      assert.equal((await get(second,publicPath)).status(),200);
      await record({id:'TM-094',type,entry:'context',recheckedOnReturn:type==='guide',prefilled:true,reportReplay:true,held:true,appealReplay:true,unauthorizedAppeal:404,restored:true,closed:true});
    }
    const accountCase=await submit('profile','demo-companion');
    const applyProfile=await decide(accountCase);
    assert.equal((await applyProfile()).status(),200);
    assert.equal((await get(first,'/profiles/demo-companion')).status(),404);
    const ended=Date.now()-1;
    await db.batch().update(db.doc('beta2Profiles/demo-companion'),{moderationUntil:ended})
      .update(db.doc('adminResolutions/'+accountCase),{until:ended}).commit();
    assert.equal((await get(first,'/profiles/demo-companion')).status(),200);
    const expired=(await (await get(author,'/account/safety')).json()).items.find(item=>item.id===accountCase);
    assert.equal(expired.status,'expired');
    const guideCase=await submit('guide',f.guideId);
    const applyGuide=await decide(guideCase);
    const guide=db.doc('beta2Guides/'+f.guideId);
    await guide.update({version:(await guide.get()).get('version')+1});
    assert.equal((await applyGuide()).status(),409);
    assert.equal((await db.doc('adminCases/'+guideCase).get()).get('state'),'remediation');
    assert.equal((await guide.get()).get('moderationUntil')??0,0);
    await record({id:'AD-03',profileHold:404,expirySimulated:200,guideChanged:409,staleDecision:'remediation',closedPhoto:404});
  }catch(e){await shot(page,'moderation-failure');throw e}
}
