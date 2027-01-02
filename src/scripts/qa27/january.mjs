import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {posts,load} from '../qa96/posts.mjs'
import {btn,see,textBox} from '../qa96/finance.mjs'
import {sheet,amount} from './expense-flow.mjs'

export const clock='2027-01-02T07:10:00+07:00'
const mobile={width:390,height:844,mobile:true,clock}
export const shared=async t=>{
 const snapshot=await t.root.collection('expenses').get()
 const balance=await t.root.collection('financial').doc('current').get()
 return {amounts:snapshot.docs.map(d=>d.get('originalAmount')).sort((a,b)=>a-b),total:balance.get('actual.VND')??0}
}
export const openExpense=async(p,t)=>{
 await p.goto(t.url.replace('/planner','/expenses'))
 await see(p,'Đã chi chung')
}
async function setBudget(p){
 await btn(p,'Đặt ngân sách').click()
 const d=p.locator('.tm-budget-editor')
 await textBox(d,'Số tiền').fill('6000000')
 await btn(d,'Lưu ngân sách').click()
 await d.waitFor({state:'hidden'})
 await see(p,/6\.000\.000/)
}
export const saveBtn=p=>sheet(p).locator('button.tm-primary').last()
export async function record(p,value){
 await btn(p,/Ghi nhanh chi phí|Ghi chi chung|Ghi chi riêng/).click()
 await amount(p).fill(value)
 const [response]=await Promise.all([p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/expenses')),saveBtn(p).click()])
 return response.status()
}

// The Firestore emulator doesn't enforce composite indexes. Simulate only
// the absent index observed on the old deployment, never a canned HTTP reply.
function withoutIndex(db){
 const original=db.runTransaction
 let count=0
 db.runTransaction=function(work,...args){
  return original.call(this,async tx=>{
   const read=tx.get.bind(tx)
   tx.get=async (ref,...rest)=>{
    const q=ref._queryOptions
    if(q?.collectionId==='expenses' && q.filters.some(f=>f.field?.toString()==='activityId' && f.op==='NOT_EQUAL')){
     count++
     throw Object.assign(new Error('The query requires an index.'),{code:3})
    }
    return read(ref,...rest)
   }
   return work(tx)
  },...args)
 }
 return {count:()=>count,end:()=>{db.runTransaction=original}}
}
export async function trip(lab,name,pair=false){
 const t=await generate(lab,'jan-'+name,{start:'2027-01-09',trip:{title:'QA 0201 · '+name+' · Đà Lạt',endDate:'2027-01-10'}})
 // Only alter a newly seeded, disposable emulator fixture.
 if(!pair)await t.root.collection('grants').doc(t.users[1]).delete()
 return t
}
const moves=async p=>{
 const list=p.locator('select[aria-label^="Chuyển ngày"]')
 await list.first().waitFor()
 return list.evaluateAll(els=>els.map(e=>e.value))
}
export async function draft(p,f,i=1){
 await load(p)
 const a=p.locator('.tm-feed [data-feed-id="'+f.ids[i]+'"] a[href="/trips/new?from=post"]').first()
 await a.click()
 await see(p,'Chỉ sao chép địa điểm')
 await p.locator('.tm-route-length select').selectOption('2')
 await p.locator('select[aria-label^="Chuyển ngày"]').first().selectOption('2')
}
async function original(lab){
 const p=await lab.open(mobile),t=await trip(lab,'Phép thử gốc')
 const rows={}
 try{
  await lab.login(p,0)
  const f=await posts(lab)
  try{
   await draft(p,f)
   rows.before=await moves(p)
   await lab.shot(p,'old-draft')
   await p.reload()
   await p.locator('.tm-route-length select').waitFor()
   rows.after=await moves(p)
   await lab.shot(p,'old-reload')
  }finally{await f.undo()}
  await openExpense(p,t)
  await setBudget(p)
  await lab.shot(p,'old-book')
  const index=withoutIndex(lab.db)
  try{
   rows.status=await record(p,'125k')
   rows.indexFailures=index.count()
   rows.shared=await shared(t)
   await lab.save('old',rows)
   assert.equal(rows.status,503)
   await see(p,'Chưa xác nhận khoản chi')
   await lab.shot(p,'old-hold')
   await p.keyboard.press('Escape')
   await btn(p,'Chỉ mình tôi').click()
   await see(p,'Đã chi riêng')
   rows.ownLocked=await btn(p,'Kiểm tra khoản chi').isVisible()
   await lab.shot(p,'old-locked')
   const other=await p.context().newPage()
   await openExpense(other,t)
   rows.pendingElsewhere=await btn(other,'Kiểm tra khoản chi').isVisible()
   await p.reload()
   await see(p,'Kiểm tra khoản chi')
   rows.reload=true
   assert.deepEqual(rows.before,['2','2'])
   assert.deepEqual(rows.after,['1','1'])
   assert(rows.ownLocked&&!rows.pendingElsewhere)
  }finally{index.end()}
 }catch(e){await lab.shot(p,'old-error');throw e}
 finally{await lab.save('old',rows);await p.context().close()}
}
async function repaired(lab){
 const checks=[]
 const control=await withoutIndex(lab.db)
 try{
  for(const [w,h,value,group] of [[390,844,125000,false],[1536,699,83000,true],[320,640,42000,false],[768,1024,125000,true]]){
   const t=await trip(lab,'Sổ '+w,group)
   const p=await lab.open({width:w,height:h,mobile:w<900,scheme:w===320||w===1536?'light':'dark'})
   try{
    await lab.login(p,0)
    await openExpense(p,t)
    if(value===125000)await setBudget(p)
    if(w===1536){
     await p.goto('/settings')
     await p.locator('select').filter({has:p.locator('option[value=en]')}).first().selectOption('en')
     await p.locator('html[lang=en]').waitFor()
     await p.goto(t.url.replace('/planner','/expenses'))
     await see(p,'Shared expenses')
    }
    await btn(p,/Ghi nhanh chi phí|Quick expense|Quick add|Add expense/i).click()
    const field=sheet(p).locator('input[name=vnd-display]')
    for(const invalid of ['0','-50k','1000000001']){
     await field.fill(invalid)
     assert(await saveBtn(p).isDisabled())
    }
    await field.fill(value===125000?'125k':value===83000?'83000':'42.000')
    await lab.shot(p,'confirm-'+w)
    const sent=[]
    p.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/expenses'))sent.push(r.postDataJSON().operationId)})
    const saved=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/expenses'))
    await saveBtn(p).evaluate(b=>{b.click(); b.click()})
    assert.equal((await saved).status(),200)
    await sheet(p).waitFor({state:'hidden'})
    await p.reload()
    await p.locator('[data-expense-id]').first().waitFor()
    assert.equal(await p.locator('[data-expense-id]').count(),1)
    const sum=await shared(t)
    assert.deepEqual(sum,{total:value,amounts:[value]})
    assert.equal(sent.length,1)
    const shown=await p.locator('.tm-spend-card').innerText()
    assert(shown.replace(/\D/g,'').includes(String(value)))
    if(value===125000)await see(p,/5\.875\.000/)
    const split=(await t.root.collection('expenses').get()).docs[0].get('splitWith').length
    assert.equal(split,group?2:1)
    const dims=await p.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth])
    assert(dims[1]<=dims[0])
    await lab.shot(p,'book-'+w)
    if(w<400){
     const menu=p.getByRole('combobox',{name:'Danh mục chi phí'})
     await menu.selectOption('Khác')
     await see(p,'Xem mọi danh mục')
     await menu.selectOption('')
     await p.locator('[data-expense-id]').first().waitFor()
    }
    checks.push({w,h,group,split,requests:sent.length,sum,shown,dims})
   }catch(e){await lab.shot(p,'error-'+w);throw e}
   finally{await p.context().close();await lab.save('receipts',checks)}
  }
  assert.equal(control.count(),0)
 }finally{control.end()}
 await lab.save('receipts',checks)
}
async function cross(lab,pair=false){
 const p=await lab.open({width:390,height:844,mobile:true})
 const t=await trip(lab,pair?'Đối soát hai thành viên':'Đối soát',pair)
 const q=await p.context().newPage()
 q.setDefaultTimeout(9000)
 const peer=await lab.open()
 const steps=[]
 try{
  await lab.login(p,0)
  await openExpense(p,t)
  await setBudget(p)
  await openExpense(q,t)
  await lab.login(peer,pair?1:2)
  if(pair)await openExpense(peer,t)
  else{
   await peer.goto(t.url)
   await see(peer,'Lịch trình')
   assert.equal(await peer.getByRole('link',{name:'Chi phí',exact:true}).count(),0)
  }
  const actions=[]
  const trace=r=>{
   if(r.method()==='POST'&&r.url().endsWith('/expenses'))actions.push(r.postDataJSON())
  }
  p.context().on('request',trace)
  await p.route('**/expenses',r=>r.request().method()==='POST'?r.fulfill({status:503,json:{code:'authority-unavailable'}}):r.fallback())
  assert.equal(await record(p,'125k'),503)
  await sheet(p).getByRole('button',{name:'Kiểm tra & thử lại'}).waitFor()
  await p.keyboard.press('Escape')
  await sheet(p).waitFor({state:'hidden'})
  await p.unroute('**/expenses')
  const third=await p.context().newPage()
  third.setDefaultTimeout(9000)
  await openExpense(third,t)
  for(const tab of [p,q,third]){
   await see(tab,/Chờ xác nhận.*125\.000/)
   await btn(tab,'Kiểm tra khoản chi').waitFor()
  }
  steps.push(pair?'Three tabs agree on shared 125000. Second member can open the ledger.':'Three tabs agree on shared 125000, viewer has no ledger.')
  await p.reload()
  await see(p,/Chờ xác nhận.*125\.000/)
  await see(p,/6\.000\.000/)
  await lab.shot(p,'pending')
  const book=pair?third:p
  await btn(book,'Chỉ mình tôi').click()
  await see(book,'Đã chi riêng')
  await btn(book,'Ghi nhanh chi phí').click()
  await textBox(sheet(book),/Ghi nhanh/).fill('55k cà phê riêng mình')
  await saveBtn(book).click()
  await sheet(book).waitFor({state:'hidden'})
  await see(book,/55\.000/)
  assert.equal(await book.locator('[data-expense-id]').count(),1)
  assert.deepEqual(await shared(t),{amounts:[],total:0})
  assert.equal((await t.root.collection('expensePrivate').doc(t.users[0]).get()).get('actual.VND'),55000)
  steps.push('Private 55000, shared 0, awaiting shared 125000.')
  await lab.shot(book,pair?'private-third':'private-pending')
  if(pair){
   await peer.reload()
   await see(peer,/6\.000\.000/)
   assert.equal(await peer.locator('.tm-unconfirmed,[data-expense-id]').count(),0)
   assert.doesNotMatch(await peer.locator('body').innerText(),/55\.000|125\.000|cà phê riêng mình/)
   steps.push('Second member has no pending entry and no private charge from the owner.')
  }
  await btn(q,'Kiểm tra khoản chi').click()
  await btn(q,'Kiểm tra & thử lại').waitFor()
  await btn(third,'Kiểm tra khoản chi').click()
  await btn(third,'Kiểm tra & thử lại').click()
  await sheet(third).waitFor({state:'hidden'})
  for(const tab of [p,q,third])await tab.locator('.tm-unconfirmed').waitFor({state:'hidden'})
  await sheet(q).waitFor({state:'hidden'})
  await see(q,/5\.875\.000/)
  assert.equal(actions.length,3)
  assert.deepEqual(actions[0],actions[2])
  assert.deepEqual(await shared(t),{amounts:[125000],total:125000})
  steps.push('404 then retry same command, shared 125000 once, all three clear.')
  await openExpense(p,t)
  await p.route('**/expenses',async r=>{
    if(r.request().method()!=='POST')return r.fallback()
    const res=await r.fetch()
    assert.equal(res.status(),200)
    await r.fulfill({status:503,json:{code:'authority-unavailable'}})
  })
  await p.route('**/v1/operations/*',r=>r.fulfill({status:503,json:{code:'authority-unavailable'}}))
  assert.equal(await record(p,'83k'),503)
  await see(p,/Chờ xác nhận.*83\.000/)
  await sheet(p).getByRole('button',{name:'Kiểm tra & thử lại'}).waitFor()
  await p.keyboard.press('Escape')
  await btn(q,'Kiểm tra khoản chi').click()
  await btn(q,'Kiểm tra & thử lại').click()
  await sheet(q).waitFor({state:'hidden'})
  await p.locator('.tm-unconfirmed').waitFor({state:'hidden'})
  assert.equal(actions.length,4)
  const result=await shared(t)
  assert.deepEqual(result,{amounts:[83000,125000],total:208000})
  steps.push('Committed but response lost. Receipt confirmed, no second POST. Shared 208000.')
  if(pair){
   await peer.reload()
   await see(peer,/208\.000/)
   await see(peer,/5\.792\.000/)
   for(const width of [390,768,1039,1040,1536]){
    await peer.setViewportSize({width,height:width>=1040?699:844})
    const left=peer.getByText(/5\.792\.000/).filter({visible:true})
    await left.first().waitFor()
    assert.equal(await left.count(),1,'Remaining balance at '+width)
    const box=await left.first().boundingBox()
    assert(box && box.x>=0 && box.x+box.width<=width,'Balance inside '+width)
    assert(await peer.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'Overflow at '+width)
   }
   assert.equal(await peer.locator('[data-expense-id]').count(),2)
   assert.doesNotMatch(await peer.locator('body').innerText(),/55\.000|cà phê riêng mình/)
   for(const doc of (await t.root.collection('expenses').get()).docs){
    assert.deepEqual(new Set(doc.get('splitWith')),new Set(t.users.slice(0,2)))
   }
   await lab.shot(peer,'pair-confirmed')
   await btn(peer,'Chỉ mình tôi').click()
   await see(peer,'Đã chi riêng')
   assert.equal(await peer.locator('[data-expense-id]').count(),0)
   assert.doesNotMatch(await peer.locator('body').innerText(),/55\.000|cà phê riêng mình/)
   steps.push('Two split charges on both accounts. B sees shared 208000, remaining 5792000, personal empty.')
  }
 }catch(e){await Promise.all([lab.shot(p,'err-a'),lab.shot(q,'err-b'),lab.shot(peer,'err-peer')]);throw e}
 finally{await lab.save(pair?'pair':'tabs',steps);await p.context().close();await peer.context().close()}
}
async function plans(lab){
 const f=await posts(lab)
 const evidence=[]
 const p=await lab.open(mobile)
 try{
  await lab.login(p,0)
  await draft(p,f)
  assert.deepEqual(await moves(p),['2','2'])
  await see(p,'Đã lưu nháp trong thẻ này')
  await p.reload()
  await see(p,'Đã lưu nháp trong thẻ này')
  assert.deepEqual(await moves(p),['2','2'])
  await see(p,'Chưa có điểm vào ngày 1')
  await lab.shot(p,'draft')
  evidence.push('2,2 after reload')
  await p.goBack()
  await p.locator('.tm-feed [data-feed-id]').first().waitFor()
  await p.goForward()
  await see(p,'Đã lưu nháp trong thẻ này')
  assert.deepEqual(await moves(p),['2','2'])
  evidence.push('2,2 after back/forward')
  const q=await p.context().newPage()
  await load(q)
  const link=(page,i)=>page.locator('.tm-feed [data-feed-id="'+f.ids[i]+'"] a[href="/trips/new?from=post"]').first()
  await link(q,1).click()
  await see(q,'Chỉ sao chép địa điểm')
  assert.deepEqual(await moves(q),['1','1'])
  await q.locator('.tm-route-length select').selectOption('3')
  await q.reload()
  await see(q,'Đã lưu nháp trong thẻ này')
  assert.equal(await q.locator('.tm-route-length select').inputValue(),'3')
  await load(p)
  await link(p,2).click()
  await see(p,'Chỉ sao chép địa điểm')
  assert.deepEqual(await moves(p),['1'])
  await load(p)
  await link(p,1).click()
  await see(p,'Đã lưu nháp trong thẻ này')
  assert.deepEqual(await moves(p),['2','2'])
  evidence.push('2 sources, 2 independent tab drafts')
  await btn(p,'Bỏ nháp').click()
  await btn(p,'Giữ lại').click()
  assert.deepEqual(await moves(p),['2','2'])
  await btn(q,'Bỏ nháp').click()
  await btn(q,'Bỏ bản nháp').click()
  await q.waitForURL(url=>url.pathname==='/community')
  await link(q,1).click()
  await see(q,'Chỉ sao chép địa điểm')
  assert.deepEqual(await moves(q),['1','1'])
  evidence.push('Cancel discard keeps draft, discard resets the chosen tab')
  await btn(p,'Tạo chuyến đi').click()
  await p.waitForURL('**/trips/*/planner*')
  const id=new URL(p.url()).pathname.split('/')[2]
  const plan=(await lab.db.doc('beta2Trips/'+id+'/plans/current').get()).data()
  assert.deepEqual(plan.activities.map(a=>[a.placeId,a.dayIndex]),[['vn-ca-phe-tung',2],['da-lat',2]])
  await load(p)
  await link(p,1).click()
  await see(p,'Chỉ sao chép địa điểm')
  assert.deepEqual(await moves(p),['1','1'])
  evidence.push('Created plan has empty day 1, two ordered stops on day 2, cleared draft')
 }catch(e){await lab.shot(p,'draft-error');throw e}
 finally{await lab.save('drafts',evidence);await p.context().close();await f.undo()}
}
export default async function review(lab){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 if(process.env.QA_JAN==='before')return original(lab)
 assert(['all','repaired','cross','pair','plans'].includes(process.env.QA_JAN),'Select a QA_JAN scenario')
 const failed=[]
 for(const [name,job] of Object.entries({repaired,cross,pair:lab=>cross(lab,true),plans})){
  if(!['all',name].includes(process.env.QA_JAN))continue
  try{await job(lab);console.log(name,'ok')}
  catch(e){console.error(name,e.stack?.slice(0,530));failed.push(name)}
 }
 assert.deepEqual(failed,[])
}
