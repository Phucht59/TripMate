import assert from 'node:assert/strict'
import {client} from './client.mjs'
export default async function pages(lab){
 const guest=await client(lab)
 const post=(await guest('/v1/community')).items.find(p=>p.kind==='status'&&p.body.includes('Hội An'))
 const guide=await guest('/v1/guides/'+lab.f.guideId)
 const rows=[]
 for(const [width,height] of [[1536,699],[768,1024],[390,844],[320,700]]){
  const p=await lab.open({width,height,mobile:width<900,scheme:width===390?'light':'dark'})
  const button=name=>p.getByRole('button',{name,exact:true})
  try{
   for(const kind of ['posts','guides']){
    const guides=kind==='guides',label=guides?'Cẩm nang':'Bài viết'
    const match=guides?guide:post
    const more=button(guides?'Tìm thêm cẩm nang':'Tìm thêm bài viết')
    for(const scenario of ['first','third','end','next','error','repeat','race']){
     const requests=[]
     const row={width,kind,scenario,requests};rows.push(row)
     const pattern=guides?'**/v1/guides?*':'**/v1/community?*'
     const late=Promise.withResolvers(),seen=Promise.withResolvers()
     const handle=async r=>{
      const q=new URL(r.request().url()).searchParams
      const pos=Number(q.get('cursor')?.slice(1)||1)
      const query=q.get('query')??''
      requests.push([pos,query])
      if(requests.length>7)return r.fulfill({status:503,json:{code:'unavailable'}})
      const fail=scenario==='error'&&requests.length===2
      if(scenario==='race'&&pos===2&&query===''){seen.resolve();await late.promise}
      const end=scenario==='end'&&pos===2
      const hit=scenario==='first'||scenario==='third'&&pos===3||scenario==='next'&&pos===5||
        scenario==='error'&&requests.length===3||scenario==='race'&&query==='Hội An'
      const nextCursor=end||hit?null:scenario==='repeat'&&pos===2?'p2':'p'+(pos+1)
      await r.fulfill(fail?{status:503,json:{code:'unavailable'}}:{json:{items:hit?[match]:[],nextCursor}})
     }
     await p.route(pattern,handle)
     await p.goto('/explore')
     const tab=button(label)
     if(await tab.getAttribute('aria-pressed')!=='true')await tab.click()
     const found=p.locator('main a[href*="'+match.id+'"]').first()
     if(scenario==='end'){
      await p.getByText(guides?'Chưa có cẩm nang để bạn đọc tại đây.':'Chưa có bài viết để bạn đọc tại đây.',{exact:false}).first().waitFor()
      assert.equal(await more.count(),0)
      await p.getByRole('link',{name:'Xem Cộng đồng',exact:true}).first().waitFor()
     }else if(scenario==='repeat'){
      await button('Kết quả bị lặp. Tải lại từ đầu').waitFor()
     }else{
      if(scenario==='next'){
       await more.waitFor()
       assert.equal(requests.length,3)
       await lab.shot(p,'more-'+kind+'-'+width)
       await more.click()
      }
      if(scenario==='error'){
       await button('Thử lại').waitFor()
       assert.equal(requests.length,2)
       await button('Thử lại').click()
      }
      if(scenario==='race'){
       await Promise.race([seen.promise,p.waitForFunction(()=>false,undefined,{timeout:6000})])
       await p.getByRole('searchbox').fill('Hội An')
       await found.waitFor()
       late.resolve()
       await p.waitForFunction(()=>!document.querySelector('[aria-busy=true]'))
      }
      await found.waitFor()
      assert.equal(await tab.getAttribute('aria-pressed'),'true')
      if(scenario==='race')assert.equal(await p.getByRole('searchbox').inputValue(),'Hội An')
     }
     assert.deepEqual(requests.map(([i])=>i),{first:[1],third:[1,2,3],end:[1,2],next:[1,2,3,4,5],error:[1,2,2],repeat:[1,2],race:[1,2,1]}[scenario])
     await p.unroute(pattern,handle)
     await lab.save('pages',rows)
    }
   }
  }catch(e){
   await lab.save('pages-failed',{last:rows.at(-1),page:(await p.locator('main').innerText()).slice(0,500)})
   await lab.shot(p,'pages-failed')
   throw e
  }finally{await p.context().close()}
 }
 return rows.length
}
