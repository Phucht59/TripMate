import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyLimits({p,out,c,login,wait,shot,go,data}){
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const button=(tab,name)=>tab.getByRole('button',{name,exact:true}).first();
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const [B,V,C,A2]=await Promise.all([1,2,3,0].map(async i=>({...await login(i),uid:'beta2-demo-'+['owner','companion','viewer','ux4'][i]})));
  const run=async({tab,headers},url,body,method=body?'POST':'GET')=>tab.request.fetch(url,{headers,method,data:body});
  const call=async(user,url,body,expected=200,method)=>{
    const r=await run(user,url,body,method);assert.equal(r.status(),expected,url+' got '+r.status()+' expected '+expected);return r.json();
  };
  const {id}=await call(A,'/v1/trips',{title:'Ba người đi Đà Lạt',destination:'Đà Lạt',operationId:key(),startDate:'2026-12-26',endDate:'2026-12-27',timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  const path='/trips/'+id+'/expenses',trip='/v1/trips/'+id,ledger=trip+'/expenses',api=trip+'/finance/expenses';
  const root=db.doc('beta2Trips/'+id);
  const grant=(user,role)=>root.collection('grants').doc(user.uid).set({state:'ACTIVE',role,expiresAt:null});
  await Promise.all([grant(B,'COMPANION'),grant(C,'EDITOR'),grant(V,'VIEWER')]);
  const current=async()=> (await root.collection('financial').doc('current').get()).data();
  const read=(user=A)=>call(user,ledger+'/overview');
  const view=async(user=A,scope='shared')=>(await read(user)).finance.categories[scope];
  const limits=trip+'/finance/limits',food='Ăn uống';
  const set=(user,input,expected=200)=>call(user,limits,input,expected,'PUT');
  const body=async(user=A,visibility='shared',amount=100000)=>({
    operationId:key(),visibility,category:food,version:(await view(user,visibility)).version,limit:{currency:'VND',minorAmount:amount,warnAt:80},
  });
  const meal=(amount,visibility='shared')=>({operationId:key(),baseRevision:1,originalAmount:amount,currency:'VND',
    category:food,visibility,note:'Ăn bên hồ',splitWith:[],...(visibility==='private'&&{independentPrivate:true})});
  const build=await body();
  for(const actor of [B,C,V])await set(actor,build,403);
  await set(A,{...build,limit:{...build.limit,warnAt:0}},422);
  await set(A,{...build,limit:{...build.limit,warnAt:101}},422);
  await set(A,{...build,limit:{...build.limit,minorAmount:1.1}},422);
  const privateEntry=await call(B,ledger,meal(125000,'private'));
  const privateLimit=await body(B,'private',130000);
  const before=await current();await set(B,privateLimit);await set(B,privateLimit);
  assert.deepEqual(await current(),before);
  assert.deepEqual((await view(A,'private')).limits,[]);
  assert.deepEqual((await view(A,'private')).totals,[]);
  assert.equal((await view(B,'private')).totals[0].amount,125000);
  assert.deepEqual((await read(C)).sharedActual,{});
  await set(B,{...privateLimit,operationId:key(),uid:A.uid},422);
  const edit=await call(B,ledger,{...meal(89000,'private'),expenseId:privateEntry.id,expectedVersion:1,category:'Lưu trú'});
  assert.deepEqual((await view(B,'private')).totals,[{amount:89000,category:'Lưu trú',currency:'VND'}]);
  await call(B,ledger+'/'+edit.id,{operationId:key(),visibility:'private',independentPrivate:true,expectedVersion:2,baseRevision:1},200,'DELETE');
  assert.deepEqual((await view(B,'private')).totals,[]);
  await call(B,ledger,meal(125000,'private'));
  c.private={managerView:false,forgedUid:422,editAndDelete:true,privateLimit:130000};
  await call(A,ledger,meal(80000));
  await set(A,build,409);
  const first={kind:'purchase',operationId:key(),currency:'USD',originalAmount:10.01,note:'Đồ uống',category:food,
    allocation:{method:'equal',paid:[{uid:A.uid,minorAmount:1001}],weights:[{uid:A.uid,minorAmount:1}]}};
  await call(A,api,first);
  await go(path);
  const container=tab=>tab.locator('.tm-limits');
  const expand=async tab=>{
    const panel=container(tab);
    await panel.waitFor();
    if(await panel.getAttribute('open')===null)await panel.locator('summary').click();
    await panel.evaluate(el=>el.scrollIntoView({block:'center'}));await wait(220);
  };
  const sizes=[[1440,900],[1280,800],[768,1024],[390,844],[350,680]];
  const capture=async name=>{
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
      const el=container(p);await el.evaluate(el=>el.scrollIntoView({block:'center'}));await wait(220);
      const overflow=await el.evaluate(el=>Math.max(el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-innerWidth));
      data.metrics.push({name,width,height,overflow});assert.equal(overflow,0);await shot(name+'-'+width);
    }
  };
  await expand(p);
  await capture('before');
  await button(p,'Đặt hạn mức · Ăn uống').click();
  const dialog=p.locator('.tm-limit-dialog');
  const field=name=>dialog.locator('[name='+name+']');
  for(const bad of ['-1','100,0','12.34','1000000001']){
    await field('amount').fill(bad);await dialog.getByRole('alert').waitFor();
  }
  await field('amount').fill('100.000');await field('threshold').fill('80');
  await wait(250);await shot('setup');
  const response=p.waitForResponse(r=>r.url().endsWith(limits) && r.request().method()==='PUT');
  await button(dialog,'Lưu hạn mức').click();
  const saved=await response;assert.equal(saved.status(),200);
  await set(A,saved.request().postDataJSON());
  await container(p).locator('[data-level=warn]').waitFor();
  await capture('after');
  const row=container(p).locator('[data-level=warn]');
  assert.match(await row.innerText(),/80[.]000/);
  assert.match(await row.innerText(),/10,01/);
  assert.match(await row.innerText(),/80%/);
  await B.tab.goto(path);
  await button(B.tab,'Chỉ mình tôi').click();await expand(B.tab);
  assert.match(await container(B.tab).innerText(),/125[.]000/);
  assert.doesNotMatch(await container(B.tab).innerText(),/80[.]000/);
  await B.tab.screenshot({path:out+'personal.png'});
  await button(B.tab,'Chi phí chung').click();await expand(B.tab);
  assert.equal(await container(B.tab).getByRole('button').count(),0);
  assert.doesNotMatch(await container(B.tab).innerText(),/125[.]000/);
  const increase={...first,operationId:key(),originalAmount:30000,currency:'VND',
    allocation:{...first.allocation,paid:[{uid:A.uid,minorAmount:30000}]}};
  const purchase=await call(A2,api,increase);
  await container(p).locator('[data-level=over]').waitFor();await shot('over');
  const previous=await call(A,api+'/'+purchase.id);
  await call(A,api,{kind:'refund',sourceId:purchase.id,operationId:key(),expected:previous.version,minorAmount:30000,note:'Hoàn bữa phụ'});
  await container(p).locator('[data-level=warn]').waitFor();
  const requests=[await body(),await body()];
  const race=await Promise.all([run(A,limits,requests[0],'PUT'),run(A2,limits,requests[1],'PUT')]);
  const statuses=race.map(item=>item.status());
  assert.deepEqual([...statuses].sort(),[200,409]);
  await go(path);await expand(p);await button(p,'Sửa hạn mức · Ăn uống').click();await button(dialog,'Gỡ hạn mức').click();
  await button(dialog,'Xác nhận gỡ').click();await dialog.waitFor({state:'hidden'});
  assert.deepEqual((await view()).limits,[]);
  assert.deepEqual((await read()).sharedActual,{VND:80000,USD:1001});
  c.shared={readOnly:true,invalid:422,threshold:80,expense:80000,excluded:'10.01 USD',over:110000,refunded:30000,race:statuses,retry:200,removed:true};
  const old=root.collection('financial').doc('current');
  const {categories,...legacy}=await current();assert.ok(categories);
  await old.set(legacy);
  assert.equal((await view()).totals,null);assert.deepEqual((await current()),legacy);
  await go(path);await expand(p);await container(p).getByRole('status').waitFor();await shot('legacy');
  c.legacy={unchanged:true,noFalseZero:true};
}
