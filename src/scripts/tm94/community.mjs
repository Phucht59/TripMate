import assert from 'node:assert/strict';

// Replay the no-eligible-authors case separately from the seeded feed.
// Emulate an empty public page without changing any relationships.
export async function checkEmptyFollowing({p,shot,record}){
  const path='**/v1/community?mode=for-you*';
  const restrict=route=>route.request().method()==='GET'
    ? route.fulfill({json:{items:[],nextCursor:null}})
    : route.fallback();
  const toggle=p.getByRole('button',{name:'Câu hỏi đang theo dõi',exact:true});
  const empty=p.locator('.tm-discover-authors[data-empty=true]');
  await p.route(path,restrict);
  try {
    await p.goto('/community?feed=following');
    await empty.getByRole('heading',{name:'Chưa có bài mới'}).waitFor();
    const ask=empty.getByRole('button',{name:'Hỏi kinh nghiệm du lịch',exact:true});
    await ask.waitFor();
    assert.equal(await empty.locator('button').count(),1);
    assert.equal(await empty.getByRole('link',{name:'Xem bảng tin'}).getAttribute('href'),'/community');
    assert.equal(await p.getByText('Gợi ý theo dõi',{exact:true}).count(),0);
    for(const width of [320,390,1440]){
      await p.setViewportSize({width,height:844});
      await toggle.waitFor();
      await shot(p,'following-no-authors-'+width);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      assert.ok((await toggle.boundingBox()).height>=44);
      assert.ok((await ask.boundingBox()).height>=44);
      await toggle.click();
      await p.locator('.tm-question-watch').waitFor();
      assert.equal(await p.locator('.tm-discover-authors').count(),0);
      await toggle.click();
      await empty.waitFor();
    }
    const editor=p.locator('dialog.tm-dialog-composer[open]');
    const purpose=editor.locator('.tm-post-purpose select').first();
    await ask.click();
    assert.equal(await purpose.inputValue(),'question');
    await p.keyboard.press('Escape');await editor.waitFor({state:'hidden'});
    await ask.waitFor();
    await p.locator('.tm-composer-trigger button').first().click();
    assert.equal(await purpose.inputValue(),'','an untouched question never changes the normal composer');
    await p.keyboard.press('Escape');await editor.waitFor({state:'hidden'});
    await record({id:'TM-012',step:'no-eligible-authors',singlePrimaryAction:true,backToFeed:true,stackedEmptyStates:false,question:true});
  }finally{
    await p.unroute(path,restrict);
  }
}
export async function run({p,record,shot,wait}){
  const route='/community?feed=following';
  const suggestions=p.locator('.tm-discover-authors');
  const posts=p.locator('[data-component=social-post][data-feed-id]');
  const button=name=>p.getByRole('button',{name,exact:true});
  async function visible(node,step){
    await node.first().waitFor();await wait(500);
    const box=await node.first().boundingBox();
    const {height}=p.viewportSize();
    const width=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    await record({id:'TM-012',step,top:box.y,height,overflow:width,count:await node.count()});
    assert.ok(box.y<height-64 && box.y+box.height>36);assert.ok(width<2);
  }
  try{
    await p.setViewportSize({width:1536,height:696});await p.emulateMedia({colorScheme:'dark'});
    await p.goto(route);await visible(suggestions,'desktop-empty');
    await shot(p,'empty-desktop-dark');
    // Simulate a long destination rail, then toggle just the previous vertical
    // centering rule. Never change the account, authorization or post data.
    const rail=p.locator('.tm-community-rail'),column=p.locator('.tm-community .tm-feed');
    await rail.waitFor();
    await rail.evaluate(n=>n.style.minHeight='4900px');
    await column.evaluate(n=>{n.style.marginBlock='auto';n.style.alignSelf='auto'});
    const before=(await column.boundingBox()).y;
    await shot(p,'simulated-centering-dark');
    await column.evaluate(n=>{n.style.removeProperty('margin-block');n.style.removeProperty('align-self')});
    const after=(await column.boundingBox()).y;
    const side=(await rail.boundingBox()).y;
    await shot(p,'tall-rail-dark');
    await record({id:'TM-012',step:'simulated-rail',railHeight:4900,before,after,side});
    assert.ok(before>p.viewportSize().height && Math.abs(after-side)<3 && after>=0 && after<300);
    await rail.evaluate(n=>n.style.removeProperty('min-height'));
    await button('Theo dõi @demo-companion').click();
    await visible(posts,'follow');
    await p.reload();await visible(posts,'reload');
    assert.ok(await posts.first().locator('a[href="/u/demo-companion"]').count());
    await shot(p,'following-desktop-dark');
    await p.setViewportSize({width:390,height:844});await wait(350);
    await visible(posts,'mobile');await shot(p,'following-phone-dark');
    for(let index=0;index<3;index++){
      await button('Dành cho bạn').click();await p.waitForURL('**/community?feed=for-you');
      await button('Đang theo dõi').click();await p.waitForURL('**/community?feed=following');
      await visible(posts,'tabs-'+index);
    }
    await posts.first().locator('a[href="/u/demo-companion"]').first().click();
    await p.waitForURL('**/u/demo-companion');
    await button('Bỏ theo dõi').first().click();await button('Theo dõi').first().waitFor();
    await p.goBack();await visible(suggestions,'unfollow');
    await p.reload();await visible(suggestions,'empty-restored');
    assert.equal(await posts.count(),0);
    await shot(p,'unfollow-phone-dark');
    await checkEmptyFollowing({p,shot,record});
    // Don't replay a full ranked page for three optional author previews.
    // A deliberate reload still has to respect the current visibility rules.
    await p.clock.install();
    for(const width of [390,1440]){
      await p.setViewportSize({width,height:844});
      await p.goto(route);
      const author=suggestions.locator('article').first();
      await author.waitFor();
      const requests=[];
      const inspect=r=>{
        if(r.method()==='GET' && r.url().includes('/v1/community?mode=for-you'))requests.push(r);
      };
      p.on('request',inspect);
      await p.clock.fastForward(91_000);
      const reload=button('Tải lại gợi ý');
      await reload.waitFor();
      await author.waitFor({state:'detached'});
      await p.clock.fastForward(180_000);
      assert.equal(requests.length,0);
      await reload.click();
      await author.waitFor();
      assert.equal(requests.length,1);
      await p.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'))});
      await reload.waitFor();
      await author.waitFor({state:'detached'});
      assert.equal(requests.length,1);
      p.off('request',inspect);
      await record({width,step:'optional-previews',idle:0,explicit:1,expired:true});
    }
  }catch(e){await shot(p,'error');throw e}
}
