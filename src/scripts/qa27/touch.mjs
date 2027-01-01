import assert from 'node:assert/strict'
import {clock,generate} from '../qa96/fixture.mjs'
import {btn} from '../qa96/finance.mjs'
import {frames} from './e36.mjs'
export const sizes=[[320,700],[360,800],[375,667],[390,844],[412,915],[768,1024],[844,390],[1024,768],[1280,720],[1366,768],[1536,699],[1536,659],[360,740],[430,932]]
export const scan=async p=>p.evaluate(()=>{
 const actionable='button:not(:disabled),a[href],summary,input:not(:disabled),select,textarea,[role=button]:not([aria-disabled=true])'
 const name=el=>(el?.getAttribute('aria-label')||el?.innerText||el?.title||el?.tagName||'').slice(0,46)
 const root=document.querySelector('dialog[open]:last-of-type')??document
 const dock=document.querySelector('.tm-mobile-bottom nav')?.getBoundingClientRect()
 const add=document.querySelector('.tm-add-day-stop')?.getBoundingClientRect()
 const block=e=>e?.closest('.tm-mobile-bottom,.tm-add-day-stop')
 const bounded=document.getElementById('main-content')
 const controls=[]
 for(const el of root.querySelectorAll(actionable)){
  if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||el.closest('[inert]'))continue
  const r=el.getBoundingClientRect()
  const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2)
  if(!(x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&r.width&&r.height))continue
  let top=0,bottom=innerHeight,left=0,right=innerWidth
  for(let node=el.parentElement;node&&node!==document.documentElement;node=node.parentElement){
   const rect=node.getBoundingClientRect(),s=getComputedStyle(node)
   if(s.overflowY!=='visible'){top=Math.max(top,rect.top);bottom=Math.min(bottom,rect.bottom)}
   if(s.overflowX!=='visible'){left=Math.max(left,rect.left);right=Math.min(right,rect.right)}
   if(node.matches('dialog[open]'))break
  }
  const hit=document.elementFromPoint(x,y)
  const other=hit?.closest(actionable)
  const clipped=x<left || x>right || y<top || y>bottom || !document.elementsFromPoint(x,y).some(target=>el.contains(target))
  const overlap=!!other && !el.contains(other) && !other.contains(el)
  const ok=!!hit && el.contains(hit)
  if(!ok)controls.push({label:name(el),x,y,w:Math.round(r.width),h:Math.round(r.height),clipped,overlap,other:name(other),byDock:!!block(other),behind:bounded?.contains(el)})
 }
 const top=dock?.width?Math.min(dock.top,add?.top||Infinity):null
 return {y:scrollY,top,mainTop:bounded?.getBoundingClientRect().top,clip:bounded?.style.clipPath,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),count:root.querySelectorAll(actionable).length,controls}
})
async function tryLayout(p,variant){
 // Two isolated experiments in the test tab. Both reserve the area of the dock.
 return p.evaluate(layout=>{
  const root=document.querySelector('main'),dock=document.querySelector('.tm-mobile-bottom nav')
  const top=Math.floor(dock.getBoundingClientRect().top)-10
  if(layout==='A'){
   root.style.height=Math.max(100,top-root.getBoundingClientRect().top)+'px'
   root.style.overflowY='auto'
   root.style.minHeight='0'
   root.style.boxSizing='border-box'
  }
  if(layout==='B'){
   const clip=()=>root.style.clipPath='inset(0 0 '+Math.max(0,root.getBoundingClientRect().bottom-top)+'px 0)'
   clip()
   window.addEventListener('scroll',clip,{passive:true})
  }
 },variant)
}
export default async function touch(lab){
 const trial=process.env.QA27_TRIAL==='1'
 const t=await generate(lab,'touch',{extra:['11:00','13:00','16:20','19:00'].map((time,i)=>({
  id:lab.hash('pin'+time).slice(0,20),title:'Điểm '+(i+3),time,date:'2027-01-02',dayIndex:null,placeId:i%2?'da-lat':'vn-thuy-ta',sharedNote:'',visit:{minutes:45}
 }))})
 const all=[]
 for(const [width,height] of sizes){
  const p=await lab.open({width,height,mobile:width<1024,clock,motion:'reduce',scheme:width%3?'dark':'light'})
  try{
   await lab.login(p,0)
   for(const mode of trial&&[320,390,844].includes(width)?['base','A','B']:['base']){
    await p.goto(t.url)
    await btn(p,/Chi tiết 08:00/).waitFor()
    const map=btn(p,/Xem bản đồ.*Hồ Xuân Hương/)
    if(width<1024)await map.waitFor()
    await frames(p)
    if(mode!=='base')await tryLayout(p,mode)
    const result={width,height,mode,scans:[]}
    all.push(result)
    const scroll=offset=>p.evaluate(([x,v])=>{
     const target=v==='A'?document.querySelector('main'):window
     target.scrollTo({top:x,behavior:'instant'})
    },[offset,mode])
    const points=await p.evaluate(()=>{
     const add=document.querySelector('.tm-add-day-stop')?.getBoundingClientRect()
     const nav=document.querySelector('.tm-mobile-bottom nav')?.getBoundingClientRect()
     const y=nav?.width?nav.y+nav.height/2:add?.y+25
     const stops=[...document.querySelectorAll('button[aria-label^="Xem bản đồ ·"]')]
     const align=stops.slice(0,3).map(el=>{const r=el.getBoundingClientRect();return Math.round(scrollY+r.y+r.height/2-y)})
     return [0,29,...align.filter(n=>n>0),99999]
    })
    for(const offset of points){
     await scroll(offset)
     await frames(p)
     const state=await scan(p)
     result.scans.push({offset,...state})
     if((offset===29 || !result.shot && state.controls.some(c=>c.byDock&&c.overlap&&!c.clipped))&&[320,390,844].includes(width)){
      result.shot=true
      await lab.shot(p,'dock-'+width+'-'+mode+'-'+offset)
     }
    }
    const add=btn(p,'Thêm hoạt động')
    result.addReachable=await add.evaluate(el=>{
     const r=el.getBoundingClientRect()
     return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })
    if(width<1024 && mode==='base' && !trial){
     const positions=[]
     for(const el of await p.locator('button[aria-label^="Xem bản đồ ·"]').all()){
      await el.scrollIntoViewIfNeeded()
      await el.focus()
      await p.keyboard.press('Shift+Tab')
      await p.keyboard.press('Tab')
      await frames(p)
      const pos=await el.evaluate(e=>{
       const r=e.getBoundingClientRect(), dock=document.querySelector('.tm-mobile-bottom nav').getBoundingClientRect()
       const hit=e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
       return {focused:e===document.activeElement,visible:r.bottom<=dock.top&&r.top>=0,hit}
      })
      positions.push(pos)
     }
     result.positions=positions
    }
    await lab.save('touch',all)
   }
  }catch(e){await lab.shot(p,'fail-touch-'+width);throw e}
  finally{await p.context().close()}
 }
 assert.deepEqual(all.filter(r=>r.mode==='base'&&r.scans.some(s=>s.controls.some(c=>c.overlap&&c.byDock&&!c.clipped))).map(r=>r.width),[],'A dock action is covering a second live button')
 assert.deepEqual(all.filter(r=>r.width<1024 && r.mode==='base' && (!r.addReachable || !trial && (!r.positions.length || r.positions.some(pos=>!pos.hit||!pos.focused||!pos.visible)))).map(r=>r.width),[])
}
