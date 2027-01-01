// Append after steady-report.mjs. Accept paired observations only.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {productOnDisk} from './stability-log.mjs'
const root='../docs/qa27/'
const read=path=>JSON.parse(readFileSync(path+'.json','utf8'))
const manifest=read(root+'runs')
const run=manifest.index.findLast(r=>r.current&&!r.failed.length&&r.passed.includes('queryCost'))
assert(run&&run.product===productOnDisk()&&!manifest.pendingExtra.includes('queryCost'))
const folder='../output/QA27/'+run.run+'/'
const capture=read(folder+'query-cost')
assert(capture.complete&&capture.run===run.run&&capture.terms.length===6)
assert(capture.ref===read(folder+'run').head)
const rows=capture.samples
const sampleCount=2*2*3*2*capture.terms.length
assert.equal(rows.length,sampleCount)
assert.equal(new Set(rows.map(s=>JSON.stringify([s.width,s.session,s.cycle,s.term,s.version]))).size,sampleCount)
for(const r of rows){
 const valid=capture.terms.find(([term])=>term===r.term)[1]
 const found=valid.filter(id=>r.urls.includes(id))
 assert.equal(r.found,found.length)
 assert.equal(r.complete,valid.length===found.length)
 assert.equal(r.falseEmpty,found.length===0)
 assert.equal(r.top,valid.includes(r.urls[0]))
 assert(r.inputSeen&&!r.externalBlocked&&!r.browserErrors)
 if(r.version==='current')assert(r.complete)
 for(const field of ['readUnits','writeUnits']){
  assert.equal(r[field],r.requests.reduce((n,q)=>n+q[field],0))
 }
}
const heading='## Chi phí của sáu truy vấn tìm địa điểm'
const location=root+'COST.md'
const before=readFileSync(location,'utf8').split(heading)[0].trimEnd()
const lines=[heading,'',
 '[Dữ liệu từng truy vấn](../../output/QA27/'+run.run+'/query-cost.json) và [phép đo](../../src/scripts/qa27/query-cost.mjs) đối chiếu Git '+capture.ref.slice(0,8)+' với bản tại máy. Edge đăng nhập riêng, cùng dữ liệu, không bật học hành vi. Mỗi khổ và phiên bản có ba phiên. Mỗi phiên nhập sáu câu, sau đó lặp lại trong cùng tab. Đổi thứ tự hai bản giữa các phiên. Trình duyệt tắt bộ nhớ đệm HTTP ở cả hai lượt.','',
 'Đích chuẩn là bốn quán cà phê Đà Lạt hoặc ba quán bún bò Huế. Tính cả nơi chưa rõ giá trong số địa điểm tìm được. Vị trí đầu xét trên các liên kết địa điểm trong vùng nội dung, loại liên kết lặp. Một lượt rỗng sai nếu không tìm được bất kỳ mã chuẩn nào. Kiểm riêng giá bằng [biên 100.000 đồng](../../output/QA27/R56-query-1/boundary.json).','',
 'Thời gian từ sự kiện nhập đến khi có ít nhất một liên kết đúng ở hai khung liên tiếp. Loại mẫu đã có đích trên trang trước khi nhập hoặc không quan sát được đích. Với mẫu còn lại dùng trung vị và p95 theo thứ hạng gần nhất, kèm cỡ mẫu. Mẫu nhỏ chỉ có tính mô tả. Lượt đọc, ghi và dung lượng API tính đến khi không còn yêu cầu ngắn trong ít nhất 850 ms sau mốc 600 ms. Không gồm lần mở trang hay đăng nhập, bộ nghe, phí chỉ mục hoặc CDN.','',
 '| Khổ | Lượt | Bản | Đủ tập /18 | Đúng đầu /18 | Rỗng sai /18 | Có giờ đo | p50 / p95 ms | Đọc TB | Ghi TB | KB API TB |',
 '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|']
