import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {panel,brief} from './c20-panel.mjs';
import {readRows,saveRow,exportRows,entry,ids,limit,devices,outcomes,blocks} from './c20-log.mjs';

const origin='https://127.0.0.1:4173';
export function mode(args,env){
  assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
  assert.equal(env.TRIPMATE_TM94,'dalat');
  assert.equal(env.VITE_TRIPMATE_COMPANION,'on');
  if(env.TRIPMATE_DALAT_ONLY==='c20-check'){
    assert.equal(args[0],'--preview-smoke');
    assert(!args.includes('--preview'));
    return 'dry';
  }
  assert.equal(env.TRIPMATE_DALAT_ONLY,'c20');
  assert.equal(env.TRIPMATE_TM94_INTERACTIVE,'on');
  assert.deepEqual(args,['--preview']);
  return 'observed';
}

const trusted=(page,source)=>source.frame===page.mainFrame() && page.url()==='about:blank';
function trackSave(response,places){
  const url=new URL(response.url());
  if(url.origin!==origin || !response.ok())return;
  const req=response.request();
  const match=/^\/v1\/saved\/place\/([^/]+)$/.exec(url.pathname);
  if(match && req.method()==='PUT'){
    if(req.postDataJSON()?.enabled===true)places.add(match[1]);
    else places.delete(match[1]);
  }else if(req.method()==='POST' && /^\/v1\/posts\/[^/]+\/recommendations$/.test(url.pathname)){
    const body=req.postDataJSON();
    if(body?.action==='save')for(const item of body.items)places.add(item.placeId);
  }
}

// Each live invocation uses one newly seeded emulator and a disposable browser context.
// The observer alone may commit a result. No screenshots, form text or place IDs in the result.
async function session({browser,login,p},id,fixture,persist){
  const desk=await browser.newPage({viewport:null,locale:'vi-VN'});
  if(!p.isClosed())await p.context().close();
  await desk.route('**/*',r=>r.abort());
  let phase='ready',tab,timer,start,elapsedMs,device;
  const places=new Set();
  let secondMs=null;
  const duration=()=>Math.min(limit,Math.ceil(performance.now()-start));
  const {promise:closed,resolve:quit}=Promise.withResolvers();
  desk.once('close',quit);
  await desk.exposeBinding('quitSession',source=>{if(trusted(desk,source))quit()});
  const finish=async()=>{
    if(phase!=='watch')return;
    elapsedMs=duration();
    const expired=elapsedMs===limit;
    phase='review';
    clearInterval(timer);
    await tab.context().close().catch(()=>{});
    if(!desk.isClosed()){
      await desk.evaluate(args=>window.reviewTask(...args),[elapsedMs,places.size,secondMs,expired]);
      await desk.bringToFront();
    }
  };
  const tick=()=>{
    if(phase!=='watch')return;
    const ms=duration();
    if(ms>=limit)void finish().catch(quit);
    else void desk.evaluate(args=>window.tick(...args),[ms,places.size,secondMs]).catch(quit);
  };
  await desk.exposeBinding('prepareTask',async(source,consent,firstTime,index)=>{
    if(!trusted(desk,source) || phase!=='ready' || consent!==true || firstTime!==true || ![0,1].includes(index))return false;
    phase='opening';
    try{
      device=devices[index];
      const actor=await login(4+ids.indexOf(id));
      tab=actor.tab;
      await tab.waitForURL('**/trips');
      for(const path of ['/v1/trips','/v1/saved?kind=place']){
        const list=await call(actor,path);
        assert.equal(list.items.length,0,'Account already used');
        assert(!list.nextCursor);
      }
      await tab.goto('about:blank');
      if(index===1)await tab.setViewportSize({width:390,height:844});
      await tab.clock.setFixedTime(new Date(fixture.asOf));
      tab.context().on('response',response=>{
        if(phase!=='watch' || duration()>=limit)return;
        trackSave(response,places);
        if(places.size>=2 && secondMs===null)secondMs=duration();
      });
      tab.once('close',()=>{
        if(phase==='brief')quit();
        if(phase==='watch')void finish().catch(quit);
      });
      await tab.exposeBinding('beginTask',src=>{
        if(!trusted(tab,src) || phase!=='brief')return;
        phase='watch';
        start=performance.now();
        timer=setInterval(tick,200);
        tick();
        void tab.goto('/community').catch(()=>{if(phase==='watch')void finish().catch(quit)});
      });
      await tab.setContent(brief);
      phase='brief';
      await tab.bringToFront();
      return true;
    }catch(e){
      console.error('C20 setup:',e.name,e.code??'');
      if(tab)await tab.context().close().catch(()=>{});
      return false;
    }
  });
  await desk.exposeBinding('stopTask',source=>{if(trusted(desk,source))return finish()});
  await desk.exposeBinding('recordTask',async(source,data)=>{
    if(!trusted(desk,source) || phase!=='review')return false;
    phase='writing';
    try{
      const row=entry({id,consent:true,firstTime:true,device,elapsedMs,saved:data.saved,secondMs:data.secondMs,
        observed:data.secondMs!==secondMs || data.saved!==places.size,outcome:outcomes[data.outcome],
        prompted:data.prompted,reentries:data.reentries,exits:data.exits,block:blocks[data.block]});
      const result=await persist(row);
      phase='finished';
      return result;
    }catch{
      phase='review';
      return false;
    }
  });
  await desk.setContent(panel(id));
  await desk.bringToFront();
  return {desk,participant:()=>tab,closed,close:async()=>{
    clearInterval(timer);
    phase='closed';
    if(tab)await tab.context().close().catch(()=>{});
    if(!desk.isClosed())await desk.close();
  }};
}

export async function openSession(env){
  const kind=mode(process.argv.slice(2),process.env);
  assert.equal(env.baseURL,origin);
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  if(kind==='dry'){
    const {rehearse}=await import('./c20-rehearse.mjs');
    return rehearse(env,fixture,session);
  }
  const previous=await readRows();
  const id=ids.find(code=>!previous.some(row=>row.id===code));
  if(!id){
    await exportRows();
    console.log('Đã đủ năm phiên. Xem .local/tm94/c20/Ket-qua.csv');
    return;
  }
  const current=await session(env,id,fixture,saveRow);
  try{
    await current.closed;
  }finally{
    await current.close();
    await exportRows();
  }
}
