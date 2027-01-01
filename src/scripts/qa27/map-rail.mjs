// Inspect the five map controls beneath the top toolbar at the exact offset
// seen in motion traces. A DOM rectangle alone is not a live button.
import assert from 'node:assert/strict'
import {btn} from '../qa96/finance.mjs'
import {stable} from '../qa96/map.mjs'
import {settle} from '../qa96/layers.mjs'
const atlas='.tm-discover-page>.tm-atlas'
const selector='.tm-pin-pager button,.tm-zoom button'
async function state(p){
 await settle(p)
 return p.locator(atlas).evaluate((map,selector)=>{
  const edge=document.querySelector('.tm-mobile-utility').getBoundingClientRect().bottom
  const buttons=Array.from(map.querySelectorAll(selector)).filter(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!el.disabled)
  return {offset:scrollY,edge,clip:document.querySelector('main').style.clipPath,
   buttons:buttons.map(el=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    const samples=Array.from({length:9},(_,i)=>{
     const probeY=r.top+(i+1)*r.height/10
     return {under:probeY<edge,hit:el.contains(document.elementFromPoint(x,probeY)),painted:document.elementsFromPoint(x,probeY).some(e=>el.contains(e))}
    })
    return {name:el.getAttribute('aria-label'),top:r.top,bottom:r.bottom,x,y,
     focus:document.activeElement===el,center:el.contains(document.elementFromPoint(x,y)),samples}
   })}
 },selector)
}
async function visit(lab,p,r){
 await lab.login(p,0)
 await p.goto('/explore')
 const q=p.getByRole('searchbox')
 await q.fill('da lat')
 await q.press('Enter')
 await btn(p,/Xem trên bản đồ · Cà phê Tùng/).tap()
 const selected=p.locator(atlas+' .tm-map-pin[aria-pressed=true]').first()
 await selected.waitFor()
 await stable(p)
 await selected.tap()
 await p.locator(atlas+' .tm-search-area:enabled').waitFor()
 await stable(p)
 if(await btn(p,'Mở rộng danh sách').isVisible())await p.locator('.tm-resize-map').tap()
 await stable(p)
 const move=async offset=>{
  await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),offset)
  return state(p)
 }
 const prefix='top-edge-'+r.engine+'-'
 r.start=await move(0)
 const pager=p.locator(atlas+' .tm-pin-pager button')
 await pager.first().focus()
 r.part=await move(155)
 await lab.shot(p,prefix+'partial')
 r.scrolled=await move(177)
 await lab.shot(p,prefix+'hidden')
 for(const sample of [r.start,r.part,r.scrolled]){
  assert.equal(sample.buttons.length,5)
  for(const b of sample.buttons)for(const s of b.samples){
   if(s.under)assert(!s.painted&&!s.hit,'Point under toolbar remains interactive')
   else assert(s.hit,'Exposed point does not reach intended button')
  }
 }
 assert.equal(r.scrolled.offset,177)
 assert(r.scrolled.buttons.every(b=>b.bottom<=r.scrolled.edge+1))
 await p.keyboard.press('Tab')
 r.returned=await state(p)
 await lab.shot(p,prefix+'tab')
 const current=r.returned.buttons.find(b=>b.focus)
 assert(current&&current.center&&current.top>=r.returned.edge-1,'Keyboard did not reveal next button')
 const before=await selected.getAttribute('aria-label')
 await p.touchscreen.tap(current.x,current.y)
 await stable(p)
 r.changed=(await selected.getAttribute('aria-label'))!==before
 assert(r.changed&&new URL(p.url()).pathname==='/explore')
 r.ok=true
}
export default async function railMap(lab){
 const rows=[]
 for(const engine of ['edge','webkit']){
  const p=await lab.open({engine,width:320,height:700,scheme:'light',mobile:true,motion:'no-preference'})
  const row={engine}
  rows.push(row)
  try{await visit(lab,p,row)}
  finally{await lab.save('map-rail',rows);await p.context().close()}
 }
}
