import assert from 'node:assert/strict';

export async function check({p,wait,shot,report}){
  report.queries=[];
  await p.setViewportSize({width:390,height:844});
  await p.goto('/explore');
  await p.locator('.tm-discovery-main').waitFor();
  const input=p.locator('.tm-explore-search input');
  const search=async query=>{
    const loaded=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/places' && new URL(r.url()).searchParams.get('query')===query);
    await input.fill(query);
    const result=await loaded;
    assert(result.ok());await wait(320);
    await p.locator('.tm-discovery-wait').waitFor({state:'detached'});
  };
  for(const [query,target] of [
    ['da lat','da-lat'],['Đà Lạt','da-lat'],
    ['ăn sáng','da-lat?note=an-sang'],['ăn sáng Đà Lạt','da-lat?note=an-sang'],
    ['Đà Lạt ăn sáng','da-lat?note=an-sang'],
    ['cao lầu','hoi-an?note=buoi-sang'],['cao lầu Hội An','hoi-an?note=buoi-sang'],
    ['kayak','ha-long?note=tren-vinh'],['kayak Hạ Long','ha-long?note=tren-vinh'],
    ['cà phê Tùng','da-lat?note=ca-phe'],['cafe tung Đà Lạt','da-lat?note=ca-phe']
  ]){
    await search(query);
    const rank=await p.locator('.tm-moment>div>a:first-child').evaluateAll((nodes,path)=>nodes.findIndex(n=>n.getAttribute('href')===path)+1,'/places/'+target);
    report.queries.push({query,target,rank});console.log(query,rank);assert(rank>=1 && rank<=3);
    if(target.includes('?'))assert.equal(await p.locator('.tm-moment[data-note=true] .tm-location-link').count(),0);
    if(query==='ăn sáng Đà Lạt')await shot('breakfast');
  }
  await shot('cafe');
  await p.getByRole('button',{name:'Bỏ điều kiện · cafe tung'}).click();
  assert.equal(await input.inputValue(),'Đà Lạt');await p.locator('[data-result=place-da-lat] .tm-location-link').waitFor();
  await p.locator('.tm-atlas-toggle').click();await p.locator('.tm-place-callout').waitFor();await shot('map');
  await p.locator('.tm-atlas-toggle').click();
  assert.equal(await input.inputValue(),'Đà Lạt');
  for(const q of ['cafe view biển Đà Nẵng','Đà Lạt 3N2Đ','Hội An dưới 2 triệu','đi đâu khi trời mưa ở Huế','quán ăn gần Hồ Xuân Hương']){
    await search(q);
    assert.equal(await p.locator('.tm-manual-destination a').count(),0);
    assert.equal(await p.locator('.tm-moment[data-kind=place]').count(),0);
    assert(await p.locator('.tm-understood').isVisible());
  }
  await shot('near');
  await p.route('**/v1/places?*',async route=>{
    if(new URL(route.request().url()).searchParams.get('query')==='kayak Hạ Long')await wait(1100);
    await route.continue().catch(()=>{});
  });
  await input.fill('kayak Hạ Long');await wait(340);await search('cao lầu Hội An');await wait(940);
  const hit=p.locator('.tm-moment a[href="/places/hoi-an?note=buoi-sang"]');
  await hit.waitFor();
  assert.equal(await p.locator('.tm-moment a[href*="ha-long"]').count(),0);
  await hit.click();await p.locator('#note-buoi-sang[data-match=true]').waitFor();
  await p.goBack();await hit.waitFor();
  assert.equal(await input.inputValue(),'cao lầu Hội An');
  await p.locator('.tm-explore-filters button').filter({hasText:'Địa điểm'}).click();
  await p.getByRole('button',{name:'Tìm cả gợi ý và bài viết'}).waitFor();
  assert.equal(await p.locator('.tm-reset-discovery').count(),0);
  await shot('type');await p.unrouteAll({behavior:'wait'});
  report.staleRejected=true;
}
