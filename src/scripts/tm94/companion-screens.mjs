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
      let tripTabTop;
      for(const [id,path,target] of routes){
        const start=errors.length;
        let problem,controls,labels;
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
            const offset=()=>row.evaluate(el=>[el.getBoundingClientRect().left,el.getBoundingClientRect().top+scrollY]);
            const [left,top]=await offset();
            for(const label of ['Bài chữ','Ảnh']){
              const tab=main.locator('.tm-profile-tabs [aria-label="'+label+'"]');
              await tab.click();
              await main.locator('.tm-profile-tabs [aria-label="'+label+'"][aria-pressed=true]').waitFor();
              await p.waitForTimeout(300);
              const [x,y]=await offset();
              assert(Math.abs(y-top)<2 && Math.abs(x-left)<2,'profile tab row shifted '+[x-left,y-top]);
            }
            for(const [name,selector,tabName] of [['Khoảnh khắc','.tm-story-compose','Bưu thiếp · Check-in đã chia sẻ'],['Viết bài','.tm-dialog-composer','Ảnh']]){
              const originTab=row.getByRole('button',{name:tabName,exact:true});
              await originTab.click();
              await originTab.and(row.locator('[aria-pressed=true]')).waitFor();
              const source=p.url();
              await p.locator('[data-create-trigger]:visible').click();
              await p.locator('#tm-create-actions').getByRole('link',{name,exact:true}).click();
              const sheet=p.locator(selector+'[open]');
              await sheet.waitFor();
              await p.waitForTimeout(440);
              await shot(p,'quick-'+(selector.includes('story')?'story':'post')+'-'+width);
              await sheet.getByRole('button',{name:'Đóng',exact:true}).first().click();
              await p.waitForURL(source);
              await row.waitFor();
              await p.waitForTimeout(360);
              assert.equal(await row.locator('[aria-pressed=true]').getAttribute('aria-label'),tabName);
            }
          }
          if(['plan','costs','memories','members'].includes(id)){
            const tabs=await p.locator('.tm-trip-tabs').boundingBox();
            tripTabTop??=tabs.y;
            assert(Math.abs(tabs.y-tripTabTop)<2,'workspace tabs shifted '+[id,tabs.y,tripTabTop]);
          }
          if(id==='memories' && phone){
            const row=p.locator('.tm-memory-card > .tm-memory-actions').first();
            await row.waitFor();
            try {
              for(const w of [320,360,390]){
                await p.setViewportSize({width:w,height:844});
                const layout=await row.locator('a,button').evaluateAll(nodes=>nodes.map(el=>{
                  const box=el.getBoundingClientRect();
                  return {left:box.left,top:box.top,right:box.right,height:box.height,cut:el.scrollWidth>el.clientWidth+1};
                }));
                assert(layout.length===2 && layout.every(b=>!b.cut && b.left>=0 && b.right<=w+1 && b.height>=44)
                  && layout[0].right<=layout[1].left && Math.abs(layout[0].top-layout[1].top)<2,
                  'Memory actions at '+w+' px '+JSON.stringify(layout));
                if(w!==390)await shot(p,'album-actions-'+w);
              }
            }finally{
              await p.setViewportSize({width,height:844});
            }
          }
          if(id==='plan' && phone){
            try{
              for(const w of [320,375,390]){
                await p.setViewportSize({width:w,height:844});
                const layout=await p.locator('.tm-trip-tabs a').evaluateAll(links=>links.map(link=>({
                  font:parseFloat(getComputedStyle(link).fontSize),cut:link.scrollWidth>link.clientWidth+1,
                  height:link.getBoundingClientRect().height,
                })));
                assert(layout.length===4 && layout.every(x=>!x.cut && x.height>=44 && (w!==390 || x.font>=14)),
                  'Trip navigation at '+w+' px '+JSON.stringify(layout));
                if(w!==390)await shot(p,'short-plan-'+w);
              }
            }finally{
              await p.setViewportSize({width,height:844});
            }
          }
          if(id==='place'){
            const help=p.getByRole('button',{name:'Cần giúp?',exact:true}).first();
            await help.click();
            const panel=p.locator('.tm-help-panel');
            await panel.waitFor();
            await p.waitForTimeout(280);
            const box=await panel.boundingBox();
            assert(box.x>=0 && box.x+box.width<=width+1 && box.y>=0 && box.y+box.height<=p.viewportSize().height+1);
            if(!phone)assert(box.x<width/2,'help detached from sidebar');
            await shot(p,'place-help-'+width);
            await p.keyboard.press('Escape');
            await panel.waitFor({state:'hidden'});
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
          const tabs={profile:'.tm-profile-tabs button',place:'.tm-place-index button[data-chapter]',
            plan:'.tm-trip-tabs a',inbox:'.tm-inbox-list .tm-segments button',community:'.tm-community-header button'}[id];
          if(tabs){
            labels=await p.locator(tabs).evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>{
              const style=getComputedStyle(n);
              const {width,height}=n.getBoundingClientRect();
              return {width:Math.round(width),height:Math.round(height),font:parseFloat(style.fontSize),weight:style.fontWeight,
                leading:style.lineHeight,overflow:n.scrollWidth-n.clientWidth};
            }));
            assert(labels.length && labels.every(x=>x.overflow<=1),'Tab text clipped '+JSON.stringify(labels));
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
          if(id==='place'){
            await shot(p,'shell-place-'+width);
            const nav=p.locator('.tm-place-index');
            const tabs=nav.locator('button[data-chapter]');
            const selected=nav.locator('button[data-chapter][aria-current]');
            try{
              for(const w of (phone?[390,320]:[1440,1024])){
                await p.setViewportSize({width:w,height:phone?844:900});
                for(const tab of [tabs.last(),tabs.first()]){
                  await tab.press('Enter');
                  await tab.and(selected).waitFor();
                  await p.waitForTimeout(360);
                  const visible=await selected.evaluate(n=>{
                    const bar=n.parentElement, menu=bar.firstElementChild;
                    const {left,right}=n.getBoundingClientRect();
                    return left>=Math.max(bar.getBoundingClientRect().left,menu.getBoundingClientRect().right)-1 &&
                      right<=bar.getBoundingClientRect().right+1 && n.scrollWidth<=n.clientWidth+1;
                  });
                  assert(visible,'Selected place tab clipped at '+w);
                }
              }
            }finally{
              await p.setViewportSize({width,height:phone?844:900});
            }
          }
          assert.equal(errors.length,start);
        }catch(e){
          problem=e.message.split('\n').slice(0,4).join(' ').slice(0,260);
          console.error('screen',id,width,problem,errors.slice(start));
          failures.push({id,width});
        }
        if(id==='new-trip' && phone)await p.setViewportSize({width,height:844});
        if(problem || (id!=='place' && (id!=='new-trip' || !phone)))await shot(p,'shell-'+id+'-'+width);
        await record({id,width,touch:phone,controls,labels,status:problem?'FAIL':'PASS',errors:errors.slice(start)});
      }
    }finally{await context.close()}
  }
  assert.deepEqual(failures,[]);
}
