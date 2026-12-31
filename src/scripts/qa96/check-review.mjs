import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright-core'
const base=resolve('../output/QA96')
const browser=await chromium.launch({channel:'msedge'})
try{
 for(const [width,height] of [[320,700],[1536,699]]){
  const page=await browser.newPage({viewport:{width,height}})
  await page.route('**/*',r=>r.request().url().startsWith(pathToFileURL(base).href+'/')?r.continue():r.abort())
  await page.goto(pathToFileURL(resolve(base,'index.html')).href)
  const all=page.locator('details:visible')
  assert.equal(await all.count(),96)
  await page.locator('#level').selectOption('P1')
  assert.equal(await all.count(),11)
  await page.locator('input').fill('q80')
  assert.equal(await all.count(),1)
  await page.locator('#Q80 summary').click()
  await page.locator('#Q80 dd').first().waitFor()
  await page.screenshot({path:base+'/review-'+width+'.png'})
  await page.locator('a[href="#Q14"]').click()
  await page.locator('#Q14 dd').first().waitFor()
  assert.equal(await all.count(),96)
  const checks=await page.evaluate(()=>{
   document.querySelectorAll('details').forEach(d=>{d.open=true})
   const links=Array.from(new Set([...document.links].map(a=>a.getAttribute('href')))).filter(v=>!v.startsWith('#'))
   return {links,excess:document.documentElement.scrollWidth-innerWidth}
  })
  assert.equal(checks.excess,0)
  for(const href of checks.links){
   const path=resolve(base,href)
   assert(path.startsWith(base+sep)&&existsSync(path),href)
   if(href.endsWith('.json'))assert(!/Bearer\s+\S+|"(?:password|accessToken|refreshToken|idToken)"\s*:|-----BEGIN.*PRIVATE KEY-----/i.test(readFileSync(path,'utf8')),href)
  }
  console.log(width,checks.links.length,'valid local paths')
  await page.close()
 }
}finally{await browser.close()}
