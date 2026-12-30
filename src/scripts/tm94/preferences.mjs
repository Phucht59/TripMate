import assert from 'node:assert/strict';
import {english} from '../../apps/web/src/lib/english.ts';

export async function run({p,shot,record,wait,f}){
 const language=p.locator('.tm-language select');
 const theme=p.locator('.tm-appearance button');
 const current=()=>p.evaluate(()=>document.documentElement.dataset.theme);
 const choose=async code=>{
  await p.goto('/settings');await language.selectOption(code);
  await p.waitForFunction(code=>document.documentElement.lang===code,code);
 };
 const go=async url=>{await p.goto(url);await p.locator('.tm-shell').waitFor();await wait(450)};
 const ui=async()=>p.evaluate(()=>[...document.querySelectorAll('button,a,h1,h2,h3,summary,label,[role=alert],input[placeholder]')]
  .filter(el=>el.getClientRects().length)
  .flatMap(el=>[el.getAttribute('aria-label'),el.getAttribute('placeholder'),el.innerText])
  .filter(Boolean).flatMap(text=>text.split('\n').map(label=>label.trim()).filter(Boolean)));
 const untranslated=new Set(['Tài khoản','Cộng đồng','Chọn thông báo muốn nhận','Tùy chỉnh thông báo','Cẩm nang','Đăng xuất','Ngôn ngữ','Bài viết',
  'Kỷ niệm','Quyền riêng tư và dữ liệu','Bản đồ dấu chân','Kiểm tra & thử lại','Đã lưu','Chuyến đi','Hôm nay',
  'Khám phá','Người theo dõi','Ngày','Hiện nhắc việc nhóm trên thiết bị này','Chưa đọc','Hồ sơ','Lịch trình','Mở hộp thông báo']);
 const inspect=async key=>{
  const labels=await ui();
  const leaks=[...new Set(labels.filter(t=>untranslated.has(t)||/\{[a-zA-Z]+\}|^(?:nav|settings|button)\.[a-z]+$/.test(t)))];
  assert.deepEqual(leaks,[],key+' leaked interface copy');
  assert.ok(labels.some(x=>Object.values(english).includes(x)));
  await record({id:'TM-091',route:key,labels:labels.length,untranslated:leaks.length});
 };
 p.setDefaultTimeout(8300);
 try{
  await p.setViewportSize({width:390,height:844});await go('/settings');
  await theme.first().click();assert.equal(await current(),'dark');
  await theme.nth(1).click();assert.equal(await current(),'light');
  await p.emulateMedia({colorScheme:'dark'});await theme.last().click();assert.equal(await current(),'dark');
  await p.emulateMedia({colorScheme:'light'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='light');
  await choose('en');await p.getByRole('button',{name:'Sign out',exact:true}).waitFor();await shot(p,'english');
  await p.setViewportSize({width:1440,height:900});
  const routes=[
   ['/community','.tm-post'],['/explore','.tm-moment'],['/trips','.tm-trip-hub-card'],
   ['/trips/'+f.tripId+'/planner','.tm-plan-line .tm-plan-row'],['/today','.tm-today-rail'],
   ['/saved','.tm-saved-body'],['/profile','.tm-profile-tabs'],['/settings/notifications','.tm-task-notices'],
   ['/settings/privacy','.tm-privacy-defaults'],['/inbox','.tm-inbox-list input']
  ];
  for(const [route,ready] of routes){
   await go(route);
   if(route==='/settings/privacy'){
    const panel=p.locator('details.tm-account-rules');
    await panel.waitFor();
    assert.equal(await panel.evaluate(el=>el.open),false);
    await panel.locator('summary').click();
   }
   await p.locator(ready+':visible').first().waitFor();
   assert.equal(await p.evaluate(()=>document.documentElement.lang),'en');
   if(route==='/community'){
    const interests=p.locator('.tm-rail-person small');
    await interests.first().waitFor();
    for(const label of await interests.allInnerTexts()){
     assert.match(label,/^Shared interests: /);
     assert.ok(Object.values(english).includes(label.replace(/^Shared interests: /,'')),'untranslated travel interest');
    }
   }
   await inspect(route.replace(f.tripId,':trip'));
   if(route==='/explore'){
    const filters=p.locator('.tm-explore-filters');
    const search=p.getByRole('searchbox',{name:'Search TripMate',exact:true});
    await filters.getByRole('button',{name:'Guides',exact:true}).click();
    await search.fill('tmqzxnonexistentguide');
    await search.press('Enter');
    const empty=p.locator('.tm-guide-lookup').filter({hasText:'No matching guides.'});
    const refine=empty.getByRole('button',{name:'Search places',exact:true});
    await refine.waitFor();
    await inspect('explore-empty-guides');
    await shot(p,'empty-guides-en');
    await refine.click();
    const places=filters.getByRole('button',{name:'Places',exact:true,pressed:true});
    await places.waitFor();
    assert.ok(await places.evaluate(el=>el===document.activeElement));
    assert.equal(await search.inputValue(),'tmqzxnonexistentguide');
    await search.clear();
    await p.waitForFunction(()=>document.activeElement?.matches('.tm-explore-search input') && document.activeElement.value==='');
    await search.press('Enter');
    assert.ok(await search.evaluate(el=>el!==document.activeElement && el.value===''));
    await filters.getByRole('button',{name:'All',exact:true}).click();
   }
  }
  await p.route('**/v1/notifications?mode=unread',r=>r.fulfill({status:503,json:{code:'unavailable'}}),{times:1});
  await go('/notifications');await p.getByRole('button',{name:'Check & retry',exact:true}).waitFor();
  await inspect('notifications-503');await shot(p,'error-en');
  await go('/guides/new');
  const input=p.locator('.tm-guide-stop-title input').first();
  await input.waitFor();
  const paste=async text=>input.evaluate((field,text)=>{
    const data=new DataTransfer();data.setData('text/plain',text);
    field.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  },text);
  const alert=p.locator('.tm-guide-stops [role=alert]');
  await paste(Array(13).fill('Park').join('\n'));
  await alert.filter({hasText:'Each day can have up to 12 stops.'}).waitFor();
  await paste('A'.repeat(121)+'\nLake');
  await alert.filter({hasText:'Each stop can have up to 120 characters.'}).waitFor();
  assert.equal(await input.inputValue(),'');
  await alert.scrollIntoViewIfNeeded();
  await shot(p,'paste-error-en');await inspect('guide-paste-errors');
  await choose('vi');await p.getByRole('button',{name:'Đăng xuất',exact:true}).waitFor();await shot(p,'vietnamese');
  await p.route('**/v1/notifications?mode=unread',r=>r.fulfill({status:503,json:{code:'unavailable'}}),{times:1});
  await go('/notifications');await p.getByRole('button',{name:'Kiểm tra & thử lại',exact:true}).waitFor();await shot(p,'error-vi');
  const key='tripmate.tab.guide.v1';
  await go('/guides/new');await p.locator('.tm-write-guide [name=title]').fill('Bản nháp cần dọn');
  await p.waitForFunction(key=>sessionStorage.getItem(key)?.includes('Bản nháp cần dọn'),key);
  await go('/profile?tab=private');await p.locator('.tm-profile-tabs').getByRole('button',{name:'Bài chữ',exact:true}).waitFor();
  await p.locator('.tm-passport-nav summary').click();
  await p.locator('.tm-passport-nav a[href="/settings"]').click();
  await p.getByRole('button',{name:'Đăng xuất',exact:true}).click();
  await p.locator('.tm-settings-grid a[href="/auth"]').waitFor();
  assert.equal(await p.evaluate(key=>sessionStorage.getItem(key)===null,key),true);
  await p.goBack();await p.locator('[name=email]').waitFor();
  assert.equal(await p.locator('.tm-profile-tabs,.tm-profile-content,.tm-profile-story').count(),0);
  await shot(p,'logged-out');
  await record({id:'TM-091',themes:['dark','light','system'],locale:'vi-en-vi',errors:[503,503],guideDraftCleared:true,backToLogin:true});
 }catch(e){if(!p.url().includes('/inbox'))await shot(p,'failure');throw e}
}
