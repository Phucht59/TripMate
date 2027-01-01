import assert from 'node:assert/strict'
import {current,inspect,textBox,btn} from '../qa96/finance.mjs'
import {clock} from '../qa96/fixture.mjs'

const phrases=[
 ['1tr2 phòng',1200000],['1.200.000đ khách sạn',1200000],['1,200,000 đi taxi',1200000],
 ['55 000 cà phê',55000],['50,5k cà phê',50500],['1,5 triệu vé máy bay',1500000],['500k khách sạn',500000],
 ['2 người 120k ăn trưa'],['50k + 20k ăn sáng'],['120k ăn tối chia 3'],['50k cà phê chung nhóm'],['-50k cà phê'],['']
]
const money=[
 ['1tr2',1200000],['1.200.000đ',1200000],['1,200,000',1200000],['55 000',55000],['50,5k',50500],
 ['80k',80000],['1',1],['1.000.000.000',1000000000],['0'],['-50k'],['1.2'],['5e4'],['1.000.000.001'],['9'.repeat(21)],['']
]
export default async function denominations(lab){
 const rows=[]
 for(const [width,height] of [[320,700],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<1024,clock})
  const dlg=p.getByRole('dialog')
  const data={width,tests:[],writes:0}
  rows.push(data)
  try{
   await current(p,lab)
   p.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/expenses'))data.writes++})
   const phrase=textBox(dlg,/Ghi nhanh/),amount=textBox(dlg,'Số tiền')
   for(const [kind,el,values] of [['phrase',phrase,phrases],['amount',amount,money]]){
    for(const [raw,expected] of values){
     await el.fill(raw)
     const state=await inspect(p)
     data.tests.push({kind,raw,expected,...state})
    }
   }
   await phrase.fill('55k cà phê')
   await amount.fill('77k')
   data.edited=await inspect(p)
   await phrase.fill('')
   data.manual=await inspect(p)
   await amount.fill('77000')
   await dlg.locator('summary').filter({hasText:'Tùy chọn khoản chi'}).click()
   const code=dlg.locator('[name=currency]')
   const enabled=()=>btn(dlg,/Lưu khoản chi/).isEnabled()
   const stored=dlg.locator('[name=amount]')
   await code.fill('USD')
   data.usd={value:await stored.inputValue(),enabled:await enabled()}
   await lab.shot(p,'unit-'+width)
   await stored.fill('12.50')
   data.decimal={value:await stored.inputValue(),enabled:await enabled()}
   await code.fill('ZZZ')
   data.unknown=await enabled()
   await code.fill('VND')
   data.back=await inspect(p)
   await lab.save('denominations',rows)
   await p.reload()
   await btn(p,'Chỉ mình tôi').click()
   const limits=p.locator('.tm-limits')
   await limits.locator('summary').click()
   await btn(limits,/Đặt hạn mức.*Ăn uống/).click()
   const form=p.locator('.tm-limit-dialog')
   const value=form.locator('[name=amount]')
   const save=btn(form,'Lưu hạn mức')
   await value.fill('80k')
   data.short={enabled:await save.isEnabled(),text:await form.innerText()}
   await value.fill('80000')
   await form.locator('[name=currency]').fill('USD')
   data.limit={value:await value.inputValue(),enabled:await save.isEnabled()}
   await lab.shot(p,'limit-unit-'+width)
   await lab.save('denominations',rows)
  }catch(e){await lab.shot(p,'money-fail-'+width);throw e}
  finally{await p.context().close()}
 }
 for(const r of rows){
  assert.deepEqual(r.tests.filter(t=>t.enabled!==!!t.expected||t.value!==String(t.expected??'')).map(t=>[t.kind,t.raw,t.value,t.enabled]),[])
  assert.equal(r.manual.value,'77000')
  assert.deepEqual(r.usd,{value:'',enabled:false})
  assert(r.decimal.enabled)
  assert(!r.unknown)
  assert(!r.back.enabled)
  assert.equal(r.back.shown,'')
  assert(r.short.enabled)
  assert.match(r.short.text,/80[. ,]000/)
  assert.deepEqual(r.limit,{value:'',enabled:false})
  assert.equal(r.writes,0)
 }
}
