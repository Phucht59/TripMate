import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

import {execFileSync} from 'node:child_process';
const recovery=process.argv.includes('--review-drafts');
const visit=recovery||process.argv.includes('--visit');
const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({plugins:visit&&phase==='before'?[{
 name:'visit-before',enforce:'pre',
 load(id){
  if(recovery){
   const file=id.split('/apps/web/src/')[1];
   if(['features/Explore.tsx','state/workspace.ts'].includes(file))return execFileSync('git',['show','54a2449:src/apps/web/src/'+file],{encoding:'utf8'});
   return;
  }
  if(id.endsWith('/features/Explore.tsx'))return execFileSync('git',['show','ae0f961:src/apps/web/src/features/Explore.tsx'],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4196,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir=(recovery||process.argv.includes('--regression')?'.local/launch/catalog-regression/':'../docs/refinement/')+(visit?'visit':'places')+'/'+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{

  const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>report.errors.push(e.message));
  const tip='Buổi sáng dễ đi bộ hơn. Mình dành khoảng hai tiếng ở đây.';
  const author={handle:'lan',displayName:'Lan'};
  const entry={id:'one',author,text:tip,stars:4,updatedAt:1770000000000};
  let puts=0, body,remote;
  await p.route('**/assets/catalog/missing.webp',r=>r.fulfill({status:404}));
  const cases={
   full:{hours:'08:00 – 17:30',admission:'60.000 ₫',coordinates:[15.88,108.33]},
   hours:{hours:'08:00 – 17:30',coordinates:[0,0]},
   price:{admission:'60.000 ₫',coordinates:[0,10]},
   missing:{coordinates:null,photo:'/assets/catalog/missing.webp'},
   unknown:{coordinates:[15.88,108.33]}
  };
  await p.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const id=path.split('/')[2];
   const detail={...place,id,photoCredit:{url:'https://example.test',author:'Demo',license:'QA'},...cases[id]};
   if(path.endsWith('/review')){
    puts++;body=r.request().postDataJSON();
    return puts===1?r.fulfill({status:503,json:{code:'authority-unavailable'}}):r.fulfill({json:{ok:true}});
   }
   const data={
    '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}},
    '/places':list(url.searchParams.has('query')?[]:[{...place,photo:'/assets/catalog/missing.webp'}]),
    ['/places/'+id]:detail,
    ['/places/'+id+'/reviews']:{ownReview:puts>1&&(!recovery||id==='full')?{...body,updatedAt:2}:id==='full'?remote??null:null,...list(id==='full'?[entry]:id==='unknown'&&puts>1?[{...entry,...body,author:{...author,handle:'linh'}}]:[])},
    '/guides':list(url.searchParams.get('placeId')==='unknown'?[guide]:[]),
    '/guides/lanterns':guide,
   };
   await r.fulfill({json:data[path]??list([])});
  });
  await p.goto('http://127.0.0.1:4196/explore');
  await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
  const go=path=>p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));scrollTo(0,0)},path);
  const button=name=>p.getByRole('button',{name,exact:true});
  if(recovery){
   const session=uid=>p.evaluate(async uid=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');
     const {useSession}=await import('/src/lib/session.ts');
     useWorkspace.getState().setActor(uid);
     useSession.setState(s=>({user:{uid,getIdToken:async()=>'local'},verified:true,generation:s.generation+1}));
   },uid);
   const visitPlace=id=>p.evaluate(id=>{
     history.pushState({key:id,idx:(history.state?.idx??0)+1},'','/places/'+id);
     dispatchEvent(new PopStateEvent('popstate',{state:history.state}));
   },id);
   const editor=p.locator('.tm-review-editor');
   const text=editor.locator('textarea'),length=editor.locator('select');
   const open=async()=>{
     await button('Đánh giá').click();
     await text.waitFor();
     await editor.evaluate(el=>el.scrollIntoView({block:'center'}));
     await p.waitForTimeout(250);
   };
   const write=async(stars,value,note)=>{
     await editor.locator('input[value="'+stars+'"]').check();
     await length.selectOption(value);
     await text.fill(note);
   };
   await session('linh');
   await visitPlace('full');
   await open();
   const note='Đến lúc 7 giờ, phố còn vắng. Nên đi bộ dọc bờ sông.';
   await write(4,'2to4h',note);
   await button('Gửi đánh giá').click();
   await editor.locator('[role=alert]').waitFor();
   assert.equal(puts,1);
   await visitPlace('unknown');
   await p.waitForURL('**/places/unknown');
   await open();
   assert.equal(await text.inputValue(),'');
   await write(3,'1to2h','Hẹn lần sau');
   await p.goBack();
   await p.waitForURL('**/places/full');
   await open();
   const retained=await text.inputValue()===note;
   console.log('RETURN',phase,engine.name(),theme,retained);
   await p.reload();
   await session('linh');
   await open();
   if(engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-review-draft-'+phase+'.png'});
   assert.equal(retained,phase==='after');
   assert.equal(await text.inputValue(),phase==='after'?note:'');
   assert.equal(puts,1);
   if(phase==='before')return;
   assert.equal(await length.inputValue(),'2to4h');
   assert(await editor.locator('input[value="4"]').isChecked());
   await button('Bỏ nháp').click();
   assert.equal(await text.inputValue(),'');
   await button('Hoàn tác').click();
   assert.equal(await text.inputValue(),note);
   remote={stars:3,text:'Đã cập nhật trên máy khác',updatedAt:1};
   await p.reload();
   await session('linh');
   await open();
   await editor.getByText(remote.text).waitFor();
   assert(await button('Cập nhật đánh giá').isDisabled());
   assert.equal(await text.inputValue(),note);
   assert.equal(puts,1);
   await button('Sửa tiếp bản nháp').click();
   await button('Cập nhật đánh giá').click();
   await p.getByText('Đã lưu đánh giá của bạn.').waitFor();
   assert.equal(puts,2);
   assert.equal(body.baseUpdatedAt,1);
   assert.equal(body.text,note);
   assert.equal(body.stars,4);
   assert.equal(body.visitLength,'2to4h');
   const saved=()=>p.evaluate(()=>sessionStorage.getItem('tripmate.tab.reviews.v1'));
   assert(!((await saved())??'').includes(note));
   await visitPlace('unknown');
   await open();
   assert.equal(await text.inputValue(),'Hẹn lần sau');
   await session('other');
   await open();
   assert.equal(await text.inputValue(),'');
   assert.equal(await saved(),null);
   assert.deepEqual(report.errors,[]);
   console.log('PASS review recovery',engine.name(),theme);
   return;
  }
  async function measure(state){
   await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);
   for(const width of [390,320,768,1024,1440,2560]){
    await p.setViewportSize({width,height:844});await p.waitForTimeout(65);
    const row=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,
     broken:document.querySelector('.tm-place-hero img')?.naturalWidth===0,
     maps:document.querySelectorAll('a[href*="openstreetmap"],a[href*="maps/search"]').length}));
    report.states.push({state,width,...row});
    if(width===390||width===1440&&['unknown','full','review'].includes(state))await p.screenshot({path:dir+'/'+state+width+'.png'});
    if(phase==='after'){
     assert(row.overflow<=1&&!row.broken,JSON.stringify({state,width,...row}));
     if(state in cases||state==='manual')assert.equal(row.maps,['full','price','unknown'].includes(state)?1:0);
    }
   }
   await p.setViewportSize({width:390,height:844});
  }
  if(visit){
   entry.visitLength='1to2h';
   await go('/places/full');
   const insight=p.locator('.tm-place-insight');
   await insight.waitFor();
   await insight.evaluate(e=>e.scrollIntoView({block:'center'}));
   await measure('insight');
   await button('Đọc đánh giá').click();
   const editor=p.locator('.tm-review-editor');
   await editor.evaluate(e=>e.scrollIntoView({block:'center'}));
   await measure('editor');
   if(phase==='after'){
    const select=editor.locator('select[name=visitLength]');
    assert.equal(await select.inputValue(),'');
    await select.selectOption('2to4h');
    await editor.locator('input[value="4"]').check();
    await editor.locator('textarea').fill(tip);
    await button('Gửi đánh giá').click();
    await editor.locator('[role=alert]').waitFor();
    await button('Cẩm nang').click();await button('Đánh giá').click();
    assert.equal(await select.inputValue(),'2to4h');
    await button('Gửi đánh giá').click();await button('Cập nhật đánh giá').waitFor();
    assert.equal(body.visitLength,'2to4h');
    await p.evaluate(async()=>{const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select('en')});
    await p.locator('.tm-place-review').getByText(/1–2 hours/).waitFor();
    await editor.evaluate(e=>e.scrollIntoView({block:'center'}));
    await measure('english');
    await select.selectOption('');
    await editor.locator('button[type=submit],button.tm-primary').click();
    await p.waitForFunction(()=>document.querySelector('.tm-review-editor button.tm-primary:not(:disabled)'));
    assert.equal(body.visitLength,null);
    report.retryAndClear=puts;
   }
   assert.deepEqual(report.errors,[]);
   await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
   console.log(engine.name(),theme,report.states.length);
   return;
  }
  if(phase==='after'){
   const tile=p.locator('.tm-place-card');
   await tile.locator('.tm-place-placeholder').waitFor();
   assert((await tile.innerText()).includes(place.name));
   await p.screenshot({path:dir+'/tile.png'});
   const long='z'.repeat(100);
   await p.locator('.tm-explore-search input').fill(long);
   await p.locator('.tm-manual-destination a').waitFor();
   await p.screenshot({path:dir+'/long.png'});
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   if(overflow>1)console.log(await p.evaluate(()=>[...document.querySelectorAll('main *')].filter(x=>x.getBoundingClientRect().right>innerWidth+1&&!x.closest('.tm-explore-filters')).slice(-6).map(x=>[x.tagName,x.className,x.clientWidth,getComputedStyle(x).whiteSpace])));
   assert(overflow<=1,String(overflow));
  }
  await p.locator('.tm-explore-search input').fill('zzzzzzzzz');
  const add=p.locator('a[href*="/trips/new?destination=zzzzzzzzz"]');
  await add.waitFor();await measure('manual');
  await add.click();await p.locator('input[name=destination]').waitFor();await measure('trip');
  assert.equal(await p.locator('input[name=destination]').inputValue(),'zzzzzzzzz');
  if(phase==='after'){
   assert(await p.locator('.tm-manual-hint').isVisible());
   await p.getByRole('link',{name:'Quay lại Khám phá'}).click();
   await add.waitFor();
   assert.equal(await p.locator('.tm-explore-search input').inputValue(),'zzzzzzzzz');
  }
  for(const [id,meta] of Object.entries(cases)){
   await go('/places/'+id);
   await p.locator('.tm-place-information').waitFor();
   await measure(id);
   if(phase==='after'){
    const facts=p.locator('.tm-place-information dd');
    const hasMap=meta.coordinates?.some(n=>n!==0)??false;
    const expected=meta.hours||meta.admission
      ? [meta.hours??'Chưa xác nhận',meta.admission??'Chưa xác nhận']
      : ['Chưa xác nhận'];
    if(expected.length===1)assert.match(await p.locator('.tm-place-information dt').first().innerText(),/Giờ mở cửa và giá vé/);
    if(!hasMap)expected.push('Chưa có tọa độ');
    assert.deepEqual(await facts.allInnerTexts(),expected);
    assert.equal(await p.locator('.tm-open-map').count(),hasMap?1:0);
    if(hasMap)assert.equal(await p.locator('.tm-open-map').getAttribute('href'),
      'https://www.openstreetmap.org/?mlat='+meta.coordinates[0]+'&mlon='+meta.coordinates[1]);
    if(id==='full'){
     assert((await p.locator('.tm-place-insight').innerText()).includes(tip));
     await button('Đọc đánh giá').click();
     await p.locator('.tm-place-review').waitFor();
     assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Đánh giá');
    }
    if(id==='missing')assert.equal(await p.locator('.tm-place-hero figcaption').count(),0);
   }
  }
  if(phase==='after'){
   await p.locator('.tm-place-insight a[href="/guides/lanterns"]').click();
   await p.waitForURL('**/guides/lanterns');
   await p.locator('.tm-guide-nav').getByRole('button',{name:'Địa điểm',exact:true}).click();
   await p.waitForURL('**/places/unknown');
  }
  await button('Đánh giá').click();await p.locator('.tm-rating').waitFor();await measure('review');
  if(phase==='after'){
   await p.locator('.tm-rating input[value="4"]').check();
   const note=p.locator('textarea[name=text]');
   await note.fill(tip);await button('Gửi đánh giá').click();
   await p.locator('[role=alert]').waitFor();
   await button('Cẩm nang').click();
   await button('Đánh giá').click();
   assert.equal(await note.inputValue(),tip);
   assert(await p.locator('.tm-rating input[value="4"]').isChecked());
   await p.locator('[role=alert]').evaluate(e=>e.scrollIntoView({block:'center'}));
   await p.screenshot({path:dir+'/retry.png'});
   await button('Gửi đánh giá').click();await button('Cập nhật đánh giá').waitFor();
   assert.deepEqual(body,{stars:4,text:tip,baseUpdatedAt:null});
   report.retry=puts;
   await p.evaluate(async()=>{const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select('en')});
   await p.locator('.tm-place-information').getByText('Hours and admission',{exact:true}).waitFor();
   await p.evaluate(()=>scrollTo(0,0));
   await p.screenshot({path:dir+'/english.png'});
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.states.length);
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{for(const theme of ['dark','light'])await check(engine,theme)}));
}finally{await server.close()}
