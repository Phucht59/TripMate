// node scripts/qa27/cost-report.mjs [SPEED_RUN] [PRESSURE_RUN] [--dry-run]
// Only read local JSON. Reject absent rows and failed target modules before writing.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const args=process.argv.slice(2)
const dry=args.includes('--dry-run')
const names=args.filter(a=>a!=='--dry-run')
assert(names.length<=2&&names.every(n=>/^[a-zA-Z0-9][\w-]*$/.test(n)))
const [speed='R54-speed',pressure='R54-join']=names
const original='initial-B14'
assert(dry||speed!==original,'Comparing the baseline to itself is only supported for a dry run')
const variants=['R14-anchors','R15-batch',pressure]
const widths=[390,1536]
const tasks={feed:'Cộng đồng',explore:'Khám phá',saved:'Đã lưu',inbox:'Tin nhắn',idea:'Ý tưởng',planner:'Lịch trình',today:'Hôm nay'}
const number=(v,digits=1)=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:digits}):'chưa đo'
const sum=values=>values.reduce((a,b)=>a+b,0)
const mean=values=>sum(values)/values.length
const sorted=values=>values.slice().sort((a,b)=>a-b)
function median(values){
 const a=sorted(values),i=Math.floor(a.length/2)
 return a.length%2?a[i]:mean([a[i-1],a[i]])
}
const p95=values=>sorted(values)[Math.ceil(values.length*.95)-1]
function span(values){
 if(!values.length)return '—'
 const lo=Math.min(...values),hi=Math.max(...values)
 return number(median(values))+(lo===hi?'':' ('+number(lo)+'–'+number(hi)+')')
}
const percent=(a,b)=>a===0?(b===0?'0%':'—'):(b>a?'+':'')+number((b-a)*100/a)+'%'
const stats=(rows,key)=>span(rows.map(r=>r[key]))
const medianOf=(rows,key)=>median(rows.map(r=>r[key]))
const total=(rows,key)=>sum(rows.map(r=>r[key]))
const read=(dir,file)=>JSON.parse(readFileSync(join(root,'output','QA27',dir,file+'.json'),'utf8'))
const link=(dir,file,label=file)=>'['+label+'](../../output/QA27/'+dir+'/'+file+'.json)'
const allRuns=[...new Set([original,speed,...variants])]
const meta=Object.fromEntries(allRuns.map(id=>{
 const run=read(id,'run'),env=read(id,'environment')
 assert.equal(run.run,id)
 assert.equal(env.run,id)
 assert.equal(env.project,'demo-tripmate-foundation')
 assert.equal(env.suite,'qa27')
 return [id,{run,env}]
}))
function moduleResult(id,key){
 const rows=meta[id].run.results.filter(r=>r.name===key)
 assert.equal(rows.length,1,id+' '+key)
 return rows[0]
}
function expectSuccess(id,key){
 const row=moduleResult(id,key)
 assert(row.finished&&row.success,id+' '+key+' not confirmed')
}
function counts(rows,keys){
 for(const row of rows)for(const key of keys)assert(Number.isFinite(row[key])&&row[key]>=0,'Invalid '+key)
}
function loadBenchmark(id){
 expectSuccess(id,'baseline')
 const {samples,control}=read(id,'benchmark')
 assert.equal(control,false)
 const expenses=read(id,'expenses'),grid=read(id,'grid')
 assert.equal(samples.length,84)
 assert.equal(expenses.length,6)
 assert.equal(grid.length,2)
 counts(samples,['ms','api','readUnits','writeUnits','apiBodyBytes','imageBodyBytes','failedSizes','externalBlocked'])
 counts(expenses,['ms','api','readUnits','writeUnits','bodyBytes','attemptedExternal'])
 for(const width of widths){
  assert.equal(grid.filter(g=>g.metrics.width===width).length,1)
  for(const name of Object.keys(tasks))for(const cycle of [0,1]){
   const cohort=samples.filter(s=>s.width===width&&s.name===name&&s.cycle===cycle)
   assert.deepEqual(sorted(cohort.map(x=>x.session)),[0,1,2],id+' '+name+' '+width+' '+cycle)
  }
 }
 for(const [i,row] of expenses.entries()){
  assert.equal(row.index,i)
  assert.equal(row.mode,['cold','warm','warm','cold','cold','warm'][i])
  assert.deepEqual(row.paid,[{originalAmount:57000+i*1000,currency:'VND',category:'Ăn uống',visibility:'private'}])
  assert(row.events.every(e=>e[2]>=200&&e[2]<300))
 }
 return {samples,expenses,grid}
}
function loadMarkers(id){
 const {ui,probes,scopes}=read(id,'markers')
 const legacy=id===variants[0]
 if(!legacy){expectSuccess(id,'markers');assert.equal(scopes,true)}
 assert.deepEqual(ui.map(r=>r.width),widths)
 assert.deepEqual(probes.map(r=>r.hits),[0,3,30])
 for(const {windows} of ui){
  assert.equal(windows.length,3)
  counts(windows,['units','cards'])
  for(const w of windows)assert(w.events.length>0&&w.events.every(e=>e.single===1||e.batch>0))
 }
 for(const p of probes){
  assert.equal(p.separate.length,6)
  assert.equal(p.batch.length,legacy?0:6)
  if(legacy)assert.equal(p.missing,true)
  counts([...p.separate,...p.batch],['reads','ms'])
 }
 return {ui,probes}
}

