import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';

// Old invitation links must render ordinary privacy settings. Check both the
// interface and network, including requests made while signing in or leaving.
export async function run({browser,baseURL,f,record,shot}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert(usesFirebaseEmulators());
  const volunteers=getFirebaseAdmin().db.collection('beta2Volunteers');
  const snapshots=async()=>(await volunteers.select().get()).docs.map(doc=>[doc.id,doc.updateTime.toMillis()]);
  const before=await snapshots();
  for(const width of [390,1440]){
    const mobile=width===390;
    const ctx=await browser.newContext({baseURL,ignoreHTTPSErrors:true,isMobile:mobile,hasTouch:mobile,
      viewport:{width,height:mobile?844:900},locale:'vi-VN',colorScheme:mobile?'light':'dark'});
    const requests=[],errors=[];
    ctx.on('request',req=>{
      const path=new URL(req.url()).pathname;
      if(/^\/v1\/(?:account\/)?beta(?:\/|$)/.test(path))requests.push([req.method(),path]);
    });
    const tab=await ctx.newPage();
    tab.on('pageerror',e=>errors.push(e.message));
    tab.setDefaultTimeout(15000);
    async function inspect(route,selector,name){
      await tab.goto(route,{waitUntil:'domcontentloaded'});
      await tab.locator(selector).first().waitFor();
      // Include the former delayed consent lookup and first visit timer.
      await tab.waitForTimeout(2700);
      assert.equal(await tab.locator('#beta,.tm-beta,a[href*="#beta"],[data-invitation]').count(),0,name);
      assert.doesNotMatch(await tab.locator('body').innerText(),
        /Trải nghiệm thử TripMate|Tham gia thử nghiệm|Chấm điểm trải nghiệm|chương trình dùng thử TripMate|TripMate public beta|Join the beta|Rate your experience|TripMate beta/i,name);
      assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
      assert.deepEqual(requests,[],name);
      assert.deepEqual(errors,[],name);
      await shot(tab,name+'-'+width);
    }
    try{
      await inspect('/settings/privacy#beta','.tm-privacy-defaults','guest-privacy');
      await tab.locator('.tm-privacy-actions a[href="/auth"]').waitFor();
      await inspect('/community','.tm-feed .tm-post','guest-community');
      await inspect('/settings','.tm-settings-grid','guest-settings');
      await tab.locator('.tm-settings-grid a[href="/auth"]').click();
      await tab.locator('[name=email]').fill(f.accounts[0]);
      await tab.locator('[name=password]').fill(f.password);
      await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await tab.waitForURL('**/community');
      await tab.locator('.tm-feed .tm-post').first().waitFor();
      await inspect('/settings','.tm-settings-grid','member-settings');
      await tab.getByRole('button',{name:'Đăng xuất',exact:true}).waitFor();
      await inspect('/settings/privacy#beta','.tm-privacy-defaults','member-privacy');
      await tab.locator('#community-learning input[role=switch]').waitFor({state:'attached'});
      await tab.getByRole('button',{name:'Xuất dữ liệu cá nhân'}).waitFor();
      await inspect('/community','.tm-feed .tm-post','member-community');
      assert.deepEqual(await snapshots(),before,'unexpected survey enrollment or update');
      await record({width,guest:true,member:true,privacy:true,community:true,settings:true,
        enrollment:false,surveyRequests:requests.length,errors});
    }catch(error){
      await shot(tab,'failure-'+width);
      throw error;
    }finally{await ctx.close()}
  }
}
