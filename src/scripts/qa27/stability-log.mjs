// node scripts/qa27/stability-log.mjs FAST_RUN [OBSERVED_RUN] [--final]
// Rebuild a source-aligned journal solely from previously captured evidence.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {isDeepStrictEqual as same} from 'node:util'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const docs=join(root,'docs','qa27')
// Match suite.mjs, including untracked product files but excluding QA scripts.
export function productOnDisk(){
 const cwd=join(root,'src')
 const hash=value=>createHash('sha256').update(value).digest('hex')
 const files=execFileSync('git',['ls-files','-co','--exclude-standard','apps/web/src','services/api/src',
  'services/api/index.ts','packages/api-contract'],{cwd,encoding:'utf8'}).trim().split('\n').sort()
 return hash(files.map(file=>file+' '+hash(readFileSync(join(cwd,file)))).join('\n'))
}
const load=path=>JSON.parse(readFileSync(path,'utf8'))
const ids=Array.from({length:90},(_,i)=>'R'+String(i+1).padStart(2,'0'))
function sourceRounds(){
 const src=load(join(docs,'sources.json')).rounds
 assert.deepEqual(Object.keys(src).sort(),ids,'The source journal must contain R01–R90')
 return src
}
const total=(rows,f)=>rows.reduce((n,s)=>n+f(s),0)
const vi=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:4})
const zone='Asia/Ho_Chi_Minh'
const localTime=stamp=>new Intl.DateTimeFormat('vi-VN',{timeZone:zone,dateStyle:'short',timeStyle:'medium'}).format(new Date(stamp))
const references=(steps,predicate)=>steps.filter(predicate).map(r=>r.id).join(', ')||'—'
const output=name=>'../../output/QA27/'+name+'/'
const amount=(row,c)=>total(row.report[c],v=>v)
const slots=[['08:00','Thủy Tạ'],['10:30','Hồ Xuân Hương'],['19:00','Cà phê chiều'],['21:00','Hồ buổi tối']]
const positions=[1,3,6,7,9]
const notes=(r,i)=>{
 if(!r)return 'Chưa ghi nhận'
 if(r.issues.length)return r.issues.map(s=>s.split('\n')[0]).join(' · ')
 if(i<60)return [
  '4 mốc · hai phiên',
  'Sổ chung · '+r.ledger?.rows.length+' dòng',
  r.report&&('Sổ riêng · '+r.ledger.rows.length+' dòng · CSV '+vi(amount(r,'csv'))+' ₫'),
  r.members+' thành viên',
  'Album và Dấu chân',
  '4 mốc · hai phiên · tiêu điểm về 19:00',
 ][i%6]
 if(i%6===0)return '24 bài · chọn bài '+r.pos
 if(i%6===1)return r.picker
 if(i%6===3)return r.prices.filter(p=>p.budget==='depends'||p.budget==='within').length+' quán · dưới 50.000 ₫ mỗi người'
 if(i%6===4)return r.arrival+' · tiêu điểm về So sánh'
 return 'Bài '+r.pos+' · 24/24 · đúng nút · lệch '+vi(r.drift)+' px'
}