const before=loadBenchmark(original),after=loadBenchmark(speed)
const batches=Object.fromEntries(variants.map(id=>[id,loadMarkers(id)]))
expectSuccess(pressure,'pressure')
const load=read(pressure,'pressure')
assert.deepEqual(load.stages.map(s=>s.concurrency),[1,3,1])
assert.equal(load.errors,0)
assert(Number.isFinite(load.elapsed))
counts(load.stages,['completed','highWater','readUnits','writeUnits','eventLoopP95ms'])
for(const stage of load.stages){
 assert.equal(stage.completed,24*stage.concurrency)
 assert.equal(stage.pending,0)
 for(const key of ['write','check','search']){
  const values=stage.samples[key]
  assert.equal(values.length,8*stage.concurrency)
  assert(values.every(ms=>Number.isFinite(ms)&&ms>=0))
  assert.equal(p95(values),stage.latency[key].p95)
 }
}

const lines=[]
const out=(...rows)=>lines.push(...rows)
const row=(...values)=>out('| '+values.join(' | ')+' |')
function heading(...titles){row(...titles);row(...titles.map(()=>'---'))}
const pair=(a,b)=>a+' → '+b
const pairs=(a,b,k)=>pair(stats(a,k),stats(b,k))
const labels=['Lạnh','Ấm']
const entries=[]
for(const width of widths)for(const [key,task] of Object.entries(tasks))for(const [cycle,mode] of labels.entries()){
 const group=d=>d.samples.filter(r=>r.width===width&&r.name===key&&r.cycle===cycle)
 const a=group(before),b=group(after)
 entries.push({task,width,mode,a,b,ms:medianOf(b,'ms')-medianOf(a,'ms'),reads:medianOf(b,'readUnits')-medianOf(a,'readUnits')})
}
const extremes=key=>entries.slice().sort((a,b)=>b[key]-a[key])
const summary=(entry,key)=>entry.task+' '+entry.width+' px, '+entry.mode.toLowerCase()+' ('+pair(number(medianOf(entry.a,key)),number(medianOf(entry.b,key)))+')'
const ui=(id,width)=>batches[id].ui.find(r=>r.width===width).windows
const probe=(id,hits)=>batches[id].probes.find(r=>r.hits===hits)
const low=probe(pressure,0),high=probe(pressure,30)
const cost=(rows,key)=>mean(rows.map(r=>r[key]))
const failedImages=data=>data.samples.filter(r=>r.failedSizes>0).length
const largest=extremes('ms')[0],best=extremes('ms').at(-1)
out('# B14 · Hiệu năng và chi phí trên môi trường thử','',
 'Đối chiếu '+link(original,'benchmark',original)+' → '+link(speed,'benchmark',speed)+' trên Edge giả lập hai kích thước. Dữ liệu tải đồng thời lấy từ '+link(pressure,'pressure',pressure)+'. Tất cả dùng Auth và Firestore cục bộ, dữ liệu tổng hợp và tài khoản đã đăng nhập.','',
 '## Kết quả đáng chú ý','',
 '- Với một nhóm 30 địa điểm, số đọc trung vị từ gọi riêng sang gọi theo lô là '+pair(number(medianOf(low.separate,'reads')),number(medianOf(low.batch,'reads')))+' khi chưa lưu mục nào và '+pair(number(medianOf(high.separate,'reads')),number(medianOf(high.batch,'reads')))+' khi đã lưu cả 30. Lợi ích phụ thuộc số mục trùng.',
 '- Trong 28 tổ hợp màn hình, kích thước và chu kỳ, '+entries.filter(e=>e.reads<0).length+' tổ hợp giảm trung vị số đọc, '+entries.filter(e=>e.reads>0).length+' tổ hợp tăng và '+entries.filter(e=>e.reads===0).length+' tổ hợp giữ nguyên.',
 '- '+(largest.ms>0?'Mức tăng trung vị thời gian lớn nhất tính bằng ms ở '+summary(largest,'ms')+'. ':'Không thấy trung vị thời gian tăng. ')+(best.ms<0?'Mức giảm lớn nhất ở '+summary(best,'ms')+'. ':'')+'Mỗi tổ hợp chỉ có ba mẫu mỗi lượt. Chênh lệch nhỏ có thể do dao động của máy.',
 '- Có '+failedImages(before)+' mẫu gốc và '+failedImages(after)+' mẫu mới thiếu ít nhất một kích thước ảnh. Tổng ảnh ở các mẫu này là mức tối thiểu đã đo được.','',
 '## Mở màn hình','',
 'Mỗi lượt có 84 lần mở. Ba phiên đăng nhập mới cho từng chiều rộng, mỗi phiên mở bảy màn hình hai vòng và đảo thứ tự. Lạnh là lần đầu vào màn hình trong phiên, ấm là lần thứ hai. Bộ thử chặn kết nối ngoài nên trình duyệt tắt bộ nhớ đệm HTTP ở cả hai vòng. Ứng dụng và máy chủ có thể dùng lại trạng thái trong phiên.','',
 'Bắt đầu ở điều hướng trang, kết thúc khi thành phần mục tiêu có chiều cao và nội dung cần tìm qua hai lần kiểm liên tiếp. Đây là thời gian tới thao tác đầu tiên có thể nhận ra trên mẫu. Không suy ra thời gian giải mã ảnh đầu, LCP hoặc hoàn tất mọi yêu cầu.','',
 'Các cặp số ghi gốc → mới, mỗi vế là trung vị (nhỏ nhất–lớn nhất). Nếu các mẫu bằng nhau chỉ ghi một số. P95 dùng hạng làm tròn lên, với ba lần chính là số lớn nhất.','')
