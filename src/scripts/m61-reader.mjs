import assert from 'node:assert/strict';

export async function check({p,shot,report,wait,stage}) {
  const before=stage==='before';
  report.hits=[];report.chapters=[];
  const grid=p.locator('[data-result="place-bai-sao"]');
  const bar=p.locator('.tm-place-index');
  for(const [width,height] of [[1528,647],[390,844],[1440,900],[768,1024],[320,700],[360,740],[350,740],[1280,720]]){
    await p.setViewportSize({width,height});
    await p.emulateMedia({colorScheme:width===1440||width===350?'light':'dark'});
    await p.mouse.move(1,1);
    await p.goto('/explore');await grid.waitFor();await wait(430);
    await shot('grid-'+width);
    if([1528,390,1440].includes(width)){
      const save=grid.locator('.tm-save-action');
      await save.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await wait(270);
      const hit=await save.evaluate(el=>{
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.bottom+22;
        const target=document.elementFromPoint(x,y)?.closest('a,button');
        return {width:innerWidth,x,y,target:target?.getAttribute('href')??target?.getAttribute('aria-label'),opacity:target&&getComputedStyle(target).opacity,tab:target?.tabIndex};
      });
      await shot('hit-'+width);
      await p.mouse.click(hit.x,hit.y);await wait(540);
      hit.path=new URL(p.url()).pathname;hit.map=await p.locator('.tm-atlas-toggle[aria-expanded=true]').count();
      console.log(hit);report.hits.push(hit);
      if(!before){assert.equal(hit.target,'/places/bai-sao');assert.equal(hit.path,hit.target)}
    }
    if(![1528,390,1440,768].includes(width))continue;
    await p.goto('/places/ha-long');await bar.waitFor();await wait(480);await shot('place-'+width);
    const jump=async id=>{
      const direct=bar.locator('[data-chapter="'+id+'"]');
      if(await direct.isVisible())await direct.click();
      else {
        await bar.locator(':scope>button').first().click();
        await p.locator('.tm-chapter-links button').filter({hasText:id==='reviews'?'Đánh giá':'Trước khi đi'}).click();
      }
      await wait(400);
      const info=await p.evaluate(id=>{
        const bar=document.querySelector('.tm-place-index');
        const pos=el=>Math.round(el.getBoundingClientRect().top);
        return {width:innerWidth,id,active:bar.querySelector(':scope>button[aria-current]')?.dataset.chapter,focus:document.activeElement?.id,
          chapters:[...bar.querySelectorAll('[data-chapter]')].map(n=>n.dataset.chapter),
          content:[...document.querySelectorAll('.tm-place-sections>section[id]')].map(n=>[n.id,pos(n)]),
          bottom:Math.round(bar.getBoundingClientRect().bottom),y:pos(document.getElementById(id)),atEnd:scrollY+innerHeight>=document.documentElement.scrollHeight-2};
      },id);
      report.chapters.push(info);console.log(width,id,info.active,info.y,info.bottom);
      await shot(id+'-'+width);
      if(!before){
        assert.equal(info.active,id);assert.equal(info.focus,id);
        assert.deepEqual(info.chapters,info.content.map(([key])=>key));
        assert(info.y>=info.bottom+11 && (info.atEnd||info.y<=info.bottom+17));
      }
    };
    await jump('reviews');await jump('practical');await jump('experiences');
    await p.locator('.tm-photo-launch').click();await p.locator('.tm-full-frame img').waitFor();await shot('album-'+width);
    await p.keyboard.press('Escape');
    await p.goto('/places/hoi-an?note=buoi-sang');await p.locator('article[data-match=true]').waitFor();await wait(480);await shot('cao-'+width);
    await p.goto('/explore');await p.locator('input[type=search]').first().fill('kayak');
    await p.locator('a[href^="/places/ha-long?note="]').first().waitFor();await wait(460);await shot('kayak-'+width);
  }
}
