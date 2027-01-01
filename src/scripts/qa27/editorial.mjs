import assert from 'node:assert/strict'
import {issue} from '../qa96/social.mjs'
import {posts,load} from '../qa96/posts.mjs'
import {frames} from './e36.mjs'
import {scan,sizes} from './touch.mjs'
import {btn} from '../qa96/finance.mjs'

export default async function run(lab){
 const f=await posts(lab)
 const results=[]
 let ed
 try{
  ed=await issue(lab,f)
  await f.update(1,{placeIds:['vn-tam-coc']})
  for(const [width,height] of sizes.filter(([w,h])=>w<500||[768,1366].includes(w)||w===1536&&h===699)){
   const p=await lab.open({width,height,mobile:width<1024,scheme:'dark'})
   await p.clock.setFixedTime(new Date('2027-01-03T08:00:00+07:00'))
   try{
    await lab.login(p,0)
    await load(p)
    const card=p.locator('.tm-feed [data-feed-id="'+f.ids[1]+'"]')
    if(!await card.count() && await btn(p,'Tải thêm').isVisible())await btn(p,'Tải thêm').click()
    await card.locator('.tm-editorial-note').waitFor()
    await p.evaluate(()=>document.fonts.ready)
    const row={width,height,zooms:[],scans:[]}
    results.push(row)
    await frames(p)
    row.scans.push(await scan(p))
    const cta=p.locator('.tm-feed [data-feed-id] .tm-post-plan').first()
    if(await cta.count() && width<1024){
     await cta.evaluate(e=>{
      const r=e.getBoundingClientRect()
      const d=document.querySelector('.tm-mobile-bottom nav').getBoundingClientRect()
      scrollBy({top:r.top+r.height/2-d.top-d.height/2,behavior:'instant'})
     })
     await frames(p)
     row.scans.push(await scan(p))
     await cta.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
     await frames(p)
     row.hits=await cta.evaluate(e=>{
      const r=e.getBoundingClientRect()
      return {height:r.height,ok:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}
     })
    }
    for(const pct of width===320||width===390||width===1536?[100,200]:[100]){
     if(pct>100)await p.evaluate(v=>document.documentElement.style.fontSize=v+'%',pct)
     await card.locator('.tm-post-heading').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
     await frames(p)
     const info=await card.evaluate(el=>{
      const when=el.querySelector('.tm-post-when')
      const walk=document.createTreeWalker(when,NodeFilter.SHOW_TEXT)
      let n
      while((n=walk.nextNode())&&!n.data.includes('Đăng')){}
      const range=document.createRange()
      if(n){const start=n.data.indexOf('Đăng');range.setStart(n,start);range.setEnd(n,start+4)}
      const top=n?Array.from(range.getClientRects(),r=>Math.round(r.y)):[]
      const sizes={}
      for(const [key,q] of Object.entries({author:'strong',clock:'time',note:'.tm-editorial-note',body:'p',action:'.tm-post-plan'})){
       const e=el.querySelector(q)
       if(!e)continue
       const s=getComputedStyle(e)
       sizes[key]=[s.fontSize,s.lineHeight,s.color,e.getBoundingClientRect().height]
      }
      const box=when.getBoundingClientRect()
      const visible=when.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))
      return {visible,lines:new Set(top).size,text:when.innerText,whenHeight:box.height,sizes,times:[...el.querySelectorAll('.tm-post-heading time')].map(t=>Date.parse(t.dateTime)),overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth)}
     })
     row.zooms.push({pct,...info})
     if([320,390,1536].includes(width))await lab.shot(p,'editorial-'+width+'-'+pct)
    }
    await lab.save('editorial',results)
   }catch(e){await lab.shot(p,'editorial-fail-'+width);throw e}
   finally{await p.context().close()}
  }
  for(const row of results){
   for(const v of row.zooms){
    assert(v.visible,'Post header must be visible at '+row.width+' '+v.pct)
    assert.equal(v.lines,1,'Đăng must stay on the same line '+row.width+' '+v.pct)
    assert.equal(v.overflow,0)
    assert.deepEqual(v.times,[f.records[1].createdAt,ed.editionAt])
   }
   assert(!row.scans.some(s=>s.controls.some(c=>c.byDock&&c.overlap&&!c.clipped)))
   if(row.hits)assert(row.hits.ok)
  }
  const variants=[]
  const uid='tm-ed-v1-'+lab.hash(lab.run+'editorial').slice(0,20)
  const label='Ban biên tập du lịch miền Trung và Tây Nguyên'
  await lab.db.doc('beta2Accounts/'+uid).update({displayName:label})
  await f.update(1,{createdAt:ed.editionAt-86400000})
  for(const scheme of ['dark','light'])for(const [width,height] of [[320,700],[390,844],[1536,699]]){
   const p=await lab.open({width,height,scheme,mobile:width<1024})
   try{
    await lab.login(p,0)
    await load(p)
    const card=p.locator('.tm-feed [data-feed-id="'+f.ids[1]+'"]')
    if(!await card.count() && await btn(p,'Tải thêm').isVisible())await btn(p,'Tải thêm').click()
    await card.locator('.tm-editorial-note').waitFor()
    await p.evaluate(()=>document.fonts.ready)
    for(const pct of [100,200]){
     await p.evaluate(value=>document.documentElement.style.fontSize=value+'%',pct)
     await card.locator('.tm-post-heading').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
     await frames(p)
     const state=await card.evaluate(el=>{
      const colors={}
      for(const [name,sel] of Object.entries({author:'.tm-post-identity strong',clock:'time',note:'.tm-editorial-note',body:'p',action:'.tm-post-plan'})){
       const node=el.querySelector(sel)
       if(!node)continue
       let ancestor=node
       while(ancestor&&getComputedStyle(ancestor).backgroundColor==='rgba(0, 0, 0, 0)')ancestor=ancestor.parentElement
       colors[name]=[getComputedStyle(node).color,ancestor?getComputedStyle(ancestor).backgroundColor:null]
      }
      return {colors,name:el.querySelector('.tm-post-identity strong').textContent,
       times:[...el.querySelectorAll('.tm-post-heading time')].map(t=>[t.innerText,t.dateTime]),
       overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth)}
     })
     variants.push({scheme,width,pct,...state})
     await lab.save('labels',variants)
     await lab.shot(p,'name-'+scheme+'-'+width+'-'+pct)
    }
   }finally{await p.context().close()}
  }
  for(const item of variants){
   assert.equal(item.name,label)
   assert.equal(item.overflow,0)
   assert.equal(item.times.length,2)
   assert.notEqual(item.times[0][0],item.times[1][0])
  }
 }finally{await f.undo();await ed?.undo()}
}
