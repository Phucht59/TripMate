import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {key,newPlan} from './trip-fixture.mjs';

const local='https://127.0.0.1:4173';
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const posted=(p,path)=>p.waitForResponse(r=>r.request().method()==='POST' && new URL(r.url()).pathname===path);
const deny=(actor,path)=>call(actor,path,undefined,'GET',404);

async function actors({p,login,baseURL,shot},width,id,run){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  assert.equal(baseURL,local);
  assert.equal(new URL(p.url()).origin,local);
  const sessions=[],errors=[];
  try{
    for(const index of [3,4]){
      const actor=await login(index);
      sessions.push(actor);
      assert.equal(new URL(actor.tab.url()).origin,local);
      actor.tab.on('pageerror',e=>errors.push(e.name));
      actor.tab.setDefaultTimeout(12000);
      await actor.tab.setViewportSize({width,height:width===390?844:900});
    }
    await run(...sessions);
    assert.deepEqual(errors,[]);
  }catch(err){
    for(const [i,user] of sessions.entries())await shot(user.tab,'dalat-guides-failure-'+id+'-'+i+'-'+width);
    throw err;
  }finally{
    for(const user of sessions)await user.tab.context().close();
    await p.bringToFront();
  }
}

export async function checkCopyGuide(ctx,width){
  const {shot,record}=ctx;
  await actors(ctx,width,'copy',async(author,reader)=>{
    const p=reader.tab;
    await p.bringToFront();
    const title='Dạo bên hồ '+key().slice(-5);
    const stops=[{title:'Đi dạo quanh hồ',placeId:'da-lat',time:'07:30'},{title:'Ăn bánh căn',placeId:null,time:'09:15'}];
    const {id}=await call(author,'/v1/guides',{operationId:key(),title,destination:'Đà Lạt',
      summary:'Một sáng đi bộ',tips:'Nên đi sớm',visibility:'members',itinerary:[{label:'Buổi sáng',placeIds:['da-lat'],stops}]});
    const path='/v1/guides/'+id;
    const original=await call(reader,path);
    assert.equal((await p.request.get(path)).status(),404);
    let requests=0;
    p.on('request',r=>{if(r.method()==='POST' && new URL(r.url()).pathname==='/v1/trips/copy')requests++;});
    await p.goto('/guides/'+id);
    const open=()=>button(p,'Tạo chuyến riêng').first().click();
    const dialog=p.locator('dialog[open]').last();
    await open();
    await dialog.locator('.tm-copy-stop').nth(1).waitFor();
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.equal(requests,0);
    await open();
    await dialog.locator('.tm-copy-stop').nth(1).waitFor();
    assert.ok((await dialog.innerText()).includes('@'+original.author.handle));
    assert.match(await dialog.innerText(),/ghi chú riêng/i);
    const date='2027-02-08';
    await dialog.locator('[name=startDate]').fill(date);
    await shot(p,'dalat-guides-copy-'+width);
    const copying=posted(p,'/v1/trips/copy');
    await dialog.locator('.tm-copy-line .tm-primary').click();
    const response=await copying;
    assert.equal(response.status(),200);
    const copyId=(await response.json()).id,trip='/v1/trips/'+copyId;
    await p.waitForURL('**/trips/'+copyId+'/planner**');
    assert.equal(requests,1);
    const copy=await call(reader,trip);
    assert.equal(copy.role,'OWNER');
    const source={guideId:id,version:original.version,author:original.author.handle,title};
    assert.deepEqual(copy.trip.source,source);
    assert.equal(copy.activities.length,2);
    assert.deepEqual(copy.activities.map(({title,placeId,time})=>({title,placeId,time})),stops);
    for(const row of copy.activities){
      assert.equal(row.date,date);
      assert.ok(Object.keys(row).every(k=>['id','placeId','date','dayIndex','time','title'].includes(k)), 'Unexpected copied activity field');
    }
    assert.deepEqual((await call(reader,trip+'/preparation?details=yes')).items,[]);
    assert.deepEqual((await call(reader,trip+'/expenses?visibility=private')).items,[]);
    assert.deepEqual((await call(reader,trip+'/expenses?visibility=shared')).items,[]);
    await deny(author,trip);
    await p.locator('.tm-plan-layout p').filter({hasText:'@'+original.author.handle}).first().waitFor();
    const link=p.locator('a[href="/guides/'+id+'?version='+original.version+'"]:visible').first();
    await link.waitFor();
    await p.locator('.tm-plan-line .tm-plan-row').filter({hasText:stops[0].title}).first().click();
    const replacement='Đạp xe thay vì đi bộ';
    await p.locator('.tm-activity-note:visible .tm-writing-title input').fill(replacement);
    const applying=posted(p,trip+'/apply');
    await p.locator('.tm-plan-save button[type=submit]:visible').click();
    assert.equal((await applying).status(),200);
    await p.locator('.tm-activity-note').waitFor({state:'hidden'});
    await p.reload();
    await p.locator('.tm-plan-row').filter({hasText:replacement}).first().waitFor();
    const changed=await call(reader,trip);
    assert.equal(changed.activities.find(s=>s.id===copy.activities[0].id).title,replacement);
    assert.deepEqual(changed.trip.source,source);
    assert.deepEqual(await call(reader,path),original);
    await shot(p,'dalat-guides-edited-'+width);
    await link.click();
    await p.waitForURL('**/guides/'+id+'?version='+original.version);
    await p.getByText(stops[0].title,{exact:true}).first().waitFor();
    assert.equal(await p.getByText(replacement,{exact:true}).count(),0);
    await record({id:'A20',width,guideVersion:original.version,copiedStops:stops.length,copyRequests:requests,
      originalUnchanged:true,authorCanReadCopy:false,sourceAfterEdit:true,privateLedgerEmpty:true});
  });
}

