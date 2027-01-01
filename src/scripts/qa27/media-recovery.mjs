// QA27_CASES=mediaRecovery. No external services. Each upload, report
// and removal targets a new synthetic post in the local emulator only.
import assert from 'node:assert/strict'
import {btn,see,textBox} from '../qa96/finance.mjs'
import {client} from '../qa96/client.mjs'
import {settle} from '../qa96/layers.mjs'

const sheets=p=>p.locator('dialog[open]').last()
const menu=p=>p.locator('summary[aria-label="Tùy chọn bài viết"]:visible').first()
const request=(r,path,method='POST')=>new URL(r.url()).pathname===path&&r.request().method()===method
const cases=[[390,844],[1536,699]]
async function testChart(p,width,height){
 // Distinct dimensions and aspect ratios let the reader detect swapped slots.
 const bytes=await p.evaluate(([w,h])=>{
  const chart=document.createElement('canvas')
  chart.width=w
  chart.height=h
  const c=chart.getContext('2d')
  for(let i=0;i<10;i++){
   c.fillStyle='hsl('+i*33+' 55% 50%)'
   c.fillRect(0,i*h/10,w,h/10)
  }
  c.fillStyle='#101010'
  c.fillRect(w/4,h/4,w/2,h/2)
  return chart.toDataURL('image/png').split(',')[1]
 },[width,height])
 return {buffer:Buffer.from(bytes,'base64'),name:'chart-'+width+'.png',mimeType:'image/png'}
}
async function run(lab,p,q,row){
 const {width}=row,owner=await client(lab,0),peer=await client(lab,1),other=await client(lab,2),guest=await client(lab)
 const caption='Khung dọc và khung ngang '+lab.run+' '+width
 const chartSizes=[[1080,1920],[4000,3000]]
 const postCount=async()=>(await lab.db.collection('beta2Posts').where('body','==',caption).get()).size
 row.stage='compose'
 await lab.login(p,0)
 await lab.login(q,1)
 await p.goto('/community?feed=following')
 await btn(p,'Tạo').click()
 await p.getByRole('link',{name:'Viết bài',exact:true}).first().click()
 const d=sheets(p)
 await textBox(d,'Nội dung').fill(caption)
 await d.locator('input[type=file]').first().setInputFiles(await Promise.all(chartSizes.map(x=>testChart(p,...x))))
 await btn(d,'Xem trước').click()
 const preview=p.getByRole('article',{name:'Bản xem trước'})
 await see(preview,caption)
 await see(preview,'Người theo dõi')
 await preview.locator('.tm-roll img').nth(1).waitFor()
 row.original=chartSizes
 row.preview=await preview.locator('.tm-roll img').evaluateAll(images=>Promise.all(images.map(async image=>{
  await image.decode()
  return [image.naturalWidth,image.naturalHeight]
 })))
 assert(row.preview[0][1]>row.preview[0][0]&&row.preview[1][0]>row.preview[1][1])
 await lab.shot(p,'media-preview-'+width)
 row.stage='upload'
 const puts=[],submits=[]
 row.puts=puts
 p.on('request',r=>{
  if(r.method()==='POST'&&new URL(r.url()).pathname==='/v1/community')submits.push(r.postDataJSON().operationId)
 })
 let interrupt=true
 await p.route('**/*',async route=>{
  const r=route.request()
  if(r.method()!=='PUT'||!r.headers()['content-type']?.includes('image/webp'))return route.fallback()
  const block=interrupt&&puts.length>0
  puts.push({bytes:r.postDataBuffer()?.length,block})
  if(block)return route.abort('connectionreset')
  return route.fallback()
 })
 await btn(d,'Đăng bài').click()
 const out=p.locator('.tm-outbox')
 await btn(out,'Thử lại').waitFor()
 assert.equal(submits.length,0)
 assert.equal(await postCount(),0)
 assert.deepEqual(puts.map(v=>v.block),[false,true,true])
 row.blockedWithoutPublication=true
 await lab.shot(p,'media-retry-'+width)
 interrupt=false
 row.stage='retry'
 const published=p.waitForResponse(r=>request(r,'/v1/community'))
 await btn(out,'Thử lại').click()
 const res=await published
 assert(res.ok())
 const {id}=await res.json()
 assert(id)
 row.publications=await postCount()
 assert.equal(row.publications,1)
 assert.equal(submits.length,1)
 assert.deepEqual(puts.map(v=>v.block),[false,true,true,false])
 const path='/v1/posts/'+id
 const item=await owner(path)
 assert.equal(item.body,caption)
 assert.equal(item.visibility,'followers')
 assert.equal(item.mediaIds.length,2)
 assert.equal(new Set(item.mediaIds).size,2)
 assert.deepEqual((await peer(path)).mediaIds,item.mediaIds)
 for(const read of [other,guest]){
  await read(path,null,'GET',404)
  for(const key of item.mediaIds)await read(path+'/media/'+key,null,'GET',404)
 }
 row.deniedBeforeRemoval=6
 row.stage='reader'
 await q.goto('/posts/'+id)
 await see(q,caption)
 await menu(q).waitFor()
 const media=item.mediaIds.map(key=>path+'/media/'+key)
 // Decode the actual response bytes with the reader's session via the app.
 const toggle=q.locator('.tm-view-toggle')
 if(width===390)await q.locator('.tm-detail-photo .tm-thread-collapse').tap()
 else await toggle.click()
 const album=q.locator('.tm-viewing .tm-detail-photo')
 const photo=album.locator('.tm-media-grid img[alt]:not([alt=""])')
 const readSlide=async n=>{
  await album.locator('.tm-gallery-nav').getByText(n+' / 2',{exact:true}).waitFor()
  await photo.waitFor()
  return photo.evaluate(async img=>{
   await img.decode()
   return [img.naturalWidth,img.naturalHeight]
  })
 }
 row.readerFirst=await readSlide(1)
 assert(row.readerFirst[1]>row.readerFirst[0])
 await settle(q)
 await lab.shot(q,'media-reader-'+width)
 await btn(album,'Ảnh tiếp theo').click()
 row.readerSecond=await readSlide(2)
 assert(row.readerSecond[0]>row.readerSecond[1])
 await settle(q)
 await lab.shot(q,'media-reader-next-'+width)
 if(width===390)await album.locator('.tm-thread-pull').tap()
 else await toggle.click()
 await menu(q).waitFor()
 row.stage='report'
 await menu(q).click()
 await btn(q,'Báo cáo bài viết').click()
 const report=sheets(q)
 const reason=textBox(report,'Lý do')
 await reason.fill('abc')
 assert(await btn(report,'Gửi báo cáo').isDisabled())
 await reason.fill('Đề nghị kiểm tra hình minh họa trong phiên nội bộ.')
 const notice=q.waitForResponse(r=>request(r,'/v1/account/reports'))
 await btn(report,'Gửi báo cáo').click()
 const result=await notice
 assert(result.ok())
 const data=await result.json()
 assert(data.ok)
 await see(report,'Đã gửi báo cáo.')
 const stored=(await lab.db.collection('beta2Reports').where('targetId','==',id).get()).docs
 assert.equal(stored.length,1)
 assert.equal(stored[0].get('type'),'post')
 assert.equal(stored[0].get('status'),'requested')
 row.report={stored:stored.length,tracked:!!data.receipt,acknowledged:true}
 await lab.shot(q,'media-report-'+width)
 await btn(report,'Đóng').click()
 row.stage='remove'
 await p.goto('/posts/'+id)
 await see(p,caption)
 await menu(p).click()
 await btn(p,'Xóa bài viết').click()
 const removed=p.waitForResponse(r=>request(r,path,'DELETE'))
 await btn(sheets(p),'Xóa bài viết').click()
 assert((await removed).ok())
 for(const read of [peer,guest]){
  await read(path,null,'GET',404)
  for(const url of media)await read(url,null,'GET',404)
 }
 row.deniedAfterRemoval=6
 const denied=q.waitForResponse(r=>request(r,path,'GET')&&r.status()===404)
 await q.reload()
 await denied
 assert(!(await q.locator('body').innerText()).includes(caption))
 row.stage='done'
}
export default async function mediaRecovery(lab){
 assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral')
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 const rows=[]
 for(const [width,height] of cases){
  const [p,q]=await Promise.all([0,1].map(()=>lab.open({width,height,mobile:width===390})))
  const row={width,height}
  rows.push(row)
  try{await run(lab,p,q,row)}
  catch(err){
   for(const [i,page] of [p,q].entries())await lab.shot(page,'media-failure-'+width+'-'+i)
   throw err
  }finally{
   await lab.save('media-recovery',rows)
   await Promise.all([p.context().close(),q.context().close()])
  }
 }
}