// The source's earlier choice counts can differ under real ranking. Verify
// the current selected ID and its own list of places, never force old ranks.
function evidence(row,i,steps,folder){
 const {stable,transition}=row
 assert(stable?.centers>0&&!stable.covered.length&&!stable.overflow)
 assert.equal(row.errors.length,0)
 assert(existsSync(join(folder,row.id+'.png')))
 assert(Number.isFinite(row.actionMs)&&row.elapsedMs>=row.actionMs)
 if(i%6!==0)assert(transition)
 if(i<60){
  if(i%6===0||i%6===5){
   assert.deepEqual(row.sessions,[slots,slots])
   assert.equal(new Set(row.stored.map(s=>s.id)).size,4)
   assert.deepEqual(row.stored.map(s=>[s.time,s.title]),slots)
   assert.deepEqual(row.stored,steps[0].stored)
   if(i%6===5)assert(row.evening.focus&&row.evening.hit)
  }else if(i%6===1)assert.deepEqual(row.ledger,{total:0,rows:[]})
  else if(i%6===2){
   const expected=i<30?78000:80000
   assert.equal(row.ledger.total,expected)
   assert.equal(row.database.total,expected)
   assert.equal(row.database.shared,0)
   assert.deepEqual(row.database.rows,i<30?[78000]:[2000,78000])
   assert.equal(row.ledger.rows.length,row.database.rows.length)
   assert(row.report.valid&&row.report.active[1])
   for(const key of ['first','category','date','preview','csv'])assert.equal(amount(row,key),expected)
   for(const suffix of ['-report.png','-preview.png'])assert(existsSync(join(folder,row.id+suffix)))
  }else if(i%6===3)assert.equal(row.members,1)
  else assert(row.album==='true'&&row.map==='true')
  return
 }
 const first=steps[i-i%6]
 if(i%6===0){
  assert.equal(row.ids.length,24)
  assert.equal(new Set(row.ids).size,24)
  assert.equal(row.ids[row.pos-1],row.selected)
  assert(row.anchor.hit&&row.anchor.visible&&row.anchor.id===row.selected)
 }else if(i%6===1){
  assert.equal(row.source,first.selected)
  assert(row.picker.endsWith(first.places.length+'/'+first.places.length))
 }else if(i%6===2||i%6===5){
  assert.deepEqual(row.ids,first.ids)
  assert(row.anchor.id===first.selected&&row.anchor.focus&&row.anchor.hit&&row.anchor.visible)
  assert.equal(row.drift,row.anchor.top-first.anchor.top)
  assert(Math.abs(row.drift)<=4)
 }else if(i%6===3){
  assert.equal(row.query,'cà phê Đà Lạt dưới 50k')
  assert.equal(row.scope,'person')
  assert.deepEqual(row.prices.map(e=>e.budget).sort(),['above','above','depends','depends'])
 }else assert(row.compare.focus&&row.compare.hit&&row.limit==='50.000'&&row.arrival==='08:00')
}

function readRun(name,mode){
 assert.match(name,/^[a-zA-Z0-9_-]+$/)
 const src=sourceRounds()
 const folder=join(root,'output','QA27',name)
 const [log,meta,env]=['stability','run','environment'].map(file=>load(join(folder,file+'.json')))
 const {steps}=log
 const status=meta.results.filter(r=>r.name==='stability')
 assert.equal(status.length,1,'Need a single stability module per run')
 assert(meta.run===name&&env.run===name&&env.project==='demo-tripmate-foundation'&&env.suite==='qa27')
 assert(log.mode===mode&&log.zone===zone&&meta.zone===zone&&meta.locale==='vi-VN')
 assert.deepEqual(log.wanted.slice().sort((a,b)=>a-b),Array.from({length:15},(_,i)=>i+1),'Expected all 15 rounds')
 assert(steps.length<=90)
 assert.deepEqual(steps.map(s=>s.id),ids.slice(0,steps.length),'Expected R01–R90 in order, without gaps or duplicates')
 assert.deepEqual(log.failures,steps.filter(s=>s.issues.length).map(s=>s.id))
 assert.equal(log.passed,steps.filter(s=>s.end&&!s.issues.length).length)
 const samples=total(steps,s=>s.samples?.length??0)
 assert.equal(log.observations,samples)
 let maxGap=0,last=Date.parse(log.start)
 const omissions=[]
 for(const [i,s] of steps.entries()){
  const ref=src[s.id]
  assert.equal(s.width+' × '+s.height,ref.screen,s.id+' screen')
  assert.equal(s.task,ref.task,s.id+' task')
  if(i>=60)assert.equal(s.pos,positions[Math.floor((i-60)/6)],s.id+' post')
  assert(Date.parse(s.start)>=last&&Date.parse(s.end)>=Date.parse(s.start),s.id+' chronological order')
  if(!s.issues.length){
   try{evidence(s,i,steps,folder)}catch(e){omissions.push(s.id);console.error(name,s.id,e.message.slice(0,170))}
  }
  if(mode==='observed'){
   for(const obs of s.samples??[]){
    const at=Date.parse(obs.at)
    assert(at>=last&&at>=Date.parse(s.start)&&at<=Date.parse(s.end))
    maxGap=Math.max(maxGap,at-last)
    last=at
   }
  }
  maxGap=Math.max(maxGap,Date.parse(s.end)-last)
  last=Date.parse(s.end)
 }
 const ms=log.end?Date.parse(log.end)-Date.parse(log.start):log.elapsedMs
 assert(ms>=0&&Number.isFinite(log.elapsedMs))
 const timed=mode==='observed'&&!!log.end&&Math.min(ms,log.elapsedMs)>=7200000&&
  steps.every(s=>s.samples?.length>0)&&maxGap<30000
 const pass=steps.length===90&&log.passed===90&&!!log.end&&status[0].success&&!!status[0].finished&&
  !log.error&&!omissions.length&&(mode==='fast'||timed)
 return {name,log,steps,meta,env,mode,status:status[0],pass,timed,maxGap,samples,ms,omissions,folder}
}

