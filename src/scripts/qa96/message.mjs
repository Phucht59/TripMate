import assert from 'node:assert/strict'
import {btn,sizes,see,textBox} from './finance.mjs'
const group=p=>p.locator('main a[href^="/inbox/"]').filter({hasText:'Nhóm Hội An cuối tuần'}).first()
async function check(p,q,lab,row){
 await lab.login(p,0)
 await lab.login(q,1)
 await p.goto('/inbox')
 const start=btn(p,'Tin nhắn mới')
 const empty=textBox(p,'Tên người nhận')
 const wrong=p.locator('main a[href^="/inbox/"]').filter({hasText:'@demo-viewer'}).first()
 await wrong.waitFor()
 const thread=(await group(p).getAttribute('href')).split('/').at(-1)
 const other=(await wrong.getAttribute('href')).split('/').at(-1)
 const conversations=lab.db.collection('beta2Threads')
 const groupLog=conversations.doc(thread).collection('messages')
 const directLog=conversations.doc(other).collection('messages')
 const before=async()=>[(await conversations.get()).size,(await groupLog.get()).size,(await directLog.get()).size]
 row.before=await before()
 for(let i=0;i<2;i++){
  await start.click()
  await empty.waitFor()
  await p.waitForFunction(()=>document.activeElement?.placeholder==='@')
  assert.equal(await empty.inputValue(),'')
  assert(await btn(p,'Mở cuộc trò chuyện').isDisabled())
  if(!i)await empty.fill('   ')
  await p.keyboard.press('Escape')
  await empty.waitFor({state:'hidden'})
  await p.waitForFunction(()=>document.activeElement?.ariaLabel==='Tin nhắn mới'||document.activeElement?.textContent.trim()==='Tin nhắn mới')
 }
 assert.deepEqual(await before(),row.before)
 await group(p).click()
 await p.waitForURL('**/inbox/'+thread)
 const text='Hẹn nhau trước cổng chợ · '+lab.run+' · '+row.width
 const input=textBox(p,'Tin nhắn')
 await input.fill(text)
 const receipts=[]
 const endpoint='/v1/inbox/'+thread+'/messages'
 await p.route('**'+endpoint,async route=>{
  if(route.request().method()!=='POST')return route.continue()
  // Emulate a duplicated packet for the exact operation that came from the UI.
  const response=await route.fetch()
  receipts.push([response.status(),(await response.json()).id])
  const again=await route.fetch()
  receipts.push([again.status(),(await again.json()).id])
  return route.fulfill({response:again})
 })
 await btn(p,'Gửi').click()
 await see(p,text)
 await q.goto('/inbox')
 // Membership in the chat alone does not grant access to the trip title.
 await q.locator('main a[href="/inbox/'+thread+'"]').click()
 await q.waitForURL('**/inbox/'+thread)
 const timeline=q.getByRole('region',{name:'Tin nhắn'})
 await see(timeline,text)
 await lab.shot(q,'peer-'+row.width)
 assert.equal(await timeline.getByText(text,{exact:true}).count(),1)
 row.receipts=receipts
 assert.equal(receipts.length,2)
 assert.equal(receipts[0][0],200)
 assert.deepEqual(receipts[0],receipts[1])
 const doc=await groupLog.doc(receipts[0][1]).get()
 assert.equal(doc.get('text'),text)
 assert.equal(doc.get('uid'),'beta2-demo-owner')
 const [a,b,c]=row.before
 row.after=await before()
 assert.deepEqual(row.after,[a,b+1,c])
}
export default async function main(lab,widths=[1536,390,320,768]){
 const rows=[]
 for(const [width,height] of sizes.filter(([w])=>widths.includes(w))){
  const p=await lab.open({width,height,mobile:width<900})
  const q=await lab.open({width:390,height:844,mobile:true})
  const row={width}
  try{
   await check(p,q,lab,row)
   rows.push(row)
   await lab.save('messages',rows)
  }catch(e){
   await lab.shot(p,'error')
   await lab.save('attempt',{row,active:await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,150)),peer:(await q.locator('main').innerText()).slice(-250)})
   throw e
  }finally{await p.context().close();await q.context().close()}
 }
 return rows.map(r=>r.width)
}
