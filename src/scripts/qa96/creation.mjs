import assert from 'node:assert/strict'
import {client} from './client.mjs'
import {btn,see} from './finance.mjs'
import {clock} from './fixture.mjs'
import {settle} from './layers.mjs'
const name='Nhật ký đầu năm'
export async function verify(lab){
 const owner=await client(lab,0)
 await owner('/v1/saved/place/da-lat',{enabled:true},'PUT')
 const results=[]
 for(const [width,height,decision] of [[1536,699,'idea'],[390,844,'change'],[768,1024,'confirm'],[320,700,'unknown']]){
  const p=await lab.open({width,height,mobile:width<1000,clock})
  const writes=[]
  const phrase=p.getByRole('textbox',{name:'Số người và ngân sách'})
  const dest=p.locator('[name=destination]')
  const title=p.locator('[name=title]')
  const create=btn(p,'Tạo chuyến đi')
  const review=p.locator('.tm-city-review')
  const reopen=async()=>p.locator('details.tm-companion-budget>summary').click()
  try{
   await lab.login(p,0)
   await p.goto('/trips/new')
   p.on('request',r=>{if(['POST','PUT','PATCH'].includes(r.method())&&r.url().includes('/v1/trips'))writes.push(new URL(r.url()).pathname)})
   const plan='Cuối tuần này 2 người đi Đà Lạt 2 ngày 1 đêm, 1,5 triệu mỗi người'
   await phrase.fill(plan)
   await see(p,'3.000.000')
   assert.equal(await phrase.inputValue(),plan)
   await lab.shot(p,'sentence-'+width)
   await phrase.fill('4 người, 1,5 triệu, Đà Lạt')
   for(const [label,n] of [['Mỗi người','6.000.000'],['Cả nhóm','1.500.000'],['Mỗi người','6.000.000']]){
    await btn(p,label).click()
    await see(p,n)
    assert.equal(await dest.inputValue(),'')
   }
   await btn(p,'Điền điểm đến').click()
   assert.equal(await title.inputValue(),'Đà Lạt')
   if(decision!=='confirm'){
    await p.locator('.tm-voyage-settings>summary').click()
    await title.fill(name)
   }
   await reopen()
   await phrase.fill('3 người, 2 triệu mỗi người, Hội An')
   const replace=btn(p,'Đổi từ Đà Lạt sang Hội An')
   await replace.waitFor()
   assert.equal(await dest.inputValue(),'Đà Lạt')
   await lab.shot(p,'replace-city-'+width)
   await replace.click()
   assert.equal(await dest.inputValue(),'Hội An')
   assert.equal(await title.inputValue(),decision==='confirm'?'Hội An':name)
   await btn(p,'Từ Đã lưu').click()
   await btn(p,'Hồ Xuân Hương').click()
   await btn(p,'Trong ngày').click()
   await btn(p,'Xếp thử theo ngày').click()
   await review.waitFor()
   assert(await create.isDisabled())
   await dest.evaluate(el=>el.form.requestSubmit())
   assert.equal(writes.length,0)
   await review.scrollIntoViewIfNeeded()
   await settle(p)
   await lab.shot(p,'review-'+width)
   const before=await review.innerText()
   const check=review.getByRole('checkbox')
   await check.check()
   assert(await create.isEnabled())
   await btn(p,'Cuối tuần này').click()
   assert(!await review.count())
   await btn(p,'Trong ngày').click()
   await review.waitFor()
   assert(await create.isDisabled())
   if(decision==='idea')await btn(p,'Đưa vào ý tưởng').click()
   else if(decision==='change')await btn(p,'Đổi thành Đà Lạt').click()
   else if(decision==='unknown')await dest.fill('Thung lũng chưa định danh')
   else await check.check()
   assert(await create.isEnabled())
   const city=await dest.inputValue()
   const chosenDate=await p.locator('[name=startDate]').inputValue()
   assert.equal(chosenDate,'2027-01-02')
   const storedTitle=await title.inputValue()
   assert.equal(storedTitle,decision==='confirm'?'Hội An':name)
   assert.equal(writes.length,0)
   const response=p.waitForResponse(r=>r.url().endsWith('/v1/trips')&&r.request().method()==='POST')
   await create.click()
   const res=await response
   assert.equal(res.status(),200)
   const {id}=await res.json()
   await p.waitForURL('**/trips/'+id+'/**')
   const root=lab.db.doc('beta2Trips/'+id)
   const data=(await root.get()).data()
   const items=(await root.collection('plans').doc('current').get()).get('activities')
   assert.equal(data.destination,city)
   assert.equal(data.title,storedTitle)
   assert.equal(items.length,1)
   assert.equal(items[0].placeId,'da-lat')
   assert.equal(items[0].date,decision==='idea'?null:chosenDate)
   assert(!data.budget)
   await p.reload()
   await see(p,'Hồ Xuân Hương')
   results.push({width,decision,city,title:storedTitle,before,writes,items:items.map(({title,placeId,date})=>({title,placeId,date}))})
   await lab.save('city',results)
  }catch(e){
   await lab.shot(p,'failed-'+width)
   await lab.save('city-error',{width,writes,text:(await p.locator('main').innerText()).slice(-450)})
   throw e
  }finally{await p.context().close()}
 }
 return results.map(r=>[r.width,r.decision,r.city])
}
export default async function main(lab){return verify(lab)}
