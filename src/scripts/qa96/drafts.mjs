import assert from 'node:assert/strict'
import {btn,see,textBox} from './finance.mjs'
const link=(p,name)=>p.getByRole('link',{name,exact:true}).first()
const day=86400000,now=Date.now()
const start=async p=>{
 await btn(p,'Tạo').click()
 await link(p,'Viết bài').click()
 await textBox(p,'Nội dung').waitFor()
}
const guide='Lối nhỏ qua hai cánh đồng',short='Cà phê lúc bình minh'
const writer='a[href="/guides/new"]'
async function expiry(lab,p,row){
 await p.clock.setFixedTime(new Date(now))
 await p.goto('/guides/new')
 await textBox(p,'Tên cẩm nang').fill(guide)
 await see(p,'tối đa 24 giờ')
 const readGuide=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('tripmate.tab.guide.v1'))?.expires)
 const limit=await readGuide()
 assert.equal(limit,now+day)
 const other=await p.context().newPage()
 await other.goto('/guides/new')
 assert.equal(await textBox(other,'Tên cẩm nang').inputValue(),'')
 await other.close()
 const before=async()=>textBox(p,'Tên cẩm nang').inputValue()
 for(const shift of [-1,1]){
  await p.clock.setFixedTime(new Date(limit+shift))
  await p.reload()
  assert.equal(await before(),shift<0?guide:'')
 }
 assert.equal(await readGuide(),undefined)
 await p.clock.setFixedTime(new Date(now))
 await p.goto('/community')
 await start(p)
 await textBox(p,'Nội dung').fill(short)
 await btn(p,'Lưu nháp').click()
 await btn(p,'Viết tiếp bản nháp').waitFor()
 const read=()=>p.evaluate(async()=>{
  const database=await new Promise((ok,fail)=>{
   const request=indexedDB.open('tripmate-posts')
   request.onsuccess=()=>ok(request.result)
   request.onerror=()=>fail(request.error)
  })
  try{
   const rows=await new Promise((ok,fail)=>{
    const r=database.transaction('drafts').objectStore('drafts').getAll()
    r.onsuccess=()=>ok(r.result)
    r.onerror=()=>fail(r.error)
   })
   return rows.filter(r=>r.post).map(r=>r.expires)
  }finally{database.close()}
 })
 assert.deepEqual(await read(),[now+7*day])
 for(const shift of [-1,1]){
  await p.clock.setFixedTime(new Date(now+7*day+shift))
  await p.reload()
  if(shift<0)await btn(p,'Viết tiếp bản nháp').click()
  else if(!new URL(p.url()).searchParams.has('create'))await start(p)
  assert.equal(await textBox(p,'Nội dung').inputValue(),shift<0?short:'')
 }
 row.expires={guide:24,post:168,offsets:[-1,1],left:await read()}
 assert.deepEqual(row.expires.left,[])
}
async function origin(p,row){
 await p.goto('/community')
 await start(p)
 await btn(p,'Lịch trình').click()
 const anchor=link(p,'Tạo cẩm nang mới')
 await anchor.scrollIntoViewIfNeeded()
 const stable=async()=>{
  await p.locator('dialog select').first().waitFor()
  return anchor.evaluate(async el=>{
   await document.fonts.ready
   await Promise.all(el.closest('dialog').getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))
   return el.getBoundingClientRect().y
  })
 }
 const y=await stable()
 await anchor.click()
 await btn(p,'Về Cộng đồng').click()
 await p.waitForURL('**/community?create=post')
 await anchor.waitFor()
 await p.waitForFunction(s=>document.activeElement?.matches(s),writer)
 row.origin=await stable()-y
 assert(Math.abs(row.origin)<=8)
 await p.goto('/guides/new?returnTo=https%3A%2F%2Fexample.invalid')
 await link(p,'Về Cộng đồng').click()
 await p.waitForURL('**/community')
 row.direct=true
}
export default async function main(lab,widths=[1536,390]){
 const rows=[]
 for(const width of widths){
  const p=await lab.open({width,height:width===390?844:699,mobile:width===390})
  const row={width}
  try{
   await lab.login(p,0)
   await origin(p,row)
   await expiry(lab,p,row)
   rows.push(row)
   await lab.save('drafts',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{row,active:await p.evaluate(()=>document.activeElement?.tagName),text:(await p.locator('body').innerText()).slice(-350)})
   throw e
  }finally{await p.context().close()}
 }
 return rows
}
