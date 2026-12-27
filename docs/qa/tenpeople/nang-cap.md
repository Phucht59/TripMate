# TripMate · Kiểm tra lại sau nâng cấp

Ngày 27/12/2026 · Mã nguồn thử nghiệm `7fc3c135` · Microsoft Edge 159.0.4402.78

[Báo cáo trước nâng cấp](index.html) · [Kịch bản 10 tài khoản](../../../src/scripts/tm94/tenpeople.mjs)

## Cộng đồng và Lịch trình

Trên màn hình 320 × 700, bài đầu trong Đang theo dõi bắt đầu ở 161 px, cao hơn 95 px so với bản cũ. Thử danh sách trống, một tác giả và hai tác giả. Sau khi đổi tab rồi tải lại, chỉ có bài từ hai tác giả đã theo dõi. [Màn hình rộng](sau-nang-cap/following-wide.png) không còn tiêu đề gợi ý trống.

| Chưa theo dõi | Một tác giả | Hai tác giả | Menu tạo nhanh |
|---|---|---|---|
| ![Gợi ý](sau-nang-cap/before-follow.png) | ![Một bài](sau-nang-cap/following-small.png) | ![Hai bài](sau-nang-cap/following-many.png) | ![Bốn lựa chọn](sau-nang-cap/add-menu.png) |

Cảnh báo trùng 30 phút xuất hiện trước nhóm công cụ. Cả 10 tài khoản thấy giờ mới 10:30. Bạn đồng hành chỉ xem được ghi chú chung. Màn hình chi tiết nêu vai trò người đổi giờ.

| Trùng giờ | Sắp xếp | Bạn đồng hành | Chi tiết đổi giờ |
|---|---|---|---|
| ![Trùng giờ](sau-nang-cap/overlap.png) | ![Công cụ](sau-nang-cap/arrange-open.png) | ![Lịch](sau-nang-cap/companion.png) | ![Giờ mới](sau-nang-cap/change-preview.png) |

## Chi phí, quyền và tin nhắn

- [Chọn người chia](sau-nang-cap/no-selection.png) khóa lưu khi bỏ hết lựa chọn ở nhóm 2 và 10 người. Chọn lại Cả nhóm phải là thao tác chủ động. Phần lẻ hiển thị theo người nhận phần chia.
- [Cân đối](sau-nang-cap/multi-currency.png) tách từng tiền tệ. Đối chiếu 5.680.502 ₫ và 23,45 USD chi chung. Khi người nhận xác nhận khoản chuyển 647.900 ₫, Kiên còn được nhận 15,63 USD. Tranh chấp giữ nguyên số dư.
- [Đổi vai trò](sau-nang-cap/role-confirm.png) hiển thị khoản còn nợ cùng hệ quả của việc đổi quyền. Hủy giữ vai trò cũ. Xác nhận tắt quyền truy cập sổ, giữ hai khoản nợ và quyền chat hiện có.
- [Tin riêng và tin nhóm](sau-nang-cap/message-sources.png) có nhãn riêng. Cửa sổ mất tiêu điểm, tab ẩn hoặc mã tin không khớp đều không đánh dấu đã đọc. [Sau khi xem tin riêng](sau-nang-cap/notices-after-read.png) tin nhóm vẫn chưa đọc.

## Phương pháp và giới hạn

Có 99 tình huống trong kịch bản 10 tài khoản và 46 ảnh được đo. Không phát hiện ảnh hỏng hay tràn ngang trong các ảnh đó. Thử với tài khoản tách biệt trên Firebase Emulator, kiểm tra số dư bằng phép tính độc lập. Mất tiêu điểm và tab ẩn được mô phỏng. Kích thước điện thoại do trình duyệt mô phỏng.

Giờ và giá vé Bảo tàng Quảng Ninh được đối chiếu với [cổng du lịch Quảng Ninh](https://travel.quangninh.gov.vn/article/bao-tang-quang-ninh-bieu-tuong-than-da-giua-long-ha-long-2d1), vị trí theo [OpenStreetMap](https://www.openstreetmap.org/node/5395107122). Chưa xác minh thực địa.

Kịch bản có sẵn không đo mức độ hài lòng hoặc mức phù hợp của gợi ý qua nhiều phiên tự chọn. Cần dữ liệu sử dụng có sự đồng ý để kết luận về các chỉ số đó.
