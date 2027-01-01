import assert from 'node:assert/strict'
import {create} from './e41.mjs'
import {btn} from '../qa96/finance.mjs'
const clock='2027-01-01T14:59:00+07:00'
const evening=(p,time)=>p.locator('.tm-plan-step .tm-plan-row').filter({hasText:'Cà phê chiều'}).locator('time').filter({hasText:time})
const state=p=>p.locator('.tm-plan-step .tm-plan-row').evaluateAll(rows=>rows.map(e=>[e.querySelector('time')?.innerText,e.querySelector('.tm-slot-short')?.innerText]))
const shape=t=>t.activities.map(s=>[s.id,s.time,s.title,s.placeId,!!s.timeLocked])
export default async function run(lab){
 const log=[]
 lab.visitTime(clock)
 for(const [width,height,shift] of [[1536,699,false],[390,844,true]]){
  const t=await create(lab,'evening'+width)
  const start=await t.read()
  const a=await lab.open({width,height,mobile:width<1000,clock}),b=await lab.open({width:390,height:844,mobile:true,clock})
  const row={width,shift}
  log.push(row)
  try{
   for(const [p,i] of [[a,0],[b,1]]){
    await lab.login(p,i)
    await p.goto(t.url)
    await evening(p,'19:00').waitFor()
   }
   const d=a.getByRole('dialog')
   const tools=btn(a,'Điều chỉnh ngày')
   if(await tools.getAttribute('aria-expanded')!=='true')await tools.click()
   await btn(a,'Báo trễ giờ').click()
   const selector=d.locator('[name=delayFrom]')
   const late=d.locator('[name=lateMinutes]'),travel=d.locator('[name=delayTravel]')
   const submit=btn(d,/Xác nhận dời giờ/)
   await selector.selectOption(t.ids[2])
   await travel.fill('15')
   for(const n of ['0','999','240']){
    await late.fill(n)
    assert(await submit.isDisabled(),n+' cannot apply')
   }
   await late.fill('45')
   row.options=[await btn(d,'Tận dụng giờ trống').innerText(),await btn(d,'Dời cả phần sau').innerText()]
   if(shift)await btn(d,'Dời cả phần sau').click()
   row.preview=await d.locator('ol li').allInnerTexts()
   await lab.save('evening',log)
   assert(row.preview.join(' ').includes('19:45'))
   assert(row.preview.at(-1).includes(shift?'21:45':'21:00'))
   await submit.click()
   await d.waitFor({state:'hidden'})
   const updated=await t.read()
   assert.deepEqual(updated.activities.map(o=>o.time),['08:00','10:30','19:45',shift?'21:45':'21:00'])
   await evening(b,'19:45').waitFor()
   row.changed=await state(b)
   await lab.shot(b,'changed-'+width)
   const undo=btn(a,'Hoàn tác sắp xếp')
   if(!await undo.isVisible())await tools.click()
   await undo.click()
   for(const p of [a,b])await evening(p,'19:00').waitFor()
   assert.deepEqual(shape(await t.read()),shape(start))
   row.restored=await state(b)
   assert.deepEqual(row.restored.map(r=>r[0]),['08:00','10:30','19:00','21:00'])
   await lab.shot(b,'restored-'+width)
   await b.reload()
   await evening(b,'19:00').waitFor()
   assert.deepEqual(await state(b),row.restored)
   row.ok=true
  }catch(e){
   row.dialog=(await a.locator('main, [role=dialog]').allInnerTexts()).join(' ').slice(-720)
   row.peer=(await b.locator('main').allInnerTexts()).join(' ').slice(-620)
   await lab.shot(b,'evening-peer');await lab.shot(a,'evening-error');throw e
  }finally{await lab.save('evening',log);await a.context().close();await b.context().close()}
 }
}
