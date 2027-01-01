import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {btn,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
const response=(p,action)=>p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/auth/otp/'+action&&r.request().method()==='POST')
const link=(p,n)=>p.getByRole('link',{name:n,exact:true}).first()
const field=(p,n)=>p.locator('input[name="'+n+'"]').first()
const logout=async p=>{
 await p.goto('/settings')
 await btn(p,'Đăng xuất').click()
 await btn(p,'Đăng xuất').waitFor({state:'hidden'})
 await p.goto('/trips')
 await p.waitForURL(u=>u.pathname==='/auth')
 await field(p,'email').waitFor()
}
async function flow(lab,p,row){
 const email='new-'+lab.hash(lab.run+row.width).slice(0,14)+'@example.invalid'
 const password=()=>'A'+randomBytes(12).toString('hex')+'b3!'
 const password2=password()
 const submit=async(label,action)=>{
  const [r]=await Promise.all([response(p,action),btn(p,label).click()])
  row.codes.push([action,r.status()])
  assert(r.ok(),action+' '+r.status())
 }
 const digits=async()=>{
  const first=p.locator('.tm-otp input').first()
  await first.waitFor()
  const value=lab.takeCode(email)
  assert(/^\d{6}$/.test(value))
  await first.fill(value)
 }
 row.stage='guest'
 await p.goto('/')
 await p.locator('main').waitFor()
 await settle(p)
 row.start=new URL(p.url()).pathname
 await p.goto('/places/ha-long')
 await see(p,'Vịnh Hạ Long')
 await p.locator('main figure').first().waitFor()
 await lab.shot(p,'public-ha-long-'+row.width)
 row.stage='cancel'
 await p.goto('/trips')
 await btn(p,'Tạo tài khoản').click()
 await btn(p,'Đã có tài khoản').click()
 await btn(p,'Đăng nhập').waitFor()
 row.stage='new'
 await btn(p,'Tạo tài khoản').click()
 await field(p,'email').fill(email)
 await field(p,'password').fill(password())
 await btn(p,'Tạo tài khoản').click()
 await p.waitForURL('**/auth/otp')
 await submit('Gửi mã xác minh','request-verification')
 await digits()
 await submit('Xác minh','verify-email')
 await p.waitForURL('**/trips')
 const who=await lab.auth.getUserByEmail(email)
 assert(who.emailVerified)
 row.stage='reset'
 await logout(p)
 await p.goto('/auth')
 await link(p,'Quên mật khẩu').click()
 await p.locator('[type=email]').first().fill(email)
 await submit('Gửi mã','request-password-reset')
 await digits()
 await field(p,'password').fill(password2)
 await submit('Cập nhật mật khẩu','confirm-password-reset')
 await see(p,'Bạn có thể đăng nhập bằng mật khẩu mới.')
 await link(p,'Đăng nhập').click()
 row.stage='login'
 await lab.login(p,{email,password:password2})
 row.stage='empty'
 await p.goto('/saved')
 await btn(p,'Địa điểm').click()
 await settle(p)
 assert.equal(await p.locator('article.tm-library-item').count(),0)
 await lab.shot(p,'new-empty-'+row.width)
 row.stage='discover'
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill('Cà phê Tùng')
 await q.press('Enter')
 const card=p.locator('main a[href="/places/vn-ca-phe-tung"]').filter({visible:true}).first()
 await card.click()
 await p.waitForURL('**/places/vn-ca-phe-tung')
 await btn(p,'Lưu địa điểm').click()
 await btn(p,/Bỏ lưu địa điểm/).waitFor()
 await p.goto('/saved')
 await btn(p,'Địa điểm').click()
 await p.locator('article.tm-library-item a[href="/places/vn-ca-phe-tung"]').waitFor()
 row.stage='draft'
 await btn(p,'Chọn điểm dừng').click()
 await p.getByRole('checkbox',{name:'Cà phê Tùng',exact:true}).check()
 await btn(p.locator('.tm-selection-bar'),'Thêm vào chuyến đi').click()
 await p.waitForURL('**/trips/new?from=saved')
 const form=p.locator('form.tm-departure')
 await form.waitFor()
 await form.locator('[name=destination]').waitFor({state:'attached'})
 await settle(p)
 row.initial=await form.locator('input:invalid').evaluateAll(items=>items.map(i=>i.name))
 const destination=form.locator('[name=destination]')
 if(!await destination.inputValue())await destination.fill('Đà Lạt')
 if(await btn(p,'Chọn ngày đi').isVisible())await btn(p,'Chọn ngày đi').click()
 await btn(p,'Trong ngày').click()
 await form.locator('[name=startDate]').fill('2027-01-02')
 await lab.shot(p,'first-trip-'+row.width)
 row.invalid=await form.locator('input:invalid').evaluateAll(items=>items.map(i=>i.name))
 assert.equal(row.invalid.length,0)
 row.stage='create'
 const [r]=await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips'&&r.request().method()==='POST'),btn(form,'Tạo chuyến đi').click()])
 assert(r.ok())
 const {id}=await r.json()
 await p.waitForURL('**/trips/'+id+'/planner*')
 const item=lab.db.doc('beta2Trips/'+id)
 assert((await item.get()).get('ownerUid')===who.uid)
 row.saved=(await item.collection('plans').doc('current').get()).get('activities').map(s=>s.placeId)
 assert.deepEqual(row.saved,['vn-ca-phe-tung'])
 await p.reload()
 await see(p,'Cà phê Tùng')
 await lab.shot(p,'new-plan-'+row.width)
 row.stage='switch'
 await logout(p)
 await lab.login(p,6)
 await p.goto('/saved')
 await btn(p,'Địa điểm').click()
 await settle(p)
 assert.equal(await p.locator('article.tm-library-item a[href="/places/vn-ca-phe-tung"]').count(),0)
 row.stage='pass'
}
export default async function run(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(process.env.QA27_MAIL,'1')
 const rows=[]
 for(const [width,height] of [[390,844],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<1024})
  const row={width,codes:[]}
  rows.push(row)
  try{await flow(lab,p,row)}
  catch(err){
   row.reason=String(err.name)
   row.path=new URL(p.url()).pathname.split('/')[1]
   row.controls=await p.locator('button:visible').evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label')||b.innerText).slice(-10))
   row.alerts=await p.locator('[role=alert]').allInnerTexts()
   row.line=String(err.stack).match(/newcomer\.mjs:\d+/)?.[0]
   throw Error(row.stage+' '+row.reason+' '+row.line)
  }finally{await lab.save('newcomer',rows);await p.context().close()}
 }
}
