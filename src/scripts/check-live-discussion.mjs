// Only invoked inside the temporary two-account staging photo test.
import assert from 'node:assert/strict';

export async function checkDiscussion(page,modal,comments,prefix='qa-discussion',baseline=false){
  const draft=modal.locator('textarea');
  const send=modal.locator('.tm-comment-field button');
  const text='Hẹn gặp bên bờ sông lúc mấy giờ vậy?';
  await draft.fill(text);
  const response=page.waitForResponse(r=>r.url()===comments&&r.request().method()==='POST');
  await send.click();
  assert.equal((await response).status(),200);
  const reply=modal.locator('.tm-reply').filter({hasText:text});
  await reply.waitFor({state:'attached'});
  assert.equal(await reply.count(),1);
  assert.equal(await draft.inputValue(),'');
  const visible=await reply.evaluate(el=>{
    const panel=el.closest('.tm-discussion-scroll').getBoundingClientRect();
    const line=el.getBoundingClientRect();
    return line.top>=panel.top-1&&line.bottom<=panel.bottom+1;
  });
  console.log('sent comment visible',visible);
  const body='Để mình mang theo máy ảnh.\nChờ mình ở đầu cầu nhé!';
  await draft.fill(body);
  const failures=[];
  for(const [width,height] of [[1536,694],[1366,600],[1024,580],[844,390],[768,600],[767,600],[390,844],[360,640],[320,568],[568,320],[667,375],[740,360],[767,419],[320,320],[1536,694]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(320);
    const metrics=await modal.evaluate(m=>{
      const buttons=[...m.querySelectorAll('.tm-detail-discussion > .tm-post-actions button,.tm-discussion-compose textarea,.tm-comment-field button')];
      const obscured=buttons.filter(b=>{
        const r=b.getBoundingClientRect();
        return r.top<-.5||r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
        ![.1,.5,.9].every(ratio=>b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height*ratio)));
      }).map(b=>b.getAttribute('aria-label')||b.tagName);
      const scroll=m.querySelector('.tm-discussion-scroll');
      const line=m.querySelector('.tm-reply').getBoundingClientRect();
      const bounds=scroll.getBoundingClientRect();
      return {count:buttons.length,obscured,overflow:m.scrollWidth-m.clientWidth,
        same:document.querySelector('.tm-detail-photo img')===window.originalImage,
        scrollHeight:scroll.clientHeight,visibleReply:line.bottom<=bounds.bottom+1&&line.top>=bounds.top-1};
    });
    console.log('layout',width,height,JSON.stringify(metrics));
    assert.equal(await draft.inputValue(),body);
    if(metrics.count<6||metrics.obscured.length||metrics.overflow>1||!metrics.same||!metrics.visibleReply)failures.push([width,height]);
    if(width===1536||width===390||width===568||width===320||metrics.obscured.length)await modal.locator('.tm-dialog-panel').screenshot({path:'.local/launch/'+prefix+'-'+width+'-'+height+'.png'});
  }
  if(baseline)return;
  assert(visible);
  assert.deepEqual(failures,[]);
  await page.setViewportSize({width:568,height:320});
  const region=modal.locator('.tm-discussion-scroll');
  await page.waitForTimeout(220);
  await region.evaluate(node=>{
    node.dispatchEvent(new WheelEvent('wheel',{deltaY:-120}));
    node.scrollTop=0;
  });
  await page.setViewportSize({width:568,height:328});
  await page.waitForTimeout(220);
  assert.equal(await region.evaluate(node=>node.scrollTop),0);
  await page.setViewportSize({width:1536,height:694});
  if(process.argv.includes('--custom-place')){
    const picker=modal.locator('.tm-discussion-picker');
    let name='Quán Mơ & Mây, 12 Bạch Đằng';
    await picker.locator('summary').click();
    const search=picker.locator('input[type=search]');
    if(process.argv.includes('--nearby')){
      const {installNearbyProbe,checkNearby}=await import('./check-nearby-search.mjs');
      await installNearbyProbe(page,true);
      await checkNearby(page,picker,search,undefined,{toggleLanguage:false,keepLabel:true});
      assert.equal(await modal.locator('.tm-comment-chips button').count(),0);
      name='Bến xe, '+await search.inputValue();
    }
    await search.fill(name);
    await picker.locator('button').filter({hasText:name}).click();
    assert.equal(await draft.inputValue(),body);
    const posted=page.waitForResponse(r=>r.url()===comments&&r.request().method()==='POST');
    await send.click();
    const response=await posted;
    assert.equal(response.status(),200);
    const payload=response.request().postDataJSON();
    assert.deepEqual(payload.placeNames,[name]);
    assert.deepEqual(Object.keys(payload).sort(),['body','operationId','placeIds','placeNames']);
    assert(!/14[.]60064|108[.]29088/.test(JSON.stringify(payload)));
    if(process.argv.includes('--nearby'))console.log('PASS edited area label without coordinates');
    const link=modal.locator('.tm-reply a[href^="https://www.google.com/maps/search/"]').filter({hasText:name});
    await link.waitFor();
    assert.equal(await link.count(),1);
    assert.equal(new URL(await link.getAttribute('href')).searchParams.get('query'),name);
    assert.equal(await draft.inputValue(),'');
    assert.equal(await modal.locator('.tm-comment-chips button').count(),0);
    console.log('PASS custom place comment and encoded map query');
  }
  console.log('PASS discussion, resize, controls and comment draft');
}
