import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {execFileSync} from 'node:child_process';
const server=await createServer({plugins:phase==='before'?[{
 name:'filter-before',enforce:'pre',
 load(id){
  const file=id.split('/apps/web/src/')[1];
  if(['features/Explore.tsx','styles.css'].includes(file))return execFileSync('git',['show','203880b:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4397,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir='../docs/refinement/filter-access/'+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{


  const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
  p.setDefaultTimeout(24000);
  p.on('pageerror',e=>report.errors.push(e.message));
  const names=['Chùa Cầu','Nhà cổ Tấn Ký','Hội quán Phúc Kiến','Phố cổ Hội An','Bến thuyền sông Hoài','Chợ Hội An','Làng gốm Thanh Hà','Rừng dừa Bảy Mẫu','Bảo tàng Văn hóa Dân gian Hội An','Biển An Bàng','Làng rau Trà Quế','Đường ven sông Bạch Đằng'];
  const rows=names.map((name,i)=>({...place,id:'p'+i,name,photo:'/assets/catalog/'+(i%2?'hoi-an':'hoi-an-evening')+'.webp',region:'Miền Trung',photoCredit:{author:'QA',license:'QA',url:'#'}}));
  let sparse=false,attempts=0;
  await p.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const start=Number(url.searchParams.get('cursor')||0);
   if(sparse&&path==='/guides'){
     if(start&&++attempts===1)return r.fulfill({status:503,json:{message:'Unavailable'}});
     return r.fulfill({json:start?list([{...guide,id:'culture',title:'Văn hóa Hội An'}]):{items:[guide],nextCursor:'1'}});
   }
   if(sparse&&path==='/places')return r.fulfill({json:start?list(rows):{items:[{...place,name:'Hội An',category:'Ẩm thực'}],nextCursor:'1'}});
   const data={
    '/places':{items:rows.slice(start,start+6),nextCursor:start?null:'6'},
    '/places/p0':rows[0],
    '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}}
   };
   await r.fulfill({json:data[path]??list([])});
  });
  await p.goto('http://127.0.0.1:4397/explore');
  await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
  const filters=p.locator('.tm-explore-filters'),grid=p.locator('.tm-discovery-grid');
  const toggle=p.locator('.tm-filter-toggle'),chips=filters.locator('button');
  const area=p.locator('.tm-explore-search select'),search=p.getByRole('searchbox');
  for(const lang of ['vi','en']){
   sparse=false;
   if(lang==='en'){
     await p.evaluate(()=>localStorage.setItem('tripmate.language','en'));await p.reload();
     await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
   }
   await area.selectOption('Hội An');await search.fill('Hội');await p.waitForTimeout(540);
   await grid.locator('a').first().waitFor();
   await p.evaluate(()=>document.fonts.ready);
   async function record(name,shot=true){
     await p.waitForTimeout(140);
     const state=await filters.evaluate((row,name)=>{
       const box=row.getBoundingClientRect();
       const buttons=[...row.querySelectorAll('button')];
       const inside=buttons.map(btn=>{
         const r=btn.getBoundingClientRect();
         return r.left>=box.left-1&&r.right<=box.right+1&&r.height>=43.9;
       });
       return {name,rightGap:row.scrollWidth-row.clientWidth-row.scrollLeft,width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,visible:inside.filter(Boolean).length,
         last:inside.at(-1),selected:inside[buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')],left:row.scrollLeft,
         lang:document.documentElement.lang};
     },name);
     report.states.push(state);
     if(shot)await p.screenshot({path:dir+'/'+lang+'-'+name+'.png'});
     assert.equal(state.lang,lang);assert(state.overflow<=1);
     return state;
   }
   await record('start');
   if(phase==='after')await toggle.click();
   const opened=await record('all');
   if(phase==='after')assert.equal(opened.visible,10);
   await chips.last().click();
   await grid.locator('a').first().waitFor();
   const chosen=await record('selected');
   if(phase==='after')assert(chosen.last&&chosen.selected);
   await grid.locator('a').first().click();await p.locator('.tm-place-hero').waitFor();
   await p.goBack();await grid.locator('a').first().waitFor();
   const back=await record('back');
   assert.equal(await area.inputValue(),'Hội An');assert.equal(await search.inputValue(),'Hội');
   assert.equal(await chips.last().getAttribute('aria-pressed'),'true');
   if(phase==='after')assert(back.selected&&Math.abs(chosen.left-back.left)<=1);
   for(const width of [320,360,430,519,520,768,1440,390]){
     await p.setViewportSize({width,height:844});
     const state=await record('resize'+width,width===320);
     if(phase==='after'){
       assert(state.selected,JSON.stringify(state));assert.equal(await toggle.isVisible(),width<520);
       if(width<520){
         await toggle.click();assert.equal((await record('open'+width,false)).visible,10);await toggle.click();
       }
     }
   }
   if(phase==='after'){
     await chips.first().focus();
     for(let i=0;i<10;i++){
       if(i)await p.keyboard.press('Tab');
       assert(await chips.nth(i).evaluate(b=>{
         const r=b.getBoundingClientRect(),row=b.parentElement.getBoundingClientRect();
         return b===document.activeElement&&r.left>=row.left-1&&r.right<=row.right+1;
       }),lang+' tab '+i);
     }
   }
   sparse=true;attempts=0;
   await search.fill('Hội An');await p.waitForTimeout(850);
   const next=p.locator('.tm-result-next button');
   const sample=await record('sparse');
   sample.pagination=await next.allTextContents();
   if(phase==='after'){
     await p.locator('.tm-result-next [role=alert]').waitFor();
     await grid.locator('a').first().waitFor();
     assert.equal(attempts,1);
     assert.equal(await next.count(),1);
     await record('retry');
     await next.last().click();await p.getByText('Văn hóa Hội An',{exact:true}).first().waitFor();
     assert.equal(attempts,2);
     await grid.locator('a').first().waitFor();
     await record('matched');
     assert.equal(await next.count(),0);
   }
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.states.length);
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes("--all")?[chromium,webkit,firefox]:[chromium]).map(async engine=>{for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await check(engine,theme)}));
}finally{await server.close()}
