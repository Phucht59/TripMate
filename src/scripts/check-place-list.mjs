import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4191,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir='../docs/refinement/place-list/'+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{


  const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
  p.setDefaultTimeout(24000);
  p.on('pageerror',e=>report.errors.push(e.message));
  const names=['Chùa Cầu','Nhà cổ Tấn Ký','Hội quán Phúc Kiến','Phố cổ Hội An','Bến thuyền sông Hoài','Chợ Hội An','Làng gốm Thanh Hà','Rừng dừa Bảy Mẫu','Bảo tàng Văn hóa Dân gian Hội An','Biển An Bàng','Làng rau Trà Quế','Đường ven sông Bạch Đằng'];
  const rows=names.map((name,i)=>({...place,id:'p'+i,name,photo:'/assets/catalog/'+(i%2?'hoi-an':'hoi-an-evening')+'.webp',region:'Miền Trung',photoCredit:{author:'QA',license:'QA',url:'#'}}));
  await p.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const start=Number(url.searchParams.get('cursor')||0);
   const data={
    '/places':{items:rows.slice(start,start+6),nextCursor:start?null:'6'},
    '/places/p11':rows[11],
    '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}}
   };
   await r.fulfill({json:data[path]??list([])});
  });
  await p.goto('http://127.0.0.1:4191/explore');
  await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
  const filters=p.locator('.tm-explore-filters'),grid=p.locator('.tm-discovery-grid');
  await filters.getByText('Địa điểm',{exact:true}).click();
  await p.locator('.tm-explore-search select').selectOption('Hội An');
  await grid.locator('a').nth(5).waitFor();
  await p.evaluate(()=>document.fonts.ready);
  for(const width of [320,360,390,430,480,559,560,600,640,767]){
   await p.setViewportSize({width,height:844});await p.waitForTimeout(220);
   const row=await grid.evaluate(el=>{
    const cells=[...el.children],first=cells[0].getBoundingClientRect();
    return {width:innerWidth,visible:cells.filter(c=>{
     const b=c.getBoundingClientRect();return b.right<=innerWidth&&b.left>=0&&b.bottom<=innerHeight-80;
    }).length,columns:cells.filter(c=>Math.abs(c.getBoundingClientRect().top-first.top)<2).length,
     horizontal:el.scrollWidth-el.clientWidth,overflow:document.documentElement.scrollWidth-innerWidth,
     clipped:cells.some(c=>c.scrollHeight>c.clientHeight+1||c.scrollWidth>c.clientWidth+1)};
   });
   report.states.push(row);
   if([320,390,600,767].includes(width))await p.screenshot({path:dir+'/list'+width+'.png'});
   if(phase==='after')assert(!row.overflow&&!row.clipped&&!row.horizontal&&row.visible>=4,JSON.stringify(row));
  }
  await p.setViewportSize({width:390,height:844});
  await p.getByRole('button',{name:'Tải thêm',exact:true}).click();
  const last=grid.locator('a').nth(11);
  await last.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));await p.waitForTimeout(300);
  const pos=()=>grid.evaluate(el=>[scrollY,el.scrollLeft]);
  report.start=await pos();
  await last.click();await p.locator('.tm-place-intro h1').waitFor();await p.goBack();await last.waitFor();
  await p.waitForTimeout(400);report.end=await pos();
  await p.screenshot({path:dir+'/back390.png'});
  assert(report.start.every((v,i)=>Math.abs(v-report.end[i])<4));
  await p.evaluate(()=>scrollTo(0,0));await filters.getByText('Tất cả',{exact:true}).click();
  await grid.locator('a').nth(5).waitFor();
  assert(await grid.evaluate(el=>el.scrollWidth>el.clientWidth));
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.start,report.end);
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes("--all")?[chromium,webkit,firefox]:[chromium]).map(async engine=>{for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await check(engine,theme)}));
}finally{await server.close()}
