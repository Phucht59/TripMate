# Vận hành TripMate

## Trước khi phát hành

1. Chạy [kiểm tra mã nguồn và bộ giả lập](../src/README.md). Tách cấu hình thử và cấu hình thật. Để khóa, phiên đăng nhập, bản xuất cá nhân và cấu hình của từng máy ở ngoài Git.
2. So sánh hợp đồng [OpenAPI](../src/packages/api-contract/openapi.json) với thay đổi trên web và máy chủ. Kiểm tra luật truy cập, chỉ mục đang dùng và tình trạng dữ liệu cần chuyển đổi trước khi bật tính năng mới.
3. Lưu mã bản web, bản API, cấu hình và điểm có thể quay lại. Dùng mã Git đầy đủ cho `TRIPMATE_RELEASE`. Các tệp đầu ra nằm trong `src/.local/launch`. Chọn cùng môi trường khi đóng gói API và web.

| Thành phần | Công cụ và lưu ý |
| --- | --- |
| API Hono trên Vercel | [package-authority.mjs](../src/scripts/package-authority.mjs) đóng gói cả chỉ mục địa danh. Với chế độ Khám phá thông minh, kiểm tra cả mô hình, thông báo bản quyền và tác vụ bảo trì. |
| Web trên Firebase Hosting | [build-online-release.mjs](../src/scripts/build-online-release.mjs) kiểm tra chính sách tải tài nguyên của môi trường đích. Kiểm tra cờ bật tính năng, tên miền API và dự án Firebase trước khi phát hành. |
| Dữ liệu | Firestore lưu nghiệp vụ. Firebase Auth quản lý danh tính. Kho ảnh riêng dùng Supabase. [Nguồn danh mục thế giới](../src/data/world/README.md) tách biệt với dữ liệu người dùng. |

## Kiểm tra và quay lại

Thử API tương thích với giao diện đang chạy trước khi chuyển tên miền API. Kiểm tra lại từ web thử nghiệm rồi mới phát hành web. Đối chiếu [phiên bản web](https://heytripmate.me/release.json) và [trạng thái API](https://api.heytripmate.me/api/health) với hai bản dự kiến. Mở một phiên mới để thử bảng tin, tìm địa điểm và tải lại liên kết chi tiết. Dùng tài khoản thử riêng để kiểm tra quyền.

Nếu có lỗi, xác định phiên bản bị ảnh hưởng, kiểm tra tương thích dữ liệu rồi khôi phục bản web hoặc API đã xác minh. Thông thường có thể quay lại web trước khi API mới vẫn đọc được yêu cầu cũ. Quay lại mã không phục hồi dữ liệu. Kiểm tra bản sao lưu và diễn tập phục hồi trên môi trường tách biệt trước khi chuyển đổi dữ liệu thật.

## Vận hành dữ liệu

- Theo dõi độ trễ, tỷ lệ lỗi, số lượt đọc Firestore, băng thông ảnh, dung lượng kho, hạn mức gửi thư và các phản hồi giới hạn lưu lượng từ dịch vụ bản đồ. Tách tài khoản thử và nội dung biên tập khi thống kê người dùng.
- Khi xử lý yêu cầu xóa tài khoản, đối chiếu danh tính, bản ghi nghiệp vụ, tệp ảnh, dữ liệu Khám phá và các khoản cần đối soát. Kiểm tra kết quả từng bước trước khi xác nhận hoàn tất. Không ghi mã đăng nhập hoặc nội dung riêng tư vào nhật ký.
- Với ảnh chờ dọn, xác minh chủ sở hữu, tham chiếu còn hoạt động và trạng thái thu hồi. Thử lại qua quy trình của ứng dụng. Tránh xóa thủ công đối tượng còn được sử dụng.
- Giữ hồ sơ kiểm thử trên máy riêng. Các lệnh cũ có thể tạo lại thư mục báo cáo cục bộ. Lệnh `node scripts/tm94/catalogue.mjs` chạy trong `src` sẽ tạo danh sách thao tác từ hợp đồng hiện tại tại `.local/tm94/thao-tac.md`.
