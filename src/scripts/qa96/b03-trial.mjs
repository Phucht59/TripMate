import {measure,setup,stable} from './map.mjs'
import {clock} from './fixture.mjs'
export const A=`
.tm-main .tm-screen.tm-discover-page[data-atlas=true]>.tm-atlas{
  & .tm-pin-pager {top:10px;left:10px}
  & .tm-pin-pager button {border-radius:15px}
  & .tm-zoom {display:flex;top:10px;right:10px;flex-direction:row;width:auto}
  & .tm-zoom button {height:44px;width:44px}
  & .tm-search-area {top:10px}
  & .tm-road-credit button {bottom:0;right:auto;left:calc(12px - 100vw + 100%);height:28px;min-height:26px}
  @container(max-width:475px){
    & .tm-search-area {top:62px;left:10px;max-width:96px;min-height:44px;line-height:1.15;padding:4px 8px;border-radius:16px}
  }
}
`
const D=`
.tm-main .tm-screen.tm-discover-page[data-atlas=true]>.tm-atlas{
  min-height:272px!important;
  & .tm-pin-pager button {border-radius:15px}
  & .tm-search-area {top:14px}
  & .tm-road-credit button {bottom:0;right:auto;left:calc(12px - 100vw + 100%);height:28px;min-height:26px}
  @container(max-width:540px){
    & .tm-search-area {left:146px;top:14px;max-width:calc(100% - 214px);min-height:44px;line-height:1.15;padding:4px 8px;border-radius:16px}
  }
}
`
export default async function trial(lab){
 const result=[]
 for(const width of [390,320,360]){
  for(const start of ['A','D']){
   const p=await lab.open({width,height:width===320?700:844,mobile:true,clock})
   try{
    await setup(p,lab)
    for(const kind of start==='A'?['A','D']:['D','A']){
     const style=await p.addStyleTag({content:(kind==='A'?A:D).replace('border-radius:15px','border-radius:10px')})
     await stable(p)
     const r=await measure(p,kind)
     const bad=Object.entries(r.controls).filter(([,v])=>v.bad.length).map(([k,v])=>[k,v.bad.length])
     result.push({width,kind,start,height:r.map[3],bad})
     await lab.save('map-trial',result)
     if(kind===start)await lab.shot(p,kind+'-'+width)
     await style.evaluate(el=>el.remove())
    }
   }finally{await p.context().close()}
  }
 }
 return result.map(r=>[r.width,r.kind,r.height,r.bad])
}