for(const width of widths){
 out('### '+width+' px','')
 heading('Màn hình','Vòng','n mỗi lượt','Thời gian ms','P95 ms','Gọi API','Đọc','Ghi')
 for(const e of entries.filter(e=>e.width===width)){
  const {a,b}=e
  row(e.task,e.mode,b.length,pairs(a,b,'ms'),pair(p95(a.map(v=>v.ms)),p95(b.map(v=>v.ms))),pairs(a,b,'api'),pairs(a,b,'readUnits'),pairs(a,b,'writeUnits'))
 }
 out('')
}
out('### Dung lượng phản hồi','',
 'Dung lượng dùng byte. API đếm phần thân phản hồi hoàn thành trước mốc chụp số liệu của máy chủ. Ảnh đếm các phản hồi ảnh thành công đã bắt đầu ở trình duyệt trong cửa sổ đo. Hai nhóm có thể trùng. Cột thiếu đếm số phản hồi không đọc được kích thước.','')
heading('Màn hình','px','Vòng','API B','Ảnh B','Thiếu','Bị chặn ngoài máy')
for(const {task,width,mode,a,b} of entries)row(task,width,mode,pairs(a,b,'apiBodyBytes'),pairs(a,b,'imageBodyBytes'),
 pair(total(a,'failedSizes'),total(b,'failedSizes')),pair(total(a,'externalBlocked'),total(b,'externalBlocked')))
