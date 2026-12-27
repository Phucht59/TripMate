import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const file=new URL('../../.local/tm94/thao-tac.md',import.meta.url);
const spec=JSON.parse(readFileSync(new URL('../../packages/api-contract/openapi.json',import.meta.url),'utf8'));
const paths=Object.entries(spec.paths);
const groups=Map.groupBy(paths,([path])=>path.split('/')[2]);
const operations=paths.flatMap(([path,verbs])=>Object.keys(verbs).map(verb=>({verb,path})));
const at=ref=>ref?.$ref?ref.$ref.split('/').slice(1).reduce((o,p)=>o[p],spec):ref;
function names(input,depth=0){
  const schema=at(input);
  if(!schema || depth>3)return [];
  const options=schema.oneOf??schema.anyOf??schema.allOf??[];
  return [...new Set([...Object.keys(schema.properties??{}),...options.flatMap(option=>names(option,depth+1))])];
}
function scope(path,op){
  if(path.startsWith('/v1/admin/session'))return 'Nhân viên, khóa truy cập';
  if(path.startsWith('/v1/admin/'))return 'Phiên nhân viên, phạm vi vụ';
  if(path.startsWith('/v1/discovery/admin'))return 'Vận hành DISC';
  if(path.includes('/account/deletion-status'))return 'Mã riêng';
  if(path.includes('/account/export?') || path.endsWith('/account/export'))return 'Chủ dữ liệu, mã xuất';
  if(!op.security?.length||op.security.some(entry=>!Object.keys(entry).length))return 'Cho phép khách¹';
  if(path.startsWith('/v1/account/') || /^\/v1\/(saved|footprints|memories|notifications)/.test(path))return 'Tài khoản hiện tại';
  if(/\/finance\/mine$/.test(path))return 'Bên đối soát';
  if(/\/(finance|expenses|settlements|budget)(\/|$)/.test(path))return 'Quyền khoản tiền';
  if(path.startsWith('/v1/trips/'))return 'Quyền chuyến';
  if(path.startsWith('/v1/inbox/'))return 'Bên hội thoại';
  return 'Đăng nhập, quyền đối tượng';
}
const output=[
 '# Danh mục thao tác TripMate v1','',
 'Có '+paths.length+' đường dẫn, '+operations.length+' thao tác, gồm '+paths.filter(([path])=>path.startsWith('/v1/admin/')).length+' đường dẫn quản trị mới và '+paths.filter(([path])=>path.startsWith('/v1/discovery/admin')).length+' đường dẫn vận hành DISC có trước. Xem [hợp đồng OpenAPI](../../../src/packages/api-contract/openapi.json) để tra trường bắt buộc, kiểu, giới hạn và cấu trúc từng biến thể. [Hướng dẫn vận hành](admin/huong-dan.md) chỉ rõ vai trò, địa bàn và duyệt độc lập. [Quy tắc dữ liệu](du-lieu.md) mô tả tác dụng phụ và khôi phục.','',
 'Mỗi dòng ghi khóa đường dẫn trong ngoặc nhọn, tham số truy vấn hoặc header và tên trường cấp đầu của các biến thể JSON. Trường có mặt ở một biến thể có thể vắng ở biến thể khác. Dấu gạch ngang biểu thị không có trường đặt tên ở cấp này. Đầu ra dùng mô tả của API. Kiểm phiên bản và khóa ghi theo chính schema, bao gồm dữ liệu lồng. Với danh sách có cursor, giữ nguyên bộ lọc, dùng tiếp con trỏ do máy chủ cấp.','',
 '¹ Đây là mức xác thực khai báo. Cờ duyệt công khai, điều kiện của dịch vụ, mã xác minh, phạm vi dữ liệu, trạng thái chặn và quyền đối tượng vẫn có hiệu lực. Mọi thao tác quản trị mới cần môi trường thử. Quyền nhân viên được kiểm lại sau từng lần thay đổi.','',
 'Xem [lỗi và quy tắc thử lại](../../../src/services/api/src/http.ts). Phản hồi lỗi có mã và requestId. Với nhập sai, field chỉ nêu tên an toàn hoặc nhóm trường. retryable cho phép thử lại khi bị giới hạn tốc độ hoặc khi tạm mất dịch vụ đọc. Tôn trọng retryAfterSeconds, dùng lại operationId khi xác nhận chưa rõ, tải lại khi xung đột phiên bản. Không tự gửi lại giao dịch ghi chưa đối soát.','',
 'Tạo lại từ src bằng `node scripts/tm94/catalogue.mjs`. Dùng thêm `--check` để phát hiện sai khác.','',
];
for(const [group,entries] of groups){
  output.push('## '+group,'','| Thao tác | Điều kiện | Đầu vào | Kết quả |','|---|---|---|---|');
  for(const [path,verbs] of entries){
    for(const [verb,op] of Object.entries(verbs)){
      const params=(op.parameters??[]).map(at).filter(p=>p.in!=='path').map(p=>p.name);
      const data=at(op.requestBody)?.content??{};
      const body=Object.values(data).flatMap(item=>names(item.schema));
      const inputs=[...params,...body];
      const response=op.responses['200']??op.responses['204'];
      const text=response?.description??Object.keys(op.responses).join(', ');
      output.push('| `'+verb.toUpperCase()+' '+path+'` | '+scope(path,op)+' | '+(inputs.join(', ')||Object.keys(data).join(', ')||'—')+' | '+text.replaceAll('|','\\|')+' |');
    }
  }
  output.push('');
}
const result=output.join('\n');
if(process.argv.includes('--check'))assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),result);
else {
  mkdirSync(new URL('.',file),{recursive:true});
  writeFileSync(file,result);
}
console.log(paths.length,'paths,',operations.length,'operations');
