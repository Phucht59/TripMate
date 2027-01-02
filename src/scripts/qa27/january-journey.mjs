import assert from 'node:assert/strict'
import {load,posts} from '../qa96/posts.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
import {clock} from './january.mjs'

const devices=[[390,844],[1536,699],[320,640],[768,1024]]
const link=(p,name)=>p.getByRole('link',{name,exact:true}).first()
const measure=p=>p.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth])
async function guest(p,lab,r){
 await load(p)
 const edit=btn(p,'Bạn vừa đi đâu?')
 await edit.click()
 const email=p.locator('input[name=email]')
 await email.waitFor()
 assert.equal(new URL(p.url()).pathname,'/auth')
 await btn(p,'Đăng nhập').click()
 assert(await email.evaluate(n=>n.validity.valueMissing))
 await btn(p,'Tạo tài khoản').click()
 await btn(p,'Đã có tài khoản').click()
 await link(p,'Quên mật khẩu').click()
 await btn(p,'Gửi mã').waitFor()
 await p.goBack()
 await email.waitFor()
 await p.goto('/trips')
 await p.waitForURL(u=>u.pathname==='/auth')
 await email.waitFor()
 assert.equal(await email.inputValue(),'')
 r.auth=true
 r.login=await measure(p)
 await lab.shot(p,'signin-'+r.width)
}
async function post(p,lab,r,f){
 await lab.login(p,0)
 await p.goto('/')
 await p.locator('.tm-feed [data-feed-id]').first().waitFor()
 const card=p.locator('.tm-feed [data-feed-id="'+f.ids[1]+'"]')
 const folded=card.locator('.tm-route-fold')
 await folded.waitFor()
 const heading=folded.locator('summary')
 await see(heading,'Cà phê Tùng → Hồ Xuân Hương')
 assert(!await folded.locator('ol').isVisible())
 await heading.press('Enter')
 await see(folded,'Cà phê đầu ngày')
 await see(folded,'Đi dạo quanh hồ')
 assert.deepEqual(await folded.locator('ol a').evaluateAll(links=>links.map(a=>a.pathname)),['/places/vn-ca-phe-tung','/places/da-lat'])
 await settle(p)
 await lab.shot(p,'sequence-'+r.width)
 r.feed=await measure(p)
 await heading.press('Enter')
 assert(!await folded.locator('ol').isVisible())
 const open=card.locator('a[href="/trips/new?from=post"]').first()
 await open.click()
 await see(p,'Chỉ sao chép địa điểm')
 const day=p.locator('select[aria-label^="Chuyển ngày"]')
 await p.locator('.tm-route-length select').selectOption('2')
 await day.first().selectOption('2')
 await p.reload()
 await see(p,'Đã lưu nháp trong thẻ này')
 await see(p,'Chưa có điểm vào ngày 1')
 assert.deepEqual(await day.evaluateAll(items=>items.map(x=>x.value)),['2','2'])
 await lab.shot(p,'day-two-'+r.width)
 r.draft=await measure(p)
 r.sequence=true
 await p.goto('/settings')
 await btn(p,'Đăng xuất').click()
 await btn(p,'Đăng xuất').waitFor({state:'hidden'})
 await p.goto('/trips')
 await p.waitForURL(u=>u.pathname==='/auth')
 await lab.login(p,0)
 await load(p)
 await open.click()
 await see(p,'Chỉ sao chép địa điểm')
 assert.deepEqual(await day.evaluateAll(items=>items.map(x=>x.value)),['1','1'])
 r.signedOut=true
}
async function discovery(p,lab,r){
 // No mock location or count. Only the public post stream has artificial empty pages.
 await p.route('**/v1/community?*',route=>{
  const pos=Number(new URL(route.request().url()).searchParams.get('cursor')?.slice(1)||1)
  return route.fulfill({json:{items:[],nextCursor:pos===9?null:'p'+(pos+1)}})
 })
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill('da lat')
 await q.press('Enter')
 const lake=p.locator('main a[href="/places/da-lat"]').first()
 await lake.waitFor()
 await btn(p,'Bài viết').click()
 const more=btn(p,'Tìm thêm bài viết')
 await more.waitFor()
 await more.click()
 await see(p,/Chưa thấy bài về.+trong 6 trang đã tìm/)
 const place=btn(p,/^Xem địa điểm/)
 await place.waitFor()
 r.alternate=await place.innerText()
 assert.match(r.alternate,/Xem địa điểm · [1-9]/)
 await lab.shot(p,'discover-'+r.width)
 await place.click()
 await lake.waitFor()
 assert.equal(await q.inputValue(),'da lat')
 r.alternateKept=true
 await q.fill('Cà phê Tùng')
 await q.press('Enter')
 const coffee=p.locator('main a[href="/places/vn-ca-phe-tung"]').first()
 await coffee.click()
 await p.waitForURL(u=>u.pathname==='/places/vn-ca-phe-tung')
 await see(p,'Cà phê Tùng')
 await see(p,/07:00/)
 await settle(p)
 r.detail=await measure(p)
 await lab.shot(p,'coffee-'+r.width)
 await p.goBack()
 await coffee.waitFor()
 assert.equal(await q.inputValue(),'Cà phê Tùng')
 r.searchBack=true
}
export default async function journey(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 const f=await posts(lab)
 const rows=[],errors=[]
 try{
  await f.update(1,{sequence:{kind:'list',stops:[
   {placeId:'vn-ca-phe-tung',note:'Cà phê đầu ngày'},{placeId:'da-lat',note:'Đi dạo quanh hồ'}]}})
  for(const [width,height] of devices){
   const r={width,height}
   rows.push(r)
   for(const check of [guest,post,discovery]){
    const p=await lab.open({width,height,mobile:width<=768,scheme:width===320||width===1536?'light':'dark',clock})
    try{
     await check(p,lab,r,f)
     for(const arr of Object.values(r).filter(Array.isArray))assert(arr[1]<=arr[0],check.name+' overflow')
    }catch(e){
     await lab.shot(p,'problem-'+check.name+'-'+width)
     console.error(check.name,width,String(e.stack).slice(0,365))
     errors.push(check.name+' '+width)
    }finally{
     await p.context().close()
     await lab.save('journey',rows)
    }
   }
  }
 }finally{await f.undo()}
 assert.deepEqual(errors,[])
}
