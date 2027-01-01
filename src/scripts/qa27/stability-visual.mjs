// Browser-side snapshots. An icon inside the intended control is a good hit.
// A neighbouring button covering it and a clipped scroll child are different.
export async function targets(p) {
 return p.evaluate(()=>{
  const selector='button,a[href],summary,input,select,textarea,[role=button],[role=link],[role=switch],[role=tab]'
  const root=[...document.querySelectorAll('dialog[open]')].at(-1)??document
  const label=e=>(e?.getAttribute('aria-label')||e?.title||e?.innerText||e?.tagName||'').trim().slice(0,54)
  const result={path:location.pathname,scroll:scrollY,focus:document.activeElement===document.body?'BODY':label(document.activeElement),
   overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
   animations:document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity).length,
   centers:0,covered:[],clipped:[],blocked:[]}
  for(const el of root.querySelectorAll(selector)){
   if(el.matches(':disabled')||el.closest('[inert],[aria-hidden=true],[aria-disabled=true]')||
      !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||getComputedStyle(el).pointerEvents==='none')continue
   const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
   if(r.width<2||r.height<2||x<0||x>=innerWidth||y<0||y>=innerHeight)continue
   const hit=document.elementFromPoint(x,y),other=hit?.closest(selector)
   let left=0,top=0,right=innerWidth,bottom=innerHeight
   for(let node=el.parentElement;node&&node!==document.documentElement;node=node.parentElement){
    const box=node.getBoundingClientRect(),s=getComputedStyle(node)
    if(s.overflowY!=='visible'){top=Math.max(top,box.top+node.clientTop);bottom=Math.min(bottom,box.top+node.clientTop+node.clientHeight)}
    if(s.overflowX!=='visible'){left=Math.max(left,box.left+node.clientLeft);right=Math.min(right,box.left+node.clientLeft+node.clientWidth)}
    if(node===root)break
   }
   const cut=r.top<top-1||r.bottom>bottom+1||r.left<left-1||r.right>right+1
   const detail={label:label(el),x,y,w:r.width,h:r.height,other:label(other),inside:el.contains(hit)}
   const outside=x<left||x>=right||y<top||y>=bottom||!document.elementsFromPoint(x,y).some(node=>el.contains(node))
   if(cut||outside)result.clipped.push({...detail,outside})
   if(outside)continue
   result.centers++
   if(!detail.inside){
    if(other&&!other.contains(el))result.covered.push(detail)
    else result.blocked.push(detail)
   }
  }
  return result
 })
}

export async function anchor(locator){
 return locator.evaluate(el=>{
  const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
  return {id:el.closest('[data-feed-id]')?.dataset.feedId,top:r.top,x,y,width:r.width,height:r.height,
   focus:document.activeElement===el,visible:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,
   hit:el.contains(document.elementFromPoint(x,y)),scroll:scrollY}
 })
}
