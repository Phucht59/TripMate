import assert from 'node:assert/strict'
import {clock,generate} from './fixture.mjs'
import {btn,sizes,textBox} from './finance.mjs'
import {inspectSlot} from '../../packages/api-contract/schemas.ts'
export default async function slots(lab,widths=[1536,390,320,768]){
 const rows=[]
 const date='2027-01-02'
 const old=time=>({date,time,dayIndex:null,revision:1,source:'OWNER'})
 const draft={date,time:'08:00'}
 for(const minutes of [undefined,30,60]){
  const visit=minutes&&{minutes}
  const start=inspectSlot([{...draft,visit}],draft)
  assert.equal(start.overlaps[0].minutes,minutes??60)
  assert.equal(inspectSlot([{...draft,visit}],{...draft,time:minutes===30?'08:30':'09:00'}).overlaps.length,0)
 }
 for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
  const trip=await generate(lab,lab.run+width+'slots',{first:{title:'Vé 8 giờ',previousSlot:old(null),timeLocked:true},
   second:{previousSlot:old('09:05')},extra:[{id:'later',title:'Chợ',placeId:null,sharedNote:'',date,dayIndex:null,time:null,previousSlot:old('11:10')}]})
  const p=await lab.open({width,height,mobile:width<900,clock})
  try{
   await lab.login(p,0)
   await p.goto(trip.url)
   const labels=[]
   for(const [name,label,detail] of [['Vé 8 giờ','Mới xếp giờ','Đã xếp giờ 08:00'],['Cà phê Tùng','Trước đó 09:05','09:05 → 09:15'],['Chợ','Đã bỏ giờ 11:10','Đã bỏ giờ 11:10']]){
    const card=p.locator('button.tm-plan-row').filter({hasText:name}).first()
    await card.waitFor()
    const text=await card.innerText(),aria=await card.ariaSnapshot()
    for(const actual of [text,aria.split('\n')[0]]){
     assert(actual.includes(label),actual)
     assert(!/Giờ cũ|Giờ mới|Chưa xếp giờ/.test(actual))
    }
    labels.push(text)
    await card.click()
    const full=p.locator('.tm-slot-change:not(.tm-slot-short)').last()
    await full.waitFor()
    assert((await full.innerText()).includes(detail),await full.innerText())
    await btn(p,/^Đóng chi tiết$|^Đóng$/).click()
    await full.waitFor({state:'hidden'})
   }
   await lab.shot(p,'labels-'+width)
   await btn(p,/Chi tiết 09:15/).click()
   await textBox(p,'Giờ bắt đầu').fill('08:00')
   const field=textBox(p,'Giờ bắt đầu')
   const conflict=p.locator('form').filter({has:field})
   await btn(p,'Vẫn lưu lịch trùng').waitFor()
   const prompt=await conflict.innerText()
   assert.match(prompt,/Trùng giờ · 60 phút/)
   const next=btn(conflict,/09:00.*Không di chuyển/)
   await next.click()
   assert.equal(await field.inputValue(),'09:00')
   await btn(p,'Lưu thay đổi').click()
   await field.waitFor({state:'hidden'})
   const result=await trip.read()
   const ticket=result.activities.find(s=>s.title==='Vé 8 giờ')
   assert.equal(ticket.time,'08:00')
   assert(ticket.timeLocked)
   assert.equal(result.activities.find(s=>s.title==='Cà phê Tùng').time,'09:00')
   rows.push({width,labels,locked:true,overlap:60,adjusted:'09:00'})
   await lab.save('slots',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{width,text:(await p.locator('body').innerText()).slice(-510),buttons:(await p.getByRole('button').allTextContents()).slice(-16)})
   throw e
  }finally{await p.context().close()}
 }
 return rows.length
}
