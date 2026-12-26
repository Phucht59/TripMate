import assert from 'node:assert/strict';
import {op,get,send,button,reason,action,payload,onboard,act,fits} from './staff.mjs';
import {audience,baseline} from '../../services/api/src/disc/limits.ts';

export async function verifyRanking({login,verify,db,shot,record,analyst,reviewer,editor}){
  analyst??=await onboard(login,verify,6);
  reviewer??=await onboard(login,verify,8);
  editor??=await onboard(login,verify,5);
  const index=()=>payload(get(analyst,'/quality/ranking'));
  const settings=async()=>(await db.doc('discControl/current').get()).data();
  const compare=input=>send(analyst,'/quality/compare',input);
  const propose=(input,who=analyst)=>send(who,'/quality/proposals',input);
  const read=async(actor,cursor='')=>analyst.tab.request.get('/v1/discovery?session=quality-study-1'+(cursor?'&cursor='+cursor:''),{headers:actor?.headers});
  const size=async(actor)=>(await payload(read(actor))).items.length;
  const request={revision:0,scenario:'mountain',change:{action:'trial',pageSize:4,diversity:.3,percent:20}};
  let page=analyst.tab;
  try{
    assert.equal((await index()).current.revision,0);
    const old=await payload(read(analyst));
    assert.ok(old.items.length>4);
    assert.equal((await get(editor,'/quality/ranking')).status(),403);
    const original=await settings();
    for(const scenario of ['new','sea','mountain','cafe','indoor','off']){
      const sample=await payload(compare({...request,scenario}));
      assert.equal(sample.proposed.modelCalls,0);
      assert.ok(sample.proposed.cards<=4 && sample.proposed.cards>0,scenario);
      assert.ok(!/"(?:title|author|uid|handle|displayName|cover|id)"|https?:/.test(JSON.stringify(sample)));
    }
    assert.deepEqual(await settings(),original);
    assert.ok([400,422].includes((await compare({...request,change:{...request.change,percent:26}})).status()));
    const competing={...request,operationId:op(),reason};
    assert.equal((await propose(competing,reviewer)).status(),403);
    const stale=await payload(propose(competing));
    assert.equal((await payload(propose(competing))).id,stale.id);
    assert.equal((await propose({...competing,reason:reason+' khác'})).status(),409);
    await page.setViewportSize({width:390,height:844});
    await page.goto('/admin/quality');
    await page.getByRole('link',{name:'Thử nghiệm xếp hạng'}).click();
    await page.locator('select[name=profile]').selectOption('mountain');
    await page.locator('input[name=size]').fill('4');
    await page.locator('input[name=diversity]').fill('0.3');
    await page.locator('input[name=percent]').fill('20');
    await button(page,'So sánh A/B').click();
    await page.locator('table').waitFor();
    await page.locator('table').scrollIntoViewIfNeeded();
    await fits(page);await shot(page,'ranking-390');
    await page.getByLabel('Lý do').fill(reason);
    await button(page,'Gửi duyệt độc lập').click();
    await page.waitForURL(/cases\/AB-/);
    const id=new URL(page.url()).pathname.split('/').at(-1);
    assert.equal((await action(analyst,id,'approve',1)).status(),403);
    page=reviewer.tab;
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/admin/cases/'+id);
    await button(page,'Phê duyệt').waitFor();
    await fits(page);await shot(page,'ranking-review');
    await act(page,'Phê duyệt');
    assert.equal((await index()).current.revision,0);
    await act(page,'Thi hành');
    assert.deepEqual((await index()).current,{revision:1,pageSize:4,diversity:.3,percent:20});
    const actual=await settings();
    assert.deepEqual(audience(actual),baseline);
    assert.equal(audience(actual,'beta2-demo-ux7').ranking.pageSize,4);
    assert.equal(audience(actual,'beta2-demo-ux6').ranking.pageSize,20);
    const guest=await size(),included=await size(analyst),outside=await size(editor);
    assert.equal(included,4);assert.ok(guest>4 && outside>4);
    if(old.nextCursor)assert.equal((await read(analyst,old.nextCursor)).status(),409);
    await payload(action(reviewer,stale.id,'approve',1));
    assert.equal((await action(reviewer,stale.id,'apply',2)).status(),409);
    assert.equal((await db.doc('adminCases/'+stale.id).get()).get('state'),'remediation');
    assert.deepEqual(await settings(),actual);
    assert.equal((await compare(request)).status(),409);
    await act(page,'Xác minh kết quả','QA-AB');await act(page,'Đóng vụ việc');
    page=analyst.tab;
    await page.goto('/admin/ranking');
    await button(page,'Xem trước phục hồi').click();
    await page.getByLabel('Lý do').fill(reason);
    await button(page,'Gửi duyệt độc lập').click();
    await page.waitForURL(/cases\/AB-/);
    const restore=new URL(page.url()).pathname.split('/').at(-1);
    await payload(action(reviewer,restore,'approve',1));
    await payload(action(reviewer,restore,'apply',2));
    const restored=await settings();
    assert.deepEqual(restored.value,baseline);
    assert.equal(restored.trial,undefined);
    assert.equal(restored.revision,2);
    assert.equal((await index()).history.length,2);
    assert.equal(await size(analyst),old.items.length);
    await page.goto('/admin/ranking');
    await page.getByText('Đang áp dụng · v2',{exact:true}).waitFor();
    await fits(page);await shot(page,'ranking-restored');
    await record({id:'AD-06',profiles:6,aggregateOnly:true,modelCalls:0,independent:true,trial:20,
      cards:{baseline:old.items.length,guest,included,outside,restored:old.items.length},
      stale:409,blockedCursor:!!old.nextCursor,rollback:true,revisions:[0,1,2]});
  }catch(error){await shot(page,'ranking-failure');throw error}
}
