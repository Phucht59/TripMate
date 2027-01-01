import assert from 'node:assert/strict'
import {clock} from '../qa96/fixture.mjs'
import {current,textBox} from '../qa96/finance.mjs'

export default async function units(lab){
 const results=[]
 for(const [width,height] of [[390,844],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<1024,clock})
  try{
   await current(p,lab)
   const manual=textBox(p.getByRole('dialog'),'Số tiền')
   await manual.pressSequentially('1tr2')
   await manual.blur()
   const typed=await manual.inputValue()
   const series=[]
   for(const phrase of ['1tr20','50k2','50,5k','1,5 triệu','1.200.000đ','1tr','1tr2','1tr3k','50 000']){
    const both=[]
    for(const paste of [true,false]){
     await manual.fill('')
     if(paste)await manual.fill(phrase)
     else await manual.pressSequentially(phrase)
     await manual.blur()
     const value=await p.getByRole('dialog').locator('[name=amount]').inputValue()
     both.push({shown:await manual.inputValue(),value})
    }
    series.push({phrase,both})
   }
   await p.goto('/trips/'+lab.f.tripId+'/expenses')
   await p.locator('.tm-split-link').click()
   const d=p.getByRole('dialog')
   const set=async (method)=>{
    await d.locator('[name=method]').selectOption(method)
    await d.locator('[name=total]').fill('80000')
    await d.locator('[name^=pay-]').first().fill('80000')
    await d.locator('[name^=share-]').first().fill(method==='exact'?'40000':'50')
   }
   const read=()=>d.locator('[name=total],[name^=share-],[name^=pay-]').evaluateAll(els=>els.map(e=>e.value))
   await set('exact')
   const before=await read()
   await d.locator('[name=currency]').fill('USD')
   const after=await read()
   await lab.shot(p,'split-unit-'+width)
   await set('percent')
   await d.locator('[name=currency]').fill('VND')
   const ratio=await read()
   results.push({width,typed,before,after,ratio,series})
   await lab.save('split',results)
  }catch(e){await lab.shot(p,'split-fail-'+width);throw e}
  finally{await p.context().close()}
 }
 for(const t of results){
  assert(!t.after.some(Boolean),'currency switch must invalidate all amounts')
  assert.deepEqual(t.ratio.filter(Boolean),['50'])
  assert.equal(t.typed,'1.200.000')
  const amounts={'1tr20':'','50k2':'','1tr3k':'','50,5k':'50500','1,5 triệu':'1500000','1.200.000đ':'1200000','1tr':'1000000','1tr2':'1200000','50 000':'50000'}
  for(const {phrase,both} of t.series){
   assert.deepEqual(both[0],both[1],phrase)
   assert.equal(both[0].value,amounts[phrase],phrase)
  }
 }
}
