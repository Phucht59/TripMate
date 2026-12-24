# Bản M12 trên heytripmate.me

Theo yêu cầu phát hành riêng ngày 24/12/2026. Firebase Hosting hoàn tất lúc 20 giờ 06 phút 22 giây theo giờ Việt Nam. [Web](https://heytripmate.me/release.json) và [API](https://api.heytripmate.me/api/health) trả cùng mã `74430604756e89b4649d6538c550642f6476bd61`. [Mở Khám phá](https://heytripmate.me/explore) · [Hồ sơ thử M12](HANDOFF.md).

| Thành phần | Đã phát hành | Trước phát hành |
|---|---|---|
| Git | 74430604 | 5f4f1082 |
| Firebase Hosting | 47c67ec3c7c8100a | ee134eb1b044c170 |
| Vercel | dpl_HWhXWviStzL5r6U6kWsCzYqHEK3a | dpl_9faB9VptbQiCW99ieaegSbQWJEC7 |

## Phạm vi

Dựng thư mục biệt lập bằng git archive từ bản bàn giao M12. Cài phụ thuộc ngoại tuyến theo lock, đối chiếu OpenAPI, chạy typecheck, lint, package-authority và build-online-release. Đối chiếu package.json trước khi dùng lại lock API của M6.2. Đóng gói cấu hình chính thức, 144 tệp web. Giữ nguyên DNS, tài khoản, dữ liệu, Rules và chỉ mục. Giữ các giới hạn của môi trường thử, trong đó có đối soát hai bên và truy vấn phát hiện trùng đi kèm, album nhóm, tính năng ngoại tuyến thử nghiệm và mục Gợi ý theo dữ liệu. Nhận dạng ảnh DISC sau M12 được lưu cục bộ, nằm ngoài bản này. Không push Git.

Kiểm 9 đường dẫn trước khi chuyển API trên Vercel. Kiểm lại tên miền API, hợp đồng, CORS, quyền khách, 9 địa điểm, 7 truy vấn, Cộng đồng, Hỏi đáp và Cẩm nang trước khi chuyển Hosting. Khách nhận 401 khi xem tùy chọn Khám phá, tài khoản, ý tưởng riêng và bản xuất. Không gửi OTP, không đăng nhập tài khoản thật hoặc ghi dữ liệu thử lên dịch vụ thật.

## Kiểm tra sau phát hành

[19/19 kiểm tra đạt](production-monitor.json). Edge, Chrome, WebKit và Firefox qua trang đăng nhập, truy cập khách, trang cần quyền, Khám phá và chi tiết ở 320, 390, 768 và 1440 px. Edge 390 px mở và đóng bản đồ, chuyển qua 4 ảnh Hạ Long, dùng mục lục, thực hiện 5 lượt tìm kiếm tới nguồn rồi quay lại và đối chiếu nội dung 12 tệp ảnh. Đây là kiểm tra khách trên trình duyệt máy tính.

Chạy lại từ thư mục src khi tên miền vẫn phục vụ mã này.

```powershell
node scripts/monitor-cloud.mjs prod 74430604756e89b4649d6538c550642f6476bd61 --deployed-contract --post-shell
node scripts/check-hosted-web.mjs prod
```

## Khôi phục

Đối chiếu mã đang phục vụ với bảng trên trước mọi thao tác. Nếu lỗi web, khôi phục riêng bản Hosting trước, giữ API mới tương thích. Nếu cần trả API, kiểm tra khả năng đọc dữ liệu phiên bản mới bằng bản cũ trên máy thử trước khi chuyển. Giữ nguyên dữ liệu và cấu hình, kiểm lại monitor-cloud theo mã mục tiêu và hành trình khách sau khi khôi phục.
