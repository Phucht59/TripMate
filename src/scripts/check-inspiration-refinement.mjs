import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4194,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir='../docs/refinement/inspiration/'+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{
  for(const state of ['guide','offline','broken','empty','viewer']){
   const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
   p.setDefaultTimeout(20000);
   p.on('console',msg=>{if(msg.type()==='error'&&msg.text().includes('Cannot update'))report.errors.push(msg.text())});
   p.on('pageerror',e=>report.errors.push(e.message));
   const restricted=[];
   let offline=state==='offline',reads=0;
   if(state==='broken')await p.route('**/assets/catalog/hoi-an.webp',r=>r.fulfill({status:404}));
   await p.route('**/v1/**',async r=>{
    const path=new URL(r.request().url()).pathname.slice(3);
    if(path.startsWith('/trips/demo/'))restricted.push(path);
    if(path==='/guides')reads++;
    if(offline&&['/places','/guides'].includes(path))return r.fulfill({status:503,json:{code:'authority-unavailable'}});
    const data={
     '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}},
     '/trips/demo':{role:'VIEWER',trip:{id:'demo',title:'Huế',destination:'Huế',state:'OPEN',timezone:'Asia/Ho_Chi_Minh'},activities:[]},
     '/trips':list(state==='viewer'?[{available:true,id:'demo',role:'VIEWER',trip:{id:'demo',title:'Huế',destination:'Huế',state:'OPEN',timezone:'Asia/Ho_Chi_Minh'}}]:[]),
     '/places':list(state==='empty'?[]:[place]),'/guides':list(state==='empty'?[]:[guide]),'/guides/lanterns':guide
    };
    await r.fulfill({json:data[path]??list([])});
   });
   await p.goto('http://127.0.0.1:4194/community');
   await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
   await p.locator('.tm-mobile-bottom button').waitFor();
   await p.locator('.tm-today-shortcut').click();
   const first=p.locator('.tm-first-journey');
   await first.waitFor();await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);
   const link=first.locator('a[href^="/guides/"]');
   const row={state,guideLinks:await link.count(),matrix:[]};
   for(const width of [390,320,768,1024,1440,2560]){
    await p.setViewportSize({width,height:844});
    const metrics=await first.evaluate(el=>({width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
      broken:[...el.querySelectorAll('img')].filter(i=>i.complete&&!i.naturalWidth).length,
      cut:[...el.querySelectorAll('a,button')].some(a=>a.scrollWidth>a.clientWidth+2)}));
    row.matrix.push(metrics);
    if(width===390||width===1440&&state==='guide')await p.screenshot({path:dir+'/'+state+width+'.png'});
   }
   await p.setViewportSize({width:390,height:844});
   if(phase==='after'){
    assert(row.matrix.every(x=>!x.cut&&!x.broken&&x.overflow<=1),JSON.stringify(row));
    if(state==='offline'){
     const button=first.locator('a[href="/trips/new"]');
     const before=await button.boundingBox();
     offline=false;
     await first.getByRole('button',{name:'Thử lại'}).click();
     await link.waitFor();
     assert.equal((await button.boundingBox()).y,before.y);
    }
    if(state==='empty'){
     await first.locator('a[href="/trips/new"]').click();await p.locator('.tm-trip-create').waitFor();
    }else if(state==='viewer'){
     await first.locator('a[href="/trips/demo/planner"]').click();await p.locator('.tm-viewer-notice').waitFor();assert.deepEqual(restricted,[]);
    }else{
     await link.click();await p.locator('.tm-guide-story').getByText(guide.title,{exact:true}).waitFor();
     if(state==='broken'){
      await p.waitForTimeout(300);
      assert.equal(await p.locator('.tm-guide-story img').count(),0);
      await p.screenshot({path:dir+'/guide-fallback.png'});
     }
     await p.locator('.tm-guide-nav a').click();await p.waitForURL('**/today');await link.waitFor();
    }
   }
   report.states.push({...row,reads});await p.close();
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.states.map(x=>x.guideLinks));
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{for(const theme of ['dark','light'])await check(engine,theme)}));
}finally{await server.close()}
