import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {key,newPlan,ownerOf} from './trip-fixture.mjs';

function localOnly(p,baseURL){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert(usesFirebaseEmulators());
}
const button=(node,name)=>node.getByRole('button',{name,exact:true});
const reply=(p,path,method)=>p.waitForResponse(r=>new URL(r.url()).pathname===path && r.request().method()===method && r.status()===200);
const fit=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

export async function checkLearning({p,baseURL,record,shot},width){
  localOnly(p,baseURL);
  const owner=await ownerOf(p);
  const {db,projectId}=getFirebaseAdmin();
  assert.equal(projectId,'demo-tripmate-foundation');
  const {profile}=await call(owner,'/v1/account');
  const uid=(await db.doc('beta2Profiles/'+profile.handle).get()).get('uid');
  assert(uid);
  const ref=db.doc('beta2Accounts/'+uid+'/settings/discovery');
  const path='/v1/account/discovery';
  const read=()=>call(owner,path);
  const original=await read();
  const update=async state=>call(owner,path,{...state,version:(await read()).version,operationId:key()},'PUT');
  const stream=()=>reply(p,'/v1/discovery','GET').then(async r=>{
    const session=new URL(r.url()).searchParams.get('session');
    const feed=await r.json();
    return {...feed,sessionVersion:Number(session?.split('_').at(-1))};
  });
  const panel=p.locator('.tm-filter-sheet[open]');
  const actions=p.locator('dialog[open] .tm-disc-actions');
  const snapshot=async()=>{
    const data=(await ref.get()).data();
    assert.equal(data.personalized,false);
    assert(!data.adaptive && !data.learning?.length && !data.discExpiry);
    assert.deepEqual(await call(owner,path+'/interests'),{recent:[],saved:[]});
  };
  // Seeding just this emulator account makes the opt-out a genuine change.
  await update({personalized:true,prefer:['Cà phê'],hidden:[],less:[],authors:[],dismissed:[]});
  try{
    await p.bringToFront();
    await p.goto('/explore');
    const search=p.locator('.tm-explore-search input[type=search]').first();
    await search.waitFor();
    if(await search.inputValue())await search.fill('');
    await p.locator('[data-display] .tm-disc-options').first().waitFor();
    await button(p,'Xem tất cả bộ lọc').click();
    await panel.locator('.tm-discovery-choices summary').click();
    const enabled=panel.locator('[name=personalized]');
    assert(await enabled.isChecked());
    await enabled.uncheck();
    const optOut=reply(p,path,'PUT'),general=stream();
    await button(panel,'Lưu lựa chọn').click();
    const disabled=await (await optOut).json();
    assert.equal(disabled.personalized,false);
    assert.deepEqual(disabled.prefer,['Cà phê']);
    const feed=await general;
    assert.equal(feed.sessionVersion,disabled.version);
    await button(panel,'Xem kết quả').click();
    await snapshot();
    const target=feed.items.find(i=>i.kind==='place' && !i.value.match)??feed.items.find(i=>i.kind==='place');
    assert(target,'The isolated catalog should have at least one editorial place');
    const card=p.locator('[data-display="'+target.display+'"]');
    await card.locator('.tm-disc-options').first().click();
    const reason=target.value.match?.subject??target.value.category+' ở '+target.value.destination;
    assert.equal(target.reason,'Gợi ý chung · '+reason);
    assert.equal((await actions.locator('p').first().innerText()).trim(),target.reason);
    assert.match(await actions.innerText(),/Đang xem gợi ý chung/);
    assert.doesNotMatch(await actions.innerText(),/Bạn ưu tiên|Tự học đang bật|Ưu tiên chủ đề|Liên quan đến nội dung vừa xem/);
    await fit(p);
    await shot(p,'dalat-learning-off-'+width);
    const saved=reply(p,path,'PUT'),hidden=stream();
    await button(actions,target.value.match?'Ẩn ý tưởng này':'Ẩn địa điểm này').click();
    const after=await (await saved).json();
    assert.deepEqual(after,{...disabled,version:disabled.version+1,dismissed:['place:'+target.id]});
    const verify=async result=>{
      assert.equal(result.sessionVersion,after.version);
      assert(!result.items.some(row=>row.kind==='place' && row.id===target.id));
      await p.locator('[data-display] .tm-disc-options').first().waitFor();
      assert.equal(await p.locator('[data-result="place-'+target.id+'"]').count(),0);
    };
    await card.first().waitFor({state:'detached'});
    await verify(await hidden);
    // Ignore responses from the outgoing document, including paging from
    // the visibility observer. Inspect the first feed of the new document.
    await p.reload({waitUntil:'commit'});
    const refreshed=await stream();
    await verify(refreshed);
    // Exercise opening a different result and allow the real observer to qualify a view.
    const another=refreshed.items.find(i=>i.kind==='place');
    assert(another);
    const open=p.locator('[data-display="'+another.display+'"] a[href^="/places/"]').first();
    await open.scrollIntoViewIfNeeded();
    await p.waitForTimeout(1150);
    await open.click();
    await p.waitForURL(url=>url.pathname==='/places/'+another.value.id);
    await p.locator('.tm-place-page h1').first().waitFor();
    await snapshot();
    assert.deepEqual(await read(),after);
    await record({id:'A11',width,personalized:false,reason:target.reason,hiddenAfterReload:true,additionalPreferences:0,learningSignals:0});
  }finally{
    await update({dismissed:[],...original});
  }
  // Exercise feed consent separately from Explore, on emulator accounts only.
  const topics='/v1/account/community';
  const before=await call(owner,topics);
  if(!before.enabled){
    await p.goto('/settings/privacy#community-learning');
    const section=p.locator('#community-learning');
    const toggle=section.getByRole('switch');
    const change=async control=>{
      const saved=reply(p,topics,'PUT');
      await control.click();
      return (await saved).json();
    };
    assert.equal((await change(toggle)).enabled,true);
    const tune=section.locator('.tm-topic-tune');
    const select=tune.locator('select');
    await select.selectOption('Cà phê');
    const more=await change(button(tune,'Nhiều hơn'));
    assert(more.more.includes('Cà phê'));
    assert.deepEqual(more.tuned,[{topic:'Cà phê',choice:'more'}]);
    await p.reload();
    await select.selectOption('Cà phê');
    await tune.locator('button[aria-pressed=true]').filter({hasText:'Nhiều hơn'}).waitFor();
    assert((await change(button(tune,'Ít hơn'))).less.includes('Cà phê'));
    await fit(p);await shot(p,'topic-less-'+width);
    const undone=await change(tune.getByRole('button',{name:/Hoàn tác/}));
    assert.deepEqual(undone.tuned,more.tuned);
    await change(button(tune,'Tự động'));
    const after=await change(toggle);
    assert.equal(after.enabled,false);
    assert.equal(after.tuned?.length??0,0);
    assert.deepEqual(after.more,[]);
    assert.deepEqual(after.less,[]);
    await record({id:'topic-tuning',width,more:true,restored:true,less:true,undo:true,cleared:true});
  }
}

