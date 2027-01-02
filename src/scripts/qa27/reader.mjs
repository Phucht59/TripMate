import assert from 'node:assert/strict'
import {btn,see,textBox} from '../qa96/finance.mjs'
import {clock} from '../qa96/fixture.mjs'
import {settle} from '../qa96/layers.mjs'
import {client} from '../qa96/client.mjs'
import {photoActor,photos,remove} from '../qa96/photoFixture.mjs'
import {posts} from '../qa96/posts.mjs'
const frames=[[1536,699],[390,844],[320,700],[768,1024]]
const focus=async loc=>loc.evaluate(el=>el===document.activeElement)
async function run(lab,name,check,screen=frames){
 const rows=[]
 const failures=[]
 for(const [width,height] of screen){
  const p=await lab.open({width,height,mobile:width<900,clock})
  const r={width,height}
  rows.push(r)
  try{
   await lab.login(p,0)
   await check(p,r)
   r.ok=true
  }catch(e){
   await lab.shot(p,name+'-failed-'+width)
   r.path=new URL(p.url()).pathname
   r.error=String(e.message).slice(0,284)
   failures.push(e)
  }finally{await lab.save(name,rows);await p.context().close()}
 }
 if(failures.length)throw failures[0]
}
export async function inbox(lab){
 await run(lab,'inbox-modal',async(p,r)=>{
  await p.goto('/inbox')
  const trigger=btn(p,'Tin nhắn mới')
  await trigger.click()
  const dialog=p.locator('.tm-start-chat[open]')
  const input=dialog.locator('[name=recipient]')
  await input.waitFor()
  await settle(p)
  r.enter=await focus(input)
  await input.fill('demo-nobody')
  await lab.shot(p,'inbox-draft-'+r.width)
  await input.press('Escape')
  await dialog.waitFor({state:'hidden'})
  await settle(p)
  r.return=await focus(trigger)
  assert(r.enter&&r.return)
  await trigger.click()
  assert.equal(await input.inputValue(),'')
  await input.press('Escape')
 })
}
export async function community(lab){
 const f=await posts(lab)
 try{
  await run(lab,'groups',async(p,r)=>{
   await p.goto('/community')
   const posts=p.locator('.tm-feed [data-feed-id][data-component=social-post]')
   await posts.nth(4).waitFor()
   const marker=i=>posts.nth(i).locator('[data-save-kind=post]')
   const inspect=()=>posts.evaluateAll(els=>els.slice(0,5).map(el=>{
    const b=el.querySelector('[data-save-kind=post]')
    return b?[el.dataset.feedId,Math.round(b.getBoundingClientRect().top),b.ariaDisabled]:[el.dataset.feedId,null,null]
   }))
   r.start=await inspect()
   r.scroll=[]
   for(let i=0;i<5;i++){
    for(let k=0;k<6;k++){
     const top=await marker(i).evaluate(b=>b.getBoundingClientRect().top)
     if(top<r.height-100)break
     await p.keyboard.press('PageDown')
     await p.waitForFunction(([i,top])=>document.querySelectorAll('.tm-feed [data-component=social-post] [data-save-kind=post]')[i]?.getBoundingClientRect().top<top,[i,top])
     await settle(p)
    }
    await marker(i).scrollIntoViewIfNeeded()
    await p.waitForFunction(i=>document.querySelectorAll('.tm-feed [data-component=social-post] [data-save-kind=post]')[i]?.ariaDisabled==='false',i)
    r.scroll.push((await inspect())[i])
   }
   assert.deepEqual(r.start.map(g=>g[0]),r.scroll.map(g=>g[0]))
   await btn(p,'Đang theo dõi').click()
   const follow=btn(p,'Câu hỏi đang theo dõi')
   await follow.click()
   const panels=p.locator('#following-questions')
   await panels.waitFor()
   r.questions=(await panels.innerText()).slice(0,185)
   await follow.click()
   await panels.waitFor({state:'hidden'})
   await btn(p,'Nhóm').click()
   const box=p.getByRole('searchbox',{name:'Tìm nhóm hoặc thành viên'})
   await box.fill('khongco-ten-nay')
   await see(p,'Chưa tìm thấy trong các nhóm đã tải')
   await btn(p,'Xóa tìm kiếm').click()
   const group=p.locator('.tm-group-boards > a[href*="groupId="]').first()
   await group.waitFor()
   r.group=await group.innerText()
   assert.equal(await box.inputValue(),'')
   await group.click()
   await p.locator('main a[href="/community?feed=groups"]').first().click()
   assert.equal(await group.innerText(),r.group)
  })
 }finally{await f.undo()}
}
export async function thread(lab){
 const owner=await client(lab,0)
 const {following}=await owner('/v1/profiles/demo-companion')
 const follow=enabled=>owner('/v1/profiles/demo-companion/follow',{enabled},'PUT')
 const author=await photoActor(lab,1)
 const items=await photos(lab,author)
 try{
  if(!following)await follow(true)
  const {id}=items[0]
  await lab.db.doc('beta2Posts/'+id).update({location:'Hà Nội',placeIds:['vn-ho-hoan-kiem']})
  const comments=lab.db.collection('beta2Posts/'+id+'/comments')
  const start=(await comments.get()).size
  await run(lab,'reader',async(p,r)=>{
   await p.goto('/community?feed=following')
   const card=p.locator('.tm-feed [data-feed-id="'+id+'"]').first()
   const turn=card.locator('.tm-turn-photo')
   await turn.click()
   const back=card.locator('.tm-photo-reverse')
   await see(back,'Hồ Hoàn Kiếm')
   await settle(p)
   r.back=await back.evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight])
   r.target=await btn(back,'Thêm vào lịch').evaluate(b=>[b.offsetWidth,b.offsetHeight,getComputedStyle(b).fontSize])
   await lab.shot(p,'reverse-'+r.width)
   await turn.press('Escape')
   await back.waitFor({state:'hidden'})
   const open=card.getByRole('link',{name:/Thảo luận/})
   const msg='Ngày mai đi cùng nhé ☀️!'
   const edit=textBox(p,'Bình luận')
   await open.click()
   await edit.waitFor()
   await settle(p)
   r.enter=await focus(edit)
   if(r.width<768){
    const context=p.locator('.tm-reply-context')
    await context.waitFor()
    await lab.shot(p,'reply-'+r.width)
    assert((await context.innerText()).length>8)
    await btn(context,'Xem bài').click()
    await p.locator('.tm-detail-discussion .tm-post-heading').waitFor()
    await edit.focus()
   }
   await edit.fill('   ')
   assert(await btn(p,'Gửi bình luận').isDisabled())
   await edit.fill(msg)
   await edit.press('Escape')
   await p.waitForURL('**/community?feed=following')
   await settle(p)
   r.exit=await focus(open)
   await open.click()
   r.match=await edit.inputValue()===msg
   await edit.fill('')
   await edit.press('Escape')
   await p.waitForURL('**/community?feed=following')
   assert.equal((await comments.get()).size,start)
   assert(r.enter&&r.exit&&r.match&&r.target[0]>=44&&r.target[1]>=44)
   assert.deepEqual(r.back,[0,0])
  },[...frames,[1366,768]])
 }finally{
  await remove(author,items)
  if(!following)await follow(false)
 }
}
export async function boundary(lab){
 await run(lab,'boundary',async(p,r)=>{
  await p.goto('/explore')
  r.cases=[]
  const q=p.getByRole('searchbox')
  for(const cmp of ['dưới','tối đa']){
   await q.fill('cà phê đà lạt '+cmp+' 100k')
   await q.press('Enter')
   const prices=p.locator('.tm-venue-price')
   await prices.nth(3).waitFor({state:'attached'})
   await p.waitForLoadState('networkidle')
   await settle(p)
   const rows=await prices.evaluateAll(es=>es.map(e=>[e.closest('a').getAttribute('href'),e.dataset.budget,e.innerText]))
   r.cases.push({cmp,rows})
   await lab.shot(p,'limit-'+r.width+'-'+r.cases.length)
  }
  const [open,closed]=r.cases
  assert.equal(open.rows.filter(v=>v[1]==='above').length,2)
  for(const [href,price] of open.rows){
   const other=closed.rows.find(v=>v[0]===href)
   assert(other)
   if(price==='above')assert.equal(other[1],'depends')
   else assert.equal(other[1],price)
  }
 })
}

