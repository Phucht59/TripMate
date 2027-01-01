// Recompute a transparent run manifest from the local QA lab. No deployment.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {finalStability,productOnDisk} from './stability-log.mjs'

const root='../output/QA27/',dest='../docs/qa27/'
const read=(name,file)=>JSON.parse(readFileSync(root+name+'/'+file+'.json','utf8'))
const product=productOnDisk()
const final=process.argv.includes('--final')
const runs=readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>{
 const id=d.name
 const metadata=existsSync(root+id+'/run.json')?read(id,'run'):{}
 return {...metadata,id}
}).sort((a,b)=>(a.start??'').localeCompare(b.start??''))
const matches=r=>r.end&&r.productStable&&r.product===product
const prior=x=>x?.slice(0,10)||'—'
const when=date=>date?new Date(Date.parse(date)+7*3600000).toISOString().slice(5,19).replace('T',' '):'—'
const duration=r=>r.end?Math.round((Date.parse(r.end)-Date.parse(r.start))/1000):'—'
const log=['# Nhật ký kiểm tra cục bộ','',
 'Mã nội dung phần web, API và hợp đồng được kiểm tra trên đĩa khi lập bảng là `'+product+'`. Mỗi liên kết lượt chạy mở nhật ký gốc. Giờ Việt Nam, tháng và ngày đứng trước giờ. Thời lượng từ khi bắt đầu ca đầu tới khi xong ca cuối, chưa gồm thời gian tạo dữ liệu và biên dịch. Không cộng ca trùng thành số lỗi.','',
 'Chỉ nhận kết quả của từng ca thành công khi mã của lượt trùng mã đích và không đổi trong lúc chạy. Dòng có cả ca trượt và đạt vẫn ghi từng ca riêng. Nhật ký ban đầu có thể thiếu dấu nhận diện hoặc thiếu thời điểm kết thúc. Không thay số liệu thiếu bằng 0.','',
 '| Lượt | Bắt đầu +07 | Giây | Mã | Cùng bản | Ca đạt | Ca trượt hoặc dở |',
 '|---|---|---:|---|---|---|---|']
const index=[]
const cleanP1=[]
const frames=['320x700','360x800','375x667','390x844','412x915','768x1024','844x390','1024x768','1280x720','1366x768','1536x699','1536x659','360x740','430x932'].sort()
for(const r of runs){
 const raw=r.results??[]
 const ok=raw.filter(s=>s.success).map(s=>s.name)
 const failed=raw.filter(s=>!s.success).map(s=>s.name+(s.finished?'':' (dở)'))
 const link=r.results?'['+r.id+'](../../output/QA27/'+r.id+'/run.json)':r.id
 log.push('| '+[link,when(r.start),duration(r),prior(r.product),matches(r)?'Có':r.productStable===false?'Thay đổi':'—',ok.join(', ')||'—',failed.join(', ')||(r.results?'—':'Thiếu run.json')].join(' | ')+' |')
 index.push({run:r.id,product:r.product,current:!!matches(r),options:r.options,started:r.start,end:r.end,passed:ok,failed})
 if(!matches(r)||!['e41','e29','e55','e36'].every(k=>r.modules.includes(k)))continue
 if(failed.length||!r.modules.includes('split')||!r.modules.includes('reportAccess')){cleanP1.length=0;continue}
 const split=read(r.id,'split'),access=read(r.id,'report-access')
 assert.deepEqual(split.map(s=>s.width).sort((a,b)=>a-b),[390,1536])
 assert(split.every(s=>s.typed==='1.200.000'))
 assert.equal(access.length,8)
 assert(access.every(s=>s.ok))
 for(const stage of ['open','preview','export','reopen']){
  const pair=access.filter(s=>s.stage===stage)
  assert.deepEqual(pair.map(s=>s.width).sort((a,b)=>a-b),[390,1536])
  assert(pair.every(s=>stage==='reopen'?
    s.pending.checking&&s.pending.amounts===0&&s.pending.preview===0&&s.pending.export===0:
    s.denied===404&&s.downloads===0&&s.after.rows===0&&s.after.reports===0&&s.after.buttons===0))
 }
 const a=read(r.id,'E41'),b=read(r.id,'E29'),c=read(r.id,'E55'),d=read(r.id,'E36')
 const cells=d.flatMap(row=>row.checks.find(m=>m.variant==='current').rows)
 const hits=cells.flatMap(cell=>cell.hits)
 assert.deepEqual(d.map(sample=>sample.w+'x'+sample.h).sort(),frames)
 assert(d.every(sample=>sample.checks.find(m=>m.variant==='current').rows.length===2))
 assert(cells.every(cell=>cell.hits.length===5))
 assert(a.scenarios.some(s=>s.case==='undo'&&s.verified))
 assert.deepEqual(a.scenarios.filter(s=>s.status===409).map(s=>s.case).sort(),
  ['after','cross','completed','locked','current','past-target','without-legs','changed'].sort())
 assert.deepEqual(c.committed,{total:80000,rows:[2000,78000],shared:0})
 assert.deepEqual(c.pending,{total:78000,rows:[78000],shared:0})
 assert.equal(a.scenarios.filter(s=>s.status===409).length,8)
 assert(a.scenarios.filter(s=>s.case==='preview').length===2&&a.scenarios.filter(s=>s.case==='preview').every(s=>!s.offered))
 assert(a.scenarios.some(s=>s.case==='future'&&s.status===200)&&a.scenarios.some(s=>s.status===403))
 assert.equal(b.verified.shared,0)
 assert.equal(b.verified.total,78000)
 assert.equal(b.actual.total,78000)
 assert.deepEqual(c.retried.rows,[2000,78000])
 assert.equal(c.retried.shared,0)
 assert.equal(c.observed.total,80000)
 assert.equal(c.sent.length,2)
 assert.equal(new Set(c.sent.map(e=>e.token)).size,1)
 for(const [r,total] of [[b.report,78000],[c.report,80000]]){
  assert(r.valid&&r.active?.[1])
  for(const key of ['category','date','preview','csv'])assert.deepEqual(r[key],[total])
 }
 assert(d.length>=14&&cells.length>=28&&cells.every(r=>r.full))
 assert(hits.length>=140&&hits.every(Boolean))
 cleanP1.push({run:r.id,frames:d.length,hits:hits.length,ms:b.converged})
}
log.push('','## Chuỗi P1 trên mã đích','',
 'Mỗi lượt mở lại hai trình giả lập sạch. Kiểm riêng dữ liệu sau ghi, phân quyền, cấp lại cùng lệnh, lấy số tiền từ tệp tải xuống và so các điểm chạm. Bảng chỉ nhận lượt hoàn tất cả bốn ca cùng kiểm tra chia tiền và thu hồi quyền, đặt lại chuỗi khi một lượt toàn bộ cùng mã bị lỗi. Nhật ký trên vẫn giữ những lần trượt.','',
 '| Lượt | E41 · từ chối 409 | E29 · tổng và thời gian hội tụ | E55 · tổng và dòng | E36 · khung và điểm bấm |',
 '|---|---:|---|---|---|')
