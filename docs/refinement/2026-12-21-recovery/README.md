# TripMate · Kiểm tra sau sửa lỗi ngày 21/12/2026

Mốc so sánh là `f010a36`. Các phiên có tài khoản dùng dữ liệu thử, Auth và Firestore emulator trên máy. Không thay đổi sổ chi tiêu, quyền, tài khoản hoặc bản ghi cũ của người dùng thật.

## Thay đổi và quy tắc sản phẩm

| Mã | Cách xử lý | Kiểm tra chính |
|---|---|---|
| TM-01 | Chỉ truy vấn quyền đang hoạt động. Loại người chỉ xem, hết hạn và bị chặn trước khi chia. Nếu vượt giới hạn thành viên thì dừng ghi. | Sau 19, 20, 21 bản ghi đã thu hồi vẫn chia 200.000 ₫ thành hai phần bằng nhau. |
| TM-02 | Tách số dư cũ khỏi danh sách người có thể thêm vào khoản mới. Chủ, biên tập viên và bên có liên quan nhìn thấy khoản còn lại. Mã thành viên cũ chỉ có ý nghĩa trong chuyến. Có lời nhắc khi thu hồi. | Thử hạ quyền, rút quyền, mời người khác, mời lại và tất toán trùng. Người đã mất quyền vẫn bị từ chối. |
| TM-03 | Chuyến bỏ trống ngày kết thúc theo tới ngày có hoạt động cuối cùng. Tính lúc đọc cho cả dữ liệu cũ. Vẫn có thể thêm hoạt động sau mốc tự động. | Dời chuyến ba ngày về hôm qua, giữ ba hoạt động ngày thứ hai. Kiểm tra Lịch trình, Chuyến đi và Hôm nay. |
| TM-04 | Khi storage bị từ chối, dùng chủ đề hệ thống và giữ thay đổi trong bộ nhớ. Tắt thông báo có dự phòng theo tài khoản. | Unit test đọc và ghi lỗi. Kiểm tra lại gói phát hành với [bài thử khởi động](../../../src/scripts/check-storage-start.mjs). |
| TM-05 | Nhóm xuất privateTrips đọc lịch sử tham gia theo tài khoản, chỉ xuất lời nhắc, ghi chú và dấu đã ghé của chính người yêu cầu. Chuyến do mình sở hữu vẫn dùng nhóm trips để tránh lặp. | Kiểm tra trước và sau thu hồi. Không xuất lịch chung của người khác qua nhóm này. |
| TM-06 | Dùng chung kiểm tra giao ngày cho tạo tay, từ địa điểm đã lưu, bài viết và sao chép cẩm nang. Đọc tiếp đến khi có kết quả được phép hoặc hết trang. Có thử lại và vẫn cho đặt trùng. | Tài khoản có 26 chuyến. Cả ngày ở trang đầu và trang sau đều có cảnh báo. Đổi nguồn tạo vẫn giữ cảnh báo. |
| TM-07 | Giới hạn khung chữ trong từng ô điều hướng, cho phép xuống dòng và chừa chỗ cho bộ chọn ghim. | 320 và 390 px, 100%, 150%, 200%, tiếng Việt và Anh. Đo vùng chữ thay vì chỉ đo bề rộng trang. |
| TM-08 | Thêm Hỏa Lò, Dinh Độc Lập và Bãi Sao, có tọa độ, ảnh và nguồn. Tổng 9 địa điểm ở 8 điểm đến. Tiếp tục hỗ trợ nhập tay khi thiếu địa điểm. | Thử cả truy vấn có dấu và không dấu. Thông tin chưa có nguồn vẫn là chưa xác nhận. |
| TM-09 | Danh sách yêu cầu tổng chung và ngân sách theo trang bằng totals=shared. Truy vấn theo quyền, không có tổng riêng, hồ sơ hay số dư trong thẻ. | 20 thẻ từ 20 lượt GET overview về 0. Bộ mô phỏng 2, 20, 100 chuyến dùng 1, 1, 5 lần lấy trang. Số lần đọc Firestore và chi phí thực tế cần đo riêng. |
| TM-10 | Cập nhật cả hai bản ngôn ngữ trên trang quyền riêng tư. Tên biến cấu hình production khớp đường xử lý ảnh. | Xem bảng dưới. Không đọc giá trị bí mật hay tải ảnh người dùng để kiểm tra. |
| TM-11 | Vùng bấm logo rộng và cao tối thiểu 44 px. | Đo trên trang chuyến đi, phối hợp kiểm tra dock. |
| TM-12 | Tên nút đánh dấu đã đọc bao gồm nội dung và vị trí. Giữ tiêu điểm trong danh sách hoặc về bộ lọc khi hết hàng. | Dùng Enter và kiểm tra tiêu điểm trên Edge và WebKit. |
| TM-13 | Tiêu đề phòng chat đổi cấp theo bố cục. Tăng vùng bấm vào bài viết nhóm. | Kiểm tra một tiêu đề chính và liên kết nhóm cao tối thiểu 44 px. |
| TM-14 | Hỗ trợ 366 ngày tính cả hai đầu. Dùng một giới hạn cho tạo, sửa, xếp điểm, ghép tuyến, duyệt ý tưởng và xuất lịch. Chuyến dài cũ được giữ, có thể rút ngắn hoặc dời mà không kéo dài thêm. | Kiểm tra 364–366 ngày, năm nhuận, dời lịch và chặn tạo mới 367 ngày. |

