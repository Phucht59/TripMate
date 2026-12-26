# Phân tích trước khi thiết kế lại TripMate

Bản gốc `9cae8add`, web React cho người đang tìm nơi đi, bạn lập kế hoạch, người tham gia và trưởng nhóm. Nguồn là mã tại máy, hình đã ghi của DISC-2 và dữ liệu thử cục bộ. Đây là đánh giá trải nghiệm theo tác vụ. Chưa có phỏng vấn hay chỉ số chuyển đổi khách thật.

## Việc cần giải quyết

| Khi người dùng muốn | Vướng mắc và bằng chứng | Hướng sửa và cách kiểm |
|---|---|---|
| Lướt nhanh, đổi gu, xem lý do | [390](../discovery-v2/viewport/light-390.png) và [1440](../discovery-v2/viewport/light-1440.png) bắt đầu ảnh tại 242 và 266 px. Hàng gợi ý có khoảng trống lớn. Hình lưu riêng và lưu địa điểm trông giống nhau. | Đưa tác vụ vào cùng cụm, giữ tên thao tác, phân biệt mục tiêu lưu. Đo lại tọa độ, vùng nhấn, phím và số thẻ truy cập được. |
| Xem đúng điều muốn làm | [Ảnh chi tiết](../discovery-v2/journey/1440-open.png) có hai thao tác cùng mức, “Thêm vào Ý tưởng” chưa nêu nhóm nhận. Nút lưu của thẻ mở bảng chứa thêm hai bảng. | Làm rõ đích đến khi lưu, gỡ lớp hộp thoại trung gian cho ý tưởng đơn. Giữ nguồn, ngày kiểm và chọn quán khi có nhiều lựa chọn. |
| Chọn chuyến và ngày | [Bảng thêm vào chuyến](../discovery-v2/journey/390-plan.png) lặp tên, cắt ngày trong ô chọn. Trường giờ trống, chỉ được gợi ý sau khi trùng giờ. | Xem được tên, vai trò, ngày chuyến và phạm vi chia sẻ. Đưa ra giờ trống có căn cứ từ lịch đã kiểm, tự chọn mới lưu. Cho phép giữ ý tưởng chưa chốt giờ. |
| Đang đi, mở lịch để tìm điểm tiếp | [Lịch](../discovery-v2/journey/390-added.png) dành gần nửa màn cho công cụ ngay khi có một hoạt động. Khó phân biệt thời gian đã nhập và thời lượng mặc định. | Tách điều khiển nhóm khỏi trục giờ. Giữ dấu cảnh báo, tiền, khóa giờ, chức năng cho từng vai trò. Đối chiếu cả Hôm nay, Chuyến đi, Đã lưu và Cộng đồng. |
| Làm mới khi ít nguồn | `rank.ts` tính theo 20 mục dù `serve` có thể cắt trang ngắn. `feed.ts` chạy chọn và sắp xếp cả nhóm cho từng thẻ chỉ để lấy lý do. | Tính đa dạng theo độ dài trang thực, vẫn so các thẻ kề nhau qua ranh giới trang. Đo cùng dữ liệu, giữ lọc quyền và không thêm lượt đọc. |

## Phương án hình ảnh

Ảnh là trọng tâm. Dấu riêng của TripMate là trục hành trình từ chấm địa điểm đến mốc giờ. Màu cam đánh dấu lựa chọn và hành động tiếp theo. Dùng nhịp 4, 8, 12, 16, 24, 32 px. Dùng cùng họ Inter Variable có sẵn, cỡ tiêu đề 24–32, nội dung 16–17, siêu dữ liệu 13–14, số giờ thẳng cột. Nút chính trên màn cảm ứng hướng tới vùng nhấn 44 × 44 CSS px. Giữ chuyển động ngắn, tôn trọng giảm chuyển động. Không thêm phông, lớp mờ che ảnh, bộ giao diện hay tệp ngoài.

| Vai trò | Sáng, tương phản trên nền | Tối, tương phản trên nền |
|---|---|---|
| Nền | #FFFFFF | #121719 |
| Văn bản | #182329 · 16,02 | #F5F7F7 · 16,80 |
| Chú thích | #53616A · 6,39 | #B7C3C8 · 10,03 |
| Tác vụ | #B63D14 · 5,73 | #FF9A72 · 8,70 |
| Nhóm phụ | #F1F4F5, chữ phụ 5,78 | #20282D, chữ phụ 8,31 |

```
Điện thoại                   Màn hình rộng
TripMate      tiện ích       TripMate      điều hướng      tiện ích
Tìm nơi     lọc  bản đồ      Khám phá     tìm kiếm     lọc  bản đồ
loại nội dung   làm mới      loại nội dung            gợi ý  làm mới
ảnh        ảnh               ảnh          ảnh       ảnh     ảnh ...
việc làm   việc làm          việc làm     việc làm  ...
địa danh   địa danh          địa danh     địa danh  ...
điều hướng
```

Tôi chọn cách phân cấp của [Apple, Layout, Visual hierarchy](https://developer.apple.com/design/human-interface-guidelines/layout) với nguyên tắc “Order content by relative importance.” và thành phần chọn theo ngữ cảnh gợi từ Material. Dùng các điều khiển web gốc, biểu tượng Lucide và Inter của dự án. Các mã màu, kích thước và cách bố cục trên là phương án riêng. Bỏ phương án ảnh bìa chiếm cả màn hình vì [đối chứng hiện có](../discovery-v2/UX.md) cho thấy ít lựa chọn hơn lúc mới mở. Giữ thông tin quan trọng khi thu gọn, chỉ hiện hành động phù hợp quyền và trạng thái.

## Phạm vi nghiệm thu

Kiểm giao diện trước và sau trên máy, màu sáng và tối, chữ lớn, khung hẹp, bàn phím, thao tác lưu riêng và lịch nhóm, gợi ý khi hết nguồn, ngày bận, trùng lịch, chọn giờ và thử gửi lại. Kiểm hiệu năng xếp hạng với cùng tập và số lượt ghi. Phiên bản nằm ở máy, không phát hành trong đợt này.