for(const q of cleanP1){
 const link=(f,title)=>'['+title+'](../../output/QA27/'+q.run+'/'+f+'.json)'
 log.push('| '+[q.run,link('E41','8'),link('E29','78.000 đ · '+q.ms+' ms'),link('E55','80.000 đ · 2 dòng'),link('E36',q.frames+' khung · '+q.hits+' điểm')].join(' | ')+' |')
}
// Never carry a previous pass across a later failed recheck. A short
// diagnostic is not a complete run of the stability scenarios.
const passed=new Set()
for(const r of runs){
 if(!matches(r))continue
 for(const check of r.results){
  const loops=r.options?.QA27_LOOPS
  if(check.name==='stability'&&loops&&loops.split(',').length<15)continue
  if(check.success)passed.add(check.name)
  else passed.delete(check.name)
 }
}
const needed=['railEdges','railMap','kayak','storyGoals','mediaRecovery','teamLoop','teamRace','steady','reportAccess','reportPages','e41','e29','e55','e36','split','ledger','road','combined','ledgerEdges','timeEdges','planEdges','evening','races','pins','touch','dockMotion','navigation','motion','editorial','edition','engines','proofAccess','toolbar','pressure','markers','roles','switching','invite','newcomer','rollback','baseline','stability','routes','planner','edits','savedFlow','live','grid','position','dozen','ideas','private-idea','map','discovery','places','search','hours','venue','boundary','pagination','guides','guideBack','prep','assignment','poll','lifecycle','language','packing','today','tabs','saved','creation','slots','dates','departure','budget','currency','payments','denominations','writer','storyplan','profile','preview','reading','photos','post','drafts','legacy','order','publication','merge','credits','clear','integration','community','thread','slowPlaces','inbox','return','social','message']
const missing=needed.filter(k=>!passed.has(k))
assert.equal(new Set(needed).size,needed.length)
const supplemental=['venueMix','queryCost','profileReturn','foreground']
const pendingExtra=supplemental.filter(k=>!passed.has(k))
log.push('','Số nhóm đã đạt ở lượt kiểm gần nhất trên mã đích · '+(needed.length-missing.length)+'/'+needed.length+'.',
 'Nhóm chưa đạt hoặc chưa chạy · '+(missing.join(', ')||'không có')+'.','',
 'Ngoài nhóm chính, kiểm riêng giá theo mã quán, đo chi phí truy vấn và kiểm thanh điều hướng sau khi thu hồi cẩm nang. Đã đạt '+(supplemental.length-pendingExtra.length)+'/'+supplemental.length+'. Còn thiếu · '+(pendingExtra.join(', ')||'không có')+'.','')
// Keep historical and partial trials in the manifest. A later failed full
// run supersedes an earlier pass in that mode, even if the other mode passed.
const stability={}
for(const r of runs){
 if(!matches(r)||!r.modules?.includes('stability'))continue
 const loops=r.options?.QA27_LOOPS
 if(loops&&loops.split(',').length<15)continue
 const mode=r.options?.QA27_SOAK==='1'?'observed':'fast'
 stability[mode]=r.id
}
log.push('## Đối chiếu độ ổn định','',
 'Hai lượt đầy đủ gần nhất theo từng chế độ trên mã đích, kể cả lượt trượt. Chỉ khi chạy với --final mới xác minh lại ảnh, dữ liệu và thời gian quan sát của cả hai lượt.','',
 ...['fast','observed'].map(mode=>{
  const name=stability[mode]
  return '- '+(mode==='fast'?'Nhanh':'Duy trì')+' · '+(name?'['+name+'](../../output/QA27/'+name+'/run.json)':'chưa có lượt')
 }),'')
writeFileSync(dest+'RUNS.md',log.join('\n'))
writeFileSync(dest+'runs.json',JSON.stringify({product,cleanP1,missing,pendingExtra,stability,index},null,2)+'\n')
console.log({product,runs:index.length,matching:index.filter(r=>r.current).length,cleanP1:cleanP1.length,missing:missing.length,pendingExtra})
if(final){
 finalStability([stability.fast,stability.observed],product)
 assert.deepEqual(missing,[])
 assert.deepEqual(pendingExtra,[])
 assert(cleanP1.length>=3)
}
