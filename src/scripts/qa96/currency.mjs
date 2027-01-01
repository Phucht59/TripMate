import assert from 'node:assert/strict'
import {current,inspect,textBox,btn,sizes,see} from './finance.mjs'
import {clock} from './fixture.mjs'
import {cafes,settle} from './layers.mjs'

const values=[
 ['50k','50.000'],['50000','50.000'],['50.000','50.000'],['55k','55.000'],['1,2 triệu','1.200.000'],
 ['-40'],['12,5'],['1e5'],['3.4.5'],['50k hoặc 60k'],['10000000000000'],['50000','50.000']
]
async function verify(field,view,kind){
 const result=[]
 assert.equal(await field.getAttribute('placeholder'),'50.000 / 50k')
 for(const [raw,expected] of values){
  await field.fill(raw)
  if(expected&&/\p{L}/u.test(raw)){
   assert.equal(await field.inputValue(),raw,'Editable unit while typing')
   await field.blur()
  }
  const value=await field.inputValue()
  const invalid=(await field.getAttribute('aria-invalid'))==='true'
  assert.equal(invalid,!expected,kind+' '+raw)
  const id=await field.getAttribute('aria-describedby')
  const hint=id?await field.evaluate((el,id)=>document.getElementById(id)?.textContent,id):''
  if(expected)assert.equal(value,expected)
  else assert(hint,kind+' has no explanation')
  if(kind==='book'){
   assert.equal(await view.locator('[name=amount]').inputValue(),expected?.replaceAll('.','')??'')
   assert.equal(await btn(view,/Lưu khoản chi/).isEnabled(),!!expected)
  }
  if(kind==='post'&&!expected)assert(await btn(view,'Đăng bài').isDisabled())
  result.push({raw,value,invalid,hint})
 }
 return result
}
async function kinds(lab,width,height){
 const data=[]
 for(const [input,expected] of [['1,2 triệu khách sạn','Lưu trú'],['80k taxi','Di chuyển'],['55k cà phê','Ăn uống'],['70k vé vào cổng','Vé tham quan'],['50k taxi khách sạn','Khác'],['75k hotel','Lưu trú'],['40k coffee','Ăn uống']]){
  const p=await lab.open({width,height,mobile:width<1000,clock})
  try{
   await current(p,lab)
   const phrase=textBox(p,/Ghi nhanh/)
   assert.equal(await phrase.inputValue(),'')
   assert.equal((await inspect(p)).value,'')
   await phrase.fill(input+' riêng mình')
   const initial=await inspect(p)
   assert.deepEqual(initial.category,[expected],input)
   assert(initial.checked&&initial.enabled)
   await btn(p.getByRole('dialog'),'Mua sắm').click()
   await phrase.fill('70k vé tham quan riêng mình')
   const amended=await inspect(p)
   assert(amended.checked&&amended.enabled)
   assert.deepEqual(amended.category,['Mua sắm'])
   await phrase.fill('taxi 80k')
   assert(!(await inspect(p)).enabled)
   await see(p,'hoặc xóa câu để nhập tay')
   data.push({input,expected,initial:initial.value,amended:amended.category[0]})
  }finally{await p.context().close()}
 }
 return data
}
async function openCompare(p,lab){
 await lab.login(p,0)
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill('da lat')
 await q.press('Enter')
 await btn(p,'So sánh').click()
 await cafes(p)
}
async function expired(lab,width,height){
 const p=await lab.open({width,height,mobile:width<1000,clock:'2027-03-31T10:00:00+07:00'})
 try{
  await lab.login(p,0)
  await p.goto('/explore')
  const q=p.getByRole('searchbox')
  await q.fill('ca phe da lat')
  await q.press('Enter')
  await btn(p,'So sánh').click()
  const d=p.getByRole('dialog')
  const sel=d.locator('select')
  const swap=await sel.nth(1).inputValue()==='vn-ca-phe-tung'
  await sel.nth(swap?0:1).selectOption({label:'Thủy Tạ · Đà Lạt'})
  await sel.nth(swap?1:0).selectOption({label:'Cà phê Tùng · Đà Lạt'})
  await settle(p)
  const text=await d.innerText()
  assert.match(text,/Chưa rõ giờ|Cần cập nhật giờ|Chưa có giờ|Giờ mở cửa và giá/)
  assert.doesNotMatch(text,/Trong giờ niêm yết|Ngoài giờ niêm yết|Vượt mức chi|Tùy món/)
  return text
 }finally{await p.context().close()}
}
export default async function validate(lab,widths=[390,1536]){
 const records=[]
 for(const width of widths){
  const height=sizes.find(s=>s[0]===width)[1]
  const row={width}
  records.push(row)
  for(const scope of ['book','post','compare']){
   const p=await lab.open({width,height,mobile:width<1000,clock})
   const writes=[]
   p.on('request',r=>{
    if(r.method()==='POST'&&/\/(expenses|posts)$/.test(r.url()))writes.push(r.method())
   })
   try{
    if(scope==='book'){
     await current(p,lab)
     row.book=await verify(textBox(p,'Số tiền'),p.getByRole('dialog'),scope)
    }
    if(scope==='post'){
     await lab.login(p,0)
     await p.goto('/community?feed=following')
     await btn(p,'Tạo').click()
     await p.getByRole('link',{name:'Viết bài',exact:true}).first().click()
     await textBox(p,'Nội dung').fill('Đi hai người nên dự trù bao nhiêu?')
     const d=p.locator('dialog[open]').last()
     await d.getByRole('checkbox',{name:'Chia sẻ khoảng chi phí'}).check()
     for(const [name,v] of [['Từ','30k'],['Số người','2'],['Số ngày','1']])await textBox(p,name).fill(v)
     row.post=await verify(textBox(p,'Đến'),d,scope)
    }
    if(scope==='compare'){
     await openCompare(p,lab)
     const d=p.getByRole('dialog')
     row.compare=await verify(d.locator('input[type=text]'),d,scope)
    }
    assert.deepEqual(writes,[])
    await lab.save('currency',records)
   }finally{await p.context().close()}
  }
  row.expired=await expired(lab,width,height)
  await lab.save('currency',records)
  row.categories=await kinds(lab,width,height)
  await lab.save('currency',records)
 }
 return records.map(r=>[r.width,r.categories.length,r.compare.length])
}
