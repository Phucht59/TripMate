import assert from 'node:assert/strict'
import {btn,see,sizes} from './finance.mjs'
import {client} from './client.mjs'
import {clock} from './fixture.mjs'
import {settle} from './layers.mjs'
import {tripIntent} from '../../packages/api-contract/search.ts'

const groups=[
 [['Cà phê ven hồ Đà Lạt','ca phe ven ho da lat','cà phê bên hồ ở Đà Lạt','Đà Lạt cà phê ven hồ'],['thanh-thuy','thuy-ta']],
 [['Bún bò Huế','Bún bò ở Huế','Huế bún bò'],['bun-bo-o-chi','bun-bo-quan-cam','di-gai-bun-bo-hue']],
 [['Mưa ở Hội An','Hội An ngày mưa','Ngày mưa ở Hội An'],['bao-tang-gom-su-mau-dich','bao-tang-van-hoa-dan-gian','nha-co-tan-ky']],
 [['Đà Nẵng 2 ngày','2 ngày tại Đà Nẵng','2 ngay da nang'],[]],
]
const ids=p=>p.locator('main a[href^="/places/"]').evaluateAll(links=>links.map(a=>a.pathname.slice(8)))
async function find(p,v){
 const q=p.getByRole('searchbox')
 await q.fill(v)
 await q.press('Enter')
 await settle(p)
}
export async function terms(p){
 const queries={}
 const d=p.getByRole('dialog')
 for(const [[first,...extra],places] of groups){
  for(const query of [first,...extra]){
   if(query===first){
    if(await p.getByRole('searchbox').inputValue())await find(p,'')
    await p.getByRole('searchbox').click()
    await btn(p,first).click()
   }else await find(p,query)
   assert.equal(await p.getByRole('searchbox').inputValue(),query)
   if(places.length){
    await see(p,places.length+' điểm có ghim')
    await p.locator('main a[href="/places/vn-'+places[0]+'"]').first().waitFor()
    await settle(p)
    const results=(await ids(p)).sort()
    assert.deepEqual(results,places.map(x=>'vn-'+x).sort(),query)
    if(query.toLowerCase().includes('mưa')){
     await see(p,'Đây là gợi ý trong nhà. Hãy kiểm tra thời tiết trước khi đi.')
     await see(p,'Hai bảo tàng trong ngày')
    }
    queries[query]=results
   }else{
    const sample=p.locator('.tm-sample-open').filter({hasText:'Từ bán đảo ra phố biển'}).first()
    await see(sample,'2 ngày')
    await sample.click()
    await d.locator('.tm-sample-times li').nth(3).waitFor()
    const stops=await d.locator('.tm-sample-times li').allTextContents()
    assert.equal(stops.length,4)
    assert(stops.some(s=>s.includes('Ngày 2')))
    queries[query]=stops
    await btn(d,'Đóng').click()
    await d.waitFor({state:'hidden'})
   }
  }
 }
 assert.equal(tripIntent('Hội An mua quà',['Hội An']).rain,false)
 assert.equal(tripIntent('3 ngày tại Huế',['Huế']).days,3)
 return queries
}
async function filters(p,lab,width){
 const query='cà phê Đà Lạt dưới 50k'
 const open=async()=>{await btn(p,'Xem tất cả bộ lọc').click();await field.waitFor();await settle(p)}
 const d=p.getByRole('dialog',{name:'Bộ lọc'})
 const field=d.getByRole('combobox',{name:'Điểm đến'})
 const category=btn(d,'Cà phê & Chill')
 const show=btn(d,'Xem kết quả')
 const closed=()=>d.waitFor({state:'hidden'})
 const cards=async()=>{
  await p.locator('.tm-category-results>section>.tm-category-venues .tm-venue-price').nth(1).waitFor()
  await settle(p)
  assert.equal(await p.getByRole('searchbox').inputValue(),query)
  return p.locator('.tm-category-venues a[href^="/places/"]').evaluateAll(links=>links.map(a=>a.pathname))
 }
 await find(p,query)
 const initial=await cards()
 assert.equal(new Set(initial).size,4)
 await open()
 assert.equal(await field.locator('option:checked').innerText(),'Theo từ khóa · Đà Lạt')
 const order=await Promise.all([field,category,show].map(async b=>(await b.boundingBox()).y))
 assert(order[0]<order[1]&&order[1]<order[2])
 await btn(d,'Đóng').focus()
 await p.keyboard.press('Tab')
 assert(await field.evaluate(e=>e===document.activeElement))
 const tabs=[]
 for(let i=0;i<15;i++){
  await p.keyboard.press('Tab')
  tabs.push(await p.evaluate(()=>document.activeElement.innerText?.slice(0,32)))
  if(await show.evaluate(e=>e===document.activeElement))break
 }
 assert(tabs.includes('Cà phê & Chill'))
 assert.equal(tabs.at(-1),'Xem kết quả')
 await lab.shot(p,'filters-'+width)
 await field.selectOption('Đà Lạt')
 await category.click()
 await closed()
 assert.deepEqual(await cards(),initial)
 await open()
 assert.equal(await field.inputValue(),'Đà Lạt')
 await show.click()
 await closed()
 await btn(p,'Bỏ lọc · Đà Lạt').click()
 await btn(p,'Cà phê & Chill ×').waitFor()
 assert.deepEqual(await cards(),initial)
 await open()
 assert.equal(await field.inputValue(),'')
 assert.equal(await field.locator('option:checked').innerText(),'Theo từ khóa · Đà Lạt')
 await show.click()
 await closed()
 await btn(p,'Cà phê & Chill ×').click()
 assert.deepEqual(await cards(),initial)
 return {order,tabs,initial}
}
async function sample(p,lab,width,owner){
 await find(p,'da lat')
 await p.locator('button.tm-sample-open').first().click()
 const d=p.getByRole('dialog')
 await see(d,'Một buổi sáng quanh hồ')
 await see(d,'07:00–10:45')
 assert.equal(await d.locator('.tm-sample-times li').count(),3)
 await lab.shot(p,'morning-'+width)
 await d.getByRole('link',{name:'Dùng lịch này'}).click()
 const sample=p.locator('.tm-sample-create')
 const field=sample.getByRole('checkbox')
 const dest=p.locator('[name=destination]')
 const undated=p.getByRole('checkbox',{name:'Chưa chốt ngày'})
 await see(sample,'Buổi chiều còn trống')
 const check=async on=>{
  assert.equal(await field.isEnabled(),on)
  assert.equal(await field.isChecked(),on)
  assert.equal(await sample.locator('li').count(),on?3:0)
 }
 await check(true)
 await dest.fill('Hà Nội')
 await btn(p,'Trong ngày').click()
 await check(false)
 await dest.fill('Đà Lạt')
 await check(true)
 await undated.check()
 await check(false)
 await undated.uncheck()
 await btn(p,'Trong ngày').click()
 await check(true)
 const response=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/v1/trips'))
 await btn(p,'Tạo chuyến đi').click()
 const r=await response
 assert.equal(r.status(),200)
 const cmd=r.request().postDataJSON()
 const {id}=await r.json()
 await p.waitForURL('**/trips/'+id+'/**')
 const add=btn(p,'Thêm hoạt động')
 await add.waitFor()
 const plan=await owner('/v1/trips/'+id)
 const items=plan.activities.map(s=>[s.placeId,s.time,s.visit.minutes])
 assert.deepEqual(items,[['da-lat','07:00',75],['vn-banh-can-tang-bat-ho','08:45',45],['vn-thuy-ta','10:00',45]])
 const end=Math.max(...items.map(([,time,dwell])=>Number(time.slice(0,2))*60+Number(time.slice(-2))+dwell))
 assert.equal(end,645)
 await add.click()
 await p.getByRole('textbox',{name:'Hoạt động',exact:true}).first().waitFor()
 const stale=[]
 for(const [patch,status] of [[{firstPlaceId:'hoi-an'},409],[{destination:'Hà Nội'},409],[{agenda:cmd.agenda.map((s,i)=>i===2?{...s,placeId:'hoi-an'}:s)},409],[{startDate:null,endDate:null},422]]){
  const operationId=lab.hash(id+JSON.stringify(patch)).slice(0,20)
  await owner('/v1/trips',{...cmd,operationId,...patch},'POST',status)
  stale.push({patch,status})
 }
 return {items,end,stale}
}
export default async function verify(lab,widths=[390,1536,320,768]){
 const checks=[]
 const owner=await client(lab,0)
 for(const width of widths){
  const height=sizes.find(s=>s[0]===width)[1]
  const p=await lab.open({width,height,mobile:width<1000,clock})
  try{
   await lab.login(p,0)
   await p.goto('/explore')
   const entry={width,queries:await terms(p)}
   checks.push(entry)
   await lab.save('search',checks)
   entry.filters=await filters(p,lab,width)
   await lab.save('search',checks)
   entry.sample=await sample(p,lab,width,owner)
   await lab.save('search',checks)
  }finally{await p.context().close()}
 }
 return checks.map(row=>row.width)
}
