// Keyboard walk on the built demo. Sample the browser accessibility tree
// itself, not only DOM attributes. Never persist page text or account data.
import assert from 'node:assert/strict';
async function sample(p,cdp){
  const details=await p.evaluate(()=>{
    const el=document.activeElement;
    if(!(el instanceof HTMLElement)||el===document.body)return null;
    const r=el.getBoundingClientRect();
    let seen=0;
    for(const x of [.15,.5,.85])for(const y of [.15,.5,.85]){
      const hit=document.elementFromPoint(r.x+x*r.width,r.y+y*r.height);
      if(hit && el.contains(hit))seen++;
    }
    const center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return {tag:el.localName,css:el.classList[0]??'',expenseAction:el.matches('.tm-expense-row-menu > summary')||undefined,inside:!!el.closest('main'),seen,
      coveredBy:seen===0?center?.closest('header,nav,footer,aside,[class]')?.classList[0]:undefined,
      rect:[r.x,r.y,r.width,r.height].map(Math.round),focusVisible:el.matches(':focus-visible')};
  });
  if(!details)return null;
  const {nodes}=await cdp.send('Accessibility.getFullAXTree');
  const node=nodes.find(n=>n.properties?.some(prop=>prop.name==='focused'&&prop.value.value===true)&&n.role?.value!=='RootWebArea');
  return {...details,role:node?.role?.value??'missing',named:!!node?.name?.value?.trim()};
}
export async function checkTabPath({p,f,cdp,out,c}){
  const routes=[
    ['explore','/explore','.tm-moment[data-kind=place]'],
    ['place','/places/da-lat','main h1'],
    ['planner','/trips/'+f.tripId+'/planner','.tm-trip-workspace[data-role=OWNER]'],
    ['today','/today','.tm-today-header time'],
    ['expenses','/trips/'+f.tripId+'/expenses','#trip-transfers'],
  ];
  c.routes=[];
  c.listen=[];
  const observe=(page,engine)=>page.on('response',response=>{
    const url=new URL(response.url());
    if(url.pathname==='/google.firestore.v1.Firestore/Listen/channel'){
      c.listen.push({engine,sameOrigin:url.origin==='https://127.0.0.1:4173',status:response.status()});
    }
  });
  observe(p,'edge');
  c.filters=[];
  await p.goto('/trips/'+f.tripId+'/expenses');
  for(const [scale,width] of [[100,350],[150,320]])c.filters.push(await filters(p,out,'edge',scale,width));
  const {chromium,webkit,firefox}=await import('playwright-core');
  for(const [name,driver,options] of [['chrome',chromium,{channel:'chrome'}],['firefox',firefox,{}],['webkit',webkit,{}]]){
    const browser=await driver.launch({headless:true,...options});
    try{
      const page=await browser.newPage({baseURL:new URL(p.url()).origin,ignoreHTTPSErrors:true,locale:'vi-VN',serviceWorkers:'block'});
      page.setDefaultTimeout(15000);
      await page.route(url=>url.hostname!=='127.0.0.1',route=>route.abort());
      observe(page,name);
      const errors=[];
      page.on('pageerror',error=>errors.push([error.name.slice(0,30),/Listen/.test(error.message)?'Listen':'other']));
      await page.goto('/trips');
      await page.locator('[name=email]').fill(f.accounts[0]);
      await page.locator('[name=password]').fill(f.password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.waitForURL('**/trips');
      await page.goto('/trips/'+f.tripId+'/expenses');
      for(const [scale,width] of [[100,350],[150,320]]){
        c.filters.push({...await filters(page,out,name,scale,width),version:browser.version()});
      }
      assert.deepEqual(errors,[]);
      assert(c.listen.some(r=>r.engine===name&&r.sameOrigin&&r.status===200),name+' missing 200 Listen');
    } finally { await browser.close(); }
  }
  if(process.argv.includes('--chips-only')){
    assert(c.filters.every(r=>!r.issues),'Clipped category button');
    return;
  }
  await cdp.send('Accessibility.enable');
  for(const [width,height] of [[350,680],[1440,900]]){
    await p.setViewportSize({width,height});
    await p.emulateMedia({reducedMotion:'reduce',colorScheme:width===350?'dark':'light'});
    for(const [route,path,ready] of routes){
      const row={route,width,height,steps:[],problems:[]};
      c.routes.push(row);
      await p.goto(path);
      await p.locator(ready).first().waitFor();
      await p.waitForTimeout(500);
      await p.keyboard.press('Tab');
      row.skip=await p.evaluate(()=>document.activeElement?.matches('.tm-skip-link'));
      if(row.skip)await p.keyboard.press('Enter');
      row.target=await p.evaluate(()=>document.activeElement?.id==='main-content');
      for(let i=0;i<32;i++){
        await p.keyboard.press('Tab');
        await p.waitForTimeout(75);
        const step=await sample(p,cdp);
        if(!step)break;
        row.steps.push(step);
        if(!step.seen || !step.focusVisible || step.role==='missing'||(!step.named && ['button','link','textbox','combobox','searchbox','DisclosureTriangle'].includes(step.role))){
          row.problems.push(i);
          if(row.problems.length<=3)await p.screenshot({path:out+route+'-'+width+'-'+i+'.png'});
        }
        if(!step.inside && row.target)break;
      }
      if(route==='expenses'){
        const controls=row.steps.filter(r=>r.expenseAction);
        assert(controls.length>0&&controls.every(r=>r.rect[2]>=44&&r.rect[3]>=44),'Expense actions');
      }
      console.log(route,width,row.skip,row.target,row.steps.length,JSON.stringify(row.problems));
    }
  }
  assert(c.filters.every(r=>!r.issues),'Clipped category button');
  assert(c.listen.some(r=>r.engine==='edge'&&r.sameOrigin&&r.status===200));
  assert(c.routes.every(r=>r.skip && r.target && r.steps.length && !r.problems.length),'Keyboard or accessibility tree issue');
}
async function filters(p,out,engine,scale,width=350){
  await p.setViewportSize({width,height:680});
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  const strip=p.locator('.tm-expense-filters');
  const buttons=strip.getByRole('button');
  await buttons.first().waitFor();
  await p.evaluate(n=>{document.documentElement.style.fontSize=n+'%'},scale);
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForTimeout(300);
  const count=await buttons.count();
  assert.equal(count,7);
  const samples=[];
  await buttons.first().focus();
  for(let i=1;i<=2*(count-1);i++){
    const reverse=i>=count;
    const index=reverse?2*(count-1)-i:i;
    await p.keyboard.press(reverse?'Shift+Tab':'Tab');
    await p.waitForTimeout(125);
    const sample=await buttons.nth(index).evaluate(el=>{
      const rect=el.getBoundingClientRect(),row=el.parentElement.getBoundingClientRect();
      return {focus:el===document.activeElement,outline:el.matches(':focus-visible'),
        left:Math.round(rect.left-row.left),right:Math.round(row.right-rect.right),width:Math.round(rect.width),
        height:Math.round(rect.height),unchanged:el.parentElement.firstElementChild.getAttribute('aria-pressed')==='true'};
    });
    samples.push({index,reverse,...sample});
    if((index===4&&!reverse)||(index===2&&reverse)||(index===4&&reverse)){
      await p.screenshot({path:out+engine+'-'+width+'-'+scale+'-'+index+(index===4&&reverse?'-back':'')+'.png'});
    }
  }
  await p.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  const issues=samples.filter(s=>!s.focus||!s.unchanged||!s.outline||s.width<44||s.height<44||s.left< -1||s.right< -1);
  console.log(engine,width,scale,issues.length);
  return {engine,width,scale,samples,issues:issues.length};
}
