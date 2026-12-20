import {changeVisibility} from './page-transition.mjs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const denial=process.argv.includes('--list-denial');
const revoke=process.argv.includes('--revoke');
const suspend=process.argv.includes('--suspend');
const nested=suspend||process.argv.includes('--nested');
const drop=process.argv.includes('--discard');
const selection=process.argv.includes('--selection');
const server=await createServer({plugins:denial&&phase==='before'?[{
 name:'memory-list-before',enforce:'pre',load(id){
  if(id.endsWith('/features/TripMemories.tsx'))return execFileSync('git',['show','e06212d:src/apps/web/src/features/TripMemories.tsx'],{encoding:'utf8'});
 }
}]:selection&&phase==='before'?[{
 name:'memory-selection-before',enforce:'pre',load(id){
  const file=id.split('/apps/web/src/')[1];
  if(['features/TripMemories.tsx','field-notes.css'].includes(file))return execFileSync('git',['show','8e30642:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:suspend&&phase==='before'?[{
 name:'before-dialog',enforce:'pre',load(id){
  if(id.endsWith('/components/tripmate/Controls.tsx'))return execFileSync('git',['show','81973cb:src/apps/web/src/components/tripmate/Controls.tsx'],{encoding:'utf8'});
 }
}]:revoke&&phase==='before'?[{
 name:'memory-before',enforce:'pre',load(id){
  if(id.endsWith('/features/TripMemories.tsx'))return execFileSync('git',['show','216d7e0:src/apps/web/src/features/TripMemories.tsx'],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir=(denial?'.local/launch/v4-memory-list/':selection?'.local/launch/v4-memory-selection/':suspend?'.local/launch/v4-memory-resume/':revoke?'.local/launch/v4-memory-revoke/'+(drop?'discard/':nested?'nested/':'trip/'):process.argv.includes('--local')?'.local/launch/v4-memory-check/':'../docs/refinement/memories/')+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{

  const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>report.errors.push(e.message));
  const photo=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
  const trip={id:'demo',title:'Hội An',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',state:'OPEN',revision:1};
  const memory={id:'sunset',tripId:'demo',stopId:'walk',title:'Dạo phố lúc lên đèn',note:'Một tối cạnh sông Hoài.',mediaIds:['one','two','three'],placeId:place.id,timezone:trip.timezone,visitedAt:1782340000000};
  if(suspend)memory.mediaIds=['one'];
  let release;
  const hold=new Promise(resolve=>{release=resolve});
  const reads={one:0,two:0,three:0};
  let deny=false,hidden=false,lists=0,checks=0,writes=0;
  const proof=Promise.withResolvers(),late=Promise.withResolvers();
  await p.route('**/assets/catalog/missing.webp',r=>r.fulfill({status:404}));
  await p.route('**/v1/**',async r=>{
   const path=new URL(r.request().url()).pathname.slice(3);
   if(r.request().method()!=='GET')writes++;
   if(denial){
     const params=new URL(r.request().url()).searchParams;
     if(path==='/trips/demo'&&hidden){checks++;await proof.promise}
     if(path==='/memories'&&params.get('tripId')==='demo'){
       if(!params.has('cursor'))return r.fulfill({json:{items:[memory],nextCursor:'next'}});
       if(!deny){deny=true;return r.fulfill({status:503,json:{code:'authority-unavailable'}})}
       await late.promise;
       hidden=true;
       return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }
   }
   if(suspend&&path==='/trips/demo'){
     checks++;
     await proof.promise;
     if(checks===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     if(hidden)return r.fulfill({status:404,json:{code:'unavailable'}});
   }
   if(path==='/memories/sunset'){
    checks++;
    if(revoke){
      await proof.promise;
      if(!hidden&&checks===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
      if(hidden)return r.fulfill({status:404,json:{code:'unavailable'}});
    }
    return r.fulfill({json:memory});
   }
   if(path.includes('/media/')){
    const id=path.split('/').at(-1);reads[id]++;
    if(selection||denial||process.argv.includes('--visited-guide'))return r.fulfill({body:photo,contentType:'image/webp'});
    await hold;
    if(revoke&&id==='three')await late.promise;
    if(!revoke&&id==='two'&&reads[id]===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
    if(deny&&id==='one')return r.fulfill({status:404,json:{code:'unavailable'}});
    if(id==='three'&&!process.argv.includes('--conflict'))return r.fulfill({status:403,json:{code:'unavailable'}});
    return r.fulfill({body:photo,contentType:'image/webp'});
   }
   if(path==='/memories')lists++;
   const data={
    '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}},
    '/trips/demo':{trip,role:hidden&&(revoke||denial)?'VIEWER':'EDITOR',activities:[]},
    '/trips':list(hidden?[]:[{available:true,trip,id:'demo',role:'EDITOR'}]),
    '/places':list([{...place,photo:'/assets/catalog/missing.webp'}]),
    '/memories':list(hidden?[]:[memory,{...memory,id:'second',note:'',title:'Qua cầu',mediaIds:[]}]),
   };
   await r.fulfill({json:data[path]??list([])});
  });
  await p.goto('http://127.0.0.1:4198'+(nested?'/profile?tab=memories':'/trips/demo/memories'));
  const session=async generation=>p.evaluate(async generation=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh'+generation,getIdToken:async()=>'local'},verified:true,generation})},generation);
  if(process.argv.includes('--visited-guide'))await p.evaluate(async()=> (await import('/src/state/workspace.ts')).useWorkspace.getState().setActor('linh1'));
  await session(1);
  if(nested)await p.locator('.tm-album-open').click();
  const card=p.locator('.tm-memory-card').first(),grid=card.locator('.tm-media-grid');
  await grid.waitFor();await p.evaluate(()=>document.fonts.ready);
  if(process.argv.includes('--visited-guide')){
    const other=p.locator('.tm-memory-card').nth(1);
    await other.getByRole('checkbox').check();
    await card.getByRole('checkbox').check();
    const order=p.locator('.tm-visit-order');
    await order.getByRole('button',{name:'Đưa lên · '+memory.title}).click();
    assert.deepEqual(await order.locator('li>span').allInnerTexts(),[memory.title,'Qua cầu']);
    assert(!((await order.innerText()).includes(memory.note)));
    await grid.locator('img').first().waitFor();
    await order.evaluate(el=>el.scrollIntoView({block:'center'}));
    await p.waitForTimeout(400);
    for(const width of [320,768,1440,390]){
      await p.setViewportSize({width,height:844});
      assert(await order.evaluate(el=>[...el.querySelectorAll('li>span,button')].every(node=>{
      const box=node.getBoundingClientRect();
      return box.width>0 && box.height>0 && box.right<=innerWidth && getComputedStyle(node).visibility==='visible';
      })));
    }
    await order.evaluate(el=>el.scrollIntoView({block:'center'}));
    await p.screenshot({path:dir+'/ordered.png'});
    await p.getByRole('button',{name:/Sắp xếp và viết cẩm nang/}).click();
    await p.locator('.tm-write-guide').waitFor();
    const draft=await p.evaluate(async()=> (await import('/src/state/workspace.ts')).useWorkspace.getState().guideDraft);
    assert.equal(draft.days[0].stops[0].title,memory.title);
    assert.equal(draft.days[0].stops[1].title,'Qua cầu');
    assert(!JSON.stringify(draft).includes(memory.id));
    assert(!JSON.stringify(draft).includes(String(memory.visitedAt)));
    assert(!JSON.stringify(draft).includes(memory.note));
    assert.deepEqual(report.errors,[]);
    console.log('PASS visited guide',engine.name(),theme);
    return;
  }
  if(denial){
   const more=p.getByRole('button',{name:'Tải thêm',exact:true});
   await more.click();
   await p.locator('[role=alert]').first().waitFor();
   assert(await card.isVisible());
   assert.equal(checks,0);
   await more.click();
   await card.getByRole('button',{name:'Thêm ảnh hoặc ghi chú'}).click();
   const field=p.locator('dialog textarea');
   await field.fill('Gặp nhau ở bến sau');
   const refused=p.waitForResponse(r=>r.url().includes('cursor=next')&&r.status()===404);
   late.resolve();
   await refused;
   if(phase==='before'){
     await p.getByText('Nội dung này hiện không khả dụng.').first().waitFor();
     assert.equal(await field.inputValue(),'Gặp nhau ở bến sau');
   }else{
     await field.waitFor({state:'hidden'});
     if(nested)await p.locator('.tm-album-open').waitFor({state:'detached'});
     assert(!await field.isVisible());
     assert(!await card.isVisible());
     assert.equal(checks,Number(!nested));
     if(nested)assert.equal(await p.locator('.tm-album-open').count(),0);
   }
   proof.resolve();
   if(phase==='after'&&!nested)await p.getByText('Kỷ niệm không khả dụng trong chế độ Chỉ xem.').waitFor();
   if(engine===chromium&&theme==='dark'&&!nested)await p.screenshot({path:'.local/launch/v4-memory-list-'+phase+'.png'});
   assert.equal(writes,0);
   assert.deepEqual(report.errors,[]);
   console.log('PASS memory list',engine.name(),phase,theme,nested?'profile':'trip');
   return;
  }
  if(selection){
   const dialog=p.locator('dialog');
   const picker=dialog.locator('input[type=file]');
   const previews=dialog.locator('.tm-memory-selection img');
   const save=dialog.locator('button[type=submit]');
   const file=name=>'apps/web/public/assets/catalog/'+name+'.webp';
   for(const vi of [true,false]){
    await p.evaluate(async lang=>(await import('/src/lib/language.ts')).useLanguage.getState().select(lang),vi?'vi':'en');
    await p.setViewportSize({width:390,height:844});
    await card.getByRole('button',{name:vi?'Thêm ảnh hoặc ghi chú':'Add a photo or note'}).click();
    const note=dialog.locator('textarea');
    await note.fill('Giữ lại ảnh buổi chiều');
    await picker.setInputFiles([file('hoi-an'),file('da-lat')]);
    await picker.setInputFiles(file('ha-long'));
    await previews.first().waitFor();
    const count=phase==='before'?1:3;
    assert.equal(await previews.count(),count);
    await previews.evaluateAll(images=>Promise.all(images.map(im=>im.decode())));
    await p.screenshot({path:dir+'/'+(vi?'vi':'en')+'.png'});
    if(phase==='after'){
      const remove=dialog.locator('.tm-memory-selection button');
      assert.equal(await remove.count(),3);
      const urls=()=>previews.evaluateAll(ims=>ims.map(im=>im.src));
      const initial=await urls();
      await remove.nth(1).click();
      assert.deepEqual(await urls(),[initial[0],initial[2]]);
      assert(!await p.evaluate(url=>fetch(url).then(()=>true,()=>false),initial[1]));
      await picker.setInputFiles(Array(16).fill(file('da-lat')));
      await dialog.locator('[role=alert]').waitFor();
      assert.deepEqual(await urls(),[initial[0],initial[2]]);
      assert(await save.isEnabled());
      await picker.setInputFiles(Array(15).fill(file('da-lat')));
      assert.equal(await previews.count(),17);
      assert.equal(await dialog.locator('[role=alert]').count(),0);
      assert(!await dialog.getByRole('button',{name:vi?'Thêm ảnh':'Add photos',exact:true}).isVisible());
      for(const [width,height] of [[320,568],[568,320],[1440,900]]){
        await p.setViewportSize({width,height});
        await remove.last().click({trial:true});
        assert(await dialog.evaluate(el=>[el,el.querySelector('.tm-dialog-body')].every(n=>n.scrollWidth<=n.clientWidth+1)));
      }
      await dialog.getByRole('button',{name:vi?'Bỏ ảnh vừa chọn':'Clear selected photos'}).click();
      assert.equal(await previews.count(),0);
      await picker.setInputFiles(file('hoi-an'));
      assert.equal(await previews.count(),1);
    }
    assert.equal(await note.inputValue(),'Giữ lại ảnh buổi chiều');
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
   }
   assert.deepEqual(report.errors,[]);
   assert.equal(writes,0);
   console.log('PASS selection',phase,engine.name(),theme,'vi/en');
   release();
   return;
  }
  if(suspend){
   release();
   await grid.locator('img').evaluate(img=>img.decode());
   const source=await grid.locator('img').getAttribute('src');
   await card.getByRole('button',{name:'Thêm ảnh hoặc ghi chú'}).click();
   const field=p.locator('dialog textarea');
   await field.fill('Chưa ghi');
   const persisted=theme==='light';
   await changeVisibility(p,true,persisted);
   assert(!await field.isVisible());
   assert(!await p.locator('.tm-album-open').isVisible());
   await changeVisibility(p,false,persisted);
   await p.waitForTimeout(400);
   assert.equal(checks,1);
   assert.equal(reads.one,1);
   assert(!await field.isVisible()&&!await card.isVisible());
   assert(!await p.evaluate(url=>fetch(url).then(()=>true,()=>false),source));
   proof.resolve();
   const retry=p.locator('[role=alert] button');
   await retry.waitFor();
   assert(!await field.isVisible());
   await retry.click();
   await field.waitFor();
   await p.waitForTimeout(300);
   await p.screenshot({path:dir+'/resume.png'});
   const editable=await field.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
   });
   console.log('HIT',engine.name(),theme,phase,editable);
   if(phase==='before'){assert(!editable);return;}
   assert(editable);
   await field.click({timeout:2500});
   assert.equal(await field.inputValue(),'Chưa ghi');
   await field.press('End');
   await p.keyboard.insertText(' xong');
   assert.equal(await field.inputValue(),'Chưa ghi xong');
   await grid.locator('img').evaluate(img=>img.decode());
   assert.equal(reads.one,2);
   assert.equal(checks,2);
   hidden=true;
   await changeVisibility(p,true,persisted);
   await changeVisibility(p,false,persisted);
   await field.waitFor({state:'detached'});
   await p.waitForTimeout(400);
   assert.equal(checks,3);
   assert.equal(lists,5);
   assert.equal(reads.one,2);
   assert.equal(await p.locator('dialog,.tm-trip-album').count(),0);
   assert.equal(writes,0);
   assert.deepEqual(report.errors,[]);
   console.log('RESUME',engine.name(),theme,checks,reads.one,lists);
   return;
  }
  if(revoke){
   release();
   await grid.locator('img').nth(1).evaluate(img=>img.decode());
   const sources=await grid.locator('img').evaluateAll(nodes=>nodes.map(img=>img.src));
   const note=card.locator('.tm-journal-note'),field=p.locator('dialog textarea');
   if(theme==='dark'){
     await card.getByRole('button',{name:'Thêm ảnh hoặc ghi chú'}).click();
     await field.fill('Gặp nhau ở bến sau');
   }else{
     await grid.locator('.tm-memory-open').first().click();
     await p.locator('.tm-memory-view img').waitFor();
   }
   hidden=theme==='light';
   late.resolve();
   if(phase==='after')await p.locator('.tm-memory-check').waitFor();
   await p.waitForTimeout(500);
   const exposure=await p.locator('.tm-journal-note,.tm-memory-card h3,.tm-memory-card img,dialog textarea,.tm-memory-view img').evaluateAll(nodes=>
     nodes.filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility==='visible').length);
   console.log('CHECK',engine.name(),theme,phase,checks,exposure);
   await p.screenshot({path:dir+'/pending.png'});
   assert.equal(exposure>0,phase==='before');
   assert.equal(checks,phase==='before'?0:1);
   proof.resolve();
   if(phase==='before')return;
   if(hidden){
     await p.locator('.tm-memory-card, .tm-memory-view, .tm-trip-album').first().waitFor({state:'detached'});
     await p.waitForTimeout(350);
     assert.equal(await p.locator('.tm-memory-card, .tm-memory-view, .tm-trip-album, dialog').count(),0);
     for(const url of sources)assert.equal(await p.evaluate(url=>fetch(url).then(()=>true,()=>false),url),false);
   }else{
     const retry=p.locator('[role=alert] button');
     await retry.waitFor();
     assert(!await field.isVisible()&&!await note.isVisible());
     if(drop){
       await p.evaluate(async()=>(await import('/src/lib/language.ts')).useLanguage.getState().select('en'));
       await p.getByRole('button',{name:'Check & retry'}).waitFor();
     }
     await p.keyboard.press('Escape');
     const discard=p.getByRole('alertdialog');
     await discard.waitFor();
     assert(!await field.isVisible());
     if(drop){
       await discard.getByText('Closing now will discard the unsaved note and photos.').waitFor();
       await discard.getByRole('button',{name:'Discard draft'}).click();
       await discard.waitFor({state:'detached'});
       assert.equal(await field.count(),0);
       assert.equal(await note.count(),0);
       await p.getByRole('button',{name:'Check & retry'}).click();
       await note.waitFor();
       await card.getByRole('button',{name:'Add a photo or note'}).click();
       assert.equal(await field.inputValue(),memory.note);
       assert.equal(writes,0);
       assert.deepEqual(report.errors,[]);
       console.log('PASS discard',engine.name(),checks);
       return;
     }
     await discard.getByRole('button',{name:'Giữ lại'}).click();
     await discard.waitFor({state:'detached'});
     await retry.click();
     await field.waitFor();
     assert.equal(await field.inputValue(),'Gặp nhau ở bến sau');
     assert.equal(checks,2);
     await p.keyboard.press('Escape');
     await field.waitFor({state:'detached'});
     await note.waitFor();
     assert.deepEqual(reads,{one:1,two:1,three:1});
   }
   await p.screenshot({path:dir+'/result.png'});
   assert.equal(writes,0);
   assert.deepEqual(report.errors,[]);
   console.log('PASS',engine.name(),theme,checks,reads);
   return;
  }
  if(process.argv.includes('--conflict')){
   release();
   const journal=p.locator('dialog');
   const field=journal.locator('textarea');
   let writes=0, reads=0;
   await p.route('**/v1/memories/sunset',async route=>{
     if(route.request().method()==='PUT'){
       writes++;
       return route.fulfill({status:409,json:{code:'conflict',currentRevision:2,requestId:crypto.randomUUID()}});
     }
     reads++;
     return route.fulfill({json:{...memory,revision:2,note:'Nháp tại bến thuyền'}});
   });
   for(const language of ['vi','en']){
     const vi=language==='vi';
     await p.evaluate(async lang=>(await import('/src/lib/language.ts')).useLanguage.getState().select(lang),language);
     await card.getByRole('button',{name:vi?'Thêm ảnh hoặc ghi chú':'Add a photo or note'}).click();
     await field.fill('Đợi ở cầu');
     await journal.locator('button[type=submit]').click();
     await journal.getByRole('button',{name:vi?'Xem bản mới':'Review changes'}).click();
     const latest=journal.getByRole('button',{name:vi?'Dùng ghi chú mới':'Use latest note'});
     const draft=journal.getByRole('button',{name:vi?'Giữ nháp của tôi':'Keep my draft'});
     await latest.waitFor();
     for(const [width,height] of [[320,568],[390,844],[568,320],[1440,900]]){
       await p.setViewportSize({width,height});
       for(const button of [latest,draft]){
         await button.scrollIntoViewIfNeeded();
         await button.click({trial:true});
       }
       assert(await journal.evaluate(el=>[el,el.querySelector('.tm-dialog-body')].every(n=>n.scrollWidth<=n.clientWidth+1)));
       assert.equal(await field.inputValue(),'Đợi ở cầu');
     }
     await (vi?latest:draft).click();
     assert.equal(await field.inputValue(),vi?'Nháp tại bến thuyền':'Đợi ở cầu');
     await p.keyboard.press('Escape');
     await journal.waitFor({state:'detached'});
   }
   assert.equal(writes,2);assert.equal(reads,2);
   assert.deepEqual(report.errors,[]);
   console.log(engine.name(),theme,'PASS memory comparison 8 layouts, no automatic writes');
   return;
  }
  async function measure(state){
   for(const width of [390,320,768,1024,1440,2560]){
    await p.setViewportSize({width,height:844});await p.waitForTimeout(120);
    const row=await grid.evaluate(el=>({height:el.getBoundingClientRect().height,overflow:document.documentElement.scrollWidth-innerWidth,
     images:el.querySelectorAll('img').length,broken:[...document.querySelectorAll('.tm-memory-card figure img')].filter(i=>i.complete&&!i.naturalWidth).length,
     cut:[...el.querySelectorAll('.tm-photo-status')].some(n=>n.scrollHeight>n.clientHeight+1||n.scrollWidth>n.clientWidth+1)}));
    report.states.push({state,width,...row});
    if(width===390||width===1440)await p.screenshot({path:dir+'/'+state+width+'.png'});
   }
   await p.setViewportSize({width:390,height:844});
  }
  await measure('loading');
  release();
  const retry=grid.getByRole('button',{name:'Tải lại ảnh'});
  await retry.waitFor();await grid.getByText('Ảnh không còn khả dụng.',{exact:true}).waitFor();
  await measure('failure');
  await retry.click();await grid.locator('img').nth(1).waitFor();
  await measure('recovered');
  report.reads={...reads};
  if(phase==='after'){
   for(const row of report.states){
    const start=report.states.find(r=>r.width===row.width);
    assert(row.overflow<=1&&!row.broken&&!row.cut&&Math.abs(row.height-start.height)<1,JSON.stringify(row));
   }
   assert.deepEqual(reads,{one:1,two:2,three:1});
   assert.notEqual(await grid.locator('img').first().getAttribute('alt'),await grid.locator('img').nth(1).getAttribute('alt'));
   const first=await grid.locator('img').first().getAttribute('src');
   const old=await grid.locator('img').nth(1).getAttribute('src');
   const open=grid.locator('.tm-memory-open').first();
   await open.click();
   await p.locator('dialog .tm-memory-view img').waitFor();
   await p.keyboard.press('Escape');
   await p.locator('dialog').waitFor({state:'hidden'});
   deny=true;
   await open.click();
   await p.locator('dialog').getByText('Ảnh không còn khả dụng.').waitFor();
   assert.equal(await p.locator('dialog .tm-photo-retry').count(),0);
   await p.keyboard.press('Escape');
   await grid.locator('img').nth(1).waitFor({state:'detached'});
   assert.equal(await p.evaluate(async url=>fetch(url).then(()=>true,()=>false),first),false);
   assert.deepEqual(reads,{one:3,two:2,three:1});
   report.viewerDenied=true;
   await card.getByRole('button',{name:'Thêm ảnh hoặc ghi chú'}).click();
   await p.locator('dialog textarea').fill('Riêng tư');
   hidden=true;
   await session(2);
   await p.getByText('Đăng ảnh kèm chuyến đi hoặc đánh dấu Đã ghé để lưu kỷ niệm ở đây.',{exact:true}).waitFor();
   assert.equal(await p.locator('dialog textarea,.tm-memory-card').count(),0);
   assert.equal(await p.evaluate(async url=>fetch(url).then(()=>true,()=>false),old),false);
   report.revokedBlob=true;
   report.lists=lists;
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.reads);
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{for(const theme of (drop?['dark']:['dark','light']))await check(engine,theme)}));
}finally{await server.close()}
