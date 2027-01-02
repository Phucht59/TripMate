import assert from 'node:assert/strict'
import {example} from './guides.mjs'
import {client,syncIndex} from './client.mjs'
import {btn,see,textBox} from './finance.mjs'

const link=(p,name)=>p.getByRole('link',{name,exact:true}).first()
const start=async p=>{
 await link(p,'Hồ sơ').click()
 await btn(p,'Cẩm nang').click()
 const write=link(p,'Viết cẩm nang')
 await write.waitFor()
 await write.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 const y=(await write.boundingBox()).y
 await write.click()
 await textBox(p,'Tên cẩm nang').waitFor()
 return y
}
async function back(p,y){
 await btn(p,'Hồ sơ').click()
 await p.waitForURL('**/profile?tab=guides')
 const write=link(p,'Viết cẩm nang')
 await p.waitForFunction(()=>document.activeElement?.getAttribute('href')==='/guides/new')
 const delta=(await write.boundingBox()).y-y
 assert(Math.abs(delta)<9,'return moved '+delta)
 return delta
}
async function stop(p,i,j){
 const item=example.itinerary[0].stops[j]
 const box=textBox(p,'Điểm dừng '+i)
 await box.fill(item.title)
 await box.focus()
 await p.locator('.tm-stop-matches button').filter({hasText:item.title}).first().click()
 await p.getByLabel('Giờ ghé điểm '+i).fill(item.time)
}
export async function create(p,title,lab,row){
 const y=await start(p)
 await textBox(p,'Tên cẩm nang').fill(title)
 row.delta=await back(p,y)
 await link(p,'Viết cẩm nang').click()
 assert.equal(await textBox(p,'Tên cẩm nang').inputValue(),title)
 await p.locator('[name=destination]').fill('Hạ Long')
 await p.locator('.tm-guide-more summary').click()
 for(const name of ['summary','tips'])await p.locator('[name='+name+']').fill(example[name])
 row.editorWidths=await p.locator('.tm-guide-voice textarea').evaluateAll(els=>els.map(el=>[el.clientWidth,el.closest('fieldset').clientWidth]))
 assert.equal(row.editorWidths.length,2)
 for(const [field,parent] of row.editorWidths)assert(field>=parent*0.8,'Narrow guide field '+field+'/'+parent)
 await lab.shot(p,'guide-input-'+row.width)
 await stop(p,1,0)
 await btn(p,'Thêm điểm dừng').click()
 await stop(p,2,1)
 const count=p.locator('.tm-guide-checklist li').nth(2)
 const disclosure=p.locator('.tm-guide-checklist summary')
 await disclosure.waitFor()
 assert(!(await count.isVisible()))
 await disclosure.click()
 await count.waitFor()
 const publish=btn(p,'Xuất bản cẩm nang')
 row.criteria=[]
 for(const i of [2,3]){
  if(i===3){
   await btn(p,'Thêm điểm dừng').click()
   await stop(p,3,0)
   assert(await publish.isDisabled())
   await p.getByLabel('Giờ ghé điểm 3').fill('12:00')
  }
  assert(await publish.isEnabled())
  assert((await count.textContent()).includes('2/3'))
  row.criteria.push(await count.textContent())
 }
 await stop(p,3,2)
 assert.equal(await count.getAttribute('data-met'),'true')
 row.criteria.push(await count.textContent())
 await see(p,'Đủ tiêu chí nội dung')
 await see(p,'chưa cho phép đề xuất')
 await p.locator('[name=visibility]').selectOption('public')
 const consent=p.locator('[name=distribute]')
 await consent.uncheck()
 await see(p,'chưa cho phép đề xuất')
 await consent.check()
 await see(p,'cần thời gian đồng bộ')
 await p.locator('.tm-guide-checklist').scrollIntoViewIfNeeded()
 await lab.shot(p,'author-'+row.width)
 await btn(p,'Xem trước').click()
 for(const s of example.itinerary[0].stops)assert((await p.locator('dialog').innerText()).includes(s.time))
 await btn(p,'Tiếp tục viết').click()
 const writes=[]
 await p.route('**/v1/guides',async route=>{
  if(route.request().method()!=='POST')return route.continue()
  const res=await route.fetch()
  writes.push({op:route.request().postDataJSON().operationId,id:(await res.json()).id,status:res.status()})
  if(writes.length===1)return route.abort('failed')
  await route.fulfill({response:res})
 })
 await publish.click()
 await btn(p,'Thử xuất bản lại').click()
 await btn(p,'Thu hồi cẩm nang').waitFor()
 assert.equal(writes.length,2)
 assert.deepEqual(writes[0],writes[1])
 row.id=writes[1].id
 row.writes=writes.map(w=>w.status)
 const ref=lab.db.doc('beta2Guides/'+row.id)
 assert.equal((await ref.get()).get('version'),1)
 assert.equal((await ref.collection('versions').get()).size,1)
}
async function copy(p,lab,row){
 const ref=lab.db.doc('beta2Guides/'+row.id)
 const original=(await ref.get()).data()
 const create=btn(p,'Tạo chuyến riêng')
 await create.click()
 await btn(p.locator('dialog'),'Đóng').click()
 await create.click()
 const dlg=p.locator('dialog')
 await dlg.locator('[name=startDate]').fill('2027-01-02')
 const go=btn(dlg,'Tạo chuyến riêng')
 await go.click()
 await p.waitForURL('**/trips/*/planner')
 const id=p.url().split('/trips/')[1].split('/')[0]
 row.trip=id
 const plan=lab.db.doc('beta2Trips/'+id+'/plans/current')
 const activities=(await plan.get()).get('activities')
 row.copied=activities.map(({placeId,time,date})=>[placeId,time,date])
 assert.deepEqual(row.copied,example.itinerary[0].stops.map(s=>[s.placeId,s.time,'2027-01-02']))
 const title='Hẹn cả nhóm tại bến'
 await btn(p,/Chi tiết .*Hang Sửng Sốt/).click()
 await textBox(p,'Hoạt động').fill(title)
 await btn(p,'Lưu thay đổi').click()
 await btn(p,/Chi tiết .*Hẹn cả nhóm/).waitFor()
 assert.equal((await plan.get()).get('activities')[0].title,title)
 assert.deepEqual((await ref.get()).data(),original)
 await p.reload()
 await btn(p,/Chi tiết .*Hẹn cả nhóm/).waitFor()
 await lab.shot(p,'copy-'+row.width)
}
export default async function publication(lab,widths=[1536,390,320,768]){
 const rows=[]
 const guest=await client(lab)
 for(const width of widths){
  const row={width};rows.push(row)
  const title=example.title+' · '+width+' '+lab.run
  const p=await lab.open({width,height:({1536:699,320:700,390:844,768:1024})[width],mobile:width<900,scheme:width===390?'light':'dark'})
  const q=await lab.open({width:390,height:844,mobile:true})
  const twin=await p.context().newPage()
  twin.setDefaultTimeout(8000)
  try{
   await lab.login(p,2)
   await create(p,title,lab,row)
   const find=async()=> (await guest('/v1/guides?discovery=1&query='+encodeURIComponent(title))).items.map(r=>r.id)
   assert(!(await find()).includes(row.id))
   await syncIndex(lab,'guide_'+row.id)
   assert((await find()).includes(row.id))
   await twin.goto('/explore')
   await btn(twin,'Cẩm nang').click()
   await twin.getByRole('searchbox').fill(title)
   const hit=twin.locator('a[href*="'+row.id+'"]').first()
   await hit.waitFor()
   await see(twin,'Khớp tên cẩm nang')
   await lab.shot(twin,'hit-'+width)
   await lab.login(q,1)
   await q.goto('/guides/'+row.id)
   await see(q,'Làng chài Cửa Vạn')
   await copy(q,lab,row)
   const withdraw=btn(p,'Thu hồi cẩm nang')
   await withdraw.click()
   await btn(p.locator('dialog'),'Hủy').click()
   assert((await find()).includes(row.id))
   await withdraw.click()
   await btn(p,'Xác nhận thu hồi').click()
   await p.waitForURL('**/profile?tab=guides')
   await link(p,'Viết cẩm nang').waitFor()
   await hit.waitFor({state:'detached'})
   await see(twin,'Chưa có cẩm nang phù hợp')
   await guest('/v1/guides/'+row.id,null,'GET',404)
   assert(!(await find()).includes(row.id))
   await q.reload()
   await btn(q,/Chi tiết .*Hẹn cả nhóm/).waitFor()
   await q.goto('/guides/'+row.id)
   await q.getByRole('heading',{name:title}).waitFor({state:'hidden'})
   await lab.shot(p,'back-'+width)
   await lab.save('publication',rows)
  }catch(e){
   await lab.save('attempt',{row,owner:(await p.locator('body').innerText()).slice(-580),peer:(await q.locator('body').innerText()).slice(-470)})
   await lab.shot(p,'error')
   throw e
  }finally{await p.context().close();await q.context().close()}
 }
 return rows.map(r=>[r.width,r.delta,r.writes])
}
