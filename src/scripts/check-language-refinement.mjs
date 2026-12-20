import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv.includes('--baseline')?'before':'after';
const targets=process.argv.includes('--targets');
const panels=process.argv.includes('--panels');
const dictionary = await readFile('apps/web/src/lib/english.ts','utf8');
const english = JSON.parse(dictionary.slice(dictionary.indexOf('= ')+2).trim().replace(/;$/,''));
for (const dir of ['', 'features/', 'components/tripmate/']) {
 const path='apps/web/src/'+dir;
 for(const file of (await readdir(path)).filter(f=>f.endsWith('.tsx'))){
  const source=await readFile(path+file,'utf8');
  for(const [,key] of source.matchAll(/\bt\(['"]([^'"]+)['"]\)/g))assert(Object.hasOwn(english,key)&&english[key].trim(),file+' missing '+key);
 }
}
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({cacheDir:'node_modules/.vite-language',root:'apps/web',server:{host:'127.0.0.1',port:4192,strictPort:true,hmr:false}});
async function run(engine,theme){
const out=(process.argv.includes('--local')?'.local/launch/locale/':'../docs/refinement/')+(targets?'reference':panels?'panels':'language')+'/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:800},colorScheme:theme});
 p.setDefaultTimeout(18000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');

 const author={handle:'mai-an',displayName:'Mai An'};
 const list=items=>({items,nextCursor:null});
 const report={browser:b.version(),theme,viewport:[320,780],wide:[1440,900],errors,cases:[]};

 const me={handle:'linh',displayName:'Linh',tastes:[]};
 const trip={id:'central',title:'Miền Trung',state:'OPEN',revision:1,destination:'Huế',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-13',endDate:'2026-12-17'};
 const group={id:'team',kind:'trip',title:'Miền Trung · 5 ngày 4 đêm',members:[me,author],canManage:false};
 const post={id:'private-one',kind:'photo',author,body:'Gặp nhau bên sông Hoài',visibility:'private',groupId:'team',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 let following=false;
 await p.route('**/v1/**',async r=>{
 const url=new URL(r.request().url()),path=url.pathname.slice(3);
 if(targets){
   if(path==='/community')return r.fulfill({json:list([{...post,id:'public-one',visibility:'public',groupId:undefined,location:'Phố cổ Hội An',body:'Đèn vừa lên dọc bờ sông. Đi qua Chùa Cầu, mình rẽ vào một con hẻm nhỏ để nghe hát bài chòi.'}])});
   if(path==='/places')return r.fulfill({json:list([{id:'old-town',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'},{id:'lake',name:'Hồ Xuân Hương',destination:'Đà Lạt',category:'Thiên nhiên',photo:'/assets/catalog/da-lat.webp'}])});
   if(path==='/trips/retired')return r.fulfill({status:403,json:{code:'forbidden'}});
   if(path==='/notifications')return r.fulfill({json:list([{id:'n1',type:'message',label:'Mai An đã chia sẻ lịch trình',href:'/inbox/team',createdAt:Date.now()-60000,read:false}])});
   if(path==='/saved')return r.fulfill({json:list([{id:'demo',kind:'guide',title:'Đèn lồng bên sông',available:true}])});
   if(path==='/saved-collections')return r.fulfill({json:list([{id:'spring',title:'Tháng Ba ở Hội An'}])});
 }
 if(path.includes('/media/'))return r.fulfill({body:img,contentType:'image/webp'});
 if(path==='/profiles/mai-an/follow'){following=r.request().postDataJSON().enabled;return r.fulfill({json:{ok:true}})}
 const guide={id:'demo',version:2,title:targets?'Đèn lồng bên sông':'Lanterns',summary:'A walk by the river',destination:'Hoi An',author,cover:'/assets/catalog/hoi-an.webp',visibility:'public',travelMonth:'2026-12',itinerary:[{label:'Morning',placeIds:['old-town']}]};
 const json=({'/guides':list([guide]),'/guides/demo':guide,'/trips':list([{available:true,id:trip.id,trip,role:'OWNER'}]),'/trips/central':{trip,role:'OWNER',activities:[]},'/trips/central/expenses/overview':{budget:null,sharedActual:{},members:[],split:[],canManage:true},'/trips/central/private':{stopNotes:{}},'/account':{profile:me},'/inbox':list([group]),'/inbox/team':group,'/community':list(url.searchParams.get('handle')==='mai-an'||url.searchParams.get('groupId')==='team'?[post]:[]),'/profiles/mai-an':{...author,groupId:'team',following,tastes:[]},'/capabilities':{stories:true,media:true}})[path]??list([]);
 await r.fulfill({json});
 });
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});

 const go=path=>p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},path);
 const button=name=>p.getByRole('button',{name,exact:true});
 const picker=p.locator('.tm-language select');
 async function checkPicker(){
  const arrow=p.locator('.tm-language > svg:last-child');
  await arrow.waitFor();
  assert(await arrow.evaluate(icon=>{
   const rect=icon.getBoundingClientRect();
   const select=icon.previousElementSibling;
   const field=select.getBoundingClientRect();
   return field.height>=44 && rect.right<=field.right && rect.left>=field.left &&
    document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===select;
  }));
 }
 if(targets){
  await p.goto('http://127.0.0.1:4192/community');
  await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
  await p.locator('.tm-desktop-nav [aria-label="Thông báo"]').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  for(const [path,selector,name] of [
    ['/community','.tm-post','community'],
    ['/explore','main h1','explore'],
    ['/settings/privacy','.tm-privacy-actions','privacy'],
    ['/saved','.tm-saved-image-card','saved'],
    ['/trips/retired/planner','.tm-trip-unavailable','revoked'],
    ['/community?create=post','.tm-dialog-composer','composer'],
    ['/notifications','.tm-notice-row','notices']
  ]){
   await go(path);
   await p.locator(selector).first().waitFor({timeout:5000});
   await p.waitForTimeout(500);
   assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));
   if(name==='saved'){
     const label=p.locator('.tm-saved-image-card small').first();
     await label.filter({hasText:'@mai-an'}).waitFor();
     if(variant==='after')assert.equal(await label.innerText(),'Cẩm nang · Bản 2 · @mai-an');
     await shot('saved');
     await p.evaluate(async()=>(await import('/src/lib/language.ts')).useLanguage.getState().select('en'));
     if(variant==='after')assert.equal(await label.innerText(),'Guide · Version 2 · @mai-an');
     await shot('saved-en');
     await p.evaluate(async()=>(await import('/src/lib/language.ts')).useLanguage.getState().select('vi'));
   }
   if(name==='revoked')assert.equal(await p.locator('.tm-planner-columns').count(),0);
   await shot(name);
   if(name==='community'||name==='explore'){
     await p.setViewportSize({width:390,height:844});await p.waitForTimeout(360);
     await shot(name+'-phone');
     await p.setViewportSize({width:1536,height:800});
   }
   if(name==='composer')await p.keyboard.press('Escape');
  }
  assert.deepEqual(errors,[]);
  console.log('reference',engine.name(),theme);
  return;
 }
 await p.setViewportSize({width:320,height:780});
 await p.goto('http://127.0.0.1:4192/auth');
 await p.locator('input[name=email]').fill('test@example.test');
 await checkPicker();await shot('auth-vi');
 if(process.argv.includes('--interrupt')){
   // A late module must not override an explicit return to Vietnamese.
   let unblock;
   const gate=new Promise(resolve=>{unblock=resolve});
   const pattern='**/src/lib/english.ts*';
   let reads=0;
   await p.route(pattern,async route=>{
     reads++;
     if(theme==='light')return route.abort();
     await gate;
     return route.continue();
   });
   const requested=p.waitForRequest(pattern);
   await picker.selectOption('en');
   await requested;
   const lang=()=>p.locator('html').getAttribute('lang');
   if(theme==='dark'){
     await picker.selectOption('vi');
     const fetched=p.waitForResponse(pattern);
     unblock();
     await fetched;
     await p.waitForFunction(()=>!document.querySelector('[aria-busy=true]'));
     await p.evaluate(async()=>{await import('/src/lib/english.ts')});
     assert.equal(await lang(),'vi');
     assert.equal(await p.evaluate(()=>localStorage.getItem('tripmate.language')),'vi');
     await picker.selectOption('en');
     await button('Sign in').waitFor();
     assert.equal(reads,1);
   }else{
     await p.getByText(/Could not load English/).waitFor();
     assert.equal(await lang(),'vi');
     assert.equal(await picker.inputValue(),'vi');
     assert.equal(await p.locator('input[name=email]').inputValue(),'test@example.test');
     await p.evaluate(()=>localStorage.setItem('tripmate.language','en'));
     await p.reload();
     await p.getByText('Could not load English.',{exact:true}).waitFor();
     await p.getByText('Dùng tiếng Việt').click();
     await picker.waitFor();
     assert.equal(await lang(),'vi');
     assert.equal(await p.evaluate(()=>localStorage.getItem('tripmate.language')),'vi');
   }
   if(theme==='dark')assert.equal(await p.locator('input[name=email]').inputValue(),'test@example.test');
   assert.deepEqual(errors,[]);
   console.log(engine.name(),theme,'verified interrupted language load');
   return;
 }
 await picker.selectOption('en');
 await button('Sign in').waitFor();
 assert.equal(await p.locator('input[name=email]').inputValue(),'test@example.test');
 await p.evaluate(()=>document.fonts.ready);await shot('auth');
 await button('Create account').click();await shot('signup');
 await p.reload();await button('Sign in').waitFor();
 assert.equal(await p.locator('html').getAttribute('lang'),'en');
 await p.getByRole('link',{name:'Forgot password'}).click();await button('Send code').waitFor();
 await shot('reset');
 await go('/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 await button('Groups').waitFor();
 for(const path of ['community','community?feed=groups','community?groupId=team','explore','guides/demo','today','saved','profile','u/mai-an','trips','trips/new','trips/central/planner','trips/central/expenses','trips/central/memories','trips/central/members','guides/new','create','notifications','inbox','settings/privacy','settings']){
 await go('/'+path);if(path.endsWith('/planner'))await p.getByText('Add activity',{exact:true}).first().waitFor();
 await p.waitForTimeout(450);
 await p.waitForFunction(()=>!document.body.innerText.includes('Loading…'));
 if(path==='today')await p.getByText(trip.title,{exact:false}).first().waitFor();
 if(path==='community?groupId=team')await p.getByText(post.body,{exact:true}).waitFor();
 await p.waitForTimeout(220);if(errors.length)throw Error(errors[0]);
 if(path==='trips/new'){
  await p.locator('.tm-trip-create .tm-check input').first().uncheck();
  await p.locator('input[name=startDate]').fill('2027-01-15');
  const end=p.locator('input[name=endDate]');
  for(const [day,text] of [['15','1 day'],['16','2 days · 1 night'],['19','5 days · 4 nights']]){
   await end.fill('2027-01-'+day);
   await p.getByText(text,{exact:true}).waitFor();
  }
 }
 const record=await p.evaluate(()=>({text:document.body.innerText,overflow:document.documentElement.scrollWidth-innerWidth}));
 if(panels){
   const {measurePanel}=await import('./measure-panel.mjs');
   record.panels=[];
   for(const width of [320,1440]){
     await p.setViewportSize({width,height:780});
     await p.evaluate(()=>scrollTo(0,0));
     await p.waitForTimeout(130);
     record.panels.push(await measurePanel(p,width));
   }
   await p.setViewportSize({width:320,height:780});
   await p.waitForTimeout(140);
 }
 report.cases.push({path,...record});
 if(path==='explore')assert(record.text.toLowerCase().includes('travel month 12/2026')&&record.text.includes('1 day · @mai-an'),record.text);
 if(path==='guides/demo')assert(record.text.includes('1 day · 1 stop'),record.text);
 const ui=record.text.replaceAll(group.title,'').replaceAll(trip.title,'').replaceAll(trip.destination,'').replaceAll(post.body,'').replaceAll('Tiếng Việt','');
 assert(!/[ĐđĂăƠơƯưẠ-ỹ]/u.test(ui),path+' '+ui);
 assert(!ui.includes('Loading…'),path);
 if(path==='community?groupId=team')assert(record.text.includes(post.body));
 await shot(path.replace(/[^a-z]+/g,'-'));
 }
 await p.setViewportSize({width:1440,height:900});
 await p.getByText('Appearance',{exact:true}).waitFor();
 await shot('settings-wide');
 await p.setViewportSize({width:320,height:780});
 await picker.scrollIntoViewIfNeeded();await checkPicker();
 await picker.selectOption('vi');await p.getByRole('heading',{name:'Cài đặt',exact:true}).waitFor();
 assert.equal(await p.locator('html').getAttribute('lang'),'vi');await shot('settings-vi');
 await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'vi');
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,errors,report.cases.filter(r=>r.overflow>1).map(r=>r.path));
 assert.deepEqual(errors,[]);
 assert(!report.cases.some(r=>r.overflow>1));
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}