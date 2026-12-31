import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const [a='Time0B',b='Time1']=process.argv.slice(2)
const root=resolve('../output/QA96')
const source=(run,file)=>JSON.parse(readFileSync(root+'/'+run+'/'+file+'.json','utf8'))
const samples=[]
const row=(r,task,width,kind)=>{
 const stats={}
 for(const key of ['ms','api','readUnits','writeUnits','apiBodyBytes','imageBodyBytes','failedSizes','externalBlocked']){
  const seq=r.map(e=>key==='ms'?Math.round(e[key]):e[key]).sort((x,y)=>x-y)
  assert.equal(seq.length,3)
  assert(seq.every(Number.isFinite),key+' '+task)
  stats[key]=seq[1]+' ['+seq[0]+'–'+seq[2]+']'
 }
 return {task,width,kind,...stats}
}
for(const run of [a,b]){
 const {control,samples:values}=source(run,'benchmark')
 assert.equal(control,run===a)
 assert.equal(values.length,84)
 for(const width of [390,1536]){
  for(const task of new Set(values.map(r=>r.name))){
   for(const cycle of [0,1]){
    const rows=values.filter(r=>r.name===task&&r.width===width&&r.cycle===cycle)
    samples.push({run,...row(rows,task,width,cycle?'revisit':'first')})
   }
  }
 }
 for(const mode of ['cold','warm']){
  const rows=source(run,'expenses').filter(r=>r.mode===mode).map(r=>({...r,apiBodyBytes:r.bodyBytes,
   imageBodyBytes:r.photoBytes,externalBlocked:r.attemptedExternal,failedSizes:0}))
  samples.push({run,...row(rows,'expense',390,mode)})
 }
}
const fields=Object.keys(samples[0])
writeFileSync(root+'/costs.tsv','\ufeff'+[fields.join('\t'),...samples.map(r=>Object.values(r).join('\t'))].join('\r\n')+'\r\n')
const lines=['# Đo bản gốc và bản tích hợp','',
 'Mỗi ô là trung vị [nhỏ nhất–lớn nhất], 3 lượt trên mỗi bản, cùng máy, Edge và cấu hình thử. Mỗi lần mở là một điều hướng đầy đủ. Phiên Edge vừa đăng nhập dùng lại hồ sơ trong một vòng, đi qua 7 trang theo thứ tự đảo qua từng lượt. Lượt đầu và mở lại đi riêng. Bộ chặn mạng có thể vô hiệu hóa cache HTTP. Không coi đây là phép đo cache nóng của dịch vụ thật.','',
 'Mốc bắt đầu của trang là lúc điều hướng, kết thúc ở hai khung hình liên tiếp có nội dung cần dùng. Ví dụ với Đã lưu là liên kết hồ, Tin nhắn là luồng nhóm, Cộng đồng là bài đầu, Khám phá là thẻ đầu. Không phải tốc độ tải xong mọi ảnh. Với chi phí là từ sự kiện nhập câu đến lúc hộp đóng và ghi chú xuất hiện, gồm thao tác bấm nút của bộ thử. Lần mở lại đã mở rồi đóng trình soạn một lần. Dùng con số như dấu hiệu cần điều tra, không suy ra p95 hay năng lực hệ thống thật.','',
 'Mỗi cặp đi từ bản gốc '+a+' sang bản tích hợp '+b+'. Chỉ đếm yêu cầu, phản hồi API và đọc ghi đã quan sát đến mốc đo. Các phản hồi đến sau mốc đó có thể làm hai lượt có số khác nhau. Không gộp với số cho toàn hành trình.','',
 '| Màn | Khung | Lượt | Thời gian (ms) | Yêu cầu API | Đọc ước lượng | Ghi ước lượng |',
 '|---|---|---|---|---|---|---|']
const titles={feed:'Cộng đồng',inbox:'Tin nhắn',explore:'Khám phá',saved:'Đã lưu',idea:'Ý tưởng',planner:'Lịch trình',today:'Hôm nay',expense:'Ghi riêng'}
for(const old of samples.filter(r=>r.run===a)){
 const next=samples.find(r=>r.run===b&&r.task===old.task&&r.width===old.width&&r.kind===old.kind)
 assert(next)
 const pair=k=>old[k]===next[k]?old[k]:old[k]+' → '+next[k]
 lines.push('| '+titles[old.task]+' | '+old.width+' | '+(['first','cold'].includes(old.kind)?'Đầu':'Lại')+' | '+['ms','api','readUnits','writeUnits'].map(pair).join(' | ')+' |')
}
const gx=[a,b].map(run=>source(run,'grid'))
lines.push('','## Ảnh ở hai lô 20 thẻ','',
 'Phản hồi ảnh do trình duyệt nhận được đến lúc kiểm xong thứ tự lô hai. Các ảnh ngoài vùng nhìn có thể chưa được tải. Đếm byte thân phản hồi qua Playwright, không gán bằng dung lượng truyền trên dây.','')
for(const width of [390,1536]){
 const [old,next]=gx.map(list=>list.find(e=>e.metrics.width===width))
 assert.deepEqual(old.all.map(r=>r.link),next.all.map(r=>r.link))
 lines.push('- '+width+' px, '+old.all.length+' liên kết giống thứ tự. '+(old.bytes??'chưa đo')+' → '+(next.bytes??'chưa đo')+' byte, số tranh '+old.metrics.art+' → '+next.metrics.art+', số ảnh danh mục '+old.metrics.pics+' → '+next.metrics.pics+'.')
}
lines.push('','## Giới hạn','',
 'Bảng costs.tsv trong output/QA96 bổ sung số byte và số yêu cầu ngoài bị chặn. Có thể không có yêu cầu ảnh trong khoảng ngắn đo thao tác ghi. Phép đo Firestore chỉ theo dõi các luồng đọc do máy chủ ứng dụng gửi và số thao tác trong lệnh commit. Không đếm chi phí quét mục chỉ mục, các yêu cầu từ SDK trình duyệt, áp dụng quy tắc hay thời gian máy chủ thật. Khi có số liệu vận hành, tính riêng chi phí lượt đọc tính phí × đơn giá đọc, lượt ghi tính phí × đơn giá ghi, dữ liệu lưu và băng thông theo gói. Chưa đo tiền hoặc hạn mức miễn phí. Không bật theo dõi người dùng.','')
writeFileSync(resolve('../docs/qa96/performance.md'),lines.join('\n'))
console.log('Compared',samples.length/2,'matched groups')