out('','### Khám phá sau khi tải thêm','',
 'Mỗi cỡ có một lần mở rồi tải thêm một trang. Chỉ đo phản hồi trong /assets/catalog/. Không gộp phép đo này vào 84 lần mở. Nguồn '+link(original,'grid','gốc')+' và '+link(speed,'grid','mới')+'.','')
heading('px','Thẻ','Trùng mã','Cùng vị trí','Ảnh danh mục','Hình minh họa','Thẻ có nút đè chữ','Ảnh B','Vị trí thẻ 12 px')
for(const width of widths){
 const [a,b]=[before,after].map(d=>d.grid.find(v=>v.metrics.width===width))
 const metric=k=>pair(a.metrics[k],b.metrics[k])
 const prior=new Set(a.all.map(x=>x.id))
 const shared=b.all.filter(x=>prior.has(x.id)).length
 const aligned=b.all.filter((x,i)=>a.all[i]?.id===x.id).length
 row(width,metric('count'),shared,aligned,metric('pics'),metric('art'),metric('occluded'),pair(number(a.bytes),number(b.bytes)),metric('line12'))
}
out('','Các thẻ và thứ tự xuất hiện khác nhau giữa hai bản. Số ảnh danh mục cũng khác. Chưa thể quy chênh lệch dung lượng cho cách nén hay tốc độ tải ảnh.')
out('','## Ghi chi phí riêng ở 390 px','',
 'Từ khi nhập đến lúc hộp thoại đóng và dòng mới hiện. Mỗi lần gửi đúng một khoản 57.000–62.000 ₫ cho Ăn uống. Lạnh là lần ghi đầu khi vào biểu mẫu. Ấm có thao tác nhập thử, xóa rồi đóng và mở lại trước khi đo. Sáu lần dùng cùng sổ, số dòng tăng dần. Nguồn '+link(original,'expenses','gốc')+' và '+link(speed,'expenses','mới')+'.','')
heading('Vòng','n mỗi lượt','Thời gian ms','P95 ms','Gọi API','Đọc','Ghi','API B')
for(const [index,mode] of ['cold','warm'].entries()){
 const [a,b]=[before,after].map(d=>d.expenses.filter(e=>e.mode===mode))
 row(labels[index],b.length,pairs(a,b,'ms'),pair(number(p95(a.map(v=>v.ms))),number(p95(b.map(v=>v.ms)))),
  ...['api','readUnits','writeUnits','bodyBytes'].map(k=>pairs(a,b,k)))
}
out('','## Kiểm tra trạng thái Đã lưu','',
 'Tìm “cà phê Đà Lạt” ba lần trong cùng phiên ở mỗi chiều rộng. Đếm truy vấn trạng thái ở trình duyệt và số đọc của toàn quy trình tìm kiếm. Lần đầu tách riêng, hai lần sau gộp trung vị và khoảng dao động. Chênh lệch toàn trang có thể gồm cả thay đổi khác trong Khám phá.','')
heading('Lượt','px','Thẻ mỗi lần','Gọi trạng thái từng lần','Đọc lần đầu','Đọc hai lần sau','Đổi so với R14, hai lần sau')
for(const width of widths)for(const id of variants){
 const windows=ui(id,width)
 const a=ui(variants[0],width).slice(1),b=windows.slice(1)
 row(link(id,'markers',id),width,stats(windows,'cards'),windows.map(w=>w.events.map(e=>e.batch?'lô '+e.batch:'lẻ').join(' + ')).join(' / '),
  windows[0].units,stats(b,'units'),percent(medianOf(a,'units'),medianOf(b,'units')))
}
out('','### Đối chứng 30 dấu lưu','',
 'Mỗi mẫu gọi 30 yêu cầu riêng song song hoặc một yêu cầu lô, kiểm cùng thứ tự và giá trị. Số đọc gồm cả cấp quyền cho API. R14 thiếu đường dẫn lô, phần kiểm thử đó trượt. Dấu gạch là chưa đo. Hai lượt sau còn kiểm tra tách người dùng và từ chối đầu vào sai.','')
