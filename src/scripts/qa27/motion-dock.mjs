import assert from 'node:assert/strict'
import {settle} from '../qa96/layers.mjs'
import {client} from '../qa96/client.mjs'
import {btn} from '../qa96/finance.mjs'
import {sizes,scan} from './touch.mjs'

async function sweep(p){
 return p.evaluate(async()=>{
  const selector='a[href],button:not(:disabled),summary,input:not(:disabled)'
  const data=[],events=[]
  const main=document.getElementById('main-content')
  const sample=()=>[scrollY,Math.floor(main.getBoundingClientRect().top),main.style.clipPath]
  const observe=()=>events.push(sample())
  window.addEventListener('scroll',observe,{passive:true})
  for(const fraction of [0,.083,.28,.62,1,.16,0]){
   scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*fraction,behavior:'instant'})
   for(let step=0;step<3;step++){
    await new Promise(resolve=>requestAnimationFrame(resolve))
    const nav=document.querySelector('.tm-mobile-bottom nav')?.getBoundingClientRect()
    const collisions=[],clipped=[]
    let checked=0
    if(nav?.width)for(const node of document.querySelectorAll('main '+selector.split(',').join(',main '))){
     if(!node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||node.closest('[inert]'))continue
     const box=node.getBoundingClientRect()
     const x=box.left+box.width/2,y=box.top+box.height/2
     if(box.width<10||box.height<10||y<nav.top-12||y>innerHeight||x<0||x>=innerWidth)continue
     const stack=document.elementsFromPoint(x,y)
     const label=node.getAttribute('aria-label')||node.innerText?.slice(0,30)
     if(!stack.some(el=>node.contains(el))){clipped.push(label);continue}
     checked++
     if(!node.contains(stack[0])&&stack[0]?.closest('.tm-mobile-bottom'))collisions.push(label)
    }
    data.push({fraction,step,y:scrollY,top:nav?.top,checked,clipped,collisions,box:sample(),events:events.splice(0)})
   }
  }
  window.removeEventListener('scroll',observe)
  return data
 })
}
export default async function run(lab){
 const rows=[],api=await client(lab,5)
 const places=['da-lat','vn-thuy-ta','vn-ca-phe-tung','ha-long','hoi-an','vn-tam-coc']
 for(const id of places)await api('/v1/saved/place/'+id,{enabled:true},'PUT')
 for(const [width,height] of sizes.filter(([w])=>w<1024||w===1536)){
  // Native rAF and real scroll dispatch must run on the same time base.
  const p=await lab.open({width,height,mobile:width<1024})
  const row={width,height,sections:[]}
  rows.push(row)
  try{
   await lab.login(p,5)
   for(const [url,sel] of [['/explore','.tm-moment'],['/saved','.tm-library-item'],['/community','.tm-feed [data-feed-id]']]){
    await p.goto(url)
    if(url==='/saved')await btn(p,'Địa điểm').click()
    await p.locator(sel).first().waitFor()
    await settle(p)
    if(url==='/explore'){
     row.nav=await p.locator('header a,header button,.tm-mobile-bottom a,.tm-mobile-bottom button').evaluateAll(es=>es.map(e=>{
      const r=e.getBoundingClientRect()
      return {name:(e.getAttribute('aria-label')||e.innerText).slice(0,43),w:r.width,h:r.height,y:r.y}
     }).filter(v=>v.w>0&&v.h>0&&v.y<innerHeight))
     await lab.shot(p,'dock-'+width+'x'+height)
    }
    const section={url,samples:await sweep(p),base:await scan(p)}
    row.sections.push(section)
    await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}))
    await settle(p)
    section.bottom=await scan(p)
    await lab.save('dock-motion',rows)
   }
  }finally{await p.context().close()}
 }
 for(const r of rows)for(const s of r.sections){
  assert.equal(s.base.overflow+s.bottom.overflow,0)
  assert.equal(s.samples.flatMap(x=>x.collisions).length,0,r.width+' '+s.url)
 }
}
