import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir=new URL('../../../docs/qa/tm94/',import.meta.url);
const rows=JSON.parse(readFileSync(new URL('ledger.json',dir),'utf8'));
const file=new URL('nghiem-thu.md',dir);
const lines=[
  '# Đối chiếu từng mục nghiệm thu','',
  'Mỗi mục có một kết quả, dù được kiểm tra ở nhiều màn hình hoặc vai trò. Mở tên bộ thử để đọc bài kiểm, chọn **Số liệu** để xem kết quả và **Ảnh** để xem trạng thái trên giao diện. [Sổ chi tiết](ledger.json) lưu đầy đủ quan sát ban đầu, tiêu chí, đường dẫn, quyền, nguyên nhân, cách sửa, bằng chứng và giới hạn. [Báo cáo chung](README.md) giải thích phạm vi kiểm chứng.','',
  'Chạy tại `src` với `pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite tên_bộ_thử`. Một số mục cần thêm bài kiểm được ghi trong trường command của sổ. Mã thay đổi chỉ đến lần triển khai chính. Trường base trong kết quả là HEAD lúc bắt đầu lượt đo. Một số lượt chạy ngay trước khi ghi thay đổi vào Git.','',
];
const groups=[
 [1,7,'Điều hướng và trợ năng'],[8,17,'Cộng đồng và nhóm'],[18,27,'Soạn và đăng bài'],
 [28,42,'Khám phá, bản đồ và địa điểm'],[43,45,'Thư viện'],[46,51,'Tạo và chọn chuyến'],
 [52,58,'Lịch trình và chặng'],[59,62,'Phối hợp và chuẩn bị'],[63,65,'Chi phí'],[66,69,'Kỷ niệm và thành viên'],
 [70,77,'Hôm nay'],[78,82,'Cẩm nang'],[83,88,'Hộp thư và thông báo'],[89,94,'Tài khoản và quyền riêng tư'],[95,104,'Quản trị'],
];
const safe=s=>s.replaceAll('|','\\|').replaceAll('\n',' ');
for(const [a,b,title] of groups){
 const subset=rows.slice(a-1,b);
 lines.push('## '+title+' · '+subset.filter(s=>s.status==='PASS').length+'/'+subset.length,'',
   '| Mục | Kết quả | Ghi nhận trên dữ liệu thử | Kiểm lại |','|---|---|---|---|');
 for(const r of subset){
  const suite=r.command.match(/-Suite ([a-z]+)/)[1];
  const image=r.evidence.find(s=>s.endsWith('.png') && !s.includes('before'));
  const report=r.evidence.includes('admin/final.json')?'admin/final.json':r.evidence.find(s=>s.endsWith('.json'));
  const links=['['+suite+'](../../../src/scripts/tm94/'+suite+'.mjs)','[Số liệu]('+report+')',...(image?['[Ảnh]('+image+')']:[]),'`'+r.commit+'`'];
  lines.push('| '+[r.id+' · '+safe(r.name),r.status+' · '+r.priority,safe(r.observed),links.join(' · ')].join(' | ')+' |');
 }
 lines.push('');
}
const contents=lines.join('\n');
if(process.argv.includes('--check'))assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),contents);
else writeFileSync(file,contents);
