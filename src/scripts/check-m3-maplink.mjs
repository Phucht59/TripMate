import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyMapLink({p,c,out,login,wait,shot,go,data}){
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const button=(tab,name)=>tab.getByRole('button',{name,exact:true}).first();
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const [B,V,C]=await Promise.all([1,2,3].map(async i=>({...await login(i),uid:'beta2-demo-'+['owner','companion','viewer','ux4'][i]})));
  const run=async({tab,headers},url,body)=>tab.request.fetch(url,{headers,method:body?'POST':'GET',data:body});
  const call=async(user,url,body,expected=200)=>{
    const r=await run(user,url,body);assert.equal(r.status(),expected,(body?.action??'read')+' '+url+' got '+r.status()+' expected '+expected);return r.json();
  };
  const {id}=await call(A,'/v1/trips',{title:'Cuối tuần ở Đà Lạt',destination:'Đà Lạt',operationId:key(),startDate:'2026-12-26',endDate:'2026-12-27',timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  const path='/trips/'+id+'/planner',trip='/v1/trips/'+id,apply=trip+'/apply',list=trip+'/suggestions',tasks=trip+'/team-tasks';
  const root=db.doc('beta2Trips/'+id);
  const grant=(user,role)=>root.collection('grants').doc(user.uid).set({state:'ACTIVE',role,expiresAt:null});
  await Promise.all([grant(B,'COMPANION'),grant(C,'EDITOR'),grant(V,'VIEWER')]);
  const suggest=(location,extra={})=>({action:'suggest',operationId:key(),baseRevision:1,location,...extra});
  const note=text=>({text});
  const point=[11.9401,108.4431],neighbor=[11.9404,108.4432];
  const original=suggest('Cầu gỗ ven hồ',{coordinates:point,note:note('Tập trung lúc 6 giờ')});
  const {proposalId}=await call(C,apply,original);
  const capture=process.argv.includes('--capture');
  const dialog=p.locator('.tm-team-dialog'),manual=dialog.locator('.tm-manual-idea');
  const link=dialog.locator('.tm-link-idea');
  const start=async()=>{await button(dialog,'Dán liên kết').click();};
  const lookup=async value=>{
    await link.locator('[name=link]').fill(value);await button(link,'Xem địa điểm').click();
  };
  const pin='https://www.google.com/maps/search/?api=1&query=11.9404%2C108.4432';
  const snaps=async prefix=>{
    for(const width of [1440,1280,768,390,350]){
      await p.setViewportSize({width,height:width>1000?900:844});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
      await wait(200);await shot(prefix+'-'+width);
      const overflow=await dialog.evaluate(el=>el.scrollWidth-el.clientWidth);
      data.metrics.push({width,overflow});assert(overflow<2);
    }
  };
  const seen=[];
  p.on('request',r=>{if(/google\.com\/maps|openstreetmap|TRACK-CODE|maps\.app\.goo\.gl/.test(r.url()+(r.postData()??'')))seen.push('leak');});
  await go(path);await button(p,'Ý tưởng và việc nhóm').click();await start();await lookup(pin);
  if(capture){
    await link.getByRole('alert').waitFor();await snaps('first');
    const {writeFile}=await import('node:fs/promises');
    await writeFile(out+'before.json',JSON.stringify({pinRecognized:false,...data},null,2));return;
  }
  const field=name=>manual.locator('[name='+name+']');
  await manual.waitFor();await shot('pin');
  assert.equal(await field('lat').inputValue(),String(neighbor[0]));
  assert.equal(await field('lon').inputValue(),String(neighbor[1]));
  assert.equal(await field('location').inputValue(),'');
  await field('location').fill('Gần cầu gỗ ven hồ');
  await field('note').fill('Đi bộ đến chỗ hẹn');
  await manual.locator('[value="'+proposalId+'"]').check();
  const confirm=field('reviewed');
  const commit=button(manual,'Gộp vào đề xuất đã chọn');
  assert(await commit.isDisabled());
  await confirm.check();
  await field('lat').fill('11.940400');
  assert(!await confirm.isChecked());
  await manual.locator('[value="'+proposalId+'"]').check();
  await confirm.check();await snaps('after');
  const sent=p.waitForResponse(r=>r.url().endsWith(apply)&&r.request().method()==='POST');
  await commit.click();
  const response=await sent;assert.equal(response.status(),200);
  assert.equal((await response.json()).proposalId,proposalId);
  assert.deepEqual(response.request().postDataJSON().coordinates,neighbor);
  await manual.waitFor({state:'hidden'});
  await start();await lookup('https://maps.app.goo.gl/Unknown?token=TRACK-CODE');
  await link.getByRole('alert').waitFor();await shot('short');
  await button(link,'Nhập tay').click();
  assert.equal(await field('location').inputValue(),'');assert.equal(await field('lon').inputValue(),'');
  await button(dialog,'Thu gọn').click();
  await start();await lookup('https://www.google.com/maps/search/?api=1&query=Hà+Nội&token=TRACK-CODE');
  assert.equal(await field('location').inputValue(),'Hà Nội');
  assert.equal(await field('lat').inputValue(),'');
  await manual.getByText(/Chỉ có từ khóa/).waitFor();await shot('no-location');
  await button(manual,'Dùng liên kết khác').click();
  await lookup('https://heytripmate.me/places/hoi-an?token=TRACK-CODE');
  await link.getByText(/Địa điểm có thể khác khu vực/).waitFor();await shot('other-region');
  await button(link,'Dùng liên kết khác').click();
  await lookup('https://www.openstreetmap.org/?mlat=11.9404&mlon=108.4432&token=TRACK-CODE#map=16/50/10');
  await manual.getByText(/OpenStreetMap/).waitFor();
  assert.equal(await field('lon').inputValue(),'108.4432');
  assert.deepEqual(seen,[]);
  const notes=await call(C,list+'/'+proposalId+'/discussion');
  assert.equal(notes.items.length,2);
  assert(!JSON.stringify(notes).includes('https://'));
  c.maps={marker:true,manual:true,keywordUnverified:true,shortRefused:true,wrongRegion:true,markerNotViewport:true,
    sentRaw:seen.length,mergedNotes:notes.items.length,reviewReset:true};
  await p.setViewportSize({width:1440,height:900});
  const search=p.locator('.tm-explore-search input[type=search]');
  const paste=async value=>{
    await search.focus();
    await search.evaluate((node,raw)=>{
      const clipboardData=new DataTransfer();clipboardData.setData('text/plain',raw);
      node.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
    },value);
  };
  const sheet=p.locator('.tm-map-import');
  const add=p.locator('.tm-schedule-sheet');
  const choose=async (region='Đà Lạt')=>{
    await paste(pin+'&token=TRACK-CODE');
    await sheet.locator('[name=location]').fill('Ghim ven hồ');
    await sheet.locator('[name=region]').fill(region);
    assert.equal(await search.inputValue(),'da lat');
    await shot('explore-'+p.viewportSize().width);
    await button(sheet,'Chọn chuyến đi').click();
  };
  await go('/explore');await search.fill('da lat');await wait();
  await choose('Hội An');await add.locator('select').first().selectOption(id);
  await add.getByText(/Địa điểm có thể khác khu vực/).waitFor();await shot('check-region');
  const write=p.waitForResponse(r=>r.url().endsWith(apply)&&r.request().method()==='POST');
  await button(add,'Lưu vào ý tưởng').click();assert.equal((await write).status(),200);
  await p.waitForURL('**/trips/'+id+'/planner**');await p.reload();
  const read=async()=>call(A,trip);
  const saved=(await read()).activities.filter(s=>s.title==='Ghim ven hồ');
  assert.equal(saved.length,1);assert.deepEqual(saved[0].coordinates,neighbor);assert.equal(saved[0].date,null);
  await p.setViewportSize({width:350,height:800});await go('/explore');await search.fill('da lat');
  await choose();await add.locator('select').first().selectOption(id);
  await add.locator('[name=keepSeparate]').waitFor();
  assert(await button(add,'Lưu vào ý tưởng').isDisabled());await shot('existing');
  await add.getByText('Tạo chuyến đi với địa điểm này').click();
  const departure=p.locator('.tm-departure');
  await departure.locator('[name=startDate]').fill('2027-05-09');
  await departure.locator('[name=endDate]').fill('2027-05-10');
  assert.match(await departure.innerText(),/11.9404, 108.4432/);
  const created=p.waitForResponse(r=>r.url().endsWith('/v1/trips')&&r.request().method()==='POST');
  await departure.locator('button.tm-primary').last().click();
  const response2=await created;assert.equal(response2.status(),200);
  const next=(await response2.json()).id;
  const current=await call(A,'/v1/trips/'+next);
  assert.deepEqual(current.activities[0].coordinates,neighbor);
  assert.equal(current.activities[0].date,'2027-05-09');
  assert.equal((await read()).activities.filter(s=>s.title==='Ghim ven hồ').length,1);
  await go('/explore');await paste('https://heytripmate.me/places/da-lat?tracking=TRACK-CODE');
  await p.waitForURL('**/places/da-lat');
  assert.deepEqual(seen,[]);
  c.explore={searchRetained:true,sharedWithoutDate:true,regionWarning:true,duplicateNeedsConsent:true,coordinatesPreserved:true,created:true,rawRequests:0};
}
