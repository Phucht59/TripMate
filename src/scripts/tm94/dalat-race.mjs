import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan,ownerOf} from './trip-fixture.mjs';

// Independent local planner test. No production login, synthetic responses,
// reloads or focus changes while the owner's confirmation is on screen.
export async function checkDalatRace({p,baseURL,login,shot,record},width=1440){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const {start,end,day1:[lake,coffee]}=fixture.trip;
  const owner=await ownerOf(p);
  const {trip,read,add}=await newPlan(owner,{startDate:start,endDate:end});
  const editor=await joinPlan(owner,login,trip,2,'EDITOR');
  const path=trip.slice(3)+'/planner?day='+start;
  const apply=trip+'/apply';
  const writes=[];
  const isWrite=req=>req.method()==='POST' && req.url()===baseURL+apply;
  const track=req=>{if(isWrite(req))writes.push(req.postDataJSON())};
  const rows=tab=>tab.locator('.tm-plan-line .tm-plan-row time.tm-tabular-nums');
  const form=p.locator('.tm-delay-day');
  const confirm=form.locator('.tm-primary');
  const undo=p.locator('.tm-undo-order');
  const minutes=form.locator('[name=lateMinutes]');
  const travel=form.locator('[name=delayTravel]');
  const shift=form.getByRole('button',{name:'Dời cả phần sau',exact:true});
  const stale=form.getByRole('alert').filter({hasText:'Lịch đã thay đổi'});
  const changeAt=(time,baseRevision)=>call(editor,apply,{operationId:key(),baseRevision,
    action:'save-stop',stopId:coffee.id,privateNote:'',fields:{
      title:coffee.title,time,date:start,placeId:null,dayIndex:null,sharedNote:'Hẹn ở cửa bên',
    }});
  const intent={first:lake.id,minutes:26,travel:[7],strategy:'shift'};
  const expected=time=>[{id:lake.id,time:'08:26'},{id:coffee.id,time}];
  async function checkSaved(revision,a,b){
    for(const actor of [owner,editor]){
      const state=await read(actor);
      assert.equal(state.trip.revision,revision);
      assert.equal(state.activities.length,2);
      assert.equal(state.activities.find(s=>s.id===lake.id).time,a);
      const other=state.activities.find(s=>s.id===coffee.id);
      assert.equal(other.time,b);
      assert.equal(other.sharedNote,'Hẹn ở cửa bên');
    }
  }
  async function open(){
    if(!await p.locator('.tm-start-delay').isVisible())await p.locator('.tm-arrange-toggle').click();
    await p.locator('.tm-start-delay').click();
    await form.locator('[name=delayFrom]').selectOption(lake.id);
    await minutes.fill('26');
    await travel.fill('7');
    await shift.click();
  }
  async function kept(){
    assert.equal(await minutes.inputValue(),'26');
    assert.equal(await travel.inputValue(),'7');
    assert.equal(await form.locator('[name=delayFrom]').inputValue(),lake.id);
    assert.equal(await shift.getAttribute('aria-pressed'),'true');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  async function send(button,action,revision){
    const [response]=await Promise.all([p.waitForResponse(res=>isWrite(res.request())),button.click()]);
    assert.equal(response.status(),200);
    const body=response.request().postDataJSON();
    assert.equal(body.action,action);
    assert.equal(body.baseRevision,revision);
    if(action==='delay-day'){
      assert.deepEqual(body.intent,intent);
      assert.deepEqual(body.expected,expected('09:56'));
      await form.waitFor({state:'hidden'});
    }
    assert.equal((await response.json()).revision,revision+1);
  }
  // Hold an actual older API response. The planner must adopt the second
  // update without waiting for the first read, even if it cancels that read.
  const held=Promise.withResolvers(),release=Promise.withResolvers(),finished=Promise.withResolvers();
  const holdFirst=async route=>{
    try{
      const response=await route.fetch();
      assert.equal(response.status(),200);
      held.resolve((await response.json()).trip.revision);
      await release.promise;
      await route.fulfill({response});
    }catch(error){
      held.resolve(error);
      await route.abort().catch(()=>{});
    }finally{finished.resolve()}
  };
  const url=baseURL+trip;
  let timer;
  p.on('request',track);
  try{
    for(const {title,time,id} of [lake,coffee])await add({title,time,date:start},'',id);
    const initial=(await read()).trip.revision;
    assert.equal((await read(editor)).role,'EDITOR');
    for(const tab of [editor.tab,p]){
      await tab.setViewportSize({width,height:width===390?844:900});
      await tab.clock.setFixedTime(new Date(fixture.asOf));
      await tab.bringToFront();
      await tab.goto(path);
      await rows(tab).nth(1).filter({hasText:coffee.time}).waitFor();
    }
    await open();
    const preview=form.locator('.tm-delay-preview li').nth(1);
    await preview.filter({hasText:'09:41'}).waitFor();
    assert.ok(await confirm.isEnabled());
    await p.route(url,holdFirst,{times:1});
    await changeAt('09:20',initial);
    timer=setTimeout(()=>held.resolve(new Error('No read after first revision')),9500);
    const first=await held.promise;
    clearTimeout(timer);
    if(first instanceof Error)throw first;
    assert.equal(first,initial+1);
    assert.ok(await confirm.isDisabled(),'Saving must stop while the latest version loads');
    await changeAt('09:30',initial+1);
    await stale.filter({hasText:'09:30'}).waitFor();
    release.resolve();
    await finished.promise;
    await kept();
    assert.ok(await confirm.isDisabled());
    assert.match(await stale.innerText(),/09:15\s*→\s*09:30/);
    assert.equal(await preview.count(),0);
    await shot(p,'dalat-race-stale-'+width);
    await call(owner,apply,{operationId:key(),action:'delay-day',baseRevision:initial,
      intent,expected:expected('09:41')},'POST',409);
    await checkSaved(initial+2,'08:00','09:30');
    await stale.getByRole('button',{name:'Tính lại theo lịch mới'}).click();
    await preview.filter({hasText:'09:56'}).waitFor();
    await kept();
    assert.match(await preview.innerText(),/09:30\s*→\s*09:56/);
    assert.deepEqual(writes,[],'No automatic schedule write after revalidation');
    await shot(p,'dalat-race-reviewed-'+width);
    await send(confirm,'delay-day',initial+2);
    await checkSaved(initial+3,'08:26','09:56');
    await record({id:'A30',width,twoAccounts:true,lateRead:first,adopted:initial+2,staleStatus:409});
    await record({id:'C04',width,keptInputs:true,confirmedRevision:initial+2,writes:writes.length});
    await send(undo,'undo-order',initial+3);
    await rows(p).nth(1).filter({hasText:'09:30'}).waitFor();
    await checkSaved(initial+4,'08:00','09:30');
    await open();
    await send(confirm,'delay-day',initial+4);
    await undo.waitFor();
    await changeAt('10:12',initial+5);
    await rows(p).nth(1).filter({hasText:'10:12'}).waitFor();
    await undo.waitFor({state:'detached'});
    for(const baseRevision of [initial+5,initial+6]){
      await call(owner,apply,{operationId:key(),action:'undo-order',baseRevision},'POST',409);
    }
    await checkSaved(initial+6,'08:26','10:12');
    assert.deepEqual(writes.map(x=>x.action),['delay-day','undo-order','delay-day']);
    await record({id:'C07',width,restored:initial+4,afterEditor:initial+6,staleUndo:409,reissuedUndo:409});
  }finally{
    clearTimeout(timer);
    release.resolve();
    p.off('request',track);
    await p.unroute(url,holdFirst);
    await editor.tab.context().close();
    await p.clock.setFixedTime(new Date());
  }
}
