import {fill} from './reading.mjs'
import {clock} from './fixture.mjs'
export async function trial(lab){
 const records=[]
 for(const width of [390,1536]){
  const p=await lab.open({width,height:width===390?844:699,mobile:width===390,clock})
  try{
   const ids=await fill(p,lab)
   for(const warm of [false,true]){
    if(warm)await p.reload()
    if(warm){
     await p.locator('.tm-feed [data-feed-id]').first().waitFor()
     if(await p.locator('.tm-feed [data-feed-id]').count()<24)await p.getByRole('button',{name:'Tải thêm',exact:true}).first().click()
    }
    await p.locator('.tm-feed [data-feed-id]').nth(23).waitFor()
    const out=await p.evaluate(async({warm,width})=>{
     await document.fonts.ready
     const feed=document.querySelector('.tm-feed')
     const rows=[...feed.querySelectorAll('[data-feed-id]')]
     const action=r=>r.querySelector('a[href*="from=post"]')
     const top=r=>r.getBoundingClientRect().top
     const host=document.createElement('div')
     host.className=feed.className
     // Local, isolated scroll port using actual CSS boxes. No writes or network.
     const port=document.createElement('div')
     port.style.cssText='position:fixed;inset:0;z-index:99;overflow:auto;overflow-anchor:none;scroll-behavior:auto'
     const padding=document.createElement('div')
     padding.style.height='214px'
     const bottom=padding.cloneNode()
     bottom.style.height=innerHeight+'px'
     host.style.width=feed.getBoundingClientRect().width+'px'
     port.append(padding,host,bottom)
     feed.parentNode.append(port)
     const results=[]
     for(const pos of [1,12,24]){
      const item=rows[pos-1],id=item.dataset.feedId
      for(const mode of (warm?['D','B','A']:['A','B','D'])){
       for(const change of [0,86]){
        host.replaceChildren(...rows.map(r=>r.cloneNode(true)))
        const row=host.children[pos-1]
        port.scrollTop+=top(action(row))-330
        const offset=top(row),link=top(action(row)),scroll=port.scrollTop
        host.append(host.firstElementChild)
        if(mode!=='A'){
         const auth=new Map([...host.children].map(r=>[r.dataset.feedId,r]))
         host.replaceChildren(...rows.map(r=>auth.get(r.dataset.feedId)).filter(Boolean))
        }
        const target=[...host.children].find(r=>r.dataset.feedId===id)
        if(change){
         const block=document.createElement('div')
         block.style.cssText='height:'+change+'px;min-height:'+change+'px;grid-column:1 / -1'
         target.prepend(block)
        }
        action(target).focus({preventScroll:true})
        if(mode==='B')port.scrollTop+=top(action(target))-link
        else if(mode==='D')port.scrollTop+=top(target)-offset
        else port.scrollTop=scroll
        results.push({mode,warm,width,pos,change,error:Math.abs(top(action(target))-link),order:host.children[pos-1]===target,focused:document.activeElement===action(target)})
       }
      }
     }
     port.remove()
     return results
    },{warm,width})
    records.push(...out)
    await lab.save('prototypes',records)
   }
  }finally{await p.context().close()}
 }
 return ['A','B','D'].map(mode=>{
  const rows=records.filter(r=>r.mode===mode)
  return [mode,rows.filter(r=>r.order&&r.focused&&r.error<=4).length,rows.length,rows.map(r=>Math.round(r.error))]
 })
}
