import assert from 'node:assert/strict';

export async function run({p,cdp,record,shot,wait}){
  await cdp.send('Accessibility.enable');
  const key=k=>p.keyboard.press(k);
  const ax=async role=>(await cdp.send('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored&&n.role.value===role);
  const focused=loc=>loc.evaluate(n=>n===document.activeElement);
  const forward=async (loc,reverse=false)=>{
    await loc.waitFor({timeout:4600});
    for(let count=0;count<=60;count++){
      if(await focused(loc))return count;
      await key(reverse?'Shift+Tab':'Tab');
    }
    throw Error('Cannot reach '+loc);
  };
  const search=p.locator('.tm-explore-search input[type=search]');
  const card=p.locator('.tm-moment[data-kind=place] a[href^="/places/da-lat"]').first();
  const bookmark=p.locator('.tm-place-tasks [data-save-kind=place]');
  const add=p.locator('.tm-place-tasks .tm-primary');
  const sheet=p.getByRole('dialog',{name:'Thêm vào chuyến đi'});
  try{
    for(const width of [1440,390]){
      await p.setViewportSize({width,height:width===390?844:900});
      await p.goto('/explore');await search.waitFor();
      const steps=[await forward(search)];
      await p.keyboard.type('ho xuan huong',{delay:35});
      await key('Enter');await card.waitFor({timeout:4000});
      steps.push(await forward(card));
      await key('Enter');await p.waitForURL('**/places/da-lat*',{timeout:4000});
      await p.locator('.tm-place-tasks [aria-disabled=false][data-save-kind=place]').waitFor();
      steps.push(await forward(bookmark));
      if(await bookmark.getAttribute('aria-pressed')==='true'){
        await key('Space');await p.locator('.tm-place-tasks [aria-pressed=false][aria-disabled=false]').waitFor();
      }
      await p.evaluate(()=>{
        window.qaSaves=0;
        const region=document.querySelector('.tm-saved-notice');
        new MutationObserver(()=>{if(region.textContent.includes('Đã lưu vào thư viện'))window.qaSaves++})
          .observe(region,{subtree:true,childList:true,characterData:true});
      });
      await key('Space');await p.locator('.tm-saved-notice a').waitFor();await wait(430);
      assert.ok(await focused(bookmark));
      const live=(await ax('status')).filter(n=>n.properties?.some(v=>v.name==='live'&&v.value.value==='polite'));
      const announcements=await p.evaluate(()=>window.qaSaves);
      assert.ok(live.length);assert.equal(announcements,1);
      await shot(p,'saved-'+width);
      steps.push(await forward(add,true));await key('Enter');
      await sheet.waitFor();await wait(370);
      assert.ok(await sheet.evaluate(e=>e.contains(document.activeElement)));
      const titles=(await ax('dialog')).map(n=>n.name.value);
      assert.deepEqual(titles,['Thêm vào chuyến đi']);
      const select=sheet.locator('select').first();
      steps.push(await forward(select));
      await key('Home');await key('ArrowDown');await wait(250);assert.ok(await select.inputValue());
      assert.doesNotMatch(await sheet.innerText(),/Khác khu vực chuyến đi/);
      await shot(p,'choose-'+width);
      await key('Escape');await sheet.waitFor({state:'hidden',timeout:2000});await wait(320);
      assert.ok(await focused(add));
      assert.equal(await p.locator('.tm-saved-notice a').count(),0);
      assert.equal(await p.locator('dialog[open]').count(),0);
      assert.equal(await bookmark.getAttribute('aria-pressed'),'true');
      await record({id:'TM-004',width,steps,announcements,dialog:titles,focusRestored:true});
    }
  }catch(e){await shot(p,'failure');throw e}
}
