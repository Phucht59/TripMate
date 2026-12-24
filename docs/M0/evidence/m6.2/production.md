# Phát hành phần đã triển khai của M6.1 và M6.2

Ngày 24/12/2026, 13 giờ 33 phút (UTC+7). Theo yêu cầu đưa bản hiện tại lên [heytripmate.me](https://heytripmate.me/explore), [web](https://heytripmate.me/release.json) và [API](https://api.heytripmate.me/api/health) đã cùng trả 5f4f10821fc83cc20b0795a585486646a378fa6b. [Phạm vi kiểm thử và các việc còn lại](README.md).

| Thành phần | Đang dùng | Mốc M6 trước đó |
|---|---|---|
| Firebase Hosting · tripmate-518b6 | ee134eb1b044c170 | 418acda8a30c29ae |
| Vercel · auth-otp-vercel | dpl_9faB9VptbQiCW99ieaegSbQWJEC7 | dpl_8J9hSnEdKBDfbtAo6VYkzYz2DyUQ |
| Git | 5f4f1082 | ea26c6cc |

## Thực hiện

Dựng từ Git archive riêng, cài theo lock ngoại tuyến. Chạy stage-vercel-workers, package-authority và build-online-release. So sánh gói phụ thuộc API trước khi dùng lại lock phát hành M6. Giữ 9 hồ sơ chính thức, bản đồ và tín hiệu nhóm. Không triển khai Rules, chỉ mục, dữ liệu thử hoặc thay DNS. Không push Git.

Kiểm 9 đường dẫn trên bản Vercel trước khi chuyển API, gồm hai kiểm tra 401 cho ý tưởng riêng và bản xuất. Lần đọc đầu sau khi chuyển vẫn thấy mã cũ. Đợi API ổn định rồi kiểm lại hợp đồng, quyền khách, 7 truy vấn, Hỏi đáp và Cẩm nang trước khi phát hành Hosting. Sau phát hành, [19 kiểm tra](production-monitor.json) và lượt kiểm API riêng đều đạt.

Edge, Chrome, WebKit và Firefox qua kiểm màn đăng nhập, khách, trang cần quyền, danh mục, chi tiết và bố cục tại 320, 390, 768, 1440 px. Edge 390 px còn thử 4 ảnh Hạ Long, mục lục, 5 lượt tìm kiếm tới nguồn rồi quay lại và đối chiếu 12 tệp ảnh. Kiểm trực tiếp bằng chế độ khách. Các thử nghiệm ghi và dữ liệu riêng chạy trên emulator.

## Khôi phục

Kiểm tra phiên bản đang phục vụ trước khi thao tác. Ưu tiên trả Hosting về bản trước nếu chỉ có lỗi giao diện. Nếu phải khôi phục API, cần thử đọc trước các kế hoạch đã có trường editorial bằng bản cũ trong môi trường cô lập và giữ nguyên dữ liệu ý tưởng riêng. Không xóa dữ liệu mới. Sau khi khôi phục cả hai, kiểm lại monitor-cloud với mã đầy đủ của bản M6, --deployed-contract và --post-shell.