export async function checkLibrary({p,login,baseURL,record,shot},width){
  localOnly(p,baseURL);
  const owner=await ownerOf(p),other=await login(1);
  const place='ha-long',note='tren-vinh',title='Vịnh Hạ Long';
  const collectionName='Đi thuyền '+key().slice(0,6);
  const personalNote='Đi sớm trước khi nắng · '+key().slice(0,6);
  const path='/v1/saved/place/'+place;
  const collections='/v1/saved-collections',ideas='/v1/saved-ideas';
  const current=()=>call(owner,path);
  const original=await current();
  const ideaRows=async actor=>(await call(actor,ideas)).items.filter(i=>i.source?.place===place && i.source.note===note);
  assert.equal((await ideaRows(owner)).length,0,'Use a clean Hạ Long note on the emulator');
  const originalOther=await call(other,path);
  const priorIdeas=await ideaRows(other);
  const dialog=p.locator('dialog[open]').last();
  // A guide can mention the exact place title. During stop selection the
  // link becomes a checkbox, so identify both forms of the place explicitly.
  const row=p.locator('.tm-library-item:has(a[href="/places/'+place+'"],input[type=checkbox][aria-label="'+title+'"])');
  const search=p.getByRole('searchbox',{name:'Tìm trong Đã lưu'});
  const saved=async()=>{
    const all=(await call(owner,'/v1/saved?kind=place')).items.filter(i=>i.id===place);
    assert.equal(all.length,1);
    assert.equal(all[0].collectionId,collectionId);
    assert.equal(await row.count(),1);
  };
  let collectionId,plan;
  try{
    await p.bringToFront();
    await p.goto('/places/'+place);
    const save=p.locator('.tm-place-tasks [data-save-kind=place][aria-disabled=false]');
    await save.waitFor();
    if(!original){
      const request=reply(p,path,'PUT');
      await save.click();
      await request;
    }
    await p.locator('.tm-place-tasks [data-save-kind=place][aria-pressed=true]').waitFor();
    assert.equal((await current()).id,place);
    await p.goto('/places/'+place+'?note='+note);
    await button(p.locator('#note-'+note),'Giữ riêng').click();
    await dialog.locator('textarea').fill(personalNote);
    const write=reply(p,ideas,'POST');
    await button(dialog,'Lưu riêng').click();
    const payload=(await write).request().postDataJSON();
    assert.equal(payload.sources[0].note,note);
    await dialog.locator('.tm-keep-confirmation').waitFor();
    await dialog.getByRole('link',{name:'Xem ý tưởng của tôi'}).click();
    const idea=p.locator('.tm-idea-list article').filter({hasText:personalNote});
    await idea.waitFor();
    assert.equal(await idea.locator('a').first().getAttribute('href'),'/places/'+place+'?note='+note);
    // Retrying the same request and repeating the same choice are both safe.
    await call(owner,ideas,payload);
    await call(owner,ideas,{...payload,operationId:key()});
    assert.equal((await ideaRows(owner)).length,1);
    await row.waitFor();
    await button(p,'Tạo bộ sưu tập').click();
    await dialog.getByRole('textbox').fill(collectionName);
    const created=reply(p,collections,'POST');
    await button(dialog,'Tạo bộ sưu tập').click();
    collectionId=(await (await created).json()).id;
    await p.waitForURL('**/saved/'+collectionId);
    await p.goto('/saved');
    await row.locator('summary').click();
    const moved=reply(p,path,'PUT');
    await button(row,'Chuyển vào '+collectionName).click();
    await moved;
    await p.goto('/saved/'+collectionId);
    await row.waitFor();
    await saved();
    await row.locator('summary').click();
    await button(row,'Bỏ lưu').click();
    const undo=button(p,'Đã bỏ lưu · Hoàn tác');
    await undo.waitFor();
    assert.equal(await current(),null);
    assert.equal((await ideaRows(owner))[0].personalNote,personalNote);
    const restored=reply(p,path,'PUT');
    await undo.click();
    await restored;
    await row.waitFor();
    await saved();
    await search.fill('khong-co-ket-qua-'+key());
    await button(p,'Xóa tìm kiếm').click();
    assert.equal(await search.inputValue(),'');
    await row.waitFor();
    plan=await newPlan(owner,{title:collectionName,destination:'Hạ Long'});
    await plan.add({placeId:place,title});
    const revision=(await plan.read()).trip.revision;
    await button(p,'Chọn điểm dừng').click();
    const choices=p.locator('.tm-compare-plan select');
    await choices.waitFor();
    for(let i=0;i<6 && !await choices.locator('option[value="'+plan.id+'"]').count();i++){
      const more=button(p,'Xem thêm chuyến đi');
      const page=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips' && new URL(r.url()).searchParams.has('cursor'));
      await more.click();
      await page;
    }
    await choices.selectOption(plan.id);
    await row.getByText(/^Đã có trong chuyến( · (Ngày \d+|\d{2}\/\d{2}))?$/).waitFor();
    await button(p,'Ẩn điểm đã có').click();
    await row.waitFor({state:'detached'});
    const reset=button(p,'Hiện cả điểm đã có');
    await reset.waitFor();
    await fit(p);
    await shot(p,'dalat-saved-hidden-'+width);
    await reset.click();
    await row.waitFor();
    assert.equal(await p.locator('.tm-compare-filter').getAttribute('aria-pressed'),'false');
    await saved();
    await shot(p,'dalat-saved-restored-'+width);
    assert.equal((await plan.read()).trip.revision,revision);
    assert.deepEqual(await call(other,path),originalOther);
    assert.deepEqual(await ideaRows(other),priorIdeas);
    await record({id:'A19',scope:'library',width,places:1,privateIdeas:1,duplicates:0,undoPreservedCollection:true,
      emptyFilterReset:true,hideScheduledReset:true,tripUnchanged:true,otherAccountUnchanged:true});
  }finally{
    if(plan)await call(owner,plan.trip,{operationId:key(),baseRevision:(await plan.read()).trip.revision},'DELETE');
    for(const item of await ideaRows(owner))if(item.personalNote===personalNote)
      await call(owner,ideas+'/'+item.id,{version:item.version},'DELETE');
    await call(owner,path,original?{enabled:true,collectionId:original.collectionId}:{enabled:false},'PUT');
    if(collectionId)await call(owner,collections+'/'+collectionId+'/remove',{previous:collectionName});
    await other.tab.context().close();
  }
}