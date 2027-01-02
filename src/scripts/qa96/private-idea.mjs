import assert from 'node:assert/strict'
import {btn,textBox,sizes,see} from './finance.mjs'
import {clock} from './fixture.mjs'
import {client} from './client.mjs'
import {rangeTrip} from './merge.mjs'
import {loadAll} from './places.mjs'

const title='Cả nhà đi VinWonders Phú Quốc'
const url='/places/bai-sao?note=gia-dinh'
const marker='Ghế ngồi gần lối ra'
export default async function check(lab,widths=[390,1536]){
 const evidence=[]
 const owner=await client(lab,0),peer=await client(lab,1)
 for(const width of widths){
  const p=await lab.open({width,height:sizes.find(s=>s[0]===width)[1],mobile:width<1000,clock})
  const f=await rangeTrip(lab,lab.run+'E3'+width,{trip:{title:'Cuối tuần đảo '+width,destination:'Phú Quốc'},first:{placeId:null,title:'Xếp hành lý'},second:{placeId:null,title:'Nhận phòng'}})
  const note=marker+' '+width
  const report={width,steps:[]}
  const other=async()=>JSON.stringify(await peer('/v1/saved-ideas')).includes(note)
  const committed=()=>p.waitForResponse(r=>r.url().endsWith('/v1/account/discovery')&&r.request().method()==='PUT'&&r.status()===200)
  const d=p.getByRole('dialog')
  try{
   await lab.login(p,0)
   await p.getByRole('link',{name:'Khám phá',exact:true}).first().click()
   const q=p.getByRole('searchbox')
   await q.fill('VinWonders')
   await q.press('Enter')
   await p.getByRole('link',{name:/Cả nhà đi VinWonders/}).first().click()
   const article=p.locator('.tm-note-detail')
   await see(article,'Bản đồ và nguồn')
   assert((await article.locator('.tm-approximate').textContent()).includes('Chưa có vị trí chính xác'))
   await btn(article,'Giữ riêng').click()
   await textBox(d,'Ghi chú riêng').fill(note)
   await p.route('**/v1/saved-ideas',r=>r.request().method()==='POST'?r.abort():r.fallback(),{times:1})
   const req=p.waitForEvent('requestfailed',r=>r.url().endsWith('/v1/saved-ideas'))
   await btn(d,'Lưu riêng').click()
   await req
   assert.equal(await textBox(d,'Ghi chú riêng').inputValue(),note)
   assert(!JSON.stringify(await owner('/v1/saved-ideas')).includes(note))
   await btn(d,'Lưu riêng').click()
   await d.getByRole('link',{name:'Xem ý tưởng của tôi'}).click()
   const row=p.locator('.tm-idea-list article').filter({hasText:note})
   await row.waitFor()
   assert.equal(await other(),false)
   assert.equal((await owner('/v1/saved-ideas')).items.filter(i=>i.personalNote===note).length,1)
   report.steps.push('retry-private')
   await lab.shot(p,'private-'+width)
   await btn(row,'Thêm vào chuyến đi').click()
   await see(d,'Chưa có địa chỉ hoặc ghim')
   await btn(d,'Đóng').click()
   await d.waitFor({state:'hidden'})
   assert.equal((await f.read()).revision,1)
   report.steps.push('cancel')
   await btn(row,'Thêm vào chuyến đi').click()
   const pick=d.getByRole('combobox',{name:'Chuyến đi',exact:true})
   await pick.waitFor()
   while(!await pick.locator('option[value="'+f.id+'"]').count()&&await btn(d,'Tải thêm chuyến đi').isVisible()){
    const n=await pick.locator('option').count()
    await btn(d,'Tải thêm chuyến đi').click()
    await pick.locator('option').nth(n).waitFor({state:'attached'})
   }
   await pick.selectOption(f.id)
   await btn(d,/Ngày 2 ·/).click()
   await textBox(d,'Giờ bắt đầu').fill('11:00')
   const req2=p.waitForRequest(r=>r.url().endsWith('/trips/'+f.id+'/apply'))
   await btn(d,'Thêm vào lịch').click()
   assert(!JSON.stringify((await req2).postDataJSON()).includes(note))
   await p.waitForURL('**/trips/'+f.id+'/planner**')
   await btn(p,/Chi tiết 11:00.*VinWonders/).waitFor()
   const group=await peer('/v1/trips/'+f.id)
   for(const plan of [group,await f.read()]){
    assert(!JSON.stringify(plan).includes(note))
    assert.equal(plan.activities.length,3)
    const stop=plan.activities.find(a=>a.time==='11:00')
    assert.equal(stop.title,title)
    assert.deepEqual(stop.editorial,{place:'bai-sao',note:'gia-dinh',choice:'general'})
    assert(!stop.placeId&&!stop.coordinates&&!stop.pin)
   }
   report.steps.push('shared-title-only')
   await lab.shot(p,'group-'+width)
   await p.goto('/explore')
   assert((await loadAll(p)).includes(url))
   await btn(p,'Vì sao thấy gợi ý này? · '+title).click()
   const hide=committed()
   await btn(d,/Ẩn ý tưởng/).click()
   await hide
   await d.waitFor({state:'hidden'})
   await p.reload()
   const after=await loadAll(p)
   assert(!after.includes(url))
   assert(after.includes('/places/bai-sao'))
   report.steps.push('hide-idea-only')
   await btn(p,'Xem tất cả bộ lọc').click()
   if(!await btn(p,/Hiện lại ý tưởng/).isVisible())await p.locator('summary').filter({hasText:'Vì sao có'}).click()
   await btn(p,/Hiện lại ý tưởng.*1/).click()
   const undo=committed()
   await btn(p,'Lưu lựa chọn').click()
   await undo
   await btn(p,'Xem kết quả').click()
   await p.reload()
   assert((await loadAll(p)).includes(url))
   await p.getByRole('link',{name:'Đã lưu',exact:true}).first().click()
   if(!await row.isVisible())await btn(p,'Ý tưởng của tôi').click()
   await row.waitFor()
   assert.equal(await other(),false)
   report.steps.push('recover')
   await btn(row,'Bỏ ý tưởng').click()
   await btn(d,'Xác nhận bỏ').click()
   await row.waitFor({state:'hidden'})
   evidence.push(report)
   await lab.save('private-idea',evidence)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{report,text:(await p.locator('body').innerText()).slice(-380)})
   throw e
  }finally{await p.context().close()}
 }
 return evidence
}
