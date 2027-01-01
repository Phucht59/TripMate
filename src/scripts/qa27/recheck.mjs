// Re-link the reviewed cases to the local release candidate. Run after
// run-log.mjs. Never infer a verdict from a failed or unfinished batch.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {productOnDisk} from './stability-log.mjs'
const docs='../docs/qa27/',local='../../output/QA27/'
const read=f=>JSON.parse(readFileSync(docs+f+'.json','utf8'))
const p=read('progress'),src=read('sources'),runs=read('runs')
const draft=process.argv.includes('--draft')
assert.equal(runs.product,productOnDisk())
// Conclusions below belong to this specific revision and these human-reviewed
// scenarios. A different build needs a fresh review, not a reassigned label.
assert.equal(runs.product,'d55e36d4cad21acdcd7af5401dcc008461af756b7b996cd632208d79c8088939')
const current=runs.index.filter(r=>r.current&&r.failed.length===0)
const files=new Map()
for(const trial of current){
 const name=trial.run
 for(const file of readdirSync(docs+local+name)){
  if(file==='stability.json'&&![runs.stability.observed,runs.stability.fast].includes(name))continue
  if(!files.has(file))files.set(file,[])
  files.get(file).push(name)
 }
}
const list=ids=>ids.split(' ')
const join=(...fields)=>[...new Set(fields.flatMap(f=>f.split('|')).filter(Boolean))].join('|')
const extra={}
function link(ids,name,test=name){
 for(const key of list(ids)){
  const row=p[key]
  row.test=join(row.test,'../../src/scripts/qa27/'+test+'.mjs')
  ;(extra[key]??=[]).push(name+'.json')
 }
}
link('E90 Q96 E09 Q35 E02 E03 Q02 Q03 E91 X006 X009 C04 D06 D18','stability')
link('E90 Q96 E09 N04','rail-edges')
link('E88 Q43 Q44 C08 D33','map-rail')
link('E66 E70 Q85 Q92 D02 D10','media-recovery')
link('E18 E46 E47 E48 E52 E74 Q82 C15','team-loop')
link('E18 E74 X018 X019','team-race','team-loop')
link('Q17 Q18 E57','kayak','ideas')
link('Q08','story-goals')
link('E09','venue','venue-intent')
link('E07 Q23 D27 C07','venue-mix')
link('E08 E61 E81 Q22 Q23 D27 C05 C07','query-cost')
link('Q90','profile-return')
link('Q90','foreground')
const add=(key,sentence)=>{
 if(!p[key].actual.includes(sentence))p[key].actual+=' '+sentence
}
for(const key of list('Q35 E02 E03 Q02 Q03')){
 add(key,'Kiểm 5 vòng vào lịch từ bài thứ 1, 3, 6, 7 và 9, đặt 08:00 rồi Esc, quay lại kiểm đúng đủ 24 ID, tiêu điểm và vị trí.')
}
p.Q35.expect='Nhấn Esc đóng so sánh, tiếp tục ở danh sách và giữ lựa chọn trước đó.'
p.Q02.expect='Trở về đúng bài và nút vừa dùng, không nhảy về đầu bảng tin.'
p.Q03.expect='Dùng Back để về đúng liên kết, giữ thứ tự và vị trí.'
p.E02.expect='Từ một điểm trong bài trở về đúng bài, đúng liên kết, kể cả khi nội dung phía trên đổi chiều cao.'
p.E03.expect='Lùi và tới nhiều lần vẫn giữ bài trong vùng đọc. Nếu bài đã bị gỡ thì không hiện lại nội dung cũ.'
p.E91.expect='Mỗi lần quay lại đúng thứ tự 24 mã, vị trí và tiêu điểm. Sau khi nhập giờ, Esc đóng đúng lớp đang dùng.'
p.Q96.expect='Nút ở mép màn hình còn nhận đúng thao tác, phím Tab đưa nút vào vùng nhìn.'
p.E09.expect='Đóng so sánh bằng Esc không đưa người dùng ra khỏi Khám phá.'
p.E09.actual='So sánh Thủy Tạ và Tùng ở 22:30 và 08:00. Esc đóng so sánh, trả tiêu điểm về nút và giữ truy vấn. Kiểm lặp 5 vòng trên các cỡ màn.'
p.Q08.actual='Bài đầu có mục tiêu đọc sách ở Cà phê Tùng và đi dạo Hồ Xuân Hương. Đã đối chiếu cả hai ghi chú do người đọc nhập, lưu riêng đúng điểm, không tự chép lời tác giả vào phần chung. Dùng câu dựng lại theo mô tả lịch sử.'
p.Q18.actual='Sau tải thêm, mở đúng thẻ Chèo kayak ở Hạ Long. Đo tiêu đề từ khi nhấn tới khi quay về bằng hai cách. R48 và R54 lệch 0 px trên 320, 390, 1.366. Ở 320, công cụ tự cuộn 8 px trước khi nhấn. Đối chứng chạm theo tọa độ giữ y cả từ trước khi nhấn.'
add('Q96','Chạm và phím chọn đúng Vé tham quan tại 412 và Bài viết tại 320. Đôi khi còn một phần mép ngoài vùng nút bị cắt.')
add('Q90','Sau thu hồi, một ảnh ở 320 px có khoảng trống đầu trang. Kiểm lại trong tab đang dùng ghi 323 khung hình, y của thanh điều hướng bằng 0. Lối Viết cẩm nang nhận lại tiêu điểm và có thể bấm Cộng đồng ở cả bốn cấu hình.')
if(runs.cleanP1.length>=3)p.E29.actual=p.E29.actual.replace(/Ba lượt độc lập bản đích lần lượt [\d, ]+ ms\./,
 'Ba lượt độc lập bản đích lần lượt '+runs.cleanP1.slice(-3).map(r=>r.ms).join(', ')+' ms.')
