import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const emptyOnly=process.argv.includes('--empty');
const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const server = await createServer({ root:'apps/web',server:{ host:'127.0.0.1',port:4189,strictPort:true,hmr:false } });
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(process.argv.includes('--no-artifacts')?'.local/m1-profile-check/':'../docs/refinement/profile/')+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 for(const state of emptyOnly?['empty']:['visitor','owner','empty','group','guest']){
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4189',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
 const guide={id:'example',author:{handle:'mai-an'},version:3,title:'Hai ngày bên sông Hoài',visibility:'public',cover:place.photo,destination:'Hội An',travelMonth:'2026-06',publishedAt:1784000000000,costRange:{min:800000,max:1200000},summary:'Một vòng phố cổ rồi qua Cẩm Kim bằng xe đạp.',tips:'Đi từ sớm để tránh nắng. Nhớ mang tiền lẻ đi đò.',itinerary:[{label:'Ngày 1',placeIds:[place.id],stops:[{title:place.name,placeId:place.id,time:'06:00'},{title:'Ăn cao lầu'}]},{label:'Ngày 2',placeIds:[],stops:[{title:'Làng mộc Kim Bồng'}]}]};
 const own=state==='owner'||state==='empty';
 const person={handle:'mai-an',displayName:'Mai An',coverId:place.id,tastes:['Đi bộ','Ẩm thực','Nhiếp ảnh'],bio:'Đi bộ qua những khu chợ sớm, ghi lại món ngon và đường nhỏ.',...(state==='group'?{groupId:'team'}:{})};
 const profile=state==='empty'?{...person,tastes:[],bio:'',coverId:null}:person;
 const post={id:'post-one',author:person,body:'Sáng ở Hội An, thử đi dọc đường Bạch Đằng trước khi ghé chợ.',mediaIds:[],visibility:'public',placeIds:[place.id],trip:{...guide,days:2,placeCount:3}};
 const calls=[];
 let pinned=!own,following=false;
 await page.route('**/v1/**',async r=>{
 const url=new URL(r.request().url()),path=url.pathname.slice(3);
 calls.push(path);
 if(path==='/community'&&url.searchParams.get('mode')==='private'){
 assert(own);return r.fulfill({json:list([{...post,id:'diary',visibility:'private',trip:null,placeIds:[],body:'Ghi chú riêng ở Hội An'}])});
 }
 if(path==='/profiles/mai-an/follow'){following=r.request().postDataJSON().enabled;return r.fulfill({json:{ok:true}})}
 if(path==='/account/featured-guide'){
 assert(own);pinned=!!r.request().postDataJSON().guideId;return r.fulfill({json:{ok:true}});
 }
 const json=path==='/places'?list([place]):path==='/account'?{profile:own?profile:{handle:'linh',displayName:'Linh',tastes:[]}}:path==='/profiles/mai-an'?{...profile,following}:
 path.endsWith('/featured-guide')?{guide:pinned?guide:null}:
 path==='/guides'&&state!=='empty'?list([guide,{...guide,id:'closed',title:'Một ngày khác',visibility:'members'}].slice(0,state==='guest'?1:2)):
 path==='/community'&&state!=='empty'&&url.searchParams.has('handle')?list([post]):list([]);
 await r.fulfill({json});
 });
 await page.goto('/community');
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 if(state!=='guest'){await login();await page.locator('.tm-mobile-bottom button').waitFor()}
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', id);dispatchEvent(new PopStateEvent('popstate'))},id);
 const btn=name=>page.getByRole('button',{name,exact:true});
 await go(own?'/profile':'/u/mai-an');
 await page.locator('.tm-profile-heading').waitFor();
 await page.locator(state==='empty'?'.tm-profile-start':'.tm-profile-story').waitFor();
 if(variant==='after'&&['visitor','guest'].includes(state))await page.locator('.tm-profile-feature').waitFor();
 await page.evaluate(()=>Promise.all([...document.querySelectorAll('.tm-profile-content img')].map(i=>i.decode())));
 async function check(view){
 for(const width of widths){
 await page.setViewportSize({width,height:width>800?900:844});
 const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.tm-profile-content,.tm-profile-heading,.tm-profile-identity,.tm-profile-feature,.tm-profile-connect,.tm-profile-story[data-text-only=true]:only-child')].some(e=>e.scrollWidth>e.clientWidth+1));
 report.matrix.push({width,state:view,overflow});
 if(width===390||width===1440)await shot(view+width);
 }
 await page.setViewportSize({width:390,height:844});
 }
 if(!emptyOnly||variant==='after')await check(state);
 if(state==='empty'){
 await page.setViewportSize({width:375,height:812});await shot('first375');
 if(variant==='after'){
 await page.getByText('Bạn có thể viết vài dòng mà không cần thêm ảnh.').waitFor();
 assert.equal(await page.getByRole('link',{name:'Viết bài đầu tiên'}).getAttribute('href'),'/community?create=post');
 }
 }
 if(state==='owner'){
 await btn('Cẩm nang').click();await page.getByText('Một ngày khác',{exact:true}).waitFor();
 await check('guides');
 if(variant==='after'){
 assert.equal(await btn('Ghim lên hồ sơ').count(),1);
 await btn('Ghim lên hồ sơ').click();await btn('Bỏ ghim').click();
 await btn('Ghim lên hồ sơ').waitFor();assert(!pinned);report.toggle=true;
 await btn('Riêng tư').click();await page.locator('a[href="/posts/diary"]').waitFor();await check('private');
 assert((await page.locator('.tm-profile-story').boundingBox()).height<110);
 report.private=true;
 }
 }
 if(state==='visitor'&&variant==='after'){
 const photo=await page.locator('.tm-profile-story img').elementHandle();
 await btn('Theo dõi').click();await btn('Bỏ theo dõi').waitFor();
 assert(await photo.evaluate(img=>img.isConnected));report.followKeptImage=true;
 }
 if(variant==='after'&&state==='empty'){
 await btn('Thêm gu du lịch').click();await btn('Ẩm thực').click();assert.equal(await btn('Ẩm thực').getAttribute('aria-pressed'),'true');report.edit=true;
 }
 if(!own){
 assert(!calls.some(x=>x.startsWith('/memories')||x.startsWith('/trips')));
 assert.equal(await btn('Bản đồ dấu chân').count(),0);assert.equal(await btn('Riêng tư').count(),0);
 if(state==='group')assert(!calls.some(x=>x.endsWith('/featured-guide')));
 if(variant==='after'&&state!=='group')assert.equal(await page.locator('.tm-profile-feature').getAttribute('href'),'/guides/example?version=3');
 }
 await page.close();
 }
 await writeFile(dir+(emptyOnly?'/first.json':'/report.json'),JSON.stringify(report,null,2)+'\n');
 const issues=report.matrix.filter(x=>x.overflow);
 console.log(engine.name(),theme,report.errors,issues);
 if(variant==='after'){assert.deepEqual(report.errors,[]);assert.deepEqual(issues,[])}
 } finally {await browser.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (emptyOnly?['light']:process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }));
}finally{await server.close()}
