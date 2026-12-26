# Dữ liệu quản trị trên máy thử

Chạy trong thư mục `src` bằng `pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite admin`. Chỉ dùng dự án demo, đăng nhập nhiều phiên trình duyệt và khóa truy cập giả lập. Lệnh tạo lại kho thử mỗi lần chạy. Mục tiêu là kiểm chứng hành vi và số học. Không suy số người dùng hay chi phí hạ tầng thật từ bài thử.

## Vận hành

Vào `/admin/operations` với vai trò vận hành toàn quốc. Các bộ đếm yêu cầu API tách theo chức năng, loại trừ trang quản trị, không lưu đường dẫn hay dữ liệu người gọi. Một cửa sổ gồm tối đa 60 phút của tiến trình hiện tại. Khởi động lại xóa cửa sổ này. Số tác vụ chờ, đang xử lý và lỗi được đếm từ Firestore. Lượt thử lại cộng phần vượt một lần thử của tối đa 200 tác vụ mới nhất còn trong hàng đợi.

VH-03 và VH-04 lấy kết quả từ [đường chuẩn](../before/results.json), [hai vai trò Hôm nay](../today/results.json) và [các lỗi tùy chọn](../reliability/results.json). Xem lại thao tác bằng mã vụ. Màn hình chỉ có số đếm, mã kiểm tra, bước tái hiện chuẩn hóa và mốc mã nguồn. Không có cơ chế tự thu ảnh người dùng.

## Sản phẩm và chi phí

Vào `/admin/insights` với phân tích hoặc vận hành toàn quốc. Nguồn sự kiện là bộ mô phỏng có đồng hồ cố định `scripts/tm94/insight-fixture.mjs`. Mỗi sự kiện có phiên bản, trạng thái ghi thành công, quyền đo và mã giả lập. Loại bot, thao tác thất bại và bản trùng. Bỏ thẻ xem dưới một giây, tab nền và thẻ có phần nhìn thấy dưới một nửa trừ khi đang được tập trung bằng trợ năng. Không có giao diện tải sự kiện thô hay thu thập tự động từ thiết bị thật.

- Ngày lọc tính theo GMT+7. Đếm ngày dùng Hôm nay theo ngày địa phương của chuyến. D1, D7 và D30 tính từ trang đầu tiên của từng người trong mẫu đã lọc, chỉ tính khi đủ thời gian quan sát. Mốc 7 ngày cho lưu → lịch bao gồm thời điểm tròn 7 ngày. Ý tưởng được tính riêng.
- Bộ v1 có 26 sự kiện sau lọc, 5 trang, 2 thẻ, 4 ảnh và 1 phiên có hành động hữu ích. Tỷ lệ lưu 1/2 và lên lịch 1/1. Ba yêu cầu, 15 lượt đọc và 3 lượt ghi nhân đơn giá mẫu lần lượt 2, 1 và 3 cho kết quả 30 đơn vị. USD dùng bảng mẫu riêng với hệ số một phần triệu. Không dùng tỷ giá.
- Bảng QA-UNIT-01 chỉ dùng kiểm tra phép tính. Mọi số tiền là giả định. Bộ v2 có một dịch vụ chưa có giá nên tổng tiền để trống. Phiên kiểm thử tách khỏi mẫu sản phẩm. Không có mẫu đủ điều kiện thì tỷ lệ để trống. Số lượng tài nguyên trên 1.000 đơn vị bằng số đo nhân 1.000 chia cho số trang, số thẻ đủ điều kiện, ảnh mới hoặc phiên hữu ích.
- Mô hình 30 ngày lấy tỷ lệ tài nguyên theo trang. Riêng ảnh dùng tỷ lệ ảnh riêng biệt trên ảnh mới rồi tỷ lệ cần nhận dạng, giới hạn bởi hạn mức mỗi ngày nhân 30. Giả định tải phân bổ đều, cùng mức tái sử dụng. Giới hạn thật còn phụ thuộc tải theo phút, dung lượng và phân bổ giữa người đóng góp. Phí cố định tháng cộng riêng. Không chạy dịch vụ ngoài.

| Trang | Ảnh mới | Ảnh riêng biệt v1 | Lượt nhận dạng tối đa v1 |
|---:|---:|---:|---:|
| 9.000 | 1.200 | 900 | 900 |
| 120.000 | 15.000 | 11.250 | 7.200 |
| 1.500.000 | 150.000 | 112.500 | 7.200 |

Đối chiếu bằng `npx --no-install vitest run test/admin.test.ts test/insights.test.ts` từ `src/services/api`. Cần dữ liệu đo có sự cho phép và bảng giá thực tế để lập ngân sách phát hành.

Để tách ảnh không cần mô hình khỏi ảnh bị hoãn, [ca AD-09](final.json) kiểm thêm nhóm QA riêng. Trong bốn ảnh mẫu có ba ảnh riêng biệt, một ảnh đã chạy, một ảnh phải hoãn và một ảnh không cần nhận dạng. Nhóm 1.200 ảnh mới dự kiến có 900 ảnh riêng biệt, 600 lượt cần xử lý và không có lượt nào phải hoãn ở hạn mức hiện tại. Nhóm 15.000 và 150.000 ảnh mới cần 7.500 và 75.000 lượt tương ứng. Mỗi nhóm thực hiện tối đa 7.200 lượt, còn lại 300 và 67.800 lượt. Dự toán theo nhóm QA không cộng vào mẫu v1.
