import assert from 'node:assert/strict';

export async function check({p,wait,shot,report,stage}){
  report.cases=[];
  const atlas=p.locator('.tm-atlas');
  const canvas=atlas.locator('canvas');
  const rows=p.locator('.tm-moment[data-kind=place]');
  const ids=()=>rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.result));
  const button=name=>p.getByRole('button',{name,exact:true}).first();
  const search=button('Tìm trong vùng này');
  const selected=atlas.locator('.tm-place-callout a');
  const input=p.locator('.tm-explore-search input');
  if(stage==='tablet'){
    await p.setViewportSize({width:768,height:1024});
    await p.goto('/explore');
    await p.locator('#explore-filters').getByRole('button',{name:'Địa điểm',exact:true}).click();
    await input.fill('Đà Lạt');
    await p.locator('[data-result="place-cau-dat"]').waitFor();
    await wait(700);
    for(const [width,count] of [[768,2],[820,2],[1280,4],[390,2]]){
      await p.setViewportSize({width,height:width===390?844:1024});
      await wait(450);
      const columns=await rows.evaluateAll(cards=>cards.map(c=>Math.round(c.getBoundingClientRect().x)));
      assert.equal(columns.length,4);assert.equal(new Set(columns).size,count);
      await shot('grid-'+width);report.cases.push({width,columns});
    }
    assert(report.screens.every(item=>item.overflow===0));
    return;
  }
  for(const width of [390,1440,320]){
    await p.setViewportSize({width,height:width===320?740:900});
    await p.emulateMedia({reducedMotion:width===1440?'reduce':'no-preference'});
    await p.goto('/explore');
    await input.fill('hoi an');
    const pin=p.locator('[data-result="place-hai-cafe"] .tm-location-link');
    await pin.click();
    await selected.waitFor();
    const current=await selected.getAttribute('href');
    assert.equal(current,'/places/hai-cafe');
    const all=await ids();
    assert(all.length>=3);
    assert.equal(await search.count(),0);
    const reads=[];
    const record=r=>{if(new URL(r.url()).pathname==='/v1/places')reads.push(r.method())};
    p.on('request',record);
    for(let i=0;i<6 && await button('Phóng to').isEnabled();i++)await button('Phóng to').click();
    await wait(350);await search.waitFor();
    assert.deepEqual(await ids(),all);
    await shot('before-'+width);
    const level=await canvas.getAttribute('data-level');
    await search.click();
    await p.locator('.tm-area-results small').waitFor();
    const limited=await ids();
    assert(limited.length<all.length && limited.includes('place-hai-cafe'),JSON.stringify(limited));
    assert.equal(await search.count(),0);
    await shot('chosen-'+width);
    await button('Ẩn bản đồ').click();await atlas.waitFor({state:'hidden'});
    assert.deepEqual(await ids(),limited);
    await button('Xem bản đồ').click();await canvas.waitFor();await wait(350);
    assert.equal(await canvas.getAttribute('data-level'),level);
    assert.equal(await selected.getAttribute('href'),current);
    assert.deepEqual(await ids(),limited);
    assert.deepEqual(reads,[]);p.off('request',record);
    await selected.click();await p.locator('.tm-place-summary').waitFor();
    await p.goBack();await selected.waitFor();await wait(400);
    assert.equal(await canvas.getAttribute('data-level'),level);
    assert.deepEqual(await ids(),limited);assert.equal(await input.inputValue(),'hoi an');
    const box=await canvas.boundingBox();
    const start=await canvas.evaluate(node=>{
      const r=node.getBoundingClientRect();
      for(const fraction of [.53,.63,.42,.28]){
        const x=r.x+.21*r.width,y=r.y+fraction*r.height;
        if(document.elementFromPoint(x,y)===node)return [x,y];
      }
    });
    assert(start);
    await p.mouse.move(...start);await p.mouse.down();
    await p.mouse.move(start[0]+box.width*.8,start[1],{steps:10});
    await p.mouse.up();await search.waitFor();
    assert.deepEqual(await ids(),limited);
    await search.click();await wait(150);
    const moved=await ids();assert(!moved.includes('place-hai-cafe'));
    await atlas.locator('.tm-outside-selection').waitFor();
    assert.equal(await atlas.locator('.tm-add-pin,.tm-place-callout a').count(),0);
    await shot('moved-'+width);
    await button('Bỏ lọc vùng bản đồ').click();
    assert.deepEqual(await ids(),all);
    report.cases.push({width,all,limited,moved,level,reads});
    console.log('Map, area, return and pan',width,all.length,limited.length,moved.length);
  }
  assert(report.screens.every(s=>s.overflow===0));
}
