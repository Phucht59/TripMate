# TripMate Beta 2 · Ma trận nghiệm thu thị giác

Mỗi dòng có ảnh Target, Previous, New và các viewport bổ sung trong `index.html` của gói review. Mở ảnh riêng ở kích thước gốc để đối chiếu crop, rim, icon và căn hàng. `geometry-manifest.json` giữ ba nguồn hình học. Giá trị Target là ước lượng trên raster. Giá trị Web lấy từ DOM, gồm bounds, font, line-height, gap, padding, radius, border và cách đặt ảnh. Hai nguồn chỉ so theo tỷ lệ chuẩn hóa.

| PNG | Hạng mục nghiệm thu | Kiểm tra độc lập | Sai lệch có căn cứ |
| --- | --- | --- | --- |
| 01 · Community | Header, feed/context, hàng tác giả và CTA icon, ảnh Guide | Đo hero soạn, avatar, case bài chữ và bài Guide | Khác hình, handle, số bài. API bài chưa có tổng reaction hoặc bình luận. |
| 02 · Today | Hero, dock, timeline, profile/checklist/tiến độ | Đo hero, giữ chuyến khi đổi kích thước | Ngày, lịch và ảnh catalog dùng fixture local. Không có chi phí dự kiến từng stop. |
| 03 · Explore | Gutter, phân tầng filter, ảnh chủ đạo và card địa điểm | Đo hero/inset, kiểm tra scrim với nền trắng | Catalog và cover khác Target. |
| 04 · Place | Hình hai cột, thông tin thực tế, breadcrumb, bài liên quan | Route địa điểm và thử điều hướng Back qua Explore | Ca chính mở URL trực tiếp, Target mở từ bài. Dữ kiện trống ghi rõ. |
| 05 · Planner | Ngày, timeline, inspector và nút lưu | Đo bốn tab, resize hai chiều, sửa và retry | Fixture không có ảnh cho ý tưởng thiếu địa điểm và giá từng stop. |
| 06 · Expenses | Summary, tiền phải, tiến độ, giao dịch và cân đối | Phần trăm một dòng, 0/1/nhiều giao dịch và role | Không có lịch sử tất toán. |
| 07 · Saved | Browse, Select, tombstone và dock | Chọn và resize, giữ CTA khả dụng | Số bộ sưu tập và mục thay đổi theo dữ liệu. |
| 08 · Inbox | Cột hội thoại, bubble, thông tin và gửi | Nháp và attachment giữ khi resize | Chỉ có thời gian tin gần nhất của thread đang tải; không suy diễn role chat. |
| 09 · Profile | Identity, tabs, footprint, album, cover | Đổi tab trước resize và thử tên dài | Tiểu sử, tổng số tỉnh và một số chỉ số chưa có trường tương ứng. |
| 10 · OTP | Split-screen, ô, focus, paste và primary CTA | Paste sáu số từ ô thứ ba; luồng auth Emulator | Mã dùng trong thử UI paste không được gửi xác minh. |
| 11 · Privacy | Settings navigation, appearance, export/delete và stepper | Overview → Chi tiết → Back ở mobile; theme hệ thống | Quyền mặc định chỉ đọc, không dựng công tắc giả. |
| 12 · Viewer | Header chỉ đọc, unavailable, không lộ chuyến | Đăng nhập Viewer, mở planner được cấp và link bị chặn | Hai ảnh Web cho hai trạng thái được ghép trong Target. |
| 13 · Composer | Tabs, author, chọn địa điểm, attachment, footer | Đo modal, giữ nháp qua mode và viewport thấp | Nội dung và cẩm nang là fixture khác ảnh Target. |
| 14 · Post Detail | Media viewer, author, thread scroll, chat composer | 0/1/40 bình luận, ảnh ngang/dọc/vuông và ảnh hỏng | Giữ ảnh thật trong viewer bằng contain; có dải nền khi tỷ lệ khác. |
| 15 · Notifications | Chiều rộng drawer, dấu chưa đọc, nút theo sự kiện | Đo drawer, Escape và kiểm tra nền trang | API đánh dấu theo dòng. Create là mục bổ sung. |
| 16 · Share Preview | Hai cột, dữ liệu công khai và private, CTA | Mở ở 390×420 rồi trở lại desktop, giữ tab | Preview lấy từ server allowlist và lựa chọn trong form. |
| 17 · Conflict | Hai phiên bản, trường thay đổi, lựa chọn an toàn | Tạo 409 thật, dùng mốc mới, retry mất phản hồi | Đối chiếu các trường có nguồn server, giữ riêng private note. |
| 18 · Community Light | Chung anatomy với 01, rim và contrast sáng | Screenshot sáng, contrast shell và theme hệ thống | Ảnh chính Web lấy ở 1440×900 theo matrix gốc. |
| 19 · Planner Light | Chung anatomy với 05, vùng lựa chọn và inspector | Screenshot sáng, CTA và responsive như 05 | Ảnh chính Web lấy ở 1440×900 theo matrix gốc. |
| 20 · Mobile Community | Hàng tiện ích gọn, action icon, tab và bottom capsule | Shell ở 320/390, responsive matrix 360–430 | Mockup gồm chrome điện thoại, Web là viewport nội dung. |
| 21 · Mobile Today | Selector, hero, timeline và checklist gập | Resize qua ngưỡng CSS, giữ chuyến | Chrome iPhone và ảnh khác. |
| 22 · Mobile Explore | Filter gu cuộn, nơi đến, hero và carousel | Screenshot 360–430, không tràn trang, contrast trên ảnh | Card dùng ảnh catalog và taxonomy hiện có. |
| 23 · Expense Sheet | Số tiền, category grid, tùy chọn và CTA ở footer | Giá trị 480.000 ₫ và CTA khả dụng ở 390×420 | Input số nguyên bản bên cạnh giá trị VND đã định dạng. |

Mỗi màn hình dùng chung checklist trong HTML. Đánh giá tự động xác thực geometry, tương phản ở vùng đã đo và tương tác đã ghi nhận. Product Owner nghiệm thu độ phù hợp của vật liệu, crop, phân cấp và cảm nhận ở UI Review Gate.
