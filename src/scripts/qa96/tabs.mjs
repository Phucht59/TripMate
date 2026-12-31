import assert from 'node:assert/strict'
import {btn,textBox,see} from './finance.mjs'
const field=p=>textBox(p,'Nội dung')
const open=async p=>{
 await p.goto('/community')
 await btn(p,'Tạo').click()
 await p.getByRole('link',{name:'Viết bài',exact:true}).click()
 await field(p).waitFor()
}
export default async function check(lab){
 const results=[]
 for(const w of [390,1536]){
  const p=await lab.open({width:w,height:w===390?844:699,mobile:w===390})
  const q=await p.context().newPage()
  q.setDefaultTimeout(7000)
  try{
   await lab.login(p,0)
   const own='Đi bộ từ quán đến bờ hồ',other='Gặp cả nhóm ở bến thuyền'
   await open(p)
   await open(q)
   assert.equal(await field(q).inputValue(),'')
   await field(p).fill(own)
   await field(q).fill(other)
   await btn(p,'Lưu nháp').click()
   await field(p).waitFor({state:'hidden'})
   await btn(p,'Viết tiếp bản nháp').waitFor()
   await btn(q,'Lưu nháp').click()
   await see(q,/Bản nháp đã thay đổi ở tab khác/)
   assert.equal(await field(q).inputValue(),other)
   await lab.shot(q,'draft-conflict-'+w)
   await p.reload()
   await btn(p,'Viết tiếp bản nháp').click()
   assert.equal(await field(p).inputValue(),own)
   results.push({w,current:true,stalePreserved:true})
   await lab.save('tabs',results)
  }catch(e){
   await lab.shot(q,'error')
   await lab.save('attempt',{w,text:(await q.locator('body').innerText()).slice(-420)})
   throw e
  }finally{await p.context().close()}
 }
 return results
}
