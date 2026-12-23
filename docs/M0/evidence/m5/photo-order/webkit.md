# WebKit · Ảnh nháp trong trình kiểm thử

Máy Windows, Playwright WebKit. [Ảnh lỗi](initial-webkit.png) và [kết quả](initial.json). Trong lần thử đầu, máy kiểm thử đã hủy yêu cầu ảnh tạm. Hai thẻ ảnh có trong trang, trình duyệt không đọc được dữ liệu. Phép thử cũ đếm thẻ nên bỏ sót lỗi này.

Dưới đây là ca kiểm tối giản, chạy từ src bằng node --input-type=module qua đầu vào chuẩn. Dùng tệp ảnh mẫu trong repo và trang tại địa chỉ thử do Playwright trả về, không truy cập máy chủ ngoài. Có hai lần đọc cùng ảnh, bằng thẻ img và bằng fetch. Cùng bộ chặn, chỉ thay điều kiện đối với blob có origin trùng trang thử.

| Cho phép blob của trang | Yêu cầu bị chặn | Giải mã | Byte đọc được | Rộng tự nhiên |
|---|---|---|---|---|
| Không | blob, blob | Thất bại | Không đọc được | 0 |
| Có | Không | Thành công | 183944 | 960 |

```js
import {webkit} from 'playwright-core';
import {readFileSync} from 'node:fs';
const b=await webkit.launch({headless:true});
try{
for(const allow of [false,true]){
 const context=await b.newContext({serviceWorkers:'block'});
 const origin='https://127.0.0.1:4173';
 const blocked=[];
 await context.route(url=>url.hostname!=='127.0.0.1'&&!(allow&&url.protocol==='blob:'&&url.origin===origin),r=>{blocked.push(new URL(r.request().url()).protocol);return r.abort()});
 const p=await context.newPage();
 await p.route(origin+'/',r=>r.fulfill({body:'<img loading="lazy" width="140" height="140">',contentType:'text/html'}));
 await p.goto(origin+'/');
 const media=readFileSync('apps/web/public/assets/catalog/da-lat.webp').toString('base64');
 const check=await p.evaluate(async data=>{
 const img=document.querySelector('img');
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 const file=new File([bytes.buffer],'tripmate-1.webp',{type:'image/webp'});
 img.src=URL.createObjectURL(file);
 await new Promise(r=>setTimeout(r,500));
 let decoded=true,size;
 try{await img.decode()}catch{decoded=false}
 try{size=(await (await fetch(img.src)).arrayBuffer()).byteLength}catch{size=-1}
 return {decoded,size,width:img.naturalWidth};
 },media);
 console.log({allow,blocked,check});
 await context.close()
}
}finally{await b.close()}
```

7ba3e90e sửa điều kiện lọc trong check-m5-compose.mjs. Giữ danh sách máy chủ được phép, giữ kiểm tra giải mã, so nội dung tệp và xác nhận máy chủ. Không thay đổi nơi lưu nháp hay quyền đọc bài của người dùng.
