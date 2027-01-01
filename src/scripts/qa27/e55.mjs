import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {btn} from '../qa96/finance.mjs'
import {add,current,database,enter,logEvents,report} from './expense-flow.mjs'

export async function download(p,t){
 await p.goto('/today')
 const selected=p.locator('.tm-today-rail a[href="/trips/'+t.id+'/members"]')
 await p.locator('.tm-today-rail').waitFor()
 if(!await selected.isVisible()){
  await p.locator('.tm-today-header summary').click()
  await p.locator('.tm-today-header button[value="'+t.id+'"]').click()
 }
 await selected.waitFor()
 await btn(p,'Mang theo khi mất mạng').click()
 const form=p.locator('.tm-road-dialog')
 const stops=form.locator('[name=stop]')
 const size=await stops.count()
 await stops.nth(size===4?2:0).check()
 assert.equal(await form.locator('[name=stop]:checked').count(),1)
 await btn(form,'Tải điểm đã chọn').click()
 const done=form.getByText(/^Đã tải\./)
 await done.or(form.getByRole('alert')).waitFor({timeout:22000})
 assert(await done.isVisible(),'Service worker or download failed')
 await form.getByRole('link',{name:'Mở bản đã tải'}).click()
 await p.waitForURL('**/road.html')
 await p.locator('.road-state strong').filter({hasText:'Đã đồng bộ'}).waitFor()
}
export async function queue(p,value){
 await p.locator('[name=amount]').fill(String(value))
 await btn(p,'Lưu trên máy').click()
 await p.getByText('Đã lưu trên máy.',{exact:false}).waitFor()
}
export default async function offline(lab,linked){
 assert.equal(process.env.TRIPMATE_OFFLINE,'on')
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10)
 const t=linked??await generate(lab,'e55',{start:day,trip:{endDate:day}})
 await lab.db.doc('beta2Accounts/'+t.users[0]+'/trips/'+t.id).create({id:t.id,fromDay:day,throughDay:day})
 const a=await lab.open({}),b=await lab.open({width:390,height:844,mobile:true,offline:true})
 const result={a:[],b:[],sent:[]}
 const begin=Date.now()
 try{
  await Promise.all([lab.login(a,0),lab.login(b,0)])
  logEvents(a,lab,result.a,begin);logEvents(b,lab,result.b,begin)
  await enter(a,t)
  if(!linked)await add(a,78)
  else await a.locator('[data-expense-id]').first().waitFor()
  result.before=await database(t)
  assert.equal(result.before.total,78000)
  await download(b,t)
  await b.context().setOffline(true)
  const reopened=await b.reload()
  assert(reopened?.fromServiceWorker())
  await b.getByText('Mất kết nối',{exact:true}).waitFor()
  await b.locator('main ol li time b').first().waitFor()
  assert.equal(await b.locator('main ol li').count(),1)
  if(linked)assert.equal(await b.locator('main ol li time b').innerText(),'19:00')
  for(const bad of ['-1','2k']){
   await b.locator('[name=amount]').fill(bad)
   assert(await btn(b,'Lưu trên máy').isDisabled())
  }
  await queue(b,2000)
  await b.reload()
  await b.getByText('Chờ gửi · 1').waitFor()
  await lab.shot(b,'E55-queued')
  result.pending=await database(t)
  assert.deepEqual(result.pending,result.before)
  await b.route('**/trips/'+t.id+'/expenses',async r=>{
   const req=r.request()
   const token=lab.hash(req.postDataJSON().operationId).slice(0,12)
   const response=await r.fetch()
   result.sent.push({token,status:response.status(),ms:Date.now()-begin})
   if(result.sent.length===1)await r.abort()
   else await r.fulfill({response})
  })
  await b.context().setOffline(false)
  const send=btn(b,'Gửi vào sổ riêng')
  if(linked)await send.dblclick()
  else await send.click()
  await b.getByText('Chưa nhận biên nhận.',{exact:false}).waitFor()
  await lab.shot(b,'E55-lost')
  result.committed=await database(t)
  await b.reload()
  await send.click()
  await b.getByText('Đã ghi vào chi phí riêng.').waitFor()
  result.retried=await database(t)
  assert.equal(result.sent.length,2)
  assert.equal(result.sent[0].token,result.sent[1].token)
  assert.deepEqual(result.committed,result.retried)
  assert.deepEqual(result.retried.rows,[2000,78000])
  assert.equal(result.retried.total,80000)
  assert.equal(result.retried.shared,0)
  result.oldClient=await current(a)
  result.report=await report(lab,a,'E55',80000)
  result.observed=await current(a)
  assert.ok(result.report.valid)
  assert.equal(result.observed.total,80000)
  assert.equal(result.observed.rows.length,2)
  return t
 }catch(err){
  await Promise.all([lab.shot(a,'E55-stateA'),lab.shot(b,'E55-stateB')]);throw err
 }finally{
  await lab.save('E55',result)
  await a.context().close();await b.context().close()
 }
}
export async function combined(lab){
 const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10)
 const t=await generate(lab,'linked',{start:day,trip:{endDate:day},extra:['19:00','21:00'].map((time,i)=>({
  placeId:i?'da-lat':'vn-ca-phe-tung',id:lab.hash('evening'+time).slice(0,20),title:i?'Hồ buổi tối':'Cà phê chiều',
  date:day,time,dayIndex:null,sharedNote:'',visit:{minutes:60},
 }))})
 await (await import('./e29.mjs')).default(lab,t)
 await offline(lab,t)
}