const avg=(s,key,scale=1)=>(s.reduce((n,r)=>n+r[key],0)/s.length/scale).toLocaleString('vi-VN',{maximumFractionDigits:2})
const durations=s=>s.map(r=>r.firstMs).filter(Number.isFinite).sort((a,b)=>a-b)
const pcts=s=>s.length?[.5,.95].map(q=>s[Math.ceil(s.length*q)-1]).join(' / '):'—'
const counts=s=>['complete','top','falseEmpty'].map(k=>s.filter(r=>r[k]).length)
const pair=[['base','Git'],['current','Mới']]
for(const width of [390,1536])for(const cycle of [0,1])for(const [version,name] of pair){
 const s=rows.filter(r=>r.width===width&&r.cycle===cycle&&r.version===version)
 assert.equal(s.length,18)
 const t=durations(s)
 lines.push('| '+[width,cycle?'Lặp':'Đầu',name,...counts(s),t.length,pcts(t),avg(s,'readUnits'),avg(s,'writeUnits'),avg(s,'bytes',1000)].join(' | ')+' |')
}
lines.push('','### Chi tiết câu tìm','',
 '| Câu | Bản | Đủ tập /12 | Đúng đầu /12 | Rỗng sai /12 | Có giờ đo | p50 / p95 ms | Đọc TB | Gọi API TB |',
 '|---|---|---:|---:|---:|---:|---:|---:|---:|')
for(const [term] of capture.terms)for(const [version,name] of pair){
 const s=rows.filter(r=>r.term===term&&r.version===version)
 assert.equal(s.length,12)
 const t=durations(s)
 lines.push('| '+[term,name,...counts(s),t.length,pcts(t),avg(s,'readUnits'),avg(s,'api')].join(' | ')+' |')
}
// An empty result is neither a fast search nor a valid comparison for
// latency or cost per successful search. Match within the same use case.
const match=(a,b)=>a.width===b.width&&a.session===b.session&&a.cycle===b.cycle&&a.term===b.term
const paired=rows.filter(r=>r.version==='base').map(a=>{
 const b=rows.find(r=>r.version==='current'&&match(a,r))
 assert(b)
 return [a,b]
})
const foundBoth=paired.filter(group=>group.every(r=>r.complete&&r.top))
const timed=foundBoth.filter(group=>group.every(r=>Number.isFinite(r.firstMs)))
const measure=(groups,f)=>groups.length?pair.map((_,i)=>f(groups.map(g=>g[i]))).join(' → '):'—'
const costs=groups=>measure(groups,s=>avg(s,'readUnits'))
const latency=groups=>measure(groups,s=>pcts(durations(s)))
lines.push('','### So khi hai bản cùng tìm đúng','',
 'Trong '+paired.length+' cặp cùng câu, kích thước, phiên và lượt, có '+foundBoth.length+' cặp tìm đủ tập và có đích phù hợp ở vị trí đầu trên cả hai bản. Trung bình số đọc trong nhóm này là '+costs(foundBoth)+'. Có '+timed.length+' cặp đo được cả hai thời gian. p50 / p95 trong nhóm đó là '+latency(timed)+' ms. Đo tới liên kết đúng đầu tiên, các yêu cầu khác có thể còn đang xử lý.',
 'Ở '+(paired.length-foundBoth.length)+' cặp còn lại, kết quả khác nhau. Không tính các câu trả thiếu hoặc rỗng là tác vụ thành công khi so độ trễ. Chênh lệch số đọc ở nhóm này có thể xuất phát từ chính việc nay hiện thêm kết quả, gồm cả trạng thái đã lưu.',
 '','| Khổ | Lượt | Số cặp tìm đúng cả hai | Đọc TB Git → mới | Số cặp có giờ đo | p50 / p95 ms Git → mới |',
 '|---|---|---:|---:|---:|---:|')
for(const width of [390,1536])for(const cycle of [0,1]){
 const selected=([a])=>a.width===width&&a.cycle===cycle
 const results=foundBoth.filter(selected),clocks=timed.filter(selected)
 lines.push('| '+[width,cycle?'Lặp':'Đầu',results.length,costs(results),clocks.length,latency(clocks)].join(' | ')+' |')
}
console.log('Paired',foundBoth.length,costs(foundBoth),timed.length,latency(timed))
for(const [version,name] of pair){
 const s=rows.filter(r=>r.version===version)
 console.log(name,s.length,counts(s),durations(s).length,pcts(durations(s)),avg(s,'readUnits'))
}
writeFileSync(location,before+'\n\n'+lines.join('\n')+'\n')