export async function checkGuidePrivacy(ctx,width){
  const {shot,record}=ctx;
  await actors(ctx,width,'privacy',async(author,reader)=>{
    const p=author.tab,q=reader.tab;
    await p.bringToFront();
    const stamp=key().slice(-8).toUpperCase(),title='Đi Đà Lạt '+stamp;
    const plan=await newPlan(author,{title});
    const trip=plan.trip,preview=trip+'/share/preview?schedule=1',publish=trip+'/share/guide';
    const secret='SEAT-'+stamp,privateNote='NOTE-'+stamp,shared='GROUP-'+stamp,booking='BOOK-'+stamp;
    const expense='LEDGER-'+stamp,sensitive='Mã đặt chỗ '+secret,tip='Mã đặt phòng '+secret;
    const canaries=[booking,privateNote,shared,expense,secret];
    const safe=(data,items=canaries)=>{for(const token of items)assert.ok(!JSON.stringify(data).includes(token),'Unexpected private field in guide or export');};
    const cleanTitle='Ngắm bình minh bên hồ';
    await plan.add({title:cleanTitle,time:'06:00',placeId:'da-lat',sharedNote:shared},privateNote);
    await plan.add({title:sensitive,time:'08:00'});
    const revision=(await plan.read()).trip.revision;
    const prep=trip+'/preparation',details=prep+'?details=yes';
    await call(author,prep,{action:'save',version:(await call(author,details)).version,operationId:key(),baseRevision:revision,
      value:{kind:'booking',title:'Vé riêng',code:booking,contact:'',note:'',daysBefore:1,cancellation:null,zone:null}});
    assert.equal((await call(author,details)).items[0].code,booking);
    await call(author,trip+'/expenses',{operationId:key(),baseRevision:revision,visibility:'private',independentPrivate:true,
      category:'Ăn uống',currency:'VND',originalAmount:178943,note:expense,splitWith:[]});
    assert.equal((await call(author,trip+'/expenses?visibility=private')).items[0].note,expense);
    const allowed=await call(author,preview+'&cost=1');
    safe(allowed,canaries.slice(0,-1));
    assert.equal(allowed.costRange,undefined);
    await deny(reader,preview);
    await deny(reader,trip);
    let writes=0;
    p.on('request',r=>{if(r.method()==='POST' && new URL(r.url()).pathname===publish)writes++;});
    await p.goto(plan.path);
    const dialog=p.locator('dialog[open]').last();
    const open=async()=>{
      await p.locator('.tm-trip-share .tm-button').first().click();
      await button(dialog,'Xuất bản cẩm nang').click();
      await dialog.locator('textarea[name=tips]').waitFor();
    };
    await open();
    assert.equal(await dialog.locator('select[name=visibility]').inputValue(),'members');
    await button(dialog,'Hủy').click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(writes,0);
    await open();
    const review=dialog.locator('.tm-guide-private-review'),submit=button(dialog,'Đăng cho thành viên');
    await button(dialog,'Xem trước').click();
    await review.waitFor();
    assert.equal(await review.locator('input').isChecked(),false);
    assert.ok(await submit.isDisabled());
    await review.scrollIntoViewIfNeeded();
    await shot(p,'dalat-guides-warning-'+width);
    await review.locator('input').check();
    await dialog.locator('button[type=submit]:enabled').waitFor();
    await button(dialog,'Sửa nội dung').click();
    await dialog.locator('.tm-publish-allowlist summary').click();
    const omit=dialog.locator('.tm-publish-allowlist label').filter({hasText:sensitive});
    assert.match(await omit.innerText(),/Kiểm tra thông tin riêng/);
    await omit.locator('input').uncheck();
    await dialog.locator('[name=tips]').fill(tip);
    await button(dialog,'Xem trước').click();
    await review.waitFor();
    assert.equal(await review.locator('input').isChecked(),false);
    assert.ok(await submit.isDisabled());
    await button(dialog,'Sửa nội dung').click();
    await dialog.locator('[name=tips]').fill('Nên đi sớm.');
    await dialog.locator('[name=summary]').fill('Một vòng quanh hồ.');
    assert.equal(writes,0);
    await button(dialog,'Xem trước').click();
    await dialog.locator('button[type=submit]:enabled').waitFor();
    assert.equal(await review.count(),0);
    safe(await dialog.innerText());
    assert.ok((await dialog.innerText()).includes(cleanTitle));
    await shot(p,'dalat-guides-safe-'+width);
    const publication=posted(p,publish);
    await submit.click();
    const response=await publication;
    assert.equal(response.status(),200);
    safe(response.request().postDataJSON());
    const {id}=await response.json();
    await p.waitForURL('**/guides/'+id);
    assert.equal(writes,1);
    const path='/v1/guides/'+id;
    const guide=await call(reader,path);
    safe(guide);
    assert.equal(guide.costRange,undefined);
    assert.deepEqual(guide.itinerary.flatMap(d=>d.stops),[{title:cleanTitle,time:'06:00',placeId:'da-lat'}]);
    assert.equal((await q.request.get(path)).status(),404);
    await q.bringToFront();
    await q.goto('/guides/'+id);
    const report=q.getByRole('link',{name:'Báo cáo cẩm nang',exact:true});
    await report.waitFor();
    safe(await q.locator('body').innerText());
    await shot(q,'dalat-guides-reader-'+width);
    await report.click();
    const form=q.locator('form:has([name=targetId])');
    assert.equal(await form.locator('[name=type]').inputValue(),'guide');
    assert.equal(await form.locator('[name=targetId]').inputValue(),id);
    await form.locator('[name=reason]').fill('Dữ liệu giả lập để kiểm tra cẩm nang.');
    const outbound=posted(q,'/v1/account/reports');
    await button(form,'Gửi báo cáo').click();
    const reported=await outbound;
    assert.equal(reported.status(),200);
    const {ok,receipt}=await reported.json();
    assert.equal(ok,true);
    const input=reported.request().postDataJSON();
    safe(input);
    const {db,projectId}=getFirebaseAdmin();
    assert.equal(projectId,'demo-tripmate-foundation');
    const reports=await db.collection('beta2Reports').where('operationId','==',input.operationId).get();
    assert.equal(reports.size,1);
    assert.equal(reports.docs[0].get('status'),'requested');
    assert.equal(reports.docs[0].get('targetId'),id);
    if(receipt)assert.equal(reports.docs[0].id,receipt);
    const profile='/v1/profiles/'+guide.author.handle;
    await call(reader,profile);
    try{
      await call(reader,profile+'/block',{enabled:true},'PUT');
      await deny(reader,path);
      await deny(reader,path+'?version='+guide.version);
      await call(reader,'/v1/trips/copy',{guideId:id,version:guide.version,startDate:null,operationId:key()},'POST',404);
      const blocked=q.waitForResponse(r=>new URL(r.url()).pathname===path && r.request().method()==='GET');
      await q.goto('/guides/'+id);
      assert.equal((await blocked).status(),404);
      await q.locator('.tm-guide-story .tm-message[role=alert]').waitFor();
      assert.equal(await q.getByText(cleanTitle,{exact:true}).count(),0);
      await q.goto('/settings/privacy');
      const downloading=q.waitForEvent('download',{timeout:40000});
      await button(q,'Xuất dữ liệu cá nhân').click();
      const file=await downloading;
      try{
        const data=JSON.parse(await readFile(await file.path(),'utf8'));
        safe(data);
        assert.ok(data.profile?.length);
        assert.ok(data.blocks.some(row=>row.handle===guide.author.handle));
        assert.ok(Array.isArray(data.guides) && !data.guides.some(g=>g.id===id));
      }finally{await file.delete();}
    }finally{await call(reader,profile+'/block',{enabled:false},'PUT');}
    assert.equal((await call(reader,path)).id,id);
    await record({id:'A40',width,cancelWrites:0,guideWrites:writes,privateBooking:true,privateExpense:true,
      warningBeforePublish:true,excludedStops:1,checkedRecipient:true,guest:404,report:true,blockedCopy:404,checkedExport:true});
  });
}
