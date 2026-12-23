import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';

function measure(menu){
  const panel=menu.querySelector('.tm-action-menu-panel');
  const body=menu.closest('.tm-dialog-body');
  const options=[...panel.querySelectorAll('button')];
  const focus=document.activeElement;
  const p=panel.getBoundingClientRect(),b=body.getBoundingClientRect(),f=focus.getBoundingClientRect();
  const style=getComputedStyle(focus);
  const room=Math.min(f.top-Math.max(p.top,b.top,0),Math.min(p.bottom,b.bottom,innerHeight)-f.bottom,
    f.left-Math.max(p.left,b.left,0),Math.min(p.right,b.right,innerWidth)-f.right);
  return {index:options.indexOf(focus),count:options.length,selected:options.findIndex(o=>o.matches('[aria-pressed=true]')),
    room:Math.floor(room),outline:style.outlineStyle,offset:style.outlineOffset,height:f.height,visible:focus.matches(':focus-visible'),hit:focus.contains(document.elementFromPoint(f.x+f.width/2,f.y+f.height/2)),
    bodyScroll:body.scrollTop,menuScroll:panel.scrollTop,bodyHeight:b.height,menuHeight:p.height,
    outside:Math.ceil(Math.max(0,p.bottom-b.bottom,b.top-p.top,p.right-b.right,b.left-p.left))};
}
async function exercise(page,engine,reduced,out){
  const picker=page.locator('.tm-audience-picker');
  const trigger=picker.locator('summary');
  const key=k=>page.keyboard.press(k);
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height});
    await page.waitForTimeout(400);
  };
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await resize(390,844);
  await trigger.focus();
  await key('Enter');
  await picker.locator('[data-audience-group]').first().waitFor();
  await page.waitForTimeout(330);
  await key('End');
  await page.waitForTimeout(150);
  const first=await picker.evaluate(measure);
  await resize(568,320);
  const short=await picker.evaluate(measure);
  if(!reduced)await page.screenshot({path:out+engine+'-short.png'});
  await resize(568,240);
  const tiny=await picker.evaluate(measure);
  if(!reduced)await page.screenshot({path:out+engine+'-tiny.png'});
  await key('Home');
  await page.waitForTimeout(180);
  const home=await picker.evaluate(measure);
  await key('End');
  await resize(360,640);
  const back=await picker.evaluate(measure);
  await key('Escape');
  await page.waitForTimeout(250);
  const restored=await trigger.evaluate(n=>n===document.activeElement&&!n.closest('details').open);
  await key('Enter');
  await picker.locator('button[aria-pressed=true]').waitFor();
  const same=await picker.evaluate((n,initial)=>[...n.querySelectorAll('button')].indexOf(n.querySelector('button[aria-pressed=true]'))===initial,first.selected);
  const choices=[];
  for(const kind of ['original','group','private']){
    if(kind!=='original'){
      await key('End');
      if(kind==='private')await key('ArrowUp');
      const option=picker.locator('button:focus');
      if(kind==='group')assert(await option.evaluate(b=>b.hasAttribute('data-audience-group')));
      else assert.equal((await option.innerText()).trim(),'Chỉ mình tôi');
      await key('Enter');
      await page.waitForTimeout(260);
      assert(await trigger.evaluate(n=>n===document.activeElement&&!n.closest('details').open));
      await key('Enter');
    }
    await picker.locator('.tm-audience-check').waitFor();
    await page.waitForTimeout(270);
    const choice=await picker.evaluate(n=>{
      const checked=n.querySelector('button[aria-pressed=true]');
      const mark=checked.querySelector('.tm-audience-check');
      const title=n.querySelector('summary').innerText.trim();
      return {group:checked.hasAttribute('data-audience-group'),private:title==='Chỉ mình tôi',
        titleMatches:checked.innerText.trim().startsWith(title)&&title.length>0,
        count:n.querySelectorAll('[aria-pressed=true]').length,icons:n.querySelectorAll('.tm-audience-check').length,
        marked:mark?.getAttribute('aria-hidden')==='true'&&mark.getBoundingClientRect().width>=16,
        overflow:checked.scrollWidth-checked.clientWidth};
    });
    choices.push(choice);
    if(engine==='edge'&&!reduced)await page.screenshot({path:out+kind+'.png'});
  }
  await key('Escape');
  return {engine,reduced,first,short,tiny,home,back,restored,same,choices};
}
export async function checkAudience({baseURL,out,f}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const report={engines:{},checks:[],errors:[],listen:[]};
  try{
    for(const [engine,driver,options] of [['edge',chromium,{channel:'msedge'}],['webkit',webkit,{}],['firefox',firefox,{}],['chrome',chromium,{channel:'chrome'}]]){
      const browser=await driver.launch({headless:true,...options});
      try{
        report.engines[engine]=browser.version();
        const page=await browser.newPage({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block'});
        page.setDefaultTimeout(10000);
        await page.route(url=>url.hostname!=='127.0.0.1',route=>route.abort());
        page.on('response',response=>{
          const url=new URL(response.url());
          if(url.pathname==='/google.firestore.v1.Firestore/Listen/channel')
            report.listen.push({engine,sameOrigin:url.origin===baseURL,status:response.status()});
        });
        page.on('pageerror',e=>report.errors.push([engine,e.name]));
        await page.goto('/trips');
        await page.locator('[name=email]').fill(f.accounts[0]);
        await page.locator('[name=password]').fill(f.password);
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
        await page.waitForURL('**/trips');
        await page.goto('/community');
        await page.getByRole('button',{name:'Bạn vừa đi đâu?',exact:true}).click();
        await page.locator('.tm-audience-picker summary').waitFor();
        await page.evaluate(()=>document.fonts.ready);
        for(const reduced of [false,true]){
          const row=await exercise(page,engine,reduced,out);
          console.log(engine,reduced,row.short.room,row.short.hit,row.tiny.room,row.tiny.hit,row.home.room,row.restored,row.same);
          report.checks.push(row);
        }
      }finally{await browser.close()}
    }
  }finally{await writeFile(out+'result.json',JSON.stringify(report,null,2)+'\n')}
  assert.deepEqual(report.errors,[]);
  assert.equal(report.checks.length,8);
  for(const engine of Object.keys(report.engines))assert(report.listen.some(l=>l.engine===engine&&l.sameOrigin&&l.status===200),engine);
  for(const row of report.checks){
    assert(row.choices[1].group&&!row.choices[1].private&&row.choices[2].private&&!row.choices[2].group);
    for(const state of row.choices)assert(state.titleMatches&&state.marked&&state.count===1&&state.icons===1&&state.overflow<=1,JSON.stringify(state));
    assert(row.restored&&row.same&&row.first.selected>=0);
    for(const step of ['first','short','tiny','home','back']){
      const m=row[step];
      assert.equal(m.index,step==='home'?0:m.count-1);
      assert.equal(m.selected,row.first.selected);
      assert.equal(m.bodyScroll,row.first.bodyScroll);
      assert(m.height>=44&&m.outline!=='none'&&parseFloat(m.offset)<=0);
      assert(m.hit&&m.visible&&m.room>=3&&m.outside<=1,JSON.stringify([row.engine,step,m]));
    }
  }
}
