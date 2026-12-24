import assert from 'node:assert/strict';

export async function check({p,shot,wait,report,cdp}){
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
  const frame=p.locator('.tm-full-frame'),launch=p.locator('.tm-photo-launch');
  const expect=async n=>{
    const caption=p.locator('.tm-album-footer strong');
    await caption.filter({hasText:n+' / 4'}).waitFor();
    assert.equal(await p.locator('.tm-album-strip [aria-pressed=true]').getAttribute('aria-label'),(await caption.innerText()).split(' · ')[1]);
    assert.equal(await frame.getAttribute('data-zoom'),'false');
  };
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const swipe=async(dx,dy=0,cancel=false)=>{
    const r=await frame.boundingBox();
    const x=r.x+r.width*.5-dx/2,y=r.y+r.height*.5-dy/2;
    await touch('touchStart',{x,y});
    for(let i=1;i<=6;i++)await touch('touchMove',{x:x+i*dx/6,y:y+i*dy/6});
    await touch(cancel?'touchCancel':'touchEnd');await wait(350);
  };
  await p.setViewportSize({width:390,height:844});
  await p.goto('/places/ha-long');await launch.click();await expect(1);
  await swipe(-92);await expect(2);
  await swipe(90,0,true);await expect(2);
  await swipe(9,85);await expect(2);
  const r=await frame.boundingBox();
  const pt={x:r.x+r.width*.74,y:r.y+r.height*.5};
  await touch('touchStart',pt);await touch('touchEnd');
  await p.locator('.tm-full-frame[data-zoom=true]').waitFor();
  const left=await frame.evaluate(el=>el.scrollLeft);
  assert(left>r.width*.8);
  await swipe(100);
  const after=await frame.evaluate(el=>el.scrollLeft);
  assert(after<left-30);
  await p.keyboard.press('ArrowRight');
  await shot('pan');
  await p.getByRole('button',{name:'Thu nhỏ',exact:true}).click();await expect(2);
  await swipe(90);await expect(1);
  await p.keyboard.press('ArrowLeft');await expect(4);
  assert.equal(await frame.getAttribute('data-portrait'),'true');
  await shot('portrait');
  await p.keyboard.press('Escape');await frame.waitFor({state:'hidden'});
  await wait(350);assert(await launch.evaluate(node=>node===document.activeElement));
  report.pan={left,after};
  for(const [place,n] of [['da-lat',2],['hoa-lo',1]]){
    await p.goto('/places/'+place);
    await launch.click();await frame.waitFor();
    await swipe(-95);
    assert.equal(await p.locator('.tm-album-strip button').count(),n===1?0:n);
    if(n===2)assert.match(await p.locator('.tm-album-footer strong').innerText(),/^2 \/ 2/);
    await shot('count-'+n);
    await p.goBack();await frame.waitFor({state:'hidden'});
  }
  await p.setViewportSize({width:320,height:700});
  await p.route('**/m6-boat.webp',route=>route.abort('internetdisconnected'));
  await p.goto('/places/ha-long');
  await p.addStyleTag({content:'html{font-size:200%!important}'});
  await launch.click();await expect(1);
  await p.keyboard.press('ArrowRight');await expect(2);
  await p.keyboard.press('ArrowRight');await expect(3);
  const retry=frame.getByRole('button',{name:'Thử lại'});
  await retry.waitFor();await shot('retry');
  await p.unroute('**/m6-boat.webp');
  await retry.click();await frame.locator('img').evaluate(img=>img.decode());
  await expect(3);await shot('restored');
  await p.keyboard.press('Escape');await frame.waitFor({state:'hidden'});
  await wait(320);
  assert.match(await launch.locator('img').getAttribute('src'),/m6-boat/);
  assert(report.screens.every(s=>!s.overflow));
  report.restored=true;
}
