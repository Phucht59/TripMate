# TripMate · Phiên kiểm chứng TM-94

## Đường chuẩn

Nhánh Tripmate_beta2 tại b86dbe946cdae3f84c28e7e8060d042680ac90a4. Báo cáo ngày 26/12/2026 không ghi commit. Đối chiếu 7 ảnh trong HTML với mã và hành vi ở mốc này. Mọi kết quả bên dưới dùng tài khoản giả lập do seed tạo. Dữ liệu cũ và tên miền thật nằm ngoài môi trường kiểm chứng.

[Sổ nghiệm thu](ledger.json) giữ nguyên 94 quan sát, hướng xử lý và tiêu chí của chủ dự án cùng 10 nhóm mới. Các trường route, area, api, data và roles chỉ ra đường đi cần kiểm. API ghi tương đối với /v1, các nhóm có thể gồm nhiều đường dẫn con. P1 ở AD là ưu tiên triển khai. Trường observed lưu kết quả kiểm chứng tách biệt với original. Mục chưa chạy dùng null cho kết quả còn thiếu. Kiểm bộ đếm bằng `node scripts/tm94/ledger.mjs` trong src.

## Cách chạy

Theo hướng dẫn cài đặt ở [src](../../../src/README.md) dùng Node 24.19, npm 11.17, JDK 21 cục bộ, PowerShell 7, Edge Chromium và Firebase Emulator. Chạy từng bộ riêng từ src. Ví dụ `pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite baseline`. Ứng dụng dùng HTTPS loopback cổng 4173, Auth và Firestore tạm thuộc demo-tripmate-foundation. Xem ảnh và kết quả trong .local/tm94. Không đưa hồ sơ trình duyệt, dữ liệu đăng nhập hoặc log mạng thô vào Git.

## Kiến trúc và giới hạn

- React, Router và Vite ở apps/web. App.tsx chọn tuyến, AdaptiveShell điều hướng. Các feature gọi API qua hook dữ liệu. Hono ở services/api kiểm tra danh tính và quyền trên tài nguyên. Firebase Auth và Firestore chạy trên máy. Đối chiếu hợp đồng ở packages/api-contract với dịch vụ thực khi sửa. 128 đường dẫn trong OpenAPI ban đầu chỉ là kiểm kê.
- Chuyến đi đi qua trip-read, trip-write, trip-access. Dữ liệu cá nhân tách khỏi lịch chung. Kiểm phiên bản ghi, mã thao tác và quyền trên mỗi yêu cầu. Sổ tiền có finance và expenses riêng. Cộng đồng, cẩm nang, Khám phá dùng community, guides, discovery, disc và quyền xem của tài khoản. Đối chiếu thêm docs/discovery-v2 khi đo chi phí. Chưa đo số mục chỉ mục và chi phí thực tế.
- Trình duyệt dùng dữ liệu có kiểm soát, desktop 1440 × 900 và di động mô phỏng 390 × 844. Không suy diễn kết quả thiết bị thật. Có màn duyệt Khám phá riêng ở /settings/discovery-review. Chưa có bộ quản trị /admin theo 7 vai trò ở mốc gốc.
- Đầu vào theo SHA-256 gồm Master Goal 568EA9B3D6E221C69CF46395FF9804A4CA4EC7E386762A7983D65C090EF0E7CB và HTML 05E5300ABDCAEEEE34C013BFDC2B750F08FE22E21EC89E814B5B5AEC6EEA81B8.

## Kết quả trước sửa

- [Bật tính năng tải ngoại tuyến](before/baseline-with-offline.json) có một nút sau 10 lần làm mới. [Tắt như cấu hình web](before/results.json) có 2 → 35 nút và [cột phụ](before/today-refresh.png) cao 2383 px. Cùng phiên cũng ghi nhận sai ngày cuối tuần, đóng Thông báo trả sai trang và nội dung cảnh báo khi lỗi tùy chọn.
- [Đang theo dõi](before/following-1440.png) có nội dung và gợi ý ở tài khoản thử chưa theo dõi ai tại mốc đã có thay đổi b86dbe94. Chưa đủ để kết luận cho tài khoản thật.
- Chỉ bật lại tải ngoại tuyến trong bộ thử bằng biến TRIPMATE_TM94_OFFLINE=on. Bộ kiểm chứng dùng cùng tính năng còn lại với preview. Không có thay đổi cấu hình thật, di chuyển dữ liệu hay dịch vụ phát sinh phí.
