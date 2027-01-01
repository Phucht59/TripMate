import assert from 'node:assert/strict'
import {sizes,btn} from './finance.mjs'
import {clock} from './fixture.mjs'
import {settle} from './layers.mjs'

const selector='.tm-moment[data-result]'
const route='**/v1/discovery?*'
const more=p=>btn(p,'Xem thêm gợi ý')
const refresh=p=>btn(p,'Làm mới gợi ý')
const idList=rows=>rows.map(c=>c.id)
const unique=items=>new Set(items).size
const src='/assets/catalog/'
async function rows(p){
 await settle(p)
 return p.locator(selector).evaluateAll(els=>els.map(e=>{
  const a=e.querySelector('a'),img=e.querySelector('img')
  return {id:e.dataset.result,link:a.getAttribute('href'),label:a.querySelector('strong')?.textContent,
   art:!!e.querySelector('.tm-art-credit'),pic:img?.getAttribute('src')??'',topic:e.dataset.topic,
   y:Math.round(e.getBoundingClientRect().top+scrollY),
   occluded:Array.from(e.querySelectorAll('button')).some(b=>{
    const r=b.getBoundingClientRect()
    return Array.from(e.querySelectorAll('a strong,a small,a .tm-match-quote')).some(t=>{
     const box=t.getBoundingClientRect()
     return box.bottom>r.top+3&&box.top<r.bottom-3&&box.right>r.left+3&&box.left<r.right-3
    })
   })}
 }))
}
export async function fresh(lab,width,session,limit){
 const p=await lab.open({width,height:sizes.find(s=>s[0]===width)[1],mobile:width<1000,clock})
 await lab.login(p,0)
 if(session)await p.route(route,r=>{
  const url=new URL(r.request().url())
  assert.equal(url.origin,lab.baseURL)
  url.searchParams.set('session',session)
  if(limit)url.searchParams.set('limit',String(limit))
  return r.fallback({url:url.href})
 })
 return p
}
const request=p=>p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/discovery'&&r.status()===200)
export async function start(p){
 const first=request(p)
 await p.goto('/explore')
 const {items}=await (await first).json()
 await p.locator(selector).nth(items.length-1).waitFor({state:'attached'})
 await refresh(p).waitFor()
 return items
}
export async function getBatch(p){
 const count=await p.locator(selector).count()
 const next=request(p)
 await more(p).click()
 const {items}=await (await next).json()
 await p.locator(selector).nth(count+items.length-1).waitFor({state:'attached'})
 return items
}
export async function baseline(lab,widths=[390,1536]){
 const report=[]
 for(const width of widths){
  const p=await fresh(lab,width,'qa96_collection_X4')
  const reads=[]
  p.on('response',r=>{
   if(new URL(r.url()).pathname.startsWith(src)&&r.ok())reads.push(r.body().then(b=>b.length).catch(()=>null))
  })
  try{
   const one=await start(p)
   await settle(p)
   await lab.shot(p,'opening-'+width)
   const initial=await rows(p)
   const two=await getBatch(p)
   const all=await rows(p)
   const info=[...one,...two].map(c=>({id:c.kind+'-'+c.id,city:c.value.destination,topic:c.topic,author:c.value.author?.handle}))
   assert.deepEqual(idList(all),idList(info))
   assert.deepEqual(idList(all.slice(0,initial.length)),idList(initial))
   assert.equal(unique(all.map(c=>c.link)),all.length)
   const metrics={width,count:all.length,art:all.filter(r=>r.art).length,pics:all.filter(r=>r.pic.startsWith(src)).length,
    line12:all[11].y,occluded:all.filter(r=>r.occluded).length,cols:await p.locator('.tm-moments').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns)}
   const parts=await Promise.all(reads)
   const bytes=parts.length&&parts.every(Boolean)?parts.reduce((a,b)=>a+b,0):null
   report.push({metrics,bytes,info,all})
   await lab.save('grid',report)
  }finally{await p.context().close()}
 }
 return report.map(entry=>entry.metrics)
}

