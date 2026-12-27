import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
const watchList='/v1/account/questions';
const followRoute='/community?feed=following&questions=1';
const feed='/v1/community?mode=for-you';
const create=(actor,body,purpose='question',visibility='public')=>call(actor,'/v1/community',{
  operationId:key(),kind:'status',body,purpose,visibility,placeIds:['hoi-an'],mediaIds:[],guideId:null});
export async function run({p,login,shot,record,wait}){
  const before=process.env.TRIPMATE_TM94_BEFORE==='on';
  const capture=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const me={tab:p,headers:{authorization:(await capture).headers().authorization}};
  const writer=await login(1),visitor=await login(2);
  const ask='Nên đi bộ ven sông hay thuê xe đạp lúc sáng sớm ở Hội An?';
  const reply='Mình chọn đi bộ để ghé chợ sớm.';
  const panel=p.locator('.tm-question-watch');
  const button=name=>p.getByRole('button',{name,exact:true});
  const page=()=>call(me,watchList);
  try{
    await p.setViewportSize({width:390,height:844});
    const {id}=await create(writer,ask);
    const path='/v1/posts/'+id;
    await p.goto(followRoute);
    await panel.getByText(/Mở một câu hỏi/).waitFor();await wait(400);
    if(before){
      await shot(p,'before-empty-questions');await p.goto('/posts/'+id);
    }else{
      await panel.getByRole('link',{name:ask}).waitFor();await wait(350);await shot(p,'questions');
      await panel.getByRole('link',{name:ask}).click();
      await p.waitForURL('**/posts/'+id);
    }
    await button('Theo dõi câu hỏi').click();await button('Bỏ theo dõi câu hỏi').waitFor();
    await call(visitor,path+'/comments',{operationId:key(),body:reply,placeIds:[]});
    await p.locator('.tm-watch-action a').click();await panel.getByText(reply,{exact:false}).waitFor();
    await shot(p,before?'before-reply':'reply');
    await panel.getByRole('link',{name:/Nên đi bộ/}).click();await p.waitForURL('**/posts/'+id+'*');
    await p.getByText(reply,{exact:true}).first().waitFor();
    await p.goBack();await panel.getByText(reply,{exact:false}).waitFor();
    const version=key();
    await call(me,path+'/hidden',{operationId:version,hidden:true},'PUT');
    await p.reload();await panel.locator('article').first().waitFor();await wait(300);
    const item=(await page()).items[0];
    const hidden={fields:Object.keys(item).sort(),showQuestion:(await panel.innerText()).includes(ask),showReply:(await panel.innerText()).includes(reply)};
    await record({id:'TM-013',hidden});
    await shot(p,before?'before-hidden':'hidden');
    if(!before)assert.deepEqual(hidden,{fields:['id','version'],showQuestion:false,showReply:false});
    await call(me,path+'/hidden',{operationId:key(),hidden:false,previous:version},'PUT');
    await p.reload();await panel.getByText(reply,{exact:false}).waitFor();
    await panel.getByRole('button',{name:'Bỏ theo dõi',exact:true}).click();
    await panel.getByText(/Mở một câu hỏi/).waitFor();
    assert.equal((await page()).items.length,0);
    await call(me,path+'/watch',{operationId:key(),enabled:true},'PUT');
    await call(writer,path,undefined,'DELETE');
    assert.deepEqual(Object.keys((await page()).items[0]).sort(),['id','version']);
    await p.reload();await panel.locator('.tm-watch-unavailable').waitFor();
    assert.ok(!(await panel.innerText()).includes(ask));
    await record({id:'TM-013',openReply:true,unwatch:true,withdrawn:true});
    if(!before){
      await panel.getByRole('button',{name:'Bỏ theo dõi (1)',exact:true}).click();
      await panel.getByText(/Mở một câu hỏi/).waitFor();
      assert.equal((await page()).items.length,0);
    }
    await authorMix({me,writer,visitor,p,login,shot,record,before,wait});
  }catch(e){await shot(p,'failure');throw e}
}
async function authorMix({me,writer,visitor,p,login,shot,record,before,wait}){
  const unique=items=>new Set(items.map(item=>item.author.handle)).size;
  const next=await login(5);
  const sample=async (actor,name)=>{
    const {items}=await call(actor,feed);
    const row={id:'TM-008',name,count:items.length,authors:unique(items),firstThree:unique(items.slice(0,3)),own:items.filter(item=>item.canDelete).length};
    await record(row);
    return row;
  };
  const fresh=await sample(next,'new');
  assert.ok(fresh.authors>1);
  for(const actor of [writer,visitor,me]){
    const profile=(await call(actor,'/v1/account')).profile;
    await call(next,'/v1/profiles/'+profile.handle+'/follow',{enabled:true},'PUT');
  }
  const active=await sample(next,'following-three');assert.ok(active.authors>1);
  const question=before?null:await create(writer,'Ở Hội An có nên chèo thuyền lúc hoàng hôn không?');
  for(let i=1;i<=4;i++)await create(me,'Lối nhỏ ven sông vào buổi sáng '+i+' ở Hội An có gì hay?');
  const mixed=await sample(me,'own-newest');
  if(!before)assert.ok(mixed.firstThree>1);
  await p.goto('/community');await p.locator('.tm-post-body').first().waitFor();await wait(400);
  await shot(p,before?'before-mixed':'mixed');
  if(!before){
    for(let i=0;i<18;i++)await create(me,'Ở khu phố cổ, bạn thường ghé quán nào sau khi đi bộ? Lần '+(i+1));
    const firstPage=await sample(me,'full-page-own');
    assert.equal(firstPage.own,20);
    await p.reload();
    await p.locator('.tm-feed-entry .tm-post-identity a[href="/u/demo-viewer"], .tm-feed-entry .tm-post-identity a[href="/u/demo-companion"]').first().waitFor({timeout:5000});
    const authors=await p.locator('.tm-feed-entry .tm-post-identity').evaluateAll(ns=>ns.map(n=>n.querySelector('a[href^="/u/"]')?.getAttribute('href')));
    assert.ok(authors[0]!==authors[1] && authors[1]);
    const ids=await p.locator('.tm-feed-entry [data-feed-id]').evaluateAll(ns=>ns.map(n=>n.dataset.feedId));
    assert.equal(new Set(ids).size,ids.length);
    await record({id:'TM-008',firstPageOnlySelf:true,visibleAuthors:new Set(authors.slice(0,3)).size,unique:ids.length});
    // The empty Following tab must also get past a full page of our own posts.
    const [second]=await Promise.all([
      p.waitForResponse(r=>r.url().includes(feed+'&cursor=') && r.request().method()==='GET'),
      p.goto('/community?feed=following'),
    ]);
    assert.equal(second.status(),200);
    const candidates=(await second.json()).items.filter(post=>!post.canDelete && !post.groupId && post.visibility==='public');
    assert.ok(candidates.length);
    const cards=p.locator('.tm-discover-authors article');
    await cards.first().waitFor();
    const handles=await cards.locator('a[href^="/u/"]').evaluateAll(links=>links.map(link=>link.pathname.slice(3)));
    assert.ok(handles.length>0 && handles.length<=3);
    assert.equal(new Set(handles).size,handles.length);
    for(const [index,handle] of handles.entries()){
      const card=cards.nth(index);
      const href=await card.locator('a[href^="/posts/"]').getAttribute('href');
      assert.ok(candidates.some(post=>post.author.handle===handle && href==='/posts/'+post.id));
      assert.ok(await card.getByRole('button',{name:'Theo dõi @'+handle,exact:true}).isEnabled());
    }
    await wait(350);await shot(p,'following-next-page');
    await record({id:'TM-012',firstPageOnlySelf:true,publicAuthorsOnSecondPage:handles.length});
    let extraReads=0;
    const onRead=r=>{if(r.url().includes(feed) && r.method()==='GET')extraReads++};
    p.on('request',onRead);
    try{
      await p.getByRole('button',{name:'Câu hỏi đang theo dõi',exact:true}).click();
      await p.locator('.tm-question-suggestions a[href="/posts/'+question.id+'"]').waitFor();
      await wait(350);await shot(p,'questions-next-page');
      assert.equal(extraReads,0);
      await record({id:'TM-013',questionOnSecondPage:true,extraFeedReads:extraReads});
    }finally{p.off('request',onRead)}
    await p.goto('/community');
  }
  for(const actor of [writer,visitor]){
    const profile=(await call(actor,'/v1/account')).profile;
    await call(me,'/v1/profiles/'+profile.handle+'/block',{enabled:true},'PUT');
  }
  const sparse=await sample(me,'own-only');
  assert.equal(sparse.count,sparse.own);
  await p.reload();await p.locator('.tm-post-body').first().waitFor();await wait(400);
  const hint=p.locator('.tm-sparse-feed');
  await record({id:'TM-008',ownHint:await hint.isVisible()});
  if(!before)await hint.getByRole('button',{name:'Hỏi kinh nghiệm du lịch',exact:true}).waitFor();
  await shot(p,before?'before-sparse':'sparse');
}
