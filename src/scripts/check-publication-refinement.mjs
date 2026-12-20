import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';

const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const repeat=process.argv.includes('--repeat');
const server=await createServer({root:'apps/web',plugins:repeat&&phase==='before'?[{
 name:'before-review',enforce:'pre',load(id){
  if(id.endsWith('/features/TripMemories.tsx'))return execFileSync('git',['show','7e3955b:src/apps/web/src/features/TripMemories.tsx'],{encoding:'utf8'});
 },
}]:[],server:{host:'127.0.0.1',port:4197,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir=(repeat||process.argv.includes('--local')?'.local/launch/publication/':'../docs/refinement/publication/')+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{

  const p=await b.newPage({hasTouch:repeat,viewport:{width:1440,height:900},colorScheme:theme});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>report.errors.push(e.message));
  const trip={id:'demo',title:'Hai ngày dọc sông Hoài',destination:'Hội An',state:'OPEN',timezone:'Asia/Ho_Chi_Minh',revision:1};
  const preview={title:trip.title,destination:trip.destination,travelMonth:'2026-12',revision:1,unscheduled:2,cover:place.photo,costRange:{currency:'VND',min:500000,max:1000000},
   itinerary:[{label:'Ngày 1',placeIds:[place.id],stops:[{time:'07:00',title:place.name,placeId:place.id},{title:'Chùa Cầu',time:'09:30'}]},
    {label:'Ngày 2',placeIds:[],stops:[{title:'Chợ Hội An',time:'08:00'}]}]};
  const sent=[];
  await p.route('**/v1/**',async r=>{
   const path=new URL(r.request().url()).pathname.slice(3);
   if(path==='/trips/demo/share/guide'){
    sent.push(r.request().postDataJSON());
    if(repeat)return r.fulfill({json:{id:'lanterns'}});
    if(sent.length===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
    if(sent.length===2){preview.revision++;preview.itinerary[1].stops[0].time='08:45';return r.fulfill({status:409,json:{code:'conflict',requestId:crypto.randomUUID(),currentRevision:2}})}
    return r.fulfill({json:{id:'lanterns'}});
   }
   const data={'/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}},
    '/trips/demo':{role:'OWNER',trip,activities:[],privateNote:'PRIVATE_1234'},
    '/places':list([place]),'/trips/demo/share/preview':preview,
    '/guides/lanterns':{...guide,...preview,...sent.at(-1)}};
   await r.fulfill({json:data[path]??list([])});
  });
  await p.goto('http://127.0.0.1:4197/trips/demo/planner');
  await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
  const button=name=>p.getByRole('button',{name,exact:true});
  await p.locator('.tm-trip-publish').click();
  const form=p.locator('.tm-share-preview');
  await form.waitFor();await p.evaluate(()=>document.fonts.ready);
  if(repeat){
    const audience=theme==='dark'?'public':'members';
    await p.setViewportSize({width:390,height:844});
    await form.locator('[name=summary]').fill(guide.summary);
    await form.locator('[name=tips]').fill(guide.tips);
    await form.locator('[name=visibility]').selectOption(audience);
    const previewButton=button('Xem trước');
    await p.waitForTimeout(400);
    const {x,y,width,height}=await previewButton.boundingBox();
    const tap=()=>p.touchscreen.tap(Math.round(x+width/2),Math.round(y+height/2));
    await tap();
    await p.waitForTimeout(100);
    await tap();
    await p.waitForTimeout(600);
    console.log('REPEAT',phase,engine.name(),audience,sent.length);
    if(engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-publish-repeat-'+phase+'.png'});
    if(phase==='after'){
      assert.equal(sent.length,0);
      const submit=button(audience==='public'?'Đăng công khai':'Đăng cho thành viên');
      await submit.waitFor();
      await button('Gửi tin nhắn').click();
      preview.revision++;
      preview.itinerary[1].stops[0].time='08:45';
      await button('Xuất bản cẩm nang').click();
      await form.getByText('08:45',{exact:true}).waitFor();
      assert(await submit.isDisabled());
      await form.evaluate(f=>f.requestSubmit());
      assert.equal(sent.length,0);
      await submit.tap();
      await p.waitForURL('**/guides/lanterns');
      assert.equal(sent.length,1);
      assert.equal(sent[0].visibility,audience);
      assert.equal(sent[0].baseRevision,2);
      assert.equal(sent[0].tips,guide.tips);
      assert.deepEqual(report.errors,[]);
      console.log('PASS revised preview and explicit confirmation',engine.name(),audience);
    }
    return;
  }
  async function capture(kind){
   for(const [width,height] of [[1440,900],[390,844],[390,420],[320,740],[768,900],[1024,768],[2560,1440]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(140);
    const row=await p.locator('.tm-dialog-publish').evaluate(el=>{
     const body=el.querySelector('.tm-dialog-body'),footer=el.querySelector('footer');
     return {overflow:Math.max(body.scrollWidth-body.clientWidth,footer.scrollWidth-footer.clientWidth),footer:footer?.getBoundingClientRect().bottom,hidden:!el.querySelector('textarea')?.getClientRects().length};
    });
    report.states.push({width,height,kind,...row});
    if(width<=390||width===1440)await p.screenshot({path:dir+'/'+kind+width+'x'+height+'.png'});
    if(phase==='after')assert(row.overflow<=1&&row.footer<=height+1&&(kind!=='editor'||!row.hidden),JSON.stringify({width,height,...row}));
   }
   await p.setViewportSize({width:390,height:844});
  }
  await capture('editor');
  if(phase==='before')await form.locator('summary').click();
  const summary='Đi bộ từ phố cổ ra bờ sông lúc trời còn mát.';
  const tips='Tới chợ sớm để kịp ăn sáng cùng người địa phương.';
  await form.locator('[name=summary]').fill(summary);
  await form.locator('[name=tips]').fill(tips);
  await form.locator('select').selectOption('public');
  if(phase==='after')await button('Xem trước').click();
  await capture('reader');
  if(phase==='after'){
   const article=form.locator('.tm-guide-story');
   assert((await article.innerText()).includes(tips));
   assert(!(await form.innerText()).includes('PRIVATE_1234'));
   assert.equal(sent.length,0);
   await p.setViewportSize({width:320,height:740});
   await p.evaluate(async()=>{const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select('en')});
   await button('Publish publicly').waitFor();
   await article.getByText('Day 1',{exact:true}).waitFor();
   assert.equal(await p.locator('.tm-dialog-publish footer').evaluate(el=>el.scrollWidth-el.clientWidth),0);
   await p.screenshot({path:dir+'/reader-en.png'});
   await p.evaluate(async()=>{const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select('vi')});
   await p.setViewportSize({width:390,height:844});
   await button('Sửa nội dung').click();
   assert.equal(await form.locator('[name=summary]').inputValue(),summary);
   await button('Xem trước').click();
   const send=button('Đăng công khai');
   await send.click();await form.getByRole('alert').waitFor();
   await send.click();await button('Tải lại lịch trình').waitFor();
   await p.screenshot({path:dir+'/conflict.png'});
   await button('Tải lại lịch trình').click();
   await form.getByText('08:45',{exact:true}).waitFor();
   assert((await article.innerText()).includes(summary));
   await send.click();await p.waitForURL('**/guides/lanterns');
   assert.deepEqual(sent[0],sent[1]);
   assert.notEqual(sent[2].operationId,sent[0].operationId);
   assert.deepEqual(sent[2],{operationId:sent[2].operationId,includeSchedule:true,baseRevision:2,summary,tips,visibility:'public',travelMonth:'2026-12'});
   report.retrySameKey=true;report.newRevision=sent[2].baseRevision;
   await p.locator('.tm-guide-story h1').waitFor();
   preview.itinerary=[];
   await p.evaluate(()=>{history.pushState({},'', '/trips/demo/planner');dispatchEvent(new PopStateEvent('popstate'))});
   await button('Chia sẻ').click();
   await button('Xuất bản cẩm nang').click();
   const planner=p.locator('.tm-dialog-publish footer a');
   await planner.waitFor();
   assert.equal(await planner.getAttribute('href'),'/trips/demo/planner');
   assert.equal(await send.count(),0);
   await p.screenshot({path:dir+'/empty.png'});
   await planner.click();await form.waitFor({state:'detached'});
   report.emptyToPlanner=sent.length===3;
   assert(report.emptyToPlanner);
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.states.map(x=>x.overflow));
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{for(const theme of ['dark','light'])await check(engine,theme)}));
}finally{await server.close()}
