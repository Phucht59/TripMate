# TripMate Beta 2 · Responsive Web

Các ngưỡng dưới đây là viewport CSS. Bộ review có 1920×1080, 1440×900 ở hai theme, 1366×768, 1280×720, 1024×768, 820×1180, 768×1024, 430×932, 390×844, 375×812 và 360×800. Kiểm tra tương tác bổ sung đi qua hai phía của các ngưỡng CSS.

| Bề mặt | Quy tắc phân bổ không gian |
| --- | --- |
| Điều hướng & workspace | Dưới 1024 dùng thanh trên và capsule đáy. Desktop có rail thu gọn hoặc sidebar mở. Từ 1600, rail thu gọn rộng 126 CSS px, dùng chung cho Trips, Inbox và Thông báo. Bốn tab chuyến giữ header cao tối thiểu 126 và vị trí nút chia sẻ. |
| Cộng đồng | Feed một cột trên mobile và tablet, kèm context panel ở desktop rộng. Từ 1280 chia 2,03:1. Từ 1600, nội dung feed lùi theo gutter chung, header 156 px và thanh soạn rộng theo cột. |
| Hôm nay | Hero và timeline đi trước trên mobile, checklist mở theo yêu cầu. Desktop có cột hồ sơ, checklist và tiến độ. Ratio ảnh truyền tải chiều cao nhưng `inline-size: 100%` cố định giới hạn tràn ngang khi đổi cửa sổ. |
| Khám phá & Địa điểm | Gutter chung, bề rộng tối đa 112 rem dành cho màn rất rộng. Ảnh nổi bật Khám phá ưu tiên chiều ngang, chữ có scrim theo vùng. Bộ lọc gu cuộn ngang ở màn hẹp, bộ chọn nơi đến vẫn độc lập. Địa điểm chuyển hai cột thành ảnh rồi thông tin. |
| Planner | Dưới 1200 inspector chuyển thành sheet, dùng cùng bản nháp và footer lưu. Dưới 768, nhóm ý tưởng thu gọn để ngày và timeline xuất hiện sớm, tab chuyến và ngày giữ dạng hàng ngang. |
| Chi phí | Trang dùng cùng `TripWorkspace` với Planner. Cột số tiền co theo giá trị, phần trăm dùng chữ số đều và giữ một dòng. Sheet ghi nhanh cuộn thân, giữ thao tác lưu trong footer. |
| Hồ sơ & Đã lưu | Hồ sơ có riêng chiều rộng đọc, avatar và hàng tab cuộn. Album giữ ba cột từ 1280, xuống hai hoặc một cột khi thiếu chỗ. Đã lưu giữ riêng mode Duyệt và Chọn nhiều, dock chọn được ưu tiên trước chat nổi. |
| Inbox | Từ 1280 có ba cột khi mở thông tin hội thoại, hai cột ở tablet/desktop hẹp, một màn hình tuyến hội thoại trên mobile. Khung chat giữ nháp theo tài khoản và hội thoại. Khi Visual Viewport phát hiện bàn phím che phần đáy, vùng chat co theo chiều cao đang nhìn và capsule tạm ẩn. |
| Cài đặt & Auth | Settings mobile đi qua hai route Tổng quan và Chi tiết. OTP dùng split desktop, một cột ở màn hẹp, cho phép dán mã. |
| Overlay | Dialog, drawer và sheet dùng chung vòng focus. Chi tiết bài giữ vùng ảnh và thread riêng trên desktop. Sheet mobile neo đáy theo Visual Viewport, cuộn nội dung với hành động ở footer. Share Preview dùng nhãn tab ngắn hơn trên mobile. |

Lượt kiểm thử cửa sổ thấp 390×420 mô phỏng phần màn hình còn lại khi nhập. Zoom native Edge 125% được kiểm tra trong profile thử độc lập và vượt qua ngưỡng shell 1024 px. Chứng cứ WebKit là browser emulation. Bàn phím hệ điều hành trên iPhone/Android thật vẫn cần xác nhận thiết bị.
