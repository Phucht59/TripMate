import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,login,shot,report,stage}){
  const {db}=getFirebaseAdmin();
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const owner={tab:p,headers:{authorization:(await auth).headers().authorization}},editor=await login(1);
  const {id}=await call(owner,'/v1/trips',{operationId:key(),title:'[QA] Đối chiếu điểm ghé',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:'2030-12-26',endDate:'2030-12-27',savedPlaceIds:[],firstPlaceId:'da-lat'});
  const grant=db.doc('beta2Trips/'+id+'/grants/beta2-demo-companion');
  const role=role=>grant.set({state:'ACTIVE',role,expiresAt:null});
  await role('EDITOR');
  const route='/v1/trips/'+id,apply=route+'/apply',path='/trips/'+id+'/planner?ideas=1';
  const initial=await call(editor,route),first=initial.activities[0],baseRevision=initial.trip.revision;
  const {proposalId:suggestionId}=await call(editor,apply,{action:'suggest',placeId:'da-lat',operationId:key(),baseRevision});
  assert(suggestionId);
  const accept={action:'accept-suggestion',baseRevision,suggestionId,operationId:key()};
  const open=async tab=>{
    await tab.setViewportSize({width:390,height:844});
    await tab.goto(path);
    const row=tab.locator('.tm-proposal-list').filter({hasText:'Hồ Xuân Hương'});
    await row.waitFor();return row;
  };
  const row=await open(p);
  await shot('pending');
  const send=async(actor,data)=>actor.tab.request.post(apply,{headers:actor.headers,data});
  const result=await send(owner,accept);
  report.withoutConfirmation=result.status();
  report.afterAttempt=(await call(owner,route)).activities.length;
  console.log(report.withoutConfirmation, report.afterAttempt);
  if(stage==='before'){assert.equal(result.status(),200);assert.equal(report.afterAttempt,2);return}
  assert.equal(result.status(),409);assert.equal(report.afterAttempt,1);
  await call(owner,apply,{...accept,repeatOf:'wrong'},'POST',409);
  const click=async panel=>{
    const btn=panel.getByRole('button',{name:'Thêm vào ý tưởng'});
    assert(await btn.isDisabled());
    await panel.locator('input[name=repeatVisit]').check();
    assert(await btn.isEnabled());
    return btn;
  };
  const other=await open(editor.tab);
  const blocked=await click(other);
  await editor.tab.route('**'+apply,async request=>{
    await role('VIEWER');
    await request.continue();
  },{times:1});
  const submit=async(tab,button)=>{
    await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    const [resp]=await Promise.all([tab.waitForResponse(r=>r.url().includes(apply) && r.request().method()==='POST'),button.click({timeout:5000})]);
    return resp;
  };
  await blocked.evaluate(node=>node.scrollIntoView({block:'center'}));
  await shot('editor',editor.tab);
  const rects=await other.locator('.tm-existing-visits').evaluate(panel=>{
    const rect=selector=>panel.querySelector(selector).getBoundingClientRect();
    return [rect('a').bottom,rect('label').top,rect('label').height];
  });
  assert(rects[0]<=rects[1] && rects[2]>=44);
  report.revoked=(await submit(editor.tab,blocked)).status();
  console.log('revoked',report.revoked);assert.equal(report.revoked,403);
  assert.equal((await call(owner,route)).activities.length,1);
  await other.waitFor({state:'hidden'});
  const allow=await click(row);
  const reply=await submit(p,allow),body=reply.request().postDataJSON();
  assert.equal(reply.status(),200);assert.equal(body.repeatOf,first.id);
  await call(owner,apply,body);
  await p.reload();
  const latest=await call(owner,route);
  report.confirmed=latest.activities.filter(s=>s.placeId==='da-lat').length;
  assert.equal(report.confirmed,2);
  assert.equal((await call(owner,route+'/suggestions?status=pending')).items.length,0);
  const selection=['da-lat','hoi-an'];
  for(const placeId of selection)await call(owner,'/v1/saved/place/'+placeId,{enabled:true},'PUT');
  const fields={baseRevision:latest.trip.revision,operationId:key(),placeIds:selection,days:[null,1]};
  const {id:postId}=await call(owner,'/v1/community',{operationId:key(),body:'Hồ và phố cổ',kind:'status',
    visibility:'public',mediaIds:[],placeIds:selection,guideId:null});
  for(const origin of [{action:'append-post',postId},{action:'append-saved'}]){
    const input={...fields,...origin};
    await call(owner,apply,input,'POST',409);
    await call(owner,apply,{...input,repeatOf:[first.id,'extra']},'POST',409);
    await call(owner,apply,{...input,repeatOf:[first.id,first.id]},'POST',422);
    assert.equal((await call(owner,route)).activities.length,2);
  }
  await p.goto('/saved');
  await p.getByRole('button',{name:'Chọn nhiều',exact:true}).click();
  for(const name of ['Hồ Xuân Hương','Phố cổ Hội An'])await p.locator('.tm-saved-check').filter({hasText:name}).click();
  await p.locator('.tm-selection-bar button.tm-primary').click();
  await p.locator('.tm-route-target select').selectOption(id);
  const panel=p.locator('.tm-route-merge');
  await panel.locator('.tm-merge-existing input').check();
  const day=panel.locator('select[aria-label*="Hồ Xuân Hương"]');
  await day.selectOption('2');
  const confirm=panel.locator('button.tm-primary');
  const merged=await submit(p,confirm),batch=merged.request().postDataJSON();
  assert.equal(merged.status(),200);assert.deepEqual(batch.repeatOf,[first.id]);
  await call(owner,apply,batch);
  const resultPlan=await call(owner,route);
  assert.equal(resultPlan.activities.length,4);
  assert.equal(resultPlan.activities.filter(s=>s.placeId==='da-lat' && s.date==='2030-12-27').length,1);
  assert.equal(resultPlan.activities.filter(s=>s.placeId==='hoi-an').length,1);
  report.multi={postGuard:true,savedGuard:true,explicitRepeat:true,confirmed:resultPlan.activities.length};
  console.log('revoked at submit, confirmed and replayed',report.revoked,report.confirmed);
}