// A single successful diagnostic, including QA27_LOOPS, cannot satisfy either
// final run. Validate the raw evidence again, not a previous report or a flag.
export function finalStability(names,product=productOnDisk()){
 assert(names.length===2&&names.every(Boolean)&&names[0]!==names[1],
  'Need separate complete fast and observed stability runs on the target product')
 return names.map((name,i)=>{
  const run=readRun(name,i?'observed':'fast')
  const {meta,status,log,steps}=run
  assert.equal(meta.product,product,name+' differs from the product on disk')
  assert(meta.productStable===true&&meta.end&&run.pass,name+' incomplete or changed during capture')
  assert(Date.parse(meta.start)<=Date.parse(status.started)&&Date.parse(status.started)<=Date.parse(log.start)&&
   Date.parse(steps.at(-1).end)<=Date.parse(log.end)&&Date.parse(log.end)<=Date.parse(status.finished)&&
   Date.parse(status.finished)<=Date.parse(meta.end),name+' stability times outside run')
  assert.deepEqual(log.mutations.map(m=>[m.stored.total,m.stored.rows,m.stored.shared]),
   [[78000,[78000],0],[80000,[2000,78000],0]],name+' controlled writes missing')
  if(i){
   // The monitor samples roughly every 10 s after each action. Never count
   // screenshots, step boundaries, optional probes or cleanup as samples.
   let previous=Date.parse(log.start),gap=0
   for(const step of steps){
    for(const sample of step.samples){
     const at=Date.parse(sample.at)
     assert(at>previous&&sample.path===step.stable.path&&sample.centers>0&&
      sample.overflow===0&&sample.covered.length===0,name+' invalid observation at '+step.id)
     gap=Math.max(gap,at-previous)
     previous=at
    }
   }
   const last=Date.parse(steps.at(-1).end)
   run.maxGap=Math.max(gap,last-previous)
   assert(last-Date.parse(log.start)>=7200000&&run.maxGap<30000,
    name+' missing two hours of monitored steps or gap of at least 30 s')
  }
  return run
 })
}

