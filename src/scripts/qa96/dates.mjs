import assert from 'node:assert/strict'
import {btn,textBox,see} from './finance.mjs'
import {client} from './client.mjs'
import {posts} from './posts.mjs'
import {fill} from './reading.mjs'
import {rangeTrip} from './merge.mjs'
import {settle} from './layers.mjs'
const period=(p)=>Promise.all(['start','end'].map(k=>p.locator('[name='+k+'Date]').inputValue()))
async function metrics(p){
 await p.evaluate(()=>document.fonts.ready)
 await settle(p)
 return p.evaluate(()=>{
  const label=document.querySelector('.tm-route-length')
  const text=new Range()
  text.selectNodeContents(label.childNodes[0])
  const select=label.querySelector('select').getBoundingClientRect()
  const button=document.querySelector('.tm-create-submit').getBoundingClientRect()
  return {width:innerWidth,height:innerHeight,gap:Math.round(select.left-text.getBoundingClientRect().right),bottom:Math.round(button.bottom),visible:button.bottom<=innerHeight&&button.top>=0,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}
 })
}
async function keyboard(p,lab,row){
 row.layout=[]
 const field=p.locator('.tm-route-length select')
 const submit=btn(p,'Tạo chuyến đi')
 for(const zoom of [1,1.25]){
  await p.evaluate(z=>document.documentElement.style.zoom=String(z),zoom)
  const m=await metrics(p)
  row.layout.push({zoom,...m})
  assert(m.gap>=0&&m.gap<=32,JSON.stringify(m))
  assert(m.overflow<=0,JSON.stringify(m))
  if(zoom===1)assert(m.visible,JSON.stringify(m))
  await field.focus()
  let tabs=0
  while(!await submit.evaluate(e=>e===document.activeElement) && tabs<16){await p.keyboard.press('Tab');tabs++}
  assert(tabs<16)
  await settle(p)
  assert(await submit.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  }))
  row.layout.at(-1).tabs=tabs
  await lab.shot(p,'keyboard-'+row.height+'-'+zoom)
  await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
 }
 await p.evaluate(()=>document.documentElement.style.zoom='')
}
async function sentence(p,row){
 await p.goto('/trips/new')
 const box=textBox(p,'Số người và ngân sách')
 const forms=[
 ['Cuối tuần này 2 người đi Đà Lạt 2 ngày 1 đêm, 1,5 triệu mỗi người','3.000.000'],
 ['1,5 triệu mỗi người, Đà Lạt 2 ngày 1 đêm, 2 người','3.000.000'],
 ['3 người, 2 triệu mỗi người, Hội An','6.000.000'],
 ['2 người, Đà Lạt 2 ngày, 1,5 triệu mỗi người','3.000.000'],
 ['Đà Lạt, 2 người','Thêm số tiền'],
 ['Hội An, 1 triệu mỗi người','Bạn đi mấy người?']]
 row.phrases=[]
 for(const [text,expected] of forms){
  await box.fill(text)
  const answer=await p.locator('details.tm-companion-budget').innerText()
  assert(answer.includes(expected),answer)
  assert.equal(await box.inputValue(),text)
  assert.equal(await p.locator('[name=destination]').inputValue(),'')
  row.phrases.push(expected)
 }
}
async function itinerary(p,lab,f,row){
 const owner=await client(lab,0)
 const firstWeekend=['2027-01-02','2027-01-03']
 const secondWeekend=['2027-01-09','2027-01-10']
 await fill(p,lab)
 await p.locator('[data-feed-id="'+f.ids[1]+'"] a[href="/trips/new?from=post"]').click()
 const field=p.locator('.tm-route-length select')
 const lake=p.getByRole('combobox',{name:/Chuyển ngày · Hồ Xuân Hương/})
 const submit=btn(p,'Tạo chuyến đi')
 await field.waitFor()
 await see(p,'Hồ Xuân Hương')
 if(row.width===1536)await keyboard(p,lab,row)
 assert.equal(await field.inputValue(),'1')
 await field.selectOption('2')
 assert.equal(await lake.inputValue(),'2')
 await p.locator('summary').filter({hasText:'Chọn ngày đi'}).first().click()
 await p.getByRole('checkbox',{name:'Chưa chốt ngày'}).uncheck()
 await btn(p,'Cuối tuần này').click()
 assert.deepEqual(await period(p),firstWeekend)
 await p.locator('.tm-date-clash a[href*="/planner"]').first().waitFor()
 await lake.selectOption('1')
 await btn(p,'Cuối tuần tới').click()
 assert.deepEqual(await period(p),secondWeekend)
 assert.equal(await lake.inputValue(),'1')
 await lake.selectOption('2')
 await btn(p,'Trong ngày').click()
 await see(p,'Chọn lại')
 assert.equal(await lake.getAttribute('aria-invalid'),'true')
 assert(await submit.isDisabled())
 await lab.shot(p,'short-'+row.width+'-'+row.height)
 await btn(p,'Cuối tuần này').click()
 assert.equal(await lake.inputValue(),'2')
 const manual=row.height!==750&&row.width!==320
 if(manual)await lake.selectOption('1')
 await btn(p,'Cuối tuần tới').click()
 assert.equal(await lake.inputValue(),manual?'1':'2')
 const request=p.waitForRequest(r=>new URL(r.url()).pathname==='/v1/trips'&&r.method()==='POST')
 await submit.click()
 const command=(await request).postDataJSON()
 await p.waitForURL('**/trips/*/planner*')
 const id=new URL(p.url()).pathname.split('/')[2]
 const stored=await owner('/v1/trips/'+id)
 assert.deepEqual(stored.activities.map(a=>a.placeId),['vn-ca-phe-tung','da-lat'])
 assert.deepEqual(stored.activities.map(a=>a.date),manual?[secondWeekend[0],secondWeekend[0]]:secondWeekend)
 const wrong={...command,operationId:lab.hash(id+'invalid').slice(0,20),endDate:command.startDate,
  savedSchedule:command.savedSchedule.map((s,i)=>({...s,day:i+1}))}
 assert.equal((await owner('/v1/trips',wrong,'POST',422)).code,'invalid-request')
 await p.reload()
 await btn(p,manual?/Ngày 1 · .*2 hoạt động/:/Ngày 2 · .*1 hoạt động/).click()
 await see(p,'Hồ Xuân Hương')
 row.dates=stored.activities.map(a=>a.date)
 row.wrong=422
 await sentence(p,row)
}
export default async function suite(lab){
 const f=await posts(lab)
 const rows=[]
 try{
  await rangeTrip(lab,lab.run+'clash')
  for(const [width,height,tz,clock] of [
   [1536,699,'America/Los_Angeles','2026-12-31T23:58:00+07:00'],
   [1536,650,'Pacific/Auckland','2027-01-01T00:01:00+07:00'],
   [1536,750,'Asia/Tokyo','2026-12-31T23:59:00+07:00'],
   [390,844,'Europe/London','2027-01-01T00:01:00+07:00'],
   [320,700,'Pacific/Auckland','2026-12-31T23:58:00+07:00'],
   [768,1024,'America/New_York','2027-01-01T00:02:00+07:00']]){
   const p=await lab.open({width,height,tz,clock,mobile:width<900})
   const row={width,height,tz,clock}
   try{
    await itinerary(p,lab,f,row)
    rows.push(row)
    await lab.save('dates',rows)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{row,text:(await p.locator('body').innerText()).slice(-460)})
    throw e
   }finally{await p.context().close()}
  }
 }finally{await f.undo()}
 return rows.length
}
