import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {btn,see} from '../qa96/finance.mjs'
import {set,start,head} from '../qa96/today.mjs'
import {clock} from './january.mjs'

export async function budget(lab){
 const results=[]
 for(const apply of [false,true]){
  const p=await lab.open({width:390,height:844,mobile:true,clock})
  try{
   await lab.login(p,0)
   await p.goto('/trips/new')
   await p.getByRole('textbox',{name:'Số người và ngân sách'}).fill('4 người, 1,5 triệu, Đà Lạt')
   await btn(p,'Mỗi người').click()
   const choose=p.locator('.tm-budget-opt-in input')
   await choose.waitFor()
   assert.equal(await choose.isChecked(),false)
   if(apply)await choose.check()
   await lab.shot(p,'budget-'+apply)
   await btn(p,'Điền điểm đến').click()
   await p.locator('[name=startDate]').fill('2027-01-09')
   await p.locator('[name=endDate]').fill('2027-01-10')
   const result=p.waitForResponse(r=>r.request().method()==='POST' && r.url().endsWith('/v1/trips'))
   await btn(p,'Tạo chuyến đi').click()
   const res=await result
   assert(res.ok())
   const trip=await res.json()
   const actual=(await lab.db.doc('beta2Trips/'+trip.id+'/financial/current').get()).data()
   assert.equal(actual?.budget?.amount,apply?6000000:undefined)
   assert.equal(actual?.actual?.VND??0,0)
   await p.waitForURL('**/trips/*/planner*')
   await p.goto('/trips/'+trip.id+'/expenses')
   await see(p,apply?/6\.000\.000/:'Đặt ngân sách')
   results.push({apply,amount:actual?.budget?.amount??null,spent:0})
  }catch(e){await lab.shot(p,'budget-error');throw e}
  finally{await p.context().close();await lab.save('budget-choice',results)}
 }
}
export default async function layout(lab){
 const metrics=[]
 const t=await generate(lab,'weekend-ux',{
  trip:{title:'QA 0201 · Lịch mẫu Đà Lạt'},
  first:{time:'07:00',visit:{minutes:75}},second:{time:'08:45',title:'Bánh căn Tăng Bạt Hổ',visit:{minutes:45},placeId:'vn-banh-can-tang-bat-ho'},
  extra:[{id:lab.hash('thuy-ta').slice(0,32),title:'Thủy Tạ',date:'2027-01-02',time:'10:00',dayIndex:null,sharedNote:'',placeId:'vn-thuy-ta',visit:{minutes:45}}]
 })
 const {past,soon}=await set(lab,'pin-jan')
 try{
  for(const [width,height] of [[390,844],[320,640],[768,1024],[1536,699]]){
   const p=await lab.open({width,height,mobile:width<900,clock,scheme:width===390||width===768?'dark':'light'})
   const items=[]
   const frame=async name=>{
    await p.evaluate(()=>document.fonts.ready)
    await p.evaluate(async()=>{
      const visible=[...document.querySelectorAll('.tm-plan-step img')].filter(i=>i.getClientRects().length)
      // A display:none, loading=lazy thumbnail is never decoded on a 320px viewport.
      await Promise.race([
        Promise.all([...visible.map(i=>i.decode()),...document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))]),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Visible itinerary did not settle')),4500)),
      ])
    })
    await lab.shot(p,name+'-'+width)
    const m=await p.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,body:document.body.clientWidth,
      y:Array.from(document.querySelectorAll('.tm-plan-step .tm-plan-row time')).map(n=>[n.textContent,Math.ceil(n.getBoundingClientRect().bottom)]),
      titles:Array.from(document.querySelectorAll('.tm-plan-step .tm-plan-row strong')).map(n=>[n.textContent,n.clientHeight,n.scrollHeight]),
      nav:Math.min(innerHeight,...Array.from(document.querySelectorAll('nav')).filter(n=>['fixed','sticky'].includes(getComputedStyle(n).position)&&n.getBoundingClientRect().top>innerHeight/2).map(n=>n.getBoundingClientRect().top))
    }))
    items.push({name,...m})
    assert(m.scroll<=m.client,name+' overflow '+JSON.stringify(m))
    return m
   }
   try{
    await lab.login(p,0)
    await p.goto(t.url)
    await p.locator('.tm-plan-step .tm-plan-row').nth(2).waitFor()
    await see(p,/2 giờ 45 phút/)
    await p.locator('.tm-plan-step[data-featured=true] img').first().waitFor()
    if(width<=390)assert.equal(await p.locator('.tm-plan-step[data-featured=false] img:visible').count(),width<360?0:2)
    const first=await frame('planner')
    assert.deepEqual(first.y.map(s=>s[0]),['07:00','08:45','10:00'])
    await p.locator('.tm-plan-day-list button').nth(1).click()
    await p.locator('.tm-day-start').waitFor()
    await btn(p,'Thêm hoạt động').first().waitFor()
    if(!await p.locator('.tm-map-blank').isVisible())await btn(p,/Xem bản đồ|Sơ đồ hành trình/).click()
    await btn(p,'Xem cả chuyến').waitFor()
    await frame('blank')
    await btn(p,'Xem cả chuyến').click()
    await p.locator('.tm-atlas:not(.tm-map-blank)').first().waitFor()
    await p.locator('.tm-plan-day-list button').first().click()
    await see(p,'07:00')
    const q=await lab.open({width,height,mobile:width<900,clock})
    try{
     await start(q,lab,past)
     await q.reload()
     await q.locator('.tm-earlier-pin').waitFor()
     assert((await head(q).innerText()).includes(soon.trip.title))
     await see(q,'Hồ Xuân Hương')
     await lab.shot(q,'today-'+width)
     await q.locator('.tm-earlier-pin').click()
     await head(q).locator('[data-today-pin]').waitFor()
     await see(head(q),past.trip.title)
     items.push({name:'pin',automatic:'current',explicit:'past'})
    }finally{await q.context().close()}
    if(width===390)assert(first.y.every(s=>s[1]<Math.min(first.nav,760)),JSON.stringify(first))
   }catch(e){await lab.shot(p,'layout-error-'+width);throw e}
   finally{metrics.push({width,height,items});await p.context().close()}
  }
 }finally{await lab.save('layout',metrics)}
}
