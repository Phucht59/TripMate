import assert from 'node:assert/strict'
import {btn} from '../qa96/finance.mjs'
import {clock} from '../qa96/fixture.mjs'
import {settle} from '../qa96/layers.mjs'
import {tripIntent} from '../../packages/api-contract/search.ts'

const terms=['ca phe da la','coffee in da lat under 50k','cà phê đà lạt dưới 50k','Bún bò Huế','Bún bò Huế dưới 50k','bún bò huế tối đa 50k']
export default async function test(lab){
 const results=[]
 for(const [width,height,en] of [[390,844,false],[1536,699,false],[320,700,true]]){
  const p=await lab.open({width,height,mobile:width<1024,clock})
  const row={width,queries:[]}
  results.push(row)
  try{
   await lab.login(p,0)
   if(en)await p.evaluate(()=>localStorage.setItem('tripmate.language','en'))
   await p.goto('/explore')
   const q=p.getByRole('searchbox')
   await q.click()
   const choices=p.locator('.tm-search-ideas button')
   await choices.first().waitFor()
   await choices.first().click()
   await p.locator('main a[href="/places/vn-thuy-ta"]').first().waitFor()
   await q.click()
   await q.press('Control+a')
   await q.press('Backspace')
   await settle(p)
   row.retry={focus:await q.evaluate(el=>el===document.activeElement),value:await q.inputValue(),choices:await choices.count()}
   for(const [i,term] of terms.entries()){
    const next=p.waitForResponse(r=>/\/v1\/(?:places|discovery|guides|community)\?/.test(r.url())&&r.status()===200,{timeout:4500}).catch(()=>null)
    await q.fill(term)
    await q.press('Enter')
    const response=await next
    if(response)await response.finished()
    await p.waitForLoadState('networkidle')
    await settle(p)
    const state=await p.evaluate(()=>({
     ids:[...new Set(Array.from(document.querySelectorAll('main a[href^="/places/"]'),a=>a.pathname.split('/')[2]))],
     cards:[...document.querySelectorAll('.tm-venue-price')].map(e=>e.dataset.budget),
     scope:document.querySelector('.tm-understood select')?.value,
     snippet:document.querySelector('main').innerText.slice(0,485),
     excess:Math.max(0,document.documentElement.scrollWidth-innerWidth)
    }))
    const parsed=tripIntent(term,['Hà Nội','Đà Lạt','Đà Nẵng','Huế','Hội An'])
    row.queries.push({term,parsed,...state})
    await lab.save('venue',results)
    if([0,1,4].includes(i))await lab.shot(p,'venue-'+width+'-'+i)
    if(i===3 || i===4){
     const compare=btn(p,en?'Compare':'So sánh')
     if(await compare.isVisible()){
      await compare.click()
      const dialog=p.getByRole('dialog')
      await dialog.waitFor()
      await p.waitForLoadState('networkidle')
      await settle(p)
      state.compare=await dialog.innerText()
      row.queries.at(-1).compare=state.compare
      await lab.shot(p,'compare-soup-'+width+'-'+i)
      await p.keyboard.press('Escape')
      await dialog.waitFor({state:'hidden'})
      await lab.save('venue',results)
     }
    }
   }
  }catch(e){await lab.shot(p,'venue-fail-'+width);throw e}
  finally{await p.context().close()}
 }
 for(const row of results){
  const [short,en,vi,soup,...cost]=row.queries
  assert.equal(row.retry.choices,4)
  assert.equal(row.retry.value,'')
  assert(row.retry.focus)
  assert(vi.ids.length>=4)
  for(const q of [short,en])assert.deepEqual(q.ids.slice().sort(),vi.ids.slice().sort(),q.term)
  assert.equal(en.parsed.venueLimit,49999)
  assert.deepEqual(en.cards,vi.cards)
  assert.equal(soup.ids.length,3)
  for(const q of cost)assert.deepEqual(q.ids.slice().sort(),soup.ids.slice().sort())
  for(const q of [soup,...cost.slice(0,1)]){
   assert(q.compare)
   assert.doesNotMatch(q.compare,/phí vào cửa|admission/i)
   assert.match(q.compare,/mỗi phần|per serving/i)
  }
  assert(row.queries.every(r=>!r.excess))
 }
}
