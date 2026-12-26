# Khám phá trên heytripmate.me · 26/12/2026

[Khám phá](https://heytripmate.me/explore) · [Quản trị Khám phá](https://heytripmate.me/settings/discovery-review) · [Phiên bản web](https://heytripmate.me/release.json) · [Trạng thái API](https://api.heytripmate.me/api/health)

## Cách dùng

- Đăng nhập, mở **Khám phá → Vì sao có những gợi ý này? → Ưu tiên theo sở thích**. Đánh dấu **Tự học từ cách tôi xem và lưu gợi ý** rồi **Lưu lựa chọn**. Tài khoản có sở thích cũ vẫn phải bật riêng tính năng này. Lượt xem, mở bài và bản đồ ảnh hưởng đến gợi ý trong 6 giờ. Chủ đề đã lưu có hiệu lực 30 ngày. Bỏ chọn và lưu để xóa lịch sử học cá nhân. Dấu lưu của người dùng vẫn còn.
- TripMate dùng mô hình SigLIP 2 để phân loại hình ảnh trong bài công khai đủ điều kiện phân phối. Ảnh nhóm, ảnh chuyến đi riêng, bài đã rút và bài tắt phân phối không thuộc phạm vi này. Mô hình nhận diện chủ đề ảnh, không xác định danh tính người trong ảnh. Việc điều chỉnh gợi ý dùng điểm sở thích, không huấn luyện lại mô hình bằng ảnh người dùng.
- Quản trị viên có thể duyệt, giới hạn, khôi phục, xử lý khiếu nại, điều chỉnh cấu hình và chọn **Xử lý lô tiếp theo**. API kiểm tra phiên Firebase, tư cách thành viên và mã tài khoản đã được chỉ định. Đổi tên hiển thị không cấp quyền. Không đưa UID hay khóa truy cập vào web.

## Vận hành và chi phí

[API](../../src/services/api/src/disc/hosting.ts) xử lý tối đa hai công việc trong một lô. Khi có yêu cầu đọc Khám phá trên tên miền chính, tác vụ nền kiểm tra hàng đợi tối đa một lần mỗi 5 phút trên toàn hệ thống. Bài mới có thể kích hoạt xử lý sau khi ghi. Lịch bảo trì đặt vào 19 giờ 30 UTC hằng ngày. Nội dung cũ quét theo từng lô có điểm dừng. Thời gian hoàn thành phụ thuộc lưu lượng, giới hạn và lượng nội dung hiện có.

[Giới hạn máy chủ](../../src/services/api/src/disc/limits.ts) gồm 240 lượt phân tích ảnh mỗi ngày UTC, một lượt suy luận đồng thời, 12 triệu byte tải ảnh và 12 công việc mỗi phút. Không mua API AI. Mô hình chạy trên CPU của API, ảnh không gửi sang dịch vụ AI bên ngoài. Vercel, Firestore, lưu trữ và băng thông vẫn tính theo hạn mức từng dịch vụ. Các giới hạn xử lý ảnh không phải giới hạn hóa đơn hạ tầng.

Dựng từ Git trong thư mục sạch với TRIPMATE_RELEASE bằng SHA đầy đủ, TRIPMATE_DISC_RELEASE=smart, TRIPMATE_DISC_FETCH=build. Dùng [package-authority.mjs](../../src/scripts/package-authority.mjs) và build-online-release.mjs cho prod. Cần ma trận chủ đề đúng phiên bản ở thư mục mô hình cục bộ. [Bước dựng API](../../src/scripts/disc/cloud/check.mjs) lấy trọng số theo phiên bản cố định, kiểm SHA-256, chạy ảnh thử rồi mới phát hành. [Nguồn và giấy phép](../../src/scripts/disc/cloud/NOTICE.txt). Không đổi DNS, Firestore Rules hoặc chỉ mục. Truy vấn phân vùng thử nghiệm vẫn tắt.

## Kiểm chứng và khôi phục

| Thành phần | Phát hành ngày 26/12, 11 giờ 37 phút giờ Việt Nam | [Bản trước](PRODUCTION.md) |
|---|---|---|
| Git | e494b1f87d2b3f5ae2a4dcbda1aace23a9e9ded1 | 26758400c3771067475597624fe6912e8cdeecef |
| Vercel | dpl_GnsRF6xoj9xx1bebuRMq4XjebUUn | dpl_GFaqgEW4uwN4c9FJvsf4eyovDbK7 |
| Firebase Hosting | 7a3a516102f7d3f1 | 9358af8e0f39a49a |

- [19/19 phép kiểm trực tuyến](smart-monitor.json) đạt. API trả 9 gợi ý cho khách khi kiểm, 3 gợi ý liên quan Hạ Long. Đã kiểm phân trang, từ chối khách truy cập API quản trị và tùy chọn, bảo vệ tác vụ bảo trì. Firestore đã ghi nhận lần đánh thức nền, một việc và 0 ảnh ở lần đọc đầu. Không khẳng định đã quét hết kho cũ.
- Edge, Chrome, Firefox, WebKit qua kiểm khách tại 320, 390, 768 và 1440 px. Edge 390 px qua làm mới, giải thích, bản đồ, album, tìm kiếm, điều hướng và chuyển khách từ trang quản trị về đăng nhập. Đã đối chiếu ba tệp JavaScript chính chứa giao diện học, quản trị và điều hướng với bản dựng.
- Đã kiểm nhận dạng cảnh biển, thức ăn và chân dung trên máy. Vercel chạy ảnh tổng hợp khi dựng Linux x64, API chính thức nạp được thư viện CPU và nhận đủ tệp mô hình. Đã kiểm [bật, tắt, hết hạn, chống lặp phản hồi](../../src/services/api/test/disc-cloud.emulator.test.ts) trong emulator và [giới hạn quyền](../../src/services/api/test/disc-live.test.ts) bằng dữ liệu thử. Đã xác minh tài khoản được chỉ định đang hoạt động. Chưa đăng nhập thay người dùng, tạo bài thử trên tên miền, chờ lịch bảo trì đầu tiên hoặc đo phí hạ tầng thực tế.

Kiểm lại phiên bản đang chạy trước khi khôi phục. Có thể tắt riêng suy luận bằng TRIPMATE_DISC_VISION=off và phát hành lại API. Khi cần khôi phục toàn bộ, đưa Hosting về mốc trước, xác minh tương thích sở thích và quyền phân phối rồi chuyển lại Vercel. Giữ nguyên dữ liệu nguồn, tín hiệu và quyền người dùng. Sau khi khôi phục, kiểm lại API, trang Khám phá và quyền truy cập.