function gate(){
 let release,arrived
 const held=new Promise(r=>release=r)
 const ready=new Promise(r=>arrived=r)
 return {held,ready,release,arrived}
}
async function stable(p,images){
 if(images)images.step='animations'
 await settle(p)
 if(images)images.step='decode'
 await p.evaluate(async()=>{
  await document.fonts.ready
  // getBoundingClientRect includes pixels clipped out by the mobile dock.
  // Native lazy images there have no request to decode until scrolled in.
  const images=[...document.querySelectorAll('.tm-moment img')]
  if(!images.length)return
  const visible=await new Promise(resolve=>{
   const found=[],pending=new Set(images)
   const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(pending.delete(entry.target)&&entry.intersectionRect.width*entry.intersectionRect.height>0)found.push(entry.target)
    if(!pending.size){observer.disconnect();resolve(found)}
   })
   images.forEach(im=>observer.observe(im))
  })
  await Promise.all(visible.map(im=>im.decode()))
 })
 if(images)images.step='layout'
 await settle(p)
}
const first='place-ha-long'
async function pages(p,images){
 const last=p.locator(selector).last()
 await more(p).scrollIntoViewIfNeeded()
 await stable(p)
 const before=await rows(p)
 const lastId=before.at(-1).id
 const y=await last.evaluate(e=>e.getBoundingClientRect().top)
 const pos=await more(p).boundingBox()
 const g=gate()
 const count=[]
 const hold=async r=>{
  if(new URL(r.request().url()).searchParams.has('cursor')){
   count.push(1)
   g.arrived()
   await g.held
  }
  return r.fallback()
 }
 await p.route(route,hold)
 const done=request(p)
 await p.route('**/assets/catalog/ha-long*.webp',images.wait)
 try{
  const tap=()=>p.mouse.click(pos.x+pos.width/2,pos.y+pos.height/2)
  const cursor=p.waitForRequest(r=>new URL(r.url()).searchParams.has('cursor'))
  await tap()
  await cursor
  await g.ready
  await tap()
  await settle(p)
  assert.equal(count.length,1)
  assert.equal(await p.locator(selector).count(),before.length)
 }finally{g.release()}
 const next=await (await done).json()
 await p.locator(selector).nth(before.length+next.items.length-1).waitFor({state:'attached'})
 await p.unroute(route,hold)
 await settle(p)
 const after=await rows(p)
 const drift=await p.locator('[data-result="'+lastId+'"]').evaluate(e=>e.getBoundingClientRect().top)-y
 assert.deepEqual(idList(after.slice(0,before.length)),idList(before))
 assert.equal(unique(idList(after)),after.length)
 assert.equal(unique(after.map(c=>c.link)),after.length)
 assert.equal(after.length,before.length+next.items.length)
 assert(Math.abs(drift)<=4,'append changed last tile by '+drift)
 return {count:before.length,expanded:after.length,requests:count.length,drift,after}
}
async function hop(p,lab,width,method,images){
 images.step='before'
 const before=await rows(p)
 const item=p.locator('[data-result="'+first+'"]')
 const a=item.locator('a').first()
 const top=()=>a.locator('strong').first().evaluate(e=>e.getBoundingClientRect().top)
 const coord=await top()
 images.step='scroll'
 await item.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
 await settle(p)
 const positioned=await top()
 if(method==='keyboard'){
  const previous=p.locator(selector).nth(before.findIndex(r=>r.id===first)-1).locator('button:visible,a:visible').last()
  await previous.evaluate(b=>b.focus({preventScroll:true}))
  await p.keyboard.press('Tab')
  assert(await a.evaluate(e=>e===document.activeElement),'focus from previous result')
 }
 const focused=await top()
 images.step='activate'
 if(method==='keyboard')await p.keyboard.press('Enter')
 else{
  const rect=await a.locator('strong').first().boundingBox()
  await p.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)
 }
 images.step='detail'
 await p.waitForURL(u=>u.pathname==='/places/ha-long')
 images.step='gallery'
 const gallery=p.locator('main figure').first()
 await btn(gallery,/Vách đá nhìn từ thuyền kayak/).click()
 assert.equal(await btn(gallery,/Vách đá nhìn từ thuyền kayak/).getAttribute('aria-pressed'),'true')
 const {late,g,wait}=images
 const assets='**/assets/catalog/ha-long*.webp'
 let returned
 try{
  images.step='back'
  await btn(p,'Quay lại Khám phá').click()
  await p.waitForURL('**/explore')
  await item.waitFor()
  await settle(p)
  returned=await top()
 }finally{g.release()}
 images.step='released'
 await stable(p,images)
 images.step='unroute'
 await p.unroute(assets,wait)
 images.step='check'
 assert(await a.locator('img').evaluate(im=>im.complete&&im.naturalWidth>0),'returned cover decoded')
 const loaded=await top()
 const focusedAgain=await a.evaluate(e=>e===document.activeElement)
 const result={width,method,coord,positioned,focused,returned,loaded,focusedAgain,late:late.length,
  count:before.length,query:await p.getByRole('searchbox').inputValue(),active:await btn(p,'Tất cả').getAttribute('aria-pressed')}
 images.step='screenshot'
 await lab.shot(p,'return-'+width+'-'+method)
 assert.deepEqual(idList(await rows(p)),idList(before))
 return result
}
export async function review(lab,widths=[390,1536,320,768]){
 const checks=[]
 for(const width of widths){
  const p=await fresh(lab,width,'qa96_collection_X4')
  const g=gate()
  const late=[]
  const images={late,g,wait:async r=>{
   if(new URL(r.request().frame().url()).pathname==='/explore'){
    late.push(new URL(r.request().url()).pathname)
    await g.held
   }
   return r.fallback()
  }}
  // A held catalog image must never block this test's own decoder.
  // Treat a stalled gate as a failure with the last observed phase.
  let timedOut
  const watchdog=setTimeout(async()=>{
   timedOut=images.step??'pages'
   console.error('grid delayed asset stalled',width,timedOut,new URL(p.url()).pathname,late)
   g.release()
   const pending=await p.evaluate(()=>[document.fonts.status,document.visibilityState,Array.from(document.querySelectorAll('.tm-moment img')).filter(el=>{
    const box=el.getBoundingClientRect()
    return box.bottom>0&&box.top<innerHeight
   }).map(im=>[im.loading,im.complete,im.naturalWidth,im.getBoundingClientRect().y,new URL(im.currentSrc||im.src,location.href).pathname])]).catch(()=>null)
   await lab.save('grid-timeout',{timedOut,width,pending})
   void p.close().catch(()=>{})
  },20000)
  try{
   await start(p)
   const {after,...batch}=await pages(p,images)
   assert(after.findIndex(r=>r.id===first)>=batch.count)
   const entry={width,batch,hops:[]}
   checks.push(entry)
   await lab.save('return',checks)
   for(const method of ['mouse','keyboard']){
    entry.hops.push(await hop(p,lab,width,method,images))
    await lab.save('return',checks)
    const h=entry.hops.at(-1)
    assert(h.focusedAgain&&h.query===''&&h.active==='true')
    assert(Math.abs(h.focused-h.loaded)<=4,'return drift '+(h.loaded-h.focused))
    if(method==='mouse')assert(h.late>0)
   }
  }finally{clearTimeout(watchdog);g.release();await p.context().close();assert.equal(timedOut,undefined)}
 }
 return checks
}

