import assert from 'node:assert/strict'
import {clock,generate,mockMap} from './fixture.mjs'
import {btn,textBox,see} from './finance.mjs'
const sizes=[[1536,699],[390,844],[320,700],[768,1024],[1199,900],[1200,800]]
const location=p=>p.locator('summary').filter({hasText:'Địa điểm'}).last()
const detail=p=>btn(p,/Chi tiết 09:15/)
const title=p=>textBox(p,'Hoạt động')
const time=p=>textBox(p,'Giờ bắt đầu')
const dismiss=p=>btn(p,/^Đóng chi tiết$|^Đóng$/)
const field=(p,n)=>p.getByRole('spinbutton',{name:n})
const state=async p=>({title:await title(p).inputValue(),time:await time(p).inputValue(),
  overflow:await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),
  label:await location(p).innerText()})
async function byName(p){
 await location(p).click()
 await btn(p,'Đổi địa điểm').click()
 const box=textBox(p,'Địa điểm')
 await box.fill('Thủy Tạ')
 await btn(p,'Thủy Tạ').click()
}
async function byMap(p,lab,width){
 await location(p).click()
 await btn(p,'Chỉnh ghim').click()
 const d=p.getByRole('dialog',{name:'Di chuyển ghim'})
 await d.getByRole('searchbox').fill('Thủy Tạ Đà Lạt')
 assert(await btn(d,'Dùng vị trí này').isDisabled())
 await btn(d,'Tìm tọa độ').click()
 await btn(d,/Nhà hàng Thủy Tạ.*Đà Lạt/).waitFor()
 assert(await btn(d,/Thủy Tạ.*Hà Nội/).isVisible())
 await lab.shot(p,'map-'+width)
 await btn(d,/Nhà hàng Thủy Tạ.*Đà Lạt/).click()
 await btn(d,'Dùng vị trí này').click()
 await d.waitFor({state:'hidden'})
}
async function discard(p,save=false){
 const dialog=p.getByRole('dialog',{name:'Bỏ thay đổi chưa lưu?'})
 await btn(dialog,save?'Tiếp tục sửa':'Bỏ thay đổi').click()
 await dialog.waitFor({state:'hidden'})
}
async function delay(p){
 const tools=btn(p,'Điều chỉnh ngày')
 if(await tools.getAttribute('aria-expanded')!=='true')await tools.click()
 await btn(p,'Báo trễ giờ').click()
 await field(p,/Trễ bao nhiêu/).waitFor()
}
export async function identity(lab){
 const results=[]
 for(const [width,height] of sizes){
  const trip=await generate(lab,lab.run+'-replace-'+width)
  const p=await lab.open({width,height,clock,mobile:width<1000,scheme:width===768||width===1199?'light':'dark',motion:width===320?'reduce':'no-preference'})
  const peer=await lab.open({width:390,height:844,clock,mobile:true})
  try{
   await mockMap(p)
   await lab.login(p,0)
   await lab.login(peer,1)
   await peer.goto(trip.url)
   await see(peer,'Cà phê Tùng')
   await p.goto(trip.url)
   await detail(p).click()
   await see(p,'07:00–22:00')
   await byMap(p,lab,width)
   const search=await state(p)
   assert.equal(search.title,'Nhà hàng Thủy Tạ')
   assert.equal(search.time,'09:15')
   assert.equal(search.overflow,0)
   await see(p,'Ghim tự đặt')
   await time(p).fill('08:00')
   await see(p,'Dự kiến · Nhà hàng Thủy Tạ')
   await lab.shot(p,'conflict-'+width)
   await btn(p,'Vẫn lưu lịch trùng').waitFor()
   await time(p).fill('09:15')
   await dismiss(p).click()
   await discard(p)
   await title(p).waitFor({state:'hidden'})
   assert.equal((await trip.read()).revision,1)
   await detail(p).click()
   assert.equal(await title(p).inputValue(),'Cà phê Tùng')
   await title(p).fill('Gặp bạn')
   await byName(p)
   assert.equal(await title(p).inputValue(),'Gặp bạn')
   await see(p,'Ngoài giờ niêm yết')
   await btn(p,/Dùng tên địa điểm/).click()
   assert.equal(await title(p).inputValue(),'Thủy Tạ')
   await btn(p,/Giữ tên cũ/).click()
   assert.equal(await title(p).inputValue(),'Gặp bạn')
   await dismiss(p).click()
   await discard(p)
   await title(p).waitFor({state:'hidden'})
   await detail(p).click()
   await byName(p)
   const change=await state(p)
   assert.equal(change.title,'Thủy Tạ')
   assert.equal(change.time,'09:15')
   assert.equal(change.overflow,0)
   await p.locator('.tm-visit-advice').scrollIntoViewIfNeeded()
   await lab.shot(p,'venue-'+width)
   await btn(p,'Lưu thay đổi').click()
   await title(p).waitFor({state:'hidden'})
   const saved=await trip.read()
   const {title:name,placeId,time:at,visit}=saved.activities[1]
   assert.deepEqual([name,placeId,at,visit.minutes],['Thủy Tạ','vn-thuy-ta','09:15',60])
   await p.reload()
   await btn(p,/Chi tiết 09:15 Thủy Tạ/).waitFor()
   await peer.reload()
   await see(peer,'Thủy Tạ')
   assert(!(await peer.locator('main').innerText()).includes('Cà phê Tùng'))
   if(width===1536)await lab.shot(peer,'venue-peer')
   await delay(p)
   await field(p,/Dự trù/).fill('5')
   await see(p,'Thủy Tạ · 09:50')
   assert((await p.getByRole('dialog').innerText()).includes('10:00–23:00'))
   await btn(p,'Giữ lịch cũ').click()
   await p.getByRole('dialog').waitFor({state:'hidden'})
   assert.deepEqual(await trip.read(),saved)
   results.push({width,height,search,change,saved:{name,placeId,at,visit},peer:true,cancelled:true})
   await lab.save('replace',results)
  }catch(e){await lab.shot(p,'error-'+width);throw e}
  finally{await p.context().close();await peer.context().close()}
 }
 return results.length
}
export async function lateness(lab){
 const results=[]
 for(const mode of ['absorb','shift','cancel']){
  const trip=await generate(lab,lab.run+'-delay-'+mode)
  const p=await lab.open({clock}),peer=await lab.open({width:390,height:844,mobile:true,clock})
  try{
   await lab.login(p,0)
   await lab.login(peer,1)
   await peer.goto(trip.url)
   await see(peer,'09:15')
   await p.goto(trip.url)
   await delay(p)
   const d=p.getByRole('dialog')
   const minutes=field(p,/Trễ bao nhiêu/),travel=field(p,/Dự trù/)
   const submit=btn(p,/Xác nhận dời giờ/)
   const checks=[]
   await travel.fill('5')
   if(mode==='absorb'){
    for(const [target,inputs,max,min] of [[minutes,['','0','1000','-2','1.5','1','720','721'],720,1],[travel,['','0','-1','2.5','1440','1441'],1440,0]]){
     for(const input of inputs){
      await target.fill(input)
      const invalid=input==='' || +input<min || +input>max || !Number.isInteger(+input)
      assert.equal(await target.getAttribute('aria-invalid'),String(invalid))
      if(invalid)assert(await submit.isDisabled())
      checks.push({field:min?'minutes':'travel',input,invalid,enabled:await submit.isEnabled()})
     }
     await target.fill(min?'45':'5')
    }
   }
   const previous=await trip.read()
   if(mode==='cancel')await travel.fill('15')
   const finishes=[await btn(p,'Tận dụng giờ trống').innerText(),await btn(p,'Dời cả phần sau').innerText()]
   assert(finishes[0].includes(mode==='cancel'?'11:00':'10:50'))
   assert(finishes[1].includes('11:00'))
   if(mode==='shift')await btn(p,'Dời cả phần sau').click()
   const preview=await d.innerText()
   assert(preview.includes(mode==='shift'?'Còn 10 phút dự phòng':'Không còn thời gian dự phòng'))
   await lab.shot(p,'delay-'+mode)
   if(mode==='cancel')await btn(p,'Giữ lịch cũ').click()
   else await submit.click()
   await d.waitFor({state:'hidden'})
   const saved=await trip.read()
   if(mode==='cancel'){
    assert.deepEqual(previous,saved)
    assert.equal((await trip.root.collection('audit').get()).size,0)
   }
   const times=saved.activities.map(a=>a.time)
   assert.deepEqual(times,mode==='cancel'?['08:00','09:15']:['08:45',mode==='shift'?'10:00':'09:50'])
   await peer.reload()
   for(const stamp of times)await see(peer,stamp)
   await lab.shot(peer,'delay-peer-'+mode)
   results.push({mode,checks,finishes,times,peer:true})
   await lab.save('delays',results)
  }catch(e){await lab.shot(p,'delay-error');throw e}
  finally{await p.context().close();await peer.context().close()}
 }
 return results.length
}
export default async function planner(lab){
 await identity(lab)
 await lateness(lab)
 await external(lab)
}
export async function external(lab,widths=[1536,390,320,768]){
 const results=[]
 for(const [width,height] of sizes.filter(([width])=>widths.includes(width))){
  const p=await lab.open({width,height,mobile:width<900,clock})
  const q=await lab.open({clock})
  try{
   await lab.login(p,0)
   await lab.login(q,1)
   await mockMap(p)
   for(const kind of ['search','custom','pin']){
    const f=await generate(lab,lab.run+kind+width)
    await p.goto(f.url)
    await detail(p).click()
    if(kind==='custom')await title(p).fill('Gặp bạn')
    if(kind==='pin'){
     await location(p).click()
     await btn(p,'Chỉnh ghim').click()
     const d=p.getByRole('dialog',{name:'Di chuyển ghim'})
     const pin=btn(d,'Di chuyển ghim')
     await pin.focus()
     await p.keyboard.press('ArrowRight')
     await btn(d,'Dùng vị trí này').click()
     await d.waitFor({state:'hidden'})
    }else await byMap(p,lab,width)
    const expected=kind==='search'?'Nhà hàng Thủy Tạ':kind==='custom'?'Gặp bạn':'Cà phê Tùng'
    assert.equal(await title(p).inputValue(),expected)
    await time(p).fill('08:00')
    await see(p,'Dự kiến · '+expected)
    await time(p).fill('09:15')
    await btn(p,'Lưu thay đổi').click()
    await title(p).waitFor({state:'hidden'})
    const saved=await f.read()
    const stop=saved.activities.find(a=>a.time==='09:15')
    assert.equal(saved.revision,2)
    assert.equal(stop.title,expected)
    assert(!stop.placeId)
    assert.equal(stop.coordinates.length,2)
    if(kind!=='pin'){
     assert.deepEqual(stop.coordinates,[11.940009,108.442085])
     assert.match(stop.location,/Nhà hàng Thủy Tạ/)
     assert(!JSON.stringify(saved).includes('Cà phê Tùng'))
    }else assert.match(stop.location,/Cà phê Tùng/)
    await p.reload()
    await detail(p).click()
    assert.equal(await title(p).inputValue(),expected)
    await q.goto(f.url)
    await see(q,expected)
    if(kind!=='pin')assert(!(await q.locator('main').innerText()).includes('Cà phê Tùng'))
    await lab.shot(q,'peer-'+kind+'-'+width)
    await lab.shot(p,'saved-'+kind+'-'+width)
    results.push({kind,width,revision:saved.revision,title:stop.title,pin:stop.coordinates,label:stop.location})
    await lab.save('external',results)
   }
  }catch(e){
   await lab.save('attempt',{width,count:results.length,text:(await p.locator('body').innerText()).slice(-550),peer:(await q.locator('body').innerText()).slice(-240)})
   await lab.shot(p,'failure')
   throw e
  }finally{await p.context().close();await q.context().close()}
 }
 return results.length
}
