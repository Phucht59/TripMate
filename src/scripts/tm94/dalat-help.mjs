import assert from 'node:assert/strict';
import {key, newPlan, ownerOf} from './trip-fixture.mjs';

export async function checkHelp({p,record,shot,baseURL},width) {
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(new URL(baseURL).hostname,'127.0.0.1');
  const owner=await ownerOf(p);
  const secret=key();
  const {path,trip}=await newPlan(owner,{title:'Gửi sổ riêng đi '+secret});
  const button=(node,name)=>node.getByRole('button',{name,exact:true});
  const trigger=button(p,'Cần giúp?');
  const panel=p.getByRole('dialog',{name:'Cần giúp?',exact:true});
  async function open() {
    await trigger.click();
    await panel.waitFor();
    assert.ok(await panel.evaluate(node=>node.clientWidth>=200 && node.scrollWidth<=node.clientWidth+1));
    const size=await trigger.boundingBox();
    assert.ok(size && size.width>=43.9 && size.height>=43.9);
  }
  const topic=title=>panel.locator('summary').filter({hasText:title}).click();
  const close=async()=>{
    await p.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    assert.ok(await trigger.evaluate(el=>el===document.activeElement));
  };
  await p.goto(path);
  await p.locator('.tm-itinerary-page').waitFor();
  const where=p.url();
  await open();
  const sw=panel.getByRole('switch',{name:'Chỉ khi tôi hỏi'});
  const before=await sw.getAttribute('aria-checked');
  await sw.click();
  assert.notEqual(await sw.getAttribute('aria-checked'),before);
  await sw.click();
  assert.equal(await sw.getAttribute('aria-checked'),before);
  await topic('Tự thêm hoặc đổi giờ');
  await shot(p,'dalat-help-planner-'+width);
  await close();
  assert.equal(p.url(),where);

  const ledger=trip+'/expenses';
  await p.goto(ledger.slice(3));
  const sheet=p.locator('.tm-dialog-expense');
  await p.locator('.tm-ledger[data-shared=true]').waitFor();
  await button(p,'Ghi nhanh chi phí').first().click();
  await sheet.getByLabel('Ghi nhanh chi riêng',{exact:true}).fill('55k cà phê riêng mình');
  const submit=button(sheet,'Lưu khoản chi');
  await submit.focus();
  await p.keyboard.press('Tab');
  const closeSheet=sheet.locator('.tm-dialog-header button[aria-label="Đóng"]');
  assert(await closeSheet.evaluate(el=>el===document.activeElement && document.hasFocus()),'Tab escaped the current dialog');
  await p.keyboard.press('Shift+Tab');
  assert(await submit.evaluate(el=>el===document.activeElement),'Shift+Tab escaped the current dialog');
  const [saved]=await Promise.all([
    p.waitForResponse(r=>new URL(r.url()).pathname===ledger && r.request().method()==='POST'),
    button(sheet,'Lưu khoản chi').click(),
  ]);
  assert.equal(saved.status(),200);
  const {id}=await saved.json();
  assert.ok(id);
  await sheet.waitFor({state:'hidden'});
  await p.locator('.tm-ledger[data-shared=false][data-empty=false]').waitFor();
  await button(p.locator('.tm-ledger-scope'),'Chi phí chung').click();
  await p.locator('.tm-ledger[data-shared=true][data-empty=true]').waitFor();
  const writes=[];
  const track=r=>{
    if(!['GET','HEAD','OPTIONS'].includes(r.method()) && new URL(r.url()).pathname.startsWith('/v1/')) {
      writes.push(new URL(r.url()).pathname);
    }
  };
  // Give this page a private clipboard, never read or replace the host's.
  await p.evaluate(()=>{
    if(Object.hasOwn(navigator,'clipboard'))throw new Error('Unexpected clipboard override');
    const calls=[];
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{calls,
      writeText(text){
        calls.push(text);
        return new Promise((resolve,reject)=>{this.finish=ok=>ok?resolve():reject(new DOMException('Denied','NotAllowedError'));});
      },
    }});
  });
  p.on('request',track);
  try {
    await open();
    assert.equal(await panel.getByText('Mình muốn gặp người hỗ trợ',{exact:true}).count(),0);
    await topic('Soạn mô tả sự cố');
    await panel.getByText('Chưa có hỗ trợ trực tiếp. TripMate không gửi nội dung này.',{exact:true}).waitFor();
    const note=panel.getByLabel('Mô tả cần hỗ trợ');
    assert.equal(await note.inputValue(),'Mình cần hỗ trợ ở mục Chi phí trên TripMate. Mình nên kiểm tra bước nào tiếp theo?');
    assert.ok(!(await panel.innerText()).includes(secret));
    await note.fill('Bỏ phần này '+secret);
    await close();
    await open();
    await topic('Soạn mô tả sự cố');
    assert.ok(!(await note.inputValue()).includes(secret));
    const copies=()=>p.evaluate(()=>navigator.clipboard.calls);
    assert.deepEqual(await copies(),[]);
    const copy=button(panel,'Sao chép mô tả');
    await copy.scrollIntoViewIfNeeded();
    await shot(p,'dalat-help-note-'+width);
    const done=panel.getByText('Đã sao chép.',{exact:true});
    const manual=panel.getByText('Hãy sao chép thủ công phần đã chọn.',{exact:true});
    const initial=await note.inputValue();
    const edit='Cần tìm lại khoản đã lưu.';
    await copy.focus();
    await p.keyboard.press('Enter');
    assert(await copy.evaluate(t=>t===document.activeElement));
    assert(await copy.isDisabled());
    await p.keyboard.press('Enter');
    await note.fill(edit);
    await p.evaluate(()=>navigator.clipboard.finish(true));
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.deepEqual(await copies(),[initial]);
    assert(!await done.isVisible(),'Clipboard receipt describes an older message');
    await copy.click();
    await note.fill(edit+' Đã đổi.');
    await p.evaluate(()=>navigator.clipboard.finish(false));
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(!await manual.isVisible(),'Selection describes an older message');
    assert(await note.evaluate(t=>t===document.activeElement && t.selectionStart===t.selectionEnd));
    await note.fill(edit);
    await copy.click();
    await p.evaluate(()=>navigator.clipboard.finish(false));
    await manual.waitFor();
    assert.equal(await note.evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd)),edit);
    await note.fill('   ');
    assert(await copy.isDisabled());
    assert(!await manual.isVisible());
    await note.fill(edit);
    await copy.click();
    await p.evaluate(()=>navigator.clipboard.finish(true));
    await done.waitFor();
    assert.deepEqual(await copies(),[initial,edit,edit,edit]);
    await topic('Khoản vừa lưu ở đâu?');
    await shot(p,'dalat-help-expense-'+width);
    await button(panel,'Xem lần lưu gần nhất ở Chỉ mình tôi').click();
    await panel.waitFor({state:'hidden'});
    await p.locator('.tm-ledger[data-shared=false][data-empty=false]').waitFor();
    await p.locator('.tm-expense-row:focus').waitFor();
    assert.equal(await p.locator('.tm-expense-row:focus').getAttribute('data-expense-id'),id);
    assert.equal(new URL(p.url()).pathname,ledger.slice(3));
    assert.deepEqual(writes,[]);
  } finally {
    p.off('request',track);
    await p.evaluate(()=>{delete navigator.clipboard;});
  }
  await record({id:'C13',width,unchangedRoute:true,focusRestored:true,openedExactRow:true,
    noLiveChannel:true,filteredNote:true,copyOnlyOnRequest:true,copyDeniedSelectsText:true,staleReceiptHidden:true,
    emptyDisabled:true,keyboardFocus:true,repeatedCopyBlocked:true,dialogTabCycle:true,helpWrites:writes.length,askOnlyToggle:true});
}
