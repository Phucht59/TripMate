import assert from 'node:assert/strict';

export async function run({p,shot,record}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const dialog=p.locator('dialog.tm-dialog-composer[open]');
  const field=dialog.getByRole('textbox',{name:'Nội dung',exact:true});
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const prompt=dialog.locator('.tm-outline');
  const toggle=prompt.locator('.tm-outline-toggle');
  const original='Đi bộ quanh bờ hồ.';
  p.setDefaultTimeout(15000);
  const inspect=async name=>{
    await p.waitForTimeout(350);
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1 ||
      Array.from(document.querySelectorAll('.tm-outline,.tm-outline-options,.tm-outline-editor')).some(e=>e.scrollWidth>e.clientWidth+1));
    assert(!overflow,name);
    await shot(p,name);
  };
  try{
    for(const width of [390,1440]){
      await p.setViewportSize({width,height:width===390?844:900});
      await p.emulateMedia({colorScheme:width===390?'light':'dark'});
      await p.goto('/settings/privacy');
      const consent=p.locator('#community-learning input[role=switch]');
      await consent.waitFor();
      const change=async enabled=>{
        const [response]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/v1/account/community')&&r.request().method()==='PUT'),consent.click()]);
        assert.equal(response.status(),200);
        assert.equal((await response.json()).enabled,enabled);
        await p.waitForFunction(value=>document.querySelector('#community-learning input[role=switch]')?.checked===value,enabled);
      };
      assert.equal(await consent.isChecked(),false);
      await change(true);
      await p.reload();
      await consent.waitFor();
      assert(await consent.isChecked());
      await consent.scrollIntoViewIfNeeded();await inspect('consent-'+width);
      await change(false);
      await p.goto('/community?create=post');
      await field.fill(original);
      await toggle.click();
      assert.equal(await prompt.locator('.tm-outline-options button').count(),5);
      await inspect('choices-'+width);
      await button('Trước và sau').click();
      assert.equal(await field.inputValue(),original);
      const fields=prompt.locator('textarea');
      await fields.first().fill('Nghĩ là trời sẽ nắng.');
      await fields.last().fill('Gặp cơn mưa đầu mùa.');
      const expected=original+'\n\nTrước khi đi · Nghĩ là trời sẽ nắng.\n\nSau khi về · Gặp cơn mưa đầu mùa.';
      assert.equal(await field.inputValue(),expected);
      await inspect('outline-'+width);
      await button('Gợi ý khác').click();
      await button('Chi phí').click();
      await button('Thêm khoảng chi phí').click();
      await dialog.locator('[name=cost-min]').waitFor();
      assert.equal(await field.inputValue(),expected);
      assert(await button('Đăng bài').isDisabled());
      await dialog.locator('input[name=shareEstimate]').uncheck();
      await toggle.click();
      await button('Gợi ý khác').click();
      await button('Hỏi đáp').click();
      await button('Mở nhận gợi ý địa điểm').click();
      assert.equal(await dialog.locator('.tm-post-purpose select').inputValue(),'question');
      assert.equal(await field.inputValue(),expected);
      await button('Xem trước').click();
      await dialog.locator('.tm-draft-preview').waitFor();
      assert.equal(await dialog.locator('.tm-draft-preview p').first().textContent(),expected);
      await button('Chỉnh sửa').click();
      await dialog.locator('.tm-post-purpose select').selectOption('');
      await field.fill('');
      await record({width,manualWriting:true,unchangedOriginal:true,privacySwitch:true,preview:true});
    }
  }catch(error){await shot(p,'failure');throw error}
}