## Nguồn nội dung và xử lý ảnh

Giờ tham quan và giá vé tham khảo được kiểm tra ngày 21/12/2026 theo [Hỏa Lò](https://hoalo.vn/Home/Ve) và [Dinh Độc Lập](https://dinhdoclap.gov.vn/gio-tham-quan/). [Vietnam Tourism](https://vietnam.travel/place-to-go/mekong-delta/phu-quoc/) giới thiệu Bãi Sao. Không suy diễn giờ hoặc phí của bãi biển. [Nguồn và giấy phép ảnh](../../../src/apps/web/public/assets/catalog/CREDITS.txt) đi kèm tài nguyên. Tọa độ giúp chọn điểm trên bản đồ, chưa xác nhận cổng vào tại thực địa. Kiểm tra lại nguồn khi thay đổi danh mục hoặc khi đơn vị vận hành điều chỉnh giá.

| Dịch vụ | Vai trò được đối chiếu |
|---|---|
| Firebase | Xác thực, hồ sơ và bản ghi liên kết ảnh với người tạo và nội dung. |
| Vercel | API kiểm tra quyền và điều phối truy cập tệp. |
| Supabase | Lưu và phục vụ tệp ảnh. API yêu cầu xoá ảnh khi đủ điều kiện, có xử lý thử lại khi gián đoạn. |

Chưa kiểm tra chính sách lưu bản sao hạ tầng hoặc cam kết thời gian xoá. Không có thay đổi đối với cấu hình quyền và chính sách bảo mật.

## Kiểm thử

- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` và `npm.cmd test` trong src. Dùng Firebase CLI với Auth và Firestore emulator cho bộ kiểm tra API. 95 ca web, 8 ca Node và 42 ca Vitest API đạt. Đồng bộ thiết kế đạt riêng.
- [Kiểm tra API](../../../src/services/api/test/trip-access.emulator.test.ts), [danh sách và cỡ chữ](../../../src/scripts/check-trip-hub.mjs), [lịch và vai trò](../../../src/scripts/check-voyage.mjs), [10 tài khoản thử](../../../src/scripts/check-social-journeys.mjs), [điện thoại](../../../src/scripts/check-trip-experience.mjs) với `--phone` và `--phone --webkit`. Kiểm tra thêm cài đặt, OTP mô phỏng, từ chối GPS, phục hồi sau lỗi mạng, bàn phím và chiều rộng.
- Ma trận 24 màn × 4 độ rộng 320, 390, 768 và 1440 px không ghi nhận tràn ngang trang hoặc lỗi JavaScript. WebKit trên Windows có thông báo ngắt kênh lắng nghe Firestore emulator khi chuyển hẳn trang. Các xác nhận trong trang đã đạt.
- Android AVD Pixel API 35 khởi động được. Kiểm duyệt tự động từ chối lệnh ADB kết nối và mở URL thử. Kiểm tra cảm ứng dùng Playwright Edge mô phỏng Pixel 7 và WebKit mô phỏng iPhone 13. Chưa xác nhận bàn phím hệ điều hành Android, trình đọc màn hình, thiết bị thật, OAuth, OTP thật hoặc tải lớn trên production.
