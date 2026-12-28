import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {key,newPlan} from './trip-fixture.mjs';

const origin='https://127.0.0.1:4173';
const zone='Asia/Ho_Chi_Minh';
const venues=new Map([['da-lat','Hồ Xuân Hương'],['vn-ca-phe-tung','Cà phê Tùng']]);
const tomorrow=day=>new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
const button=(node,name)=>node.getByRole('button',{name,exact:true});
const startLabel='Chuẩn bị giúp tôi',stopLabel='Dừng chuẩn bị';

export async function checkPrepare({p:primary,login,baseURL,shot,record},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  assert.equal(baseURL,origin);
  assert.equal(new URL(primary.url()).origin,origin);
  // Keep this separate from the saved-place and Today actors. Touch only
  // missing saves, and use a fresh trip and browser session for each width.
  const actor=await login(9),p=actor.tab;
  const added=[],errors=[];
  p.on('pageerror',error=>errors.push(error.name));
  try{
    assert.equal(new URL(p.url()).origin,origin);
    await p.bringToFront();
    await p.setViewportSize({width,height:width===390?844:900});
    for(const id of venues.keys()){
      const path='/v1/saved/place/'+id;
      if(!await call(actor,path)){
        await call(actor,path,{enabled:true},'PUT');
        added.push(path);
      }
    }
    const saved=(await call(actor,'/v1/saved?kind=place')).items.filter(item=>item.available);
    for(const id of venues.keys())assert.equal(saved.filter(item=>item.id===id).length,1);
    const localToday=new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(Date.now());
    const startDate=[tomorrow(localToday),'2027-01-02'].sort().at(-1);
    const endDate=tomorrow(startDate);
    const plan=await newPlan(actor,{title:'Dạo quanh Đà Lạt '+key().slice(0,5),destination:'Đà Lạt',
      timezone:zone,startDate,endDate});
    const baseline=await plan.read(),prefPath=plan.trip+'/day-preferences';
    const prefs=()=>call(actor,prefPath);
    const privatePath=plan.trip+'/private';
    const previousNotes=(await call(actor,privatePath)).stopNotes;
    const scheduleWrites=[];
    p.on('request',req=>{
      const path=new URL(req.url()).pathname;
      if([plan.trip,plan.trip+'/apply',privatePath].includes(path) && !['GET','HEAD','OPTIONS'].includes(req.method()))
        scheduleWrites.push(path);
    });
    const untouched=async()=>{
      const current=await plan.read();
      assert.deepEqual(scheduleWrites,[]);
      assert.equal(current.trip.revision,baseline.trip.revision);
      assert.deepEqual(current.activities,[]);
      assert.deepEqual((await call(actor,privatePath)).stopNotes,previousNotes);
    };
    const menu=p.locator('.tm-plan-toolbar .tm-action-menu').filter({has:p.locator('summary[aria-label="Quản lý chuyến đi"]')});
    const choice=p.locator('.tm-day-start .tm-day-choice');
    const draft=choice.getByRole('button',{name:/Xem bản nháp riêng/});
    const editor=p.locator('.tm-activity-note');
    const activate=async name=>{
      const summary=menu.locator('summary').first();
      if(!await menu.evaluate(element=>element.hasAttribute('open')))await summary.click();
      const control=button(menu,name);
      await control.waitFor();
      if(name===startLabel || name===stopLabel)
        assert.equal(await control.getAttribute('aria-pressed'),String(name===stopLabel));
      return control;
    };
    const change=async(name,expected)=>{
      const control=await activate(name);
      const pending=p.waitForResponse(r=>new URL(r.url()).pathname===prefPath && r.request().method()==='POST');
      await control.click();
      const response=await pending;
      assert.equal(response.status(),200);
      assert.deepEqual(response.request().postDataJSON().change,expected);
      const result=await response.json();
      assert.equal(result.prepareThrough,expected.kind==='prepare' && expected.enabled ? endDate:null);
      return result;
    };
    const checkOff=async()=>{
      await choice.locator('.tm-start-saved').waitFor();
      assert.equal(await draft.count(),0);
      assert.equal((await prefs()).prepareThrough,null);
      await untouched();
    };
    await p.goto('/trips/'+plan.id+'/planner?day='+startDate);
    await checkOff();
    await change(startLabel,{kind:'prepare',enabled:true});
    await draft.waitFor();
    await untouched();
    await p.reload();
    await draft.waitFor();
    assert.equal((await prefs()).prepareThrough,endDate);
    assert.equal(await draft.count(),1);
    await draft.scrollIntoViewIfNeeded();
    assert.ok(await draft.evaluate(element=>{
      const box=element.getBoundingClientRect();
      return box.left>=-1 && box.right<=innerWidth+1 && document.documentElement.scrollWidth<=innerWidth+1;
    }));
    const readContrast=()=>choice.locator('.tm-private-backup').evaluate(box=>{
      const canvas=document.createElement('canvas').getContext('2d');
      const light=color=>{
        canvas.fillStyle=color;
        canvas.fillRect(0,0,1,1);
        const [r,g,b]=Array.from(canvas.getImageData(0,0,1,1).data,v=>v/255)
          .map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
        return .2126*r+.7152*g+.0722*b+.05;
      };
      const bg=light(getComputedStyle(box).backgroundColor);
      return Array.from(box.querySelectorAll('small,strong,span,button'),el=>{
        const ink=light(getComputedStyle(el).color);
        return Math.round(100*Math.max(ink,bg)/Math.min(ink,bg))/100;
      });
    });
    const contrast=await readContrast();
    assert.equal(contrast.length,4);
    assert.ok(contrast.every(ratio=>ratio>=4.5),'Backup text contrast: '+contrast);
    await shot(p,'dalat-prepare-ready-'+width);
    await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    const darkContrast=await readContrast();
    assert.ok(darkContrast.every(ratio=>ratio>=4.5),'Backup dark contrast: '+darkContrast);
    const dimensions=p.viewportSize();
    if(width===390)await p.setViewportSize({width:320,height:640});
    await draft.scrollIntoViewIfNeeded();
    assert.ok(await draft.evaluate(el=>{
      const box=el.getBoundingClientRect();
      return box.height>=44 && box.left>=-1 && box.right<=innerWidth+1 && document.documentElement.scrollWidth<=innerWidth+1;
    }),'Draft trigger must remain visible at the narrowest width');
    await shot(p,'dalat-prepare-night-'+width);
    await p.setViewportSize(dimensions);
    await p.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='light');
    await draft.click();
    await editor.waitFor();
    const main=await editor.locator('.tm-writing-title input').inputValue();
    const names=[...venues.values()];
    assert.ok(names.includes(main),'Primary place should be one of the two saved places');
    const backup=names.find(name=>name!==main);
    const notes=editor.locator('.tm-plan-notes');
    if(!await notes.isVisible())await editor.locator('details.tm-stop-field summary').filter({hasText:'Ghi chú'}).click();
    assert.equal(await button(notes,'Chỉ mình tôi').getAttribute('aria-pressed'),'true');
    const privateField=notes.locator('textarea[aria-label="Chỉ mình tôi"]');
    assert.ok((await privateField.inputValue()).includes(backup),'Backup should appear in the private note');
    await privateField.scrollIntoViewIfNeeded();
    await shot(p,'dalat-prepare-private-'+width);
    await button(notes,'Cả nhóm').click();
    assert.equal(await notes.locator('textarea[aria-label="Ghi chú chung"]').inputValue(),'');
    await button(notes,'Chỉ mình tôi').click();
    assert.ok((await privateField.inputValue()).includes(backup));
    await untouched();
    if(width>=1200)await button(p,'Đóng chi tiết').click();
    else await p.keyboard.press('Escape');
    await editor.waitFor({state:'detached'});
    await untouched();
    await change(stopLabel,{kind:'prepare',enabled:false});
    await draft.waitFor({state:'hidden'});
    await checkOff();
    await p.reload();
    await checkOff();
    await change(startLabel,{kind:'prepare',enabled:true});
    await draft.waitFor();
    const resetDialog=p.waitForEvent('dialog').then(async dialog=>{
      assert.equal(dialog.type(),'confirm');
      await dialog.accept();
    });
    const reset=await change('Đặt lại tùy chọn ngày của tôi',{kind:'reset'});
    await resetDialog;
    assert.equal(reset.askOnly,false);
    assert.deepEqual(reset.rest,[]);
    assert.deepEqual(reset.muted,[]);
    await draft.waitFor({state:'hidden'});
    await p.reload();
    await checkOff();
    await shot(p,'dalat-prepare-reset-'+width);
    // No visit between calendar edits. Restoring the dates must not revive consent.
    await change(startLabel,{kind:'prepare',enabled:true});
    await draft.waitFor();
    await p.goto('/privacy.html');
    await plan.apply({action:'dates',startDate,endDate:tomorrow(endDate)});
    await plan.apply({action:'dates',startDate,endDate});
    assert.equal((await prefs()).prepareThrough,null);
    assert.deepEqual((await plan.read()).activities,[]);
    assert.deepEqual(errors,[]);
    await record({id:'C03-prepare',width,startDate,endDate,preparedThrough:endDate,savedPair:true,contrast,darkContrast,calendarRestoredConsentExpired:true,
      privateBackup:true,groupNoteEmpty:true,openedAfterReload:true,disabledAfterReload:true,
      resetAfterReload:true,scheduleWrites:scheduleWrites.length});
  }catch(error){
    await shot(p,'dalat-prepare-failure-'+width);
    throw error;
  }finally{
    try{
      for(const path of added)await call(actor,path,{enabled:false},'PUT');
    }finally{
      await p.context().close();
      await primary.bringToFront();
    }
  }
}
