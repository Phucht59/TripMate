// QA only. Use the running local preview and its synthetic account.
import assert from 'node:assert/strict';
export async function checkRoutes({p,f,c}){
  const baseURL='https://127.0.0.1:4173';
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const guest=await p.context().browser().newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',viewport:{width:390,height:844}});
  await guest.route(url=>url.origin!==baseURL,route=>route.abort());
  const checks=c.routes=[];
  const root='/trips/'+f.tripId;
  const errors=[];
  const auth='[name=email]';
  const locked=[15,16,17,18,19,20,21,22,23,24,25,26,27,28,29];
  const routes=[
    [1,'/',auth,'/auth'],[2,'/auth',auth],[3,'/auth/otp',auth,'/auth'],[4,'/auth/reset','.tm-auth-title h1:has-text("Quên mật khẩu")'],
    [5,'/onboarding',auth,'/auth'],[6,'/community','.tm-feed-entry'],[7,'/explore','.tm-moment'],
    [8,'/search','.tm-explore-search input'],[9,'/places/da-lat','.tm-place-intro'],
    [10,'/guides/'+f.guideId+'?version=1','.tm-guide-story'],[11,'/posts/'+f.photoPostId,'.tm-dialog-post-detail[open]'],
    [12,'/u/demo-companion','.tm-profile-tabs'],[13,'/settings','.tm-appearance'],[14,'/settings/privacy#blocks','#blocks'],
    [15,'/profile','.tm-profile-tabs'],[16,'/saved','.tm-saved-body'],[16,'/saved/'+f.collectionId,'.tm-saved-image-card'],
    [17,'/today','.tm-today-header'],[18,'/trips','.tm-trip-hub-card'],[19,'/trips/new','.tm-trip-create'],
    [20,root,'.tm-plan-step',root+'/planner'],[21,root+'/planner','.tm-plan-step'],[22,root+'/expenses','.tm-expense-filters'],
    [23,root+'/memories','.tm-memory-home'],[24,root+'/members','.tm-members'],[25,'/guides/new','.tm-write-guide'],
    [26,'/create','.tm-create-options a'],[27,'/inbox','.tm-inbox-list'],[27,'/inbox/'+f.threadId,'.tm-chat-list'],
    [28,'/notifications','.tm-notice-list'],[29,'/invites/qaMissingInvite012345','.tm-invitation [role=status] h2'],
    [30,'/qa-missing-page','h1:has-text("Không tìm thấy trang")'],
    [31,'/privacy.html','#privacy-vi'],[32,'/data-deletion.html','#deletion-vi'],
  ];
  const last=new Map();
  async function visit(page,[id,path,selector,expected=path],mode){
    const code='URL-'+String(id).padStart(2,'0');
    const row={code,mode,selector};
    checks.push(row);
    let phase='direct';
    try{
      // Reloading the same URL replaces the current history entry. Establish
      // a distinct page for Back, including the first visit in each session.
      if(!last.has(page)||page.url()===baseURL+path||page.url()===baseURL+expected){
        const anchor={expected:'/privacy.html',selector:'#privacy-vi',code:'URL-31'};
        if(path===anchor.expected)Object.assign(anchor,{expected:'/data-deletion.html',selector:'#deletion-vi',code:'URL-32'});
        await page.goto(anchor.expected);
        await page.locator(anchor.selector).waitFor({timeout:5000});
        last.set(page,anchor);
      }
      const doc=await page.goto(path,{waitUntil:'domcontentloaded'});
      assert.equal(doc.status(),200);
      await page.waitForURL(baseURL+expected,{timeout:5000});
      await page.locator(selector).first().waitFor({timeout:5000});
      if(mode==='protected')assert.equal(await page.locator('.tm-trip-workspace,.tm-chat-list,.tm-saved-body,.tm-members').count(),0);
      const previous=last.get(page);
      if(previous){
        phase='back';
        await page.goBack({waitUntil:'domcontentloaded'});
        await page.waitForURL(baseURL+previous.expected,{timeout:5000});
        await page.locator(previous.selector).first().waitFor({timeout:5000});
        phase='forward';
        await page.goForward({waitUntil:'domcontentloaded'});
        await page.waitForURL(baseURL+expected,{timeout:5000});
        await page.locator(selector).first().waitFor({timeout:5000});
        row.returnedFrom=previous.code;
      }
      last.set(page,{code,expected,selector});
      row.redirect=path!==expected;
      row.ok=true;
      if(id%5===0)console.log('Checked',code,mode);
    }catch(e){
      last.delete(page);
      console.log('Route check',code,mode,e.name,e.message.split('\n')[0].split(' ')[0]);
      row.ok=false;
      row.error=e.name;
      row.phase=phase;
      row.atTarget=page.url()===baseURL+expected;
    }
  }
  try{
    guest.on('pageerror',e=>errors.push(e.name));
    for(const row of routes){
      const id=row[0];
      if(locked.includes(id))await visit(guest,[id,row[1],auth,'/auth'],'protected');
      if(id<=5||id>=31)await visit(guest,row,'guest');
      else await visit(p,row,'signed-in');
    }
    for(const id of [1,5])await visit(p,[id,id===1?'/':'/onboarding','.tm-feed-entry','/community'],'signed-in');
    assert.deepEqual(errors,[]);
    assert.equal(new Set(checks.map(x=>x.code)).size,32);
    assert.equal(checks.filter(r=>r.mode==='protected').length,17);
    assert.equal(checks.filter(r=>r.returnedFrom).length,checks.length);
    assert(checks.every(r=>r.ok),'not all route assertions passed');
  }finally{await guest.close();}
}
