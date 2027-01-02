import assert from 'node:assert/strict'
import {btn,textBox,see} from './finance.mjs'

export async function cost(z,openTrip,tag,strict){
 const results=[]
 for(const [index,mode] of ['cold','warm','warm','cold','cold','warm'].entries()){
  const p=await openTrip()
  try{
   await btn(p,'Ghi nhanh chi phí').click()
   const phrase=textBox(p,/Ghi nhanh/)
   await phrase.waitFor()
   if(mode==='warm'){
    await phrase.fill('55k cà phê riêng mình')
    await phrase.fill('')
    await btn(p,'Đóng').click()
    await p.getByRole('dialog').waitFor({state:'hidden'})
    await btn(p,'Ghi nhanh chi phí').click()
    await phrase.waitFor()
   }
   const reference='QA'+String.fromCharCode(65+index)
   const amt=57000+index*1000
   const payments=[]
   p.on('request',req=>{
    if(req.url().endsWith('/expenses')&&req.method()==='POST'){
     const {originalAmount,currency,visibility,category}=req.postDataJSON()
     payments.push({originalAmount,currency,visibility,category})
    }
   })
   await p.evaluate(ref=>{
    const input=document.querySelector('dialog input[maxlength="240"]')
    input.addEventListener('input',()=>{window.uiStart=performance.now()},{once:true})
    const observer=new MutationObserver(()=>{
     if(!document.querySelector('dialog[open]')&&document.body.innerText.includes(ref)){
      window.uiDone=performance.now()-window.uiStart
      observer.disconnect()
     }
    })
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['open']})
   },reference)
   z.reset()
   await phrase.fill((amt/1000)+'k cà phê '+reference+' riêng mình')
   await btn(p,/^Lưu khoản chi/).click()
   await p.getByRole('dialog').waitFor({state:'hidden'})
   await see(p,reference)
   const ms=await p.evaluate(()=>window.uiDone)
   const data={...z.stats(),events:[...z.stats().events]}
   assert(Number.isFinite(ms))
   assert.deepEqual(payments,[{originalAmount:amt,currency:'VND',visibility:'private',category:'Ăn uống'}])
   results.push({index,mode,ms,paid:payments,...data})
   await z.save(tag,results)
   if(strict){
    await btn(p,'Ghi nhanh chi phí').click()
    await phrase.waitFor()
    assert.equal(await textBox(p,'Số tiền').inputValue(),'')
   }
  }finally{await p.context().close()}
 }
 return results.map(r=>[r.mode,Math.round(r.ms),r.api,r.readUnits,r.writeUnits])
}
