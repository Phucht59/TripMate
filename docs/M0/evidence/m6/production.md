# M6 trên heytripmate.me

Sau yêu cầu phát hành riêng, Firebase Hosting hoàn tất lúc 10 giờ 25 phút ngày 24/12/2026 (UTC+7). [Phiên bản web](https://heytripmate.me/release.json) và [API](https://api.heytripmate.me/api/health) cùng trả `ea26c6cc2624311a96c9d2213ee64dde6f17720a`.

| Hệ thống | Bản mới | Mốc khôi phục M5 |
|---|---|---|
| Firebase Hosting · tripmate-518b6 | `418acda8a30c29ae` | `0ba77203633f0939` |
| Vercel · auth-otp-vercel | `dpl_8J9hSnEdKBDfbtAo6VYkzYz2DyUQ` | `dpl_DsEPqZn85DH2tWnG5V56yuoBaoAe` |
| Git | `ea26c6cc` | `50de68dd` |

## Phạm vi

- Giữ 9 hồ sơ chính thức. Sáu địa điểm thí điểm, bài minh họa, đánh giá và tài khoản thử ở môi trường demo. Giữ cấu hình bản đồ và nhóm như M5. Không sửa DNS, Firestore Rules hoặc dữ liệu tài khoản.
- Cập nhật bước kiểm tra chỉ mục trong migrate-beta2.mjs để khớp chính xác năm cấu hình đã duyệt trong mã. Tạo bổ sung hai chỉ mục beta2Posts cho câu hỏi theo địa điểm có hoặc không lọc visibility. Kiểm 5/5 READY, 9 hồ sơ và 18 ảnh kế thừa khớp trước khi chuyển tên miền.
- Dựng gói web từ Git archive bằng build-online-release.mjs. Chạy stage-vercel-workers.mjs trước package-authority.mjs để cung cấp hai module còn thiếu. Dùng lại lock triển khai API sau khi đối chiếu package.json giống hệt bản trước.
- Kiểm 8 đường dẫn trên bản Vercel trước khi chuyển tên miền API. Lần kiểm đầu sau chuyển vẫn thấy mã cũ. Đã đợi tên miền trả đúng mã mới rồi kiểm lại API, hợp đồng, quyền khách, tìm kiếm, cẩm nang và Hỏi đáp trước khi phát hành web.

## Sau phát hành

[19/19 kiểm tra hạ tầng và ứng dụng](production-monitor.json) đạt. Đăng nhập ban đầu, Cộng đồng ở chế độ khách, chuyển hướng trang giới hạn, Khám phá, chi tiết, CSP và bố cục ở 320, 390, 768 và 1440 px đều qua trên Edge, Chrome, WebKit và Firefox. Kiểm trực tiếp bằng Edge ở 390 px trên [Khám phá](https://heytripmate.me/explore), album 4 ảnh [Vịnh Hạ Long](https://heytripmate.me/places/ha-long), mục lục, gợi ý cao lầu, Cà phê Tùng, kayak và quay lại giữ truy vấn. Đối chiếu chính xác nội dung 12 tệp ảnh M6. Chưa thực hiện thao tác ghi hoặc đăng nhập bằng tài khoản thật.

Nếu cần khôi phục, xác minh phiên bản đang phục vụ, khôi phục Hosting rồi trả tên miền API về hai mốc M5 trong bảng. Giữ chỉ mục bổ sung. Chạy lại monitor-cloud.mjs cho SHA M5 với --deployed-contract và --post-shell.
