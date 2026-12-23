# TripMate trên tên miền chính thức

Lúc 19 giờ 43 ngày 23/12/2026 (UTC+7), [web](https://heytripmate.me/release.json) và [API](https://api.heytripmate.me/api/health) cùng trả mã `50de68ddfd108b35ea971f8bef4f279d26568d2f`. Phát hành theo xác nhận riêng của chủ dự án sau [bàn giao M5](ban-giao.md).

| Thành phần | Bản vừa phát hành | Bản trước |
|---|---|---|
| Firebase Hosting · tripmate-518b6 | `0ba77203633f0939` | `c75ce790321c5777` |
| Vercel · auth-otp-vercel | `dpl_DsEPqZn85DH2tWnG5V56yuoBaoAe` | `dpl_5jVJ4u25s1z9rD11Drw18mca2MYc` |
| Git | `50de68dd` | `4149b3fd048b9a564e34c9cce517de2613d74363` |

## Phạm vi

- Dựng từ nguồn Git và khóa phiên bản thư viện. Chỉ sửa bước đóng gói API để các điều kiện dành riêng cho dự án demo luôn đóng trên cloud. Giữ kiểm tra cấu hình Firebase, xác thực OIDC và kiểm tra nội dung gói.
- Chạy thử trên chính bản Vercel trước khi chuyển tên miền. Kiểm tra trạng thái, tính năng, Cộng đồng qua Firestore, 9 địa điểm và đối chiếu OpenAPI. Sau khi chuyển API, kiểm tra lại CORS, dữ liệu khách và phản hồi 401 của tài khoản ẩn danh trước khi phát hành Hosting.
- Không sửa DNS, Firestore Rules, chỉ mục hoặc chuyển đổi dữ liệu. Giữ nguyên các giới hạn thử nghiệm, gồm quản lý quỹ và đối soát hai bên, ngoại tuyến, album nhóm, bình chọn nhóm và xếp hạng bảng tin thử nghiệm. Không gửi OTP hoặc tạo dữ liệu kiểm thử trên hệ thống thật.

## Kiểm tra sau phát hành

Từ thư mục `src`, lệnh `node scripts/monitor-cloud.mjs prod 50de68ddfd108b35ea971f8bef4f279d26568d2f --post-shell` đạt 19/19. Xem [kết quả](production-monitor.json). Kiểm tra DNS gửi thư chỉ xác nhận bản ghi, chưa xác nhận thư đến hộp thư.

Lệnh `node scripts/check-hosted-web.mjs prod` ban đầu dừng vì còn tìm thẻ `.tm-place-card` của giao diện cũ. Đã cập nhật kiểm thử để tìm liên kết trong lưới Khám phá, mở một địa điểm và kiểm tra nội dung chi tiết. Không thay đổi ứng dụng sau phát hành.

| Trình duyệt kiểm tra | Từ khi bấm xem Cộng đồng đến kết quả đầu tiên hoặc trạng thái trống | Kết quả |
|---|---:|---|
| Edge | 1.415 ms | Đạt |
| Chrome | 1.384 ms | Đạt |
| WebKit | 924 ms | Đạt |
| Firefox | 1.444 ms | Đạt |

Mỗi trình duyệt chạy một lượt ẩn danh. Kiểm tra trang đăng nhập, Cộng đồng, chuyển hướng khi khách vào Chuyến đi và trang tạo hồ sơ cũ, Khám phá và chi tiết địa điểm. Kiểm tra tràn ngang ở các chiều rộng 320, 390, 768 và 1.440 px. Các số đo trên là từng lượt đơn lẻ. Chưa thử phiên đăng nhập thật hay giao dịch quỹ trên tên miền thật.

## Nếu cần khôi phục

Xác minh phiên bản đang chạy và đối chiếu bảng trước khi thao tác. Nếu cần trả cả hai về bản cũ, khôi phục Hosting về phiên bản trước qua lịch sử phát hành của site, rồi trả tên miền API về deployment trước trong đúng dự án Vercel. Chạy lại kiểm tra với SHA cũ và cờ `--deployed-contract`. Các mã cũ đã được lưu trước khi chuyển, chưa thực hiện khôi phục.
