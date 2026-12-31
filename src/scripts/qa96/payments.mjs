import assert from 'node:assert/strict'
import {btn,textBox,current,see,inspect} from './finance.mjs'

export default async function payments(lab){
 const root=lab.db.doc('beta2Trips/'+lab.f.tripId)
 const uid=(await root.get()).get('ownerUid')
 const ledger=root.collection('expensePrivate').doc(uid)
 const group=root.collection('financial').doc('current')
 const total=async doc=>(await doc.get()).get('actual.VND')??0
 const rows=async()=> (await ledger.collection('items').get()).docs.map(doc=>{
  const {originalAmount,currency,category,note,visibility}=doc.data()
  return {originalAmount,currency,category,note,visibility}
 })
 const before={own:await total(ledger),group:await total(group),count:(await rows()).length}
 const evidence={before,checks:[],attempts:[],api:[]}
 const clock='2026-12-31T08:00:00+07:00'
 const p=await lab.open({clock})
 const peer=await lab.open({clock,width:390,height:844,mobile:true})
 const sheet=p.getByRole('dialog')
 const phrase=textBox(p,/Ghi nhanh/)
 const amount=textBox(p,'Số tiền')
 const save=btn(p,/Lưu khoản chi/)
 const open=async()=>{
  await btn(p,'Ghi nhanh chi phí').click()
  await phrase.waitFor()
  assert.equal(await amount.inputValue(),'')
  assert.equal(await phrase.inputValue(),'')
 }
 const collect=async name=>{
  const row=await inspect(p)
  evidence.checks.push({name,...row})
  return row
 }
 const sent=[]
 try{
  await current(p,lab)
  await lab.login(peer,1)
  await peer.goto('/trips/'+lab.f.tripId+'/expenses')
  await see(peer,'Đã chi chung')
  p.on('request',r=>{
   if(r.method()==='POST'&&r.url().endsWith('/expenses')){
    const {operationId,originalAmount,currency,category,visibility,note}=r.postDataJSON()
    sent.push(r)
    evidence.attempts.push({correlation:lab.hash(operationId).slice(0,9),originalAmount,currency,category,visibility,note})
   }
  })
  await phrase.fill('1,2 triệu khách sạn riêng mình')
  assert.equal((await collect('hotel')).value,'1200000')
  await phrase.fill('-50k cà phê riêng mình')
  assert.equal((await collect('negative')).enabled,false)
  await phrase.fill('')
  assert.equal((await collect('erased')).enabled,false)
  await amount.press('Enter')
  assert.equal(sent.length,0)
  await amount.fill('65000')
  await btn(sheet,'Di chuyển').click()
  await phrase.fill('55k cà phê')
  assert.equal((await collect('manual conflict')).enabled,false)
  await btn(sheet,'Dùng số nhập tay').click()
  assert.equal((await collect('manual chosen')).value,'65000')
  await phrase.fill('1,2 triệu khách sạn')
  await phrase.fill('12,5')
  await phrase.fill('')
  assert.deepEqual((await collect('preserved')).category,['Di chuyển'])
  assert.equal(await amount.inputValue(),'65.000')
  await p.locator('dialog summary').filter({hasText:'Tùy chọn khoản chi'}).click()
  await textBox(sheet,'Ghi chú').fill('Xe riêng QA')
  await save.dblclick()
  await sheet.waitFor({state:'hidden'})
  await see(p,'Xe riêng QA')
  assert.equal(sent.length,1)
  assert.equal(await total(ledger),before.own+65000)
  await open()
  await phrase.fill('2 ly cà phê 80k riêng mình')
  assert(!(await save.isEnabled()))
  await btn(sheet,/Tổng cộng/).click()
  assert.equal((await collect('total')).value,'80000')
  await btn(sheet,/2 ×/).click()
  assert.equal((await collect('each')).value,'160000')
  await phrase.fill('3 phần cơm 350 triệu')
  assert(!(await save.isEnabled()))
  assert(!(await btn(sheet,/3 ×/).isEnabled()))
  await phrase.fill('55k cà phê')
  await p.locator('dialog summary').filter({hasText:'Tùy chọn khoản chi'}).click()
  await textBox(sheet,'Tiền tệ gốc').fill('USD')
  assert.equal(await sheet.getByRole('spinbutton',{name:'Số tiền'}).inputValue(),'')
  assert(!(await save.isEnabled()))
  await textBox(sheet,'Tiền tệ gốc').fill('VND')
  await phrase.fill('1,2 triệu khách sạn')
  await lab.shot(p,'private-hotel')
  // Deliver the request to the emulator, lose just the response and the first receipt.
  let lost=false
  await p.route('**/v1/trips/*/expenses',async route=>{
   if(route.request().method()!=='POST'||lost)return route.continue()
   const response=await route.fetch()
   assert.equal(response.status(),200)
   lost=true
   return route.abort('failed')
  })
  await p.route('**/v1/operations/*',r=>r.abort('failed'))
  await save.click()
  await btn(sheet,'Kiểm tra & thử lại').waitFor()
  assert(lost)
  assert.equal(await total(ledger),before.own+1265000)
  await lab.shot(p,'missing-receipt')
  await p.unroute('**/v1/operations/*')
  await btn(sheet,'Kiểm tra & thử lại').click()
  await sheet.waitFor({state:'hidden'})
  assert.equal(sent.length,2)
  await open()
  await phrase.fill('55k cà phê')
  await save.click()
  await sheet.waitFor({state:'hidden'})
  assert.equal(await total(ledger),before.own+1320000)
  assert.equal(await total(group),before.group)
  await p.reload()
  await btn(p,'Chỉ mình tôi').click()
  await see(p,'Xe riêng QA')
  await lab.shot(p,'private-reloaded')
  await peer.reload()
  await see(peer,'Đã chi chung')
  assert(!(await peer.locator('main').innerText()).includes('Xe riêng QA'))
  await btn(peer,'Chỉ mình tôi').click()
  await see(peer,'Đã chi riêng')
  assert(!(await peer.locator('main').innerText()).includes('Xe riêng QA'))
  await lab.shot(peer,'private-peer')
  const entries=await rows()
  assert.equal(entries.length,before.count+3)
  const original=sent[0],cmd=original.postDataJSON()
  const headers=await original.allHeaders()
  const post=async body=>{
   const r=await p.request.post(original.url(),{headers:{authorization:headers.authorization,origin:lab.baseURL},data:body})
   return r.status()
  }
  for(const value of [-50000,0,12.5,1000000001]){
   const status=await post({...cmd,operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),originalAmount:value})
   evidence.api.push({value,status})
   assert([400,422].includes(status))
  }
  const replay=await Promise.all([post(cmd),post(cmd)])
  assert(replay.every(s=>s===200))
  const unchanged=await rows()
  assert.deepEqual(unchanged,entries)
  assert.equal(await total(ledger),before.own+1320000)
  evidence.replay=replay
  const maxStatus=await post({...cmd,operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),originalAmount:1000000000,note:'Biên trên'})
  evidence.api.push({value:1000000000,status:maxStatus})
  assert.equal(maxStatus,200)
  assert.equal(await total(ledger),before.own+1001320000)
  assert.equal(await total(group),before.group)
  await btn(p,'Chi phí chung').click()
  await see(p,'Đã chi chung')
  await btn(p,'Ghi nhanh chi phí').click()
  await amount.fill('99000')
  await p.locator('dialog summary').filter({hasText:'Tùy chọn khoản chi'}).click()
  await textBox(sheet,'Ghi chú').fill('Bữa chung QA')
  await save.click()
  await sheet.waitFor({state:'hidden'})
  assert.equal(await total(group),before.group+99000)
  await peer.reload()
  await btn(peer,'Chi phí chung').click()
  await see(peer,'Bữa chung QA')
  assert(!(await peer.locator('main').innerText()).includes('Xe riêng QA'))
  await lab.shot(peer,'shared-peer')
  evidence.after={own:await total(ledger),group:await total(group),count:(await rows()).length}
  return evidence.after
 }catch(e){
  await lab.shot(p,'payment-error')
  throw e
 }finally{
  await lab.save('payments',evidence)
  await Promise.all([peer.context().close(),p.context().close()])
 }
}
