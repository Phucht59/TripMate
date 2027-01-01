// Assert consistency on writes with unchanged spend, and recovery when an
// independent writer invalidates a cursor inside the report dialog.
import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {generate} from '../qa96/fixture.mjs'
import {btn} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
import {enter,current,row} from './expense-flow.mjs'
export default async function pages(lab){
 const api=await client(lab,0)
 const out={deposits:[],pages:[]}
 const save=()=>lab.save('report-pages',out)
 const operation=s=>lab.hash('page-'+lab.run+s).slice(0,20)
 const t=await generate(lab,'deposit-page')
 const path='/v1/trips/'+t.id
 const financial=path+'/finance/expenses'
 const shared=path+'/expenses?visibility=shared&snapshot=1'
 const seen=await api(shared)
 let version=seen.ledger.plan.version
 const lines=[{uid:t.users[0],minorAmount:50000}]
 const post={kind:'purchase',deposit:true,originalAmount:50000,category:'Lưu trú',currency:'VND',
   note:'Cọc phòng',operationId:operation('held'),allocation:{paid:lines,method:'exact',weights:lines}}
 const held=await api(financial,post)
 const verify=async (kind,n)=>{
  const after=await api(shared+'&known='+version)
  const r={kind,count:after.items.length,changed:after.ledger.plan.version!==version,actual:after.ledger.actual}
  out.deposits.push(r)
  await save()
  assert(r.changed&&!after.unchanged)
  assert.equal(r.count,n)
  assert(after.items.some(i=>i.deposit===kind))
  assert.deepEqual(r.actual,seen.ledger.actual)
  assert.deepEqual(after.ledger.plan.totals,seen.ledger.plan.totals)
  version=after.ledger.plan.version
  assert.equal((await api(shared+'&known='+version)).unchanged,true)
 }
 await verify('held',1)
 const refund={kind:'refund',sourceId:held.id,expected:held.id,minorAmount:50000,note:'Trả cọc',operationId:operation('refund')}
 await api(financial,refund)
 await verify('returned',2)
 await api(financial,refund)
 assert.equal((await api(shared+'&known='+version)).unchanged,true)
 for(const width of [390,1536]){
  const trip=await generate(lab,'spend-page-'+width)
  const entries='/v1/trips/'+trip.id+'/expenses'
  const write=i=>api(entries,{operationId:operation(width+'-'+i),baseRevision:1,originalAmount:1000+i,
   currency:'VND',category:'Ăn uống',note:'Chi '+i,visibility:'private',splitWith:[],independentPrivate:true,separatePayment:true})
  for(let i=0;i<21;i++)await write(i)
  const browser=await lab.open(width===390?{width,height:844,mobile:true}:{})
  const r={width}
  out.pages.push(r)
  try{
   await lab.login(browser,0)
   await enter(browser,trip)
   await row(browser).nth(19).waitFor()
   const open=btn(browser,'Xem báo cáo chi phí')
   const report=browser.locator('.tm-cost-report')
   const byDay=btn(report,'Ngày ghi sổ')
   const more=btn(report,'Tải thêm khoản chi')
   await open.click()
   await byDay.click()
   await more.waitFor()
   const original=(await api(entries+'?visibility=private&snapshot=1')).ledger.plan.version
   await write(21)
   const page=browser.waitForResponse(response=>{
    const u=new URL(response.url())
    return u.pathname===entries&&u.searchParams.has('cursor')
   })
   await more.click()
   const response=await page
   r.pageStatus=response.status()
   assert.equal(r.pageStatus,200)
   r.changed=(await response.json()).ledger.plan.version!==original
   assert.equal(r.changed,true)
   await report.getByRole('alert').waitFor()
   r.mixed=await report.locator('dd').count()
   assert.equal(r.mixed,0)
   await lab.shot(browser,'stale-cursor-'+width)
   await btn(report,'Tải lại').click()
   await report.waitFor({state:'hidden'})
   await row(browser).nth(19).waitFor()
   await open.click()
   await byDay.click()
   await more.click()
   await more.waitFor({state:'hidden'})
   await settle(browser)
   r.error=await report.getByRole('alert').count()
   assert.equal(r.error,0)
   r.report=await report.locator('dd').evaluateAll(dds=>dds.map(d=>Number(d.textContent.replace(/\D/g,''))))
   await browser.keyboard.press('Escape')
   await report.waitFor({state:'hidden'})
   r.actual=(await current(browser)).total
   r.rows=await row(browser).count()
   assert.equal(r.actual,22231)
   assert.equal(r.report.reduce((a,b)=>a+b,0),r.actual)
   assert.equal(r.rows,22)
   r.ok=true
  }catch(e){
   await lab.shot(browser,'report-pages-fail-'+width)
   throw e
  }finally{await save();await browser.context().close()}
 }
}
