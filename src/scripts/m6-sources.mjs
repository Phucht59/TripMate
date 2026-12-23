import {writeFile} from 'node:fs/promises';
process.env.TRIPMATE_PILOT_PLACES='on';
const {catalog}=await import('../services/api/src/catalog.ts');
const {placeDetail}=await import('../services/api/src/place-detail.ts');
const lines=['# Nguồn thí điểm M6','',
  'Các ghi chú bằng lời của TripMate, trích dẫn URL để đối chiếu dữ kiện. Quyền dùng ảnh được ghi riêng. Không cấp quyền sao chép bài nguồn hoặc đánh giá của khách. Ghi chú M5 giữ ngày đã kiểm trước đó. Riêng sáu ảnh mới, ngày đối chiếu trang nguồn và giấy phép là 23/12/2026. WebP có đổi kích thước, mã hóa lại và cắt khi hiển thị. Bản thu nhỏ giữ cùng tác giả và điều kiện. Các bản chuyển thể BY-SA theo cùng giấy phép tương ứng. Xem thêm [nguồn ảnh gốc M5 và M6](../../../../src/apps/web/public/assets/catalog/CREDITS.txt).',''];
for(const place of catalog.values()){
  const {notes,gallery}=placeDetail(place);
  lines.push('## '+place.name+' · '+place.id,'','| Ảnh | Tác giả | Quyền | Phạm vi |','|---|---|---|---|');
  for(const {credit:c,scope} of [{credit:place.photoCredit,scope:'legacy'},...gallery??[]]){
    if(!c)continue;
    lines.push('| ['+c.title+']('+c.url+') | '+c.author+' | '+(c.licenseUrl?'['+c.license+']('+c.licenseUrl+')':c.license)+' | '+(scope==='legacy'?'Danh mục M5':scope==='area'?'Trong vùng':'Tại đây')+' |');
  }
  lines.push('','| Ghi chú | Nguồn | Ngày kiểm trong hồ sơ |','|---|---|---|');
  for(const n of notes??[])lines.push('| '+n.subject+' · '+n.id+' | ['+new URL(n.source).hostname+']('+n.source+') | '+n.checkedAt+' |');
  lines.push('');
}
lines.push('## Quy trình biên tập','',
  'Tạo bản nháp trong nhánh cục bộ, dùng mã danh mục đã kiểm tại catalog.ts. Trong place-detail.ts đặt ID ghi chú độc lập với tiêu đề, URL gốc, ngày kiểm và nội dung. Mỗi món hoặc trải nghiệm chỉ là một ghi chú cho đến khi có hồ sơ địa điểm đủ căn cứ. Chỉ thêm selection sau khi đã có ghi chú đích. Tên đã công bố có thể đổi, giữ nguyên ID.',
  '',
  'Với ảnh có quyền, kiểm lại tác giả, giấy phép, chú thích và vị trí. Ghi thông tin vào place-gallery.ts và CREDITS.txt. Chọn here cho ảnh tại nơi, area cho món hoặc vùng. Chuẩn hóa chiều, chuyển WebP cạnh dài tối đa 1440 px, bản nhỏ 400 px. Chạy kiểm thử place-detail và catalog-pilot, tạo lại bảng bằng node --experimental-strip-types scripts/m6-sources.mjs trong src. Người duyệt kiểm liên kết và khung cắt ở hai kích thước trước khi đưa bản thay đổi vào danh mục.',
  '',
  'Khi ẩn, bỏ mục khỏi dữ liệu và gỡ cả hai tệp ảnh nếu cần thu hồi, kiểm lại ghi chú và liên kết liên quan. Có thể tạm ẩn tập ảnh bổ sung bằng TRIPMATE_PLACE_GALLERY=off. Việc ẩn này chỉ thay đổi câu trả lời API, không thu hồi tệp tĩnh. Không nhận ảnh bài viết vào kho ảnh biên tập bằng quyền xem bài.',
  '',
  '## Nội dung còn thiếu','',
  'Chưa xác định một bến chung, giá hay thời lượng kayak cho toàn vịnh. Bánh cuốn và cao lầu là gợi ý trong vùng. Chưa gắn quầy bán trong Chợ Hội An. Cà phê Tùng và Là Việt chưa có hồ sơ trong danh mục này. Ghi chú không có đường đi hoặc giờ mở cửa suy đoán. Bài đăng, lượt ghé và phản hồi kiểm thử chỉ tồn tại trong phiên giả lập.','');
await writeFile('../docs/M0/evidence/m6/SOURCES.md',lines.join('\n'));

const {readdir}=await import('node:fs/promises');
const {default:sharp}=await import('sharp');
const root='apps/web/public/assets/catalog/';
const images={};
for(const file of (await readdir(root)).filter(f=>f.endsWith('.webp') && !f.endsWith('-thumb.webp')).sort()){
  const {width,height}=await sharp(root+file).metadata();
  const {width:thumbnail}=await sharp(root+file.replace('.webp','-thumb.webp')).metadata();
  images['/assets/catalog/'+file]=[width,height,thumbnail];
}
await writeFile('apps/web/src/features/catalog-images.json',JSON.stringify(images,null,2)+'\n');