if(import.meta.main??(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))){
const src=sourceRounds()
const args=process.argv.slice(2).filter(arg=>arg!=='--final')
assert(args.length===1||args.length===2,'Usage: node scripts/qa27/stability-log.mjs FAST_RUN [OBSERVED_RUN] [--final]')
const runs=process.argv.includes('--final')?finalStability(args):args.map((arg,i)=>readRun(arg,i?'observed':'fast'))
const sourceCols=['mã','khung_px','tác_vụ','giờ_gốc','kết_quả_gốc','tâm_gốc','che_gốc','ghi_chú_gốc']
const cols=['lượt','trạng_thái','bắt_đầu_utc','kết_thúc_utc','thao_tác_ms','tổng_ms','tâm','che_bởi_nút','chặn_khác',
 'cắt','tâm_lúc_chuyển','che_lúc_chuyển','mẫu_duy_trì','vị_trí_bài','lệch_px','tâm_x','tâm_y','tiêu_điểm','bấm_được','đối_chiếu','ảnh']
const csv=[[...sourceCols,...runs.flatMap((_,i)=>cols.map(k=>(i?'duy_trì_':'nhanh_')+k))]]
function extract(run,i){
 const row=run.steps[i]
 if(!row)return [run.name,'Chưa đo',...Array(cols.length-2).fill('')]
 const {stable,transition,anchor,compare,evening}=row
 const focus=anchor??compare??evening
 const state=row.issues.length?'Trượt':run.omissions.includes(row.id)?'Thiếu chứng cứ':'Đạt'
 return [run.name,state,row.start,row.end,row.actionMs,row.elapsedMs,stable?.centers,stable?.covered.length,
  stable?.blocked.length,stable?.clipped.length,transition?.centers,transition?.covered.length,row.samples?.length,
  row.pos,row.drift,focus?.x,focus?.y,focus?.focus,focus?.hit,notes(row,i),output(run.name)+row.id+'.png']
}
const quote=s=>'"'+String(s??'').replaceAll('"','""').replace(/[\r\n]+/g,' ')+'"'
const covered=ids.filter(id=>Number(src[id].covered)>0).length
const oldMeasured=ids.filter(id=>src[id].covered!=='—').length
const md=['# Nhật ký độ ổn định R01–R90','',
 'Đối chiếu [nguồn lịch sử](sources.json) với [90 dòng kết quả](STABILITY.csv). Mười vòng trong chuyến và năm vòng từ Cộng đồng, mỗi vòng sáu bước. Giờ gốc giữ theo tài liệu, thời gian mới trong CSV dùng UTC. Các mẫu duy trì là quan sát bổ sung, không cộng vào số thao tác.',
 '',
 'Trong nguồn cũ, '+covered+'/'+oldMeasured+' lượt quét có tâm bị che. R01 và R02 chưa quét. Bộ đo mới loại tâm ngoài vùng cắt và nhận biểu tượng con hợp lệ. Vì quy tắc đếm khác nhau, các số dưới đây không cho biết tỷ lệ cải thiện.',
 '']
for(const [k,run] of runs.entries()){
 const {name,log,steps,meta,env,status,mode}=run
 const path=output(name)
 const scans=steps.filter(s=>s.stable),moving=steps.filter(s=>s.transition)
 const samples=steps.flatMap(s=>s.samples??[])
 const cuts=scans.flatMap(s=>s.stable.clipped)
 const outside=cuts.filter(c=>c.outside===true).length
 const partial=cuts.filter(c=>c.outside===false)
 const unclassified=cuts.length-outside-partial.length
 const reports=steps.filter(s=>s.report?.valid)
 const returns=steps.filter(s=>s.drift!==undefined)
 const maxDrift=returns.length?vi(Math.max(...returns.map(r=>Math.abs(r.drift))))+' px':'chưa đo'
 const variants=steps.filter(s=>s.picker&&s.picker!==src[s.id].memo)
 const conclusion=run.pass?'Đủ bằng chứng cho lượt này':'Chưa đủ bằng chứng hoặc có bước trượt'
 md.push('## '+(k?'Lượt duy trì':'Lượt nhanh')+' · '+name,'',
  '- '+conclusion+'. Đã ghi '+steps.length+'/90 bước, bộ chạy báo đạt '+log.passed+', trượt '+log.failures.length+'. Mã trượt '+(log.failures.join(', ')||'không có')+'. Mã thiếu chứng cứ '+(run.omissions.join(', ')||'không có')+'.',
  '- '+localTime(log.start)+' → '+(log.end?localTime(log.end):'đang chạy')+' giờ Việt Nam. Thời lượng thực '+vi(log.elapsedMs/1000)+' giây. '+(mode==='fast'?'Lượt nhanh không chứng minh độ bền hai giờ.':'Có '+run.samples+' lần quan sát, khoảng cách lớn nhất '+vi(run.maxGap/1000)+' giây. '+(run.timed?'Đủ hai giờ theo cả mốc UTC và bộ đếm thời lượng.':'Chưa xác nhận hai giờ có quan sát liên tục.')),
  '- Edge '+env.edge+', Node '+env.node+', trình giả lập cục bộ, dữ liệu thử, đồng hồ lịch '+log.clock+'. Đầu nhánh '+meta.head+'. Mã nguồn sản phẩm khi bắt đầu '+meta.product+'. '+(meta.productStable===true?'Mã sản phẩm ổn định tới cuối lượt.':meta.productStable===false?'Mã sản phẩm thay đổi trong đợt chạy.':'Thiếu xác nhận mã sản phẩm ở cuối đợt chạy.'),
  '- [Dữ liệu từng bước]('+path+'stability.json), [thông số]('+path+'environment.json), [nhật ký cả đợt]('+path+'run.json). Số yêu cầu ra ngoài bị chặn '+(status.stats?.attemptedExternal??'chưa đo')+'. Kết quả ở đây chỉ xét phần stability.',
  '- Đối chiếu hai phiên ở '+steps.filter(s=>s.sessions).length+' bước. Tải CSV hợp lệ '+reports.length+'/10 lần, gồm '+reports.filter(s=>amount(s,'csv')===78000).length+' tệp 78.000 ₫ và '+reports.filter(s=>amount(s,'csv')===80000).length+' tệp 80.000 ₫. Đóng hoạt động và trả đúng tiêu điểm 19:00 ở '+steps.filter(s=>s.evening?.focus&&s.evening.hit).length+'/10 lần.',
  '- Đã đối chiếu thứ tự 24 mã và nút khi quay lại ở '+returns.length+'/10 bước, độ lệch tuyệt đối lớn nhất '+maxDrift+'. '+(variants.length?'Số điểm từ bài được xếp hạng khác mẫu cũ ở '+variants.map(s=>s.id+' ('+src[s.id].memo.split('·').at(-1).trim()+' → '+s.picker.split('·').at(-1).trim()+')').join(', ')+'. Bộ chạy đối chiếu theo đúng bài đã chọn.':''),
  '- Ở trạng thái ổn định có '+total(scans,s=>s.stable.centers)+' tâm được xét. Có '+scans.filter(s=>s.stable.covered.length).length+'/'+scans.length+' bước bị điều khiển khác che. Có '+total(scans,s=>s.stable.blocked.length)+' tâm bị lớp khác chặn ('+references(scans,s=>s.stable.blocked.length)+').',
  '- Ghi nhận '+cuts.length+' lượt vùng nút bị cắt trong '+scans.filter(s=>s.stable.clipped.length).length+' bước. Loại '+outside+' tâm ngoài phần nhìn thấy khỏi phép đo chạm. Còn '+partial.length+' lượt bị cắt ở mép nhưng tâm vẫn hiện, trong đó '+partial.filter(c=>c.inside).length+' lượt trúng đúng nút tại tâm.'+(unclassified?' Có '+unclassified+' lượt thiếu dữ liệu phân loại.':'')+' Cùng một nút có thể xuất hiện nhiều lần. Chạm trúng tâm chưa xác nhận toàn bộ mép nút dễ bấm.',
  '- Trong '+moving.length+' mẫu khi chuyển, '+total(moving,s=>s.transition.covered.length)+' tâm bị điều khiển khác che ở '+moving.filter(s=>s.transition.covered.length).length+' bước ('+references(moving,s=>s.transition.covered.length)+'). Cần kiểm riêng khả năng chạm nhầm. Bộ chạy không dùng số này làm điều kiện đạt của từng bước.',
  '')
 if(mode==='observed'){
  const measured=samples.filter(s=>Array.isArray(s.blocked)&&Array.isArray(s.clipped))
  const active=steps.filter(s=>Number.isFinite(s.actionMs))
  md.push('Thời gian thao tác và kiểm tra ban đầu ở '+active.length+'/'+steps.length+' bước có số đo cộng được '+vi(total(active,s=>s.actionMs)/1000)+' giây. Phần còn lại gồm quan sát theo nhịp, chuẩn bị từng vòng, chụp ảnh và thu dọn. Mục tiêu hai giờ áp dụng cho cả ma trận với các phiên trình duyệt riêng theo khung, có một phiên đối chiếu xuyên suốt mười vòng đầu. Các lần lấy mẫu định kỳ không phải thao tác của khách hàng.','',
   'Có '+measured.length+'/'+samples.length+' mẫu duy trì đủ thông tin về lớp chặn và vùng cắt.'+
   (measured.length?' Trong đó '+measured.filter(s=>s.blocked.length).length+' mẫu có tâm bị lớp khác chặn và '+measured.filter(s=>s.clipped.length).length+' mẫu có vùng bị cắt. Một điều khiển có thể xuất hiện trong nhiều mẫu.':''),'')
 }
}
if(runs.length===1)md.push('**Phiên hai giờ chưa đo trong báo cáo này.** Chạy lại bằng QA27_CASES=stability và QA27_SOAK=1, bỏ QA27_LOOPS. Xuất lại nhật ký từ src bằng lệnh dưới. Thay TEN_LUOT_DUY_TRI bằng tên thư mục bằng chứng thực tế.','','    node scripts/qa27/stability-log.mjs '+args[0]+' TEN_LUOT_DUY_TRI','')
else if(runs[0].meta.product!==runs[1].meta.product)md.push('**Hai lượt dùng mã sản phẩm khác nhau.** Cần chạy lại trên cùng bản đích để nghiệm thu chung.','')
md.push('## Đối chiếu từng bước','','Mỗi ô kết quả mới liên kết tới ảnh chụp. Cặp số là số tâm được xét và số tâm bị điều khiển khác che khi ổn định. Chi tiết vùng cắt, thời gian, vị trí và kết quả trong [CSV](STABILITY.csv).','',
 '| Mã | Khung | Tác vụ | Nguồn cũ | '+runs.map(r=>r.name).join(' | ')+' |',
 '|---|---|---|---|'+runs.map(()=>'---|').join(''))
for(const [i,id] of ids.entries()){
 const s=src[id]
 const line=[id,s.screen,s.task,s.time,s.result,s.targets,s.covered,s.memo]
 const table=[id,s.screen,s.task,s.result+' · '+s.targets+'/'+s.covered]
 for(const run of runs){
  const cells=extract(run,i)
  assert.equal(cells.length,cols.length)
  line.push(...cells)
  const r=run.steps[i]
  const label=r&&existsSync(join(run.folder,id+'.png'))?'['+cells[1]+']('+output(run.name)+id+'.png)':cells[1]
  table.push(label+(r?.stable?' · '+r.stable.centers+'/'+r.stable.covered.length:'')+(r?' · '+notes(r,i).replaceAll('|','/').slice(0,115):''))
 }
 csv.push(line)
 md.push('| '+table.join(' | ')+' |')
}
assert.equal(csv.length,91)
assert(csv.every(row=>row.length===csv[0].length))
writeFileSync(join(docs,'STABILITY.csv'),'\uFEFF'+csv.map(row=>row.map(quote).join(',')).join('\n')+'\n')
writeFileSync(join(docs,'STABILITY.md'),md.join('\n')+'\n')
for(const r of runs)console.log(r.name,r.mode,r.steps.length,'steps',r.log.passed,'passed',r.samples,'samples',r.log.elapsedMs,'ms',r.pass?'verified':'incomplete')
if(runs.some(r=>!r.pass)||runs.length>1&&!same(runs[0].meta.product,runs[1].meta.product))process.exitCode=1
}
