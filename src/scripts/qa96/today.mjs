import assert from 'node:assert/strict'
import {btn,sizes,see} from './finance.mjs'
import {generate,clock} from './fixture.mjs'
import {client} from './client.mjs'
import {settle} from './layers.mjs'
export const head=p=>p.locator('.tm-today-header summary').first()
export const option=(p,f)=>p.locator('.tm-today-header button[value="'+f.id+'"]')
export const hint=p=>p.locator('a.tm-today-next-trip')
const days=p=>p.locator('.tm-agenda-dates button')
const agenda=p=>p.locator('.tm-today-agenda h2').first()
export async function set(lab,key){
 const trip=async(title,start,end,id)=>{
  const f=await generate(lab,key+id,{start,trip:{title,endDate:end}})
  const uid=f.users[2]
  await f.root.collection('grants').doc(uid).update({role:'EDITOR',epoch:1})
  const index=lab.db.doc('beta2Accounts/'+uid+'/trips/'+f.id)
  await index.create({id:f.id,fromDay:start,throughDay:end})
  return {...f,index}
 }
 const past=await trip('Những ngày tháng mười hai','2026-12-26','2026-12-27','past')
 const soon=await trip('Hai ngày Đà Lạt','2027-01-02','2027-01-03','soon')
 const later=await trip('Hai ngày Đà Lạt','2027-01-16','2027-01-17','later')
 return {past,soon,later}
}
export async function pick(p,f){
 await head(p).click()
 await option(p,f).click()
 await head(p).locator('[data-today-pin]').waitFor()
 await btn(p,'Tải lại lịch').waitFor()
}
export async function start(p,lab,id){
 await lab.login(p,2)
 await p.goto('/today')
 await head(p).waitFor()
 await pick(p,id)
}

