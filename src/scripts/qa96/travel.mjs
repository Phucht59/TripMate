import assert from 'node:assert/strict'
import {clock,generate} from './fixture.mjs'
import {btn,see,sizes} from './finance.mjs'
export async function routes(p,seconds=166){
 const calls=[]
 await p.route('**/route?json=*',route=>{
  const body=JSON.parse(new URL(route.request().url()).searchParams.get('json'))
  const coordinates=body.locations.map(pt=>[pt.lon,pt.lat])
  calls.push(body.costing)
  return route.fulfill({json:{code:'Ok',routes:[{duration:typeof seconds==='function'?seconds(body):seconds,distance:1060,geometry:{coordinates}}],waypoints:[{distance:0},{distance:0}]}})
 })
 return calls
}
async function tools(p){
 const menu=btn(p,'Điều chỉnh ngày')
 if(await menu.getAttribute('aria-expanded')!=='true')await menu.click()
}
export async function openOptimize(p){
 await tools(p)
 await btn(p,'Tối ưu tuyến').click()
 const popup=p.getByRole('dialog',{name:'Tối ưu lịch trình'})
 await popup.waitFor()
 return popup
}
export const close=async d=>{
 await btn(d,'Đóng').click()
 await d.waitFor({state:'hidden'})
}
async function test(p,lab,f,width){
 const calls=await routes(p)
 await lab.login(p,0)
 await p.goto(f.url)
 const popup=await openOptimize(p)
 await see(popup,'Giữ lịch hiện tại')
 await see(popup,'07:00–22:00')
 await see(popup,/Chưa xác nhận giờ theo ngày ghé/)
 await lab.shot(p,'optimized-'+width)
 assert.equal(await popup.locator('.tm-visit-advice a').getAttribute('href'),'https://dalat.vn/vi/caphetungdl')
 await close(popup)
 await tools(p)
 const count=calls.length
 await btn(p,'Báo trễ giờ').click()
 const d=p.getByRole('dialog',{name:'Tính lại khi trễ'})
 const travel=p.getByRole('spinbutton',{name:/Dự trù/})
 const use=btn(d,'Dùng ước tính từ Tối ưu')
 const submit=btn(d,/Xác nhận dời giờ/)
 await use.waitFor()
 await see(d,'Ô tô · Valhalla · ≈ 3 phút')
 assert.equal(await travel.inputValue(),'')
 assert(await submit.isDisabled())
 await use.click()
 await see(d,'Cà phê Tùng · 09:48')
 assert.equal(await travel.inputValue(),'3')
 await lab.shot(p,'selected-'+width)
 await travel.fill('5')
 await see(d,'Cà phê Tùng · 09:50')
 assert.equal(await travel.inputValue(),'5')
 await use.click()
 assert.equal(await travel.inputValue(),'3')
 await btn(d,'Tự nhập thời gian').click()
 assert.equal(await travel.inputValue(),'5')
 await travel.fill('')
 await use.click()
 assert.equal(calls.length,count)
 if(width===390||width===320){
  await p.clock.fastForward(900001)
  await see(d,/Tuyến đã đổi hoặc hết hạn/)
  assert.equal(await travel.inputValue(),'')
  assert(await submit.isDisabled())
  assert.equal(await use.count(),0)
  await travel.fill('7')
  await see(d,'Cà phê Tùng · 09:52')
  await lab.shot(p,'expired-'+width)
  await btn(d,'Giữ lịch cũ').click()
  await d.waitFor({state:'hidden'})
  assert.equal((await f.read()).revision,1)
 }else{
  const submitRequest=p.waitForRequest(r=>r.postData()?.includes('delay-day'))
  await submit.click()
  const request=await submitRequest
  assert.equal((await request.response()).status(),200)
  await d.waitFor({state:'hidden'})
  const after=await f.read()
  assert.equal(after.revision,2)
  assert.deepEqual(after.activities.map(a=>a.time),['08:45','09:48'])
 }
 return {width,calls,additional:calls.length-count,revision:(await f.read()).revision}
}
export default async function check(lab,widths=[1536,390,320,768]){
 const rows=[]
 for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
  const trip=await generate(lab,lab.run+'travel'+width)
  const p=await lab.open({width,height,mobile:width<900,clock})
  try{
   rows.push(await test(p,lab,trip,width))
   await lab.save('travel',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{text:(await p.locator('body').innerText()).slice(-750)})
   throw e
  }finally{await p.context().close()}
 }
 return rows
}
