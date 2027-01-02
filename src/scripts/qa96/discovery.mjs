import assert from 'node:assert/strict'
import {btn,see,sizes,textBox} from './finance.mjs'
import {rangeTrip} from './merge.mjs'
import {clock} from './fixture.mjs'
import {client} from './client.mjs'
import {cafes,settle} from './layers.mjs'
import {stable,measure} from './map.mjs'

const term='cà phê Đà Lạt dưới 50k'
const callout='.tm-place-callout a[href="/places/vn-ca-phe-tung"]'
export default async function verify(lab,widths=[390,1536,320,768]){
 const results=[]
 const companion=await client(lab,1)
 for(const width of widths){
  const height=sizes.find(s=>s[0]===width)[1]
  const p=await lab.open({width,height,mobile:width<1000,clock})
  const f=await rangeTrip(lab,lab.run+'-E2-'+width,{trip:{title:'Cà phê cuối tuần '+width},second:{title:'Thủy Tạ',placeId:'vn-thuy-ta'}})
  const writes=[]
  const report={width,steps:[]}
  const step=s=>report.steps.push(s)
  const d=p.getByRole('dialog')
  try{
   await lab.login(p,0)
   await p.getByRole('link',{name:'Khám phá',exact:true}).first().click()
   p.on('request',r=>{
    if(r.method()==='POST'&&r.url().includes('/trips/'+f.id+'/apply'))writes.push(r.postDataJSON())
   })
   const q=p.getByRole('searchbox')
   await q.fill(term)
   await q.press('Enter')
   await p.locator('.tm-category-results>section>.tm-category-venues .tm-venue-price').nth(1).waitFor()
   assert.equal(await p.getByLabel('Phạm vi mức chi').inputValue(),'person')
   await btn(p,'So sánh').click()
   await cafes(p)
   assert.equal(await d.locator('input[type=text]').inputValue(),'50.000')
   step('under-50000')
   const arrival=d.locator('input[type=time]')
   for(const time of ['10:30','22:30','10:30']){
    await arrival.fill(time)
    const tung=d.getByRole('region',{name:'Cà phê Tùng'})
    const thuy=d.getByRole('region',{name:'Thủy Tạ'})
    await see(tung,time==='10:30'?'Trong giờ niêm yết':'Ngoài giờ niêm yết')
    await see(thuy,'Trong giờ niêm yết')
    await see(tung,'Tùy món')
    await see(thuy,'Vượt mức chi')
   }
   await p.keyboard.press('Escape')
   await d.waitFor({state:'hidden'})
   await settle(p)
   assert.equal(new URL(p.url()).pathname,'/explore')
   assert.equal(await q.inputValue(),term)
   assert(await btn(p,'So sánh').evaluate(e=>e===document.activeElement))
   step('compare-escape')
   await btn(p,'Bỏ điều kiện · dưới 50k').click()
   await btn(p,'Bỏ điều kiện · cà phê').click()
   await btn(p,/Xem trên bản đồ · Cà phê Tùng/).click()
   const map=p.locator('.tm-discover-page>.tm-atlas')
   await map.locator(callout).waitFor()
   await stable(p)
   const active=map.locator('.tm-map-pin[aria-pressed=true]')
   await active.waitFor()
   report.native=await active.getAttribute('aria-label')
   assert.match(report.native,/^Cà phê Tùng/)
   const cluster=btn(map,'Cà phê Tùng · 12 địa điểm gần nhau')
   // Larger viewports split the same pins into smaller clusters.
   const resize=!await cluster.isVisible()
   if(resize){
    await active.click()
    await map.locator('.tm-search-area:enabled').waitFor()
    await map.locator(callout).waitFor()
    await btn(map,'Bản đồ tổng quan').click()
    await p.setViewportSize({width:390,height:844})
   }
   await cluster.waitFor()
   await stable(p)
   await lab.shot(p,'before-cluster-'+width)
   await cluster.click()
   await map.locator('.tm-search-area:enabled').waitFor()
   await stable(p)
   if(resize){
    await p.setViewportSize({width,height})
    await map.locator(callout).waitFor()
    await active.waitFor()
    await stable(p)
   }
   const check=await measure(p,'E2-'+width)
   report.centers=Object.fromEntries(Object.entries(check.controls).map(([k,v])=>[k,v.center]))
   assert.equal(check.controls.add.center,'hit')
   await lab.shot(p,'cluster-'+width)
   step('tung-12')
   await btn(map,'Điểm tiếp theo').click()
   await map.locator(callout).waitFor({state:'hidden'})
   await btn(map,'Điểm trước').click()
   await map.locator(callout).waitFor()
   const add=map.locator('.tm-add-pin')
   for(const cancel of [true,false]){
    await add.click()
    await see(d,'Cà phê Tùng · Đà Lạt')
    const pick=d.getByRole('combobox',{name:'Chuyến đi',exact:true})
    await pick.waitFor()
    const choice=pick.locator('option[value="'+f.id+'"]')
    const load=btn(d,'Tải thêm chuyến đi')
    while(!await choice.count()&&await load.isVisible()){
     const n=await pick.locator('option').count()
     await load.click()
     await pick.locator('option').nth(n).waitFor({state:'attached'})
    }
    await pick.selectOption(f.id)
    await btn(d,/Ngày 2 ·/).click()
    const time=textBox(d,'Giờ bắt đầu')
    await time.fill('10:30')
    await time.press('Enter')
    await settle(p)
    assert.equal(writes.length,0)
    assert.equal((await f.read()).revision,1)
    if(cancel){
     await btn(d,'Đóng').click()
     await d.waitFor({state:'hidden'})
     await map.locator(callout).waitFor()
     step('cancel')
    }
   }
   await lab.shot(p,'confirm-'+width)
   if(width===390||width===1536){
    await p.route('**/v1/trips/'+f.id+'/apply',async r=>{
     assert.equal(new URL(r.request().url()).origin,lab.baseURL)
     const res=await r.fetch()
     assert.equal(res.status(),200)
     return r.abort('connectionreset')
    },{times:1})
    await btn(d,'Thêm vào lịch').click()
    await btn(d,'Kiểm tra và thử lại').waitFor()
    assert.equal((await f.read()).revision,2)
    await btn(d,'Kiểm tra và thử lại').click()
    step('lost-receipt')
   }else await btn(d,'Thêm vào lịch').click()
   await p.waitForURL('**/trips/'+f.id+'/planner**')
   await btn(p,/Chi tiết 10:30.*Cà phê Tùng/).waitFor()
   assert.equal(writes.length,1)
   assert.equal(writes[0].fields.placeId,'vn-ca-phe-tung')
   const plan=await f.read()
   const peer=await companion('/v1/trips/'+f.id)
   for(const stops of [plan.activities,peer.activities]){
    assert.equal(stops.length,3)
    const target=stops.find(s=>s.placeId==='vn-ca-phe-tung')
    assert.deepEqual([target.title,target.date,target.time],['Cà phê Tùng','2027-01-03','10:30'])
   }
   assert.equal(plan.revision,2)
   report.receipt={requests:writes.length,revision:plan.revision,peerId:peer.activities.find(s=>s.time==='10:30').placeId}
   step('planner')
   await lab.shot(p,'planner-'+width)
   results.push(report)
   await lab.save('discovery',results)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{report,text:(await p.locator('body').innerText()).slice(0,480)})
   throw e
  }finally{await p.context().close()}
 }
 return results.map(r=>[r.width,r.steps])
}
