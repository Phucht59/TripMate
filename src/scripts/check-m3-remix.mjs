import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyRemix({p,c,out,data,login,wait,shot,go}){
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const [B,V,A2]=await Promise.all([1,2,0].map(async i=>({...await login(i),uid:'beta2-demo-'+['owner','companion','viewer','ux4','ux5'][i]})));

  const run=async({tab,headers},url,body)=>tab.request.fetch(url,{headers,method:body?'POST':'GET',data:body});
  const call=async(user,url,body,expected=200)=>{
    const res=await run(user,url,body);
    assert.equal(res.status(),expected,(body?.action??'read')+' '+url+' got '+res.status()+' expected '+expected);
    return res.json();
  };
  const capture=process.argv.includes('--capture');
  const guide={title:'Hà Nội · Ba buổi sáng đi bộ',destination:'Hà Nội',visibility:'public',tips:'Nhớ kiểm tra giờ mở cửa.',summary:'Một cuối tuần ở Hà Nội',
    operationId:key(),itinerary:[
      {label:'Dạo phố',placeIds:['hoa-lo'],stops:[{placeId:'hoa-lo',title:'Di tích Nhà tù Hỏa Lò',time:'07:30'},{placeId:null,title:'Cà phê bên hiên nhà',time:'07:45'}]},
      {label:'Đi bộ',placeIds:[],stops:[{placeId:null,title:'Dọc đường tàu',time:null}]},
      {label:'Gặp bạn',placeIds:[],stops:[{placeId:null,title:'Bữa sáng cùng nhóm bạn từ những năm đại học ở Hà Nội',time:'08:00'}]}]};
  const {id:guideId}=await call(B,'/v1/guides',guide);
  const path='/guides/'+guideId;
  await go(path);
  const dialog=p.locator('dialog[open]');
  await p.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).first().click();
  await dialog.locator('input[name=startDate]').fill('2027-02-27');
  const shots=async prefix=>{
    for(const width of [1440,1280,768,390,350]){
      await p.setViewportSize({width,height:width>1000?900:844});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
      await wait(340);await shot(prefix+'-'+width);
      const overflow=await dialog.evaluate(n=>n.scrollWidth-n.clientWidth);
      if(!capture){
        const layout=await dialog.evaluate(n=>{
          const rect=s=>n.querySelector(s).getBoundingClientRect();
          const scroller=n.querySelector('.tm-copy-scroll');
          return {clear:rect('.tm-copy-scroll').bottom<=rect('.tm-copy-confirm').top+1,visible:rect('.tm-primary').bottom<=innerHeight,overflow:scroller.scrollWidth-scroller.clientWidth};
        });
        assert(layout.clear && layout.visible && layout.overflow<2,JSON.stringify(layout));
      }
      data.metrics.push({width,overflow});assert(overflow<=1);
    }
  };
  if(capture){
    await shots('first');
    const {writeFile}=await import('node:fs/promises');
    await writeFile(out+'before.json',JSON.stringify({fields:await dialog.locator('input,select').evaluateAll(ns=>ns.map(n=>n.name)),...data},null,2));
    return;
  }
  const box=dialog.locator('input[type=checkbox]');
  await box.first().waitFor();
  assert.equal(await box.count(),4);
  assert.match(await dialog.innerText(),/45 phút/);
  assert.match(await dialog.innerText(),/Ngoài giờ tham quan/);
  assert.match(await dialog.innerText(),/50.000 ₫/);
  await shots('after');
  assert.match(await dialog.innerText(),/UTC\+7/);
  assert.match(await dialog.innerText(),/Đối chiếu ngày/);
  await dialog.getByRole('button',{name:/^Chỉ điểm này · Cà phê/}).click();
  assert.deepEqual(await box.evaluateAll(ns=>ns.map(n=>n.checked)),[false,true,false,false]);
  assert.doesNotMatch(await dialog.innerText(),/45 phút/);
  await shot('one');
  const justDay=dialog.getByRole('button',{name:'Chỉ ngày này'});
  await justDay.nth(2).click();
  assert.deepEqual(await box.evaluateAll(ns=>ns.map(n=>n.checked)),[false,false,false,true]);
  assert.match(await dialog.locator('.tm-copy-day').last().innerText(),/27\/02\/2027/);
  await box.last().uncheck();await wait(120);
  const submit=dialog.locator('.tm-primary');
  assert(await submit.isDisabled());
  await box.nth(0).check();await box.nth(3).check();
  assert.match(await dialog.locator('.tm-copy-day').last().innerText(),/01\/03\/2027/);
  await dialog.locator('summary').first().click();
  await dialog.locator('[name=people]').fill('4');
  await dialog.locator('[name=budget]').fill('1555500');
  await dialog.locator('[name=mode]').selectOption('walk');
  await shot('chosen');
  const copy='/v1/trips/copy';
  let request;
  await p.route('**/v1/trips/copy',async route=>{
    request=route.request().postDataJSON();
    const res=await route.fetch();
    assert.equal(res.status(),200);
    await route.abort('failed');
  },{times:1});
  await submit.click();
  await dialog.getByText(/Chưa nhận được xác nhận/).waitFor();
  assert.deepEqual(request.remix.positions,[0,3]);
  assert(!await p.evaluate(()=>JSON.stringify(sessionStorage).includes('1555500')));
  const {id}=await call(A2,copy,request);
  await dialog.getByRole('button',{name:'Kiểm tra & thử lại'}).click();
  await p.waitForURL('**/trips/'+id+'/planner');
  await p.reload();await p.locator('.tm-copy-assumptions').waitFor();
  assert.match(await p.locator('.tm-copy-assumptions').innerText(),/1.555.500/);
  await shot('independent');
  const trip='/v1/trips/'+id;
  const result=await call(A2,trip);
  assert.equal(result.role,'OWNER');assert.equal(result.trip.source.author,'demo-companion');
  assert.deepEqual(result.copyPreferences,{people:4,budgetVnd:1555500,mode:'walk'});
  assert.deepEqual(result.activities.map(x=>[x.title,x.date,x.dayIndex,x.time]),[
    ['Di tích Nhà tù Hỏa Lò','2027-02-27',1,'07:30'],[guide.itinerary[2].stops[0].title,'2027-03-01',3,'08:00']]);
  assert.equal(result.trip.endDate,'2027-03-01');
  const root=db.doc('beta2Trips/'+id);
  const raw=JSON.stringify((await root.get()).data());
  for(const value of ['1555500','demo-companion',guideId])assert(!raw.includes(value));
  for(const [user,role] of [[B,'EDITOR'],[V,'VIEWER']]){
    await root.collection('grants').doc(user.uid).create({state:'ACTIVE',role,expiresAt:null});
    const external=await call(user,trip);
    assert(!JSON.stringify(external).includes('1555500'));
    assert.equal(external.trip.source?.author,role==='EDITOR'?'demo-companion':undefined);
  }
  const notices=async()=>(await db.collection('beta2Accounts/'+B.uid+'/notifications').where('targetId','==',guideId).get()).docs.map(d=>d.data().count);
  assert.deepEqual(await notices(),[1]);
  const {remix,...base}=request;
  const lookup={...base,remix:true};
  assert.deepEqual(await call(A,copy+'/status',lookup),{id});
  assert.equal(await call(B,copy+'/status',lookup),null);
  await call(A,copy,{...base,remix:{positions:[1]}},409);
  await call(A,copy,{...base,operationId:key(),remix:{positions:[49]}},422);
  const first=result.activities[0];
  await call(A,trip+'/apply',{operationId:key(),action:'save-stop',stopId:first.id,baseRevision:1,privateNote:'Dữ liệu riêng',
    fields:{title:'Đổi giờ đi bảo tàng',date:first.date,dayIndex:null,placeId:first.placeId,time:'09:00',sharedNote:''}});
  const original=await call(B,'/v1'+path);
  assert.deepEqual(original.itinerary,guide.itinerary);
  assert(!JSON.stringify(original).includes('Dữ liệu riêng'));
  c.selection={whole:4,thirdDay:1,selected:remix.positions,days:[1,3],lostResponse:true,receipt:true,changedRetry:409,notice:1,hidden:['editor','viewer'],originalUnchanged:true};
  const single={...base,operationId:key(),remix:{positions:[2]}};
  const previous=process.env.TRIPMATE_GUIDE_REMIX;
  process.env.TRIPMATE_GUIDE_REMIX='off';
  try{
    await call(A,copy,single,404);
    assert(!('copyPreferences' in await call(A,trip)));
    assert(!('facts' in await call(A,'/v1'+path+'?preview=1&version=1')));
  }finally{process.env.TRIPMATE_GUIDE_REMIX=previous;}
  const [r1,r2]=await Promise.all([A,A2].map(user=>call(user,copy,single)));
  assert.deepEqual(r1,r2);
  const one=await call(A,'/v1/trips/'+r1.id);
  assert.equal(one.trip.startDate,one.trip.endDate);
  assert.deepEqual(one.activities.map(stop=>[stop.dayIndex,stop.time,stop.title]),[[1,null,'Dọc đường tàu']]);
  assert.deepEqual(await notices(),[2]);
  c.single={parallel:2,created:1,dayIndex:1,undatedTime:true,flagOff:404};
  await p.setViewportSize({width:1280,height:900});
  await go(path);
  await p.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).first().click();
  await box.first().waitFor();await justDay.nth(1).click();
  assert.equal((await B.tab.request.delete('/v1'+path,{headers:B.headers})).status(),200);
  const denied=p.waitForResponse(r=>r.url().endsWith(copy));
  await submit.click();assert.equal((await denied).status(),404);
  await dialog.waitFor({state:'detached'});await wait(450);
  assert.equal(await p.getByText(guide.title,{exact:true}).count(),0);
  await shot('withdrawn');
  assert.deepEqual(await call(A,copy,request),{id});
  assert.deepEqual(await call(A,copy+'/status',lookup),{id});
  const kept=await call(A,trip);
  assert(!(await call(B,trip)).trip.source);
  assert(!JSON.stringify((await root.get()).data()).includes(guideId));
  assert(!kept.trip.source);assert.equal(kept.activities[0].title,'Đổi giờ đi bảo tàng');
  assert.deepEqual(await notices(),[2]);
  c.revoked={confirm:404,duplicateNotice:false,attribution:false,headerRedacted:true,editorRedacted:true,replay:true,editKept:true};
}
