import assert from 'node:assert/strict'
import {btn} from '../qa96/finance.mjs'
import {stable} from '../qa96/map.mjs'
import {settle} from '../qa96/layers.mjs'
import {clock} from '../qa96/fixture.mjs'
export default async function run(lab){
 const results=[]
 const failed=[]
 for(const [width,height,engine] of [[1536,699,'edge'],[390,844,'webkit'],[1366,768,'firefox'],[1024,768,'webkit']]){
  const row={width,height,engine}
  results.push(row)
  let p
  try{
   p=await lab.open({width,height,engine,clock,mobile:width<1000,scheme:engine==='edge'?'dark':'light',motion:engine==='firefox'?'reduce':'no-preference'})
   row.version=p.context().browser().version()
   await lab.login(p,0)
   await p.goto('/places/ha-long')
   const gallery=p.locator('main figure').first()
   await btn(gallery,/Vách đá nhìn từ thuyền kayak/).waitFor()
   await btn(p,'Lưu địa điểm').or(btn(p,/Bỏ lưu địa điểm/)).first().waitFor()
   await settle(p)
   row.detail=await p.locator('main').evaluate(main=>({
    title:main.querySelector('h1')?.innerText,
    overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
    gallery:main.querySelector('figure').getBoundingClientRect().height,
    buttons:[...main.querySelectorAll('button,a')].map(e=>{const r=e.getBoundingClientRect()
     return [e.getAttribute('aria-label')||e.innerText,r.x,r.y,r.width,r.height]
    }).filter(a=>a[4]>0&&a[2]<innerHeight).slice(0,18)
   }))
   await lab.shot(p,'detail-'+width)
   assert.equal(row.detail.overflow,0)
   await btn(gallery,/Vách đá nhìn từ thuyền kayak/).click()
   assert.equal(await btn(gallery,/Vách đá nhìn từ thuyền kayak/).getAttribute('aria-pressed'),'true')
   await p.goto('/explore')
   const q=p.getByRole('searchbox')
   await q.fill('da lat')
   await q.press('Enter')
   await btn(p,/Xem trên bản đồ · Cà phê Tùng/).click()
   const atlas=p.locator('.tm-discover-page>.tm-atlas')
   const active=atlas.locator('.tm-map-pin[aria-pressed=true]')
   await active.waitFor()
   await stable(p)
   row.summary=await atlas.locator('[role=status]').allInnerTexts()
   row.pin=await active.getAttribute('aria-label')
   await lab.shot(p,'overview-'+width)
   row.levels=[+(await atlas.locator('canvas').getAttribute('data-level'))]
   await active.click()
   await atlas.locator('.tm-search-area:enabled').waitFor()
   await stable(p)
   row.levels.push(+(await atlas.locator('canvas').getAttribute('data-level')))
   await lab.shot(p,'street-'+width)
   assert.match(row.pin,/Cà phê Tùng/)
   assert.deepEqual(row.levels[0],0)
   assert(row.levels[1]>0)
   assert.match(row.summary.join(' '),/Tổng quan/)
   await p.goto('/community')
   await p.locator('.tm-feed [data-feed-id]').first().waitFor()
   await btn(p,'Tạo').click()
   const region=p.getByRole('region',{name:'Tạo nội dung'})
   await region.waitFor()
   await p.keyboard.press('Escape')
   await region.waitFor({state:'hidden'})
   row.menuFocus=await btn(p,'Tạo').evaluate(e=>e===document.activeElement)
   assert(row.menuFocus)
   row.pass=true
  }catch(e){
   failed.push(e)
   row.error=String(e.stack).slice(0,440)
   if(p)await lab.shot(p,'engine-error-'+width)
  }finally{await lab.save('engines',results);await p?.context().close()}
 }
 if(failed.length)throw failed[0]
}
