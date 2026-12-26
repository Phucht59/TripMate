import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';

export async function search({p,report,shot,wait,login,db}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await auth).headers().authorization}};
  const other=await login(1);
  await p.bringToFront();p.setDefaultTimeout(9000);
  const cards=p.locator('.tm-moment');
  const query=p.locator('.tm-explore-search input');
  const button=name=>p.getByRole('button',{name,exact:true}).first();
  const type=name=>p.locator('.tm-explore-filters').getByRole('button',{name,exact:true});
  const grid=async n=>p.waitForFunction(n=>document.querySelectorAll('.tm-moment').length===n,n);
  const ids=()=>cards.evaluateAll(els=>els.map(el=>el.dataset.result));
  const go=async()=>{await p.goto('/explore');await grid(20)};
  const log=report.checks={};
  await p.setViewportSize({width:390,height:844});
  await go();
  for(const tab of ['Bài viết','Cẩm nang']){
    await type(tab).click();await button('Xem gợi ý của TripMate').waitFor();
    await grid(0);await shot(tab==='Bài viết'?'posts-empty':'guides-empty');
    await button('Xem gợi ý của TripMate').click();await grid(20);log[tab]='empty-returned';
  }
  const idea=cards.locator('a[href*="?note="]').first();
  const href=await idea.getAttribute('href');
  const item=p.locator('.tm-moment').filter({has:p.locator('a[href="'+href+'"]')});
  const identity=await item.getAttribute('data-result');
  await item.locator('.tm-disc-options').click();
  await button('Ẩn ý tưởng này').waitFor();await shot('explain');
  await button('Ẩn ý tưởng này').click();await button('Hoàn tác').waitFor();
  await item.waitFor({state:'detached'});
  const settings=who=>call(who,'/v1/account/discovery');
  const key=identity.replace('place-','place:');
  assert((await settings(reader)).dismissed.includes(key));
  assert(!((await settings(other)).dismissed??[]).includes(key));
  await button('Hoàn tác').click();await item.waitFor();
  assert(!((await settings(reader)).dismissed??[]).includes(key));
  log.undo={identity,isolated:true};
  await type('Địa điểm').click();await grid(9);
  log.all=await ids();await button('Xem tất cả bộ lọc').click();await button('Thiên nhiên').click();await grid(4);
  log.nature=await ids();await button('Xem tất cả bộ lọc').click();
  await p.locator('.tm-filter-sheet select[aria-label="Điểm đến"]').selectOption({label:'Miền Bắc'});
  await button('Xem kết quả').click();await grid(1);
  log.north=await ids();assert.deepEqual(log.north,['place-ha-long']);await shot('north');
  await button('Bỏ lọc · Miền Bắc').click();await grid(4);
  await p.locator('.tm-interest-row button').filter({hasText:'Thiên nhiên'}).first().click();await grid(9);
  assert.deepEqual(await ids(),log.all);
  log.individualClear=[4,9];
  await button('Xem tất cả bộ lọc').click();await button('Thiên nhiên').click();await grid(4);
  await button('Xóa mọi bộ lọc').click();await grid(20);
  assert.equal(await type('Tất cả').getAttribute('aria-pressed'),'true');
  await type('Địa điểm').click();await grid(9);
  const lake=p.locator('[data-result="place-da-lat"] button[aria-label^="Xem trên bản đồ"]');
  await lake.click();
  const pin=p.locator('a[aria-live=polite][href^="/places/"]').first();
  await pin.waitFor();await wait(520);
  log.map=[await pin.getAttribute('href')];await shot('lake');
  assert.equal(await lake.getAttribute('aria-pressed'),'true');
  await button('Điểm tiếp theo').click();await wait(500);log.map.push(await pin.getAttribute('href'));
  assert.deepEqual(log.map,['/places/da-lat','/places/dai-noi']);await shot('hue');
  await pin.click();await p.locator('.tm-place-index').waitFor();await p.goBack();await pin.waitFor();
  assert.equal(await pin.getAttribute('href'),log.map[1]);
  await button('Ẩn bản đồ').click();await type('Tất cả').click();
  const submit=async (q,url)=>{
    await query.fill(q);
    const hit=p.locator('.tm-moment a[href="'+url+'"]').first();await hit.waitFor();
    return hit;
  };
  log.search=[];
  for(const [q,url] of [['ăn sáng Đà Lạt','da-lat?note=an-sang'],['bánh căn Đà Lạt','da-lat?note=an-sang'],
    ['bánh cuốn chả mực Hạ Long','ha-long?note=banh-cuon-cha-muc'],['cafe tung da lat','da-lat?note=ca-phe'],
    ['cao lầu Hội An','hoi-an?note=buoi-sang'],['kayak Hạ Long','ha-long?note=tren-vinh'],['kayak ha long','ha-long?note=tren-vinh']]){
    await query.fill('mây');await query.fill('bánh mì');const link=await submit(q,'/places/'+url);
    await wait(600);assert(await link.isVisible());log.search.push(url);
    if(q==='kayak ha long'){
      await link.click();await p.locator('#note-tren-vinh[data-match=true]').waitFor();await wait(650);
      await p.goBack();await link.waitFor();await wait(650);
      assert.equal(await query.inputValue(),q);
      log.backFocus=await link.evaluate(a=>document.activeElement===a);
      assert(log.backFocus);
    }
  }
  await p.setViewportSize({width:320,height:700});
  await query.fill('tmtqqzx9090');const manual=p.locator('.tm-manual-destination a[href*="manual=1"]').first();
  await manual.waitFor();await p.getByText(/Chưa có tọa độ để chỉ đường/).first().waitFor();await shot('manual');
  log.manual=true;
  await p.goto('/places/ha-long');
  const chapters=p.locator('.tm-place-index');
  await p.locator('#reviews').getByText(/chèo kayak bao lâu/).waitFor();
  log.chapters=[];
  for(const [name,id] of [['Ăn & chơi','experiences'],['Đánh giá','reviews']]){
    await chapters.locator('button[aria-haspopup=dialog]').click();
    const links=p.locator('.tm-chapter-links');
    await links.getByRole('button',{name,exact:true}).click();
    await links.waitFor({state:'hidden'});await wait(650);
    const target=await p.locator('#'+id).boundingBox(),bar=await chapters.boundingBox();
    assert(target.y>=bar.y+bar.height-1 && target.y<650);
    await shot(id);log.chapters.push({id,y:target.y,stickyBottom:bar.y+bar.height});
  }
  await button('Viết đánh giá').waitFor();
  assert.equal((await db.collection('discFeedback').limit(1).get()).size,0);
  log.neutralFeedback=0;
}
