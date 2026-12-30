import assert from 'node:assert/strict';

export async function run({p,record,shot,wait,f,login}){
  const button=name=>p.getByRole('button',{name,exact:true});
  const open=async route=>{await p.goto(route);await p.locator('.tm-shell').waitFor();await wait(400)};
  const desk={width:1440,height:900},phone={width:390,height:844};
  for(const viewport of [desk,phone]){
    await p.setViewportSize(viewport);
    const desktop=viewport.width===1440;
    for(const method of desktop?['escape','close','back']:['close','back']){
      await open('/settings/notifications');
      const settings=p.locator('.tm-settings-content a[data-notice-caller="settings"]');
      await settings.waitFor();
      await settings.focus();
      const top=await p.evaluate(()=>scrollY);
      await p.keyboard.press('Enter');
      await p.locator('.tm-notice-mode').getByRole('button',{name:'Tất cả',exact:true}).click();
      const filter=p.getByRole('combobox',{name:'Nhóm thông báo'});
      await filter.selectOption('schedule');
      assert.equal(await filter.inputValue(),'schedule');
      await p.locator('.tm-notice-list .tm-task-notices').waitFor();
      if(desktop)assert.equal(await p.locator('.tm-settings-nav').count(),1);
      await shot(p,'notices-'+viewport.width);
      if(method==='escape')await p.keyboard.press('Escape');
      if(method==='close')await button(desktop?'Đóng':'Đóng thông báo').click();
      if(method==='back')await p.goBack();
      await p.waitForURL('**/settings/notifications');
      await settings.waitFor();await wait(390);
      const restored=await settings.evaluate(el=>({focus:el===document.activeElement,scroll:scrollY}));
      await record({id:'TM-088',method,width:viewport.width,top,...restored});
      assert.ok(restored.focus && Math.abs(top-restored.scroll)<2);
    }
    await open('/settings');
    await shot(p,'settings-'+viewport.width);
    await p.locator('.tm-settings-nav a[href="/settings/notifications"]').click();
    const toggle=p.getByRole('checkbox',{name:'Hiện nhắc việc nhóm trên thiết bị này'});
    await toggle.waitFor();const previous=await toggle.isChecked();
    await toggle.click();await p.reload();await toggle.waitFor();assert.equal(await toggle.isChecked(),!previous);
    const other=await login(0);
    await other.tab.goto('/settings/notifications');
    assert.ok(await other.tab.getByRole('checkbox',{name:'Hiện nhắc việc nhóm trên thiết bị này'}).isChecked());
    await other.tab.context().close();
    await shot(p,'preferences-'+viewport.width);await toggle.click();
    await record({id:'TM-087',width:viewport.width,persistent:true,isolated:true});
  }
  await p.setViewportSize(desk);
  const issues=[];
  for(const path of ['/community?feed=following','/explore','/today','/saved','/trips','/trips/'+f.tripId+'/planner','/settings/privacy#reports']){
    await open(path);
    const link=p.locator('a[data-notice-caller=bell]:visible').first();
    await link.waitFor();await wait(360);
    await p.evaluate(()=>window.scrollTo({top:285,behavior:'instant'}));
    const top=await p.evaluate(()=>scrollY);
    const source=p.url();
    // Playwright scrolls off-screen links into view before a pointer click.
    // Keep the bell focused as a keyboard user scrolls through the page.
    await link.evaluate(el=>el.focus({preventScroll:true}));
    await p.keyboard.press('Enter');
    await p.locator('.tm-notice-mode').getByRole('button',{name:'Tất cả',exact:true}).click();
    await p.locator('.tm-notice-filters').waitFor();
    await p.keyboard.press('Escape');
    await p.waitForURL(source);await wait(430);
    const result=await link.evaluate(el=>({focus:el===document.activeElement,scroll:scrollY}));
    await record({id:'TM-088',source:path.replace(f.tripId,':tripId'),top,...result});
    if(!result.focus || Math.abs(result.scroll-top)>=3)issues.push(path);
  }
  await open('/notifications?from=https://invalid.example');
  await button('Đóng').click();await p.waitForURL('**/community');
  await record({id:'TM-088',direct:'community'});assert.deepEqual(issues,[]);
}
