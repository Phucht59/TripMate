# Web Trip Workspace

## Yêu cầu và thứ tự triển khai

Ảnh tham chiếu mô tả màn Trip của người lập chuyến. Người dùng nhận diện đúng Trip, chọn ngày, xem giờ và hoạt động, sửa rồi phân biệt rõ nháp với phần đã lưu. Bố cục đích dùng side nav, tìm kiếm thật, bìa theo điểm đến, day rail, timeline có cột giờ, lịch, Saved Places và bài Community đã phát hành. Màn nhỏ chuyển sang thanh ngày cuộn và navigation đáy. [B16 UC-05–12, WF-01–03](../decisions/B16-local-trip-workflow.md) · [Traceability Web V1](../qa/WEB-V1-TRACEABILITY-MATRIX.md)

1. Nối bố cục B16 với bản web đăng nhập fixture. Dùng repository hiện hành cho tìm kiếm, Saved, grant và Community. Chỉ hiển thị cột bài viết khi đủ chiều rộng và membership sẵn sàng.
2. Hiển thị timeline, điều hướng ngày, giờ, activity state và tiến độ xác nhận. So sánh UI và trạng thái ở desktop, tablet và mobile. Kiểm tra lại draft, Save, Cancel, move, reorder, Today, mất mạng và B15 migration qua các verifier hiện có.
3. Đối chiếu các nghiệp vụ còn mở trong B16 và Web V1. Tập trung ngày/giờ cố định, cảnh báo draft khi rời màn, quyền đọc, ghi chú cá nhân theo contract và kết quả khi phiên hoặc nguồn hết điều kiện. Tiếp tục các phần sản phẩm trong ma trận Web V1 và hoàn thiện kiểm thử trực quan theo mỗi màn.
4. Đo release thực tế. Đối chiếu kích thước asset, dữ liệu tải đầu màn, truy vấn và egress với baseline. Xác nhận long title, danh sách nhiều ngày, keyboard focus và layout khi trình duyệt tăng cỡ chữ.

## Điều kiện nghiệm thu theo màn

| Vùng | Điều kiện |
| --- | --- |
| Bìa Trip | Tên, điểm đến, thời gian theo dữ liệu thật. Tiến độ tính từ các activity đã xác nhận, gồm cả ngày và unscheduled. Skipped không tính là hoàn thành. |
| Lịch trình | Ngày không được suy ra khi Trip chưa có ngày. Giờ thiếu hiển thị riêng. Thứ tự đọc và thao tác edit, move, reorder, delete dùng editor đã có. |
| Draft | Apply giữ riêng thay đổi. Save có receipt. Cancel không làm thay đổi plan đã xác nhận. Today đọc confirmed plan. |
| Cột ngữ cảnh | Lịch chọn ngày đang xem. Saved mở đúng thư viện và thêm place đã chọn vào draft. Stories chỉ hiển thị nội dung có quyền đọc, dùng tối đa ba kết quả đầu cùng query Community. |
| Quyền và hạ tầng | VIEW tiếp tục đọc projection B10. Firebase fixture chỉ dùng Emulator loopback. Cùng origin HTTPS và dữ liệu B15 vẫn theo hợp đồng B16. |

## Tài sản

`app/assets/trips/singapore-cover.jpg` là ảnh bìa điểm đến và được đóng gói cùng app. Ảnh không nằm trong dataset STB, do đó không mở rộng quyền ảnh Place, prepared snapshot hay Viewer projection. Nguồn do Mustang Joe chụp ngày 01/11/2024, Wikimedia Commons đã xác minh Flickr CC0. TripMate thu nhỏ và nén lại ảnh. [Ảnh gốc và thông tin cấp phép](https://commons.wikimedia.org/wiki/File:Gardens_by_the_Bay,_Singapore_(54150067279).jpg) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
