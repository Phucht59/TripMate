import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {chromium,webkit,firefox} from 'playwright-core';
import {createServer} from 'vite';
import {nativeTabs} from './check-native-stop.mjs';

const refused=process.argv.includes('--denied-read');
const removing=process.argv.includes('--delete-return');
const before=process.argv.includes('--before');
const native=process.argv.includes('--native');
const back=process.argv.includes('--back');
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',cacheDir:'node_modules/.vite-ledger-return',
  server:{host:'127.0.0.1',port:4188,strictPort:true,hmr:false},
  plugins:before?[{name:'baseline',enforce:'pre',load(id){
    if(id.endsWith('/features/Expenses.tsx'))return execFileSync('git',['show',(removing?'905c983':'4a73109')+':src/apps/web/src/features/Expenses.tsx'],{encoding:'utf8'});
  }}]:[]});
async function run(engine,width){
  const tabs=native?await nativeTabs():null;
  const browser=!tabs&&await engine.launch(engine===chromium?{channel:'msedge'}:{});
  const page=tabs?.page??await browser.newPage();
  const other=await tabs?.context.newPage();
  const gate=Promise.withResolvers(), totals=Promise.withResolvers();
  const reads=[],writes=[],errors=[];
  let revision=1,locked=false,revoked=false,tripReads=0;
  const checking=Promise.withResolvers();
  try{
    await page.bringToFront();
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewportSize({width,height:844});
    await page.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:'reduce'});
    const list=items=>({items,nextCursor:null});
    await page.route('**/v1/**',async route=>{
      const url=new URL(route.request().url()),path=url.pathname.slice(3);
      if(route.request().method()!=='GET')writes.push(path);
      if(removing&&route.request().method()==='DELETE'){
        const body=route.request().postDataJSON();
        assert.equal(body.visibility,'private');
        assert.equal(path,'/trips/river/expenses/e25');
        revision++;
        return route.fulfill({json:{revision,status:'confirmed',operationId:body.operationId}});
      }
      const trip={id:'river',title:'Đi Hội An',destination:'Hội An',state:'OPEN',revision};
      const members=[{uid:'linh',name:'Linh'},{uid:'bao',name:'Bảo'}];
      const overview={members,canManage:true,split:revision===1?[{from:'linh',to:'bao',currency:'VND',minorAmount:42000}]:[],
        sharedActual:{VND:42000},privateActual:{VND:32000}};
      if(path.includes('/expenses')){
        const scope=url.searchParams.get('visibility');
        const cursor=url.searchParams.get('cursor');
        reads.push([scope,cursor]);
        if(refused && (cursor || (width===1440 && path.endsWith('/overview') && reads.length>2))){
          revoked=true;
          return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
        }
        if(locked)await (!before&&path.endsWith('/overview')?totals:gate).promise;
        if(path.endsWith('/overview'))return route.fulfill({json:overview});
        const rows=Array.from({length:36},(_,i)=>({id:'e'+i,visibility:scope,ownerUid:'linh',payerUid:'linh',
          originalAmount:1000,currency:'VND',splitWith:[],category:i===1?'Mua sắm':'Ăn uống',
          note:scope==='private'?'Riêng '+i:'Chung '+i,createdAt:i+1}));
        if(removing&&revision>1)rows.splice(25,1);
        else if(revision>1){
          rows.shift();
          rows.unshift({...rows[0],note:'Khoản mới',id:'fresh',category:'Ăn uống'});
          rows.unshift({...rows[0],note:'Mới nhất',id:'latest'});
        }
        const start=cursor?rows.findIndex(row=>row.id===cursor)+1:0;
        const items=rows.slice(start,start+20);
        return route.fulfill({json:{items,nextCursor:items.length===20?items.at(-1).id:null}});
      }
      if(refused&&path==='/trips/river'){
        tripReads++;
        if(revoked){
          checking.resolve();
          await gate.promise;
        }
      }
      const json=path==='/trips/river'?{trip,activities:[],role:revoked?'VIEWER':'OWNER'}:
        path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
      await route.fulfill({json});
    });
    await page.goto('http://127.0.0.1:4188/community');
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
      history.pushState({},'','/trips/river/expenses');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    const scope=page.locator('.tm-ledger-scope button').last();
    const food=page.locator('.tm-expense-filters button').nth(3);
    const note=text=>page.getByText(text,{exact:true});
    const row=note('Riêng 24');
    await note('Chung 0').waitFor();
    if(refused){
      await page.locator('.tm-balance').waitFor();
      if(width===390)await page.locator('.tm-expense-list').getByText('Tải thêm',{exact:true}).click();
      else{
        await page.getByRole('button',{name:'Ghi nhanh chi phí'}).click();
        const dialog=page.getByRole('dialog');
        await dialog.locator('[name=vnd-display]').fill('123000');
        await dialog.locator('summary').click();
      }
      await Promise.race([checking.promise,page.waitForTimeout(4000).then(()=>{throw Error('missing trip recheck')})]);
      await page.waitForTimeout(150);
      assert.equal(await page.locator('.tm-expense-row:visible,.tm-balance:visible,dialog[open]:visible').count(),0);
      gate.resolve();
      await page.getByText(/Chi phí không khả dụng/).waitFor();
      assert.equal(await page.locator('.tm-expense-row,.tm-balance,dialog[open]').count(),0);
      assert.equal(tripReads,2);
      assert.equal(reads.length,3);
      assert.deepEqual(writes,[]);
      assert.deepEqual(errors,[]);
      console.log('PASS denied',engine.name(),width);
      return;
    }
    await scope.click();
    await note('Riêng 0').waitFor();
    await food.click();
    await page.locator('.tm-expense-list').getByText('Tải thêm',{exact:true}).click();
    await row.waitFor();
    await row.evaluate(el=>el.scrollIntoView({block:'center'}));
    await page.waitForTimeout(250);
    const top=(await row.boundingBox()).y;
    if(removing){
      const menu=page.locator('[data-expense-id=e25] .tm-expense-row-menu');
      await menu.locator('summary').click();
      await menu.locator('button.tm-danger-action').click();
      const dialog=page.getByRole('alertdialog');
      await dialog.getByText(/Riêng 25/).waitFor();
      reads.length=0;
      const reload=page.waitForResponse(r=>r.request().method()==='GET'&&r.url().includes('/expenses?'));
      await dialog.locator('button.tm-destructive').click();
      await dialog.waitFor({state:'detached'});
      await reload;
      await page.locator('.tm-ledger strong').waitFor();
      if(!before)await row.waitFor();
      await page.waitForLoadState('networkidle');
      const y=await row.count()?(await row.boundingBox()).y:null;
      console.log('DELETE RETURN',engine.name(),width,top,y,reads);
      assert.equal(await note('Riêng 25').count(),0);
      assert.equal(await scope.getAttribute('aria-pressed'),'true');
      assert.equal(await food.getAttribute('aria-pressed'),'true');
      assert.deepEqual(writes,['/trips/river/expenses/e25']);
      if(before)assert.equal(y,null);
      else{
        assert(y!==null&&Math.abs(y-top)<2);
        assert.deepEqual(reads.filter(([scope])=>scope),[['private',null],['private','e19']]);
      }
      assert.deepEqual(errors,[]);
      return;
    }
    const toggle=async hidden=>{
      if(tabs)await (hidden?other:page).bringToFront();
      else await page.evaluate(hidden=>{
        Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
      },hidden);
      await page.waitForFunction(value=>document.hidden===value,hidden,{polling:50});
    };
    if(back){
      await page.locator('.tm-trip-tabs a[href$="/planner"]').evaluate(link=>link.click());
      await page.waitForURL('**/planner');
      await scope.waitFor({state:'detached'});
    }else await toggle(true);
    reads.length=0;
    locked=true;
    revision++;
    if(back)await page.goBack();else await toggle(false);
    await scope.waitFor();
    await page.waitForTimeout(320);
    const old=await note('Riêng 0').isVisible();
    const shared=await scope.getAttribute('aria-pressed')!=='true';
    console.log('RESUMING',engine.name(),width,{old,shared,reads});
    if(!back&&width===390&&engine===chromium)await page.screenshot({path:'.local/launch/v4-ledger-wait-'+(before?'before':'after')+'.png'});
    if(!before){
      assert.equal(await page.locator('.tm-loading').count(),1);
      assert.equal(await page.locator('.tm-ledger,.tm-expense-row').count(),0);
    }
    locked=false;
    gate.resolve();
    if(!before){
      await row.waitFor();
      await page.waitForTimeout(150);
      assert(Math.abs(top-(await row.boundingBox()).y)<2);
    }
    totals.resolve();
    await page.waitForTimeout(450);
    const y=await row.count()?(await row.boundingBox())?.y:null;
    console.log('LEDGER',engine.name(),width,top,y,reads);
    if(width===390&&engine===chromium)await page.screenshot({path:'.local/launch/v4-ledger-'+(back?'back':'tab')+'-'+(before?'before':'after')+'.png'});
    if(before){assert(back?shared:old);return}
    assert(!old&&!shared);
    assert.equal(await food.getAttribute('aria-pressed'),'true');
    assert(Math.abs(top-y)<2);
    assert.equal(await note('Riêng 0').count(),0);
    assert.equal(await note('Khoản mới').count(),1);
    assert.equal(await page.locator('.tm-expense-row').count(),36);
    assert.deepEqual(reads.filter(([scope])=>scope),[['private',null],['private','e18']]);
    assert.equal(reads.filter(([scope])=>!scope).length,1);
    assert.equal(await page.locator('.tm-expense-summary').count(),0);
    if(process.argv.includes('--draft')){
      await page.getByRole('button',{name:'Ghi nhanh chi phí'}).click();
      const dialog=page.getByRole('dialog');
      const amount=dialog.locator('[name=vnd-display]');
      await amount.fill('123000');
      await dialog.locator('summary').click();
      const memo=dialog.locator('[name=note]');
      await memo.fill('Cơm trưa');
      await toggle(true);
      await toggle(false);
      await scope.waitFor();
      await page.waitForTimeout(300);
      console.log('DRAFT',await dialog.count(),await memo.count());
      assert.equal(await memo.inputValue(),'Cơm trưa');
      assert.equal(await dialog.locator('[name=amount]').inputValue(),'123000');
    }
    reads.length=0;
    await toggle(true);
    revoked=true;
    await toggle(false);
    await page.getByText(/Chi phí không khả dụng/).waitFor();
    assert.deepEqual(reads,[]);
    assert.equal(await page.getByRole('dialog').count(),0);
    assert.equal(await page.locator('.tm-expense-row').count(),0);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS ledger return',engine.name(),width);
  }finally{gate.resolve();totals.resolve();if(tabs)await tabs.close();else await browser.close()}
}
try{
  await server.listen();
  for(const engine of native||!process.argv.includes('--all')?[chromium]:[chromium,webkit,firefox]){
    for(const width of process.argv.includes('--all')?[390,1440]:[390])await run(engine,width);
  }
}finally{await server.close()}
