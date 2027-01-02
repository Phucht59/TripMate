// Supplemental B07 browser test. Only the catalog response gets one
// synthetic venue. Rendering, price lookup and ranking run in the app.
import assert from 'node:assert/strict'
import {clock} from '../qa96/fixture.mjs'
import {settle} from '../qa96/layers.mjs'

const extra='qa27-unlisted-cafe'
const expected={
 'vn-ca-phe-tung':'within', 'vn-thanh-thuy':'depends',
 'vn-100-roofs-cafe':'above', 'vn-thuy-ta':'above', [extra]:'unknown'
}
const labels={within:'Trong mức chi',depends:'Tùy món',above:'Vượt mức chi',unknown:'Chưa rõ giá'}
export default async function venueMix(lab){
 const results=[]
 for(const [width,height,engine] of [[390,844,'webkit'],[1536,699,'edge']]){
  const p=await lab.open({width,height,engine,mobile:width<900,clock})
  const result={width,height,engine,source:'four catalog records plus one synthetic ID, same name',inputs:[],cases:[]}
  results.push(result)
  try{
   await lab.login(p,0)
   await p.goto('/explore')
   const query=p.getByRole('searchbox')
   await query.waitFor()
   await p.route(/\/v1\/places\?/,async route=>{
    const url=new URL(route.request().url())
    if(!['localhost','127.0.0.1'].includes(url.hostname))return route.abort()
    const response=await route.fetch()
    if(response.status()!==200)return route.fulfill({response})
    const body=await response.json()
    const origin=body.items?.find(place=>place.id==='vn-ca-phe-tung')
    if(!origin || !Object.keys(expected).filter(id=>id!==extra).every(id=>body.items.some(place=>place.id===id)))
     return route.fulfill({response})
    // Same name as the affordable cafe, different ID. Force it to be
    // first in the input so a simple preservation of server order fails.
    const shadow={...origin,id:extra}
    body.items=[shadow,...body.items]
    result.inputs.push(body.items.map(place=>place.id))
    return route.fulfill({response,json:body})
   })
   for(const [i,cmp] of ['dưới','tối đa'].entries()){
    await query.fill('cà phê Đà Lạt '+cmp+' 100k')
    await query.press('Enter')
    const prices=p.locator('.tm-venue-price')
    await prices.nth(4).waitFor({state:'attached'})
    await p.waitForLoadState('networkidle')
    await settle(p)
    const rows=await prices.evaluateAll(items=>items.map(el=>({
     id:el.closest('a').pathname.split('/').at(-1),status:el.dataset.budget,
     label:el.lastElementChild.textContent,text:el.innerText
    })))
    const overflow=await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth))
    result.cases.push({cmp,rows,overflow})
    await lab.shot(p,'mixed-'+width+'-'+i)
    assert(result.inputs.length>0)
    assert.equal(overflow,0)
    assert.deepEqual(rows.map(row=>row.id).sort(),Object.keys(expected).sort())
    assert.deepEqual(rows.map(row=>row.status),i?['within','depends','depends','depends','unknown']:
     ['within','depends','unknown','above','above'])
    for(const row of rows){
     const status=expected[row.id]
     assert.equal(row.status,i&&status==='above'?'depends':status)
     assert.equal(row.label,labels[row.status])
     if(row.id===extra)assert.equal(row.text,labels.unknown)
    }
   }
   result.passed=true
  }catch(error){
   await lab.shot(p,'mixed-failed-'+width)
   throw error
  }finally{
   await lab.save('venue-mix',results)
   await p.context().close()
  }
 }
}
