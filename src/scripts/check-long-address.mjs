import assert from 'node:assert/strict';

const longAddress='Sảnh đón khách phía sau nhà trưng bày, bên cạnh quầy bán vé tham quan, đường ven sông, phường Minh An, thành phố Hội An, Đà Nẵng, cổng số 3';

export async function checkLongAddress(page,picker,search,variant,kind,capture){
  const address=longAddress;
  const attach=picker.locator('.tm-comment-custom,.tm-meeting-add');
  await search.focus();
  await page.keyboard.insertText(address);
  const actual=await search.inputValue();
  await page.waitForTimeout(350);
  console.log(kind,variant,address.length,actual.length,actual.endsWith('cổng số 3'));
  if(capture)await page.screenshot({path:'.local/launch/v4-long-'+kind+'-'+variant+'.png'});
  if(variant==='before'){
    assert.equal(actual,address.slice(0,120));
    assert(await attach.isEnabled());
    return;
  }
  assert.equal(actual,address);
  assert.equal(await attach.count(),0);
  assert.equal(await search.getAttribute('aria-invalid'),'true');
  const warning=picker.locator('.tm-address-limit');
  assert.match(await warning.locator('small').innerText(),/120.*19/);
  if(process.argv.includes('--address-en')){
    await page.evaluate(async()=>{(await import('/src/lib/language.ts')).useLanguage.getState().select('en')});
    await page.setViewportSize({width:320,height:568});
    await warning.getByText(/Addresses can have up to 120 characters. Remove 19 more/).waitFor();
    assert.equal(await search.inputValue(),address);
    assert(await warning.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth));
    await page.evaluate(async()=>{(await import('/src/lib/language.ts')).useLanguage.getState().select('vi')});
    await page.setViewportSize({width:390,height:844});
  }
  assert.equal(await search.getAttribute('aria-describedby'),await warning.locator('small').getAttribute('id'));
  assert.equal(await warning.locator('p').textContent(),address);
  assert(await warning.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await search.press('Enter');
  assert(await search.isVisible());
  await search.fill(address.slice(0,119)+'A');
  assert.equal(await warning.count(),0);
  assert(await attach.isEnabled());
  await page.keyboard.insertText('B');
  assert.equal(await attach.count(),0);
  await search.fill('Cổng 3, Hội An');
  await search.evaluate(el=>{
    el.setSelectionRange(8,8);
    const event=new Event('paste',{bubbles:true,cancelable:true});
    Object.defineProperty(event,'clipboardData',{value:{getData:()=> 'Bến thuyền\r\n12 Trần Phú, '}});
    el.dispatchEvent(event);
  });
  const expected='Cổng 3, Bến thuyền 12 Trần Phú, Hội An';
  assert.equal(await search.inputValue(),expected);
  await attach.click();
  return expected;
}

export async function proposalAddress(page,field,button,variant,kind,capture,restore){
  await field.focus();
  await page.keyboard.insertText(longAddress);
  const raw=await field.inputValue();
  console.log(kind,variant,raw.length,await button.isEnabled());
  if(capture){
    await page.waitForTimeout(300);
    await page.screenshot({path:'.local/launch/v4-address-'+kind+'-'+variant+'.png'});
  }
  if(variant==='before'){
    assert.equal(raw,longAddress.slice(0,120));
    assert(await button.isEnabled());
    return;
  }
  assert.equal(raw,longAddress);
  assert(await button.isDisabled());
  const form=field.locator('xpath=ancestor::form[1]');
  const warning=form.locator('.tm-address-limit');
  assert.match(await warning.locator('small').innerText(),/120.*19/);
  assert.equal(await warning.locator('p').textContent(),raw);
  assert(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(kind==='stop')assert.equal(await form.locator('a[target=_blank]').count(),0);
  await field.press('Enter');
  await form.evaluate(el=>el.requestSubmit());
  await page.waitForTimeout(200);
  assert.equal(await field.inputValue(),raw);
  if(restore)await restore(raw);
  const short='Cổng 3, 12 Trần Phú, Hội An';
  await field.fill('Cổng 3, Hội An');
  await field.evaluate(el=>{
    el.setSelectionRange(8,8);
    const event=new Event('paste',{bubbles:true,cancelable:true});
    Object.defineProperty(event,'clipboardData',{value:{getData:()=> '12 Trần Phú,\n'}});
    el.dispatchEvent(event);
  });
  assert.equal(await field.inputValue(),short);
  assert(await button.isEnabled());
  return short;
}
