import assert from 'node:assert/strict';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,shot,login,report,stage}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const me={tab:p,headers:{authorization:(await auth).headers().authorization}},writer=await login(1),local=await login(2);
  const ask=async(body,purpose='question',visibility='public')=>(await call(writer,'/v1/community',{operationId:key(),
    kind:'status',body,purpose,visibility,placeIds:['hoi-an'],mediaIds:[],guideId:null})).id;
  if(stage==='compare'){
    const {id}=await call(writer,'/v1/community',{operationId:key(),kind:'status',purpose:'question',visibility:'public',
      body:'Nên dành buổi sáng để tham quan hay đi bộ?',placeIds:['hoa-lo','da-lat','hoi-an'],mediaIds:[],guideId:null});
    await p.setViewportSize({width:320,height:700});
    await p.goto('/posts/'+id);
    const sheet=p.locator('.tm-question-compare');
    await sheet.locator('summary').click();
    await sheet.getByText('50.000 ₫',{exact:true}).waitFor();
    await sheet.getByText('Chưa rõ giá',{exact:true}).waitFor();
    assert.match(await sheet.innerText(),/22\/12\/2026/);
    assert.equal(await sheet.locator('section').count(),2);
    for(const width of [320,390]){
      await p.setViewportSize({width,height:700});
      for(const term of ['Giờ mở cửa','Giá vé']){
        const y=await sheet.getByText(term,{exact:true}).evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
        assert.equal(y.length,2);assert(Math.abs(y[0]-y[1])<1);
      }
      await shot(width===320?'small':'phone');
    }
    const second=sheet.locator('select').last();
    assert(await second.locator('option[value=hoa-lo]').isDisabled());
    await second.selectOption('hoi-an');
    await sheet.getByRole('link',{name:/Phố cổ Hội An/}).waitFor();
    assert.equal(await sheet.getByRole('link',{name:/Hồ Xuân Hương/}).count(),0);
    await p.setViewportSize({width:1440,height:900});await shot('wide');
    const response=await writer.tab.request.delete('/v1/posts/'+id,{headers:writer.headers});
    assert.equal(response.status(),200);
    await p.reload();await p.getByRole('alert').first().waitFor();
    assert.equal(await sheet.count(),0);
    report.compare={switch:true,withdrawn:true,source:true,missing:true};
    assert(report.screens.every(s=>!s.overflow));return;
  }
  const question='Nên đi bộ ven sông hay thuê xe đạp lúc sáng sớm ở Hội An?';
  const id=await ask(question),url='/v1/posts/'+id;
  const watch=(id,enabled=true,expected=200,previous)=>call(me,'/v1/posts/'+id+'/watch',{enabled,operationId:key(),previous},'PUT',expected);
  const list='/v1/account/questions',mine=()=>call(me,list);
  await watch(await ask('Cảnh buổi sáng.','review'),true,404);
  await watch(await ask('Hỏi riêng','question','private'),true,404);
  await p.setViewportSize({width:390,height:844});await p.goto('/posts/'+id);
  const button=name=>p.getByRole('button',{name,exact:true});
  await button('Theo dõi câu hỏi').click();await button('Bỏ theo dõi câu hỏi').waitFor();
  await shot('watch');
  const second=await login(0),resource=url+'/watch';
  const before=await call(second,resource);
  assert(before.enabled);
  const off={enabled:false,operationId:key(),previous:before.version};
  await call(second,resource,off,'PUT');
  const on={enabled:true,operationId:key()};
  await call(second,resource,on,'PUT');await call(second,resource,on,'PUT');
  const late=await call(me,resource,off,'PUT');
  assert.equal(late.version,on.operationId);
  await call(me,resource,{...off,operationId:key()},'PUT',409);
  await call(me,resource,{...off,operationId:on.operationId},'PUT',409);
  const failed=p.waitForResponse(r=>r.url().endsWith(resource)&&r.request().method()==='PUT');
  await button('Bỏ theo dõi câu hỏi').click();assert.equal((await failed).status(),409);
  await p.reload();await button('Bỏ theo dõi câu hỏi').waitFor();
  report.concurrent={stale:409,changedIntent:409,lateReplay:'preserved'};

  const exp='/v1/account/export?group=watchedQuestions';
  const state=(await call(me,exp)).items;assert.equal(state.length,1);
  assert.deepEqual(Object.keys(state[0]).sort(),['id','since']);assert.equal((await call(writer,exp)).items.length,0);
  const reply='Mình thích đi bộ để ghé chợ sớm.',answer={operationId:key(),body:reply,placeIds:[]};
  await call(local,url+'/comments',answer);await call(local,url+'/comments',answer);
  await p.locator('.tm-watch-action a').click();
  const panel=p.locator('.tm-question-watch');
  await panel.getByText(reply,{exact:false}).waitFor();await shot('reply');
  assert.equal((await mine()).items.length,1);
  assert.equal((await call(writer,list)).items.length,0);
  const block=async actor=>call(me,'/v1/profiles/'+(await call(actor,'/v1/account')).profile.handle+'/block',{enabled:true},'PUT');
  await block(local);
  assert.equal((await mine()).items[0].reply,undefined);
  await p.reload();await panel.getByText(question).waitFor();assert(!(await panel.innerText()).includes(reply));
  const ids=[];
  for(let i=0;i<9;i++){const next=await ask('Gợi ý số '+(i+1)+' ở Hội An?');await watch(next);ids.push(next)}
  const page=await mine();
  assert.equal(page.items.length,8);
  const last=(await call(me,list+'?cursor='+page.nextCursor)).items;
  assert.equal(last.length,2);assert(last.some(item=>item.question.body===question));
  await call(writer,'/v1/posts/'+ids[8],undefined,'DELETE');
  assert.deepEqual(Object.keys((await mine()).items[0]).sort(),['id','version']);
  await block(writer);
  assert((await mine()).items.every(item=>Object.keys(item).sort().join(',')==='id,version'));
  await watch(id,true,404);
  await p.reload();await panel.locator('article').first().waitFor();
  assert(!(await panel.innerText()).includes('Hội An'));await shot('revoked');
  await panel.getByRole('button',{name:'Bỏ theo dõi (8)'}).click();
  await panel.getByRole('button',{name:'Bỏ theo dõi (2)'}).waitFor();
  await watch(id,false,200,on.operationId);
  assert.equal((await call(me,exp)).items.length,1);
  report.watch={repeated:1,newer:9,first:page.items.length,last:last.length,hiddenReply:true,hiddenQuestion:true,stopAfterRevocation:true};
  assert(report.screens.every(s=>s.overflow===0));
}
