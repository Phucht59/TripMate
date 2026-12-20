import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4195,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir='../docs/refinement/discovery/'+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{

  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:844},colorScheme:theme});
   p.setDefaultTimeout(12000);
   p.on('pageerror',e=>report.errors.push(e.message));
   const rows=Array.from({length:18},(_,i)=>({...guide,id:'guide'+i,title:guide.title+' '+(i+1),visibility:'public'}));
   const reads=[];let fail=false,withdraw=false;
   await p.route('**/v1/**',async r=>{
    const u=new URL(r.request().url()),path=u.pathname.slice(3);
    const start=Number(u.searchParams.get('cursor')||0);
    if(path==='/guides'&&u.searchParams.get('query'))reads.push(start);
    if(path==='/guides'&&start&&fail){
     fail=false;
     return r.fulfill({status:503,json:{code:'authority-unavailable'}});
    }
    if(path==='/guides'&&start&&withdraw)return r.fulfill({json:list(rows.slice(9,17))});
    const data={
     '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}},
     '/places':list([place]),'/guides':{items:rows.slice(start,start+9),nextCursor:start?'': '9'},
     '/guides/guide17':rows[17]
    };
    await r.fulfill({json:data[path]??list([])});
   });
   await p.goto('http://127.0.0.1:4195/explore');
   await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
   await p.locator('.tm-explore-filters').getByText('Cẩm nang',{exact:true}).click();
   const search=p.locator('.tm-explore-search input');
   await search.fill('Hoài');
   await p.waitForResponse(r=>r.url().includes('/v1/guides?query='));
   await p.getByRole('button',{name:'Tải thêm',exact:true}).click();
   const last=p.locator('a[href="/guides/guide17"]');
   await last.scrollIntoViewIfNeeded();
   await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);
   const y=await p.evaluate(()=>scrollY);
   await last.click();await p.locator('.tm-guide-story h1').waitFor();
   if(width===390)await p.goBack();else await p.locator('.tm-guide-nav a').click();
   await search.waitFor();await p.locator('.tm-guide-grid').waitFor();
   if(phase==='after')await last.waitFor();
   await p.waitForTimeout(400);
   const restored=await p.evaluate(()=>scrollY);
   const count=await last.count();
   report.states.push({width,y,restored,count,reads:[...reads]});
   console.log(engine.name(),theme,width,y,restored,count,reads);
   await p.screenshot({path:dir+'/back'+width+'.png'});
   if(phase==='after'){
    assert.equal(await search.inputValue(),'Hoài');
    assert(Math.abs(y-restored)<5);
    assert.deepEqual(reads,[0,9,0,9]);
    if(width===390){
     await last.click();await p.locator('.tm-guide-story h1').waitFor();
     fail=true;await p.goBack();
     const retry=p.getByRole('button',{name:'Kiểm tra & thử lại'});
     await retry.waitFor();assert.equal(await last.count(),0);
     await retry.click();await last.waitFor();await p.waitForTimeout(300);
     assert(Math.abs(y-await p.evaluate(()=>scrollY))<5);
     report.states.at(-1).retry=true;
     await last.click();await p.locator('.tm-guide-story h1').waitFor();
     withdraw=true;await p.goBack();await p.locator('a[href="/guides/guide16"]').waitFor();
     assert.equal(await last.count(),0);
     report.states.at(-1).withdrawnHidden=true;
    }
    reads.length=0;
    await search.fill('sông');await p.waitForTimeout(850);
    assert.deepEqual(reads,[0]);
    report.states.at(-1).newQueryReads=reads.length;
    assert.equal(await last.count(),0);
   }
   await p.close();
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.states.map(x=>x.restored));
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{for(const theme of ['dark','light'])await check(engine,theme)}));
}finally{await server.close()}
