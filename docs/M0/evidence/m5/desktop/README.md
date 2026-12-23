# Từ thảo luận đến lịch bằng bàn phím

23/12/2026 · d0cce040 · D03.03 và D03.05 · Thiết bị Windows, dữ liệu demo cô lập.

[Trước](before.json) · [Sửa nhãn](labels.json) · [Đo trên Edge có cửa sổ](result.json) · [Kiểm tra bình luận trên bốn trình duyệt](discussion.json)

## Lỗi đã tái hiện

- Trên [giao diện cũ](before.png), dòng chữ “Thêm vào lịch” và “Gắn điểm” khác với tên Windows cung cấp cho công cụ hỗ trợ. axe báo hai nút vi phạm label-content-name-mismatch. Tên mới bắt đầu bằng chữ nhìn thấy, kèm đúng địa điểm hoặc ngữ cảnh. Vùng bình luận có vai trò nhóm. [Bản sửa tiếng Việt](discussion.png) và [tiếng Anh](english.png) giữ nguyên bố cục. Nhãn “Rủ nhóm” có thêm mô tả tên nơi trong bình luận.
- Ở 390 px, viền của nút lịch sát mép vùng cuộn [bị cắt bên phải](ring-before.png). [Sau sửa](en-390.png), nới vùng cuộn 5 px mỗi bên và bù khoảng đệm để nội dung không dịch. Vẫn một lần Enter để mở lịch, Escape quay về đúng nơi. Không gửi lời mời hay ghi lịch trong phép thử này.

## Kết quả

- [Bài mẫu](vi-1440.png) có nơi gắn ở bài, một nơi trong danh mục và một điểm hẹn dài nhập tay ở bình luận. Các ảnh [1280](vi-1280.png), [768](vi-768.png), [390](vi-390.png) và [350 px](vi-350.png) cùng nội dung. Kích thước mô phỏng. Edge, Firefox, WebKit và Chrome, tiếng Việt tối và tiếng Anh sáng, giảm chuyển động. 40 lượt, sáu điều khiển mỗi lượt, không thiếu vùng chạm 44 × 44 CSS px hay khoảng ngang dành cho viền. Cả 40 lần đi vào bảng lịch và trở về đúng nút, giữ nguyên bản nháp và chênh lệch cuộn làm tròn bằng 0. Ở 350 px còn thử mở riêng cả hai nơi qua Rủ nhóm và thoát. 10 lần quét axe trên Edge không báo lỗi hay mục cần xem lại.
- Windows UI Automation trên Edge 159.0.4402.72, màn hình 1920 × 1080, 144 Hz, cửa sổ nội dung 1478 × 791 CSS px, DPR 1,25. Truy vấn phần tử đang có focus trong tài liệu TripMate ở tiến trình QA. 18 điểm có tên, nhận focus và nằm trong khung nhìn. Đã kiểm tra trạng thái nút Tạo sau khi đóng, nguồn đang chọn, Thích, trường bình luận, bộ tìm địa điểm và [bảng lịch](sheet.png). Không bật trình đọc màn hình toàn hệ thống. Dữ liệu UI Automation chưa xác nhận cách phát âm, cách đọc mô tả hay trải nghiệm người dùng thực.
- Năm lượt axe 4.14.1 trên cửa sổ Edge không còn vi phạm ở các quy tắc đã quét. Đo bổ sung ba vùng ở [Tạo](create.png), thấp nhất 7,454 trên 1. Với [tìm địa điểm](search.png), một dòng có phần lộ ra đạt 14,737 trên 1. Tất cả hộp chữ của hai dòng còn lại nằm sau bảng. Ngay khi đóng bảng, đo lại cả ba bằng mặt nạ điểm ảnh, thấp nhất 10,005 trên 1.
- Mở và đóng Tạo bằng phím 10 lần mỗi chế độ, sau khi đã tải bảng tin. Giao diện sáng có chuyển động cho 873 khoảng khung hình, trung vị 6,9 ms, p95 7,2 ms, một khoảng 48,6 ms vượt 16,7 ms. Giao diện tối giảm chuyển động có 576 khoảng, cùng trung vị và p95, cao nhất 7,5 ms. Cả 40 lần bấm đều đúng trạng thái bảng và focus ở callback khung tiếp theo. Đây là phép đo requestAnimationFrame, chưa đo INP, máy yếu, bàn phím ảo hay Safari trên điện thoại thật.

## Chạy lại

Từ src, chuẩn bị môi trường theo [hướng dẫn](../ban-giao.md) gồm axe-core 4.14.1. Lần lượt chạy `./scripts/check-m1.ps1 -Case discussion` và `./scripts/check-m1.ps1 -Case desktop`. Ca đầu cần trình duyệt Playwright WebKit, Firefox và các kênh Edge, Chrome đã cài. Ca sau cần Windows, PowerShell, Edge có cửa sổ và để focus trong cửa sổ kiểm thử. Cả hai chỉ dùng dữ liệu demo. Các tệp kết quả lần lượt ở .local/m1/discussion và .local/m1/desktop.
