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
      const lab=p.locator('dialog.tm-film-lab[open]');
      const note=lab.getByRole('textbox',{name:'Ghi chú trên ảnh'});
      const editPhoto=async()=>{
        await press(button(dialog,'Chỉnh ảnh'));
        await lab.locator('canvas').waitFor();
      };
      const apply=async()=>{
        await press(button(lab,'Áp dụng'));
        await lab.waitFor({state:'hidden'});
      };
      await editPhoto();
      await press(button(lab,'Nắng'));
      await lab.getByRole('slider').fill('60');
      await press(button(lab,'Bưu thiếp'));
      await note.fill('Nhớ một chiều ở Hội An');
      await picture(lab,'paper');
      const compare=button(lab,'So với ảnh gốc');
      await press(compare);assert.equal(await compare.getAttribute('aria-pressed'),'true');
      await press(compare);await apply();
      assert.notEqual(await ratio(),selected);
      await editPhoto();
      assert.equal(await note.inputValue(),'Nhớ một chiều ở Hội An');
      assert.equal(await lab.getByRole('slider').inputValue(),'60');
      await press(button(lab,'Cuộn phim'));
      await press(button(lab,'Bạc'));
      await picture(lab,'silver');
      await press(button(lab,'Đặt lại'));await apply();
      assert.equal(await ratio(),selected);
      await press(cover);
      await button(dialog,'Ảnh bìa').waitFor();
      assert.equal(await ratio(),selected);
      await dialog.locator('.tm-primary-caption textarea').fill('Đèn dưới mái hiên Hội An');
      assert.equal(await dialog.locator('.tm-order-roll select').count(),0);
      const thumbs=dialog.locator('.tm-strip-pick');
      await thumbs.first().dragTo(thumbs.nth(1));
      await wait(250);
      assert.equal(await thumbs.nth(1).getAttribute('aria-pressed'),'true');
      await thumbs.nth(1).press('Alt+Home');
      await wait(250);
      assert.equal(await thumbs.first().getAttribute('aria-pressed'),'true');
      await press(thumbs.nth(1));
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
      const story=p.locator('.tm-story-compose[open]'),image=story.locator('.tm-story-preview canvas');
      await image.waitFor();
      const pixels=()=>image.evaluate(el=>el.toDataURL('image/png').slice(-3500));
      const start=await pixels();
      const caption=story.getByRole('textbox',{name:'Chú thích'});
      await caption.fill('Hồ Xuân Hương buổi sáng');
      const slider=story.getByRole('slider',{name:'Kích thước ảnh'});
      assert.equal(await slider.inputValue(),'100');
      for(const title of ['Tràn viền','Bưu thiếp','Điện ảnh','Gốc']){
        const framing=button(story,title);
        await press(framing);
        assert.equal(await framing.getAttribute('aria-pressed'),'true');
        if(title==='Bưu thiếp'){
          assert.equal(await slider.inputValue(),'86');
          await picture(story,'postcard');
        }
      }
      await press(button(story,'Xem trước'));
      const edit=button(story,'Chỉnh tiếp');
      await edit.waitFor();
      await picture(story,'fullscreen');
      await press(edit);
      assert.equal(await slider.inputValue(),'100');
      const box=await image.boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      if(mobile){
        const session=await context.newCDPSession(p);
        const touch=(type,d)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:x-d,y,id:0},{x:x+d,y,id:1}]:[]});
        await touch('touchStart',14);
        for(const n of [18,22,26,30,34])await touch('touchMove',n);
        await touch('touchEnd',0);
        await session.detach();
      }else{
        await p.mouse.move(x,y);
        await p.mouse.wheel(0,-150);
      }
      await wait(220);
      assert.ok(Number(await slider.inputValue())>110,'zoom failed at '+width);
      const zoomed=await image.evaluate(el=>el.toDataURL('image/webp',.1));
      await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-42,y+15,{steps:8});await p.mouse.up();
      assert.notEqual(await image.evaluate(el=>el.toDataURL('image/webp',.1))===zoomed,true,'photo drag failed');
      await picture(story,'story');
      await choose(story.locator('.tm-story-pick'),['hoi-an']);
      await p.waitForFunction(()=>document.querySelector('.tm-story-preview')?.dataset.zoom==='1.000');
      assert.notEqual(await pixels()===start,true,'image did not change');
      assert.equal(await caption.inputValue(),'Hồ Xuân Hương buổi sáng');
      await press(button(story,'Nền'));
      await press(button(story,'Biển'));
      await press(button(story,'Thêm chữ'));
      await story.getByRole('textbox',{name:'Chữ trên ảnh'}).fill('Đêm phố Hội');
      await press(button(story,'Mật ong'));
      await press(button(story,'Nền chữ'));
      await press(button(story,'Đổi kiểu chữ'));
      await picture(story,'text');
      await press(button(story,'Xong'));
      const b=await image.boundingBox(),sx=b.x+b.width/2,sy=b.y+b.height*955/1600;
      const beforeText=await image.evaluate(e=>e.toDataURL('image/webp',.1));
      await p.mouse.move(sx,sy);await p.mouse.down();await p.mouse.move(sx,sy-50,{steps:9});await p.mouse.up();
      await story.getByRole('textbox',{name:'Chữ trên ảnh'}).waitFor();
      assert.notEqual(await image.evaluate(e=>e.toDataURL('image/webp',.1))===beforeText,true,'text drag failed');
      await press(button(story,'Xong'));
      await picture(story,'placed');
      const layer=story.getByRole('textbox',{name:'Chữ trên ảnh'});
      for(const line of ['Hội An','19:00','Ngày đầu tiên']){
        await press(button(story,'Thêm chữ'));
        await layer.fill(line);
      }
      await press(button(story,'Xong'));
      await press(button(story,'Sửa chữ'));
      assert.equal(await layer.inputValue(),'Đêm phố Hội');
      await press(story.getByRole('button',{name:/^Chuyển lớp chữ/}));
      assert.equal(await layer.inputValue(),'Hội An');
      await press(button(story,'Xóa chữ'));
      assert.ok(await button(story,'Thêm chữ').isEnabled());
      await press(button(story,'Dán tem'));
      await picture(story,'marks');
      await press(button(story,'Vé tàu'));
      await layer.fill('Phố cổ Hội An');
      await press(button(story,'Xoay chữ'));
      const turn=story.getByRole('slider',{name:'Góc chữ'});
      const beforeTurn=await image.evaluate(el=>el.toDataURL('image/webp',.1));
      await turn.fill('21');
      assert.notEqual(await image.evaluate(el=>el.toDataURL('image/webp',.1))===beforeTurn,true,'rotation failed');
      await picture(story,'rotated');
      await press(button(story,'Đặt chữ thẳng'));
      assert.equal(await turn.inputValue(),'0');
      await press(button(story,'Xóa chữ'));
      assert.deepEqual(errors,[]);
      await record({width,zoom:mobile?"pinch":"wheel",dragText:true,layerSwitch:true,framingPresets:4,preview:true,albumOrder:true,photoPicker:true,cover:true,removed:true,storyFraming:true,replaceKeepsText:true,postPrint:true,restore:true,sticker:true,rotate:true,errors});
    }catch(e){await shot(p,'fail-'+width);throw e}
    finally{await context.close()}
  }
}
