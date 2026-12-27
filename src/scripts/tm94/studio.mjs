import assert from 'node:assert/strict';
export async function run({p:root,baseURL,browser,shot,record,wait}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const state=await root.context().storageState({indexedDB:true});
  for(const width of [390,1440,320]){
    const mobile=width<1024;
    const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,storageState:state,
      viewport:{width,height:width===320?664:mobile?844:900},isMobile:mobile,hasTouch:mobile,timezoneId:'Asia/Ho_Chi_Minh',
      locale:'vi-VN',colorScheme:width===390?'light':'dark',reducedMotion:width===320?'reduce':'no-preference'});
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(9000);
    p.on('pageerror',e=>errors.push(e.message));
    const press=el=>mobile?el.tap():el.click();
    const button=(el,name)=>el.getByRole('button',{name,exact:true});
    const catalog=name=>'apps/web/public/assets/catalog/'+name+'.webp';
    const choose=async(el,names)=>{
      const [chooser]=await Promise.all([p.waitForEvent('filechooser'),press(el)]);
      await chooser.setFiles(names.map(catalog));
    };
    const picture=async(el,name)=>{
      await wait(290);
      await shot(p,name+'-'+width);
      assert.ok(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+1),name+' overflows '+width);
    };
    try{
      await p.goto('/community?create=post');
      const dialog=p.locator('dialog.tm-dialog-composer[open]');
      const stage=dialog.locator('.tm-post-stage img');
      await choose(button(dialog,'Ảnh'),['da-lat','hoi-an']);
      await stage.waitFor();
      const first=await stage.getAttribute('src');
      await press(dialog.locator('.tm-strip-pick').nth(1));
      const cover=button(dialog,'Đặt làm bìa');
      await cover.waitFor();
      await picture(dialog,'post');
      assert.notEqual(await stage.getAttribute('src'),first);
      const ratio=()=>stage.evaluate(async img=>{await img.decode();return img.naturalWidth/img.naturalHeight});
      const selected=await ratio();
      await press(cover);
      await button(dialog,'Ảnh bìa').waitFor();
      assert.equal(await ratio(),selected);
      await dialog.locator('.tm-primary-caption textarea').fill('Đèn dưới mái hiên Hội An');
      await press(button(dialog,'Bỏ ảnh 2'));
      await picture(dialog,'single');
      assert.equal(await ratio(),selected);
      await press(button(dialog,'Bỏ ảnh 1'));
      assert.equal(await stage.count(),0);
      await dialog.locator('.tm-primary-caption textarea').fill('');
      await p.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      await p.goto('/community');
      await choose(button(p,'Chia sẻ ảnh').first(),['hoi-an']);
      await stage.waitFor();
      await press(button(dialog,'Bỏ ảnh 1'));
      await p.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      await choose(button(p,'Tạo tin').first(),['da-lat']);
      const story=p.locator('.tm-story-compose[open]'),image=story.locator('.tm-story-preview img');
      await image.waitFor();
      const fit=()=>image.evaluate(e=>getComputedStyle(e).objectFit);
      assert.equal(await fit(),'contain');
      await story.getByRole('textbox',{name:'Chú thích'}).fill('Hồ Xuân Hương buổi sáng');
      await story.locator('.tm-story-words').getByText('Hồ Xuân Hương buổi sáng').waitFor();
      await press(button(story,'Lấp đầy'));
      await wait(300);
      assert.equal(await fit(),'cover');
      const slider=story.locator('input[type=range]');
      const x=await slider.inputValue();
      const box=await image.boundingBox();
      await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await p.mouse.down();await p.mouse.move(box.x+box.width/2-56,box.y+box.height/2,{steps:8});await p.mouse.up();
      assert.notEqual(await slider.inputValue(),x,'drag should change framing');
      await picture(story,'story');
      const original=await image.getAttribute('src');
      await choose(story.locator('.tm-story-pick'),['hoi-an']);
      await p.waitForFunction(src=>document.querySelector('.tm-story-preview img')?.src!==src,original);
      await image.evaluate(img=>img.decode());
      assert.equal(await story.getByRole('textbox').inputValue(),'Hồ Xuân Hương buổi sáng');
      assert.deepEqual(errors,[]);
      await record({width,photoPicker:true,cover:true,removed:true,storyFraming:true,replaceKeepsText:true,errors});
    }catch(e){await shot(p,'fail-'+width);throw e}
    finally{await context.close()}
  }
}
