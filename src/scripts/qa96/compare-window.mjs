import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [a='Watch0',b='Watch1']=process.argv.slice(2)
const table=[a,b].map(run=>JSON.parse(readFileSync('../output/QA96/'+run+'/cost-window.json','utf8')))
const stats=values=>{
 const sorted=values.slice().sort((x,y)=>x-y)
 return [sorted[Math.floor(values.length/2)],sorted[0],sorted.at(-1)]
}
const label=values=>{
 const [m,low,high]=stats(values)
 return m+' ['+low+'–'+high+']'
}
const lines=['# Kiểm tra lại lượt đọc sau khi nội dung hiện','',
 'Phép đo đầu có thể dừng trước hoặc sau một yêu cầu nền. Để so cùng thời lượng, mở mỗi màn trong 2.000 ms tính từ lệnh điều hướng. Ghi lại cả yêu cầu hoàn thành sau khi thẻ đầu đã hiện. Ba hồ sơ trình duyệt mỗi khung, mỗi hồ sơ đi lần đầu và quay lại theo thứ tự đảo. Ghi riêng từng lần. Cột số liệu ghi trung vị [nhỏ nhất–lớn nhất], n = 3 mỗi bản. Cùng bộ dữ liệu trên Firestore giả lập, web và API cùng phiên bản tương ứng. Không thiết lập dịch vụ mới.','',
 '| Màn | Khung | Lượt | Yêu cầu API | Đọc ước tính | Ghi ước tính |',
 '|---|---|---|---|---|---|']
for(const t of table){
 assert.equal(t.length,36)
 for(const row of t)assert(row.ready<=row.elapsed&&row.elapsed>=1995&&row.elapsed<2100)
}
for(const [name,title] of [['saved','Đã lưu'],['inbox','Tin nhắn'],['feed','Cộng đồng']]){
 for(const width of [1536,390]){
  for(const cycle of [0,1]){
   const [o,n]=table.map(rows=>rows.filter(r=>r.name===name&&r.width===width&&r.cycle===cycle))
   assert.equal(o.length,3)
   assert.equal(n.length,3)
   const pair=k=>[o,n].map(g=>label(g.map(x=>x[k]))).join(' → ')
   lines.push('| '+title+' | '+width+' | '+(cycle?'Lại':'Đầu')+' | '+['api','read','write'].map(pair).join(' | ')+' |')
  }
 }
}
lines.push('','Thời lượng thực '+label(table.flat().map(r=>r.elapsed))+' ms cho 72 cửa sổ. Dữ liệu thô đã loại thông tin định danh trong '+a+'/cost-window.json và '+b+'/cost-window.json. Gồm các yêu cầu do API nhận trong khoảng này. Chưa tính các lần đọc trực tiếp từ SDK trình duyệt hoặc quét chỉ mục. Không suy ra tiền trên hóa đơn.','')
writeFileSync('../docs/qa96/windows.md',lines.join('\n'))
console.log('Verified 72 navigation windows')
