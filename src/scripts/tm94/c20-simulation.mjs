// Five isolated, synthetic sessions. Never read or write human observation forms.
// The CLI can only send ordinary browser gestures to its own local test page.
import assert from 'node:assert/strict';
import {createServer,createConnection} from 'node:net';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {call} from '../m6-pilot.mjs';

const local='https://127.0.0.1:4173';
const ids=['S01','S02','S03','S04','S05'];
const pipe=id=>'\\\\.\\pipe\\tripmate-c20-simulation-'+id;
const root=resolve('.local/tm94/simulations');
const safe=id=>assert(ids.includes(id));
function endpoint(id,request){
  safe(id);
  const socket=createConnection(pipe(id));
  let data='';
  socket.setEncoding('utf8');
  socket.on('data',s=>{data+=s});
  socket.on('error',()=>{console.error('Session unavailable');process.exitCode=1});
  socket.on('end',()=>console.log(data));
  socket.write(JSON.stringify(request)+'\n');
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  endpoint(process.argv[2],process.argv.slice(3));
}
const atPath=tab=>new URL(tab.url()).pathname;
async function setup({login},fixture,id,dir){
  const index=ids.indexOf(id),width=index%2?390:1440,height=index%2?844:920;
  const actor=await login(4+index);
  const tab=actor.tab;
  await tab.waitForURL('**/trips');
  assert.equal(new URL(tab.url()).origin,local);
  for(const path of ['/v1/trips','/v1/saved?kind=place']){
    const list=await call(actor,path);
    assert(!list.items.length && !list.nextCursor,'Use a fresh synthetic account');
  }
  await tab.goto('about:blank');
  await tab.setViewportSize({width,height});
  await tab.clock.setFixedTime(new Date(fixture.asOf));
  await tab.context().route('**/*',route=>{
    const url=new URL(route.request().url());
    if(!['https:','http:'].includes(url.protocol) || url.hostname==='127.0.0.1' || url.hostname==='localhost')return route.continue();
    return route.abort();
  });
  let started,ended,seq=0;
  const ms=()=>Math.round(performance.now()-started);
  const events=[],history=[],errors=[];
  const save=async()=>writeFile(join(dir,id+'.json'),JSON.stringify({synthetic:true,id,width,height,elapsedMs:ended,events,history,errors},null,2));
  const saved=new Set();
  tab.on('pageerror',error=>errors.push(error.name));
  tab.on('response',r=>{
    if(!started || ended)return;
    const req=r.request(),url=new URL(r.url());
    if(url.origin!==local || !url.pathname.startsWith('/v1/'))return;
    const match=/^\/v1\/saved\/place\/([^/]+)$/.exec(url.pathname);
    if(match && req.method()==='PUT' && r.ok()){
      if(req.postDataJSON()?.enabled===true)saved.add(match[1]);else saved.delete(match[1]);
      events.push({ms:ms(),action:'saved',count:saved.size});
    }
    if(url.pathname==='/v1/trips' && req.method()==='POST')
      events.push({ms:ms(),action:'create',status:r.status()});
    if(/^\/v1\/trips\/[^/]+$/.test(url.pathname) && req.method()==='GET')
      events.push({ms:ms(),action:'read-trip',status:r.status()});
  });
  tab.on('framenavigated',frame=>{
    if(frame!==tab.mainFrame() || !started || ended)return;
    const u=new URL(frame.url());
    if(u.origin===local)events.push({ms:ms(),action:'navigation',path:u.pathname.replace(/(\/trips\/)[^/]+/,'$1…')});
  });
  const step=async args=>{
    const [verb,a,b,c]=args;
    if(ended)return {done:true};
    if(verb==='done' || verb==='stop'){
      ended=started?ms():-1;
      if(started){
        const list=await call(actor,'/v1/trips');
        const places=await call(actor,'/v1/saved?kind=place');
        const plans=[];
        for(const row of list.items.slice(0,5)){
          const full=await call(actor,'/v1/trips/'+row.id);
          plans.push(full.activities.map(a=>({place:a.placeId,date:a.date,time:a.time,minutes:a.visit?.minutes})));
        }
        events.push({ms:ended,action:'observed',saved:places.items.map(x=>x.id),plans});
      }
      await save();
      return {done:true,elapsedMs:ended};
    }
    if(!started && verb!=='start')return {needsStart:true};
    const offset=started?ms():0;
    if(verb==='start' && !started){
      started=performance.now();
      await tab.goto('/community',{waitUntil:'domcontentloaded'});
      await sleep(350);
    }else{
      assert.equal(new URL(tab.url()).origin,local);
      const point=()=>{assert(Number(a)>=0&&Number(a)<width&&Number(b)>=0&&Number(b)<height)};
      if(verb==='click'){point();await tab.mouse.click(Number(a),Number(b))}
      else if(verb==='scroll'){point();await tab.mouse.move(Number(a),Number(b));await tab.mouse.wheel(0,Number(c))}
      else if(verb==='type'||verb==='fill'){
        if(verb==='fill')await tab.keyboard.press('Control+a');
        await tab.keyboard.insertText(args.slice(1).join(' '));
      }else if(verb==='press')await tab.keyboard.press(a);
      else if(verb==='back')await tab.goBack({waitUntil:'domcontentloaded',timeout:4000}).catch(()=>{});
      else if(verb==='reload')await tab.reload({waitUntil:'domcontentloaded'});
      else if(!['view','start'].includes(verb))throw Error('gesture');
    }
    await sleep(350);
    const shot=join(dir,id+'-'+String(++seq).padStart(3,'0')+'.png');
    await tab.screenshot({path:shot,timeout:5000});
    history.push({at:offset,ms:ms(),verb,shot:seq,path:atPath(tab).replace(/(\/trips\/)[^/]+/,'$1…')});
    await save();
    return {ms:ms(),shot};
  };
  return {tab,step};
}

