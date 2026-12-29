import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan,ownerOf} from './trip-fixture.mjs';

// A34. Local-only independent trip. Exercise both a finance-only revocation
// and a change in trip role while the old split confirmation is still open.
export async function checkDalatRoles({p,baseURL,login,shot,record},width=1440){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  const owner=await ownerOf(p);
  const {trip}=await newPlan(owner,{title:'Quỹ chuyến Đà Lạt'});
  const ledger=trip+'/expenses',api=trip+'/finance/expenses',path=ledger.slice(3);
  const cast=[];
  const overview=actor=>call(actor,ledger+'/overview');
  const roster=async()=>(await call(owner,trip+'/members')).items;
  const permission=async(uid,manage)=>{
    const grant=(await overview(owner)).finance.permissions.find(row=>row.uid===uid);
    assert.equal(grant.manage,!manage);
    const input={uid,manage,expected:grant.expected,operationId:key()};
    await call(owner,trip+'/finance/permissions',input,'PUT');
    assert.equal(!!(await roster()).find(row=>row.uid===uid)?.managesFund,manage);
    await call(owner,trip+'/finance/permissions',{...input,operationId:key()},'PUT',409);
  };
  const changeRole=async(uid,role)=>{
    const {grantVersion}= (await roster()).find(row=>row.uid===uid);
    assert.ok(grantVersion);
    await call(owner,trip+'/members/'+uid,{role,grantVersion},'PUT');
  };
  const noLedger=async actor=>{
    for(const endpoint of [trip+'/members',ledger,ledger+'?visibility=private',ledger+'/overview',
      ledger+'/shared-summary',trip+'/finance/history']){
      await call(actor,endpoint,undefined,'GET',404);
    }
  };
  const denyWrite=async(actor,payload)=>{
    await call(actor,api,payload,'POST',403);
    await call(actor,'/v1/operations/'+payload.operationId,undefined,'GET',404);
    assert.equal((await call(owner,ledger)).items.length,0);
    assert.deepEqual((await overview(owner)).sharedActual,{});
  };
  const size={width,height:width===390?844:900};
  const confirm='Ghi vào sổ chung';
  const refused=async dialog=>{
    const notice=dialog.getByRole('alert');
    await notice.waitFor({timeout:12000});
    assert.match(await notice.innerText(),/không có quyền/);
    assert.equal(await dialog.locator('form,.tm-primary').count(),0);
    await dialog.getByRole('button',{name:'Quay lại',exact:true}).waitFor();
  };
  const review=async(actor,uid)=>{
    await permission(uid,true);
    const view=await overview(actor);
    assert.equal(view.canManage,true);
    const tab=actor.tab;
    await tab.setViewportSize(size);
    await tab.bringToFront();
    await tab.goto(path);
    await tab.locator('.tm-split-link').click();
    const dialog=tab.locator('.tm-split-dialog');
    await dialog.locator('[name=note]').fill('Tiền xe lên đồi');
    await dialog.locator('[name=total]').fill('90.000');
    await dialog.locator('[name="pay-'+uid+'"]').fill('90.000');
    await dialog.locator('[name=category]').selectOption('Di chuyển');
    await dialog.getByRole('button',{name:'Xem trước phần chia',exact:true}).click();
    const submit=dialog.getByRole('button',{name:confirm,exact:true});
    await submit.waitFor();
    assert.ok(await submit.isEnabled());
    assert.equal((await call(owner,ledger)).items.length,0);
    return {kind:'purchase',currency:'VND',originalAmount:90000,note:'Tiền xe lên đồi',
      operationId:key(),category:'Di chuyển',allocation:{method:'equal',
        paid:[{uid,minorAmount:90000}],weights:view.members.map(m=>({uid:m.uid,minorAmount:1}))}};
  };
  try{
    for(const [index,role] of [[1,'EDITOR'],[2,'VIEWER'],[3,'COMPANION']]){
      cast.push(await joinPlan(owner,login,trip,index,role));
    }
    const [editor,viewer,companion]=cast;
    const members=await roster();
    assert.deepEqual(members.map(m=>m.role).sort(),['COMPANION','EDITOR','OWNER','VIEWER']);
    const editorId=members.find(m=>m.role==='EDITOR').uid;
    const companionId=members.find(m=>m.role==='COMPANION').uid;
    for(const actor of [editor,companion])assert.equal((await overview(actor)).canManage,false);
    assert.equal((await overview(owner)).canManage,true);
    await noLedger(viewer);
    await viewer.tab.setViewportSize(size);
    await viewer.tab.bringToFront();
    await viewer.tab.goto(path);
    await viewer.tab.getByText('Chi phí không khả dụng trong chế độ Chỉ xem.',{exact:true}).waitFor();
    assert.equal(await viewer.tab.locator('.tm-ledger,.tm-trip-tabs a[href$="/members"]').count(),0);

    const pending=await review(editor,editorId);
    await shot(editor.tab,'dalat-roles-before-'+width);
    await permission(editorId,false);
    assert.equal((await overview(editor)).canManage,false);
    await denyWrite(editor,pending);
    await denyWrite(viewer,{...pending,operationId:key()});
    const tab=editor.tab,dialog=tab.locator('.tm-split-dialog');
    const advanced=tab.locator('.tm-split-link');
    await advanced.waitFor({state:'detached',timeout:12000});
    await refused(dialog);
    await shot(editor.tab,'dalat-roles-revoked-'+width);
    // Restoring a grant must not restore a confirmation made under the old grant.
    await permission(editorId,true);
    await advanced.waitFor({state:'attached',timeout:12000});
    await refused(dialog);
    await dialog.getByRole('button',{name:'Quay lại',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    await permission(editorId,false);
    await advanced.waitFor({state:'detached',timeout:12000});

    const old=await review(companion,companionId);
    await changeRole(companionId,'VIEWER');
    await noLedger(companion);
    await denyWrite(companion,old);
    await companion.tab.locator('.tm-trip-workspace[data-role="VIEWER"]').waitFor({timeout:12000});
    assert.equal(await companion.tab.locator('.tm-ledger,.tm-split-dialog,.tm-trip-tabs a[href$="/members"]').count(),0);
    await shot(companion.tab,'dalat-roles-viewer-'+width);
    await changeRole(companionId,'COMPANION');
    assert.equal((await overview(companion)).canManage,false,'A replacement grant inherited management');
    await denyWrite(companion,{...old,operationId:key()});

    const view=await overview(editor);
    assert.equal(view.canManage,false);
    await call(editor,trip+'/finance/fund',{action:'target',amount:50000,currency:'VND',
      version:view.finance.version,operationId:key()},'POST',403);
    assert.equal((await overview(owner)).finance.fund.target,0);
    const deposit={...pending,operationId:key(),deposit:true,note:'Cọc thuê xe'};
    await denyWrite(editor,deposit);
    const held=await call(owner,api,{...deposit,operationId:key()});
    const detail=tab.locator('.tm-expense-row[data-expense-id="'+held.id+'"] .tm-allocation-detail');
    await tab.bringToFront();
    await tab.goto(path);
    await detail.click();
    await dialog.locator('.tm-split-lines').waitFor();
    assert.equal(await dialog.locator('form,.tm-primary').count(),0);
    await call(editor,api+'/'+held.id,undefined,'GET',404);
    await call(viewer,api+'/'+held.id,undefined,'GET',404);
    await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
    await dialog.waitFor({state:'hidden'});

    // Hold only the UI's next permission refresh. The server receives a
    // real deposit release after revocation, with the original version.
    await permission(editorId,true);
    await advanced.waitFor({state:'attached',timeout:12000});
    await detail.click();
    await dialog.locator('[name=disposition]').selectOption('release');
    await dialog.locator('[name=note]').fill('Nhận lại tiền cọc');
    await dialog.locator('[name=total]').fill('90.000');
    await dialog.getByRole('button',{name:'Xem trước xử lý cọc',exact:true}).click();
    const release=dialog.getByRole('button',{name:'Xác nhận đã nhận lại cọc',exact:true});
    await release.waitFor();
    const stale=baseURL+ledger+'/overview';
    let resume;
    const pause=new Promise(resolve=>{resume=resolve;});
    const delay=async route=>{
      await pause;
      // The 403 may already have cancelled an in-flight overview refresh.
      try{await route.fallback()}catch(error){
        // Playwright can detach a cancelled read before exposing failure().
        // Keep this exception local to the paused GET, never the release POST.
        if(route.request().method()!=='GET' || !error.message.includes('Route is already handled'))throw error;
      }
    };
    await tab.route(stale,delay);
    try{
      await permission(editorId,false);
      const [response]=await Promise.all([
        tab.waitForResponse(r=>r.url()===baseURL+api && r.request().method()==='POST'),
        release.click(),
      ]);
      assert.equal(response.status(),403);
      const body=response.request().postDataJSON();
      assert.equal(body.sourceId,held.id);
      assert.equal(body.kind,'refund');
      await refused(dialog);
      await call(editor,'/v1/operations/'+body.operationId,undefined,'GET',404);
      assert.equal((await call(owner,api+'/'+held.id)).amount,90000);
      await shot(tab,'dalat-roles-refund-denied-'+width);
    }finally{
      resume();
      await tab.unroute(stale,delay);
    }
    await advanced.waitFor({state:'detached',timeout:12000});
    await refused(dialog);
    await dialog.locator('.tm-split-lines').waitFor();
    await dialog.getByRole('button',{name:'Quay lại',exact:true}).click();
    await dialog.waitFor({state:'hidden'});

    // Even without fund management the editor may pay for the group as self.
    await tab.getByRole('button',{name:'Ghi nhanh chi phí',exact:true}).first().click();
    const sheet=tab.locator('.tm-dialog-expense');
    await sheet.locator('.tm-expense-private input').uncheck();
    await sheet.getByLabel('Số tiền',{exact:true}).fill('12000');
    await sheet.locator('summary').first().click();
    await sheet.locator('.tm-split-options').waitFor();
    assert.equal(await sheet.locator('select[name=payer]').count(),0);
    const [saved]=await Promise.all([
      tab.waitForResponse(r=>r.url()===baseURL+ledger && r.request().method()==='POST'),
      sheet.getByRole('button',{name:/^Lưu khoản chi/}).click(),
    ]);
    assert.equal(saved.status(),200);
    await sheet.waitFor({state:'hidden'});
    const receipt=await saved.json();
    const rows=(await call(owner,ledger)).items;
    assert.equal(rows.length,2);
    assert.equal(rows.find(row=>row.id===receipt.id)?.payerUid,editorId);
    const state=await overview(owner);
    assert.deepEqual(state.sharedActual,{VND:12000});
    assert.equal(state.finance.deposits.VND,90000);
    assert.equal(state.finance.fund.spent,0);
    await noLedger(viewer);
    await record({id:'A34',width,roles:members.map(m=>m.role).sort(),viewerReads:404,
      staleGrant:409,deniedWrites:403,deniedReceipts:404,restoredManager:false,
      depositRelease:403,sharedRows:rows.length,paidByEditor:state.sharedActual.VND,held:state.finance.deposits.VND});
  }finally{
    await Promise.all(cast.map(actor=>actor.tab.context().close()));
    await p.bringToFront();
  }
}
