# TripMate Beta 2 · Component Acceptance Matrix

`components.html` có 20 bảng Target / Previous / New. Mỗi hình là crop PNG độc lập, mở được ở độ phân giải gốc. `geometry-manifest.json` lưu bounds, chuẩn hóa theo viewport, row typography, border, padding, gap, material, image fit và trạng thái tương tác thực tế. Target chỉ có raster, nên phần typography và material của Target được mô tả trực quan.

| Component | Tiêu chí xem xét bằng ảnh và tương tác |
| --- | --- |
| Sidebar item | Hình dáng vùng chọn, khoảng icon và nhãn, keyboard focus rõ. |
| Navigation rail | Chiều rộng 126 px ở 1920 px. Vị trí icon và trạng thái active liền mạch giữa các tab chuyến. |
| Segmented control | Vùng chọn có vật liệu riêng, giữ nhãn đọc được khi đổi kích thước. |
| Primary CTA | Vùng tint coral, đọc rõ trên theme sáng/tối, phân biệt disabled và focus. |
| Social Post Card | Display name, handle, giờ đăng, nội dung và địa điểm đọc theo thứ tự, menu phục vụ mở bài và hồ sơ. |
| Living Guide Attachment | Ảnh, tên, metadata và hành động có phân cấp. Cùng thành phần trong bài và Composer. |
| Destination Card | Hình ảnh vẫn chiếm phần lớn diện tích. Scrim tập trung vào caption với tương phản kiểm tra được. |
| Timeline Activity | Nhóm thời gian, giờ, tiêu đề, connector, trạng thái chưa lên lịch. |
| Selected Activity | Material riêng, giữ focus ring bàn phím và nổi bật node. |
| Activity Inspector | Ảnh, tên hoạt động, disclosure lịch, hai trường ghi chú, CTA cố định. |
| Profile Identity | Avatar 216 px ở wide desktop, tên và metadata cân đối. |
| Trip Album | Ảnh ưu tiên, tiêu đề và quyền riêng tư phía trên, action phía dưới. |
| Chat Bubble | Tin đến và tin gửi có hình dáng, avatar, metadata và giới hạn độ rộng phù hợp. |
| Chat Attachment | Thumb, tên và loại tài liệu có nguồn, giữ quyền truy cập. |
| Notification Row | Icon sự kiện, tin chưa đọc, timestamp và hành động đúng khả năng hiện tại. |
| Composer | Giữ 920 px ở desktop rộng, author và audience rõ, tab giữ bản nháp, footer dùng được ở 390×420. |
| Post Detail Discussion | Modal giữ khung, thread và composer được đo bên trong. Ảnh ngang, dọc, vuông không bị ép crop trong UI; 0/1/40 bình luận không chặn nhập. |
| OTP Card | Emblem xác minh, sáu ô, lỗi và focus, dán mã và giữ cơ chế xác thực. |
| Currency Input | Chỉ một vùng hiển thị 480.000 ₫, FormData chứa 480000. Alert và validation giữ với đầu vào không nguyên. |
| Mobile Bottom Navigation | Hit area, trạng thái chọn, last item và safe area, app bar trên có menu phụ. |

Sai lệch còn lại ghi cạnh từng crop. Các khả năng chưa có dữ liệu hoặc API nằm trong [Functional Gap Register](TRIPMATE-FUNCTIONAL-GAP-REGISTER.md).
