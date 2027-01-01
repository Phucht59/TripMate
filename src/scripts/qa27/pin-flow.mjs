import assert from 'node:assert/strict'
import {btn,textBox,see} from '../qa96/finance.mjs'
import {clock,generate,mockMap} from '../qa96/fixture.mjs'
import {measure,frames} from './e36.mjs'
const query='Thủy Tạ Đà Lạt'
const title='Ăn sáng với bạn'
const cases=[
 {w:390,h:844,input:'touch',pick:0,back:'Escape',rotate:true},
 {w:1536,h:699,input:'keyboard',pick:1,back:'Back'},
 {w:844,h:390,input:'keyboard',pick:0,back:'Escape',long:true},
 {w:320,h:700,input:'touch',pick:1,back:'Back',large:true},
 {w:375,h:667,input:'touch',pick:0,back:'Escape',engine:'webkit',long:true},
]
export default async function pins(lab){
 const all=[]
 for(const item of cases){
  const {w,h,input,pick,back,rotate,engine='edge',large,long}=item
  const p=await lab.open({width:w,height:h,engine,clock,mobile:w<=844,scheme:large||long?'light':'dark'})
  const t=await generate(lab,'change-pin-'+w)
  const original=(await t.read()).activities[1]
  const result={...item,success:false}
  all.push(result)
  try{
   if(long)await p.route('https://photon.komoot.io/api/**',r=>r.fulfill({json:{features:[
    {geometry:{coordinates:[108.442085,11.940009]},properties:{name:'Quán Thủy Tạ',street:'Đường Yersin, đối diện quảng trường, lối xuống bờ hồ phía đông',city:'Đà Lạt',country:'Việt Nam'}},
    {geometry:{coordinates:[105.9,21.1]},properties:{name:'Quán Thủy Tạ',city:'Hà Nội',country:'Việt Nam'}},
   ]}}))
   else await mockMap(p)
   await lab.login(p,0)
   await p.goto(t.url)
   await btn(p,/Chi tiết 09:15/).click()
   const name=textBox(p,'Hoạt động')
   await name.fill(title)
   await p.locator('summary').filter({hasText:'Địa điểm'}).last().click()
   await btn(p,'Đổi địa điểm').click()
   const launch=btn(p,'Chọn trên bản đồ')
   await launch.click()
   const d=p.locator('.tm-picker')
   const search=d.getByRole('searchbox')
   await search.fill(query)
   if(rotate)await p.setViewportSize({width:844,height:390})
   if(large)await p.addStyleTag({content:'html{font-size:200% !important}'})
   await search.press('Enter')
   const rows=d.locator('.tm-pin-results button')
   await rows.nth(1).waitFor({state:'attached'})
   await frames(p)
   result.measures=await measure(d)
   await lab.shot(p,'choose-'+w)
   if(back==='Escape')await p.keyboard.press('Escape')
   else await p.goBack()
   await d.waitFor({state:'hidden'})
   assert.equal(new URL(p.url()).pathname,t.url)
   assert.equal(await name.inputValue(),title)
   await launch.click()
   assert.equal(await search.inputValue(),query)
   await search.press('Enter')
   await rows.nth(1).waitFor({state:'attached'})
   const choice=rows.nth(pick)
   if(input==='touch')await choice.tap()
   else{
    await search.focus()
    for(let n=0;n<5 && !await choice.evaluate(el=>el===document.activeElement);n++)await p.keyboard.press('Tab')
    assert(await choice.evaluate(el=>el===document.activeElement))
    await p.keyboard.press('Enter')
   }
   await btn(d,'Dùng vị trí này').click()
   await d.waitFor({state:'hidden'})
   assert.equal(await name.inputValue(),title)
   assert.equal(await textBox(p,'Giờ bắt đầu').inputValue(),'09:15')
   await see(p,'Ghim tự đặt')
   await btn(p,'Lưu thay đổi').click()
   await name.waitFor({state:'hidden'})
   const saved=(await t.read()).activities[1]
   const point=pick===0?[11.940009,108.442085]:[21.1,105.9]
   assert.deepEqual([saved.id,saved.title,saved.placeId,saved.time,saved.coordinates],[original.id,title,null,'09:15',point])
   await p.reload()
   await btn(p,/Chi tiết 09:15 Ăn sáng với bạn/).click()
   assert.equal(await name.inputValue(),title)
   result.success=true
  }catch(err){
   result.error=String(err.message).slice(0,240)
   await lab.shot(p,'failure-'+w)
  }finally{await lab.save('pin-flow',all);await p.context().close()}
 }
 assert.deepEqual(all.filter(item=>!item.success).map(i=>i.w),[])
}
