import { writeFile } from 'node:fs/promises'

// This function is evaluated inside the local review page. Do not install the
// Playwright clock, pause animation timelines, dispatch input or take screenshots
// here. Each RAF records browser hit tests, not just the target's CSS rectangle.
function record({targets,map}){
 const frames=[],events=[],start=performance.now()
 const round=n=>Math.round(n*100)/100
 const now=()=>round(performance.now()-start)
 const interactive='a[href],button,input,select,textarea,[role=button]'
 const label=e=>e?.getAttribute?.('aria-label') || e?.id ||
  e?.classList?.[0] || e?.tagName || '-'
 const describe=e=>[e?.tagName,label(e),e?.matches?.(interactive)?e.getAttribute('aria-pressed'):null]
 const bounds=e=>{
  const {x,y,width,height}=e.getBoundingClientRect()
  return [x,y,width,height].map(round)
 }
 // Compute shared ancestor opacity and clip bounds once per frame. This keeps
 // the diagnostic overhead bounded on the CPU-throttled map run.
 const ancestorStyle=(node,cache)=>{
  if(!node)return {left:0,top:0,right:innerWidth,bottom:innerHeight,opacity:1,hidden:false}
  if(cache.has(node))return cache.get(node)
  const style=getComputedStyle(node)
  const context={...ancestorStyle(node.parentElement,cache)}
  context.opacity*=Number(style.opacity)
  context.hidden ||= style.visibility==='hidden'||style.display==='none'
  if(style.overflowX!=='visible'||style.overflowY!=='visible'){
   const r=node.getBoundingClientRect()
   if(style.overflowX!=='visible'){
    context.left=Math.max(context.left,r.left)
    context.right=Math.min(context.right,r.right)
   }
   if(style.overflowY!=='visible'){
    context.top=Math.max(context.top,r.top)
    context.bottom=Math.min(context.bottom,r.bottom)
   }
  }
  cache.set(node,context)
  return context
 }
 const evaluate=(el,grid,cache,modal)=>{
  const rect=bounds(el),[x,y,w,h]=rect
  const parent=ancestorStyle(el.parentElement,cache),style=getComputedStyle(el)
  const opacity=parent.opacity*Number(style.opacity)
  const hidden=parent.hidden||style.visibility==='hidden'||style.display==='none'
  const clipped=x<parent.left-.5||y<parent.top-.5||x+w>parent.right+.5||y+h>parent.bottom+.5
  const row={rect,label:label(el),opacity:round(opacity),clipped}
  if(el instanceof HTMLImageElement)row.loaded=el.complete&&el.naturalWidth>0
  if(!el.matches(interactive))return row
  const disabled=el.matches(':disabled,[aria-disabled=true]')||!!el.closest('[inert]')||style.pointerEvents==='none'
  row.state=modal&&!modal.contains(el)?'behind-modal':disabled?'disabled':hidden||opacity<.01?'invisible':'enabled'
  const check=(cx,cy)=>{
   const hit=document.elementFromPoint(cx,cy)
   if(!hit)return 'outside'
   const actual=hit.closest(interactive)
   if(actual===el || (!actual&&el.contains(hit)))return 'hit'
   return (actual?'other:':'covered:')+label(actual??hit)
  }
  row.center=check(x+w/2,y+h/2)
  // These interior probes avoid corners of circular controls. Use the full
  // 9x9 grid in qa96/map.mjs outside the animation, where cost is immaterial.
  if(grid)row.sides=[[.2,.5],[.8,.5],[.5,.2],[.5,.8]].map(([a,b])=>check(x+w*a,y+h*b))
  return row
 }
 const effects=()=>document.getAnimations().flatMap(a=>{
  const t=a.effect?.getComputedTiming()
  if(!t || !Number.isFinite(t.endTime) || (a.playState!=='running'&&!a.pending))return []
  const target=a.effect.target
  return [{target:label(target),id:a.id||a.animationName||a.transitionProperty||'WAAPI',
   progress:t.progress==null?null:round(t.progress),duration:round(t.endTime)}]
 })
 let next
 const sample=(phase,stamp)=>{
  const t=now()
  const nodes={},cache=new WeakMap(),modal=document.querySelector('dialog[open]')
  for(const [key,selector] of Object.entries(targets)){
   const el=Array.from(document.querySelectorAll(selector)).find(n=>n.getClientRects().length)
   if(el)nodes[key]=evaluate(el,map,cache,modal)
  }
  const running=effects()
  frames.push({phase,t,raf:stamp==null?null:round(stamp-start),cost:round(now()-t),
   viewport:[innerWidth,innerHeight],scrollY:round(scrollY),path:location.pathname+location.search,
   focus:describe(document.activeElement),dialogs:document.querySelectorAll('dialog[open]').length,
   effects:running,nodes})
 }
 const tick=stamp=>{
  sample('frame',stamp)
  if(frames.length<600)next=requestAnimationFrame(tick)
 }
 const types=['pointerdown','click','keydown','focusin','popstate','resize','cancel','close',
  'transitionstart','transitioncancel','transitionend','animationstart','animationcancel','animationend']
 const note=e=>events.push({t:now(),type:e.type,target:describe(e.target?.closest?.(interactive)??e.target),
  key:e.key,property:e.animationName??e.propertyName,trusted:e.isTrusted})
 for(const type of types)window.addEventListener(type,note,true)
 sample('start')
 next=requestAnimationFrame(tick)
 window.__motion27={
  interrupt:()=>new Promise(resolve=>requestAnimationFrame(()=>{
   sample('interrupt')
   resolve()
  })),
  stop(){
   cancelAnimationFrame(next)
   for(const type of types)window.removeEventListener(type,note,true)
   sample('end')
   delete window.__motion27
   return {reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,frames,events}
  }
 }
}

