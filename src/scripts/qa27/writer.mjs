import assert from 'node:assert/strict'
import {btn,textBox,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
const dialog=p=>p.locator('dialog[open]').last()
const link=(p,name)=>p.getByRole('link',{name,exact:true}).first()
const message='Hẹn nhau ở bến sớm 🌤️\nMình mang thêm áo mưa nhé!'
async function author(p,lab,r){
 const {width}=r
 const fields=['Từ','Đến','Số người','Số ngày']
 await p.goto('/community?feed=following')
 await btn(p,'Tạo').click()
 await link(p,'Viết bài').click()
 const d=dialog(p)
 const body=textBox(d,'Nội dung')
 await body.waitFor()
 await settle(p)
 r.empty={active:await body.evaluate(e=>e===document.activeElement),overflow:await d.evaluate(e=>e.scrollWidth-e.clientWidth)}
 for(const label of ['Lưu nháp','Xem trước','Đăng bài'])assert(await btn(d,label).isDisabled())
 await lab.shot(p,'write-'+width)
 await body.fill(message)
 await d.locator('summary').first().click()
 await btn(d,'Chỉ mình tôi').click()
 await d.getByRole('checkbox',{name:'Chia sẻ khoảng chi phí'}).check()
 for(const [i,k] of fields.entries())await textBox(d,k).fill(['80k','50k','2','1'][i])
 assert(await btn(d,'Đăng bài').isDisabled())
 assert(!(await d.innerText()).includes('Điền đủ bốn ô'))
 await btn(d,/Đổi chỗ/).click()
 await btn(d,'Xem trước').click()
 await see(d,'Chỉ mình tôi')
 await lab.shot(p,'preview-private-'+width)
 await btn(d,'Chỉnh sửa').click()
 await btn(d,'Đóng').click()
 await see(d,'7 ngày')
 await btn(d,'Lưu nháp').click()
 await btn(p,'Viết tiếp bản nháp').waitFor()
 const read=async q=>{
  const form=dialog(q)
  await btn(q,'Viết tiếp bản nháp').click()
  assert.equal(await textBox(form,'Nội dung').inputValue(),message)
  const values=await Promise.all(fields.map(n=>textBox(form,n).inputValue()))
  const permission=await form.locator('summary').first().innerText()
  assert.deepEqual(values,['50.000','80.000','2','1'])
  assert.match(permission,/Chỉ mình tôi/)
  await btn(form,'Lưu nháp').click()
  await form.waitFor({state:'hidden'})
  return {values,permission,emoji:true}
 }
 await p.reload()
 r.reload=await read(p)
 const q=await p.context().newPage()
 q.setDefaultTimeout(9000)
 try{
  await q.goto(lab.baseURL+'/community')
  r.newTab=await read(q)
  await q.goto(lab.baseURL+'/guides/new')
  await textBox(q,'Tên cẩm nang').fill('Nháp đầu năm')
  await see(q,'24 giờ')
  await q.reload()
  assert.equal(await textBox(q,'Tên cẩm nang').inputValue(),'Nháp đầu năm')
 }finally{await q.close()}
 await p.goto('/guides/new')
 r.guideSeparate=(await textBox(p,'Tên cẩm nang').inputValue())===''
 assert(r.guideSeparate)
 await p.goto('/community')
 await btn(p,'Tạo').click()
 await link(p,'Khoảnh khắc').click()
 await see(d,'24 giờ')
 await see(d,'Tất cả thành viên TripMate')
 r.story=(await d.innerText()).slice(0,218)
 await lab.shot(p,'story-scope-'+width)
 await p.keyboard.press('Escape')
 await d.waitFor({state:'hidden'})
 await p.goto('/settings')
 await btn(p,'Đăng xuất').click()
 await btn(p,'Đăng xuất').waitFor({state:'hidden'})
 await lab.login(p,2)
 await p.goto('/community')
 await btn(p,'Tạo').click()
 await link(p,'Viết bài').click()
 assert.equal(await body.inputValue(),'')
 r.separate=true
}
async function privacy(p,lab,r){
 r.pages=[]
 await p.goto('/settings/privacy')
 await btn(p,'Xuất dữ liệu cá nhân').waitFor()
 await btn(p,/Yêu cầu xóa tài khoản/).waitFor()
 for(const [label,href] of [['Chính sách quyền riêng tư','/privacy'],['Hướng dẫn xóa dữ liệu','/data-deletion']]){
  const a=link(p,label)
  const dest=await a.getAttribute('href')
  assert(dest.startsWith(href))
  await a.click()
  await p.waitForURL('**'+href+'*')
  const title=p.locator('h1:visible').first()
  await title.waitFor()
  const actual=await title.innerText()
  await settle(p)
  const y=(await title.boundingBox()).y
  r.pages.push({href,actual,y})
  await lab.shot(p,href.slice(1)+'-policy-'+r.width)
  assert.equal(actual,label)
  assert(y>=0&&y<r.height)
  if(href==='/data-deletion')await see(p,'Gửi yêu cầu khi không đăng nhập được')
  await p.goBack()
  await p.waitForURL('**/settings/privacy')
 }
}
export default async function writer(lab){
 const rows=[]
 const errors=[]
 for(const [width,height] of [[1536,699],[390,844],[320,700]]){
  for(const check of [author,privacy]){
   const p=await lab.open({width,height,mobile:width<900})
   const r={width,height,check:check.name}
   rows.push(r)
   try{
    await lab.login(p,0)
    await check(p,lab,r)
    r.pass=true
   }catch(e){
    r.error=String(e.message).slice(0,356)
    r.text=(await p.locator('body').innerText()).slice(-460)
    await lab.shot(p,'writer-'+check.name+'-failed-'+width)
    errors.push(e)
   }finally{await lab.save('writer',rows);await p.context().close()}
  }
 }
 if(errors.length)throw errors[0]
}