async function variants(lab,width){
 const p=await fresh(lab,width)
 try{
  const sets=[]
  for(const term of ['ca phe da lat','Cà Phê  Đà Lạt','CA PHE   DA LAT']){
   if(!sets.length)await p.goto('/explore')
   const q=p.getByRole('searchbox')
   await q.fill(term)
   await q.press('Enter')
   const list=p.locator('.tm-category-venues a[href^="/places/"]')
   await list.nth(3).waitFor()
   const note=p.locator('a[href="/places/da-lat?note=ca-phe"]')
   if(!await note.isVisible())await p.getByText(/Đọc trước khi đi/).first().click()
   await note.waitFor()
   await p.getByRole('link',{name:/Là Việt Chưa có ghim riêng/}).first().waitFor()
   const links=await list.evaluateAll(links=>links.map(a=>a.pathname).sort())
   assert.equal(unique(links),4)
   if(sets.length)assert.deepEqual(links,sets[0].links)
   const card=p.locator('.tm-category-venues a[href="/places/vn-ca-phe-tung"]').first()
   await card.click()
   await p.waitForURL('**/places/vn-ca-phe-tung')
   await btn(p,'Quay lại Khám phá').click()
   await card.waitFor()
   await stable(p)
   assert.equal(await q.inputValue(),term)
   assert(await card.evaluate(e=>e===document.activeElement))
   await note.waitFor()
   sets.push({term,links,unpinned:'la-viet',returnFocus:true})
  }
  return sets
 }finally{await p.context().close()}
}
async function rounds(lab,width){
 const p=await fresh(lab,width)
 const report=[]
 const summarize=items=>items.map(c=>({id:c.kind+'-'+c.id,topic:c.topic??'',area:c.value.destination??'',author:c.value.author?.handle??'',photo:c.value.photo||''}))
 try{
  let prev=summarize(await start(p))
  for(let i=0;i<3;i++){
   const done=request(p)
   await refresh(p).click()
   const now=summarize((await (await done).json()).items)
   await refresh(p).waitFor()
   await p.locator(selector).nth(now.length-1).waitFor({state:'attached'})
   const links=await rows(p)
   assert.deepEqual(idList(links),idList(now))
   assert.equal(unique(links.map(r=>r.link)),links.length)
   const repeats={}
   for(const key of ['id','topic','area','author','photo']){
    const counted=now.filter(e=>!!e[key]&&(key!=='photo'||e[key].startsWith(src)))
    repeats[key]=[counted.filter(e=>prev.some(old=>old[key]===e[key])).length,counted.length]
   }
   assert(repeats.id[0]<now.length)
   report.push({count:now.length,repeats})
   prev=now
  }
  return report
 }finally{await p.context().close()}
}
async function sparse(lab,width){
 const p=await fresh(lab,width)
 let page,cycle=0
 try{
  await p.route(route,async r=>{
   assert.equal(new URL(r.request().url()).origin,lab.baseURL)
   if(!page){
    const response=await r.fetch()
    page=await response.json()
    page.items=page.items.filter(c=>c.kind==='place'&&c.value.photo.startsWith(src)).slice(0,4)
    assert.equal(page.items.length,4)
    delete page.nextCursor
   }
   const data=structuredClone(page)
   data.items[0].value.photoCredit.author=''
   data.items[1].value.photoCredit.url=''
   if(cycle>0)data.items=data.items.slice(0,3)
   cycle++
   await r.fulfill({json:data})
  })
  const rejected=[]
  await p.route('**/assets/catalog/*.webp',async r=>{
   const path=new URL(r.request().url()).pathname
   if(path.replace('-thumb.webp','.webp')===page?.items[2].value.photo){
    rejected.push(path)
    return r.abort()
   }
   return r.fallback()
  })
  const first=await start(p)
  const failed=p.locator('[data-result="place-'+first[2].id+'"]')
  await failed.scrollIntoViewIfNeeded()
  await failed.locator('img').waitFor({state:'detached'})
  const before=await rows(p)
  assert.equal(before.length,4)
  assert.equal(before[3].pic,first[3].value.photo)
  assert(before.slice(0,3).every(c=>!c.pic&&c.label&&!c.art))
  assert(rejected.length)
  const done=request(p)
  await refresh(p).click()
  await done
  await p.getByText('Bạn đã xem hết gợi ý mới trong lượt này.',{exact:false}).first().waitFor()
  const after=await rows(p)
  assert.equal(after.length,3)
  assert(!idList(after).includes(before[3].id))
  assert(!after.some(e=>e.pic))
  return {before,after,rejected}
 }finally{await p.context().close()}
}
export async function coverage(lab,widths=[390,1536]){
 const results=[]
 for(const width of widths){
  const entry={width}
  results.push(entry)
  for(const step of [variants,rounds,sparse]){
   entry[step.name]=await step(lab,width)
   await lab.save('coverage',results)
  }
 }
 return results.map(r=>[r.width,r.rounds.length,r.sparse.rejected.length])
}

