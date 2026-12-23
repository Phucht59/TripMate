# Lịch mang theo · Thay bản đã tải

23/12/2026 · F07, D03 · 569a2739 · Chạy từ src bằng `./scripts/check-m1.ps1 -Case offline` với dự án demo. Edge trên Windows, HTTPS cục bộ, 390 × 844 CSS px cho hộp tải. Không dùng dữ liệu người thật.

| Bước | Trước | Sau |
|---|---|---|
| Đã có bản ghi liên hệ “Quầy cũ”. Chọn điểm có ghi chú, nhập “Quầy xanh” và nhấn tải. Giữ yêu cầu đọc lịch chưa trả về. | Có thể sửa thành “Quầy đỏ”, bỏ chọn ghi chú và mở liên kết cũ. Khi yêu cầu xong, mở ở tab khác vẫn thấy “Quầy xanh” và ghi chú dù vừa bỏ chọn. [Ảnh](before.png) · [Kết quả lỗi](before.json) | Khóa lựa chọn và liên hệ, ẩn liên kết cũ, ghi rõ đang kiểm tra quyền và lịch. Chưa báo thành công. [Ảnh](replacing.png) |
| Hủy trước khi ghi trên máy | Không có nút hủy tải | Mở tab khác vẫn thấy “Quầy cũ”. Hộp giữ lựa chọn và liên hệ mới, trả focus cho nút tải. |
| Yêu cầu lại và nhận 503 | Chưa đo riêng | [Thấy lỗi bằng chữ](replace-failed.png). Tab khác vẫn đọc được bản cũ. Giữ nguyên dữ liệu đang nhập. |
| Đổi thành “Quầy đỏ”, bỏ chọn ghi chú rồi tải lại | — | Tab khác chỉ thấy liên hệ mới, ghi chú không có trong lịch mang theo. [Kết quả](after.json) |

Thanh tiến trình cho biết đã xong bao nhiêu trong ba bước chuẩn bị trang, kiểm quyền và ghi cục bộ. Không ước tính số byte. Có thể hủy trước bước ghi. Khi đã bắt đầu thay bản, chặn đóng và gửi trùng đến khi có kết quả giao dịch. Việc đăng ký trang ngoại tuyến có thể hoàn tất sau khi hủy, nhưng không được ghi lịch từ yêu cầu bị hủy. Mã lưu cũ vẫn kiểm tài khoản và phiên bản bản tải để tránh ghi đè khi tab khác thay đổi.

Bộ kiểm tra tiếp tục qua tải lại, mở lại, thử lại sau khi mất biên nhận chi riêng 125.000 ₫, thay lịch, thu hồi, đăng xuất, hết hạn và lỗi dung lượng. Hai lần gửi sau mất phản hồi cho đúng một dòng. Không gửi khoản chờ sau khi nhận thu hồi. Lúc hoàn toàn mất kết nối, thiết bị chưa thể biết thay đổi quyền trên máy chủ. Ảnh và kết quả ở đây không chứng minh hỗ trợ trên mọi thiết bị hoặc lưu bản đồ.
