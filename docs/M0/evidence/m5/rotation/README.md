# Tạo nhanh khi xoay màn hình

23/12/2026 · D03, mẫu M23 ở màn 14.09 · 6f6e197c · Windows, Playwright trên trình duyệt chạy ẩn. Dữ liệu thử ở /community. Chạy trong src bằng `./scripts/check-m1.ps1 -Case rotation`.

Dùng bàn phím mở Tạo nhanh từ 390 × 844, End tới “Viết cẩm nang”. Thu xuống 568 × 240 trong lúc bảng đang mở. Đo phần còn lại quanh liên kết, kiểm vị trí có thực sự nhận thao tác, thử Home rồi End, về dọc và chuyển sang thanh điều hướng desktop 1440 × 900. Đổi thanh phải đóng bảng và đưa focus tới nút Tạo đang hiện.

| Trình duyệt | Mục cuối bị cắt | Mục cuối sau sửa | Khoảng trống nhỏ nhất ở Home sau sửa |
|---|---|---|---|
| Edge | [10 px](before-edge-short.png) | [còn 4 px](after-edge-short.png) | 4 px |
| Chrome | [10 px](before-chrome-short.png) | [còn 4 px](after-chrome-short.png) | 4 px |
| Firefox | [10 px](before-firefox-short.png) | [còn 4 px](after-firefox-short.png) | 4 px |
| WebKit | [10 px](before-webkit-short.png) | [còn 4 px](after-webkit-short.png) | 4 px |

Cả chế độ thường và giảm chuyển động đều cho kết quả trên. Chỉ chụp chế độ thường. [Phép đo ban đầu](hidden-trigger.json) tính tâm từ nút ẩn ở một số kích thước nên không dùng để đánh giá điểm neo. [Đo lại trước sửa](before-result.json) và [sau sửa](after-result.json) dùng đúng nút hiện. [Bản sửa đầu tiên](partial-home.json) để Home thiếu 3 px ở Edge, Chrome và WebKit. Bản cuối cuộn riêng danh sách khi đổi kích thước hoặc đổi focus. Dọn bộ quan sát và sự kiện khi đóng. Khi co màn hình và nhấn Home, trang bên dưới giữ nguyên vị trí ở đầu bảng tin trong phép thử này.

## Chi phí bố cục

Trên Edge, kiểm riêng ở 1440 × 900 và 390 × 844, mỗi cỡ hai chế độ, mỗi chế độ 8 lần mở và đóng. Dùng chênh lệch LayoutCount của CDP trong khoảng từ trước phím Enter tới khi bảng ổn định. Trước sửa cả 32 lần mở đều có 4 lượt bố cục, sau sửa đều có 2. Bảng bám trực tiếp bằng mép trên hoặc dưới sau khi đọc chiều rộng. Tránh đo lại chiều cao và vị trí ngay sau khi cập nhật kiểu.

Khoảng giữa các lần gọi requestAnimationFrame ở phân vị 95 là 7,2 ms trước và 7,2–7,3 ms sau. Khoảng lớn nhất 55,4 ms trước, 41,7 ms sau. Số khoảng trên 33,4 ms tăng từ 2 lên 4 trên toàn bộ lượt mở và đóng. Có giảm lượt tính bố cục, chưa đủ bằng chứng kết luận hoạt ảnh mượt hơn. Cần kiểm lại cảm ứng, thiết bị cấu hình thấp, đọc màn hình và Safari thực.

Hồi quy bằng `-Case motion` trên cùng mã. [24 tổ hợp và 8 lượt Back](motion.json) đạt trên Edge, Chrome, Firefox và WebKit. Kiểm cả bốn lựa chọn, vùng thao tác tối thiểu 44 × 44, viền focus và đóng bảng khi quay lại.
