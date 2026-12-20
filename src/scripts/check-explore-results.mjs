import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4192,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir='../docs/refinement/results/'+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{

  for(const width of [390,1440])for(const kind of ["places","posts","guides"]){
   const p=await b.newPage({viewport:{width,height:844},colorScheme:theme});
   p.setDefaultTimeout(30000);
   p.on('pageerror',e=>report.errors.push(e.message));

   const pictures=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
   const id=kind+width;
   const name={places:'Địa điểm',posts:'Bài viết',guides:'Cẩm nang'}[kind];
   const source='/'+(kind==='posts'?'community':kind);
   const rows=Array.from({length:18},(_,i)=>kind==='guides'?{...guide,id:'g'+i,title:guide.title+' '+(i+1)}:
    kind==='places'?{...place,region:'Miền Trung',id:'p'+i,name:'Bến Hoài '+(i+1),photoCredit:{author:'QA',license:'QA',url:'#'}}:
    {id:'post'+i,kind:'photo',author:guide.author,body:'Buổi chiều bên sông Hoài '+(i+1),location:'Hội An',visibility:'public',mediaIds:i===17?['a']:[],placeIds:[],trip:null,heartCount:i,hearted:false,createdAt:Date.now()-60000});
   const tabReads=new Map();
   const reads=[];let fail=true,following=false,media=0;
   await p.route('**/v1/**',async r=>{
    const u=new URL(r.request().url()),path=u.pathname.slice(3);
    const start=Number(u.searchParams.get('cursor')||0);
    if(phase==='after'&&kind==='places'&&width===390&&(u.searchParams.has('placeId')||path.endsWith('/reviews'))){
     const n=tabReads.get(path)??0;tabReads.set(path,n+1);
     if(n===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     const item=path==='/guides'?{...guide,id:'g'+n}:path==='/community'?
      {id:'c'+n,kind:'photo',author:guide.author,body:'Dạo phố '+n,visibility:'public',mediaIds:[],placeIds:[],trip:null,heartCount:0,createdAt:Date.now()}:
      {id:'r'+n,author:guide.author,stars:4,text:'Rất đẹp '+n};
     return r.fulfill({json:{items:[item],nextCursor:start?null:'1'}});
    }
    if(path.includes('/media/')){media++;return r.fulfill({body:pictures,contentType:'image/webp'})}
    if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
    if(path===source&&(kind==='posts'?!u.searchParams.has('placeId')&&!u.searchParams.has('handle'):u.searchParams.has('query'))){
     reads.push(start);
     if(start&&fail){fail=false;return r.fulfill({status:503,json:{code:'authority-unavailable'}})}
     await new Promise(ok=>setTimeout(ok,80));
     return r.fulfill({json:{items:rows.slice(start,start+9),nextCursor:start?null:'9'}});
    }
    const data={
     '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}},
     '/profiles/mai-an':{...guide.author,following,tastes:['Đi bộ'],bio:'Dạo phố',coverId:null},'/places':list([{...place,region:'Miền Trung'}]),
     '/places/p17':rows[17],'/guides/g17':rows[17],'/posts/post17':rows[17]
    };
    await r.fulfill({json:data[path]??list([])});
   });
   await p.goto('http://127.0.0.1:4192/explore');
   await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
   const content=p.locator('.tm-discovery-content'),search=p.locator('.tm-explore-search input'),area=p.locator('.tm-explore-search select');
   await content.locator('.tm-explore-filters').getByText(name,{exact:true}).click();
   await area.selectOption('Hội An');await search.fill('Hoài');
   await p.waitForTimeout(650);
   const load=content.getByRole('button',{name:'Tải thêm',exact:true});
   const retry=content.getByRole('button',{name:/^(Kiểm tra & thử lại|Thử lại)$/});
   const last=kind==='posts'?content.locator('a[href="/posts/post17"][aria-label="Thảo luận"]'):content.locator('a[href="'+({places:'/places/p17',posts:'/posts/post17',guides:'/guides/g17'}[kind])+'"]').first();
   await load.click();await p.waitForTimeout(300);
   const state={kind,width,retry:await retry.isVisible(),reads};
   report.states.push(state);
   console.log(engine.name(),theme,id,'retry',state.retry);
   const shot=label=>p.screenshot({path:dir+'/'+id+'-'+label+'.png'});
   await shot('failure');
   if(state.retry)await retry.click();else await load.click();
   await p.waitForTimeout(400);
   state.retryWorked=await last.count()>0;
   if(!state.retryWorked)await load.click();
   await last.scrollIntoViewIfNeeded();await p.waitForTimeout(350);
   await last.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));await p.waitForTimeout(350);
   const pos=()=>p.evaluate(()=>({y:scrollY,x:document.querySelector('.tm-discovery-grid')?.scrollLeft||0}));
   state.start=await pos();
   if(kind==='posts'){
    const photo=content.locator('.tm-photo-story img');
    state.photo=await photo.evaluate(n=>[n.naturalWidth,n.clientWidth,n.clientHeight,n.offsetTop,scrollY]);
    console.log(engine.name(),'photo',state.photo);
    await shot('photo');
    await last.click();
    const detail=p.locator('.tm-detail-discussion');
    await detail.waitFor();
    await detail.locator('textarea').fill('Mấy giờ lên đèn?');
    await p.keyboard.press('Escape');
    await p.waitForURL('**/explore');
    const avatar=content.locator('.tm-author-photo').last();
    await avatar.scrollIntoViewIfNeeded();await p.waitForTimeout(300);
    state.start=await pos();
    await avatar.click();
    await p.waitForURL('**/u/mai-an');await p.locator('.tm-profile-heading').waitFor();await p.waitForTimeout(180);
    await p.goBack();
   }else{
    await last.click();
    if(kind==='places')await p.locator('.tm-place-intro h1').waitFor();
    else await p.locator('.tm-guide-story h1').waitFor();
    if(phase==='after'&&kind==='places'&&width===390){
     const panel=p.locator('.tm-place-content');
     for(const tab of ['Bài viết','Cẩm nang','Đánh giá']){
      await panel.locator('.tm-page-tabs').getByText(tab,{exact:true}).click();
      await panel.getByRole('button',{name:'Tải thêm',exact:true}).click();
      const again=panel.getByRole('button',{name:'Thử lại',exact:true});
      await again.click();await again.waitFor({state:'hidden'});
      await p.waitForTimeout(200);
      assert.equal(await panel.getByRole('button',{name:'Tải thêm',exact:true}).count(),0);
     }
     state.tabReads=Object.fromEntries(tabReads);
     assert.deepEqual([...tabReads.values()],[3,3,3]);
    }
    if(width===390)await p.goBack();
    else if(kind==='places')await p.getByText('Quay lại Khám phá',{exact:true}).click();
    else await p.locator('.tm-guide-nav a').click();
   }
   await search.waitFor();await last.waitFor();await p.waitForTimeout(550);
   state.end=await pos();await shot('back');
   console.log(engine.name(),id,state.start,state.end,reads);
   assert.equal(await search.inputValue(),'Hoài');assert.equal(await area.inputValue(),'Hội An');
   assert.equal(await content.locator('.tm-explore-filters [aria-pressed=true]').innerText(),name);
   if(kind==='posts'){
    await last.evaluate(el=>el.scrollIntoView({block:'nearest'}));await p.waitForTimeout(250);
    state.beforeFollow=await pos();
    await content.locator('.tm-photo-story img').evaluate(el=>{window.originalPhoto=el});
    await last.click();const detail=p.locator('.tm-detail-discussion');
    assert.equal(await detail.locator('textarea').inputValue(),'Mấy giờ lên đèn?');
    const original=media;const old=await content.locator('.tm-photo-story img').getAttribute('src');
    await detail.getByRole('button',{name:'Theo dõi',exact:true}).click();
    await detail.getByRole('button',{name:'Bỏ theo dõi',exact:true}).waitFor();
    await p.waitForTimeout(400);await p.keyboard.press('Escape');await p.waitForTimeout(400);
    state.followKept=await last.count()>0;
    state.extra=media-original;state.followPos=await pos();
    state.same=state.followKept&&await p.evaluate(()=>window.originalPhoto.isConnected)&&await content.locator('.tm-photo-story img').getAttribute('src')===old;
    await shot('follow');
    console.log('follow',state.followKept,state.same,state.extra);
   }
   if(phase==='after'){
    assert(state.retry&&state.retryWorked,JSON.stringify(state));
    assert.deepEqual(reads,[0,9,9,0,9]);
    if(kind!=='posts'&&width===390){
     fail=true;
     await search.fill('Tối');await p.waitForTimeout(600);
     await load.click();await retry.waitFor();
     await search.fill('Phố');await p.waitForTimeout(650);
     await load.waitFor();assert.equal(await retry.count(),0);
     state.errorCleared=true;
    }
    assert(Math.abs(state.start.x-state.end.x)<4&&Math.abs(state.start.y-state.end.y)<4,JSON.stringify(state));
    if(kind==='posts')assert(state.same&&!state.extra&&Math.abs(state.beforeFollow.y-state.followPos.y)<4,JSON.stringify(state));
   }
   await p.close();
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.states.map(x=>x.end.y));
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes("--all")?[chromium,webkit,firefox]:[chromium]).map(async engine=>{for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await check(engine,theme)}));
}finally{await server.close()}