heading('Lượt','Đã lưu / 30','n lẻ / lô','Đọc lẻ','Đọc lô','Đổi số đọc','ms lẻ','ms lô','P95 ms lẻ / lô')
for(const id of variants)for(const {hits,separate:a,batch:b} of batches[id].probes){
 row(id,hits,a.length+' / '+b.length,stats(a,'reads'),stats(b,'reads'),b.length?percent(medianOf(a,'reads'),medianOf(b,'reads')):'—',
  stats(a,'ms'),stats(b,'ms'),number(p95(a.map(r=>r.ms)))+' / '+(b.length?number(p95(b.map(r=>r.ms))):'—'))
}
out('','## Tải tăng rồi hạ','',
 'Ba đợt có lần lượt 1, 3 và 1 tài khoản giả lập hoạt động đồng thời. Mỗi tài khoản lặp tám vòng, mỗi vòng bật hoặc tắt một dấu lưu, kiểm tra sáu dấu và lấy 12 kết quả Khám phá không trùng. Gọi API trực tiếp trong tiến trình. Không có độ trễ mạng công cộng hay thời gian dựng giao diện.','',
 'Đã hoàn thành '+total(load.stages,'completed')+' thao tác trong '+number(load.elapsed/1000,3)+' giây tính cả dọn dữ liệu, '+load.errors+' lỗi. Ngưỡng dừng gồm một lỗi, một thao tác từ 2,5 giây, tổng từ 90 giây hoặc bộ nhớ heap từ 1 GiB. Số đọc và ghi lấy trước dọn dữ liệu.','')
heading('Đợt','Đồng thời tối đa','Hoàn tất','Còn chờ','Đọc','Ghi','CPU ms','Heap MiB trước → sau','P95 vòng sự kiện ms')
for(const [i,s] of load.stages.entries()){
 row(i+1,s.highWater,s.completed,s.pending,s.readUnits,s.writeUnits,number((s.cpu.user+s.cpu.system)/1000),
  s.heap.map(v=>number(v/2**20)).join(' → '),number(s.eventLoopP95ms))
}
out('')
heading('Đợt','Thao tác','n','Trung vị (khoảng) ms','P95 ms')
for(const [i,s] of load.stages.entries())for(const [key,name] of Object.entries({write:'Lưu hoặc bỏ lưu',check:'Đối chiếu 6 dấu',search:'Khám phá'})){
 const values=s.samples[key]
 row(i+1,name,values.length,span(values),number(p95(values)))
}
const rounds=total(load.stages,'completed')/3
out('','## Ước lượng theo một lần thành công','',
 'Mỗi hàng lấy tổng số đo chia số lần hoàn thành. Các màn hình được cân đều hai cỡ, hai vòng và ba phiên. Mốc hoàn thành là thấy thành phần mục tiêu, hoặc thấy đúng dòng mới khi ghi khoản chi. Đây là trung bình phục vụ dự toán.','')
