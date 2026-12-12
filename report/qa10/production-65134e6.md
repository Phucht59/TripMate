# TripMate Beta 2 · Phát hành 65134e6

[Web](https://heytripmate.me) và [API](https://api.heytripmate.me/api/health) đã trả về cùng mã `65134e67c74877ef82a6738356995c70caccd6a5`. [Kết quả kiểm tra](production-65134e6.json) có thời điểm UTC, các tuyến API và kích thước màn hình.

## Phạm vi kiểm tra

- 17/17 kiểm tra production đạt, gồm phiên bản, hợp đồng OpenAPI, kết nối dịch vụ, CORS, CSP, DNS và bản ghi email. Đã đối chiếu 6 địa điểm, 12 tệp ảnh và 3 chỉ mục Firestore.
- Edge, Chrome, Firefox và WebKit mở được trang đăng nhập và Khám phá. Firefox đã qua sau khi tách hàm chuẩn hóa tìm kiếm khỏi mô-đun tạo schema. CSP vẫn cấm chạy mã động.
- Trên Edge, tìm `hoi an`, `son tra` và `hue` trả về đúng địa điểm. Co trang Khám phá từ 1440 xuống 320 px giữ truy vấn, không tràn ngang. Khách thấy liên kết Khám phá khi bảng tin trống.
- 10 tuyến riêng cần đăng nhập đều trả 401 cho khách. Sáu lượt đọc hồ sơ, hội thoại, bảng nhóm, bài riêng và bình luận trả 401 hoặc 404. Khách không thấy nội dung nhóm qua giao diện.
- Đã so sánh SHA-256 của danh sách tên tài liệu và thời điểm cập nhật Firestore trước và sau deploy. Cả 67 tài liệu giữ nguyên phiên bản, gồm 10 hồ sơ mô phỏng và dữ liệu nhóm. Nhóm có thêm chủ tài khoản, tổng cộng 11 thành viên. Không tạo tài khoản đăng nhập mới trên production. Lịch Hội An hiện có giữ nguyên. Chuyến 5 ngày 4 đêm thuộc mô phỏng cục bộ.
- Kiểm thử có đăng nhập, ghi, thu hồi quyền và tải ảnh chạy trên staging bằng danh tính tạm, đã dọn sau khi thử. Lượt kiểm tra đăng nhập và lịch trên staging chạy trước thay đổi tách hàm tìm kiếm. Đã chạy lại kiểm tra công khai và bốn trình duyệt trên bản cuối. Không gửi OTP thật hay đăng nhập thay chủ nhóm trên production.

## Mốc khôi phục

| Thành phần | Trước | Sau |
| --- | --- | --- |
| Mã ứng dụng | d5a6df2 | 65134e6 |
| Firebase Hosting | 3be42e91183a2233 | 4b2122f9947fa1ff |
| Vercel | dpl_8KJPyNBzW4bDWQ9bM56rWfjQM2ue | dpl_GbpF2ND6PRCW2xXeh9BKX52hnXbC |
| Firestore rules | 45b3aac2-0892-4c0c-bb34-5d45ed36a244 | 340bf9ae-07dc-4425-9652-48ea5b638593 |

Đã đọc lại bộ quy tắc production và đối chiếu với mã nguồn. Nếu cần khôi phục, kiểm tra khả năng đọc Guide có danh sách hoạt động của API cũ trước khi đổi phiên bản. Giữ nguyên dữ liệu và quyền nhóm. Không chạy seed hoặc ghi đè danh mục trên production.