function summarize({frames,events,reduced}){
 const raf=frames.filter(f=>f.phase==='frame')
 const interrupted=frames.find(f=>f.phase==='interrupt')
 const input=events.filter(e=>['keydown','pointerdown','popstate','resize'].includes(e.type))
 // Exclude Playwright's pre-input actionability delay. Keep the frames on
 // both sides of the input so the first delayed paint still contributes.
 const from=input[0]?.t??0
 const gaps=raf.slice(1).flatMap((r,i)=>r.t>=from?[Math.round((r.raf-raf[i].raf)*100)/100]:[]).sort((a,b)=>a-b)
 const active=raf.filter(f=>f.t>=from&&f.effects.length)
 const delivered=interrupted&&input.find(e=>e.t>=interrupted.t)
 const end=frames.at(-1)
 const anomalies=[],motion={},effectNames=new Set()
 for(const [i,f] of frames.entries()){
  for(const a of f.effects)effectNames.add(a.id)
  for(const [name,node] of Object.entries(f.nodes)){
   const [x,y]=node.rect
   const previous=frames[i-1]?.nodes[name]
   const step=previous?Math.hypot(previous.rect[0]-x,previous.rect[1]-y):0
   const row=motion[name]??={first:[x,y],last:null,maxStep:0,maxShift:0}
   row.last=[x,y]
   row.maxStep=Math.max(row.maxStep,Math.round(step))
   row.maxShift=Math.max(row.maxShift,Math.round(Math.hypot(row.first[0]-x,row.first[1]-y)))
   if(!node.center)continue
   // Distinguish clipping, disabled controls and deliberate modal occlusion
   // from competing controls. Keep the raw evidence for ambiguous frames.
   if((node.state==='invisible'&&node.center==='hit')||
    (node.state==='enabled'&&node.center!=='hit'&&node.center!=='outside'))
    anomalies.push({i,t:f.t,name,center:node.center,state:node.state,dialogs:f.dialogs,clipped:node.clipped})
  }
 }
 return {reduced,rafCount:raf.length,recordingMs:end.t,inputCount:input.length,
  firstInput:input[0]?.t,activeFrames:active.length,firstEffect:active[0]?.t,lastEffect:active.at(-1)?.t,
  inputToLastEffectMs:active.length?Math.round(active.at(-1).t-from):null,
  inputToSettledMs:Math.round(end.t-from),
  effects:[...effectNames],interrupt:interrupted&&{at:interrupted.t,effects:interrupted.effects,input:delivered},
  frameGapMs:{p50:gaps[Math.floor(gaps.length*.5)],p95:gaps[Math.floor(gaps.length*.95)],max:gaps.at(-1),
   over24:gaps.filter(g=>g>24).length,over33:gaps.filter(g=>g>33.34).length,over50:gaps.filter(g=>g>50).length},
  maxProbeMs:Math.max(...frames.map(f=>f.cost)),motion,anomalyCount:anomalies.length,
  examples:anomalies.slice(0,4),end:{path:end.path,focus:end.focus,dialogs:end.dialogs,scrollY:end.scrollY,
   targets:Object.fromEntries(Object.entries(end.nodes).filter(([,n])=>n.center).map(([k,v])=>[k,v.center]))}}
}

export const interrupt=p=>p.evaluate(()=>window.__motion27.interrupt())
export async function capture(lab,p,row,name,targets,action,wait,options={}){
 const file='motion-'+row.id+'-'+name
 await p.evaluate(record,{targets,map:!!options.map})
 try{
  await action()
  await wait(p)
 }finally{
  const trace=await p.evaluate(()=>window.__motion27?.stop())
  if(!trace)throw Error(file+' crossed a document navigation')
  await writeFile(lab.root+'/'+file+'.json',JSON.stringify(trace)+'\n')
  row.traces[name]={file,...summarize(trace)}
 }
 if(options.shot)await p.screenshot({path:lab.root+'/'+file+'.png',animations:'allow'})
 return row.traces[name]
}
