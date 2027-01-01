import assert from 'node:assert/strict'
import {btn} from '../qa96/finance.mjs'
import {clock} from '../qa96/fixture.mjs'
import {frames} from './e36.mjs'

export default async function departure(lab){
 const results=[]
 for(const [width,height] of [[320,700],[390,844],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<1024,clock})
  try{
   await lab.login(p,0)
   await p.goto('/trips/new')
   await btn(p,'Từ Đã lưu').click()
   await btn(p,'Hồ Xuân Hương').click()
   await btn(p,'Trong ngày').click()
   const start=p.locator('[name=startDate]'),end=p.locator('[name=endDate]')
   const status=p.locator('.tm-travel-dates [role=status]')
   const capture=async key=>{
    await start.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    await frames(p)
    const state={key,width,range:[await start.inputValue(),await end.inputValue()],text:await status.allInnerTexts(),excess:await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth))}
    results.push(state)
    if(key==='move'||key==='calendar')await lab.shot(p,'date-'+width+'-'+key)
    await lab.save('departure',results)
   }
   await start.fill('2027-01-01')
   await start.fill('2027-01-02')
   await capture('move')
   await end.fill('2027-01-04')
   await capture('edit')
   await start.fill('2027-01-03')
   await capture('range')
   await start.press('Enter')
   await p.locator('dialog button[data-day="2027-01-06"]').click()
   await btn(p,/^Áp dụng/).click()
   await capture('calendar')
   await btn(p,'Cuối tuần này').click()
   await capture('explicit')
  }catch(e){await lab.shot(p,'departure-fail-'+width);throw e}
  finally{await p.context().close()}
 }
 for(const row of results){
  assert.equal(row.excess,0)
  const expected={move:'02',edit:'04',range:'05',calendar:'06',explicit:'03'}[row.key]
  assert.equal(row.range[1],'2027-01-'+expected)
  const changed=['move','range','calendar'].includes(row.key)
  assert.equal(row.text.some(s=>s.includes('Ngày kết thúc')&&s.includes(expected+'/01/2027')),changed,JSON.stringify(row))
 }
}