async function reversed(lab,width){
 const p=await fresh(lab,width)
 const g=gate()
 const order=[]
 try{
  await start(p)
  const sent=p.waitForRequest(r=>new URL(r.url()).searchParams.has('cursor'))
  const delivered=gate()
  await p.route(route,async r=>{
   if(!new URL(r.request().url()).searchParams.has('cursor'))return r.fallback()
   assert.equal(new URL(r.request().url()).origin,lab.baseURL)
   const res=await r.fetch()
   g.arrived()
   await g.held
   order.push('older')
   try{await r.fulfill({response:res})}finally{delivered.release()}
  })
  await more(p).click()
  await sent
  await g.ready
  const q=p.getByRole('searchbox')
  await q.fill('ca phe da lat')
  await q.press('Enter')
  const loc=p.locator('.tm-category-venues a[href^="/places/"]')
  await loc.nth(3).waitFor()
  order.push('newer')
  g.release()
  await delivered.held
  await stable(p)
  assert.equal(await loc.count(),4)
  assert.equal(await q.inputValue(),'ca phe da lat')
  assert.equal(await more(p).count(),0)
  assert.equal(await p.locator('[data-display]').count(),0)
  assert.deepEqual(order,['newer','older'])
  return order
 }finally{g.release();await p.context().close()}
}
export default async function grid(lab,widths=[390,1536,320,768]){
 const metrics=await baseline(lab,widths)
 for(const row of metrics){
  assert.equal(row.art,0)
  assert.equal(row.occluded,0)
  assert(row.pics>0)
 }
 const short=[]
 for(const width of widths){
  const p=await fresh(lab,width,'qa96_dozens',12)
  try{
   const one=await start(p)
   const two=await getBatch(p)
   const all=await rows(p)
   assert.deepEqual([one.length,two.length,unique(all.map(r=>r.link))],[12,12,24])
   assert.deepEqual(idList(all),[...one,...two].map(c=>c.kind+'-'+c.id))
   short.push({width,links:all.map(r=>r.link),topics:[...one,...two].map(r=>r.topic)})
   await lab.save('two-dozen',short)
  }finally{await p.context().close()}
 }
 const results=await review(lab,widths)
 const details=await coverage(lab,widths)
 const timing=[]
 for(const width of widths)timing.push([width,await reversed(lab,width)])
 await lab.save('older-last',timing)
 return {metrics,details,options:results.length}
}
