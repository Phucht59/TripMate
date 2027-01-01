import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {posts,load} from '../qa96/posts.mjs'
import {issue} from '../qa96/social.mjs'
import {btn} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
const date=Date.parse('2026-12-30T19:58:00+07:00')
const card='.tm-feed [data-feed-id][data-component=social-post] a.tm-post-place'

async function coverWatch(p,baseURL){
 const events=[]
 const collect=(request,status)=>{
  if(request.resourceType()!=='image')return
  const u=new URL(request.url())
  if(u.origin===baseURL&&u.pathname.startsWith('/assets/catalog/'))events.push({path:u.pathname,status})
 }
 p.on('response',r=>collect(r.request(),r.status()))
 p.on('requestfailed',r=>collect(r,'failed'))
 // A failed image can be removed by React's onError before the first sample.
 // Only collect the local catalogue path associated with this post ID.
 await p.addInitScript(selector=>{
  window.__editionCovers=[]
  for(const type of ['load','error'])document.addEventListener(type,event=>{
   const el=event.target
   if(!(el instanceof HTMLImageElement)||!el.closest(selector))return
   const url=new URL(el.currentSrc||el.src,location.origin)
   if(url.origin===location.origin&&url.pathname.startsWith('/assets/catalog/'))
    window.__editionCovers.push({id:el.closest('[data-feed-id]').dataset.feedId,path:url.pathname,type})
  },true)
 },card)
 return events
}

async function sample(link){
 return link.evaluate(a=>{
  const bounds=el=>{
   const r=el.getBoundingClientRect()
   return [r.left,r.top,r.width,r.height]
  }
  const local=src=>{
   if(!src)return null
   const u=new URL(src,location.origin)
   return u.origin===location.origin&&u.pathname.startsWith('/assets/catalog/')?u.pathname:null
  }
  const visible=el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true})
  const img=a.querySelector('img'),[x,y,w,h]=bounds(a)
  const cx=x+w/2,cy=y+h/2
  const top=document.querySelector('.tm-mobile-utility')?.getBoundingClientRect().bottom||0
  const bar=document.querySelector('.tm-mobile-bottom nav')?.getBoundingClientRect()
  const bottom=bar?.height?bar.top:innerHeight
  const id=a.closest('[data-feed-id]').dataset.feedId
  const hit=a.contains(document.elementFromPoint(cx,cy))
  const inView=visible(a)&&w>0&&h>0&&cx>=0&&cx<innerWidth&&cy>=top&&cy<bottom&&hit
  const box=img?bounds(img):null
  const painted=!!(img&&visible(img)&&box[2]>0&&box[3]>0&&cx>=box[0]&&cx<box[0]+box[2]&&cy>=box[1]&&cy<box[1]+box[3])
  const path=local(img?.currentSrc||img?.src)
  return {id,place:a.getAttribute('aria-label'),label:a.querySelector('small')?.innerText,
   rect:[x,y,w,h],top,bottom,scrollY,hit,inView,expectsImage:a.dataset.image==='true',
   image:!!img,complete:img?.complete??false,naturalWidth:img?.naturalWidth??0,naturalHeight:img?.naturalHeight??0,
   box,painted,path,events:window.__editionCovers.filter(e=>e.id===id),
   valid:!!(inView&&painted&&path&&img.complete&&img.naturalWidth>0&&img.naturalHeight>0)}
 })
}

