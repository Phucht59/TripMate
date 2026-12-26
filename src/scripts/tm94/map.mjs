import assert from 'node:assert/strict';
export async function run({p,record,shot,wait}){
 p.setDefaultTimeout(6500);
 const btn=name=>p.getByRole('button',{name,exact:true}).first();
 const map=p.locator('.tm-atlas');
 const query=p.locator('.tm-explore-search input').first();
 const callout=map.locator('.tm-place-callout a');
 const save=map.locator('.tm-save-action[aria-disabled=false]'),add=map.locator('.tm-add-pin');
 const rows=p.locator('.tm-moment[data-note="false"][data-kind="place"]');
 const active=rows.filter({has:p.locator('.tm-location-link[aria-pressed=true]')});
 const screen=async(width,height)=>{await p.setViewportSize({width,height});await wait(420)};
 const hit=el=>el.evaluate(e=>{
   const r=e.getBoundingClientRect(), x=r.x+r.width/2,y=r.y+r.height/2;
   return {y:Math.round(y),h:Math.round(r.height),visible:r.y>=0 && r.bottom<=innerHeight+1 && e.contains(document.elementFromPoint(x,y))};
 });
 const check=async()=>{
   await active.waitFor();const id=(await active.getAttribute('data-result')).slice(6);
   assert.equal(await callout.getAttribute('href'),'/places/'+id);
   const order=await rows.evaluateAll(items=>items.map(e=>e.dataset.result.slice(6)));
   const state=(await map.locator('.tm-pin-pager span').innerText()).replaceAll(' ','');
   assert.equal(state,(order.indexOf(id)+1)+'/'+order.length);
   assert.equal(await map.locator('.tm-map-pin[aria-pressed=true]').count(),1);
   return id;
 };
 try{
  await screen(1528,643);
  await p.route('**/assets/catalog/vn-map.json',r=>r.fulfill({status:503,body:''}),{times:1});
  await p.goto('/explore');await p.locator('.tm-moment').first().waitFor();
  await query.fill('ha long');await wait(670);
  await p.locator('.tm-explore-filters').getByRole('button',{name:'Địa điểm',exact:true}).click();await wait(520);
  await btn('Xem bản đồ').click();await map.getByRole('alert').waitFor();
  await shot(p,'fallback');
  const first=await check();await btn('Điểm tiếp theo').click();await wait(440);
  const next=await check();assert.notEqual(next,first);
  await save.waitFor();
  if(await save.getAttribute('aria-pressed')==='true')await save.click();
  await map.locator('.tm-save-action[aria-disabled=false][aria-pressed=false]').waitFor();
  const write=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/saved/place/'+next && r.request().method()!=='GET' && r.ok());
  await save.click();await write;
  await map.locator('.tm-save-action[aria-pressed=true]').waitFor();
  await btn('Điểm trước').click();assert.equal(await check(),first);
  await btn('Tải lại bản đồ').click();await map.getByRole('alert').waitFor({state:'hidden'});await wait(600);
  await shot(p,'overview');
  const cluster=map.locator('button[aria-label*="địa điểm gần nhau"]').first();
  await cluster.click();await wait(460);await check();
  await btn('Phóng to').click();await wait(550);await shot(p,'zoom');
  await btn('Tìm trong vùng này').click();await btn('Bỏ lọc vùng bản đồ').waitFor();
  const subset=await rows.count();assert.ok(subset>0 && subset<=6);
  await btn('Bỏ lọc vùng bản đồ').click();await btn('Bản đồ tổng quan').click();await wait(600);
  const chosen=await check();await callout.click();await p.locator('.tm-place-index').waitFor();
  await p.goBack();await callout.waitFor();await wait(400);assert.equal(await check(),chosen);
  await p.addStyleTag({content:'html{font-size:125%!important}'});await wait(420);
  await shot(p,'large-type');
  const enlarged=await Promise.all([callout,save,add].map(hit));
  await record({id:'TM-037',first,next,saved:next,failedBackground:true,retried:true,cluster:true,subset,back:chosen,enlarged});
  assert.ok(enlarged.every(x=>x.visible));
  await screen(390,844);await p.goto('/explore');await p.locator('.tm-moment').first().waitFor();
  await btn('Xem bản đồ').click();await btn('Mở rộng danh sách').click();await wait(540);
  await shot(p,'compact');
  const last=rows.last().locator('.tm-location-link');
  const end=async name=>{
    await last.evaluate(e=>e.scrollIntoView({block:'end',behavior:'instant'}));await wait(390);
    await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await wait(340);
    const lastSave=rows.last().locator('.tm-save-action');
    await lastSave.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await wait(280);
    const rowSave=await hit(lastSave);assert.ok(rowSave.visible);
    await shot(p,name);return {...await hit(last),rowSave};
  };
  const lastId=(await rows.last().getAttribute('data-result')).slice(6);
  const lastPortrait=await end('end');
  await screen(844,390);
  const lastLandscape=await end('wide');
  await screen(390,844);await last.click();await wait(450);
  assert.equal(await check(),lastId);
  await query.focus();await screen(390,495);
  await shot(p,'keyboard');
  const keyboard=[];
  for(const el of [save,add]){
    await el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await wait(200);keyboard.push(await hit(el));
  }
  const lastKeyboard=await end('last-keyboard');
  await record({id:'TM-038',lastId,lastPortrait,lastLandscape,lastKeyboard,keyboard});
  assert.ok([lastPortrait,lastLandscape,lastKeyboard,...keyboard].every(x=>x.visible));
 }catch(e){await shot(p,'failure');throw e}
}
