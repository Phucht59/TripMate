# M11 · Nhật ký cá nhân và ấn bản

Trên Auth và Firestore Emulator, tài khoản chủ chuyến, người cùng đi, Viewer và một người chưa có lần ghé dùng phiên độc lập. [Kết quả tổng kết](recap.json) · [Đồng thuận](consent.json) · [Sao chép](remix.json).

- Mời viết nhật ký sau chuyến, cho bỏ qua. Nguồn riêng gồm những lần ghé người dùng xác nhận và không lấy ghi chú trong album. Dòng thời gian có ngày riêng, danh sách điểm nhận diện không trùng. Có thể chọn thứ tự điểm và chuyển ảnh lên bìa. Khoảng cách là đường thẳng, chặng khuyết không được nối bù. Chưa tổng hợp khi có hơn 250 lần ghé.
- [Hình dọc](portrait.png) và [hình ngang](landscape.png) là tệp xuất được từ trình duyệt. Dùng minh họa mặc định, chỉ cho chọn ảnh của chính người tạo đã cho phép dùng trong tổng kết. Tiêu đề và lời kể cần bật riêng. Không gắn ghim, lịch có ngày chính xác, tên tác giả hay sổ vào hình. Người dùng cần kiểm tra chữ và ảnh trước khi tải. Không thể thu hồi bản đã lưu độc lập.
- Kiểm lại quyền trước dựng, sau dựng và khi tải. Thử hạ quyền ảnh từ tổng kết xuống album nhóm sau xem trước. Trình duyệt xóa hình xem trước và không tải. Yêu cầu chia sẻ bản cũ trả 409. Đồng ý lại yêu cầu chọn lại ảnh. Bản đã chia sẻ tự lọc ảnh khi bị thu hồi.
- [Nháp cộng đồng](post.png) bắt đầu riêng tư. Chỉ chuyển các điểm được chọn. Chọn bài, danh sách hoặc nhật ký. Đã thử gửi một điểm sang trình soạn, nội dung trống, không mang lời kể và không tự đăng. Tạo cẩm nang theo các điểm đã chọn qua trình soạn riêng. Cảnh báo tên có dấu hiệu số điện thoại, mã vé, mã đặt chỗ hoặc địa chỉ riêng chỉ là gợi ý rà soát.
- Kiểm thử riêng các luồng recap, consent và remix trên Edge. Còn cần nối một hành trình bốn tài khoản với cùng một ấn bản, đo trên Pixel, thử xóa ảnh gốc ở giữa các bước, giữ lựa chọn khi đổi tab và rà lại các hoạt động đã bỏ lỡ.

Chạy từng ca bằng scripts/check-m1.ps1 -Case trong thư mục src. Bản web và API cục bộ đã chạy typecheck, lint, 156 kiểm thử web, 8 kiểm thử Node, 134 kiểm thử API và kiểm tra đồng bộ hợp đồng trước phần M12.

## R01 · Trở lại nháp khi chuyển màn

Từ e7ec8ad1, đã tái hiện rủi ro mất lựa chọn do trình soạn bị đóng khi chuyển màn. Lưu các lựa chọn trong bộ nhớ phiên theo tài khoản, chuyến và phiên bản thành viên. Giữ ID cùng phiên bản ảnh, đọc lại quyền rồi mới hiện tên và ảnh. Nếu chưa tìm lại được ảnh, người dùng tải thêm hoặc chủ động bỏ liên kết. Nháp lưu trên máy chủ vẫn là bản phục hồi sau tải lại.

[Kiểm tra](tabs.json) bằng check-m1.ps1 -Case recap đã giữ tiêu đề, ảnh, nơi yêu thích qua Album nhóm và Bản đồ dấu chân. Tự xác nhận ghé không được suy từ lịch. [Danh sách riêng](unconfirmed.png) chỉ lấy các lần hẹn chưa đánh dấu hoặc đã bỏ qua trong lịch, có lối lưu lại địa điểm. Ảnh kiểm tra trước khi bổ sung ngày và giờ hẹn để phân biệt những lần ghé cùng nơi. Chưa đổi hợp đồng lưu nháp. Nếu cần lùi, trả lại trình soạn cũ và kiểu recapNotes cùng lúc.

## Tái sử dụng theo ấn bản

Từ cffaa03a, có thể chọn nhanh một điểm, một ngày hoặc cả lịch trong cùng bản xem trước. So với tự bỏ chọn từng điểm còn lại, chỉ cần một thao tác để thu lịch về đúng một điểm, giữ nguyên luồng xác nhận. [Chọn một điểm](../m12/regression/one.png) · [remix](../m12/regression/remix.json) · [gỡ nguồn](../m12/regression/access.json). Bản xem trước nêu múi giờ, những dữ kiện cần kiểm và phần không sao chép. Không ghi lại thành viên hay tiền. [Ca bốn tài khoản](../m12/journeys/journey-review.json) kết thúc chuyến bằng API. Người đọc WebKit nhận hai điểm đã lọc. Ảnh bị rút, đặt chỗ và sổ cũ không đi theo.