async function coverProof(lab,p,width,events){
 const links=p.locator(card)
 await links.first().waitFor()
 await settle(p)
 const index=await links.evaluateAll(els=>{
  const eligible=els.map((a,i)=>({a,i})).filter(({a})=>a.dataset.image==='true')
  const current=eligible.find(({a})=>{
   const r=a.getBoundingClientRect()
   return a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  })
  return current?.i??eligible[0]?.i??0
 })
 const first=await sample(links.nth(index))
 // Track the same fixture identity across late catalogue/layout changes.
 const link=p.locator('.tm-feed [data-feed-id="'+first.id+'"] a.tm-post-place').first()
 if(!first.inView){
  await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await settle(p)
 }
 const snapshot=async phase=>{
  const state=await sample(link)
  const file='edition24-'+width+'-cover-'+phase+'.png'
  await p.screenshot({path:lab.root+'/'+file,animations:'allow'})
  return {...state,file}
 }
 const started=performance.now()
 const stable=await snapshot('stable')
 // Wall time is independent of the fixture's installed browser clock.
 await pause(Math.max(0,2000-(performance.now()-started)))
 const elapsedMs=Math.round(performance.now()-started)
 const later=await snapshot('2s')
 const paths=new Set([first,stable,later].flatMap(s=>[s.path,...s.events.map(e=>e.path)]).filter(Boolean))
 const network=events.filter(e=>paths.has(e.path))
 const errors=network.filter(e=>e.status==='failed'||e.status>=400)
 const failure=!later.inView?'cover center outside reading area':!later.image?'no img mounted':
  !later.path?'missing local catalogue source':!later.naturalWidth?'image unavailable':
  !later.valid?'image not visible or incomplete':null
 return {first,scrolled:!first.inView,stable,later,elapsedMs,network,errors,failure}
}

export default async function run(lab){
 const f=await posts(lab)
 const results=[]
 let ed
 try{
  ed=await issue(lab,f)
  const uid='tm-ed-v1-'+lab.hash(lab.run+'editorial').slice(0,20)
  await Promise.all(f.ids.map((_,i)=>f.update(i,{uid,createdAt:date+i*1000,editionAt:date+30000,kind:'status',mediaIds:[]})))
  for(const [width,height] of [[390,844],[1536,699],[320,700]]){
   const p=await lab.open({width,height,mobile:width<1024,clock:'2027-01-03T08:00:00+07:00'})
   try{
    await lab.login(p,0)
    const events=await coverWatch(p,lab.baseURL)
    await load(p)
    const list=p.locator('.tm-feed [data-feed-id][data-component=social-post]')
    const more=btn(p,'Tải thêm')
    if(await list.count()<24 && await more.isVisible())await more.click()
    await list.nth(23).waitFor({state:'attached'})
    const row=await list.evaluateAll(cards=>({
     ids:cards.map(c=>c.dataset.feedId),captions:cards.filter(c=>c.querySelector('.tm-editorial-note')).length,
     stamps:cards.map(c=>[...c.querySelectorAll('.tm-post-heading time')].map(t=>Date.parse(t.dateTime))),
     minutes:document.querySelector('.tm-feed').innerText.split('19:58').length-1,
     first:cards[0].querySelector('.tm-post-heading').innerText,
     editions:document.querySelectorAll('.tm-digest-title time').length,
     viewport:[document.documentElement.scrollWidth,document.documentElement.clientWidth],
     overflow:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth)
    }))
    const record={width,...row}
    results.push(record)
    await lab.shot(p,'edition24-'+width)
    try{record.cover=await coverProof(lab,p,width,events)}
    catch(e){
     record.cover={failure:'Could not inspect the selected catalogue cover ('+e.name+')'}
     await lab.shot(p,'edition24-'+width+'-cover-failed')
    }
    await lab.save('edition24',results)
    assert.equal(new Set(row.ids).size,24)
    assert.equal(row.captions,24)
    assert.equal(row.overflow,0)
    assert.deepEqual(row.stamps.map(stamps=>stamps[0]).sort(),f.ids.map((_,i)=>date+i*1000).sort())
   }finally{await p.context().close()}
  }
  for(const row of results)assert(row.minutes>0&&row.minutes<row.ids.length,'Repeated issue clock '+row.minutes)
  const missing=results.filter(r=>r.cover.failure).map(r=>[r.width,r.cover.failure,r.cover.errors])
  assert.deepEqual(missing,[],'Editorial cover after 2s: '+JSON.stringify(missing))
 }finally{await ed?.undo();await f.undo()}
}
