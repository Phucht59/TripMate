# M11 · Nhật ký cá nhân và ấn bản

Trên Auth và Firestore Emulator, tài khoản chủ chuyến, người cùng đi, Viewer và một người chưa có lần ghé dùng phiên độc lập. [Kết quả tổng kết](recap.json) · [Đồng thuận](consent.json) · [Sao chép](remix.json).

- Mời viết nhật ký sau chuyến, cho bỏ qua. Nguồn riêng gồm những lần ghé người dùng xác nhận và không lấy ghi chú trong album. Dòng thời gian có ngày riêng, danh sách điểm nhận diện không trùng. Có thể chọn thứ tự điểm và chuyển ảnh lên bìa. Khoảng cách là đường thẳng, chặng khuyết không được nối bù. Chưa tổng hợp khi có hơn 250 lần ghé.
- [Hình dọc](portrait.png) và [hình ngang](landscape.png) là tệp xuất được từ trình duyệt. Dùng minh họa mặc định, chỉ cho chọn ảnh của chính người tạo đã cho phép dùng trong tổng kết. Tiêu đề và lời kể cần bật riêng. Không gắn ghim, lịch có ngày chính xác, tên tác giả hay sổ vào hình. Người dùng cần kiểm tra chữ và ảnh trước khi tải. Không thể thu hồi bản đã lưu độc lập.
- Kiểm lại quyền trước dựng, sau dựng và khi tải. Thử hạ quyền ảnh từ tổng kết xuống album nhóm sau xem trước. Trình duyệt xóa hình xem trước và không tải. Yêu cầu chia sẻ bản cũ trả 409. Đồng ý lại yêu cầu chọn lại ảnh. Bản đã chia sẻ tự lọc ảnh khi bị thu hồi.
- [Nháp cộng đồng](post.png) bắt đầu riêng tư. Chỉ chuyển các điểm được chọn. Chọn bài, danh sách hoặc nhật ký. Đã thử gửi một điểm sang trình soạn, nội dung trống, không mang lời kể và không tự đăng. Tạo cẩm nang theo các điểm đã chọn qua trình soạn riêng. Cảnh báo tên có dấu hiệu số điện thoại, mã vé, mã đặt chỗ hoặc địa chỉ riêng chỉ là gợi ý rà soát.
- Kiểm thử riêng các luồng recap, consent và remix trên Edge. Còn cần nối một hành trình bốn tài khoản với cùng một ấn bản, đo trên Pixel, thử xóa ảnh gốc ở giữa các bước, giữ lựa chọn khi đổi tab và rà lại các hoạt động đã bỏ lỡ.

Chạy từng ca bằng scripts/check-m1.ps1 -Case trong thư mục src. Bản web và API cục bộ đã chạy typecheck, lint, 156 kiểm thử web, 8 kiểm thử Node, 134 kiểm thử API và kiểm tra đồng bộ hợp đồng trước phần M12.
