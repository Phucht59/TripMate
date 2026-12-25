import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter} from '../m6-meter.mjs';
import {serve,invalidate} from '../../services/api/src/disc/feed.ts';

export async function connectionsTest({db,p,reader,report,shot,wait}){
  const get=(placeId,other={})=>call(reader,'/v1/discovery?'+new URLSearchParams({
    session:randomUUID(),surface:'related',placeId,...other}));
  const anchor='hai-cafe',beach='bai-sao';
  const names=page=>page.items.map(r=>[r.id,r.reason]);
  const cafe=await get(anchor),sea=await get(beach);
  const target=(page,id)=>page.items.find(row=>row.id===id);
  const local=target(cafe,'hoi-an-chua-cau'),coast=target(sea,'son-tra');
  const prior=process.env.TRIPMATE_PILOT_PLACES;
  let hidden;
  const current={session:randomUUID(),placeId:anchor,surface:'related',limit:1};
  const opened=await serve(db,undefined,current);
  assert(opened.nextCursor);
  try{
    process.env.TRIPMATE_PILOT_PLACES='off';
    await assert.rejects(serve(db,undefined,{...current,cursor:opened.nextCursor}),/refresh-discovery/);
    assert.equal((await serve(db,undefined,current)).items.length,0);
    hidden=(await serve(db,undefined,{session:randomUUID(),placeId:anchor,surface:'related'})).items.length;
  }finally{
    if(prior===undefined)delete process.env.TRIPMATE_PILOT_PLACES;
    else process.env.TRIPMATE_PILOT_PLACES=prior;
  }
  report.checks={cafe:names(cafe),beach:names(sea),hidden};
  assert.equal(hidden,0,'an unavailable reference must not produce related cards');
  assert.match(local.reason,/giữa hai ghim/);
  assert.match(coast.reason,/Ảnh.*biển.*Đà Nẵng/);
  assert(!target(cafe,'hoa-lo')&&!target(cafe,anchor)&&!target(sea,beach));
  assert(!target(await get(beach,{destination:'Phú Quốc'}),'son-tra'));
  assert(!target(await get(beach,{topic:'Văn hóa'}),'son-tra'));
  assert(!target(await get(beach,{surface:'before'}),'son-tra'));
  assert(!target(await get('unlisted-place'),'son-tra'));
  assert(!JSON.stringify([cafe,sea]).match(/cosine|siglip|similarity|embedding|lưu cùng/i));
  const meter=installMeter(),flag=process.env.TRIPMATE_DISC_CATALOG_VISUALS;
  report.comparison=[];
  try{
    for(const state of ['off','on']){
      invalidate(db);process.env.TRIPMATE_DISC_CATALOG_VISUALS=state;
      const row=meter.start();
      const entries=await serve(db,undefined,{session:randomUUID(),surface:'related',placeId:beach});
      meter.end();
      const b=target(entries,'son-tra');
      assert.equal(b.reason.startsWith('Ảnh'),state==='on');
      assert.equal(row.writes,0);
      report.comparison.push({state,reason:b.reason,cost:row});
    }
  }finally{
    meter.close();
    if(flag===undefined)delete process.env.TRIPMATE_DISC_CATALOG_VISUALS;
    else process.env.TRIPMATE_DISC_CATALOG_VISUALS=flag;
  }
  assert.deepEqual(report.comparison[0].cost,report.comparison[1].cost);
  for(const width of [320,360,390,768,1280,1440,1528]){
    const [id,href,why]=[320,360,768,1440].includes(width)?[anchor,'hoi-an-chua-cau',local.reason]:[beach,'son-tra',coast.reason];
    const dark=[360,1280].includes(width),larger=[360,768].includes(width);
    await p.emulateMedia({colorScheme:dark?'dark':'light',reducedMotion:'reduce'});
    await p.setViewportSize({width,height:width===1528?647:800});
    await p.goto('/places/'+id);
    if(larger)await p.addStyleTag({content:'html{font-size:125%!important}'});
    const panel=p.locator('.tm-place-links');
    const trigger=panel.getByRole('button',{name:'Trải nghiệm liên quan',exact:true});
    if(width===768)await trigger.press('Enter');else await trigger.click();
    const link=panel.locator('a[href="/places/'+href+'"]');
    await link.waitFor();
    assert((await link.innerText()).includes(why));
    await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(400);await shot('place-'+width);
    assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth));
    const position=(await link.boundingBox()).y;
    if(width===768)await link.press('Enter');else await link.click();
    await p.waitForURL('**/places/'+href);
    await p.locator('.tm-place-links').waitFor();
    assert.equal(await p.locator('.tm-place-links article').count(),0);
    const rechecked=p.waitForResponse(r=>r.url().includes('/v1/discovery?') && r.url().includes('placeId='+id),{timeout:7500}).catch(()=>null);
    await p.goBack();
    const reply=await rechecked;
    assert(reply?.ok(),'Back must request fresh related cards');
    await link.waitFor();await wait(450);
    const after=(await link.boundingBox()).y;
    const focused=await link.evaluate(el=>el===document.activeElement);
    (report.back??=[]).push({width,dark,larger,keyboard:width===768,position,after,focused});
    assert(focused && Math.abs(after-position)<=8,JSON.stringify(report.back));
  }
  await p.setViewportSize({width:390,height:800});
  await p.evaluate(()=>localStorage.setItem('tripmate.language','en'));
  await p.goto('/places/'+beach);
  const panel=p.locator('.tm-place-links');
  await panel.getByRole('button',{name:'Related experiences'}).click();
  const reason='Similar photos · seaside views in Đà Nẵng';
  await panel.getByText(reason,{exact:true}).waitFor();
  await panel.scrollIntoViewIfNeeded();await wait(450);await shot('english');
  await panel.locator('article').filter({hasText:reason}).getByRole('button',{name:/Why this suggestion/}).click();
  await p.getByRole('dialog').getByText(reason,{exact:true}).waitFor();
  await p.getByRole('dialog').getByRole('button',{name:'Hide this place'}).waitFor();
  await p.keyboard.press('Escape');
  await p.getByRole('button',{name:'Data-driven suggestions'}).waitFor();
  assert.equal(await p.locator('button[data-save-kind="place"]').first().innerText(),'Save');
  report.english=true;
  assert(report.screens.every(x=>x.overflow===0));
}
