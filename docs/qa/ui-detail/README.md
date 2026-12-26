# Chi tiết giao diện TripMate

Đối chiếu với mã nguồn `3d145739` trong môi trường thử nghiệm riêng. Ảnh dùng tài khoản và bộ dữ liệu giả lập của TripMate. Thời gian, các mục được gợi ý và thứ tự thẻ có thể khác giữa hai lần chụp. Ảnh sau khi chỉnh dùng cùng quy trình chuẩn bị và cùng kích thước khung nhìn.

| Màn hình | Trước · 390 px | Sau · 390 px | Nền tối · 390 px | Máy tính · 1440 px |
|---|---|---|---|---|
| Dành cho bạn | [Trước](before/feed-390-light.png) | [Sau](after/feed-390-light.png) | [Tối](after/feed-390-dark.png) | [Rộng](after/feed-1440-light.png) |
| Đang theo dõi | [Trước](before/following-390-light.png) | [Sau](after/following-390-light.png) | [Tối](after/following-390-dark.png) | [Rộng](after/following-1440-light.png) |
| Khám phá | [Trước](before/explore-390-light.png) | [Sau](after/explore-390-light.png) | [Tối](after/explore-390-dark.png) | [Rộng](after/explore-1440-light.png) |
| Chuyến đi | [Trước](before/trips-390-light.png) | [Sau](after/trips-390-light.png) | [Tối](after/trips-390-dark.png) | [Rộng](after/trips-1440-light.png) |
| Hôm nay | [Trước](before/today-390-light.png) | [Sau](after/today-390-light.png) | [Tối](after/today-390-dark.png) | [Rộng](after/today-1440-light.png) |
| Đã lưu | [Trước](before/saved-390-light.png) | [Sau](after/saved-390-light.png) | [Tối](after/saved-390-dark.png) | [Rộng](after/saved-1440-light.png) |

### Các chi tiết cần nhìn kỹ

- **Cộng đồng**. Khi chưa có bài từ người đang theo dõi, người xem thấy gợi ý và có thể nhấn theo dõi. Xem [trước](before/following-1440-dark.png) và [sau](after/following-1440-dark.png) trên nền tối.
- **Ảnh địa điểm**. Chỉ bài phù hợp gắn một địa điểm mới có ảnh từ danh mục kèm nhãn. Khi [ảnh lỗi](after/feed-fallback.png), tên và liên kết địa điểm vẫn dùng được. Ảnh của tác giả được xử lý riêng.
- **Khám phá**. [Bộ lọc ở 320 px](after/explore-320-light.png) dành chỗ cho cả bốn nhãn. Tranh minh họa có nhãn riêng, giữ nguyên quy tắc sử dụng ảnh.
- **Chuyến đi và Hôm nay**. Ngày hiện tại, tiến độ và các nút thao tác được tách thành từng vùng dễ nhìn. [Xem cỡ chữ lớn](after/today-large-text.png).
- **Đã lưu**. [Hai bộ sưu tập cùng hàng](after/saved-320-light.png) và [menu chuyển mục](after/saved-menu.png) có dấu chọn ở nơi đang lưu. Tên nút đọc bằng công nghệ hỗ trợ vẫn giữ đầy đủ hành động.

### Phạm vi kiểm tra

- [Lần chụp trước](before/results.json) và [lần chụp sau](after/results.json) gồm 6 màn hình ở 320, 390, 768, 1024, 1440 và 1528 px. Khổ 390 và 1440 px có thêm nền tối. 48 tổ hợp sau khi chỉnh không tràn ngang, không ghi nhận lỗi tải ảnh ngoài ca chủ ý làm hỏng ảnh. Bộ kiểm tra cũng đối chiếu vị trí các tab Cộng đồng khi đổi nguồn tin.
- 32 lần đo trên nút đang chọn của Cộng đồng, Khám phá và Đã lưu cho tỷ lệ tương phản từ 5,83∶1. Sai lệch lớn nhất giữa tâm khung biểu tượng và tâm nút ở các vị trí được đo là 0,01 px. Phép đo này chỉ áp dụng cho các nút được chọn trong kịch bản.
- Tăng cỡ chữ gốc lên 20 px ở khung 320 × 700. Kiểm tra các tiêu đề, tab, nút chọn điểm dừng, số tiền và nút thao tác chính. Ba tiêu đề ẩn có chủ đích cho công nghệ hỗ trợ. Ba tiêu đề còn lại có phần chữ cao hơn khung 2 px với thuộc tính cho phép hiển thị đầy đủ. Đã đối chiếu ảnh chụp.
- [Kết quả Cộng đồng](community.json) gồm theo dõi, tải lại và bỏ theo dõi. Thử [cột gợi ý cao 4.900 px](tall-rail-dark.png) cho thấy cột bài và cột gợi ý cùng bắt đầu ở 160 px. Phép mô phỏng dùng lại quy tắc căn giữa cũ để tái hiện lỗi. Kết quả đó không đại diện cho bản đang chạy trên tên miền.
- [Kiểm tra nhiều trình duyệt](matrix.json) gồm Edge, WebKit và Firefox trên 10 khổ mỗi trình duyệt, qua Khám phá, Lịch trình, Hôm nay và Đang theo dõi. [Tổng hợp các lượt chạy](checks.json) ghi rõ thời điểm từng bộ kiểm tra. Các luồng riêng được chạy trong quá trình tinh chỉnh. Hai bộ kiểm tra bố cục được chạy lại sau thay đổi cuối.
- Năm lần mở Khám phá trên máy thử sau khi xóa bộ nhớ đệm trình duyệt ghi nhận trung vị 282 ms từ khi bắt đầu điều hướng đến khung hình đầu của lưới. Số đo dùng máy chủ trên cùng máy và không phản ánh thời gian tải ảnh đầy đủ hoặc mạng di động.
- Kiểm tra kiểu dữ liệu, quy tắc mã nguồn, dựng web và 228 kiểm thử tự động của web đều đạt.

### Chạy lại

Mở [trang so sánh](index.html) trực tiếp trên máy. Giữ hai thư mục ảnh cạnh tệp HTML.

Tại thư mục `src`, chạy lần lượt trên máy đã chuẩn bị môi trường thử nghiệm của TripMate. Các lệnh dùng Firebase Emulator với dự án `demo-tripmate-foundation`. Tập lệnh của dự án chuẩn bị tài khoản và dữ liệu mẫu. Bộ kiểm tra giao diện lưu thêm ba địa điểm bằng tài khoản thử trước khi chụp.

```powershell
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite design
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite matrix -ReuseWeb
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite community -ReuseWeb
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite shell -ReuseWeb
npm.cmd run typecheck -w @tripmate/web
node node_modules/eslint/bin/eslint.js apps/web/src
npm.cmd run build -w @tripmate/web
npm.cmd run test -w @tripmate/web
```

Chưa kiểm trực tiếp trên iPhone thật hoặc nghe bằng VoiceOver. Không thay đổi dữ liệu thật hay triển khai lên tên miền.
