import assert from 'node:assert/strict'
import {client} from './client.mjs'
import {clock} from './fixture.mjs'
import {rangeTrip} from './merge.mjs'
import {btn,textBox,sizes,see} from './finance.mjs'
const title=p=>textBox(p,'Hoạt động')
const time=p=>textBox(p,'Giờ bắt đầu')
const exit=p=>btn(p,/^Đóng chi tiết$|^Đóng$/)
const second=p=>btn(p,/Ngày 2 ·/)
const tab=p=>p.getByRole('dialog',{name:'Bỏ thay đổi chưa lưu?'})
const statement='Ăn sáng lúc 8h ở Bánh căn Nhà Chung'
const long=statement+', cùng nhóm bạn, nhớ lấy thêm bánh và mua quà ở tiệm đối diện.'
async function review(p,discard){
 const prompt=tab(p)
 await btn(prompt,discard?'Bỏ thay đổi':'Tiếp tục sửa').click()
 await prompt.waitFor({state:'hidden'})
}
async function enter(p,f){
 const l=p.locator('main a[href^="'+f.url+'"]').first()
 await l.click()
 await second(p).waitFor()
}
async function user(p,lab,width,row){
 const f=await rangeTrip(lab,lab.run+width+'exit',{trip:{title:'Hành trình '+width}})
 await lab.login(p,0)
 await enter(p,f)
 const tools=btn(p,'Điều chỉnh ngày')
 await tools.focus()
 await p.keyboard.press('Enter')
 const late=btn(p,'Báo trễ giờ')
 await late.waitFor()
 const actions=p.locator('main button:visible')
 row.names=await actions.evaluateAll(es=>es.map(e=>[e.innerText.trim(),e.ariaLabel]).filter(([text,label])=>text&&label))
 const plain=s=>s.replace(/[·\s]+/g,' ').trim()
 for(const [visible,read] of row.names)assert(plain(read).includes(plain(visible)),visible)
 await tools.click()
 await second(p).click()
 const next=btn(p,'Gợi ý khác')
 const suggestion=p.locator('.tm-start-saved').first()
 await next.waitFor()
 row.day2names=await actions.evaluateAll(es=>es.map(e=>[e.innerText.trim(),e.ariaLabel]).filter(([text,label])=>text&&label))
 for(const [visible,read] of row.day2names)assert(plain(read).includes(plain(visible)),visible)
 row.accessible=await next.ariaSnapshot()
 assert.match(row.accessible,/Gợi ý khác/)
 assert.equal((await next.innerText()).trim(),'Gợi ý khác')
 const original=await suggestion.getAttribute('aria-label')
 await next.focus()
 await p.keyboard.press('Enter')
 await p.waitForFunction(name=>document.querySelector('.tm-start-saved')?.getAttribute('aria-label')!==name,original)
 row.suggestion=[original,await suggestion.getAttribute('aria-label')]
 await lab.shot(p,'names-'+width)
 const add=btn(p,'Thêm hoạt động')
 await add.click()
 await exit(p).click()
 await title(p).waitFor({state:'hidden'})
 assert.equal(await tab(p).count(),0)
 await add.click()
 row.presets=[]
 for(const caption of [statement,'Ăn sáng khi nào cả nhóm dậy']){
  await title(p).fill(caption)
  await btn(p,'Chọn nhanh giờ').click()
  row.presets.push(await p.locator('.tm-time-choices button').allInnerTexts())
  assert(row.presets.at(-1).includes('08:00'))
  assert.equal(await btn(p,'Chưa chốt giờ').getAttribute('aria-pressed'),'true')
  assert.equal(await time(p).inputValue(),'')
  await btn(p,'Xong').click()
 }
 await title(p).fill(long)
 await btn(p,'Chọn nhanh giờ').click()
 await btn(p,'08:00').click()
 assert.equal(await time(p).inputValue(),'08:00')
 const retained=async()=>{
  assert.equal(await title(p).inputValue(),long)
  assert.equal(await time(p).inputValue(),'08:00')
 }
 await exit(p).click()
 await review(p,false)
 await retained()
 await title(p).focus()
 await p.keyboard.press('Escape')
 await review(p,false)
 await retained()
 if(width<1200)await p.touchscreen.tap(5,6)
 else await p.mouse.click(10,230)
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 if(await tab(p).isVisible())await review(p,false)
 await retained()
 await lab.shot(p,'retained-'+width)
 row.exit=['clean','close','escape','outside']
 await p.goBack()
 if(await tab(p).isVisible())await review(p,false)
 else if(new URL(p.url()).pathname==='/trips'){
  await enter(p,f)
 }
 await retained()
 row.exit.push('back')
 await exit(p).click()
 await review(p,true)
 await add.click()
 assert.equal(await title(p).inputValue(),'')
 assert.equal(await time(p).inputValue(),'')
 await exit(p).click()
 assert.equal((await f.read()).revision,1)
 row.discard=true
 const stop=btn(p,/Ngày 1 ·/)
 await stop.click()
 await btn(p,/Chi tiết 09:15/).click()
 await btn(p,'Chọn nhanh giờ').click()
 row.busy=await p.locator('.tm-time-choices button').allInnerTexts()
 assert(row.busy.includes('12:00')&&!row.busy.includes('08:00'))
 await btn(p,'Xong').click()
 await time(p).fill('08:00')
 await btn(p,'Vẫn lưu lịch trùng').waitFor()
 await see(p,/60 phút/)
 row.conflict=(await p.locator('form').filter({has:time(p)}).innerText()).slice(0,390)
 await time(p).fill('09:00')
 await btn(p,'Lưu thay đổi').waitFor()
 assert.equal(await btn(p,'Vẫn lưu lịch trùng').count(),0)
 await exit(p).click()
 await review(p,true)
 assert.equal((await f.read()).revision,1)
}
export default async function check(lab,widths=[1536,390,320,768]){
 const owner=await client(lab,0)
 for(const id of ['vn-thuy-ta','vn-thanh-thuy'])await owner('/v1/saved/place/'+id,{enabled:true},'PUT')
 const rows=[]
 for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
  const p=await lab.open({width,height,mobile:width<900,clock})
  const row={width}
  try{
   await user(p,lab,width,row)
   rows.push(row)
   await lab.save('edits',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{row,url:new URL(p.url()).pathname,text:(await p.locator('body').innerText()).slice(-550),active:await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,130))})
   throw e
  }finally{await p.context().close()}
 }
 return rows.map(r=>r.width)
}
