# TripMate Beta 2 · Component Fidelity and Final Polish

Bản React Web local dùng snapshot `0fd24b6371b12deef946f39d0e99110bfab8e9f6` làm mốc Previous. So sánh 23 màn hình giữ ảnh Target và Previous nguyên bản từ gói Visual Restoration. Bộ đo được chạy lại trên Previous trước khi sửa UI để có hình học theo component cho những crop cần nghiệm thu.

## Thay đổi

| Phạm vi | Thay đổi trong vòng polish |
| --- | --- |
| Đo hình học | `ui-visual-audit.mjs` dùng root theo từng màn hình ở `ui-component-measurements.mjs`. Dialog đang mở có root riêng. Script từ chối root nằm ngoài dialog. Số đo ghi Screen ID, component ID, selector, root selector, bounds, font, weight, line-height, padding, gap, radius, border, image fit, material và trạng thái. |
| Material và typography | Obsidian chuyển về nền trung tính. Dải phản sáng nhẹ dành cho rail active, selected row, overlay và toolbar nổi. Nút coral, nội dung, metadata và caption giữ nhịp riêng. Light/Dark dùng cùng anatomy và trạng thái. Không thay đổi token sinh tự động dùng chung giữa nền tảng. |
| Cộng đồng và Composer | Bài viết chung có display name, username, timestamp và menu ngữ cảnh. Living Guide dùng khung media và metadata chung trong bài và Composer. App bar mobile gom mục phụ vào menu, giữ điều hướng chính ở dưới. |
| Planner và Post Detail | Inspector ưu tiên ảnh, tên và ghi chú. Lịch và địa điểm đưa vào disclosure. Ghi chú chung và riêng vẫn là hai dữ liệu độc lập. Discussion có hàng nhận diện, thời gian, nội dung và vùng nhập cố định. Ảnh giữ tỷ lệ bằng `contain`. |
| Profile, Inbox và các màn bổ sung | Giữ avatar 216 px, nâng thứ bậc tên và thống kê. Album ưu tiên ảnh, thông tin phía trên và hành động phía dưới. Cột thông tin Inbox tiến gần 25% toàn viewport rộng. Điều chỉnh CTA, caption, hộp xác minh, dòng thông báo và các vùng đọc riêng tư. |
| Expense Quick Sheet | Một ô VND chỉnh trực tiếp với dấu nhóm và ký hiệu ₫, gửi số nguyên canonical vào `FormData`. Dữ liệu gốc, người trả, chia tiền và private flag dùng luồng hiện có. Khoản không phải VND giữ kiểu nhập số thập phân và validation cũ. |

## Bằng chứng và giới hạn

- `index.html` có 23 bộ Target / Previous / New và ma trận đầy đủ 11 viewport. `components.html` có 20 nhóm crop với geometry, typography, material và sai lệch. Ảnh lớn mở bằng cách bấm vào từng crop. Sai số CSS của Target không được suy ra từ raster.
- `geometry-manifest.json` lưu số đo gốc và tỷ lệ chuẩn hóa. Target dùng ước lượng từ raster. Previous/New dùng DOM và PNG chụp từ ứng dụng local. Hình dọc ở Post Detail là biến thể test từ ảnh mẫu trong browser route, dùng để kiểm tra khung gần Target. Thử nghiệm ngang, vuông và trường hợp không có ảnh được thực hiện riêng.
- Test receipts, ảnh trạng thái và source patch có trong gói. Build vẫn báo chunk Web vượt ngưỡng cảnh báo 500 kB của Vite. Vòng này dùng dependency có sẵn. Bàn phím điện thoại được kiểm bằng chiều cao khả dụng 390×420 và emulation WebKit. Chưa xác nhận bàn phím hệ điều hành trên máy thật.
- [Ma trận nghiệm thu component](TRIPMATE-COMPONENT-ACCEPTANCE-MATRIX.md) · [Functional Gap Register](TRIPMATE-FUNCTIONAL-GAP-REGISTER.md)

## Review local

Giải nén gói và mở `index.html`. Các ảnh, crop và manifest mở ngoại tuyến. `audit/review-commit.txt` ghi commit local và mốc Git. `audit/review.patch` và `audit/changed-files.txt` là diff từ snapshot Previous.

Bản chạy ở `http://127.0.0.1:4173`. Để khởi động lại, xem phần Chạy cục bộ trong `docs/beta2-operations.md`. Dùng Firebase Auth/Firestore Emulator và fixture `showcase.json` trong `.local/beta2-demo`. Thông tin đăng nhập thử nằm ngoài gói review.

Trạng thái giao hàng là UI Review Gate. Độ trung thực thiết kế cần Product Owner nghiệm thu. Các trường dữ liệu và khả năng thiếu API được ghi riêng để không đưa hành vi giả vào ứng dụng.
