# Đánh giá sau khi đưa a97de9a lên production

19/19 kiểm tra công khai đạt. Trên Edge giả lập Pixel 7 và WebKit giả lập iPhone 13 đã thử đăng nhập ở trạng thái khách, vào Cộng đồng, Khám phá, xem địa điểm và rào đăng nhập của Chuyến đi. Phiên riêng chạy đúng mã nguồn web với Auth và Firestore emulator. Các liên kết dưới đây là ảnh **dữ liệu thử cục bộ** Pixel 7 ở 412 × 839. Không sao chép nội dung cá nhân từ production.

| Vị trí | Quan sát trước khi sửa | Ưu tiên và đích thiết kế |
| --- | --- | --- |
| [Lời mời](before/recipient.png) | Phản hồi trực tiếp cho biết bản thu gọn vẫn đơn điệu. Ảnh 44 px, nhiều đường kẻ và hàng chữ giống cài đặt. | P0. Dùng ảnh chuyến như tem trên nền bưu thiếp vẽ riêng, tên và ngày nổi bật, quyền chọn ngay, giữ bảng gọn. |
| [Thành viên](before/members.png) | Khối của chủ chuyến 280 px. Ảnh 199 px lặp ở trang khác, lặp cả avatar. Dòng trống và tiêu đề hàng đợi nói cùng một việc. | P0. Rút thành một lối mời và trạng thái chờ. Giữ quản lý, làm mới, nhận diện và thu hồi. |
| [Chuyến](before/trips.png) · [Hôm nay](before/today.png) | 373 và 308 px. Cùng ảnh bị phủ tối, lịch bị đẩy ra sau thanh đáy. | P1. Rút chiều cao ảnh, gom lối tắt và giữ các thao tác chính cao tối thiểu 44 px. |
| [Đã lưu](before/saved.png) · [Bộ sưu tập](before/collection.png) | Bốn ô vuông chiếm gần 390 px. Khi mở một bộ, các ô còn lại có thể mất ảnh, tạo khoảng trống lớn. | P1. Hiện dạng thư mục nhỏ bằng nhau, giữ đường dẫn, chọn nhiều, số mục theo dữ liệu hiện có. |
| [Kỷ niệm](before/memories.png) | Ảnh danh mục đang chiếm chỗ như ảnh cá nhân. Mỗi mục gần 400 px. | P1. Thu gọn hình minh hoạ, giữ nhãn nguồn, quyền riêng tư và ưu tiên ảnh cá nhân. |
| [Thông báo](before/notifications.png) · [Nhóm](before/chat.png) | Lời mời 181 px giữa các khối xám. Tệp đính kèm nhóm đã gọn. | P2. Giảm nền lặp, làm rõ chưa đọc, giữ thao tác và nội dung khi không còn quyền. |
| [Bản đồ](before/map.png) · [Tạo chuyến](before/create.png) · [Bình luận](before/post.png) | Vùng lớn dùng cho thao tác với bản đồ, nhập điểm đến hoặc hội thoại. | Giữ vùng thao tác, kiểm tra hồi quy. |

Kích thước là quan sát trên mẫu, mức dễ đọc là giả thuyết thiết kế. Kịch bản đầu chọn nhầm liên kết bài bị ẩn nên ngừng tại Cộng đồng. Đã kiểm tra lại từ Cộng đồng bằng đường dẫn bài ảnh do tài khoản thử tạo. Đường dẫn from=guide tự nhập ban đầu đưa về chế độ trống, cần kiểm qua nút Tạo chuyến riêng của cẩm nang.
