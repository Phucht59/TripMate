import assert from 'node:assert/strict'
import {clock,generate} from './fixture.mjs'
import {btn,sizes,textBox,see} from './finance.mjs'
import {routes,openOptimize,close} from './travel.mjs'
const tung='vn-ca-phe-tung'
async function detail(p,lab,width,stale){
 const attempts=[]
 p.on('request',r=>{if(new URL(r.url()).pathname==='/v1/community'&&r.method()==='POST')attempts.push(r.method())})
 await p.goto('/places/vn-ca-phe-long')
 await btn(p,'Trước khi đi').click()
 await see(p,'Chưa rõ giá đồ uống')
 await see(p,'Chưa rõ giờ mở cửa')
 assert.equal(await p.locator('.tm-cafe-facts').count(),0)
 await p.goto('/places/'+tung)
 await btn(p,'Trước khi đi').click()
 const info=p.locator('.tm-cafe-facts').first()
 await info.waitFor()
 const copy=await info.innerText()
 assert(copy.includes('30/12/2026'))
 assert.equal(await info.locator('a').first().getAttribute('href'),'https://dalat.vn/vi/caphetungdl')
 if(stale){
  assert(!/22:00|60.000/.test(copy))
  assert(copy.includes('Cần cập nhật giờ và giá'))
 }else{
  for(const phrase of ['07:00','22:00','15.000','60.000','Ngày lễ có thể khác'])assert(copy.includes(phrase))
  assert.equal(await btn(p,'Hỏi giờ mở cửa').count(),0)
 }
 await lab.shot(p,'facts-'+width+'-'+stale)
 await btn(p,'Đánh giá').click()
 await btn(p,'Hỏi đáp').click()
 const buttons=p.locator('.tm-question-starters button')
 await buttons.nth(2).waitFor()
 const prompts=await buttons.allInnerTexts()
 assert.equal(prompts.length,3)
 if(stale)assert.match(prompts[0],/12\/2026.*giờ mở cửa/)
 else{
  assert.match(prompts[0],/đọc sách/)
  assert.match(prompts[1],/ổ cắm/)
  assert(!prompts.some(s=>/giờ sáng|bao nhiêu/.test(s)))
 }
 await lab.shot(p,'prompts-'+width+'-'+stale)
 await buttons.first().click()
 assert.equal(await textBox(p,'Nội dung').inputValue(),prompts[0])
 await btn(p,/Bỏ địa điểm.*Cà phê Tùng/).waitFor()
 assert.deepEqual(attempts,[])
 return {width,stale,copy,prompts,writes:attempts.length}
}
async function planner(p,lab,width,stale){
 const id=lab.run+width+stale
 const trip=await generate(lab,id,{start:'2027-01-01',second:stale?{}:{visit:{minutes:60,windows:[{open:'09:00',close:'13:00'}]}}})
 await routes(p)
 await p.goto(trip.url)
 await btn(p,/Chi tiết 09:15/).click()
 const advice=p.locator('.tm-visit-advice').first()
 const label=await advice.innerText()
 if(!stale){
  assert.match(label,/Ngày lễ có thể khác/)
  await see(p,/09:00–13:00/)
 }else{
  assert.match(label,/Cần kiểm tra lại giờ/)
  assert(!label.includes('07:00'))
 }
 await lab.shot(p,'visit-'+width+'-'+stale)
 await btn(p,/^Đóng chi tiết$|^Đóng$/).click()
 const popup=await openOptimize(p)
 if(stale)await see(popup,'Cần kiểm tra lại giờ cho ngày ghé')
 else await see(popup,/09:00–13:00/)
 await close(popup)
 const bare=await generate(lab,id+'nopin',{second:{placeId:null}})
 await p.goto(bare.url)
 await btn(p,/Chi tiết 09:15/).click()
 await textBox(p,'Hoạt động').waitFor()
 assert.equal(await p.locator('.tm-visit-advice').count(),0)
 return label
}
export default async function check(lab,widths=[1536,390,320,768]){
 const rows=[]
 for(const [width,height] of sizes.filter(([w])=>widths.includes(w)))for(const stale of [false,true]){
  const p=await lab.open({width,height,mobile:width<900,clock:stale?'2027-03-30T12:00:00+07:00':clock})
  try{
   await lab.login(p,0)
   const row=await detail(p,lab,width,stale)
   row.label=await planner(p,lab,width,stale)
   rows.push(row)
   await lab.save('hours',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{width,stale,text:(await p.locator('body').innerText()).slice(-590)})
   throw e
  }finally{await p.context().close()}
 }
 return rows.length
}
