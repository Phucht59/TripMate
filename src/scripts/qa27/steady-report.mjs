// After cost-report.mjs. Add a separately reproducible, paired API window.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {productOnDisk} from './stability-log.mjs'
const label=process.argv[2]??'R56-browse-1'
assert.match(label,/^[\w-]+$/)
const path='../../output/QA27/'+label+'/'
const read=file=>JSON.parse(readFileSync('../output/QA27/'+label+'/'+file+'.json','utf8'))
const d=read('steady'),run=read('run')
assert(run.end&&run.productStable&&run.product===productOnDisk())
assert(run.results.some(r=>r.success&&r.name==='steady'))
assert(d.complete&&d.restored&&d.samples.length===48&&d.comparisons.length===24)
assert(d.samples.every(row=>row.complete&&row.quiet.externalBlocked===0))
const heading='## Đo lại tới khi hết yêu cầu ngắn'
const location='../docs/qa27/COST.md'
const prefix=readFileSync(location,'utf8').split(heading)[0].trimEnd()
const lines=[heading,'',
 'Đối chiếu mã Git '+d.ref.slice(0,8)+' với bản đích bằng [48 lượt mở theo cặp]('+path+'steady.json). Mỗi nhóm 6 cặp từ 3 phiên, mỗi phiên có lần mở thứ nhất và thứ hai. Đảo thứ tự hai phiên bản và thứ tự trang. Cùng 24 bài thử và cùng một dấu lưu Đà Lạt. Tắt học theo hành vi. Cả hai bản đều đọc tệp ứng dụng trên máy qua trình duyệt không dùng bộ nhớ đệm HTTP. Không gộp các mẫu này với phép đo 84 lượt ở trên.','',
 'Mốc sớm là khi nhận được thẻ đầu hoặc liên kết Đà Lạt qua hai khung. Mốc cuối phải qua 2 giây và thêm ít nhất 850 ms yên sau phản hồi hữu hạn cuối. Loại luồng nghe kéo dài khỏi điều kiện chờ. Số dưới đây là trung bình đơn vị đọc ước tính qua API trên mỗi lần mở, số dương ở cột chênh là tăng.','',
 '| Trang và độ rộng | Cùng tập đích / thứ tự | Sớm cũ → mới | 2 giây cũ → mới | Cuối cũ → mới | Chênh cuối trung bình [min, max] |',
 '|---|---:|---:|---:|---:|---:|']
const avg=ns=>ns.reduce((n,x)=>n+x,0)/ns.length
const fmt=n=>Number(n.toFixed(2)).toLocaleString('vi-VN')
const span=ns=>fmt(avg(ns))+' ['+fmt(Math.min(...ns))+', '+fmt(Math.max(...ns))+']'
const details=[],distributions=[]
const summary=rows=>{
 const values=rows.map(row=>row.quiet.readUnits).sort((x,y)=>x-y)
 assert.equal(values.length,6)
 return fmt((values[2]+values[3])/2)+' ['+fmt(values[0])+', '+fmt(values.at(-1))+']'
}
for(const width of [390,1536])for(const name of ['feed','saved']){
 const title=(name==='feed'?'Cộng đồng':'Đã lưu')+' '+width
 const choose=r=>r.width===width&&r.name===name
 const rows=d.samples.filter(choose),pairs=d.comparisons.filter(choose)
 assert.equal(pairs.length,6)
 const changes=pairs.map(pair=>pair.quiet.readUnits)
 const comparison=[-1,0,1].map(sign=>changes.filter(delta=>Math.sign(delta)===sign).length)
 distributions.push('| '+[title,...['base','current'].map(v=>summary(rows.filter(s=>s.version===v))),
   comparison.join(' / '),rows.filter(row=>row.after2s!==0).length+' / '+rows.length].join(' | ')+' |')
 const byVersion=f=>['base','current'].map(v=>fmt(avg(rows.filter(s=>s.version===v).map(f))))
 const pair=phase=>byVersion(s=>s[phase].readUnits).join(' → ')
 const counts=['sameTargets','sameOrder'].map(k=>pairs.filter(p=>p[k]).length)
 const line=[title,counts.join(' / '),pair('early'),pair('at2s'),pair('quiet'),span(pairs.map(p=>p.quiet.readUnits))]
 lines.push('| '+line.join(' | ')+' |')
 console.log(line.join(' · '))
 for(const route of [...new Set(rows.flatMap(s=>s.requests.map(r=>r.path)))].sort()){
  const [base,now]=byVersion(s=>s.requests.filter(r=>r.path===route).reduce((n,r)=>n+r.readUnits,0))
  if(base!==now)details.push('| '+title+' | `'+route+'` | '+base+' | '+now+' |')
 }
}
lines.push('','Với Đã lưu, tập đích chỉ so liên kết Đà Lạt. Với bảng tin, so các ID xuất hiện khi đo xong. Khác thứ tự hoặc tập bài có thể đổi chi phí theo nội dung. Đo riêng lệnh đọc khi đã đăng nhập, không tính đăng nhập, khởi tạo, dọn dữ liệu, chỉ mục, CDN hay lưu lượng tới bộ nghe ở máy khách. Mốc 2 giây không phải phép đo tốc độ ảnh.','')
if(d.reconciled){
 lines.push('Tổng theo từng yêu cầu khớp bộ đếm độc lập trong cả 48 lần mở. Dưới đây chỉ liệt kê đường dẫn thay đổi trung bình theo từng nhóm sau khi làm tròn.','')
 if(details.length)lines.push('| Trang | Đường dẫn | Cũ | Mới |','|---|---|---:|---:|',...details)
 else lines.push('Không có đường dẫn thay đổi trên các mẫu đo.')
}else lines.push('Có đơn vị chưa quy được cho đường dẫn cụ thể nên chỉ so tổng.')
lines.push('','### Độ phân tán khi kết thúc mỗi lần mở','',
 '| Trang | Trung vị cũ [min, max] | Trung vị mới [min, max] | Số cặp giảm / bằng / tăng | Lần còn đọc sau hai giây |',
 '|---|---:|---:|---:|---:|',...distributions,'',
 'Cột cuối gộp cả hai bản trong 12 lần mở mỗi hàng. Các lần thuộc cùng phiên có liên quan với nhau. Số liệu chỉ mô tả màn vừa mở, chưa tính đến thao tác cuộn và người bật học theo hành vi.')
if(label==='R56-browse-1'){
 lines.push('','Trong [lượt trước khi sửa phòng chat](../../output/QA27/R45-browse/steady.json), Cộng đồng 390 px từng giảm khoảng 13% do số lần gọi cẩm nang khác nhau. Ở lượt này, cả hai bản đều không đọc cẩm nang trên 390 px. Chênh lệch còn 0,17 lượt. Trên 1.536 px, hai bản cùng đọc 70 ở cả sáu cặp dù tại mốc sớm bản mới đã đọc nhiều hơn.',
  'Trung vị Đã lưu là 25 ở cả hai khổ và cả hai bản. Trong đúng một lần mở ở bản cũ 390 px và một lần ở bản mới 1.536 px, yêu cầu ảnh cần 14 đơn vị thay vì 7. Đó là nguồn gốc chênh lệch 1,17 ở trung bình mỗi khổ. Chưa đủ mẫu để quy chênh lệch cho thay đổi mã hay công bố tiết kiệm 50% trên Đã lưu.')
}
writeFileSync(location,prefix+'\n\n'+lines.join('\n')+'\n')
