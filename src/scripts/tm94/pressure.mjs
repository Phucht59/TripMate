import assert from 'node:assert/strict';

export async function run({p,record,shot}){
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  p.setDefaultTimeout(12500);
  const fallback=p.locator('.tm-travel-fallback');
  const retry=p.getByRole('button',{name:'Kiểm tra & thử lại'}).first();
  let blocked='',standalone=0;
  await p.route('**/v1/account**',async route=>{
    const req=route.request();
    const url=new URL(req.url());
    if(url.pathname!=='/v1/account' || req.method()!=='GET')return route.fallback();
    if(blocked==='account')return route.fulfill({status:503,json:{code:'firestore-busy',requestId:crypto.randomUUID(),retryable:true,retryAfterSeconds:30}});
    if(blocked==='embedded' && url.searchParams.has('feed')){
      const response=await route.fetch({headers:{...req.headers(),accept:'application/json'}});
      const data=await response.json();
      assert(data.profile && data.openingFeed);
      return route.fulfill({response,json:{...data,openingFeed:undefined,openingFeedBusy:true}});
    }
    return route.fallback();
  });
  await p.route('**/v1/community?mode=for-you*',async route=>{
    if(route.request().method()==='GET')standalone++;
    return route.fallback();
  });
  for(const width of [390,1440]){
    await p.setViewportSize({width,height:width===390?844:900});
    await p.emulateMedia({colorScheme:width===390?'light':'dark'});
    for(const phase of ['account','embedded']){
      standalone=0;
      blocked=phase;
      await p.goto('/community',{waitUntil:'domcontentloaded'});
      await fallback.waitFor();
      await p.getByText(/Dịch vụ dữ liệu của TripMate đã đạt giới hạn/).first().waitFor();
      await fallback.locator('select').selectOption('dalat');
      await fallback.getByRole('button',{name:'Ngày 2'}).click();
      await fallback.getByText('Vườn hoa thành phố Đà Lạt').waitFor();
      await fallback.locator('img').evaluate(node=>node.decode());
      await p.waitForTimeout(330);
      assert.equal(standalone,0);
      assert.equal(await p.locator('.tm-feed .tm-post').count(),0);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await shot(p,phase+'-'+width);
      blocked='';
      await retry.click();
      await p.locator('.tm-feed .tm-post').first().waitFor();
      await fallback.waitFor({state:'detached'});
      assert(standalone<=1);
      await record({width,phase,standalone,recovered:true});
    }
  }
  assert.deepEqual(errors,[]);
}
