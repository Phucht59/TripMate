import assert from 'node:assert/strict'
import {create} from './e41.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {client} from '../qa96/client.mjs'
import {pick} from '../qa96/today.mjs'
import {settle} from '../qa96/layers.mjs'
const clock='2027-01-01T15:27:00+07:00'
export default async function live(lab){
 const rows=[]
 lab.visitTime(clock)
 const peer=await client(lab,1)
 for(const [width,height] of [[390,844],[1536,699]]){
  const f=await create(lab,'day'+width)
  await lab.db.doc('beta2Accounts/'+f.users[0]+'/trips/'+f.id).create({id:f.id,fromDay:f.trip.startDate,throughDay:f.trip.endDate})
  const p=await lab.open({width,height,mobile:width<1024,clock})
  const r={width,hours:[]}
  rows.push(r)
  try{
   await lab.login(p,0)
   await p.goto('/today')
   await pick(p,f)
   const plan=p.locator('[data-stop=next]')
   await see(plan,'Cà phê chiều')
   const when=p.locator('details.tm-when').first()
   await when.locator('summary').click()
   const inp=when.getByPlaceholder('15').first()
   for(const value of ['35','00','-5','999','300']){
    await inp.fill(value)
    r.hours.push(await when.innerText())
   }
   await lab.shot(p,'leave-'+width)
   await when.locator('summary').click()
   const rain=p.locator('details').filter({has:p.locator('summary').filter({hasText:'Nếu trời mưa'})}).last()
   await rain.locator('summary').first().click()
   await see(rain,'Bình chọn nhóm')
   await settle(p)
   r.rain=await rain.innerText()
   await lab.shot(p,'rain-day-'+width)
   await btn(p,/^Bỏ qua · Cà phê chiều/).click()
   await see(plan,'Hồ buổi tối')
   await p.reload()
   const undo=btn(p,/Hoàn tác bỏ qua · Cà phê chiều/)
   await undo.waitFor()
   const other=await peer(f.path+'/private')
   assert(!JSON.stringify(other).includes(f.ids[2]))
   const list=await peer(f.path)
   r.times=list.activities.map(a=>a.time)
   await undo.click()
   await see(plan,'Cà phê chiều')
   r.undo=true
   await p.goto(f.url)
   const tool=p.locator('summary[aria-label="Công cụ chuyến đi"]')
   const prep=btn(p,/^Chuẩn bị · Hành lý/)
   if(!await prep.isVisible())await tool.click()
   await prep.click()
   const d=p.getByRole('dialog')
   await btn(d,'Thêm mục riêng').click()
   await d.locator('[name=kind]').selectOption('pack')
   await d.locator('[name=title]').fill('Dây sạc')
   await d.locator('[name=days]').fill('0')
   await btn(d,'Lưu riêng').click()
   await see(d,'Dây sạc')
   await p.goto('/today')
   await btn(p,/^Chuẩn bị · Hành lý.*Cần xem 1/).click()
   await d.getByRole('checkbox',{name:/Dây sạc/}).click()
   await see(d,'Đã xong')
   await p.reload()
   const notice=btn(p,/^Chuẩn bị · Hành lý/)
   await notice.waitFor()
   r.after=await notice.getAttribute('aria-label')
   assert(!r.after.includes('Cần xem'))
   await lab.save('live',rows)
  }catch(e){await lab.shot(p,'live-fail-'+width);await lab.save('live',rows);throw e}
  finally{await p.context().close()}
 }
 for(const r of rows){
  assert.deepEqual(r.times,['08:00','10:30','19:00','21:00'])
  for(const [i,s] of ['18:25','19:00','720','720','14:00'].entries())assert(r.hours[i].includes(s))
  assert.match(r.rain,/Chưa có dự báo/)
  assert.match(r.rain,/Ý tưởng/)
  assert(r.undo)
 }
}
