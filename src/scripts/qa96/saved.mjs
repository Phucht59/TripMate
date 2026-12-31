import assert from 'node:assert/strict'
import {client} from './client.mjs'
import {clock,generate} from './fixture.mjs'
import {rangeTrip} from './merge.mjs'
import {btn,textBox,see,sizes} from './finance.mjs'
import {routes,openOptimize,close} from './travel.mjs'
const lake='Hồ Xuân Hương'
const next=p=>p.locator('.tm-selection-bar button').first()
const check=(p,name)=>p.getByRole('checkbox',{name,exact:true})
const saved=p=>p.locator('article a[href="/places/da-lat"]').first()
const picker=p=>p.locator('.tm-route-target select')
const again=p=>check(p,'Thêm lần ghé khác')
async function seed(lab,owner){
 for(const [i,place] of ['da-lat','ha-long'].entries()){
  const title=i?'Đà Lạt và Hạ Long':'Đà Lạt và hồ'
  const {id}=await owner('/v1/saved-collections',{operationId:lab.hash(lab.run+title).slice(0,20),title})
  await owner('/v1/saved/place/'+place,{enabled:true,collectionId:id},'PUT')
 }
}
async function find(p,row){
 await p.goto('/saved')
 await btn(p,'Địa điểm').click()
 row.queries=[]
 for(const term of ['ho xuan huong','Hồ Xuân Hương','da lat']){
  await p.getByRole('searchbox').fill(term)
  await saved(p).waitFor()
  await p.locator('article a[href="/places/ha-long"]').first().waitFor({state:'hidden'})
  row.queries.push(term)
 }
 await p.reload()
 await p.getByRole('link',{name:/Đà Lạt và hồ/}).first().click()
 await saved(p).click()
 await p.waitForURL('**/places/da-lat*')
 await p.reload()
 await btn(p,'Trước khi đi').waitFor()
 await see(p,lake)
 await p.goto('/saved')
}
export async function compare(p,trip){
 await btn(p,'Chọn điểm dừng').click()
 const field=p.locator('.tm-compare-plan select')
 await field.waitFor()
 for(let i=0;i<6 && !await field.locator('option[value="'+trip.id+'"]').count();i++){
  const count=await field.locator('option').count()
  await btn(p,'Xem thêm chuyến đi').click()
  await p.waitForFunction(n=>document.querySelectorAll('.tm-compare-plan select option').length>n ||
   !document.querySelector('.tm-compare-more button:disabled'),count)
 }
 await field.selectOption(trip.id)
 await btn(p,'Ẩn điểm đã có').waitFor()
 await check(p,lake).check()
}
async function prepare(p,lab,row,trip){
 await compare(p,trip)
 await check(p,'Vịnh Hạ Long').check()
 const search=p.getByRole('searchbox')
 await search.fill('sa pa')
 await see(p,'Không có mục phù hợp.')
 const selection=p.getByRole('group',{name:'Điểm đã chọn'})
 await see(p,'Đã chọn 2/20')
 assert.deepEqual(await selection.locator('button span').allTextContents(),[lake,'Vịnh Hạ Long'])
 await lab.shot(p,'hidden-'+row.width)
 await btn(selection,'Bỏ chọn Vịnh Hạ Long').click()
 await see(p,'Đã chọn 1/20')
 await search.fill('')
 assert(await check(p,lake).isChecked())
 assert(!(await check(p,'Vịnh Hạ Long').isChecked()))
 await next(p).click()
 const suggestion=p.locator('.tm-compared-target')
 await suggestion.waitFor()
 assert.equal(await picker(p).inputValue(),'')
 assert((await suggestion.innerText()).includes(trip.trip.title))
 assert.equal((await trip.read()).revision,1)
 await lab.shot(p,'suggested-'+row.width)
 await suggestion.click()
 await again(p).waitFor()
 assert.equal(await picker(p).inputValue(),trip.id)
 await p.locator('main a[href*="'+trip.id+'/planner?stop="]').first().waitFor()
 assert(!await again(p).isChecked())
 await again(p).check()
 const day=p.locator('.tm-route-line select')
 await day.waitFor()
 await again(p).uncheck()
 await day.waitFor({state:'hidden'})
 await again(p).check()
 await day.selectOption('2')
 const before=await trip.read()
 assert.equal(before.revision,1)
 const req=p.waitForRequest(r=>r.postData()?.includes('append-saved'))
 await btn(p,'Thêm vào chuyến đi').click()
 const cmd=(await req).postDataJSON()
 assert.deepEqual(cmd.placeIds,['da-lat'])
 assert.deepEqual(cmd.repeatOf,[before.activities[0].id])
 await p.waitForURL('**/trips/'+trip.id+'/planner*')
 const owner=await client(lab,0)
 const replay=await Promise.all([1,2].map(()=>owner('/v1/trips/'+trip.id+'/apply',cmd)))
 assert.deepEqual(replay.map(r=>r.revision),[2,2])
 const after=await trip.read()
 assert.equal(after.revision,2)
 assert.deepEqual(after.activities.filter(a=>a.placeId==='da-lat').map(a=>a.date),['2027-01-02','2027-01-03'])
 row.replay={attempts:3,added:after.activities.length-before.activities.length,revision:after.revision}
}
async function delay(p,save){
 const tools=btn(p,'Điều chỉnh ngày')
 if(await tools.getAttribute('aria-expanded')!=='true')await tools.click()
 await btn(p,'Báo trễ giờ').click()
 const d=p.getByRole('dialog',{name:'Tính lại khi trễ'})
 await p.locator('[name="delayFrom"]').selectOption({index:1})
 await d.getByRole('spinbutton',{name:/Dự trù/}).fill('5')
 await see(d,/10:00–11:00/)
 await see(d,/Khóa giờ/)
 await btn(d,save?'Xác nhận dời giờ · 1':'Giữ lịch cũ').click()
 await d.waitFor({state:'hidden'})
}
async function onward(p,peer,lab,row,trip){
 await btn(p,/Ngày 1 ·/).click()
 const d=await openOptimize(p)
 await see(d,'Giữ lịch hiện tại')
 await close(d)
 await btn(p,/Chi tiết 09:15/).click()
 await p.locator('summary').filter({hasText:'Địa điểm'}).last().click()
 await btn(p,'Đổi địa điểm').click()
 await textBox(p,'Địa điểm').fill('Thủy Tạ')
 await btn(p,'Thủy Tạ').click()
 assert.equal(await textBox(p,'Hoạt động').inputValue(),'Thủy Tạ')
 await btn(p,'Lưu thay đổi').click()
 await textBox(p,'Hoạt động').waitFor({state:'hidden'})
 const current=await trip.read()
 assert.equal(current.activities[1].placeId,'vn-thuy-ta')
 assert.equal(current.revision,3)
 await peer.goto(trip.url)
 await see(peer,'09:15')
 await delay(p,false)
 assert.deepEqual(await trip.read(),current)
 await delay(p,true)
 const final=await trip.read()
 assert.equal(final.revision,4)
 assert.deepEqual(final.activities[0],current.activities[0])
 assert.equal(final.activities[0].timeLocked,true)
 assert.equal(final.activities[1].time,'10:00')
 for(const page of [peer,p]){
  await page.reload()
  await btn(page,/Ngày 1 ·/).click()
  await see(page,'Thủy Tạ')
  await see(page,'10:00')
  assert(!(await page.locator('main').innerText()).includes('Cà phê Tùng'))
 }
 const member=await client(lab,1)
 const group=await member('/v1/trips/'+trip.id)
 assert.equal(group.trip.revision,final.revision)
 assert.deepEqual(group.activities.map(a=>a.id),final.activities.map(a=>a.id))
 row.confirmed={revision:final.revision,peer:group.trip.revision,times:group.activities.map(a=>a.time),ids:group.activities.map(a=>a.placeId)}
 await lab.shot(peer,'peer-'+row.width)
}
async function revoked(p,lab,row){
 const actor=await client(lab,1)
 await actor('/v1/saved/place/da-lat',{enabled:true},'PUT')
 const trip=await generate(lab,lab.run+'lost'+row.width,{trip:{title:'Hẹn bên hồ '+row.width}})
 const grant=trip.root.collection('grants').doc(trip.users[1])
 await grant.update({role:'EDITOR',epoch:1})
 await lab.db.doc('beta2Accounts/'+trip.users[1]+'/trips/'+trip.id).create({id:trip.id,fromDay:trip.trip.startDate,throughDay:trip.trip.endDate})
 await p.goto('/saved')
 await compare(p,trip)
 await grant.update({role:'VIEWER',epoch:2})
 const refreshed=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips')
 await next(p).click()
 const response=await refreshed
 await response.finished()
 await picker(p).waitFor()
 await p.locator('.tm-route-target select option[value="'+trip.id+'"]').waitFor({state:'detached'})
 assert.equal(await picker(p).inputValue(),'')
 assert.equal(await p.locator('.tm-compared-target').count(),0)
 assert.equal((await trip.read()).revision,1)
 row.revoked=true
}
export default async function test(lab,widths=[1536,390,320,768]){
 const owner=await client(lab,0)
 await seed(lab,owner)
 const rows=[]
 for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
  const p=await lab.open({width,height,mobile:width<900,clock})
  const peer=await lab.open({width:390,height:844,mobile:true,clock})
  const row={width}
  try{
   const t=await rangeTrip(lab,lab.run+'again'+width,{first:{timeLocked:true},trip:{title:'Hồ và quán quen '+width}})
   await routes(p)
   await lab.login(p,0)
   await lab.login(peer,1)
   await find(p,row)
   await prepare(p,lab,row,t)
   await onward(p,peer,lab,row,t)
   await revoked(peer,lab,row)
   rows.push(row)
   await lab.save('saved',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{row,page:(await p.locator('body').innerText()).slice(-540),peer:(await peer.locator('body').innerText()).slice(-480)})
   throw e
  }finally{await p.context().close();await peer.context().close()}
 }
 return rows.map(r=>r.width)
}
