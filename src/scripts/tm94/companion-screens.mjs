import assert from 'node:assert/strict';

// Sweep the full navigation shell on touch and desktop with synthetic members.
// Companion's feature scenarios separately assert writes and member permissions.
export async function checkScreens({browser,baseURL,f,record,shot}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  const failures=[];
  const root='/trips/'+f.tripId;
  const routes=[
    ['community','/community','.tm-feed-entry'],
    ['following','/community?feed=following','.tm-feed-entry,.tm-discover-authors'],
    ['explore','/explore','.tm-moment'],
    ['place','/places/da-lat','.tm-place-tasks'],
    ['trips','/trips','.tm-trip-hub-card'],
    ['new-trip','/trips/new','.tm-trip-create'],
    ['plan',root+'/planner','.tm-plan-line .tm-plan-row'],
    ['costs',root+'/expenses',/Chi phí|Sổ riêng/],
    ['memories',root+'/memories',/Kỷ niệm|Ảnh của tôi/],
    ['members',root+'/members',/Thành viên/],
    ['today','/today',/Hôm nay/],
    ['saved','/saved',/Đã lưu/],
    ['profile','/profile','.tm-profile-tabs'],
    ['inbox','/inbox','.tm-inbox-list'],
    ['notifications','/notifications','.tm-notice-list'],
    ['settings','/settings','.tm-settings-nav'],
    ['privacy','/settings/privacy',/^Quyền riêng tư & Dữ liệu$/i],
    ['notice-settings','/settings/notifications','[name=quietTasks]'],
    ['create','/create','.tm-create-options'],
    ['write-guide','/guides/new',/Cẩm nang|Tên bài|Tiêu đề/i],
  ];
  for(const width of [390,1440]){
    const phone=width===390;
    const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',
      viewport:{width,height:phone?844:900},hasTouch:phone,isMobile:phone,colorScheme:phone?'light':'dark',serviceWorkers:'block'});
    try{
      await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
      const p=await context.newPage();
      p.setDefaultTimeout(10000);
      const errors=[];
      p.on('pageerror',e=>errors.push(e.name));
      p.on('response',r=>{if(r.status()>=500 && new URL(r.url()).origin===baseURL)errors.push(r.status())});
      await p.goto('/trips');
      await p.locator('[name=email]').fill(f.accounts[0]);
      await p.locator('[name=password]').fill(f.password);
      await p.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await p.locator('.tm-trip-hub-card').first().waitFor();
      for(const [id,path,target] of routes){
        const start=errors.length;
        let problem,controls;
        try{
          await p.goto(path,{waitUntil:'domcontentloaded'});
          const main=p.locator(id==='notifications'?'.tm-notice-list:visible':'main:visible').last();
          await main.waitFor();
          if(typeof target==='string')await p.locator(target).first().waitFor();
          else await main.getByText(target).filter({visible:true}).first().waitFor();
          await p.waitForTimeout(400);
          assert.equal(new URL(p.url()).pathname,path.split('?')[0]);
          assert(await main.evaluate(m=>m.innerText.trim().length>6));
          assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          assert.doesNotMatch(await main.innerText(),/Không tìm thấy trang|Something went wrong|Ứng dụng gặp lỗi/i);
          if(id==='profile'){
            const row=main.locator('.tm-profile-tabs');
            const offset=()=>row.evaluate(el=>el.getBoundingClientRect().top+scrollY);
            const top=await offset();
            for(const label of ['Bài chữ','Ảnh']){
              const tab=main.locator('.tm-profile-tabs [aria-label="'+label+'"]');
              await tab.click();
              await main.locator('.tm-profile-tabs [aria-label="'+label+'"][aria-pressed=true]').waitFor();
              await p.waitForTimeout(300);
              assert(Math.abs(await offset()-top)<2,'profile tab row shifted');
            }
          }
          if(id==='new-trip' && phone){
            const clearance=await main.evaluate(m=>{
              const dates=[...m.querySelectorAll('.tm-date-quick button span')];
              const footer=m.querySelector('.tm-create-footer');
              return footer && dates.length ? footer.getBoundingClientRect().top
                -Math.max(...dates.map(d=>d.getBoundingClientRect().bottom)) : -1;
            });
            assert(clearance>=4,'Trip dates too close to submit area ('+clearance+' px)');
          }
          if(id==='inbox'){
            await p.getByRole('button',{name:'Tin nhắn mới',exact:true}).first().click();
            await p.locator('[name=recipient]').waitFor();
            await p.keyboard.press('Escape');
          }
          // Verify the visible labels, not the small native inputs inside the labels.
          const targets={
            'new-trip':'.tm-create-submit, .tm-companion-budget>summary, .tm-date-quick button',
            'privacy':'#community-learning .tm-check, .tm-personal-stats .tm-check, .tm-view-as-guest, #blocks>button, #hidden-posts>button',
            'notice-settings':'.tm-reminder-preferences label.tm-check',
            'notifications':'.tm-notice-mode button, .tm-notice-items button.tm-mark-read',
          }[id];
          if(targets){
            controls=await p.locator(targets).evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>{
              const {width,height}=n.getBoundingClientRect();
              return {w:Math.round(width),h:Math.round(height),px:parseFloat(getComputedStyle(n).fontSize)};
            }));
            assert(controls.length && controls.every(x=>x.w>=44 && x.h>=44),'Small control '+JSON.stringify(controls));
          }
          if(id==='new-trip' && phone){
            await shot(p,'shell-'+id+'-'+width);
            const quick=main.locator('.tm-date-quick button');
            assert.equal(await quick.count(),4);
            for(const size of [{width:390,height:844},{width:320,height:568}]){
              await p.setViewportSize(size);
              for(const option of await quick.all()){
                await option.tap();
                await option.and(main.locator('[aria-pressed=true]')).waitFor();
              }
              assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
              await main.locator('.tm-create-submit').scrollIntoViewIfNeeded();
              await shot(p,'shell-date-options-'+size.width);
            }
          }
          assert.equal(errors.length,start);
        }catch(e){
          problem=e.message.split('\n').slice(0,4).join(' ').slice(0,260);
          console.error('screen',id,width,problem,errors.slice(start));
          failures.push({id,width});
        }
        if(id==='new-trip' && phone)await p.setViewportSize({width,height:844});
        if(problem || id!=='new-trip' || !phone)await shot(p,'shell-'+id+'-'+width);
        await record({id,width,touch:phone,controls,status:problem?'FAIL':'PASS',errors:errors.slice(start)});
      }
    }finally{await context.close()}
  }
  assert.deepEqual(failures,[]);
}
