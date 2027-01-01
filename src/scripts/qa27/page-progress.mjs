import assert from 'node:assert/strict'
import {btn} from '../qa96/finance.mjs'
import {settle} from '../qa96/layers.mjs'

export default async function emptyPages(lab){
 const log=[]
 for(const [width,height] of [[320,700],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<1024})
  const row={width,pages:[],observations:[]}
  log.push(row)
  try{
   await p.route('**/v1/community?*',async r=>{
    const pos=Number(new URL(r.request().url()).searchParams.get('cursor')?.slice(1)||1)
    row.pages.push(pos)
    return r.fulfill({json:{items:[],nextCursor:pos>=8?null:'p'+(pos+1)}})
   })
   await p.goto('/explore')
   await btn(p,'Bài viết').click()
   const more=btn(p,'Tìm thêm bài viết')
   for(const n of [3,6,8]){
    if(n!==3)await more.click()
    if(n===8)await p.getByText(/Chưa có bài viết để bạn đọc tại đây/).first().waitFor()
    else await more.waitFor()
    await p.waitForLoadState('networkidle')
    await settle(p)
    assert.equal(row.pages.length,n)
    const status=await p.locator('main').innerText()
    row.observations.push({n,progress:status.includes('Đã xem '+n+' trang'),more:await more.isVisible(),exit:await p.getByRole('link',{name:'Xem Cộng đồng',exact:true}).isVisible(),status:status.slice(-360)})
    if(n===6)await lab.shot(p,'pages-'+width)
    await lab.save('progress',log)
   }
  }catch(e){await lab.save('progress',log);await lab.shot(p,'progress-fail');throw e}
  finally{await p.context().close()}
 }
 for(const row of log){
  assert.deepEqual(row.pages,[1,2,3,4,5,6,7,8])
  for(const o of row.observations){
   assert(o.exit)
   assert.equal(o.more,o.n<8)
   if(o.more)assert(o.progress)
  }
 }
}