export async function slowPlaces(lab){
 const f=await posts(lab)
 try{
  await f.update(0,{kind:'status',mediaIds:[],placeIds:['vn-ca-phe-tung','da-lat']})
  await run(lab,'slow-places',async(p,r)=>{
   let open
   const wait=new Promise(resolve=>open=resolve)
   let hits=0
   await p.route(/\/v1\/places(\?|$)/,async route=>{
    hits++
    await wait
    await route.fallback()
   })
   try{
    await p.goto('/community',{waitUntil:'domcontentloaded'})
    const card=p.locator('.tm-feed article[data-feed-id]').filter({hasText:'Cà phê Tùng và Hồ Xuân Hương'}).first()
    await card.waitFor()
    const row=card.locator('.tm-post-actions')
    await row.scrollIntoViewIfNeeded()
    await settle(p)
    r.hits=hits
    const state=()=>card.evaluate(el=>{
     const d=el.getBoundingClientRect()
     return {y:d.top,relative:el.querySelector('.tm-post-actions').getBoundingClientRect().top-d.top,
      links:[...el.querySelectorAll('a[href^="/places/"]')].map(a=>a.innerText),pending:el.querySelectorAll('[aria-busy=true]').length,
      plan:el.querySelectorAll('a[href="/trips/new?from=post"]').length}
    })
    r.before=await state()
    await lab.shot(p,'slow-before-'+r.width)
    open()
    await card.locator('a[href="/trips/new?from=post"]').waitFor()
    await p.waitForLoadState('networkidle')
    await settle(p)
    r.after=await state()
    await lab.shot(p,'slow-after-'+r.width)
    // The two-place post uses text links. Its single-place neighbours
    // also had to wait for the same catalogue before mounting their cover.
    const cover=p.locator('.tm-feed a.tm-post-place[data-image=true]').first()
    await cover.scrollIntoViewIfNeeded()
    await cover.locator('img').waitFor({timeout:3000})
    r.cover=await cover.evaluate(async a=>{
     const image=a.querySelector('img')
     await image.decode()
     return {id:a.getAttribute('href'),width:image.naturalWidth,height:image.naturalHeight}
    })
    assert(r.cover.width>0&&r.cover.height>0,'Missing deferred cover after catalogue arrival')
    await lab.shot(p,'slow-decoded-'+r.width)
    r.shift=r.after.relative-r.before.relative
    assert(r.hits>0)
    assert(!r.before.links.some(x=>/^Địa điểm \d/.test(x)))
    assert(r.before.plan===0&&r.after.plan===1)
    assert(Math.abs(r.shift)<4)
   }finally{open()}
  },[[1536,699],[390,844],[320,700]])
 }finally{await f.undo()}
}
