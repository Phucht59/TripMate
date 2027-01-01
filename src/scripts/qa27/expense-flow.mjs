import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {btn,see,textBox} from '../qa96/finance.mjs'
export const sheet=p=>p.locator('.tm-dialog-expense')
export const amount=p=>textBox(sheet(p),'Số tiền')
export const save=p=>btn(sheet(p),/Lưu khoản chi/)
export const row=p=>p.locator('[data-expense-id]')
const digits=s=>Number(s.replace(/\D/g,''))
export async function enter(p,t){
 await p.goto(t.url.replace('/planner','/expenses'))
 await see(p,'Đã chi chung')
 await btn(p,'Chỉ mình tôi').click()
 await see(p,'Đã chi riêng')
}
export async function add(p,thousands){
 await btn(p,'Ghi nhanh chi phí').click()
 await textBox(sheet(p),/Ghi nhanh/).fill(thousands+'k cà phê riêng mình')
 assert.equal(await amount(p).inputValue(),thousands+'.000')
 await save(p).click()
 await sheet(p).waitFor({state:'hidden'})
 await row(p).first().waitFor()
}
export async function database(t){
 const ref=t.root.collection('expensePrivate').doc(t.users[0])
 const [balance,items,group]=await Promise.all([ref.get(),ref.collection('items').get(),t.root.collection('financial').doc('current').get()])
 return {total:balance.get('actual.VND'),version:balance.get('version'),rows:items.docs.map(doc=>doc.get('originalAmount')).sort((a,b)=>a-b),shared:group.get('actual.VND')??0}
}
export async function current(p){
 return {total:digits(await p.locator('.tm-ledger>strong').first().innerText()),rows:await row(p).allInnerTexts()}
}
export async function report(lab,p,tag,expected){
 const d=p.locator('.tm-cost-report')
 const numbers=async()=> (await d.locator('dd').allInnerTexts()).map(digits)
 await btn(p,'Xem báo cáo chi phí').click()
 await d.waitFor()
 await d.locator('dd,small, [role=alert]').first().waitFor()
 const first=await numbers()
 await lab.shot(p,tag+'-report')
 await btn(d,'Ngày ghi sổ').click()
 const date=await numbers()
 await btn(d,'Hạng mục').click()
 const category=await numbers()
 const result={first,category,date,preview:null,csv:null}
 const preview=btn(d,'Xem trước tệp CSV')
 if(await preview.isVisible()){
  await preview.click()
  const download=btn(d,'Tải bản tóm tắt CSV')
  await download.waitFor()
  result.active=await p.evaluate(()=>[document.activeElement.tagName,document.activeElement.closest('.tm-dialog')!==null])
  result.preview=await numbers()
  await lab.shot(p,tag+'-preview')
  const okay=p.waitForEvent('download').then(file=>({file}),()=>({timeout:true}))
  const denied=d.locator('[role=alert]').waitFor().then(()=>({denied:true}),()=>({timeout:true}))
  await download.click()
  const outcome=await Promise.race([okay,denied])
  if(outcome.file){
   assert.equal(outcome.file.suggestedFilename(),'TripMate-chi-rieng.csv')
   const file=await readFile(await outcome.file.path(),'utf8')
   const rows=file.replace(/^\uFEFF/,'').split('\r\n').map(row=>row.slice(1,-1).split('","'))
   assert.equal(rows[0].length,4)
   assert.ok(rows.slice(1).every(row=>row.length===4&&row[0]==='Chi phí riêng'&&row[2]==='VND'&&/^\d+$/.test(row[3])))
   result.csv=rows.slice(1).map(row=>Number(row[3]))
  }else result.blocked=outcome
 }
 result.valid=['category','date','preview','csv'].every(k=>result[k]?.reduce((n,v)=>n+v,0)===expected)
 return result
}
export function logEvents(p,lab,events,begin){
 p.on('response',async r=>{
  const path=new URL(r.url()).pathname.split('/expenses')[1]
  if(path==null)return
  const entry={ms:Date.now()-begin,status:r.status(),method:r.request().method(),path:path===''?'items':path==='/overview'?'overview':'item'}
  events.push(entry)
  try{
   const obj=await r.json()
   entry.version=obj.finance?.categories?.private?.version??obj.version
   if(obj.items)entry.amounts=obj.items.map(x=>x.originalAmount)
   if(obj.originalAmount)entry.amount=obj.originalAmount
  }catch{}
 })
}
