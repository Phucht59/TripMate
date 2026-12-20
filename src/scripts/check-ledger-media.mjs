import assert from 'node:assert/strict';
import {changeVisibility} from './page-transition.mjs';
import {selectLargePhotos} from './check-upload-ui.mjs';

export async function ledgerMedia({a,b,trip,key,api,db}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const path=trip+'/expenses';
  const initial=await b.call(path,{operationId:key(),baseRevision:(await b.call(trip)).trip.revision,
    category:'Ăn uống',currency:'VND',originalAmount:90000,note:'Cao lầu',visibility:'shared',splitWith:[]});
  const pages=[a.page,b.page];
  const save=p=>p.locator('dialog .tm-dialog-footer .tm-primary');
  for(const p of pages){
    await p.goto('/'+path);
    const menu=p.locator('.tm-expense-row-menu').first();
    await menu.locator('summary').click();
    if(p===b.page && process.argv.includes('--delete-race')){
      await menu.locator('button.tm-danger-action').click();
      await p.locator('dialog .tm-destructive').waitFor();
      continue;
    }
    await menu.locator('button').first().click();
    await p.locator('dialog summary').click();
  }
  if(!process.argv.includes('--delete-race'))await b.page.locator('dialog [name=note]').fill('Cao lầu và trà');
  await a.page.locator('dialog [name=vnd-display]').fill('125000');
  await save(a.page).click();
  await a.page.locator('dialog').waitFor({state:'hidden'});
  if(process.argv.includes('--delete-race')){
    const page=b.page;
    const prior=process.argv.includes('--prior');
    const dialog=page.locator('dialog[open]');
    const foreground=process.argv.includes('--foreground');
    const attempts=[];
    page.on('request',r=>{if(r.method()==='DELETE')attempts.push(r.postDataJSON())});
    if(!foreground){
      await changeVisibility(page,true);
      const check=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/'+trip);
      await changeVisibility(page,false);
      await check;
      await dialog.waitFor();
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    }
    const snapshot=async name=>page.screenshot({path:'.local/launch/v4-delete-'+name+'.png',animations:'disabled'});
    const total=async()=> (await a.call(path+'/overview')).sharedActual;
    assert.deepEqual(await total(),{VND:125000});
    console.log('stale amount visible',await dialog.getByText(/90[.,]000/).count());
    if(prior)await snapshot('before');
    if(prior||foreground){
      const deleted=page.waitForResponse(r=>r.request().method()==='DELETE');
      await dialog.locator('.tm-destructive').click();
      const response=await deleted;
      console.log('delete status',response.status(),'revision',response.request().postDataJSON().baseRevision,'total',(await total()).VND??0);
      if(prior)return;
      assert.equal(response.status(),409);
    }
    assert.deepEqual(await total(),{VND:125000});
    await dialog.getByRole('button',{name:'Xem lại khoản chi'}).waitFor();
    assert.equal(attempts.length,foreground?1:0);
    if(!foreground)await snapshot('blocked');
    await dialog.getByRole('button',{name:'Xem lại khoản chi'}).click();
    await page.locator('.tm-expense-row').getByText(/125[.,]000/).waitFor();
    const menu=page.locator('.tm-expense-row-menu').first();
    await menu.locator('summary').click();
    await menu.locator('button.tm-danger-action').click();
    await dialog.locator('strong').filter({hasText:/125[.,]000/}).waitFor();
    if(!foreground)await snapshot('after');
    await dialog.locator('.tm-destructive').click();
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(await total(),{});
    console.log('PASS stale delete refused and separate confirmation required');
    return;
  }
  await save(b.page).click();
  const compare=b.page.locator('.tm-expense-conflict');
  await compare.getByText(/125[.,]000/).waitFor();
  const read=async()=> (await a.call(path+'/'+initial.id+'?visibility=shared')).expense;
  const saved=await read();
  assert.equal(saved.note,'Cao lầu');
  assert.equal(saved.originalAmount,125000);
  await compare.getByRole('button',{name:'Cập nhật bản nháp'}).click();
  assert.deepEqual(await read(),saved);
  await save(b.page).click();
  await b.page.locator('dialog').waitFor({state:'hidden'});
  assert.deepEqual(await read(),{...saved,version:3,note:'Cao lầu và trà'});
  assert.deepEqual((await a.call(path+'/overview')).sharedActual,{VND:125000});
  console.log('PASS concurrent edit, separate confirmation and total');

  const page=b.page;
  await page.goto('/community');
  const storage=new Map(),byIndex=[],intents=[],posts=[];
  const original=globalThis.fetch;
  process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
  process.env.TRIPMATE_MEDIA_SUPABASE_KEY='fixture';
  delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
  globalThis.fetch=async(input,options)=>{
    const url=new URL(String(input));
    if(url.hostname!=='storage.example.test')return original(input,options);
    if(options.method==='POST')return Response.json({url:'/object/upload/sign/test?token=synthetic'});
    const file=storage.get(url.pathname.split('/').pop());
    return file?new Response(file,{headers:{'content-type':'image/webp'}}):new Response(null,{status:404});
  };
  let fail=true,failed=0,postId;
  try{
    await page.route('https://storage.example.test/**',async route=>{
      const req=route.request();
      const file=new URL(req.url()).pathname.split('/').pop();
      assert.equal(req.method(),'PUT');
      assert(!storage.has(file));
      const headers={'access-control-allow-origin':'*'};
      if(fail && file===byIndex[2]+'.webp'){
        failed++;
        return route.fulfill({status:503,headers,body:''});
      }
      const bytes=req.postDataBuffer();
      assert(bytes?.length && !bytes.includes(Buffer.from('GPS-TEST-SENTINEL')));
      storage.set(file,bytes);
      await route.fulfill({status:200,headers,body:''});
    });
    const intercept=async route=>{
      const req=route.request(),url=new URL(req.url());
      if(req.method()!=='POST')return route.fallback();
      const result=await api.request(url.pathname,{method:'POST',headers:req.headers(),body:req.postData()});
      const json=await result.json();
      assert.equal(result.status,200,json.code);
      if(url.pathname.endsWith('upload-intent')){
        const {index}=req.postDataJSON();
        byIndex[index]=json.id;
        intents.push(index);
      }else{
        posts.push(req.postDataJSON());
        if(posts.length===1){postId=json.id;return route.abort();}
        assert.equal(json.id,postId);
      }
      await route.fulfill({json});
    };
    await page.route('**/v1/media/upload-intent',intercept);
    await page.route('**/v1/community',intercept);
    const button=name=>page.getByRole('button',{name,exact:true});
    await button('Chia sẻ ảnh').click();
    await page.locator('.tm-composer-author summary').click();
    await button('Chỉ mình tôi').click();
    await selectLargePhotos(page);
    await page.locator('.tm-roll img').nth(4).waitFor();
    await button('Đăng bài').click();
    const retry=page.locator('.tm-outbox').getByRole('button',{name:'Thử lại'});
    await retry.waitFor();
    assert.equal(failed,2);
    assert.equal(posts.length,0);
    const before=intents.length,done=new Set(storage.keys());
    fail=false;
    const aborted=page.waitForEvent('requestfailed',r=>r.url().endsWith('/v1/community'));
    await retry.click();
    await aborted;
    await retry.waitFor();
    assert.deepEqual(intents.slice(before).sort(),[0,1,2,3,4].filter(i=>!done.has(byIndex[i]+'.webp')));
    const count=intents.length;
    await page.reload();
    await page.locator('.tm-outbox').getByRole('button',{name:'Tiếp tục'}).click();
    await page.locator('.tm-outbox a').waitFor();
    assert.equal(intents.length,count);
    assert.deepEqual(posts,[posts[0],posts[0]]);
    assert.equal(storage.size,5);
    const detail=await b.call('posts/'+postId);
    assert.equal(detail.visibility,'private');
    assert.deepEqual(detail.mediaIds,byIndex);
    await a.call('posts/'+postId,undefined,'GET',404);
    assert.equal((await db.collection('beta2Posts').where('uid','==',b.uid).get()).docs.filter(d=>d.data().kind==='photo').length,1);
    console.log('PASS five private photos, metadata stripped, intents',count,'confirmed before retry',done.size,'one post after reload');
  }finally{globalThis.fetch=original;}
}

