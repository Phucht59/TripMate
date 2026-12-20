import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4193,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/touch/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:694},colorScheme:theme});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const report={browser:b.version(),theme,errors,matrix:[]};
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname;
 await r.fulfill({json:path==='/v1/account'?{profile:{handle:'reader',displayName:'Linh',tastes:[]}}:path==='/v1/capabilities'?{stories:false,media:true}:{items:[],nextCursor:null}});
 });
 const origin='http://127.0.0.1:4193';
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});


 const go=path=>p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},path);
 await p.locator('.tm-desktop-nav').waitFor({state:'attached'});
 await p.evaluate(()=>document.fonts.ready);
 const inspect=()=>p.evaluate(()=>{
 function info(el){
 if(!el||!el.getClientRects().length)return null;
 const r=el.getBoundingClientRect(),style=getComputedStyle(el),svg=el.querySelector('svg');
 const icon=svg?.getBoundingClientRect();
 return {width:r.width,height:r.height,radius:style.borderRadius,stroke:svg&&getComputedStyle(svg).strokeWidth,iconWidth:icon?.width,dy:icon?icon.y+icon.height/2-r.y-r.height/2:null,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
 }
 const get=s=>info(document.querySelector(s));
 return {checkbox:get('.tm-check'),input:get('.tm-check input'),dock:get('.tm-mobile-bottom button'),sidebar:get('.tm-desktop-nav .tm-create-anchor button'),back:get('.tm-writing-header a'),newTrip:get('a[href="/trips/new"].tm-primary'),overflow:document.documentElement.scrollWidth-innerWidth};
 });
 for(const width of [320,390,768,1280,1536]){
 await p.setViewportSize({width,height:844});
 await go('/trips');
 await p.locator('a[href="/trips/new"].tm-primary').first().waitFor();
 await p.waitForTimeout(350);
 const trips=await inspect();
 if([320,1536].includes(width))await shot('trips'+width);
 await p.locator('a[href="/trips/new"].tm-primary').first().click();
 const check=p.locator('.tm-check input');
 await check.waitFor();
 await p.waitForTimeout(350);
 const form=await inspect();
 if([320,1536].includes(width))await shot('new'+width);
 const initial=await check.isChecked();
 const box=await p.locator('.tm-check').boundingBox();
 await p.mouse.click(box.x+box.width/2,box.y+2);
 const toggled=(await check.isChecked())!==initial;
 if(toggled)await check.press('Space');
 await check.press('Space');
 assert.equal(await check.isChecked(),!initial);
 await check.press('Space');
 await p.locator('input[name=destination]').focus();
 await p.keyboard.press('Tab');
 const focused=await check.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')&&getComputedStyle(el.closest('label')).outlineStyle!=='none');
 if(width===320)await shot('tab');
 await p.keyboard.press('Space');
 assert.equal(await check.isChecked(),!initial);
 await p.keyboard.press('Space');
 assert.equal(await check.isChecked(),initial);
 report.matrix.push({width,trips,form,toggled,focused});
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.matrix.map(x=>[x.width,x.form.checkbox.height,x.toggled,x.form.back.height,x.trips.newTrip.dy]));
 assert.deepEqual(errors,[]);
 if(variant==='after')for(const {trips,form,toggled,focused} of report.matrix){
 assert(toggled&&focused&&form.checkbox.height>=44&&form.checkbox.hit&&trips.newTrip.hit);
 assert(trips.overflow<=1&&form.overflow<=1);
 assert(Math.abs(trips.newTrip.dy)<=1&&Math.abs(form.back.dy)<=1);
 }
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}
