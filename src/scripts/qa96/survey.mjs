import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {btn,see,textBox,inspect} from './finance.mjs'
import {clock} from './fixture.mjs'
import {settle} from './layers.mjs'
import {client} from './client.mjs'
const link=(p,name)=>p.getByRole('link',{name,exact:typeof name==='string'}).first()
// Only create credentials for a disposable emulator, with no profile, posts, pins or trips.
async function newAccount(lab){
 assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829')
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 const uid='qa96-new-'+lab.hash(lab.run).slice(0,14)
 const input={email:uid+'@example.test',password:randomBytes(20).toString('hex')+'Z9'}
 await lab.auth.createUser({uid,...input,emailVerified:true})
 await lab.db.doc('members/'+uid).create({enabled:true,status:'active'})
 return input
}
export default async function survey(lab){
 const account=await newAccount(lab)
 const p=await lab.open({clock})
 const other=await lab.open({clock,width:390,height:844,mobile:true})
 const peer=await client(lab,1)
 const steps=[]
 async function checkGuest(time){
  const id=new URL(p.url()).pathname.split('/')[2]
  await other.waitForURL('**/trips/'+id+'/planner**')
  await other.reload()
  const main=other.locator('main')
  await see(main,'Thủy Tạ')
  await see(main,time)
  assert(!(await main.innerText()).includes('Cà phê Tùng'))
  const plan=await peer('/v1/trips/'+id)
  assert.equal(plan.role,'COMPANION')
  const seen=plan.activities.find(a=>a.time===time)
  assert.deepEqual([seen.title,seen.placeId],['Thủy Tạ','vn-thuy-ta'])
 }
 const record=async name=>{
  await settle(p)
  await lab.shot(p,name)
  steps.push(name)
  await lab.save('survey',{steps})
 }
 const phase=(hour,title)=>btn(p,new RegExp('Chi tiết '+hour+'.*'+title))
 try{
  await lab.login(other,1)
  await p.goto('/')
  await btn(p,/Thử xếp lịch/).waitFor()
  await record('guest')
  await btn(p,/Thử xếp lịch/).click()
  await btn(p,'Bỏ Bánh căn Tăng Bạt Hổ').click()
  await btn(p,'Cà phê Tùng').click()
  await record('trial')
  await link(p,'Đăng nhập để lưu').click()
  await textBox(p,'Email').fill(account.email)
  await textBox(p,'Mật khẩu').fill(account.password)
  await btn(p,'Đăng nhập').click()
  await btn(p,'Cuối tuần này').click()
  await link(p,'Cà phê Tùng').click()
  await btn(p,'Lưu địa điểm').click()
  await btn(p,/Bỏ lưu địa điểm/).waitFor()
  await record('saved')
  await btn(p,/Quay lại|Về trang tạo/).click()
  const invite=p.getByRole('switch',{name:'Mời bạn sau khi tạo'})
  await invite.waitFor()
  await see(p,'2 ngày · 1 đêm')
  await record('kept')
  await invite.click()
  await btn(p,/^Tạo chuyến/).click()
  await textBox(p,'Tên người dùng').fill('@demo-companion')
  await btn(p,'Gửi lời mời').click()
  await btn(p,'Gửi lời mời').waitFor({state:'hidden'})
  await link(other,'Thông báo').click()
  await btn(other,'Chấp nhận').click()
  await btn(other,'Chấp nhận').waitFor({state:'hidden'})
  await record('invited')
  await link(p,'Cộng đồng').click()
  await btn(p,'Dành cho bạn').waitFor()
  await link(p,'Chuyến đi').click()
  await link(p,/Đà Lạt.*Xem lịch/).click()
  await phase('09:30','Cà phê Tùng').waitFor()
  await record('return')
  await phase('09:30','Cà phê Tùng').click()
  await p.locator('summary').filter({hasText:'Địa điểm'}).last().click()
  await btn(p,'Đổi địa điểm').click()
  await textBox(p,'Địa điểm').fill('Thủy Tạ')
  await btn(p,'Thủy Tạ').click()
  assert.equal(await textBox(p,'Hoạt động').inputValue(),'Thủy Tạ')
  await btn(p,'Lưu thay đổi').click()
  await phase('09:30','Thủy Tạ').waitFor()
  await checkGuest('09:30')
  await lab.shot(other,'same-name')
  const adjust=btn(p,'Điều chỉnh ngày')
  if(await adjust.getAttribute('aria-expanded')!=='true')await adjust.click()
  await btn(p,'Báo trễ giờ').click()
  await p.getByRole('spinbutton',{name:/Trễ bao nhiêu/}).fill('45')
  await p.getByRole('spinbutton',{name:/Dự trù/}).fill('15')
  await record('delay')
  await btn(p,/Xác nhận dời giờ/).click()
  await phase('10:00','Thủy Tạ').waitFor()
  await checkGuest('10:00')
  await record('changed')
  await link(p,'Chi phí').click()
  await btn(p,'Chỉ mình tôi').click()
  await btn(p,'Ghi nhanh chi phí').click()
  const phrase=textBox(p,/Ghi nhanh/)
  for(const [value,canSave] of [['1,2 triệu khách sạn riêng mình',true],['-50k cà phê riêng mình',false],['',false],['55k cà phê riêng mình',true]]){
   await phrase.fill(value)
   assert.equal((await inspect(p)).enabled,canSave)
  }
  await btn(p,/Lưu khoản chi/).click()
  await p.getByRole('dialog').waitFor({state:'hidden'})
  await p.reload()
  await btn(p,'Chỉ mình tôi').click()
  await see(p,'55.000')
  await record('book')
  await link(other,'Chi phí').click()
  await see(other,'Đã chi chung')
  assert(!(await other.locator('main').innerText()).includes('55.000'))
  await link(p,'Kỷ niệm').click()
  await p.clock.setFixedTime(new Date('2027-01-04T08:00:00+07:00'))
  await p.reload()
  await btn(p,'Biến thành cẩm nang').click()
  await btn(p,'Xem trước').click()
  await see(p,'Để xuất hiện trong Khám phá')
  await record('preview')
  await btn(p,'Đăng cho thành viên').click()
  await p.getByRole('dialog').waitFor({state:'hidden'})
  await see(p,'Thủy Tạ')
  await record('published')
  return steps
 }catch(e){
  if(!await p.locator('input[type=password]').count()){
   await lab.shot(p,'error')
   await lab.shot(other,'peer-error')
   await lab.save('attempt',{steps,text:(await p.locator('main').innerText()).slice(-420)})
  }
  throw e
 }finally{await p.context().close();await other.context().close()}
}
