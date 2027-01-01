import assert from 'node:assert/strict'
import {clock} from '../qa96/fixture.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
async function copyHelp(p,r){
 await btn(p,'Cần giúp?').click()
 const panel=p.locator('.tm-help-panel')
 await panel.getByText('Soạn mô tả sự cố',{exact:true}).click()
 await see(panel,'Chưa có hỗ trợ trực tiếp')
 const note=panel.getByRole('textbox')
 r.note=await note.inputValue()
 await note.fill(r.note+' QA-local')
 await btn(panel,'Sao chép mô tả').click()
 await see(panel,'Đã sao chép.')
 assert.equal(await p.evaluate(()=>window.testLocalCopy),r.note+' QA-local')
 await p.keyboard.press('Escape')
 await panel.waitFor({state:'hidden'})
}
export default async function language(lab){
 const results=[]
 for(const [width,height] of [[320,700],[390,844],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<900,clock})
  const q=await p.context().newPage()
  q.setDefaultTimeout(9000)
  const r={width}
  results.push(r)
  try{
   await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.testLocalCopy=text}}}))
   await lab.login(p,0)
   await p.goto('/settings?warning=qa-secret')
   const menu=p.locator('select').filter({has:p.locator('option[value=en]')}).first()
   await menu.waitFor()
   await copyHelp(p,r)
   await lab.shot(p,'prefs-'+width)
   await q.goto('/settings/notifications')
   await q.locator('main').first().waitFor()
   const state=async()=>q.evaluate(()=>({title:document.title,lang:document.documentElement.lang,heading:document.querySelector('main h1')?.textContent}))
   await settle(q)
   r.start=await state()
   await menu.selectOption('en')
   await p.locator('html[lang=en]').waitFor()
   await q.waitForFunction(()=>document.documentElement.lang==='en',null,{timeout:2500}).catch(()=>{})
   await settle(q)
   r.other=await state()
   await q.reload()
   await q.locator('html[lang=en]').waitFor()
   await q.locator('main').first().waitFor()
   await settle(q)
   r.reload=await state()
   await lab.shot(q,'notifications-en-'+width)
   await menu.selectOption('vi')
   await q.waitForFunction(()=>document.documentElement.lang==='vi',null,{timeout:1800}).catch(()=>{})
   await settle(q)
   r.back=await state()
   await p.goto('/profile')
   await p.locator('summary[aria-label="Quản lý hồ sơ"]').click()
   r.menu=await p.locator('details[open]').filter({has:p.locator('summary[aria-label="Quản lý hồ sơ"]')}).innerText()
   const privacy=p.locator('details[open] a[href="/settings/privacy"]')
   r.direct=await privacy.isVisible()
   await lab.shot(p,'privacy-'+width)
   if(r.direct)await privacy.click()
   else {await p.locator('details[open] a[href="/settings"]').click();await p.locator('main a[href="/settings/privacy"]').first().click()}
   await p.waitForURL('**/settings/privacy')
   await settle(p)
   r.privacy=(await p.locator('main').innerText()).slice(0,550)
   await lab.save('settings',results)
  }catch(e){await lab.shot(p,'prefs-fail-'+width);await lab.save('settings',results);throw e}
  finally{await p.context().close()}
 }
 for(const r of results){
  assert.match(r.note,/Cài đặt/);assert.match(r.note,/Bước/)
  assert(!r.note.includes('qa-secret'))
  assert.equal(r.other.lang,'en')
  for(const a of [r.other,r.reload])assert.equal(a.title,'Notification settings · TripMate')
  assert.equal(r.back.lang,'vi')
  assert.match(r.menu,/Bài riêng/)
  assert(r.direct)
 }
}
