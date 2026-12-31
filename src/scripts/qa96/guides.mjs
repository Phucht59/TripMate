import assert from 'node:assert/strict'
import {client,syncIndex} from './client.mjs'
export const example={
 title:'Một ngày ngó vịnh từ hai phía',destination:'Hạ Long',visibility:'public',
 summary:'Xem vịnh từ ba điểm. Kiểm tra lại lịch tàu, thời tiết và lượt về tại bến trước khi mua vé.',
 tips:'Nên đến bến trước 09:00. Hỏi rõ tuyến tàu có qua cả hai hang. Nếu bị trễ thì bỏ bớt một điểm, không tự đi khi sóng lớn.',
 itinerary:[{label:'Ngày trên vịnh',placeIds:['vn-hang-sung-sot','vn-cua-hang-luon','vn-lang-chai-cua-van'],
 stops:[{title:'Hang Sửng Sốt',placeId:'vn-hang-sung-sot',time:'09:00'},{title:'Cửa Hang Luồn',placeId:'vn-cua-hang-luon',time:'11:00'},
 {title:'Làng chài Cửa Vạn',placeId:'vn-lang-chai-cua-van',time:'15:45'}]}],
}
export async function check(lab){
 const {db,save,open,shot,hash,reset,stats}=lab
 const owner=await client(lab,0),guest=await client(lab),peer=await client(lab,1)
 const op=x=>hash('guide'+lab.run+x).slice(0,20)
 const variants=[example,{...example,tips:'',title:'Vịnh biển thiếu ghi chú'},{...example,title:'Cẩm nang ngắm vịnh đã rút'},{...example,title:'Vịnh biển từ hai phía',tips:example.tips.slice(example.tips.indexOf('Hỏi rõ'))}]
 const ids=[]
 for(const [i,v] of variants.entries()){
  const input={...v,operationId:op(i)}
  const {id}=await owner('/v1/guides',input)
  assert.equal((await owner('/v1/guides',input)).id,id)
  ids.push(id)
 }
 const [good,limited,gone,publicOnly]=ids
 const rows=[],work=[]
 const search=async(word,actor=guest)=>{
  const t=performance.now()
  reset()
  const {items,nextCursor}=await actor('/v1/guides?discovery=1&query='+encodeURIComponent(word))
  return {word,ids:items.map(g=>g.id),next:!!nextCursor,ms:Math.round(performance.now()-t),reads:stats().readUnits}
 }
 const trace=async(stage,id,direct,listed)=>{
  const source=await db.doc('beta2Guides/'+id).get()
  const item=await db.doc('discItems/guide_'+id).get()
  const job=await db.doc('discJobs/guide_'+id).get()
  for(const role of [guest,peer])await role('/v1/guides/'+id,null,'GET',direct?200:404)
  const checks=[]
  for(const word of ['',source.get('title'),'Hạ Long'])checks.push(await search(word))
  const r={stage,id,direct,listed,visibility:source.get('visibility'),version:source.get('version'),tier:source.get('tier'),
    consent:source.get('distribute')!==false,withdrawn:source.get('withdrawn'),met:source.get('criteria').filter(c=>c.met).length,
    indexed:item.get('revision')??null,score:item.get('rank')??null,state:item.get('summary.state')??null,
    allowed:item.get('listed')??false,job:job.get('status')??null,lag:item.exists?item.get('processedAt')-source.get('publishedAt'):null,checks}
  rows.push(r)
  await save('distribution',{rows,work})
  for(const c of checks)assert.equal(c.ids.includes(id),listed,stage+' '+c.word)
 }
 for(const id of ids)await trace('published',id,true,false)
 for(const id of [good,gone]){
  work.push(await syncIndex(lab,'guide_'+id))
  await trace('indexed',id,true,true)
 }
 work.push(await syncIndex(lab,'guide_'+publicOnly))
 await trace('community-only',publicOnly,true,false)
 await trace('missing-tips',limited,true,false)
 await owner('/v1/guides/'+gone,null,'DELETE')
 await trace('withdrawn',gone,false,false)
 const p=await open()
 try{
  await p.goto('/explore')
  await p.getByRole('button',{name:'Cẩm nang',exact:true}).click()
  const q=p.getByRole('searchbox')
  const found=title=>p.getByText(title,{exact:true}).first()
  await found(example.title).waitFor()
  await q.fill(example.title)
  await found('Khớp tên cẩm nang').waitFor()
  await shot(p,'title')
  await q.fill('Hạ Long')
  await found('Khớp tên cẩm nang').waitFor({state:'hidden'})
  await found(example.title).waitFor()
  const title='Từ Hội An ra Hạ Long'
  const update={...example,title,expectedVersion:1,guideId:good,operationId:op(4)}
  await owner('/v1/guides',update)
  await trace('updated-pending',good,true,false)
  work.push(await syncIndex(lab,'guide_'+good))
  await trace('updated-ready',good,true,true)
  assert(!(await search(example.title)).ids.includes(good))
  const url='/v1/guides?'
  const response=p.waitForResponse(r=>r.url().includes(url)&&new URL(r.url()).searchParams.get('query')===title)
  await q.fill(title)
  assert((await (await response).json()).items.some(row=>row.id===good))
  await found('Khớp tên cẩm nang').waitFor()
  await found(title).waitFor()
  await shot(p,'two-cities')
  await owner('/v1/guides',{...update,operationId:op(5),expectedVersion:2,distribute:false})
  await trace('opt-out',good,true,false)
  await p.reload()
  const tab=p.getByRole('button',{name:'Cẩm nang',exact:true})
  if(await tab.getAttribute('aria-pressed')!=='true')await tab.click()
  await q.fill(title)
  await found('Chưa có cẩm nang phù hợp.').waitFor()
  assert.equal(await found(title).count(),0)
  await shot(p,'consent-off')
  await owner('/v1/guides/'+good,null,'DELETE')
  await trace('withdrawn',good,false,false)
  await guest('/v1/guides/'+good+'?version=1',null,'GET',404)
  return rows.map(r=>[r.stage,r.indexed,r.score])
 }catch(e){await shot(p,'failed');throw e}finally{await p.context().close()}
}
export default check
