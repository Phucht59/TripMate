// Entry is the same build, seed, API and isolated browser as check-m1.mjs.
// Keep the login credentials in process. Nothing is copied to a user profile.
import assert from 'node:assert/strict';

export async function openPreview({p,login,f,c,smoke}) {
  const {tab}=await login(1);
  const members='/trips/'+f.tripId+'/members';
  const check=async(page,role)=>{
    await page.goto(members);
    await page.locator('.tm-trip-workspace[data-role="'+role+'"]').waitFor();
    await page.getByText('Minh Trần',{exact:true}).first().waitFor();
    await page.reload();
    await page.locator('.tm-trip-workspace[data-role="'+role+'"]').waitFor();
  };
  await Promise.all([check(p,'OWNER'),check(tab,'COMPANION')]);
  await p.goto('/community');
  await p.locator('.tm-feed-entry').first().waitFor();
  assert.equal(p.context()===tab.context(),false);
  c.preview={separateContexts:true,roles:['OWNER','COMPANION'],reload:true,ownerFeed:true};
  if(smoke){
    if(process.env.TRIPMATE_QA_ROUTES==='1'){
      const {checkRoutes}=await import('./check-m5-routes.mjs');
      await checkRoutes({p,f,c});
    }
    return;
  }
  await p.bringToFront();
  console.log('TripMate · Bản thử cục bộ. Linh mở Cộng đồng, Minh mở Thành viên.');
  console.log('Chỉ dùng dữ liệu và ảnh thử. Đóng cả hai cửa sổ để dừng.');
  await Promise.all([p,tab].map(page=>page.isClosed()?null:page.waitForEvent('close',{timeout:0})));
}
