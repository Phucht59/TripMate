# M3 · Cộng đồng và nội dung có nguồn

Edge headless, màn hình mô phỏng, tài khoản và dữ liệu thử. Chỉ chạy web trên build cục bộ và trình giả lập Auth/Firestore của demo-tripmate-foundation. Các tệp ảnh là ảnh chụp từ sản phẩm, không phải thử nghiệm với người dùng thật. Xem các ca trong TRACE.csv. Chưa nghiệm thu M3.

## Chọn điểm từ cẩm nang · 22/12/2026 · 59d120f1

[Trước ở 1280](remix/first-1280.png) chỉ có ô ngày đi. [Sau ở 1280](remix/after-1280.png) đưa tác giả, giờ và điểm giữ lại vào cùng bước xác nhận. Sao cả chuyến giữ nguyên số bước. Bấm “Chỉ ngày này” một lần để chuyển phạm vi, bỏ từng điểm bằng ô chọn, đóng để trở về đúng bài. Dự tính riêng thu gọn. Đã sửa thanh xác nhận che chữ bằng vùng cuộn riêng [350](remix/after-350.png), [390 tối](remix/after-390.png). Cùng dữ liệu còn có 1440, 768. Không có tọa độ, giá hoặc giờ thì nói rõ. So theo 60 phút mỗi điểm, chưa tính thời gian đi đường. So với khoảng mở cửa tham khảo có nguồn, chưa có lịch nghỉ đột xuất.

- [Kết quả](remix/result.json) · Cẩm nang Hà Nội của tài khoản B. Hỏa Lò 07:30 ngoài khung tham khảo, cà phê 07:45 trùng 45 phút. [Chọn hai điểm](remix/chosen.png) ở ngày đầu và cuối, từ 27/02 đến 01/03/2027. [Lịch đã tải lại](remix/independent.png) giữ ngày giữa trống. Nhập dự tính nhóm 4 người, 1.555.500 ₫ và đi bộ. Editor và Viewer không nhận dữ liệu này. Không tạo thành viên, chặng đường hay bút toán.
- Mất phản hồi sau commit, thử lại cùng mã qua hai phiên chỉ một lượt tạo. Payload đổi trả 409. Hai phiên đồng thời sao một ngày khác chỉ thêm một lượt. Sửa bản sao không thay đổi nguồn. [Gỡ khi đang xem](remix/withdrawn.png) trả 404 lúc xác nhận, bỏ nội dung nguồn, giữ phần tự chỉnh, tra biên nhận thành công. [Đăng lại bốn phiên bản](remix/editions.json) không phục hồi ba bản đã gỡ.
- Chỉ bật trên demo bằng TRIPMATE_GUIDE_REMIX=on và hai emulator. Đặt off rồi khởi động lại để dừng tạo bản tùy chọn, ẩn dự tính và giữ đọc bản sao độc lập. Không chuyển dữ liệu cũ. Đọc chi tiết chuyến liên kết mới thêm một lần đọc tham chiếu ngoài tài liệu chung, thêm tối đa một lần đọc dự tính của chính chủ. Viewer bỏ qua cả hai. Không tăng lượt đọc danh sách để lấy dự tính.
- Còn mở trước phát hành. Header bản cũ có trường source mà quyền đọc Firestore gốc có thể trả về sau thu hồi. Cần phương án chuyển đổi và kiểm quy tắc trên dữ liệu cũ được duyệt, chốt chính sách giữ bản sao sau thu hồi. Thử nghiệm hiện tại chỉ giữ hoạt động được sao độc lập và kiểm lại ghi công mỗi lần đọc. Chưa chạy khôi phục T25.

[Kiểm thử](remix/tests.txt) 111 web, 8 môi trường, 73 API và đồng bộ token đạt. Đã tạo OpenAPI, chạy typecheck, lint và build thành công. Lệnh tái hiện qua scripts/check-m1.ps1 với -Case remix hoặc -Case withdrawal.