const partial=list('E73 E75 Q69'),notReproduced=list('E05 E40 E57 E84')
// An observed run can close the repeatability check, not the physical-device
// or user study. Retain the concrete next check for each affected journey.
const followUp=new Map()
function reviewLater(ids,risk,next){
 for(const id of list(ids))followUp.set(id,{risk,next})
}
reviewLater('E90 Q96','Mép nút đôi khi ra ngoài vùng nhìn. Chưa thử cùng thanh trình duyệt và vùng an toàn trên điện thoại thật.',
 'Cuộn lên xuống rồi dùng chạm và Tab trên iOS và Android, kiểm cả tâm và mép trong của nút cuối.')
reviewLater('E09 Q35','Đã kiểm Esc bằng bàn phím máy tính. Phím quay lại của bàn phím ảo có thể đóng lớp khác.',
 'Mở so sánh từ danh sách, nhập 08:00 và kiểm thứ tự đóng bàn phím, hộp so sánh rồi trở về danh sách trên máy thật.')
reviewLater('E02 E03 Q02 Q03 E91 X006','Thứ tự 24 bài có thể thay đổi khi xếp hạng được cập nhật trong lúc người dùng đang ở màn khác.',
 'Kiểm đường về khi đang có bài mới, thu hồi quyền hoặc đổi thứ tự. Xác minh mã bài và nút thực sự nhận chạm.')
reviewLater('X009','Số khung chuyển động đo tại máy chưa phản ánh thiết bị cấu hình thấp.',
 'Trên điện thoại thử chạm ngay khi mở Khám phá và lúc quay lại với ảnh tải chậm, cả khi bật giảm chuyển động.')
reviewLater('C04 D18','Khôi phục được liên kết và vị trí trong mẫu. Chưa biết người dùng mới có nhận ra đúng chỗ đang đọc.',
 'Nhờ người thử tự quay lại mục đã đọc, ghi số lần phải tìm lại hoặc yêu cầu trợ giúp với sự đồng ý của họ.')
reviewLater('D06','Đã xác nhận đúng mã điểm và ghi chú trong mẫu. Chưa đo mức hiểu của người dùng khi một bài nêu nhiều điểm.',
 'Cho người thử chọn một trong hai điểm để thêm vào lịch, kiểm điểm được lưu, giờ và người xem được ghi chú.')
const missing={}
for(const [id,r] of Object.entries(p)){
 const original=src.rows[id]
 const prior=r.after.split('|')
 const required=new Set([...prior.filter(x=>x.startsWith(local)).map(f=>f.split('/').at(-1)),...(extra[id]||[])])
 const retain=prior.filter(x=>!x.startsWith(local)||/\/R(1|3|19)-/.test(x))
 const links=[]
 for(const file of required){
  const candidates=files.get(file)??[]
  const p1=['E41.json','E29.json','E55.json','E36.json','split.json','report-access.json'].includes(file)
  if(!candidates.length||file==='stability.json'&&candidates.length!==2||
     p1&&runs.cleanP1.filter(t=>candidates.includes(t.run)).length<3){
   ;(missing[id]??=[]).push(file)
  }
  for(const name of candidates)links.push(local+name+'/'+file)
 }
 if(missing[id]){
  r.verified=false
  r.status='Đang kiểm lại trên bản sửa quyền phòng'
  continue
 }
 assert(links.length>0||id==='X014'||id==='X017',id)
 r.before||='sources.json#'+id
 r.after=join(...links,...retain)
 if(partial.includes(id))r.status='Một phần đã xác minh'
 else if(notReproduced.includes(id))r.status='Không tái hiện sai lệch trên mẫu kiểm'
 else if(id.startsWith('X')||['E62','E88'].includes(id)||id.startsWith('E')&&/^P[1-3]$/.test(original.old))r.status='Đã sửa và kiểm lại'
 else if(/^[CD]/.test(id))r.status='Đã chấm theo mẫu'
 else if(id.startsWith('E')&&original.old==='Đạt')r.status='Giữ hành vi trong mẫu'
 else if(id.startsWith('N'))r.status='Đã đo trong mẫu'
 else r.status='Đã kiểm lại trong mẫu'
 if(r.verified===undefined||['Q08','Q18'].includes(id)||r.next.includes('trên bản tích hợp')||r.next.includes('trước khi khóa điểm')||r.risk===r.next){
  r.risk=/^[CD]/.test(id)?'Chưa có người dùng mới đánh giá trực tiếp.':'Mẫu cục bộ, chưa kiểm trên điện thoại thật và mạng di động.'
  r.next='Giữ kiểm tra hồi quy, đối chiếu trên máy thật trước khi mở rộng.'
 }
 if(followUp.has(id))Object.assign(r,followUp.get(id))
 r.verified=true
}
const pending=Object.keys(missing)
console.log({linked:Object.keys(p).length-pending.length,pending:pending.length,missing:[...new Set(Object.values(missing).flat())]})
if(!draft){assert.deepEqual(runs.missing,[]);assert.deepEqual(pending,[])}
writeFileSync(docs+'progress.json',JSON.stringify(p,null,2)+'\n')
