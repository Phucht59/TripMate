import assert from 'node:assert/strict'
import {btn,textBox,see} from './finance.mjs'
import {client} from './client.mjs'
const link=(p,name)=>p.getByRole('link',{name,exact:true}).first()
const box=(p,name)=>p.getByRole('combobox',{name,exact:true})
const start=async p=>{
 await btn(p,'Tạo').click()
 await link(p,'Viết bài').click()
 await textBox(p,'Nội dung').waitFor()
}
const body='Hai người nên đi đường nào đến Tam Cốc?'
const aside=p=>p.locator('dialog[open]').last()
const values=async p=>Promise.all([
 textBox(p,'Nội dung').inputValue(),box(p,'Loại bài viết').locator('option:checked').innerText(),
 aside(p).locator('summary').first().innerText(),...['Từ','Đến','Số người','Số ngày'].map(n=>textBox(p,n).inputValue())
])
const preview=async(p,name)=>{
 await btn(p,'Xem trước').click()
 const article=p.getByRole('article',{name:'Bản xem trước'})
 await article.waitFor()
 const text=(await article.innerText()).replaceAll('\u00a0',' ')
 for(const s of [body,'Hỏi đáp','40.000 VND','80.000 VND','Cả chuyến','2 người','1 ngày',name])assert(text.includes(s),s)
}
export async function question(lab,p,row){
 const follower=await client(lab,1),other=await client(lab,2),guest=await client(lab)
 const path='/v1/posts/'
 const owner=await client(lab,0)
 await p.goto('/community?feed=following')
 await start(p)
 const d=aside(p)
 for(const s of ['Xem trước','Lưu nháp','Đăng bài'])assert(await btn(d,s).isDisabled())
 await box(p,'Loại bài viết').selectOption({label:'Hỏi đáp'})
 await textBox(p,'Nội dung').fill(body)
 await d.getByRole('checkbox',{name:'Chia sẻ khoảng chi phí'}).check()
 for(const [name,val] of [['Số ngày','1'],['Số người','2'],['Đến','50k']])await textBox(p,name).fill(val)
 const low=textBox(p,'Từ'),high=textBox(p,'Đến')
 row.invalid=[]
 for(const raw of ['-40','12,5','10000000000000']){
  await low.fill(raw)
  assert.equal(await low.getAttribute('aria-invalid'),'true')
  assert(!(await d.innerText()).includes('Điền đủ bốn ô'))
  assert(await btn(d,'Đăng bài').isDisabled())
  assert.equal(await high.inputValue(),'50.000')
  row.invalid.push([raw,(await d.innerText()).slice(-166)])
 }
 await lab.shot(p,'invalid-'+row.width)
 await low.fill('80k')
 assert(await btn(d,'Đăng bài').isDisabled())
 await btn(d,'Đổi chỗ hai số').click()
 assert.deepEqual([await low.inputValue(),await high.inputValue()],['50.000','80.000'])
 await low.fill('80.000')
 assert(await btn(d,'Xem trước').isEnabled())
 await high.fill('1,2 triệu')
 assert.equal(await high.inputValue(),'1,2 triệu')
 await high.blur()
 assert.equal(await high.inputValue(),'1.200.000')
 await low.fill('40000')
 await high.fill('80000')
 const expected=[body,'Hỏi đáp','Người theo dõi','40.000','80.000','2','1']
 assert.deepEqual(await values(p),expected)
 row.before=expected
 await preview(p,'Người theo dõi')
 await btn(d,'Chỉnh sửa').click()
 await btn(d,'Đóng').click()
 await see(d,'tối đa 7 ngày')
 await btn(d,'Lưu nháp').click()
 await d.waitFor({state:'hidden'})
 await p.reload()
 await btn(p,'Viết tiếp bản nháp').click()
 row.restored=await values(p)
 assert.deepEqual(row.restored,expected)
 await d.locator('summary').first().click()
 await btn(d,'Công khai').click()
 assert(await btn(d,'Xem trước').isDisabled())
 await d.getByRole('checkbox',{name:/Giữ thông tin bổ sung/}).click()
 await preview(p,'Công khai')
 await lab.shot(p,'preview-'+row.width)
 const response=p.waitForResponse(r=>r.url().endsWith('/v1/community')&&r.request().method()==='POST')
 await btn(d,'Đăng bài').click()
 const {id}=await (await response).json()
 row.id=id
 await p.waitForURL('**/posts/'+id)
 const card=p.locator('article').filter({hasText:body}).first()
 await card.waitFor()
 const check=async(role,visibility)=>{
  const result=await role(path+id)
  assert.equal(result.body,body)
  assert.equal(result.purpose,'question')
  assert.deepEqual(result.estimate,{scope:'trip',people:2,days:1,min:40000,max:80000,currency:'VND'})
  assert.equal(result.visibility,visibility)
 }
 for(const role of [owner,follower,other,guest])await check(role,'public')
 const page=await lab.open({width:390,height:844,mobile:true})
 try{
  await page.goto('/posts/'+id)
  await see(page,body)
  await p.locator('summary[aria-label="Tùy chọn bài viết"]:visible').first().click()
  await btn(p,'Chỉnh sửa bài viết').click()
  await box(p,'Ai sẽ xem sau khi lưu?').selectOption({label:'Người theo dõi'})
  const patch=p.waitForResponse(r=>r.url().endsWith(path+id)&&r.request().method()==='PATCH')
  await btn(p,'Lưu chỉnh sửa').click()
  assert.equal((await patch).status(),200)
  for(const role of [owner,follower])await check(role,'followers')
  for(const role of [other,guest])await role(path+id,null,'GET',404)
  const denied=page.waitForResponse(r=>r.url().includes(path+id)&&r.status()===404)
  await page.reload()
  await denied
  assert(!(await page.locator('body').innerText()).includes(body))
  row.visibility=['public:4/4','followers:2/4']
  await lab.shot(page,'denied-'+row.width)
 }finally{await page.context().close()}
 await owner(path+id,null,'DELETE')
}
export async function cleanup(lab,p,row){
 await p.goto('/community')
 await start(p)
 const secret='Chỉ trong bản nháp '+lab.run
 await textBox(p,'Nội dung').fill(secret)
 await btn(aside(p),'Lưu nháp').click()
 await aside(p).waitFor({state:'hidden'})
 await p.reload()
 await btn(p,'Viết tiếp bản nháp').click()
 assert.equal(await textBox(p,'Nội dung').inputValue(),secret)
 await btn(aside(p),'Đóng').click()
 await btn(aside(p),'Bỏ bản nháp').click()
 await aside(p).waitFor({state:'hidden'})
 await p.reload()
 await start(p)
 assert.equal(await textBox(p,'Nội dung').inputValue(),'')
 await textBox(p,'Nội dung').fill(secret)
 await btn(aside(p),'Lưu nháp').click()
 await aside(p).waitFor({state:'hidden'})
 await p.goto('/settings')
 await btn(p,'Đăng xuất').click()
 await btn(p,'Đăng xuất').waitFor({state:'hidden'})
 for(const i of [2,0]){
  await lab.login(p,i)
  await link(p,'Cộng đồng').click()
  await start(p)
  assert.equal(await textBox(p,'Nội dung').inputValue(),'')
  await btn(aside(p),'Đóng').click()
  if(i===2){
   await p.goto('/settings')
   await btn(p,'Đăng xuất').click()
   await btn(p,'Đăng xuất').waitFor({state:'hidden'})
  }
 }
 row.clean=true
}
export default async function run(lab,widths=[1536,390,768,320]){
 const rows=[]
 for(const width of widths){
  const p=await lab.open({width,height:width===390?844:width===768?1024:700,mobile:width<900})
  const row={width}
  try{
   await lab.login(p,0)
   await question(lab,p,row)
   if(width===390||width===1536)await cleanup(lab,p,row)
   rows.push(row)
   await lab.save('post',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{row,text:(await p.locator('body').innerText()).slice(-380)})
   throw e
  }finally{await p.context().close()}
 }
 return rows.map(r=>r.width)
}