heading('Tác vụ','n','Gọi API','Đọc','Ghi','API B','Ảnh B mới','Đổi số đọc')
for(const [key,task] of [...Object.entries(tasks),['expense','Ghi chi phí']]){
 const expense=key==='expense'
 const [a,b]=[before,after].map(d=>expense?d.expenses:d.samples.filter(s=>s.name===key))
 const avg=k=>pair(number(cost(a,k),2),number(cost(b,k),2))
 row(task,b.length,avg('api'),avg('readUnits'),avg('writeUnits'),avg(expense?'bodyBytes':'apiBodyBytes'),
  expense?'chưa đo':(total(b,'failedSizes')?'≥ ':'')+number(cost(b,'imageBodyBytes')),percent(cost(a,'readUnits'),cost(b,'readUnits')))
}
const reads=total(load.stages,'readUnits')/rounds,writes=total(load.stages,'writeUnits')/rounds
row('Vòng tải hỗn hợp mới',rounds,3,number(reads,2),number(writes,2),'chưa đo','chưa đo','—')
out('',
 '- Ví dụ với 1.000 vòng tải có cùng tỷ lệ bật và tắt dấu lưu, dự kiến '+number(reads*1000)+' đơn vị đọc và '+number(writes*1000)+' thao tác ghi, dựa trên '+rounds+' vòng thành công. Không ngoại suy từ ba người đồng thời sang tải công khai.',
 '- Chi phí tài liệu cho một lần thành công xấp xỉ số đọc bình quân nhân đơn giá đọc cộng số ghi bình quân nhân đơn giá ghi, với giả định mọi thao tác ghi cùng giá. Khi lập hóa đơn cần tách xóa, trừ hạn mức theo ngày và cộng chi phí chỉ mục, truyền dữ liệu thực, lưu trữ và máy chủ.',
 '- Bộ đếm máy chủ ước lượng mỗi luồng đọc tối thiểu một lượt hoặc số tài liệu được yêu cầu, tăng thêm khi nhận nhiều tài liệu hơn. Ghi đếm các mục trong lệnh commit thành công, gồm cả xóa. Không có số dòng chỉ mục quét, chi phí nghe trực tiếp ở trình duyệt, byte nén trên mạng, bộ nhớ đệm CDN hay đơn giá của dự án. Không thể xác nhận còn trong gói miễn phí.',
 '- Các đo đạc chỉ tính tới mốc đã nêu. Yêu cầu hoàn thành muộn hoặc hoạt động nền có thể lệch cửa sổ đếm. Mẫu không đủ ước lượng lỗi hiếm, tỷ lệ quay lại hoặc số lần thử lại trên kết nối yếu.','',
 '## Độ tin cậy của nguồn','')
heading('Lượt','Edge','Node','Mã sản phẩm đầu lượt','Ổn định đến cuối đợt','Mô-đun liên quan')
for(const id of allRuns){
 const {env,run}=meta[id]
 const checks=run.results.filter(s=>['baseline','markers','pressure'].includes(s.name)).map(s=>s.name+' '+(s.success?'đạt':'trượt')).join(', ')
 row(link(id,'run',id),link(id,'environment',env.edge),env.node,run.product?.slice(0,12)??'chưa ghi',
  run.productStable===true?'Có':run.productStable===false?'Có thay đổi':'chưa ghi',checks)
}
out('',
 'Đối chiếu theo từng mô-đun. Lượt có mã nguồn thay đổi chỉ cung cấp dữ liệu tham khảo. '+(meta[speed].run.product&&meta[speed].run.product===meta[pressure].run.product?'Hai lượt đích trùng mã sản phẩm khi bắt đầu.':'Chưa xác nhận hai lượt đích dùng cùng mã sản phẩm.')+' '+(allRuns.every(id=>meta[id].env.seed===meta[original].env.seed)?'Tất cả có cùng mã nguồn kịch bản tạo dữ liệu.':'Có khác biệt trong mã nguồn kịch bản tạo dữ liệu.')+' Trạng thái sau các tác vụ trước trong cùng lượt vẫn có thể khác nhau.',
 '',
 'Cách đo được ghi trong [bộ đo trang](../../src/scripts/qa96/benchmark.mjs), [ghi khoản chi](../../src/scripts/qa96/money-cost.mjs), [lưới](../../src/scripts/qa96/grid.mjs), [đọc dấu lưu](../../src/scripts/qa27/markers.mjs), [tải đồng thời](../../src/scripts/qa27/pressure.mjs) và [bộ đếm](../../src/scripts/qa96/lab.mjs).','')
const report=lines.join('\n')
assert(!/\b(?:NaN|undefined|Infinity)\b/.test(report))
if(dry)console.log(report)
else writeFileSync(join(root,'docs','qa27','COST.md'),report,'utf8')
