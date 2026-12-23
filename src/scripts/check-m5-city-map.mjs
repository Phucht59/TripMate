// Isolated layout checks with real catalog entries. No geolocation or street service.
import {execFileSync} from 'node:child_process';
import {build,createServer,preview} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
process.env.TRIPMATE_PILOT_PLACES='on';
process.env.VITE_MAP_SERVICES='local';
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const {catalog}=await import('../services/api/src/catalog.ts');
const phase=process.argv[2]??'after';
assert(['before','after'].includes(phase));
const built=process.argv.includes('--built');
const dir='.local/m5-city-'+phase+(built?'-built':'');
await mkdir(dir,{recursive:true});
const plugins=phase==='before'?[{name:'previous-city-fit',enforce:'pre',load(id){
  if(id.endsWith('/src/features/TravelMap.tsx'))return execFileSync('git',['show','d547f007:src/apps/web/src/features/TravelMap.tsx'],{encoding:'utf8'});
}}]:[];
const listen={host:'127.0.0.1',port:4196,strictPort:true};
const config={root:'apps/web',envDir:false,mode:'device-review',plugins,cacheDir:'node_modules/.vite-city',
  logLevel:'error',server:{...listen,hmr:false},preview:listen,build:{outDir:'../../'+dir+'/web'}};
if(built)await build(config);
const server=built?await preview(config):await createServer(config);
const runs=[],errors=[];
try{
  if(!built)await server.listen();
  for(const driver of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
    const engine=driver.name();
    const browser=await driver.launch(driver===chromium?{channel:'msedge'}:{});
    const p=await browser.newPage({baseURL:'http://127.0.0.1:4196',locale:'vi-VN',serviceWorkers:'block'});
    p.setDefaultTimeout(8500);
    const external=new Set();
    try{
      p.on('pageerror',e=>errors.push([engine,e.name]));
      await p.route('**/*',async r=>{
        const u=new URL(r.request().url());
        if(u.hostname!=='127.0.0.1'){external.add(u.hostname);return r.abort()}
        if(!u.pathname.startsWith('/v1/'))return r.continue();
        const query=u.searchParams.get('query');
        const list=[...catalog.values()].filter(item=>!query||item.destination===query);
        if(u.pathname==='/v1/places')await new Promise(resolve=>setTimeout(resolve,320));
        return r.fulfill({json:u.pathname.startsWith('/v1/places/')?catalog.get(u.pathname.split('/').pop()):
          {items:u.pathname==='/v1/places'?list:[],nextCursor:null}});
      });
      const l=s=>p.locator(s);
      const button=name=>p.getByRole('button',{name,exact:true}).first();
      const input=l('.tm-explore-search input');
      await p.goto('/explore');
      await l('#explore-filters').getByRole('button',{name:'Địa điểm',exact:true}).click();
      await p.evaluate(()=>document.fonts.ready);
      const pins=l('.tm-map-pin');
      const active=l('.tm-map-pin[aria-pressed=true]');
      const current=l('.tm-place-callout a');
      for(const [city,id] of [['Hội An','hai-cafe'],['Đà Lạt','ga-da-lat']]){
        const place=catalog.get(id);
        await input.fill(city);
        await l('.tm-discovery-wait').waitFor();
        const waiting=await l('.tm-discovery-wait').evaluate(n=>({count:n.children.length,
          moving:n.getAnimations({subtree:true}).length,focus:document.activeElement.matches('.tm-explore-search input')}));
        await l('.tm-discovery-wait').waitFor({state:'hidden'});
        assert.equal(await l('.tm-moment[data-kind=place]').count(),4);
        for(const width of [390,350,768,1280,1440]){
          await p.setViewportSize({width,height:width===768?1024:width>1000?900:800});
          await p.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:width===350?'reduce':'no-preference'});
          await p.waitForTimeout(300);
          const tile=l('.tm-moment[data-kind=place]').filter({hasText:place.name});
          await tile.locator('button[aria-label^="Xem trên bản đồ"]').click();
          await current.waitFor();await active.waitFor();await p.waitForTimeout(460);
          const row={engine,width,id,waiting,pins:await pins.count(),count:await l('.tm-pin-pager span').innerText(),
            selected:await active.getAttribute('title'),href:await current.getAttribute('href'),path:[]};
          runs.push(row);
          const badge=l('.tm-map-interval');
          row.interval=await badge.isVisible()?await badge.innerText():null;
          if(phase==='after'){
            assert(row.interval,engine+' '+width+' has no scale');
            const clear=await badge.evaluate(n=>{
              const b=n.getBoundingClientRect();
              return [...n.closest('.tm-atlas').querySelectorAll('.tm-pin-pager,.tm-zoom,.tm-map-pin')].every(el=>{
                const a=el.getBoundingClientRect();
                return b.left>=a.right||b.right<=a.left||b.top>=a.bottom||b.bottom<=a.top;
              });
            });
            assert(clear,'Scale overlaps another map control');
          }
          const measure=async()=>{
            await p.waitForTimeout(120);
            const hit=await active.evaluate(n=>{
              const b=n.getBoundingClientRect();
              return n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
            });
            row.path.push({hit,title:await active.getAttribute('title'),href:await current.getAttribute('href')});
          };
          await measure();
          if(engine==='chromium')await p.screenshot({path:dir+'/'+id+'-'+width+'.png'});
          for(let i=0;i<4;i++){
            await button('Điểm tiếp theo').click();await measure();
          }
          assert.equal(await current.getAttribute('href'),'/places/'+id);
          await button('Phóng to').click();await p.waitForTimeout(430);
          assert.equal(await badge.isVisible(),false);
          row.zoom=await l('.tm-atlas canvas').getAttribute('data-level');
          await current.click();await p.waitForURL('**/places/'+id);await p.goBack();await current.waitFor();
          await p.waitForTimeout(380);
          row.restored=await current.getAttribute('href')==='/places/'+id && await input.inputValue()===city &&
            await l('.tm-atlas canvas').getAttribute('data-level')===row.zoom;
          row.overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          console.log(engine,width,id,row.pins,row.path.map(r=>Number(r.hit)).join(''),row.restored);
          await button('Ẩn bản đồ').click();await p.waitForTimeout(150);
        }
      }
      assert.equal(external.size,0,JSON.stringify([...external]));
    }catch(e){
      errors.push([engine,e.name,e.message.slice(0,210)]);
      console.error(engine,e.message.slice(0,210),e.stack?.split('\n').find(s=>s.includes('check-m5-city-map'))?.split(':').slice(-2).join(':'));
      await p.screenshot({path:dir+'/'+engine+'-failed.png'}).catch(()=>{});
    }finally{await browser.close()}
  }
}finally{
  await server.close();await writeFile(dir+'/result.json',JSON.stringify({runs,errors},null,2)+'\n');
}
assert.deepEqual(errors,[]);
for(const row of runs){
  assert(row.waiting.count===10&&!row.waiting.moving&&row.waiting.focus);
  assert(!row.overflow&&row.restored&&Number(row.zoom)>0);
  assert(row.path.every(r=>r.hit&&catalog.get(r.href.split('/').pop()).name===r.title));
  assert.equal(new Set(row.path.map(r=>r.href)).size,4);
  if(phase==='after')assert(row.pins>=2,JSON.stringify(row));
}
