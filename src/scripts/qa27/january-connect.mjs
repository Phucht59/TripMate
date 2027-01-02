import assert from 'node:assert/strict'
import {posts,load} from '../qa96/posts.mjs'
import {client} from '../qa96/client.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {stable} from '../qa96/map.mjs'
import {trip} from './january.mjs'

async function reconnect(p,lab,r){
 const user=await client(lab,0)
 const {following}=await user('/v1/profiles/demo-companion')
 const follow=enabled=>user('/v1/profiles/demo-companion/follow',{enabled},'PUT')
 const cards=p.locator('.tm-feed [data-feed-id][data-component=social-post]')
 const notice=p.locator('.tm-community-offline')
 const context=p.context()
 try{
  if(!following)await follow(true)
  await load(p)
  const test=async(selected,rows)=>{
   await rows.first().waitFor()
   await context.setOffline(true)
   await notice.waitFor()
   assert.match(await notice.innerText(),/sẽ tự tải lại khi có mạng/)
   assert.equal(await notice.count(),1)
   assert.equal(await p.locator('.tm-order-status, .tm-feed-order').count(),0)
   await rows.first().waitFor({state:'hidden'})
   assert.equal(await btn(p,selected).getAttribute('aria-pressed'),'true')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth))
   if(selected==='Đang theo dõi')await lab.shot(p,'resume-'+r.width)
   await context.setOffline(false)
   await notice.waitFor({state:'hidden'})
   await rows.first().waitFor()
   assert.equal(await p.locator('.tm-feed-order').count(),selected==='Dành cho bạn'?1:0)
   assert.equal(await btn(p,selected).getAttribute('aria-pressed'),'true')
   const ids=await rows.evaluateAll(ns=>ns.map(n=>n.dataset.feedId||n.href))
   assert.equal(new Set(ids).size,ids.length)
   return ids.length
  }
  r.feed=await test('Dành cho bạn',cards)
  const order=p.locator('.tm-feed-order select').first()
  await order.selectOption('recent')
  const ids=()=>cards.evaluateAll(list=>list.map(n=>n.dataset.feedId))
  await cards.nth(5).waitFor()
  const before=await ids()
  await btn(p,'Tải thêm').click()
  await cards.nth(before.length).waitFor()
  const after=await ids()
  assert(before.every(id=>after.includes(id)))
  assert.equal(after.length,new Set(after).size)
  r.more=[before.length,after.length]
  await btn(p,'Đang theo dõi').click()
  await p.waitForURL('**/community?feed=following')
  r.following=await test('Đang theo dõi',cards)
  await btn(p,'Nhóm').click()
  const groups=p.locator('.tm-group-boards > a[href*="groupId="]')
  r.groups=await test('Nhóm',groups)
  await btn(p,'Dành cho bạn').click()
  await order.waitFor()
  assert.equal(await order.inputValue(),'recent')
  await btn(p,'Nhóm').click()
  await groups.first().waitFor()
  await groups.first().click()
  const share=btn(p,'Chia sẻ với nhóm')
  await share.waitFor()
  const name=await p.locator('.tm-board-cover h1').innerText()
  assert(name && name!=='Bài viết nhóm')
  await share.click()
  const dialog=p.getByRole('dialog').last()
  await see(dialog,name)
  r.groupContext=true
  await p.keyboard.press('Escape')
 }finally{
  await context.setOffline(false)
  if(!following)await follow(false)
 }
}
async function checkPlace(p,lab,r){
 await p.goto('/places/vn-ca-phe-tung')
 await p.locator('.tm-place-stamp-slot button').first().click()
 const modal=p.getByRole('dialog').last()
 await see(modal,'Thiếp mới chỉ mình bạn thấy')
 await btn(modal,'Tôi đã ghé nơi này').waitFor()
 await p.keyboard.press('Escape')
 await modal.waitFor({state:'hidden'})
 r.checkInClosed=true
}
async function reviews(p,lab,r){
 await p.goto('/places/da-lat')
 await p.locator('button[data-chapter=questions]:visible').first().click()
 const section=p.locator('#questions')
 await section.waitFor()
 await see(section,'Chưa có câu hỏi nào')
 assert.equal(await section.locator('.tm-question-starters button').count(),3)
 r.emptyQuestions=true
 await p.locator('button[data-chapter=reviews]:visible').first().click()
 const open=btn(p,'Viết đánh giá')
 await open.click()
 const note=p.locator('#tm-rating-note')
 const stars=p.locator('input[name=stars][value="4"]')
 const send=btn(p,'Gửi đánh giá')
 await p.locator('.tm-rating label').nth(3).click()
 assert(await stars.isChecked())
 assert(await send.isDisabled())
 await note.fill('Nháp riêng để kiểm tra. Không gửi.')
 await p.keyboard.press('Escape')
 await note.waitFor({state:'hidden'})
 await btn(p,'Viết tiếp').click()
 assert.equal(await note.inputValue(),'Nháp riêng để kiểm tra. Không gửi.')
 assert(await stars.isChecked())
 await btn(p,'Bỏ nháp').click()
 assert(await send.isDisabled())
 assert.equal(await note.inputValue(),'')
 await p.keyboard.press('Escape')
 r.stars=4
}
async function choosePlace(p,lab,r){
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill('da lat')
 await q.press('Enter')
 await btn(p,'So sánh').click()
 const panel=p.locator('.tm-compare-sheet')
 const picks=panel.locator('select')
 await picks.nth(1).waitFor()
 const [a,b]=await picks.evaluateAll(els=>els.map(e=>e.value))
 assert(a&&b&&a!==b)
 assert(await picks.nth(1).evaluate((n,id)=>[...n.options].some(x=>x.value===id&&x.disabled),a))
 assert(await picks.first().evaluate((n,id)=>[...n.options].some(x=>x.value===id&&x.disabled),b))
 await see(panel,'theo đường thẳng')
 r.distinct=true
 await p.keyboard.press('Escape')
 await panel.waitFor({state:'hidden'})
 await btn(p,/Xem trên bản đồ · Cà phê Tùng/).click()
 const atlas=p.locator('.tm-discover-page>.tm-atlas')
 const card=atlas.locator('.tm-place-callout a')
 const active=atlas.locator('.tm-map-pin[aria-pressed=true]')
 const state=async()=>{
  await active.waitFor()
  await stable(p)
  const name=await card.locator('strong').innerText()
  assert((await active.getAttribute('aria-label')).startsWith(name))
  return await card.getAttribute('href')
 }
 const from=await state()
 assert.equal(from,'/places/vn-ca-phe-tung')
 await btn(atlas,'Phóng to').click()
 await stable(p)
 await btn(atlas,'Điểm tiếp theo').click()
 const next=await state()
 assert.notEqual(next,from)
 r.next=[from,next]
 if(r.width<768){
  const toggle=p.locator('.tm-resize-map')
  const initial=await toggle.getAttribute('aria-expanded')
  await toggle.tap()
  assert.equal(await state(),next)
  assert.notEqual(await toggle.getAttribute('aria-expanded'),initial)
  await toggle.tap()
  assert.equal(await state(),next)
  assert.equal(await toggle.getAttribute('aria-expanded'),initial)
  r.expanded=true
 }
}
async function share(p,lab,r){
 const t=await trip(lab,'Chia sẻ '+r.width)
 await p.goto(t.url)
 const open=btn(p,'Chia sẻ')
 await open.click()
 const d=p.getByRole('dialog',{name:'Chia sẻ chuyến đi'})
 await see(d,'khi có quyền truy cập')
 await see(d,'đã bị thu hồi')
 await p.keyboard.press('Escape')
 await d.waitFor({state:'hidden'})
 assert(await open.evaluate(b=>document.activeElement===b))
 r.share=true
}

export default async function connect(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 const f=await posts(lab,{count:68})
 const rows=[],fail=[]
 try{
  for(const [width,height] of [[320,640],[390,844],[1536,699]]){
   const p=await lab.open({width,height,mobile:width<768})
   const row={width}
   rows.push(row)
   try{
    await lab.login(p,0)
    for(const job of [reconnect,checkPlace,reviews,choosePlace,share]){
     try{await job(p,lab,row)}
     catch(e){
      fail.push([width,job.name])
      console.error(job.name,width,e.stack?.slice(0,380))
      await lab.shot(p,'err-'+job.name+'-'+width)
     }
     await lab.save('connect',rows)
    }
   }finally{await p.context().close()}
  }
 }finally{await f.undo()}
 assert.deepEqual(fail,[])
}
