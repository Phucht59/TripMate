import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {btn} from '../qa96/finance.mjs'
import {openOptimize,close} from '../qa96/travel.mjs'
import {create,drive,send} from './e41.mjs'
const stamp=h=>'2027-01-01T'+h+':00+07:00'
const shape=plan=>plan.activities.map(({id,title,time,date,placeId,timeLocked,arrival})=>[id,title,time,date,placeId,!!timeLocked,arrival])
async function waitChange(p,action,trigger){
 const [r]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/apply')&&r.request().postDataJSON().action===action),trigger()])
 return r.status()
}
export default async function races(lab){
 const api=await client(lab,0)
 const places=await Promise.all(['vn-thuy-ta','da-lat','vn-ca-phe-tung'].map(id=>api('/v1/places/'+id)))
 const report=[]
 const log=async entry=>{report.push(entry);await lab.save('route-races',report)}
 const a=await lab.open({width:390,height:844,mobile:true,clock:stamp('14:59'),tz:'America/New_York'})
 const b=await lab.open({clock:stamp('07:10')})
 try{
  await Promise.all([lab.login(a,0),lab.login(b,0)])
  await drive(a,places);await drive(b,places)
  for(const task of ['expire','conflict','undo','expiredUndo','laterEdit']){
   lab.visitTime(stamp('07:15'))
   const t=await create(lab,'race'+task,{},'2027-01-02')
   const before=await t.read()
   await Promise.all([a.goto(t.url),b.goto(t.url)])
   const d=await openOptimize(a)
   const apply=btn(d,'Áp dụng lịch')
   await apply.waitFor()
   await btn(b,/Chi tiết 10:30/).waitFor()
   const lock=async (time='10:30')=>waitChange(b,'set-time-lock',()=>btn(b,new RegExp('Khóa giờ cho cả nhóm.*'+time)).click())
   if(task==='expire'||task==='conflict'){
    if(task==='expire')lab.visitTime(stamp('08:00'))
    else assert.equal(await lock(),200)
    const current=await t.read()
    const sent=await apply.isVisible()?await waitChange(a,'reorder-day',()=>apply.click()):null
    if(sent!==null)assert.equal(sent,409)
    assert.deepEqual(await t.read(),current)
    await d.getByRole('alert').first().waitFor()
    await lab.shot(a,'stale-'+task)
    await log({task,sent,revision:current.revision,preserved:true,canResend:await apply.isVisible() && await apply.isEnabled()})
    await close(d)
    await a.reload()
    await btn(a,/Chi tiết 10:30/).waitFor()
    continue
   }
   const statuses=[]
   const capture=r=>{if(r.url().endsWith('/apply'))statuses.push(r.status())}
   a.on('response',capture)
   await apply.dblclick()
   await d.waitFor({state:'hidden'})
   a.off('response',capture)
   assert.deepEqual(statuses,[200])
   const next=await t.read()
   assert.equal(next.revision,2)
   assert.deepEqual(next.activities.map(x=>x.id),t.edit('check').stopIds)
   await b.reload()
   await btn(b,/Chi tiết 10:30 Cà phê chiều/).waitFor()
   await a.reload()
   await btn(a,/Chi tiết 10:30 Cà phê chiều/).waitFor()
   const days=a.locator('.tm-plan-day-list button')
   await days.nth(1).click()
   await days.first().click()
   await btn(a,/Chi tiết 10:30 Cà phê chiều/).waitFor()
   if(task==='laterEdit'){
    assert.equal(await lock('21:00'),200)
    const third=await t.read()
    const retry=await send(lab,0,t.apply,{action:'undo-order',operationId:lab.hash(task).slice(0,20),baseRevision:3})
    assert.equal(retry.status,409)
    assert.deepEqual(await t.read(),third)
    await log({task,statuses,undo:retry.status,preserved:true})
   }else{
    const button=btn(a,'Hoàn tác sắp xếp')
    if(!await button.isVisible())await btn(a,'Điều chỉnh ngày').click()
    if(task==='expiredUndo')lab.visitTime(stamp('11:00'))
    const undone=await waitChange(a,'undo-order',()=>button.click())
    if(task==='expiredUndo'){
     assert.equal(undone,409)
     assert.deepEqual(await t.read(),next)
    }else{
     assert.equal(undone,200)
     assert.deepEqual(shape(await t.read()),shape(before))
     await b.reload()
     await btn(b,/Chi tiết 10:30 Hồ Xuân Hương/).waitFor()
    }
    await log({task,statuses,undo:undone,preserved:true})
   }
  }
  assert.ok(report.every(r=>!r.canResend),'An obsolete preview still offers Apply')
 }catch(e){await lab.shot(a,'race-a');await lab.shot(b,'race-b');throw e}
 finally{await a.context().close();await b.context().close()}
}
