import assert from 'node:assert/strict'
import {fresh,start,getBatch} from '../qa96/grid.mjs'
import {btn} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'
export default async function run(lab){
 const out=[]
 for(const width of [390,1536,320,768]){
  const p=await fresh(lab,width,'qa96_collection_X4',12)
  const row={width,history:[],refresh:[]}
  out.push(row)
  const cards=p.locator('.tm-moment[data-result]')
  const links=()=>cards.evaluateAll(list=>list.map(e=>e.querySelector('a').getAttribute('href')))
  try{
   for(let n=1;n<=3;n++){
    if(n===1)await start(p)
    else await getBatch(p)
    await settle(p)
    const urls=await links()
    assert.equal(urls.length,12*n)
    assert.equal(new Set(urls).size,urls.length)
    assert.deepEqual(urls.slice(0,-12),row.history.at(-1)||[])
    row.history.push(urls)
    if(n===1){
     row.tiles=await cards.evaluateAll(list=>list.slice(0,8).map(e=>{
      const a=e.querySelector('a'),t=a.querySelector('strong'),box=e.getBoundingClientRect()
      return {id:e.dataset.result,x:box.x,y:box.y,w:box.width,h:box.height,title:t.innerText,size:parseFloat(getComputedStyle(t).fontSize),photo:e.querySelector('img')?.getAttribute('src')}
     }))
     assert(row.tiles.filter(t=>t.photo?.startsWith('/assets/catalog/')).length>=4)
     await lab.shot(p,'dozen-'+width)
    }
    await lab.save('dozen',out)
   }
   const mark=cards.nth(26).locator('a').first()
   await mark.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
   await settle(p)
   const y=await mark.evaluate(e=>e.getBoundingClientRect().y)
   await mark.click()
   await p.waitForURL(url=>url.pathname!=='/explore')
   await p.waitForLoadState('networkidle')
   await p.goBack()
   await cards.nth(35).waitFor()
   await settle(p)
   row.drift=await mark.evaluate(e=>e.getBoundingClientRect().y)-y
   assert(await mark.evaluate(e=>e===document.activeElement))
   assert(Math.abs(row.drift)<=4)
   assert.deepEqual(await links(),row.history.at(-1))
   const seen=new Set(row.history.at(-1))
   for(let i=0;i<3;i++){
    const next=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/discovery'&&r.ok())
    await btn(p,'Làm mới gợi ý').click()
    const {items}=await (await next).json()
    assert.equal(items.length,12)
    await p.waitForFunction(key=>document.querySelector('.tm-moment[data-result]')?.dataset.result===key,items[0].kind+'-'+items[0].id)
    await settle(p)
    const urls=await links()
    const fresh=urls.filter(l=>!seen.has(l))
    row.refresh.push({urls,fresh:fresh.length})
    await lab.save('dozen',out)
    assert.equal(new Set(urls).size,12)
    assert(fresh.length>0,'Refresh must introduce unseen content')
    for(const u of urls)seen.add(u)
   }
  }catch(e){await lab.save('dozen',out);await lab.shot(p,'dozen-fail');throw e}
  finally{await p.context().close()}
 }
}
