import assert from 'node:assert/strict';
const before=process.env.TRIPMATE_TM94_BEFORE==='on';
export async function run({p,record,shot,wait}){
 p.setDefaultTimeout(7200);
 const id='vn-bao-tang-quang-ninh';
 const path='/places/'+id;
 const btn=name=>p.getByRole('button',{name,exact:true}).first();
 const practical=p.locator('#practical');
 const facts=()=>practical.locator('[data-fact]').evaluateAll(els=>Object.fromEntries(els.map(e=>[e.dataset.fact,e.dataset.state])));
 const view=async name=>{
   await practical.waitFor();await wait(490);
   await practical.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));await wait(360);
   await shot(p,name);
 };
 try{
  await p.setViewportSize({width:390,height:844});
  if(before){
   await p.goto(path+'?chapter=practical');await view('prior');
   await p.goto(path+'?chapter=reviews');await p.locator('#reviews').waitFor();await wait(530);
   await shot(p,'prior-stars');await record({before:await facts()});return;
  }
  await p.goto('/explore');await p.locator('.tm-moment').first().waitFor();
  const input=p.locator('.tm-explore-search input').first();await input.fill('ha long');
  const card=p.locator('[data-result="place-'+id+'"]');
  const cover=card.locator('a .tm-moment-photo');
  await cover.waitFor();await wait(420);
  await cover.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await wait(420);
  const position=async()=>Math.round((await cover.boundingBox()).y);
  const y=await position();await shot(p,'search');
  await cover.click();await p.waitForURL('**'+path);
  await p.locator('.tm-place-index').waitFor();await wait(460);
  assert.equal(await p.locator('.tm-story-head h1').innerText(),'Bảo tàng Quảng Ninh');
  assert.match(await p.locator('.tm-pin-banner figcaption').innerText(),/Minh họa.*Văn hóa/);
  await shot(p,'museum');
  const index=p.locator('.tm-place-index');
  const openChapter=async id=>{
    const banner=await p.locator('#intro figure').first().elementHandle();
    await index.locator('button[data-chapter="'+id+'"]').click();
    await p.locator('#'+id).waitFor();
    assert.equal(new URL(p.url()).searchParams.get('chapter'),id);
    assert.ok(await banner.evaluate(node=>node.isConnected && node.clientHeight>0),'Persistent place header on '+id);
    assert.deepEqual(await p.locator('.tm-place-sections>section').evaluateAll(rows=>rows.map(el=>el.id)),[id]);
    assert.equal(await index.locator('button[aria-current]').getAttribute('data-chapter'),id);
  };
  assert.ok(await p.locator('.tm-place-stamp-slot button').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight));
  await btn('Mục lục').click();await p.locator('dialog[open]').getByText('Trước khi đi',{exact:true}).first().click();
  await view('practical');
  const sources=practical.locator('.tm-visit-details>summary');
  assert.equal(await practical.locator('.tm-visitor-fact:visible').count(),0);
  const verified=Date.now()-Date.parse('2026-12-27T00:00:00+07:00')>180*86400000?'stale':'checked';
  if(verified==='checked')assert.match(await practical.locator('.tm-visit-highlights').innerText(),/08:00/);
  await sources.click();
  await practical.locator('[data-fact=coordinates] a').waitFor();
  assert.match(await practical.innerText(),/40.000/);
  assert.match(await practical.locator('[data-fact=admission] a').getAttribute('href'),/^https:\/\/travel\.quangninh\.gov\.vn\//);
  assert.deepEqual(await facts(),{hours:verified,admission:verified,coordinates:verified});
  await shot(p,'sources');
  await sources.click();
  assert.match(await practical.locator('[data-fact=coordinates] a').getAttribute('href'),/openstreetmap|wikivoyage/);
  await p.locator('.tm-place-tasks [data-save-kind=place][aria-disabled=false]').click();
  await p.locator('.tm-place-tasks [data-save-kind=place][aria-pressed=true]').waitFor();
  await p.goBack();await p.waitForURL('**'+path);
  await p.locator('.tm-pin-banner').waitFor();
  await p.goBack();await cover.waitFor();await wait(850);
  const delta=Math.abs(await position()-y);
  assert.equal(await input.inputValue(),'ha long');assert.ok(delta<=5,'delta '+delta);
  await record({id:'TM-040',source:true,illustration:true,contents:true,saved:true,query:true,delta});
  await p.setViewportSize({width:1440,height:900});
  const recent=new Date(Date.now()-86400000).toISOString().slice(0,10);
  const stale='2020-01-01';
  const fresh={checkedAt:recent,editorial:true},expired={checkedAt:stale,editorial:true};
  const plain=await p.request.get('/v1'+path);
  const data=await plain.json();assert.ok(data.evidence.coordinates.link);
  await p.route('**/v1'+path,r=>r.fulfill({json:{...data,hours:null,admission:null,evidence:{
   hours:{checkedAt:null},admission:{checkedAt:null},coordinates:{...data.evidence.coordinates,checkedAt:null}
  }}}),{times:1});
  await p.goto(path+'?chapter=practical');await view('missing');
  assert.equal(await p.locator('.tm-visit-summary,.tm-visit-highlights').count(),0);
  await sources.click();await practical.locator('[data-fact=coordinates]').waitFor();
  assert.match(await practical.innerText(),/Chưa xác nhận giờ mở cửa và giá vé/);
  assert.deepEqual(await facts(),{coordinates:'undated'});
  const variants=[
    ['mixed',{hours:fresh,admission:expired,coordinates:fresh},true],
    ['expired',{hours:expired,admission:fresh,coordinates:expired},false],
    ['disputed',{hours:fresh,admission:fresh,coordinates:{...fresh,disputed:true}},false],
    ['no-point',{hours:fresh,admission:fresh,coordinates:fresh},false],
  ];
  const checks=[];
  for(const [name,evidence,allowed] of variants){
   await p.route('**/v1'+path,r=>r.fulfill({json:{...data,hours:'[Thử] 08h–16h',admission:'[Thử] 25.000 ₫',
     evidence,coordinates:name==='no-point'?null:data.coordinates}}),{times:1});
   await p.goto(path+'?chapter=practical');await view(name);
   const states=await facts();
   const highlights=practical.locator('.tm-visit-highlights');
   assert.equal(await highlights.isVisible(),true);
   const visible=await highlights.innerText();
   assert.equal(visible.includes('08h–16h'),states.hours==='checked');
   assert.equal(visible.includes('25.000 ₫'),states.admission==='checked');
   assert.equal(await practical.locator('.tm-visit-map').isVisible(),allowed);
   assert.equal(await p.locator('.tm-visit-summary strong').count(),await highlights.locator('strong').count());
   await sources.focus();await p.keyboard.press('Enter');
   await practical.locator('[data-fact=hours]').waitFor();
   assert.equal(await highlights.isVisible(),false);
   assert.match(await practical.innerText(),/08h–16h/);
   assert.match(await practical.innerText(),/25.000 ₫/);
   if(name==='mixed'||name==='expired')assert.match(await practical.innerText(),/Đã quá hạn kiểm tra/);
   if(name==='disputed')assert.match(await practical.innerText(),/Đang kiểm tra lại/);
   if(name==='no-point')assert.equal(await practical.locator('[data-fact=coordinates]').count(),0);
   await shot(p,name+'-details');
   assert.equal(await p.locator('.tm-directions').count(),Number(allowed));
   if(name==='mixed')assert.deepEqual(states,{hours:'checked',admission:'stale',coordinates:'checked'});
   if(name==='expired')assert.deepEqual(states,{hours:'stale',admission:'checked',coordinates:'stale'});
   checks.push({name,states,allowed});
  }
  await record({id:'TM-041',realCatalog:verified,missingVariant:true,simulatedDetailResponses:checks});
  for(const width of [390,1440,320]){
    await p.setViewportSize({width,height:width===320?664:width===390?844:900});
    await p.goto('/places/hoi-an');
    const hero=p.locator('.tm-photo-launch');
    const angles=p.locator('.tm-angle-switch button[aria-pressed]');
    await hero.waitFor();
    await hero.locator('img').evaluate(el=>el.decode());
    await wait(400);
    await shot(p,'cover-'+width);
    await hero.press('ArrowRight');
    await p.waitForFunction(()=>document.querySelectorAll('.tm-angle-switch button[aria-pressed]')[1]?.getAttribute('aria-pressed')==='true');
    await hero.press('ArrowLeft');
    assert.equal(await angles.first().getAttribute('aria-pressed'),'true');
    await openChapter('experiences');
    const tip=p.locator('.tm-experience-list article');
    assert.equal(await tip.count(),1);
    const first=await tip.getAttribute('id');
    await p.locator('.tm-note-rail button').nth(1).click();
    await p.waitForURL(/note=/);
    assert.notEqual(await tip.getAttribute('id'),first);
    assert.equal(await tip.getAttribute('id'),'note-'+new URL(p.url()).searchParams.get('note'));
    await p.goBack();await p.waitForURL('**?chapter=experiences');
    assert.equal(await tip.getAttribute('id'),first);
    await hero.press('ArrowRight');
    assert.equal(await angles.nth(1).getAttribute('aria-pressed'),'true');
    await openChapter('practical');
    await openChapter('questions');
    await openChapter('reviews');
    await openChapter('guide');
    await openChapter('stories');
    await openChapter('postcard');
    assert.equal(await angles.nth(1).getAttribute('aria-pressed'),'true','Changing chapters keeps the selected photo');
    const art=p.locator('#postcard canvas');
    await p.locator('#postcard .tm-start-card').click();
    const save=p.locator('.tm-print-postcard:enabled');
    await save.waitFor();
    const artwork=()=>art.evaluate(c=>c.toDataURL());
    const old=await artwork();
    await p.locator('.tm-postcard-edit [aria-pressed]').last().click();
    await save.waitFor();
    const dusk=await artwork();
    assert.ok(dusk!==old);
    await p.locator('.tm-postcard-edit input').fill('Hẹn nhau bên sông Hoài nhé!');
    assert.ok(dusk!==await artwork());
    await wait(320);
    await shot(p,'card-'+width);
    const [file]=await Promise.all([p.waitForEvent('download'),save.click()]);
    assert.equal(file.suggestedFilename(),'TripMate-hoi-an.png');
    const {default:sharp}=await import('sharp');
    const meta=await sharp(await file.path()).metadata();
    assert.deepEqual([meta.width,meta.height,meta.format],[1500,1000,'png']);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.goto('/places/hoi-an?chapter=postcard');
    await p.locator('#postcard').waitFor();await wait(450);
    const direct=await p.evaluate(()=>{
      const nav=document.querySelector('.tm-place-index').getBoundingClientRect();
      return !!document.querySelector('#intro .tm-place-hero') && nav.top>=-1 && nav.bottom<innerHeight*.52 &&
        document.querySelector('#postcard').getBoundingClientRect().top<innerHeight*.55;
    });
    assert.ok(direct,'Postcard and chapter controls visible on arrival at '+width);
    await record({width,postcard:true,exported:true,angles:true,direct});
  }
 }catch(e){await shot(p,'failure');throw e}
}
