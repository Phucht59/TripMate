import assert from 'node:assert/strict'

export const sizes = [[1536,699],[390,844],[320,700],[768,1024],[767,850],[769,850],[1023,800],[1024,800]]
export const btn=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'}).first()
export const textBox=(p,name)=>p.getByRole('textbox',{name,exact:typeof name==='string'}).first()
export const see=(p,name)=>p.getByText(name).filter({visible:true}).first().waitFor()
export async function current(p,lab,index=0){
 await lab.login(p,index)
 const active=p.getByRole('link',{name:/Từ Đà Lạt đến Vịnh Hạ Long.*Xem lịch trình/}).first()
 await active.click()
 await p.getByRole('link',{name:'Chi phí',exact:true}).first().click()
 await see(p,'Đã chi chung')
 await btn(p,'Chỉ mình tôi').click()
 await see(p,'Đã chi riêng')
 await btn(p,'Ghi nhanh chi phí').click()
 await textBox(p,/Ghi nhanh/).waitFor()
}
const sentence=['1,2 triệu khách sạn riêng mình','-50k cà phê riêng mình','','55k cà phê','2 ly cà phê 80k riêng mình','1,2 triệu khách sạn riêng mình','55k cà phê riêng mình','']
export async function inspect(p){
 const dlg=p.getByRole('dialog')
 const amount=textBox(dlg,'Số tiền')
 const submit=btn(dlg,/Lưu khoản chi/)
 return {
  shown:await amount.inputValue(),invalid:await amount.getAttribute('aria-invalid'),
  described:!!await amount.getAttribute('aria-describedby'),
  checked:await dlg.getByRole('checkbox',{name:'Chỉ mình tôi'}).isChecked(),
  category:await dlg.locator('[aria-pressed=true]').allTextContents(),
  value:await dlg.locator('[name=amount]').inputValue(),
  enabled:await submit.isEnabled(),overflow:await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),
  dialogOverflow:await dlg.evaluate(el=>el.scrollWidth-el.clientWidth)
 }
}
export async function matrix(lab,strict=true){
 const results=[]
 for(const [width,height] of sizes){
  const p=await lab.open({width,height,mobile:width<900,scheme:width%2||width===768?'light':'dark',motion:width===320?'reduce':'no-preference',clock:'2026-12-31T08:00:00+07:00'})
  try{
   await current(p,lab)
   if(width===767)await p.addStyleTag({content:'html{font-size:125% !important}'})
   const rows=[]
   const phrase=textBox(p,/Ghi nhanh/)
   const amount=textBox(p,'Số tiền')
   const post=[]
   p.on('request',r=>{if(r.method()==='POST' && r.url().endsWith('/expenses'))post.push(true)})
   for(const [i,value] of sentence.entries()){
    await phrase.fill(value)
    rows.push(await inspect(p))
    if([0,2,4].includes(i))await lab.shot(p,'money-'+width+'-'+i)
   }
   for(const input of ['12,5','-50000','0','1000000001','1e5','1000000000','50.000','55000']){
    await amount.fill(input)
    rows.push(await inspect(p))
    if(input==='12,5')await lab.shot(p,'money-'+width+'-fraction')
    if(!rows.at(-1).enabled)await amount.press('Enter')
   }
   assert.equal(post.length,0)
   results.push({width,height,rows})
   await lab.save('finance-matrix',results)
   if(strict){
    assert.deepEqual(rows.map(r=>r.enabled),[true,false,false,true,false,true,true,false,false,false,false,false,false,true,true,true])
    assert.deepEqual(rows.slice(0,8).map(r=>r.value),['1200000','','','55000','','1200000','55000',''])
    assert.deepEqual(rows.slice(8).map(r=>r.value),['','','','','','1000000000','50000','55000'])
    assert.deepEqual(rows[0].category,['Lưu trú'])
    assert.deepEqual(rows[6].category,['Ăn uống'])
    assert(rows.slice(8,13).every(r=>r.invalid==='true'&&r.described))
    assert(rows.every(r=>r.checked && r.overflow<=1 && r.dialogOverflow<=1))
   }
  }finally{await p.context().close()}
 }
 return results.map(({width,rows})=>[width,rows.map(r=>r.enabled?1:0).join('')])
}
export async function budget(lab){
 const {cost}=await import('./money-cost.mjs')
 const factory=async()=>{
  const p=await lab.open({clock:'2026-12-31T08:00:00+07:00'})
  await lab.login(p,0)
  await p.getByRole('link',{name:/Từ Đà Lạt đến Vịnh Hạ Long.*Xem lịch trình/}).first().click()
  await p.getByRole('link',{name:'Chi phí',exact:true}).first().click()
  await btn(p,'Chỉ mình tôi').click()
  await see(p,'Đã chi riêng')
  return p
 }
 return cost(lab,factory,'B05-cost',true)
}
export default async function finance(lab){
 await matrix(lab)
 await budget(lab)
 await (await import('./payments.mjs')).default(lab)
}
