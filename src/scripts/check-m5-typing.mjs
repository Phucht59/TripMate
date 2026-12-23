import {chromium,webkit,firefox} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Keep the layout viewport intact and simulate only the space left by the IME.
export async function checkTyping({baseURL,f,out}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const runs=[],errors=[];
  try{
    for(const [engine,driver,options] of [['edge',chromium,{channel:'msedge'}],['webkit',webkit,{}],['firefox',firefox,{}],['chrome',chromium,{channel:'chrome'}]]){
      const browser=await driver.launch({headless:true,...options});
      const page=await browser.newPage({baseURL,ignoreHTTPSErrors:true,serviceWorkers:'block',locale:'vi-VN',
        reducedMotion:'reduce',viewport:{width:390,height:844}});
      page.setDefaultTimeout(12000);
      const run={engine,version:browser.version(),rows:[]};
      runs.push(run);
      try{
        const probe=await page.request.get('/trips');
        assert(probe.headers()['content-security-policy']?.includes("connect-src 'self'"));
        page.on('request',r=>{
          const url=new URL(r.url());
          if(url.protocol.startsWith('http')&&url.origin!==baseURL)errors.push([engine,'outside']);
        });
        let step='login';
        run.listeners=[];
        page.on('response',r=>{
          if(new URL(r.url()).pathname==='/google.firestore.v1.Firestore/Listen/channel')run.listeners.push([step,r.status()]);
        });
        page.on('pageerror',e=>{
          const message=(e.name+':'+e.message).replace(/https?:[^ ]+/g,m=>{
            try{return new URL(m).pathname.split('/').slice(0,3).join('/')}catch{return '[url]'}
          });
          errors.push([engine,step,message.slice(0,130)]);
        });
        await page.goto('/trips');
        await page.locator('[name=email]').fill(f.accounts[1]);
        await page.locator('[name=password]').fill(f.password);
        const auth=page.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
        const headers={authorization:(await auth).headers().authorization};
        await page.waitForURL('**/trips');
        assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
        const token=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{
          method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({email:f.accounts[0],password:f.password,returnSecureToken:true}),
        });
        assert(token.ok);
        const owner={authorization:'Bearer '+(await token.json()).idToken};
        const created=await page.request.post('/v1/trips',{headers:owner,data:{
          operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),title:'Sáng bên hồ',
          destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-26',endDate:'2026-12-27',savedPlaceIds:[],
        }});
        assert.equal(created.status(),200);
        const {id}=await created.json();
        const api='/v1/trips/'+id;
        const invite=await page.request.post(api+'/invites',{headers:owner,data:{
          operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),role:'EDITOR',handle:'demo-companion',
        }});
        assert.equal(invite.status(),200);
        const accepted=await page.request.post('/v1/invites/'+(await invite.json()).id+'/accept',{headers,data:{}});
        assert.equal(accepted.status(),200);
        step='planner';
        await page.goto('/trips/'+id+'/planner');
        const form=page.locator('form.tm-activity-note');
        await page.locator('.tm-add-day-stop:visible').first().click();
        await form.locator('.tm-writing-title input').fill('Bữa sáng');
        await form.locator('input[type=time]').fill('07:30');
        await form.locator('details.tm-stop-field summary').filter({hasText:'Ghi chú'}).click();
        const shared='Hẹn ở cổng chính';
        await form.getByRole('textbox',{name:'Ghi chú chung',exact:true}).fill(shared);
        const scope=page.locator('.tm-plan-inspector-sheet .tm-writing-scope');
        const keyboard=async(top,visible)=>page.evaluate(({top,visible})=>{
          Object.defineProperties(visualViewport,{height:{configurable:true,value:visible},offsetTop:{configurable:true,value:top}});
          visualViewport.dispatchEvent(new Event('resize'));
          visualViewport.dispatchEvent(new Event('scroll'));
        },{top,visible});
        await keyboard(0,490);
        await scope.waitFor();
        assert.equal(await scope.innerText(),'Cả nhóm');
        await form.getByRole('button',{name:'Chỉ mình tôi',exact:true}).click();
        const field=form.getByRole('textbox',{name:'Chỉ mình tôi',exact:true});
        let draft='Tự nhắc mình mang áo ấm.\n'.repeat(8)+'Trước giờ hẹn';
        await field.fill(draft);
        await page.keyboard.press('Control+End');
        for(const [w,h,top,visible] of [[390,844,0,490],[320,568,18,260],[568,320,0,160],[844,390,15,175],[390,844,42,350]]){
          await page.setViewportSize({width:w,height:h});
          await keyboard(top,visible);
          await page.waitForTimeout(220);
          await page.keyboard.type('!');
          draft+='!';
          await page.waitForTimeout(120);
          const measurement=await field.evaluate(el=>{
            const sheet=el.closest('dialog');
            const v=visualViewport;
            const body=sheet.querySelector('.tm-dialog-body').getBoundingClientRect();
            const rect=n=>{
              const b=n.getBoundingClientRect();
              const gap=Math.min(b.top-v.offsetTop,v.offsetTop+v.height-b.bottom,b.left,innerWidth-b.right,
                ...(n===el?[b.top-body.top,body.bottom-b.bottom]:[]));
              return {top:Math.round(b.top),height:Math.round(b.height),gap:Math.round(gap),
                hit:n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),enabled:!n.disabled};
            };
            return {focus:document.activeElement===el,atEnd:el.selectionEnd===el.value.length,
              tail:Math.round(el.scrollHeight-el.scrollTop-el.clientHeight),body:Math.round(body.height),
              horizontal:sheet.scrollWidth-sheet.clientWidth,field:rect(el),save:rect(sheet.querySelector('.tm-plan-save button')),
              close:rect(sheet.querySelector('.tm-dialog-header button'))};
          });
          assert.equal(await scope.innerText(),'Chỉ mình tôi');
          const row={scope:await scope.isVisible(),w,h,top,visible,...measurement,draft:await field.inputValue()===draft};
          run.rows.push(row);
          console.log(engine,w,h,row.body,row.field.gap,row.save.gap,row.tail,row.focus,row.draft);
          if(engine==='edge')await page.screenshot({path:out+w+'-'+visible+'.png',clip:{x:0,y:top,width:w,height:visible}});
        }
        await page.setViewportSize({width:568,height:320});
        await keyboard(0,160);
        await page.waitForTimeout(220);
        assert.equal(await field.inputValue(),draft);
        await page.locator('.tm-plan-save button').click();
        await form.waitFor({state:'hidden'});
        await page.evaluate(()=>{
          delete visualViewport.height;
          delete visualViewport.offsetTop;
          visualViewport.dispatchEvent(new Event('resize'));
        });
        await page.waitForTimeout(220);
        step='reload';
        await page.reload();
        await page.locator('.tm-plan-node').filter({hasText:'Bữa sáng'}).first().waitFor();
        const read=async suffix=>{
          const r=await page.request.get(api+suffix,{headers});
          assert.equal(r.status(),200);
          return r.json();
        };
        const plan=await read('');
        assert.equal(plan.activities.length,1);
        const stop=plan.activities[0];
        assert.equal(stop.sharedNote,shared);
        assert(!JSON.stringify(plan).includes('mang áo ấm'));
        assert.equal((await read('/private')).stopNotes[stop.id],draft);
        run.saved=true;
        assert.equal(plan.role,'EDITOR');
        const members=await page.request.get(api+'/members',{headers:owner});
        const editor=(await members.json()).items.find(m=>m.role==='EDITOR');
        assert(editor);
        const other=await page.request.get(api+'/private',{headers:owner});
        assert.equal(other.status(),200);
        assert(!JSON.stringify(await other.json()).includes('mang áo ấm'));
        await page.waitForTimeout(500);
        step='cancel';
        // Keep the document alive as on cancelled navigation. Check that
        // a fresh listener is ready before testing grant revocation.
        const restored=page.waitForResponse(r=>new URL(r.url()).pathname==='/google.firestore.v1.Firestore/Listen/channel'&&r.status()===200);
        await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload')));
        await restored;
        assert(run.listeners.some(([phase,status])=>phase==='cancel'&&status===200));
        step='revoke';
        const denied=page.waitForResponse(r=>r.url()===baseURL+api&&r.status()===404);
        const revoked=await page.request.put(api+'/members/'+editor.uid,{headers:owner,data:{
          role:null,grantVersion:editor.grantVersion,
        }});
        assert.equal(revoked.status(),200);
        run.revoked=(await denied).status();
        await page.locator('.tm-plan-node').filter({hasText:'Bữa sáng'}).waitFor({state:'hidden'});
        assert.equal((await page.request.get(api+'/private',{headers})).status(),404);
        assert(run.listeners.some(([phase,status])=>phase==='reload'&&status===200));
      }catch(e){
        console.log(e.message.slice(0,220),e.stack?.split('\n').find(l=>l.includes('check-m5-typing'))?.split(':').slice(-2).join(':'));
        await page.screenshot({path:out+engine+'-failure.png'}).catch(()=>{});
        throw e;
      }finally{await browser.close()}
    }
  }finally{await writeFile(out+'result.json',JSON.stringify({runs,errors},null,2)+'\n')}
  assert.deepEqual(errors,[]);
  assert.equal(runs.length,4);
  for(const run of runs){
    assert(run.saved&&run.rows.length===5);
    for(const row of run.rows){
      assert(row.scope&&row.focus&&row.atEnd&&row.draft&&row.tail<=2&&row.horizontal<=1,JSON.stringify(row));
      for(const c of [row.field,row.save,row.close])assert(c.hit&&c.enabled&&c.gap>=-1&&c.height>=44,JSON.stringify(row));
    }
  }
}
