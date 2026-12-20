import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,webkit,firefox} from 'playwright-core';
import {createServer} from 'vite';
import sharp from 'sharp';

const motion=process.argv.includes('--glass');
const variant=process.argv[2];
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4327,hmr:false,strictPort:true}});
function luminance(rgb){
 const [r,g,b]=rgb.map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
}
async function run(engine,theme){
 const base=process.argv.includes('--no-artifacts')?'.local/launch/dock/':'../docs/refinement/dock/';
 const out=base+variant+'/'+engine.name()+'-'+theme;
 if(!motion)await mkdir(out,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try{
 const page=await browser.newPage({colorScheme:theme,viewport:{width:390,height:780},reducedMotion:motion?'no-preference':'reduce'});
 page.setDefaultTimeout(12000);
 const report={browser:browser.version(),theme,errors:[],samples:[],geometry:[]};
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.route('**/v1/**',r=>r.fulfill({json:r.request().url().endsWith('/account')?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:{items:[],nextCursor:null}}));
 if(process.argv.includes('--create')){
   const checks=[];
   for(const width of (motion?[320,390,1440]:[320,1440])){
     const size={width,height:780};
     await page.setViewportSize(size);
     await page.goto('http://127.0.0.1:4327/create?source=link',{waitUntil:'domcontentloaded',timeout:30000});
     await page.waitForURL('**/auth');
     await page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
     await page.waitForURL('**/create?source=link');
     const links=page.locator('main .tm-create-options a');
     await links.first().waitFor();
     const hrefs=await links.evaluateAll(rows=>rows.map(a=>a.getAttribute('href')));
     assert.deepEqual(hrefs,['/community?create=post','/trips/new','/guides/new']);
     await page.evaluate(()=>document.fonts.ready);
     if(!motion)await page.screenshot({path:out+'/create-'+width+'.png'});
     await links.nth(1).click();
     await page.locator('.tm-trip-create').waitFor();
     await page.goBack();
     await links.first().waitFor();
     const trigger=page.locator(width<768?'.tm-mobile-bottom button':'.tm-desktop-nav button.tm-nav-link');
     await trigger.waitFor();await trigger.focus();
     await page.keyboard.press('Enter');
     const options=page.locator(width<768?'dialog .tm-create-options':'.tm-create-popover');
     await options.waitFor({timeout:2500}).catch(async error=>{
       console.log(engine.name(),await page.evaluate(()=>[location.pathname,document.activeElement?.outerHTML.slice(0,140),document.body.innerText.slice(-160)]));
       throw error;
     });
     assert.deepEqual(await options.locator('a').evaluateAll(rows=>rows.map(a=>a.getAttribute('href'))),hrefs);
     if(motion){
       const panel=page.locator(width<768?'dialog.tm-create-sheet':'.tm-create-popover');
       const sample=await panel.evaluate(async el=>{
         const a=el.getAnimations().find(a=>a.effect.getTiming().duration===420);
         if(!a)return null;
         await a.finished;
         const box=el.getBoundingClientRect();
         return [box.left,box.right,box.top,box.bottom,el.scrollWidth-el.clientWidth];
       });
       assert(sample&&sample[0]>=0&&sample[1]<=width+1&&sample[2]>=0&&sample[3]<=size.height+1&&sample[4]<=1,JSON.stringify(sample));
       if(process.argv.includes('--capture')&&engine===chromium)await page.screenshot({path:'.local/launch/glass-'+theme+width+'.png'});
     }
     if(width===1440){
       for(const key of ['End','Home','ArrowUp','ArrowDown']){
         await page.keyboard.press(key);
         assert.equal(await page.locator(':focus').getAttribute('href'),hrefs[key==='End'||key==='ArrowUp'?2:0]);
       }
     }
     await page.keyboard.press('Escape');
     await options.waitFor({state:'detached'});
     await page.waitForFunction(()=>document.activeElement?.matches('.tm-nav-link[aria-expanded=false]'));
     assert(await trigger.evaluate(el=>el===document.activeElement));
     if(motion){
       await page.keyboard.press('Enter');
       await options.waitFor();
       await page.keyboard.press('Escape');
       await options.waitFor({state:'detached'});
       await page.emulateMedia({reducedMotion:'reduce'});
       await trigger.focus();
       await page.keyboard.press('Enter');
       await options.waitFor();
       const panel=page.locator(width<768?'dialog.tm-create-sheet':'.tm-create-popover');
       assert.equal(await panel.evaluate(el=>el.getAnimations().filter(a=>a.effect.getTiming().duration===420).length),0);
       await page.keyboard.press('Escape');
       await options.waitFor({state:'detached'});
       await page.emulateMedia({reducedMotion:'no-preference'});
     }
     checks.push({width,hrefs,returned:true,focus:true});
   }
   assert.deepEqual(report.errors,[]);
   if(!motion)await writeFile(out+'/create.json',JSON.stringify(checks,null,2)+'\n');
   console.log(engine.name(),theme,'create',checks.length);
   return;
 }
 await page.goto('http://127.0.0.1:4327/community');
 await page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 const dock=page.locator('.tm-mobile-bottom');
 await dock.locator('button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const shot=name=>page.screenshot({path:out+'/'+name+'.png'});
 for(const width of [320,360,390,430,600,767,768,1024,1440]){
  for(const scale of [100,125,150]){
   await page.setViewportSize({width,height:780});
   await page.evaluate(n=>document.documentElement.style.fontSize=n+'%',scale);
   await page.waitForTimeout(80);
   const record=await page.evaluate(()=>{
    const nav=document.querySelector('.tm-mobile-bottom').offsetWidth?'.tm-mobile-bottom':'.tm-desktop-nav';
    const items=[...document.querySelectorAll(nav+' .tm-nav-link')].map(link=>{
     const icon=link.querySelector('svg'),label=link.querySelector('.tm-nav-label');
     const r=link.getBoundingClientRect(),i=icon.getBoundingClientRect(),l=label.getBoundingClientRect();
     const range=document.createRange();range.selectNodeContents(label);
     const rects=[...range.getClientRects()];
     return {name:label.textContent,w:r.width,h:r.height,cy:i.y+i.height/2,icon:i.width,stroke:getComputedStyle(icon).strokeWidth,lines:rects.length,
      clipped:rects.some(rect=>rect.left<r.left-1||rect.right>r.right+1||rect.bottom>r.bottom+1),
      hit:link.contains(document.elementFromPoint(i.left+i.width/2,i.top+i.height/2)),
      shift:l.width&&nav==='.tm-mobile-bottom'?Math.abs((i.left+i.right-l.left-l.right)/2):0};
    });
    return {nav,items,overflow:document.documentElement.scrollWidth-innerWidth};
   });
   const centers=record.items.map(item=>item.cy);
   const spread=record.nav==='.tm-mobile-bottom'?Math.max(...centers)-Math.min(...centers):null;
   report.geometry.push({width,scale,spread,...record});
   if(width===320||width===1440&&scale===150)await shot('width'+width+'-'+scale);
  }
 }
 await page.setViewportSize({width:390,height:780});
 await page.evaluate(async()=>{
   document.documentElement.style.fontSize='';
   const panel=document.createElement('div');
   panel.id='backdrop';
   panel.style.cssText='position:fixed;inset:auto 0 0;height:280px;pointer-events:none';
   document.querySelector('.tm-mobile-bottom').before(panel);
   const img=new Image();img.src='/assets/catalog/hoi-an.webp';await img.decode();
 });
 const panel=page.locator('#backdrop');
 for(const bg of ['transparent','photo','white','black']){
   await panel.evaluate((el,bg)=>el.style.background=bg==='photo'?'url(/assets/catalog/hoi-an.webp) center / cover':bg,bg);
   await page.waitForTimeout(120);
   await shot(bg);
   const info=await dock.evaluate(el=>{
    const style=getComputedStyle(el);
    return {border:style.borderTop,filter:style.backdropFilter,background:style.backgroundColor,shadow:style.boxShadow,
     labels:[...el.querySelectorAll('.tm-nav-label')].map(label=>{
      const {x,y,right,bottom}=label.getBoundingClientRect();
      return {name:label.textContent,x,y,right,bottom,ink:getComputedStyle(label).color};
     })};
   });
   // Only hide text. Keep the original layout, border, blur and shadows in place.
   const hidden=await page.addStyleTag({content:'.tm-mobile-bottom .tm-nav-label{visibility:hidden!important}'});
   const rgb=await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
   await hidden.evaluate(el=>el.remove());
   for(const l of info.labels){
     const fg=luminance(l.ink.match(/[0-9]+/g).slice(0,3).map(Number));
     let minimum=Infinity;
     for(let y=Math.ceil(l.y);y<l.bottom;y++)for(let x=Math.ceil(l.x);x<l.right;x++){
       const offset=(y*390+x)*3;
       const background=[...rgb.subarray(offset,offset+3)];
       const lum=luminance(background);
       const ratio=(Math.max(fg,lum)+.05)/(Math.min(fg,lum)+.05);
       if(ratio<minimum){minimum=ratio;l.background=background}
     }
     l.minimum=+minimum.toFixed(3);
   }
   report.samples.push({bg,...info});
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.samples.map(s=>Math.min(...s.labels.map(x=>x.minimum))),report.geometry.filter(s=>s.overflow||s.items.some(i=>i.lines>1||i.clipped||!i.hit)).map(s=>s.width+'@'+s.scale));
 assert.deepEqual(report.errors,[]);
 if(variant==='after'){
   assert(report.samples.every(s=>s.labels.every(l=>l.minimum>=4.5)));
   for(const row of report.geometry){
     assert.equal(row.overflow,0);
     assert(row.items.every(i=>i.hit&&!i.clipped&&i.shift<=1),JSON.stringify(row));
     if(row.spread!==null)assert(row.spread<=1);
   }
 }
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async e=>{for(const t of ['dark','light'])await run(e,t)}));
}finally{await server.close()}
