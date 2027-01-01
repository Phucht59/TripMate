import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {btn} from '../qa96/finance.mjs'
import {add,amount,current,database,enter,logEvents,report,row,save,sheet} from './expense-flow.mjs'
export default async function conflict(lab,linked){
 const t=linked??await generate(lab,'e29')
 const mobile={width:390,height:844,mobile:true}
 const a=await lab.open(linked?mobile:{}),b=await lab.open(linked?{}:mobile)
 const result={a:[],b:[]}
 const begin=Date.now()
 try{
  await Promise.all([lab.login(a,0),lab.login(b,0)])
  logEvents(a,lab,result.a,begin);logEvents(b,lab,result.b,begin)
  await enter(a,t)
  await add(a,77)
  await enter(b,t)
  for(const p of [a,b]){
   await row(p).locator('.tm-expense-row-menu summary').click()
   await p.getByText('Sửa',{exact:true}).filter({visible:true}).first().click()
   assert.equal(await amount(p).inputValue(),'77.000')
   await amount(p).fill(p===a?'78000':'79000')
  }
  await save(a).click()
  await sheet(a).waitFor({state:'hidden'})
  result.stored=await database(t)
  assert.equal(result.stored.total,78000)
  await save(b).click()
  const latest=btn(sheet(b),/Bản vừa lưu/)
  await latest.waitFor()
  assert(await btn(sheet(b),'Cập nhật bản nháp').isDisabled())
  assert.match(await latest.innerText(),/78[., ]?000/)
  assert.match(await btn(sheet(b),/Bản của bạn/).innerText(),/79[., ]?000/)
  await lab.shot(b,'E29-conflict')
  await latest.click()
  const start=Date.now()
  await btn(sheet(b),'Cập nhật bản nháp').click()
  result.draft=await amount(b).inputValue()
  await btn(sheet(b),'Đóng').click()
  await sheet(b).waitFor({state:'hidden'})
  result.first=await current(b)
  result.converged=await b.locator('.tm-ledger>strong').filter({hasText:/78[., ]?000/}).first().waitFor().then(()=>Date.now()-start,()=>null)
  result.actual=await current(b)
  result.verified=await database(t)
  await lab.shot(b,'E29-closed')
  result.report=await report(lab,b,'E29',78000)
  assert.equal(result.draft,'78.000')
  assert.equal(result.verified.total,78000)
  assert.deepEqual(result.verified.rows,[78000])
  assert.equal(result.verified.shared,0)
  assert.equal(result.actual.total,78000)
  assert.match(result.actual.rows[0],/78[., ]?000/)
  assert.ok(result.report.valid)
  assert.equal(result.report.active[1],true)
  await b.reload()
  await b.getByText('Đã chi chung',{exact:true}).waitFor()
  assert.equal(await row(b).count(),0)
  await btn(b,'Chỉ mình tôi').click()
  await row(b).first().waitFor()
  assert.equal((await current(b)).total,78000)
  if(linked){
   const limits=b.locator('.tm-limits')
   await limits.locator('summary').click()
   await btn(limits,/Đặt hạn mức.*Ăn uống/).click()
   const form=b.locator('.tm-limit-dialog')
   await form.locator('[name=amount]').fill('80.000')
   for(const threshold of ['0','101','80']){
    await form.locator('[name=threshold]').fill(threshold)
    assert.equal(await btn(form,'Lưu hạn mức').isEnabled(),threshold==='80')
   }
   await btn(form,'Lưu hạn mức').click()
   await limits.locator('summary').filter({hasText:'Cảnh báo'}).waitFor()
   if(!await limits.evaluate(el=>el.open))await limits.locator('summary').click()
   await limits.getByText(/Đã chạm ngưỡng 80%/).waitFor()
   await lab.shot(b,'E31-alert')
   await btn(b,'Lưu trú').click()
   await btn(b,'Xem mọi danh mục').click()
   await row(b).first().waitFor()
   result.limit=true
  }
 }catch(err){
  await Promise.all([lab.shot(a,'E29-stateA'),lab.shot(b,'E29-stateB')]);throw err
 }finally{
  await lab.save('E29',result)
  await a.context().close();await b.context().close()
 }
}
