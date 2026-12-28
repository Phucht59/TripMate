// Exercise the actual pre-Companion client and the current API in the same isolated authority.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {build} from 'vite';
import {call} from '../m6-pilot.mjs';
import {key,newPlan,ownerOf} from './trip-fixture.mjs';

const release='ce670ce83185d3f577765a71f942a0047b317a49';
const dir=resolve('.local/tm94/old-'+release.slice(0,8));
const outDir=resolve(dir,'dist');
let built=false;
async function oldWeb(){
  if(built)return;
  await mkdir(dir,{recursive:true});
  const source=execFileSync('git',['-C','..','archive',release+':src','apps/web','packages/api-contract','packages/design-tokens'],{maxBuffer:48*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:source});
  const contract=resolve(dir,'packages/api-contract').replaceAll('\\','/');
  const alias=Object.fromEntries(['search','social','rounds','admin','journey','connection','schemas'].map(name=>
    ['@tripmate/api-contract'+(name==='schemas'?'':'/'+name),contract+'/'+name+'.ts']));
  await build({root:resolve(dir,'apps/web'),envDir:false,mode:'device-review',logLevel:'error',
    build:{outDir,emptyOutDir:true},resolve:{alias}});
  built=true;
}
export async function openPrevious(old,path,baseURL){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(new URL(path,baseURL).origin,baseURL);
  const assets={count:0};
  await oldWeb();
  const html=new URL(path,baseURL).pathname;
  await old.route(url=>url.origin===baseURL && (url.pathname===html || /^\/assets\/[a-zA-Z0-9._-]+\.(js|css)$/.test(url.pathname)),async route=>{
    const name=new URL(route.request().url()).pathname;
    if(name!==html)assets.count++;
    await route.fulfill({path:resolve(outDir,name===html?'index.html':name.slice(1))});
  });
  await old.goto(path);
  return assets;
}

export async function checkRollback({p,baseURL,shot,record},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  const owner=await ownerOf(p);
  const {trip,path,add,read}=await newPlan(owner,{title:'Sáng đầu năm'});
  const title='Hẹn ở cầu gỗ',updated='Hẹn ở cầu gỗ bên hồ';
  await add({title,time:'08:00'});
  const endpoint=trip+'/day-preferences';
  const prefs=()=>call(owner,endpoint);
  const state=await read();
  const change={baseRevision:state.trip.revision,operationId:key(),expected:(await prefs()).version,change:{kind:'askOnly',enabled:true}};
  const version=await call(owner,endpoint,change);
  assert(version.askOnly);
  const rows=tab=>tab.locator('.tm-plan-line .tm-plan-row');
  await p.goto(path);
  await rows(p).filter({hasText:title}).click();
  const input=p.locator('.tm-activity-note .tm-writing-title input');
  await input.fill(updated);
  await shot(p,'dalat-switch-edit-'+width);
  const old=await p.context().newPage();
  old.setDefaultTimeout(13000);
  await old.setViewportSize(p.viewportSize());
  let optional=0,oldAssets=0;
  old.on('request',req=>{if(req.url()===baseURL+endpoint)optional++});
  try{
    process.env.VITE_TRIPMATE_COMPANION='off';
    await call(owner,endpoint,undefined,'GET',404);
    await call(owner,endpoint,change,'POST',404);
    assert.equal(await input.inputValue(),updated);
    const [reply]=await Promise.all([p.waitForResponse(r=>r.url()===baseURL+trip+'/apply' && r.request().method()==='POST'),
      p.locator('.tm-plan-save button[type=submit]').click()]);
    assert.equal(reply.status(),200);
    await input.waitFor({state:'hidden'});
    const after=await read();
    assert.equal(after.trip.revision,state.trip.revision+1);
    assert.deepEqual(after.activities.map(s=>[s.title,s.time]),[[updated,'08:00']]);
    const assets=await openPrevious(old,path,baseURL);
    await rows(old).filter({hasText:updated}).waitFor();
    assert.equal(await rows(old).locator('time.tm-tabular-nums').first().innerText(),'08:00');
    oldAssets=assets.count;
    assert(oldAssets>0);
    assert.equal(optional,0);
    await shot(old,'dalat-old-web-'+width);
  }finally{
    process.env.VITE_TRIPMATE_COMPANION='on';
    await old.close();
  }
  assert.deepEqual(await prefs(),version);
  await p.reload();
  await rows(p).filter({hasText:updated}).waitFor();
  await record({id:'C19',width,release,oldAssets,disabledRead:404,disabledWrite:404,draftKept:true,revisionDelta:1,privateChoiceRestored:true});
}
