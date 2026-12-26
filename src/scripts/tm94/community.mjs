import assert from 'node:assert/strict';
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
  }catch(e){await shot(p,'error');throw e}
}
