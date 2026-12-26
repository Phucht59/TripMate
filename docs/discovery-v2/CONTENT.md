# Kho biên tập thử

[Danh sách đủ 28 ý tưởng](inventory.json) ghi nơi, phạm vi, chủ đề, URL nguồn, lần kiểm, ngày hết hạn, đích mở, nội dung lưu, phiên bản, ảnh và quyền. [Văn bản đầy đủ](../../src/data/discovery-v2/edition.json) do Codex biên soạn lại để chủ dự án duyệt. Trạng thái `approved` trong tệp chỉ cho phép hiện trên máy. Nội dung chưa có phê duyệt biên tập để phát hành.

| Nơi gốc | Ý tưởng | Bìa riêng | Khoảng trống tiêu biểu |
|---|---:|---:|---|
| Hồ Xuân Hương | 5 | 1 | Hai quán cà phê, bánh căn và Cầu Đất cần ảnh đúng nơi |
| Phố cổ Hội An | 6 | 2 | Cần ảnh trà, nơi lưu trú và lối đi bộ. Không ghép phố đêm vào bữa sáng |
| Vịnh Hạ Long | 4 | 3 | Thiếu ảnh bên trong hang Tiên Ông |
| Bán đảo Sơn Trà | 3 | 0 | Thiếu ảnh đúng điểm trên đường, bảo tàng và hồ |
| Đại Nội Huế | 2 | 0 | Trục tham quan và Cửu Đỉnh |
| Chùa Thiên Mụ | 2 | 0 | Góc nhìn từ sông và chi tiết tháp |
| Di tích Nhà tù Hỏa Lò | 2 | 0 | Hiện vật và hai không gian trưng bày |
| Dinh Độc Lập | 2 | 0 | Phòng nghi lễ và tư liệu cần quyền riêng |
| Bãi Sao | 2 | 0 | Bờ cát và chặng nối An Thới |

Có 9 chủ đề. Ngoài 9 thẻ địa điểm, 6 ý tưởng có bìa riêng, 22 ý tưởng dùng chữ. Ảnh gốc thuộc danh mục đã có, có ghi công tại album. Ảnh được ghép bằng mã ghi chú và phạm vi, mỗi tệp dùng một lần trong gói. Cần người xem xác nhận chất lượng cắt, thời điểm và giấy phép trước khi xuất bản. Không suy ra cửa hàng, vị trí hay việc đã đến từ ảnh. `area` là trong vùng, `here` là tại nơi gốc. Cả hai đều không tự gắn ghim cho trải nghiệm. Không coi mô tả là cam kết giá, giờ mở cửa hay tuyến thuyền.

Nguồn gồm [Vietnam Tourism](https://vietnam.travel/things-to-do/8-things-to-do-in-dalat/), các trang di tích và cơ quan địa phương theo URL trong danh sách. Ngày kiểm của nội dung kế thừa lấy từ hồ sơ trước. Kiểm tự động chỉ bảo đảm cấu trúc, tên miền, thời hạn, khóa và liên kết ảnh đúng quy ước. Việc xác minh từng khẳng định tại nguồn và thay đổi sau ngày kiểm cần biên tập viên. Đồng hồ dùng UTC, ngừng đưa vào danh sách từ đầu ngày hết hạn. Không thực hiện thu thập tự động hay tải ảnh từ bài viết ngoài dự án.

## Quy trình trên máy

Mở bằng `-Draft` để phục vụ bản sao trong `src/.local/disc-editor`. Chạy các lệnh sau ở `src` với PowerShell 7. Tệp nháp có thể sửa bằng trình soạn thảo JSON. Khi thêm, dùng khóa mới, phiên bản 1, chủ đề hợp lệ và nguồn thuộc danh sách được chấp nhận. Khi sửa, tăng `edition` và trường `version` của từng hàng thay đổi lên một đơn vị. Không tái sử dụng khóa lựa chọn.

```powershell
node --experimental-strip-types scripts/disc/editor.mjs init
node --experimental-strip-types scripts/disc/editor.mjs export > .local/disc-editor/proposal.json
$draft = '.local/disc-editor/proposal.json'
$review = node --experimental-strip-types scripts/disc/editor.mjs preview $draft | ConvertFrom-Json
$review.preview
```

Mở đường dẫn được in ra và kiểm từng đoạn, nguồn, ảnh, quyền, khung 172 và 310 px. [Ví dụ đã kiểm](editor/preview.png) có 28 cặp thẻ và cả 12 lượt hiển thị ảnh đều tải được. Chỉ duyệt đúng bản vừa xem. Ví dụ thu hồi và phục hồi dưới đây tác động lên bản sao cục bộ.

```powershell
node --experimental-strip-types scripts/disc/editor.mjs approve $draft $review.digest
node --experimental-strip-types scripts/disc/editor.mjs withdraw hoi-an__buoi-sang
node --experimental-strip-types scripts/disc/editor.mjs restore hoi-an__buoi-sang
```

[Thử sửa, nhập lặp, thu hồi và khôi phục](editor/report.json) dùng thư mục QA riêng. Tệp được thay nguyên khối có khóa ghi. Bản xem trước đã thay đổi bị từ chối. Mất nguồn thì đường dẫn, tìm kiếm, thẻ và mục đã lưu phải được kiểm lại khi đọc. Giữ ghi chú cá nhân. Bản xem trước đã tải về máy cần đóng hoặc tải lại. Tệp HTML tĩnh không phải công cụ thu hồi từ xa.

54 tình huống trong [kho thử](../../src/scripts/disc/supply-v2.mjs) có nhãn mô phỏng. Dùng cho kiểm thử nguồn cung, không tính vào 28 ý tưởng hay thay thế bài của người thật.
