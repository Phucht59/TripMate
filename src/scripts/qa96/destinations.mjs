import assert from 'node:assert/strict'
import {btn} from './finance.mjs'
import {fresh,start,getBatch} from './grid.mjs'

export default async function destinations(lab){
 const all=[]
 for(const width of [390,1536]){
  const p=await fresh(lab,width,'qa96_dozens',12)
  try{
   const items=[...await start(p),...await getBatch(p)]
   assert.equal(items.length,24)
   const links=p.locator('.tm-moment[data-result]')
   const rows=await links.evaluateAll(els=>els.map(el=>el.querySelector('a[href^="/places/"]')).map(a=>({link:a.getAttribute('href'),title:a.querySelector('strong')?.textContent,
    id:a.closest('article').dataset.result})))
   assert.equal(rows.length,24)
   assert.equal(new Set(rows.map(r=>r.link)).size,24)
   for(const [index,row] of rows.entries()){
    const item=items[index]
    assert.equal(row.id,item.kind+'-'+item.id)
    const [place,note]=item.id.split('__')
    assert.equal(row.link,'/places/'+place+(note?'?note='+note:''))
    const link=p.locator('[data-result="'+row.id+'"] a[href="'+row.link+'"]').first()
    await link.click()
    await p.waitForURL(u=>u.pathname+u.search===row.link)
    const selector=note?'.tm-note-detail :is(h1,h3)':'main'
    await p.locator(selector).filter({hasText:row.title}).first().waitFor()
    await btn(p,'Quay lại Khám phá').click()
    await p.waitForURL('**/explore')
    await link.waitFor()
    assert.equal(await links.nth(index).locator('a').first().getAttribute('href'),row.link)
    all.push({...row,width,position:index+1})
    await lab.save('verified-links',all)
   }
  }catch(error){
   await lab.shot(p,'failed-link')
   console.error('Completed links',all.length)
   throw error
  }finally{await p.context().close()}
 }
}