async function calendar(p,f,blank,row){
 await p.goto('/trips')
 await btn(p,'Lịch chuyến đi').click()
 await btn(p,/Thứ Bảy, 2 tháng 1, 2027/).click()
 const card=p.locator('article a[href*="'+f.id+'"]').first()
 await see(card,'08:00 · Hồ Xuân Hương')
 assert.equal(await card.getAttribute('href'),f.url+'?day=2027-01-02')
 await btn(p,/Chủ Nhật, 3 tháng 1, 2027/).click()
 await see(card,'Ngày này chưa có hoạt động')
 assert.equal(await card.getAttribute('href'),f.url+'?day=2027-01-03')
 await btn(p,'Bỏ lọc').click()
 await p.locator('article a[href*="'+blank.id+'"]').first().click()
 const d=p.getByRole('dialog',{name:'Ngày chuyến đi'})
 await d.waitFor()
 assert.equal(new URL(p.url()).search,'?dates=1')
 for(const box of await d.getByRole('textbox').all())assert.equal(await box.inputValue(),'')
 await btn(d,'Đóng').click()
 row.month=['02-01/08:00','03-01/empty','blank']
}
async function stale(p,f){
 let go,entered
 const gate=new Promise(resolve=>go=resolve)
 const received=new Promise(resolve=>entered=resolve)
 const path='**/v1/trips/'+f.id
 const fn=async route=>{
  const res=await route.fetch()
  entered()
  await gate
  await route.fulfill({response:res})
 }
 await p.route(path,fn,{times:1})
 try{
  await btn(p,'Tải lại lịch').click()
  await Promise.race([received,p.getByRole('button',{name:'Đang tải…'}).first().waitFor({state:'hidden'}).then(()=>{throw Error('Expected delayed reload')})])
  for(const i of [1,0,1,0,1])await days(p).nth(i).click()
 }finally{go()}
 await btn(p,'Tải lại lịch').waitFor()
 await settle(p)
 assert.equal(await days(p).count(),2)
 assert.equal(await days(p).last().getAttribute('aria-pressed'),'true')
 assert.equal(await agenda(p).innerText(),'Lịch ngày 27/12')
 assert.equal(await p.locator('.tm-last-plan button').count(),1)
 assert.equal(await head(p).count(),1)
}
async function notice(p,lab,trips,row){
 const {past,soon}=trips
 await p.goto('/today')
 await head(p).waitFor()
 await btn(p,'Tải lại lịch').waitFor()
 await pick(p,past)
 await hint(p).waitFor()
 await settle(p)
 const before=await hint(p).boundingBox()
 const hero=await p.locator('[data-today-backdrop]').boundingBox()
 row.position=[before.y,hero.y,await p.evaluate(()=>scrollY)]
 assert(before.y<hero.y && before.y>=0,JSON.stringify(row.position))
 assert.match(await head(p).getAttribute('aria-label'),/Đã ghim/)
 assert.equal(await hint(p).getAttribute('href'),soon.url+'?day=2027-01-02')
 await lab.shot(p,'pinned-'+row.width)
 await stale(p,past)
 await lab.shot(p,'past-'+row.width)
 row.rapid=5
 await hint(p).click()
 await p.waitForURL('**/'+soon.id+'/planner?day=2027-01-02')
 await btn(p,/Chi tiết 08:00/).waitFor()
 await p.reload()
 await btn(p,/Chi tiết 09:15/).waitFor()
 await btn(p,'Về Hôm nay').click()
 await head(p).locator('[data-today-pin]').waitFor()
 await head(p).filter({hasText:past.trip.title}).waitFor()
 await hint(p).waitFor()
 await btn(p,'Ẩn gợi ý hôm nay').click()
 await p.reload()
 await btn(p,'Tải lại lịch').waitFor()
 assert.equal(await hint(p).count(),0)
 assert.match(await head(p).getAttribute('aria-label'),/Đã ghim/)
 await pick(p,soon)
 await days(p).last().click()
 await see(agenda(p),'Xem trước ngày 3/1')
 row.restore=true
 await p.clock.fastForward(2*86400000)
 await p.reload()
 await see(agenda(p),'Lịch hôm nay')
 await hint(p).waitFor()
 assert.match(await hint(p).getAttribute('href'),/day=2027-01-16/)
 assert((await hint(p).boundingBox()).y>(await p.locator('[data-today-backdrop]').boundingBox()).y)
 await lab.shot(p,'live-'+row.width)
 row.active=true
}
async function rest(p,lab,trip,row){
 const account=await client(lab,2)
 const owner=await client(lab,0)
 const path='/v1/trips/'+trip.id+'/day-preferences'
 await p.goto(trip.url+'?day=2027-01-03')
 const area=p.locator('.tm-day-start')
 await btn(area,'Đừng nhắc ngày này').click()
 const muted='Đã tắt nhắc riêng cho ngày này.'
 await see(area,muted)
 await btn(area,'Đánh dấu ngày nghỉ').click()
 await btn(area,'Đổi').waitFor()
 await p.clock.fastForward(86400000)
 await p.reload()
 await btn(area,'Đổi').waitFor()
 await lab.shot(p,'rest-'+row.width)
 const mine=await account(path),theirs=await owner(path)
 for(const field of ['muted','rest']){
  assert.deepEqual(mine[field],['2027-01-03'])
  assert.deepEqual(theirs[field],[])
 }
 assert.equal(await btn(area,'Gợi ý khác').count(),0)
 await btn(area,'Đổi').click()
 await see(area,muted)
 await btn(area,'Xem gợi ý lần này').click()
 await btn(area,'Gợi ý khác').waitFor()
 await p.reload()
 await see(area,muted)
 assert.equal(await btn(area,'Gợi ý khác').count(),0)
 await p.locator('summary[aria-label="Quản lý chuyến đi"]').click()
 await btn(p,'Bỏ ẩn gợi ý ngày này').click()
 await btn(area,'Gợi ý khác').waitFor()
 row.rest={sharedRevision:(await trip.read()).revision,scope:mine.rest,muted:mine.muted}
 assert.equal(row.rest.sharedRevision,1)
}
export default async function run(lab,widths=[1536,390,320,768]){
 const actor=await client(lab,2)
 const blank=await actor('/v1/trips',{title:'Ngày chưa định',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',operationId:lab.hash(lab.run+'undated').slice(0,20),startDate:null,endDate:null,savedPlaceIds:[]})
 const trips=await set(lab,lab.run)
 const rows=[]
 try{
  for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
   const row={width}
   const p=await lab.open({width,height,mobile:width<900,clock})
   try{
    await lab.login(p,2)
    await calendar(p,trips.soon,blank,row)
    await notice(p,lab,trips,row)
    await rest(p,lab,trips.soon,row)
    rows.push(row)
    await lab.save('today',rows)
   }catch(e){
    await lab.shot(p,'error')
    await lab.save('attempt',{row,text:(await p.locator('body').innerText()).slice(-430)})
    throw e
   }finally{await p.context().close()}
  }
 }finally{for(const trip of Object.values(trips))await trip.index.delete()}
 return rows.map(r=>r.width)
}
