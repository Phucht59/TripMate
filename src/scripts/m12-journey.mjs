import assert from 'node:assert/strict';
import {webkit,_android} from 'playwright-core';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
import {call} from './m6-pilot.mjs';

const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,login,shot,report,f,baseURL,stage}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const {db}=getFirebaseAdmin();
  const progress=report.steps=[];
  const done=text=>{progress.push(text);console.log(text)};
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips')&&r.headers().authorization);
  await p.goto('/trips');
  const A={tab:p,headers:{authorization:(await auth).headers().authorization},uid:'beta2-demo-owner'};
  const [B,D]=await Promise.all([1,3].map(async i=>({...await login(i),uid:'beta2-demo-'+(i===1?'companion':'ux4')})));
  await p.setViewportSize({width:390,height:844});await p.goto('/explore');
  const started=Date.now();
  await p.locator('.tm-explore-search input').fill('ăn sáng Đà Lạt');
  const link=p.locator('a[href="/places/da-lat?note=an-sang"]').first();
  await link.waitFor();await link.click();
  const note=p.locator('#note-an-sang');
  await note.getByText(/bánh căn/i).first().waitFor();
  await shot('breakfast');
  await note.getByRole('button',{name:'Giữ riêng',exact:true}).click();
  const saved=p.waitForResponse(r=>r.url().endsWith('/saved-ideas')&&r.request().method()==='POST');
  await p.getByRole('button',{name:'Lưu riêng',exact:true}).click();
  assert((await saved).ok());
  report.searchToSaveMs=Date.now()-started;
  const source=(await call(A,'/v1/saved-ideas')).items[0].source;
  assert.equal(source.note,'an-sang');assert.equal(source.place,'da-lat');
  assert.deepEqual((await call(B,'/v1/saved-ideas')).items,[]);
  done('private breakfast from search');
  const date='2026-12-26',end='2026-12-27';
  const {id}=await call(A,'/v1/trips',{title:'Một sáng bên hồ',destination:'Đà Lạt',startDate:null,endDate:null,
    timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[],operationId:key()});
  const path='/v1/trips/'+id,root=db.doc('beta2Trips/'+id);
  for(const actor of [B,D]){
    await root.collection('grants').doc(actor.uid).set({state:'ACTIVE',role:'COMPANION',expiresAt:null});
    await db.doc('beta2Accounts/'+actor.uid+'/trips/'+id).set({id});
  }
  const read=()=>call(A,path),rev=async()=>(await read()).trip.revision;
  const apply=async(actor,data)=>call(actor,path+'/apply',{operationId:key(),baseRevision:await rev(),...data});
  const {proposalId}=await apply(B,{action:'suggest',location:'[QA] Quán bánh căn thử nghiệm',coordinates:[11.945,108.44]});
  assert(proposalId);
  const rounds=path+'/rounds';
  const change=async(action,extra={})=>call(A,rounds,{action,expected:(await call(A,rounds)).version,operationId:key(),...extra});
  await change('draft',{setup:{kind:'destination',options:['Đà Lạt','Hội An'],multiple:false,suggestions:false,
    deadline:Date.now()+3600000,start:date,end,days:1}});
  await change('open');
  for(const user of [A,B,D]){
    const {round}=await call(user,rounds);
    await call(user,rounds,{action:'answer',operationId:key(),round:round.id,expected:round.expected,
      answer:{choices:[0],free:[{start:date,end:date}],busy:[],maxDays:1,weekend:true,budget:null}});
  }
  await change('close');await change('finalize',{choice:0,start:date,reason:'Ba người cùng chọn thứ Bảy',baseRevision:await rev()});
  assert.equal((await read()).trip.startDate,date);
  await call(A,path+'/budget',{amount:1200000,currency:'VND',baseRevision:await rev(),operationId:key()},'PUT');
  await apply(A,{action:'accept-suggestion',suggestionId:proposalId,day:1,time:'08:00'});
  const cafe=(await read()).activities[0];assert.deepEqual(cafe.coordinates,[11.945,108.44]);
  const stops=[];
  for(const [title,time,placeId] of [['Hồ Xuân Hương','09:30','da-lat'],['Ga Đà Lạt','11:30','ga-da-lat']]){
    const stopId=key();stops.push(stopId);
    await apply(A,{action:'save-stop',stopId,privateNote:'[QA] nội dung riêng',
      fields:{title,time,placeId,date,dayIndex:null,sharedNote:'',visit:{minutes:45}}});
  }
  await apply(A,{action:'set-time-lock',stopId:stops[1],locked:true});
  done('pinned idea, three votes, budget and locked ticket');
  await p.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
  await p.goto('/trips/'+id+'/planner?day='+date);
  await p.locator('.tm-start-delay').click();
  const form=p.locator('.tm-delay-day');
  await form.locator('[name=delayTravel]').fill('15');
  await form.locator('.tm-delay-preview').waitFor();await shot('locked');
  const applied=p.waitForResponse(r=>r.url().endsWith('/apply')&&r.request().method()==='POST');
  await form.locator('.tm-primary').click();assert.equal((await applied).status(),200);
  const adjusted=(await read()).activities;
  assert.equal(adjusted.find(s=>s.id===cafe.id).time,'08:45');
  assert.equal(adjusted.find(s=>s.id===stops[1]).time,'11:30');
  done('delay applied, locked ticket kept');
  const visit={action:'check-in',operationId:key(),baseRevision:await rev(),stopId:stops[0],confirmedEarly:true};
  await p.route('**'+path+'/apply',async route=>{
    const response=await route.fetch();assert.equal(response.status(),200);
    await route.abort('internetdisconnected');
  },{times:1});
  const send=()=>p.evaluate(async([endpoint,body,headers])=>{
    try{return (await fetch(endpoint,{method:'POST',body:JSON.stringify(body),headers:{...headers,'content-type':'application/json'}})).status}
    catch{return 0}
  },[path+'/apply',visit,A.headers]);
  assert.equal(await send(),0);
  await p.context().setOffline(true);assert.equal(await send(),0);await p.context().setOffline(false);
  assert.equal(await send(),200);
  const visits=async user=>(await call(user,'/v1/memories')).items.filter(item=>item.tripId===id&&item.stopId===stops[0]);
  assert.equal((await visits(A)).length,1);
  await apply(B,{...visit,operationId:key(),baseRevision:await rev()});
  const memory=(await visits(B))[0];
  done('lost check-in response, offline retry, one visit after reconnect');
  const data=await readFile('apps/web/public/assets/catalog/da-lat.webp');
  const ticket=await call(B,'/v1/media/upload-intent',{scope:'trip',targetId:id,index:0,mime:'image/webp',
    sha256:createHash('sha256').update(data).digest('hex'),bytes:data.length});
  assert.equal(new URL(ticket.uploadUrl).origin,process.env.TRIPMATE_MEDIA_SUPABASE_URL);
  assert.equal(new URL(ticket.uploadUrl).hostname,'127.0.0.1');
  assert.equal((await B.tab.request.put(ticket.uploadUrl,{headers:{Origin:baseURL,'Content-Type':'image/webp'},data})).status(),201);
  const entry='/v1/memories/'+memory.id;
  await call(B,entry,{baseRevision:memory.revision,note:'[QA] nhật ký bí mật',mediaIds:[ticket.id]},'PUT');
  const changePhoto=async audience=>{
    const url=entry+'/sharing',photo=(await call(B,url)).items[0];
    await call(B,url,{...photo,operationId:key(),revision:(await call(B,entry)).revision,audience,showDay:false},'PUT');
  };
  await changePhoto('recap');
  await call(A,path+'/expenses',{operationId:key(),baseRevision:await rev(),visibility:'shared',currency:'VND',originalAmount:200000,
    category:'Ăn uống',splitWith:[A.uid,D.uid],note:'[QA] sổ riêng của nhóm'});
  await call(D,path+'/leave',{grantVersion:(await call(D,path)).grantVersion,operationId:key()});
  await call(D,path,undefined,'GET',404);
  const mine=path+'/finance/mine';
  const debt=(await call(D,mine)).items[0];
  assert.equal(debt.minorAmount,100000);assert.equal(debt.direction,'pay');
  await call(D,mine,{action:'propose',operationId:key(),token:debt.token});
  const due=(await call(A,mine)).items[0];assert.equal(due.code,debt.code);
  const confirm={action:'confirm',operationId:key(),token:due.token};
  await call(A,mine,confirm);await call(A,mine,confirm);
  assert.equal((await call(D,mine)).items.length,0);
  done('two-party settlement after leaving, replay unchanged');
  await apply(A,{action:'state',state:'CLOSED'});
  assert.equal((await read()).trip.state,'CLOSED');
  const recap=path+'/recap',info=()=>call(A,recap);
  const payload=(state,action)=>({operationId:key(),expected:state.version,snapshot:state.snapshot,action});
  const photo=(await call(A,path+'/album')).items[0];assert(photo.canRecap);
  const edit={moment:'Bình minh trên hồ',favorite:'da-lat',places:['da-lat'],photos:[{id:photo.id,version:photo.version}],showDistance:false,showVisits:false};
  await call(A,recap,{...payload(await info(),'save'),edit});
  const prior=await info();assert.equal(prior.draft.photos.length,1);
  await changePhoto('private');
  await call(A,recap,payload(prior,'share'),'POST',409);
  const filtered=await info();assert.equal(filtered.draft.photos.length,0);
  await call(A,recap,{...payload(filtered,'save'),edit:{...edit,photos:[]}});
  await call(A,recap,payload(await info(),'share'));
  assert.equal((await call(B,recap+'s')).items[0].photos.length,0);
  done('revocation blocks stale recap, filtered version shared');
  const plan=await read(),selection=plan.activities.map(s=>stops.includes(s.id)?'1':'0').join('');
  const preview=await call(A,path+'/share/preview?schedule=1&selection='+selection+'&revision='+plan.trip.revision);
  assert.deepEqual(preview.itinerary[0].placeIds,['da-lat','ga-da-lat']);
  const {id:guide}=await call(A,path+'/share/guide',{operationId:key(),selection,includeSchedule:true,baseRevision:plan.trip.revision,
    visibility:'public',summary:'Một buổi sáng đi dạo Hồ Xuân Hương và ghé Ga Đà Lạt.',tips:'Kiểm tra giờ khởi hành trước khi rời hồ.'});
  const route='/guides/'+guide;
  let mobile,device,ctx;
  try{
    if(stage==='pixel'){
      const devices=await _android.devices({omitDriverInstall:true});
      device=devices.find(d=>d.serial()==='emulator-5584');
      assert(device);
      const shell=async cmd=>(await device.shell(cmd)).toString().trim();
      assert.equal(await shell('getprop ro.kernel.qemu'),'1');
      assert.equal(await shell('getprop ro.boot.qemu.avd_name'),'TripMate_Pixel_API35');
      const boot=process.env.TRIPMATE_REVIEW_SPKI;
      assert(boot && /^[A-Za-z0-9+/]{43}=$/.test(boot));
      ctx=await device.launchBrowser({viewport:null,locale:'vi-VN',serviceWorkers:'block',args:['--ignore-certificate-errors-spki-list='+boot]});
    }else{
      mobile=await webkit.launch();
      ctx=await mobile.newContext({baseURL,viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'vi-VN',ignoreHTTPSErrors:true});
    }
    await ctx.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
    const tab=await ctx.newPage();await tab.bringToFront();tab.setDefaultTimeout(device?25000:13000);
    tab.on('pageerror',e=>report.errors.push(e.name));
    await tab.goto(baseURL+'/trips');await tab.locator('[name=email]').fill(f.accounts[4]);await tab.locator('[name=password]').fill(f.password);
    const loginReq=tab.waitForRequest(r=>r.url().includes('/v1/trips')&&r.headers().authorization);
    await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    // Use the local test HTTP client with only the new mobile login token.
    const C={tab:p,headers:{authorization:(await loginReq).headers().authorization}};
    await call(C,recap,undefined,'GET',404);await call(C,path+'/album',undefined,'GET',404);
    const publicView=await call(C,'/v1'+route);
    assert.doesNotMatch(JSON.stringify(publicView),/Quán bánh căn|nội dung riêng|nhật ký bí mật|sổ riêng của nhóm/);
    await tab.goto(baseURL+route);
    const create=tab.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).first();await create.waitFor();await shot('guide',tab);
    await create.click();const dialog=tab.locator('dialog[open]');
    await dialog.locator('input[name=startDate]').fill('2027-02-27');
    await dialog.locator('.tm-primary').waitFor();
    const heading=await dialog.locator('.tm-copy-day .tm-copy-line strong').first().innerText();
    assert.doesNotMatch(heading,/Ngày 1 · Ngày 1/);assert.match(heading,/27\/02\/2027/);
    await shot('copy',tab);
    const sending=tab.waitForResponse(r=>r.url().endsWith('/v1/trips/copy')&&r.request().method()==='POST');
    await dialog.locator('.tm-primary').click();
    const response=await sending;assert.equal(response.status(),200);
    const copied=(await response.json()).id;
    await tab.waitForURL('**/trips/'+copied+'/planner');
    const newPath='/v1/trips/'+copied;
    const result=await call(C,newPath);assert.equal(result.role,'OWNER');
    assert.equal(result.activities.length,2);assert.equal(result.trip.startDate,'2027-02-27');
    assert.deepEqual((await call(C,newPath+'/expenses/overview')).sharedActual,{});
    assert.equal((await A.tab.request.delete('/v1'+route,{headers:A.headers})).status(),200);
    await call(C,'/v1'+route,undefined,'GET',404);
    assert.equal((await call(C,newPath)).activities.length,2);
    await tab.reload();await tab.getByText('Ga Đà Lạt',{exact:true}).first().waitFor();await shot('independent',tab);
    report.mobile={browser:device?(await (await ctx.newCDPSession(tab)).send('Browser.getVersion')).product:'WebKit '+mobile.version(),copied:2,ledgerEmpty:true,originalWithdrawn:true};
    done('new '+report.mobile.browser+' session, two-stop copy preserved after withdrawal');
  }finally{await ctx?.close();await mobile?.close();await device?.close()}
  assert(report.screens.every(s=>!s.overflow));
}
