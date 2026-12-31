import assert from 'node:assert/strict'
import {btn,see} from './finance.mjs'
import {clock} from './fixture.mjs'
const frames=[[320,700],[360,800],[390,844],[768,1024]]
export async function setup(p,lab){
 await lab.login(p,0)
 await p.goto('/explore')
 const query=p.getByRole('searchbox')
 await query.fill('da lat')
 await query.press('Enter')
 await btn(p,/Xem trên bản đồ · Cà phê Tùng/).click()
 const map=p.locator('.tm-discover-page>.tm-atlas')
 await map.locator('.tm-map-pin[aria-pressed=true]').waitFor()
 await stable(p)
 await map.locator('.tm-map-pin[aria-pressed=true]').tap()
 await map.locator('.tm-search-area:enabled').waitFor()
 await stable(p)
 const expand=btn(p,'Mở rộng danh sách')
 if(await expand.isVisible())await expand.tap()
 await stable(p)
}
export async function stable(p){
 await p.evaluate(async()=>{
  await document.fonts.ready
  const sel='.tm-atlas,.tm-atlas button,.tm-place-callout,header'
  let prev='',same=0
  for(let i=0;same<5;i++){
   if(i>180)throw Error('map did not settle')
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const rects=JSON.stringify(Array.from(document.querySelectorAll(sel),e=>{
    const {x,y,width:w,height:h}=e.getBoundingClientRect();return [x,y,w,h].map(Math.round)
   }))
   same=rects===prev?same+1:0
   prev=rects
  }
 })
}
export async function measure(p,frame){
 await stable(p)
 return p.evaluate(frame=>{
  const map=document.querySelector('.tm-discover-page>.tm-atlas')
  const selectors={cluster:'.tm-map-pin[aria-pressed=true]',add:'.tm-add-pin',prev:'.tm-pin-pager button:first-child',
   next:'.tm-pin-pager button:last-child',zoom:'.tm-zoom button:first-child',center:'.tm-zoom button:last-child',
   search:'.tm-search-area',save:'.tm-save-action',retry:'.tm-map-status button,.tm-road-credit button',minus:'.tm-zoom button:nth-child(2)'}
  const box=e=>{
   const r=e.getBoundingClientRect()
   return [r.x,r.y,r.width,r.height]
  }
  const data={frame,scrollY,width:innerWidth,height:innerHeight,map:box(map),controls:{}}
  for(const [name,selector] of Object.entries(selectors)){
   const el=map.querySelector(selector)
   if(!el)continue
   const [x,y,w,h]=box(el)
   const style=getComputedStyle(el)
   const radius=Math.min(w/2,h/2,parseFloat(style.borderTopLeftRadius)*(style.borderTopLeftRadius.endsWith('%')?Math.min(w,h)/100:1))
   const outcomes=[],codes={},bad=[]
   let center
   for(let j=1;j<=9;j++)for(let i=1;i<=9;i++){
    const xx=x+w*i/10,yy=y+h*j/10
    const node=document.elementFromPoint(xx,yy)
    const actual=node?.closest('button,a,[role=button]')
    const corner=Math.hypot(Math.max(0,radius-Math.min(xx-x,x+w-xx)),Math.max(0,radius-Math.min(yy-y,y+h-yy)))>radius+0.02
    const code=actual===el?'hit':actual?'other':node?.closest('header')?'header':!node?'outside':'covered'
    const kind=code==='hit'?code:corner?'corner':code
    codes[kind]=(codes[kind]??0)+1
    const target=actual?.getAttribute('aria-label')||actual?.textContent?.trim().slice(0,30)||node?.tagName||'-'
    if(code!=='hit'&&!corner)bad.push([i,j,code,target])
    if(i===5 && j===5)center=code
    outcomes.push([code,corner,target])
   }
   data.controls[name]={label:el.getAttribute('aria-label')||el.innerText,rect:[x,y,w,h],codes,center,bad,outcomes}
  }
  return data
 },frame)
}
export const summary=row=>[row.frame,row.width,...['cluster','add','prev','next','zoom','center','search','retry'].map(k=>row.controls[k]?.bad.length??'-')]
export async function audit(lab,strict=false){
 const records=[]
 async function test(p,name){
  const row=await measure(p,name)
  records.push(row)
  await lab.save('hit-map',records)
  await lab.shot(p,'map-'+name+'-'+row.width)
  if(strict){
   for(const n of ['cluster','add','prev','next','zoom','minus','center','search',...Object.keys(row.controls).filter(n=>['save','retry'].includes(n))]){
    const target=row.controls[n]
    assert(target,name+' missing '+n)
    assert.equal(target.center,'hit',name+' '+n+' center')
    assert.equal(target.bad.length,0,name+' '+n+' '+JSON.stringify(target.bad.slice(0,2)))
   }
  }
 }
 for(const [width,height] of [frames[2],frames[0],frames[1],frames[3]]){
  const p=await lab.open({width,height,mobile:true,clock})
  try{
   await setup(p,lab)
   await test(p,'direct')
   if(width===320){
    await p.evaluate(()=>window.scrollTo({top:160,behavior:'instant'}))
    await stable(p)
    await p.setViewportSize({width:390,height:844})
    await test(p,'scrolled')
    await p.setViewportSize({width:320,height:700})
    await test(p,'return')
   }
   if(width===390){
    for(const [w,h] of [frames[0],frames[2],frames[1],frames[3],[844,390],frames[2]]){
     await p.setViewportSize({width:w,height:h})
     await test(p,'resize'+records.length)
    }
   }
  }finally{await p.context().close()}
 }
 return records.map(summary)
}
export default async function map(lab){await audit(lab,true);return gestures(lab)}
export async function gestures(lab){
 const result=[]
 for(const [width,height] of frames){
  const p=await lab.open({width,height,mobile:true,clock})
  const atlas=p.locator('.tm-discover-page>.tm-atlas')
  const card=atlas.locator('.tm-place-callout a')
  const active=atlas.locator('.tm-map-pin[aria-pressed=true]')
  const canvas=atlas.locator('canvas')
  const check=async()=>{
   await stable(p)
   const name=await card.locator('strong').innerText()
   assert((await active.getAttribute('aria-label')).startsWith(name),name)
   return {name,href:await card.getAttribute('href'),level:+await canvas.getAttribute('data-level')}
  }
  try{
   await setup(p,lab)
   const entry=await check()
   assert.equal(entry.href,'/places/vn-ca-phe-tung')
   const states=[entry]
   for(let i=0;i<4;i++){
    const toggle=p.locator('.tm-resize-map')
    assert.equal(await toggle.count(),1)
    if(i<2)await toggle.tap()
    else {await toggle.focus();await p.keyboard.press(i===2?'Enter':'Space')}
    await stable(p)
    assert.equal(new URL(p.url()).pathname,'/explore')
    assert.equal(await toggle.getAttribute('aria-expanded'),String(i%2===0))
    if(i>=2)assert(await toggle.evaluate(n=>n===document.activeElement))
    const now=await check()
    states.push(now);assert.deepEqual(now,entry)
   }
   await btn(p,'Điểm tiếp theo').tap()
   const next=await check()
   assert.notEqual(next.href,entry.href)
   await btn(p,'Điểm trước').press('Enter')
   assert.deepEqual(await check(),entry)
   await atlas.locator('.tm-search-area:enabled').waitFor()
   const r=await atlas.locator('.tm-add-pin').boundingBox()
   await p.touchscreen.tap(r.x+r.width*.2,r.y+r.height*.1)
   const dialog=p.getByRole('dialog',{name:'Thêm vào chuyến đi'})
   await dialog.getByText('Cà phê Tùng · Đà Lạt',{exact:true}).waitFor()
   await dialog.getByRole('button',{name:'Đóng'}).tap()
   await dialog.waitFor({state:'hidden'})
   assert.deepEqual(await check(),entry)
   await btn(p,'Bản đồ tổng quan').tap()
   await atlas.locator('[role=status]').filter({hasText:'Tổng quan'}).waitFor()
   const overview=await measure(p,'overview')
   await lab.shot(p,'overview-'+width)
   assert.deepEqual(overview.controls.retry.bad,[])
   assert.equal((await check()).level,0)
   await active.tap()
   await atlas.locator('.tm-search-area:enabled').waitFor()
   assert((await check()).level>0)
   await btn(p,'Lỗi tải bản đồ · Thử lại').waitFor()
   const failure=await measure(p,'error')
   await lab.shot(p,'error-'+width)
   assert.deepEqual(failure.controls.retry.bad,[])
   await btn(p,'Lỗi tải bản đồ · Thử lại').tap()
   await btn(p,'Điểm tiếp theo').tap()
   assert.equal((await check()).href,next.href)
   result.push({width,height,entry,states,next,overview,failure})
   await lab.save('gestures',result)
  }finally{await p.context().close()}
 }
 return result.map(r=>[r.width,r.entry,r.next])
}
