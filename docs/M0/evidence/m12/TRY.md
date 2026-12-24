# Mở TripMate M12 và xem nhanh trong 5 phút

Từ thư mục gốc C:\project\TripMate trên máy đã chuẩn bị môi trường thử, mở PowerShell và chạy

```powershell
pwsh -NoProfile -File .\src\scripts\preview-m12.ps1
```

Giữ cửa sổ lệnh mở và chờ hai cửa sổ Edge. Linh là chủ chuyến, bắt đầu ở Khám phá. Minh là bạn đồng hành, bắt đầu ở Hạ Long. Hai phiên không dùng hồ sơ đăng nhập cá nhân. Mở bằng script để dùng đúng web, API, kho ảnh mẫu và dữ liệu giả lập của cùng phiên.

| Thời gian | Việc thử | Điều nên thấy |
|---|---|---|
| 0–1 phút | Tại Khám phá của Linh, gõ “ăn sáng Đà Lạt”. Mở gợi ý bánh căn, chọn Giữ riêng và Lưu riêng. | Đọc được nguồn, không tự ghim hồ làm quán. Ý tưởng nằm trong Đã lưu của Linh. |
| 1–2 phút | Ở cửa sổ Minh, chọn Đánh giá rồi Trước khi đi. Mở ảnh Hạ Long, dùng mũi tên và Escape. | Tiêu đề nằm dưới thanh mục lục, chương được chọn khớp nội dung. Album đóng về đúng trang. |
| 2–3 phút | Tìm “Cà phê Tùng”. Chọn Cả hai quán rồi Tạo chuyến với cả hai quán. Xem tên trước khi tạo, giữ trong Ý tưởng và tải lại. | Một chuyến Đà Lạt có hai ý tưởng riêng. Người đọc có thể xác minh vị trí sau. |
| 3–4 phút | Quay lại danh sách chuyến. Tìm chuyến mẫu “Từ Đà Lạt đến Vịnh Hạ Long”, mở Chi phí ở cả hai phiên. Chuyển sang Chỉ mình tôi ở Minh, rồi trở về sổ chung. | Khoản riêng của Minh không có trong sổ chung hoặc phiên Linh. Kiểm tra vai trò trước khi thao tác với quỹ. |
| 4–5 phút | Mở Khám phá → Gợi ý theo dữ liệu. Thử “Đà Lạt 3 ngày 2 đêm, thích cà phê, dưới 2 triệu một người”. Xem giả định và nháp trước khi xác nhận. | Gợi ý hỏi số người, công khai phần chưa đủ giá. Đóng hộp thoại không tạo chuyến. Không cần mua hay bật mô hình AI. |

## Dừng, khôi phục và kiểm tra

Đóng cả hai cửa sổ, đợi thông báo emulator đã tắt rồi chạy lại lệnh ban đầu để tạo một bộ dữ liệu mẫu mới. Mọi thay đổi trong phiên thử này chỉ tồn tại ở môi trường tạm. Không nhập số điện thoại, mã vé, tài liệu riêng hay dữ liệu tài khoản thật. Muốn giữ hình tổng kết đã xuất, lưu tệp trước khi đóng phiên.

- Tham số `-Smoke` kiểm tra hai tài khoản và hai điểm vào bằng trình duyệt không hiện cửa sổ. Mã ở [preview-m12.ps1](../../../../src/scripts/preview-m12.ps1), [check-m6.mjs](../../../../src/scripts/check-m6.mjs), [seed-beta2-demo.mjs](../../../../src/scripts/seed-beta2-demo.mjs) và [m6-pilot.mjs](../../../../src/scripts/m6-pilot.mjs).
- Dùng Node 24, JDK 21, Firebase CLI cục bộ, Edge và bộ phụ thuộc ở src cùng src/firebase. Cấu hình [emulator](../../../../src/firebase/afterglow-social-emulator.json) chỉ chạy trên máy. Các cổng 4173, 8787, 19829 và 19830 cần trống. Đợi bộ QA kết thúc trước khi mở bản thử. Không dừng tiến trình khác để lấy cổng.
- [Phim hẹp](film/journey-390.webm) · [Phim rộng](film/journey-1440.webm) · [Kịch bản nâng cao và giới hạn](README.md) · [Hồi quy](regression/README.md).