export async function settlementRace({a,b,trip,key,db}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const prior=process.argv.includes('--prior');
  const path=trip+'/expenses';
  const payments=db.collection('beta2Trips/'+trip.split('/')[1]+'/settlements');
  const button=(page,name)=>page.getByRole('button',{name,exact:true});
  const dialog=b.page.locator('dialog[open]');
  const mark='Đánh dấu đã tất toán',confirm='Xác nhận đã chuyển';
  const writes=[];
  b.page.on('request',r=>{if(r.url().endsWith('/settlements'))writes.push(r.postDataJSON())});
  if(process.argv.includes('--expense-denial')){
    const page=b.page;
    const removal=process.argv.includes('--remove-expense');
    const editing=process.argv.includes('--edit-expense');
    const entry=await b.call(path,{operationId:key(),baseRevision:(await b.call(trip)).trip.revision,
      category:'Ăn uống',currency:'VND',originalAmount:90000,note:'Cao lầu',visibility:'shared',splitWith:[]});
    const gate=Promise.withResolvers();
    let delayed=false;
    await page.route('**/assets/firestore-*.js',async route=>{
      delayed=true;
      await gate.promise;
      await route.continue().catch(()=>{});
    });
    try{
      await page.setViewportSize({width:390,height:844});
      await page.goto('/'+path,{waitUntil:'domcontentloaded'});
      const row=page.locator('.tm-expense-row').filter({hasText:'Cao lầu'});
      await row.waitFor();
      if(removal||editing){
        const menu=row.locator('.tm-expense-row-menu');
        await menu.locator('summary').click();
        await menu.locator(removal?'button.tm-danger-action':'button:not(.tm-danger-action)').first().click();
      }else await button(page,'Ghi nhanh chi phí').click();
      if(!removal)await dialog.locator('[name=vnd-display]').fill('125000');
      const action=dialog.locator(removal?'.tm-destructive':'.tm-dialog-footer .tm-primary');
      await action.waitFor();
      await page.waitForTimeout(350);
      assert(delayed);
      await a.call(trip+'/members/'+b.uid,{role:'VIEWER'},'PUT');
      const method=removal?'DELETE':'POST';
      const target='/v1/'+path+(removal?'/'+entry.id:'');
      let attempts=0;
      page.on('request',r=>{if(r.method()===method&&new URL(r.url()).pathname===target)attempts++});
      const response=page.waitForResponse(r=>r.request().method()===method&&new URL(r.url()).pathname===target);
      await action.click();
      assert.equal((await response).status(),403);
      if(prior){
        await dialog.locator('[role=alert]').first().waitFor();
        assert(await row.isVisible());
      }else{
        await page.getByText('Chi phí không khả dụng trong chế độ Chỉ xem.').waitFor();
        assert.equal(await dialog.count(),0);
        assert.equal(await page.locator('.tm-expense-row,.tm-balance').count(),0);
      }
      if(editing)await page.screenshot({path:'.local/launch/v4-expense-denial-'+(prior?'before':'after')+'.png'});
      assert.equal(attempts,1);
      assert.deepEqual((await a.call(path+'/overview')).sharedActual,{VND:90000});
      console.log('PASS delayed grant',removal?'remove':editing?'edit':'new',prior?'prior exposed':'viewer only');
    }finally{gate.resolve()}
    return;
  }
  if(process.argv.includes('--grant-delay')){
    const budget=process.argv.includes('--budget');
    if(budget)await a.call(trip+'/members/'+b.uid,{role:'EDITOR'},'PUT');
    const action=budget?'Lưu ngân sách':confirm;
    await a.call(path,{operationId:key(),baseRevision:(await a.call(trip)).trip.revision,
      category:'Ăn uống',currency:'VND',originalAmount:90000,note:'Cao lầu',visibility:'shared',
      payerUid:a.uid,splitWith:[a.uid,b.uid]});
    const gate=Promise.withResolvers();
    let delayed=false;
    await b.page.route('**/assets/firestore-*.js',async route=>{
      delayed=true;
      await gate.promise;
      await route.continue().catch(()=>{});
    });
    try{
      await b.page.goto('/'+path,{waitUntil:'domcontentloaded'});
      await button(b.page,budget?'Đặt ngân sách':mark).click();
      if(budget)await dialog.locator('[name=amount]').fill('200000');
      await button(b.page,action).waitFor();
      assert(delayed);
      await a.call(trip+'/members/'+b.uid,{role:'VIEWER'},'PUT');
      const response=b.page.waitForResponse(r=>r.url().endsWith(budget?'/budget':'/settlements'));
      await button(b.page,action).click();
      assert.equal((await response).status(),403);
      if(prior){
        await dialog.locator('[role=alert]').waitFor();
        assert(await b.page.getByText('Cao lầu',{exact:true}).first().isVisible());
        assert(await button(b.page,action).isEnabled());
      }else{
        await b.page.getByText('Chi phí không khả dụng trong chế độ Chỉ xem.').waitFor();
        assert.equal(await dialog.count(),0);
        assert.equal(await b.page.locator('.tm-expense-row,.tm-balance').count(),0);
      }
      assert.equal(writes.length,budget?0:1);
      if(budget)assert.equal((await a.call(path+'/overview')).budget,null);
      assert.equal((await payments.get()).size,0);
      console.log('PASS',budget?'budget':'settlement','403 delayed signal',prior?'prior retained':'current removed');
    }finally{gate.resolve()}
    return;
  }
  for(const background of [false,true]){
    await a.call(path,{operationId:key(),baseRevision:(await a.call(trip)).trip.revision,
      category:'Ăn uống',currency:'VND',originalAmount:90000,note:'Cao lầu',visibility:'shared',
      payerUid:a.uid,splitWith:[a.uid,b.uid]});
    for(const page of [a.page,b.page]){
      await page.goto('/'+path);
      await button(page,mark).click();
      await button(page,confirm).waitFor();
    }
    if(background)await changeVisibility(b.page,true);
    await button(a.page,confirm).click();
    await a.page.getByText('Không còn khoản cần chuyển.').waitFor();
    if(background){
      await changeVisibility(b.page,false);
      await b.page.getByText('Không còn khoản cần chuyển.').waitFor();
      if(prior)await button(b.page,confirm).waitFor({timeout:2500});
      else await dialog.waitFor({state:'hidden'});
      assert.equal(await button(b.page,confirm).count(),Number(prior));
    }else{
      const response=b.page.waitForResponse(r=>r.url().endsWith('/settlements'));
      await button(b.page,confirm).click();
      assert.equal((await response).status(),409);
      await dialog.locator('[role=alert]').waitFor();
      if(prior)assert.equal(await button(b.page,confirm).isEnabled(),true);
      else{
        assert.equal(await button(b.page,confirm).count(),0);
        await button(b.page,'Cập nhật số dư').click();
        await b.page.getByText('Không còn khoản cần chuyển.').waitFor();
        await dialog.waitFor({state:'hidden'});
      }
    }
    assert.equal(writes.length,1);
    assert.equal((await payments.get()).size,background?2:1);
    assert.deepEqual((await b.call(path+'/overview')).split,[]);
    console.log('PASS settlement',background?'resume':'409',prior?'prior':'current','one payment');
  }
}
