import assert from 'node:assert/strict'
import {btn,see} from './finance.mjs'
import {clock} from './fixture.mjs'
import {cafes,settle} from './layers.mjs'
export async function search(lab){
 const report=[]
 for(const [width,height] of [[1536,699],[390,844],[320,700],[768,1024]]){
  const p=await lab.open({width,height,mobile:width<1000,clock})
  const q=p.getByRole('searchbox')
  const scope=p.getByLabel('Phạm vi mức chi')
  const query=async str=>{await q.fill(str);await q.press('Enter')}
  const prices=p.locator('.tm-venue-price')
  const cards=p.locator('.tm-category-venues a[href^="/places/"]')
  const ids=()=>cards.evaluateAll(links=>links.map(a=>a.getAttribute('href')).sort())
  const record={width,search:[],time:[],limits:[]}
  try{
   await lab.login(p,0)
   await p.goto('/explore')
   for(const value of ['cà phê đà lạt dưới 50k','ca phe   da lat toi da 50000','CÀ PHÊ ĐÀ LẠT tối đa 50.000','cafe da lat 50k']){
    await query(value)
    await prices.nth(3).waitFor({state:'attached'})
    await settle(p)
    assert.equal(await scope.inputValue(),'person')
    const rows=await prices.evaluateAll(es=>es.map(e=>[e.closest('a').getAttribute('href'),e.dataset.budget]))
    const overflow=await p.evaluate(()=>document.body.scrollWidth-innerWidth)
    record.search.push({value,rows,overflow})
    assert(overflow<=1)
    assert.equal(await p.locator('.tm-venue-price:visible').count(),2)
    assert.equal(await p.locator('.tm-price-alternatives:not([open]) [data-budget=above]').count(),2)
    assert.equal(rows.filter(r=>r[1]==='depends').length,2)
    assert.equal(rows.filter(r=>r[1]==='above').length,2)
    assert.equal(rows.find(r=>r[0]==='/places/vn-ca-phe-tung')[1],'depends')
    assert.equal(rows.find(r=>r[0]==='/places/vn-thuy-ta')[1],'above')
    if(value.includes('dưới'))await lab.shot(p,'budget-'+width)
   }
   await scope.selectOption('trip')
   await see(p,'Chỉ xét cẩm nang')
   assert.equal(await prices.count(),0)
   await scope.selectOption('person')
   await prices.nth(3).waitFor({state:'attached'})
   const initial=await ids()
   await btn(p,/Bỏ điều kiện · 50k/).click()
   await prices.first().waitFor({state:'hidden'})
   await cards.nth(3).waitFor()
   for(const term of ['cà phê Đà Lạt','CA PHE  DA LAT','ca phe da lat']){
    await query(term)
    await cards.nth(3).waitFor()
    await settle(p)
    assert.deepEqual(await ids(),initial)
   }
   await query('ca phe tun da lat')
   const suggestion=btn(p,/Có phải Cà phê Tùng · Đà Lạt/)
   await suggestion.waitFor()
   assert.equal(await q.inputValue(),'ca phe tun da lat')
   await lab.shot(p,'suggest-'+width)
   await suggestion.click()
   await p.locator('a[href="/places/vn-ca-phe-tung"]').first().waitFor()
   assert.equal(await q.inputValue(),'Cà phê Tùng Đà Lạt')
   await query('da lat')
   await see(p,/13 điểm có ghim/)
   await btn(p,'So sánh').click()
   const dialog=p.getByRole('dialog')
   const selects=dialog.locator('select')
   const pair=async()=>selects.evaluateAll(es=>es.map(e=>e.value))
   record.pair=await pair()
   await cafes(p)
   const time=dialog.locator('input[type=time]')
   const price=dialog.locator('input[type=text]')
   for(const [input,expected] of [['50k','50.000'],['50000','50.000'],['50.000','50.000'],['12,5',null],['-40',null],['1000000000000',null],['1,2 triệu','1.200.000'],['50k','50.000']]){
    await price.fill(input)
    if(expected&&/\p{L}/u.test(input)){
     assert.equal(await price.inputValue(),input,'Keep the unit until editing ends')
     await price.blur()
    }
    const value=await price.inputValue(),invalid=await price.getAttribute('aria-invalid')
    record.limits.push({input,value,invalid})
    assert.equal(invalid,String(expected===null))
    if(expected)assert.equal(value,expected)
   }
   for(const hhmm of ['22:30','08:00','06:59','07:00','09:59','10:00','21:59','22:00','23:00']){
    await time.fill(hhmm)
    const states=await dialog.locator('section[aria-label],article[aria-label],[role=region]').evaluateAll(es=>es.map(e=>[e.getAttribute('aria-label'),e.innerText]))
    record.time.push({hhmm,states})
    for(const [label,from,to,money] of [['Cà phê Tùng','07:00','22:00','Tùy món'],['Thủy Tạ','10:00','23:00','Vượt mức chi']]){
     const text=await dialog.getByRole('region',{name:label}).innerText()
     assert(text.includes(hhmm>=from&&hhmm<to?'Trong giờ niêm yết':'Ngoài giờ niêm yết'))
     assert(text.includes(money))
    }
    if(hhmm==='22:30')await lab.shot(p,'compare-'+width)
   }
   const index=(await pair()).indexOf('vn-ca-phe-tung')
   await selects.nth(index).selectOption('da-lat')
   const admission=dialog.getByRole('textbox',{name:/Phí vào cửa/})
   await admission.waitFor()
   assert.equal(await admission.inputValue(),'')
   await admission.fill('60k')
   await selects.nth(index).selectOption('vn-ca-phe-tung')
   await dialog.getByRole('textbox',{name:/Mức chi mỗi/}).waitFor()
   assert.equal(await price.inputValue(),'50.000')
   await p.keyboard.press('Escape')
   await dialog.waitFor({state:'hidden'})
   assert.equal(await q.inputValue(),'da lat')
   report.push(record)
   await lab.save('budget',report)
  }catch(error){
   await lab.shot(p,'budget-error-'+width)
   await lab.save('budget-incomplete',{record,path:new URL(p.url()).pathname,text:(await p.locator('main').innerText()).slice(0,1000)})
   throw error
  }finally{await p.context().close()}
 }
 return report.map(r=>[r.width,r.time.length,r.search.length])
}
export default async function main(lab){return search(lab)}
