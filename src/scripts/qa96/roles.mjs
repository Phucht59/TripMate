import assert from 'node:assert/strict'
import {btn,textBox,see,sizes} from './finance.mjs'
import {rangeTrip} from './merge.mjs'
import {client} from './client.mjs'
import {pick} from './today.mjs'
const shift=(date,n)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10)
const localDay=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10)
const need=p=>btn(p,'Cần giúp?')
const panel=p=>p.locator('.tm-help-panel')
const map=p=>btn(p,'Bản đồ dấu chân')
async function help(p,lab,row,role,expectation,quiet=false){
 await need(p).click()
 const d=panel(p)
 const prompt=d.locator('summary').filter({hasText:'Sao mình không sửa được?'})
 await prompt.click()
 const answer=await d.locator('details[open] p').first().innerText()
 assert.match(answer,expectation)
 assert.doesNotMatch(answer,/sổ chi phí|Nhờ chủ chuyến/)
 const toggle=d.getByRole('switch')
 if(quiet){
  if(await toggle.getAttribute('aria-checked')!=='true'&&!await toggle.isChecked())await toggle.click()
  assert(await toggle.isChecked())
 }
 row.help.push({role,answer,quiet})
 await lab.shot(p,'help-'+role+'-'+row.width)
 const target=d.locator('details[open] button.tm-help-action')
 await target.click()
 await d.waitFor({state:'hidden'})
 assert(await p.evaluate(()=>document.activeElement?.matches('[data-memory-map],a[href$="/planner"]')))
}
async function memories(lab,t,p,q,r,row){
 const [owner,peer,viewer]=await Promise.all([0,1,2].map(i=>client(lab,i)))
 const path='/v1/memories?tripId='+t.id
 const album='/trips/'+t.id+'/memories'
 await p.goto(album)
 await map(p).click()
 await see(p,'Khi chuyến đi bắt đầu')
 await help(p,lab,row,'upcoming',/chưa bắt đầu/)
 await btn(p,'Album').click()
 await see(p,'Ảnh bạn đăng kèm chuyến đi')
 assert.equal((await owner(path)).items.length,0)
 await r.goto(album)
 await see(r,'Kỷ niệm không khả dụng')
 assert.equal(await map(r).count(),0)
 await help(r,lab,row,'viewer',/Chỉ xem.*không mở được/,true)
 await p.clock.fastForward(86400000)
 await p.goto('/today')
 await p.locator('.tm-today-header summary').waitFor()
 await pick(p,t)
 await btn(p,'Đã ghé').click()
 await btn(p,'Đóng').click()
 assert.equal((await owner(path)).items.length,0)
 await btn(p,'Đã ghé').click()
 await btn(p,'Lưu kỷ niệm riêng').click()
 await btn(p,'Hoàn tác').waitFor()
 await p.goto(album)
 await map(p).click()
 await see(p,'1 lần ghé tại Hồ Xuân Hương')
 await help(p,lab,row,'active',/Sau khi đến nơi/,true)
 await btn(p,'Album').click()
 await btn(p,'Thêm ảnh hoặc ghi chú').click()
 const note='Sáng yên tĩnh bên hồ'
 await p.locator('dialog input[type=file]').setInputFiles('apps/web/public/assets/catalog/da-lat.webp')
 await textBox(p,'Ghi chú riêng').fill(note)
 await btn(p,'Lưu kỷ niệm').click()
 await p.getByRole('dialog',{name:'Lưu kỷ niệm'}).waitFor({state:'hidden'})
 await see(p.locator('.tm-memory-home'),note)
 await p.reload()
 await see(p,note)
 const photo=p.locator('.tm-memory-home img[alt*="Ảnh 1 trên 1"]')
 await photo.scrollIntoViewIfNeeded()
 await photo.evaluate(el=>el.decode())
 const mine=(await owner(path)).items
 assert.equal(mine.length,1)
 assert.deepEqual([mine[0].placeId,mine[0].note,mine[0].mediaIds.length],['da-lat',note,1])
 const url='/v1/memories/'+mine[0].id+'/media/'+mine[0].mediaIds[0]
 for(const actor of [peer,viewer]){
  assert.deepEqual((await actor(path)).items,[])
  await actor(url,undefined,'GET',404)
 }
 await q.goto(album)
 await map(q).click()
 await see(q,'Đánh dấu Đã ghé trong Hôm nay')
 assert(!(await q.locator('main').innerText()).includes(note))
 await p.clock.fastForward(3*86400000)
 await p.reload()
 await map(p).click()
 await see(p,'1 lần ghé tại Hồ Xuân Hương')
 await help(p,lab,row,'past',/Sửa lịch trình không tạo thêm/,true)
 row.memories={confirmed:mine.length,photos:mine[0].mediaIds.length,others:[404,404]}
}
async function roles(lab,t,p,q,r,row){
 const [owner,buddy,viewer]=await Promise.all([0,1,2].map(i=>client(lab,i)))
 const api='/v1/trips/'+t.id,overview=api+'/expenses/overview'
 const path='/trips/'+t.id
 await p.goto(path+'/members')
 await btn(p,'Quyền từng vai trò').click()
 const guide=await p.locator('#trip-role-guide').innerText()
 for(const term of ['Biên tập viên','Chỉ xem','Quyền quản lý quỹ được cấp riêng','không tự thêm người vào nhóm chat'])assert(guide.includes(term))
 await btn(p,'Chia sẻ').click()
 const d=p.getByRole('dialog',{name:'Chia sẻ chuyến đi'})
 await see(d,'khi có quyền truy cập')
 await see(d,'đã bị thu hồi')
 await btn(d,'Đóng').click()
 const cmd={action:'set-time-lock',operationId:lab.hash(t.id+'change').slice(0,20),baseRevision:1,stopId:(await t.read()).activities[0].id,locked:true}
 await viewer(overview,undefined,'GET',404)
 await viewer(api+'/members',undefined,'GET',404)
 await viewer(api+'/apply',cmd,'POST',403)
 const manager=async(on)=>{
  await q.goto(path+'/expenses')
  await see(q,'Đã chi chung')
  assert.equal((await buddy(overview)).canManage,on)
  if(on)await btn(q,'Đặt ngân sách').waitFor()
  else assert.equal(await btn(q,'Đặt ngân sách').count(),0)
 }
 await manager(false)
 await p.goto(path+'/expenses')
 await p.locator('summary').filter({hasText:'Quyền quản lý quỹ'}).click()
 await btn(p,'Cấp quyền').click()
 await see(p,'Quyền sửa lịch giữ nguyên')
 await btn(p,'Cấp quyền quản lý quỹ').click()
 await p.getByRole('dialog').waitFor({state:'hidden'})
 await manager(true)
 await buddy(api+'/apply',cmd,'POST',403)
 await q.goto(t.url)
 await see(q,'Cà phê Tùng')
 assert.equal(await btn(q,/Chi tiết 09:15/).count(),0)
 await lab.shot(q,'fund-'+row.width)
 const change=async role=>{
  const who=(await owner(api+'/members')).items.find(m=>m.uid===t.users[1])
  await owner(api+'/members/'+who.uid,{role,grantVersion:who.grantVersion},'PUT')
 }
 await change('EDITOR')
 await manager(false)
 await q.goto(t.url)
 await btn(q,/Chi tiết 09:15/).waitFor()
 const reply=await buddy(api+'/apply',cmd)
 assert.equal(reply.revision,2)
 await q.reload()
 await btn(q,/Chi tiết 09:15/).waitFor()
 await change(null)
 await q.reload()
 await see(q,'Chuyến đi không còn khả dụng')
 assert.equal(await btn(q,/Chi tiết 09:15/).count(),0)
 assert(!(await q.locator('main').innerText()).includes('Cà phê Tùng'))
 await buddy(api,undefined,'GET',404)
 await buddy(api+'/apply',cmd,'POST',404)
 await buddy(overview,undefined,'GET',404)
 assert((await t.read()).activities[0].timeLocked)
 row.permissions={viewer:403,manager:403,editor:200,revoked:404,revokedWallet:404}
 await lab.shot(q,'revoke-'+row.width)
}
export default async function suite(lab,widths=[1536,390,320,768]){
 const rows=[]
 const today=localDay()
 for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
  const row={width,help:[]}
  const t=await rangeTrip(lab,lab.run+'roles'+width,{start:today,trip:{title:'Bên hồ '+width,endDate:shift(today,1)}})
  const [p,q,r]=await Promise.all([0,1,2].map(i=>lab.open({width,height,mobile:width<900,clock:shift(today,i?0:-1)+'T08:30:00+07:00'})))
  try{
   await lab.login(p,0)
   await lab.login(q,1)
   await lab.login(r,2)
   await memories(lab,t,p,q,r,row)
   await roles(lab,t,p,q,r,row)
   rows.push(row)
   await lab.save('roles',rows)
  }catch(error){
   for(const [i,page] of [p,q,r].entries())await lab.shot(page,'error-'+i)
   await lab.save('attempt',{row,views:await Promise.all([p,q,r].map(async page=>(await page.locator('body').innerText()).slice(-400)))})
   throw error
  }finally{for(const page of [p,q,r])await page.context().close()}
 }
 return rows.map(r=>r.width)
}
