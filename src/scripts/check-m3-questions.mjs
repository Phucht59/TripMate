import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyQuestions({p,f,c,out,login,wait,go,data}){
  const {db}=getFirebaseAdmin(),capture=process.argv.includes('--capture');
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const btn=(name,view=p)=>view.getByRole('button',{name,exact:true}).first();
  const snaps=async prefix=>{
    for(const width of [1440,1280,768,390,350]){
      await p.setViewportSize({width,height:width>1000?900:844});await p.emulateMedia({colorScheme:width===390?'dark':'light'});if(!capture && width===768 && await btn('Ẩn bản đồ',dialog).count())await btn('Ẩn bản đồ',dialog).click();await wait(450);
      await p.screenshot({path:out+prefix+'-'+width+'.png'});
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      data.metrics.push({width,overflow});assert(overflow<2);
    }
  };
  const watching=p.waitForRequest(r=>r.url().endsWith('/v1/account')&&!!r.headers().authorization);
  await go('/profile');
  const owner={authorization:(await watching).headers().authorization};
  const B=await login(1),C=await login(3);
  const call=async(path,body,headers=owner,code=200)=>{
    const r=await p.request.fetch(path,{method:body?'POST':'GET',data:body,headers});
    assert.equal(r.status(),code,path+' got '+r.status());return r.json();
  };
  const q=await call('/v1/community',{operationId:key(),purpose:'question',kind:'status',location:'Đà Lạt',visibility:'public',placeIds:[],mediaIds:[],guideId:null,
    body:'Sáng sớm ở Đà Lạt, nên đi dạo ở đâu? Sau đó nhóm mình ra miền Trung.'});
  const path='/posts/'+q.id,root='/v1'+path,comments=root+'/comments',tips=root+'/recommendations';
  const suggest=(headers,body,placeIds)=>call(comments,{operationId:key(),body,placeIds},headers);
  const first=await suggest(B.headers,'Mình đạp xe bên hồ lúc trời còn mát.',['da-lat']);
  const second=await suggest(B.headers,'Có thể đi bộ một vòng rồi ăn sáng.',['da-lat']);
  const third=await suggest(C.headers,'Mình cũng chọn hồ. Ra miền Trung bạn thử đi Hội An buổi chiều nhé.',['da-lat','hoi-an']);
  await go(path);await p.locator('.tm-reply').nth(2).waitFor();
  if(capture){await snaps('first');return;}
  const dialog=p.locator('dialog.tm-question-sheet');
  const open=async()=>{await btn('Xem các nơi được gợi ý').click();await dialog.locator('[data-place=da-lat]').waitFor()};
  const action=async(fn,code=200)=>{
    const response=p.waitForResponse(r=>r.url().endsWith(tips)&&r.request().method()==='POST');
    await fn();const result=await response;assert.equal(result.status(),code);await wait(420);
    return result.request().postDataJSON();
  };
  const lake=dialog.locator('[data-place=da-lat]'),town=dialog.locator('[data-place=hoi-an]');
  await open();await snaps('after');
  assert.equal(await dialog.locator('article').count(),2);
  await lake.getByText('2 người gợi ý',{exact:false}).waitFor();
  await town.getByText('1 người gợi ý',{exact:false}).waitFor();
  const feedback=async()=> (await call(tips)).items.flatMap(r=>r.feedback).find(v=>v.placeId==='da-lat');
  const vote=await action(()=>btn('Hữu ích · 0',lake).click());
  await call(tips,vote);assert.equal((await feedback()).useful,1);
  await action(()=>btn('Hữu ích · 1',lake).click());
  await call(tips,vote);assert.equal((await feedback()).useful,0);
  await btn('Xem bản đồ',dialog).click();await dialog.locator('.tm-atlas').waitFor();await wait(600);
  const pager=dialog.locator('.tm-pin-pager');const bounds=await pager.boundingBox();assert(bounds.width>bounds.height);
  await btn('Điểm tiếp theo',dialog).click();await wait(240);assert.equal(await town.getAttribute('data-selected'),'true');
  await p.screenshot({path:out+'map.png'});await btn('Ẩn bản đồ',dialog).click();
  const check=async place=>place.getByRole('checkbox').check();
  await check(lake);await check(town);
  const actor=db.doc('beta2Accounts/beta2-demo-owner');
  const saved=actor.collection('saved');
  await saved.doc('hoi-an').delete();
  await saved.doc('da-lat').set({kind:'place',id:'da-lat',collectionId:'existing'});
  await actor.collection('collections').doc('existing').set({name:'Của tôi'});
  const batch=await action(()=>btn('Lưu riêng · 2',dialog).click());
  await call(tips,batch);
  assert.equal((await saved.doc('da-lat').get()).data().collectionId,'existing');
  assert.deepEqual((await saved.doc('hoi-an').get()).data(),{kind:'place',id:'hoi-an',collectionId:'default'});
  const remove=commentId=>({action:'withdraw',operationId:key(),commentId});
  await call(tips,remove(third.id),B.headers,404);
  await check(lake);await check(town);
  const withdrawn=remove(third.id);await call(tips,withdrawn,C.headers);await call(tips,withdrawn,C.headers);
  await saved.doc('hoi-an').delete();await saved.doc('da-lat').delete();
  await action(()=>btn('Lưu riêng · 2',dialog).click(),404);
  await dialog.getByRole('alert').waitFor();
  await p.locator('[data-reply-id=\"'+third.id+'\"]').waitFor({state:'detached'});
  await p.screenshot({path:out+'withdrawn.png'});
  assert(!(await saved.doc('da-lat').get()).exists);assert(!(await saved.doc('hoi-an').get()).exists);
  await btn('Tải lại',dialog).click();await lake.getByText('1 người gợi ý',{exact:false}).waitFor();
  assert.equal(await town.count(),0);
  const block=actor.collection('blocks').doc('beta2-demo-companion');
  await block.set({createdAt:Date.now()});assert.equal((await call(tips)).items.length,0);
  await call(tips,{...vote,commentId:first.id,operationId:key()},owner,404);
  await block.delete();
  const source=db.doc('beta2Posts/'+q.id);
  await source.collection('comments').doc(second.id).update({withdrawn:true});
  assert.equal((await call(tips)).items.length,1);assert.equal((await call(comments)).items.length,1);
  await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  const extra=await suggest(C.headers,'Nhớ ghé bán đảo Sơn Trà nhé.',['son-tra']);
  await open();await btn('Thêm vào chuyến',dialog.locator('[data-place=son-tra]')).click();
  const select=p.locator('dialog[open] select').last();await select.selectOption(f.tripId);
  const apply=p.waitForResponse(r=>r.request().method()==='POST' && r.url().includes(f.tripId+'/apply'));
  await btn('Lưu vào ý tưởng').click();const applied=await apply;assert.equal(applied.status(),200);
  const req=applied.request().postDataJSON();assert.equal(req.placeOrigin.commentId,extra.id);
  assert(!req.fields.time && !req.fields.date && !req.fields.dayIndex);
  assert(!JSON.stringify(req).includes('Nhớ ghé'));
  const plan=await call('/v1/trips/'+f.tripId);assert(plan.activities.some(r=>r.placeId==='son-tra'&&!r.date&&!r.time));
  await B.tab.goto(path);await btn('Xóa bình luận',B.tab.locator('[data-reply-id="'+first.id+'"]')).click();
  const deletion=B.tab.waitForResponse(r=>r.url().endsWith(tips)&&r.request().method()==='POST');
  await btn('Xác nhận xóa',B.tab).click();assert.equal((await deletion).status(),200);
  assert.equal((await call(tips)).items.length,1);
  await source.update({visibility:'private'});
  await call(tips,undefined,B.headers,404);
  await call(tips,{...vote,operationId:key(),placeId:'son-tra',commentId:extra.id},B.headers,404);
  c.questions={independent:[2,1],voteReplay:true,batchPreservesCollection:true,withdrawnBatch:404,atomic:true,blockedExcluded:true,withdrawnCommentExcluded:true,idea:'son-tra',authorRemoval:true,privateSource:404};
}