export async function simulate(env){
  assert.equal(process.platform,'win32');
  assert.equal(env.baseURL,local);
  assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.TRIPMATE_DALAT_ONLY,'c20-simulation');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const dir=join(root,new Date().toISOString().replace(/\D/g,'').slice(0,14));
  await mkdir(dir,{recursive:true});
  const tasks=[],sessions=[];
  try{
    for(const id of ids){
      const {tab,step}=await setup(env,fixture,id,dir);
      let resolveTask;
      const task=new Promise(r=>{resolveTask=r});
      tasks.push(task);
      let tail=Promise.resolve();
      const server=createServer(socket=>{
        let input='',locked=false;
        socket.on('error',()=>{});
        socket.setEncoding('utf8');
        socket.on('data',data=>{
          if(locked)return;
          input+=data;
          if(input.length>1200)return socket.destroy();
          if(!input.includes('\n'))return;
          locked=true;
          tail=tail.then(async()=>{
            try{
              const args=JSON.parse(input.trim());
              assert(Array.isArray(args) && args.every(x=>typeof x==='string'));
              const result=await step(args);
              socket.end(JSON.stringify(result));
              if(result.done)resolveTask();
            }catch(e){
              console.log('simulation',id,e.message.slice(0,180));
              socket.end(JSON.stringify({error:'Please retry with view'}));
            }
          });
        });
      });
      await new Promise((ok,fail)=>server.once('error',fail).listen(pipe(id),ok));
      sessions.push({tab,server});
    }
    console.log('Simulation ready',dir);
    let timeout;
    try{
      await Promise.race([Promise.all(tasks),new Promise((_,fail)=>{timeout=setTimeout(()=>fail(Error('Sessions expired')),1800000)})]);
    }finally{clearTimeout(timeout)}
    await env.record({scope:'simulated only',synthetic:true,sessions:5});
  }finally{
    for(const {server,tab} of sessions){server.close();await tab.context().close().catch(()=>{})}
  }
}
