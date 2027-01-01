# TripMate · bàn giao QA27

**Mốc kiểm thử trước phát hành ngày 02/01/2027, giờ Việt Nam.** Bốn ca chặn qua ba lượt độc lập. Phiên duy trì đủ hai giờ trên đúng bản sửa cuối. Xem [khuyến nghị và điều kiện dừng](RELEASE-READINESS.md). Sau khi nghiệm thu, chủ dự án đã yêu cầu đẩy QA27 lên GitHub, web chính và API. Khi xác định bản đang phục vụ, đối chiếu trường `release` tại [web](https://heytripmate.me/release.json) và [API](https://api.heytripmate.me/api/health) với commit phát hành.

## Nhận đúng phiên bản

- Nhánh phát hành là `Tripmate_beta2`. Mã gốc đối chứng trước QA27 là `2e3e4040893fb74f5e2396d4329262b4c73e994a`. Đây là bản QA96 có [biên bản kiểm web và API lần phát hành trước](../../output/QA96-live/production.json).
- Kho mã chứa phần nâng cấp, test và hồ sơ tổng hợp. Các liên kết ảnh và nhật ký trỏ tới máy kiểm thử gốc, trong `output/QA27` và `src/.local/qa27`. Bằng chứng kiểm sau phát hành nằm riêng tại `output/QA27-live`. Các thư mục này không được đưa vào Git. Không ghép dữ liệu từ `circle100` vào bản phát hành.
- Dấu nội dung mã web, API và hợp đồng là `d55e36d4cad21acdcd7af5401dcc008461af756b7b996cd632208d79c8088939`. [Ba tài liệu nguồn ngày 01/01](sources.json) khớp bản trong Downloads. Các lệnh nghiệm thu ở đây dùng dữ liệu tổng hợp và trình giả lập. Không chạy bộ tạo dữ liệu thử trên hệ thống thật.

## Kết quả cần giữ

| Ca chặn | Bằng chứng qua ba lượt R54 |
|---|---|
| E41 · giờ trong lịch | Lúc 14:59 không dời mốc đã qua. Lịch tương lai vẫn áp dụng và hoàn tác được. |
| E29 · hai tab sửa chi phí | Sổ riêng, tổng, ngày, hạng mục, xem trước và CSV đều 78.000 ₫. Thời gian hội tụ đo được là 299, 299 và 334 ms. |
| E55 · gửi lại khoản tiền | Sau khi mất phản hồi, gửi lại cùng ý định chỉ thêm 2.000 ₫ một lần. Tổng 80.000 ₫, hai dòng, sổ chung 0 ₫. |
| E36 · chọn quán trên bản đồ | Mỗi lượt 140/140 vị trí nhận đúng thao tác ở 14 khổ. Bàn phím ảo trên máy thật cần thử riêng. |

- [Kết quả và cách đếm](QA-RESULTS.md) ghi 30/35 ghi nhận P1–P3 đã xử lý theo 24 nhóm nguyên nhân, 4 chưa tái hiện và E73 một phần. Bảo toàn 51 hành vi từng đạt. Trong 5 ca Edge trước đây chỉ kiểm một phần, E62 và E88 đã sửa, E49 và E68 đã kiểm thêm, E75 còn thiếu dữ liệu thực.
- [Sổ truy vết](TRACEABILITY.csv) có kết luận theo phạm vi cho 259 mục nguồn và 19 phát hiện mới. [Đối chiếu](audit.json) không thiếu mã, test hay liên kết. 278 dòng gồm cả hành vi tốt, tiêu chí, ca chưa tái hiện và mục mới. Không cộng thành số lỗi.
- [Nhật ký chạy](RUNS.md) ghi 101/101 nhóm chính và 4/4 nhóm bổ sung đạt. Kiểm tra mã, kiểu dữ liệu, hợp đồng OpenAPI và dựng ứng dụng đã qua. 533 kiểm thử web, 582 API, 8 Node và 2 kiểm tra riêng về tối ưu lịch đều đạt.
- [Độ ổn định](STABILITY.md) gồm [lượt nhanh](../../output/QA27/R56-stability-1/stability.json) và [lượt duy trì](../../output/QA27/R61-soak-1/stability.json), mỗi lượt 90/90 bước. R61 chạy từ 03:49:43 tới 05:49:43 ngày 02/01/2027, ghi 720 mẫu, khoảng cách lớn nhất 15,158 giây. Mười lần quay về đều đúng bài, lệch nhiều nhất 0,39 px. Phiên R56-soak-1 bị ngắt ở 40 bước được giữ trong lịch sử, không ghép với R61.
- [14 bảng quyết định](DECISIONS.md) và [60 tiêu chí chuyên gia](UX-BEFORE-AFTER.md) cho kết quả tổng quát 66 → 82, giao diện 64 → 79 và trải nghiệm 68 → 85 trên 100. Chưa đo tỷ lệ giữ chân người dùng thật.
- [Chi phí](COST.md) giảm trung bình từ 30 xuống 25 lượt đọc ở 24 cặp cùng tìm đúng. Đã lưu ở 1.536 px tăng từ 25,67 lên 26,83, ở 390 px giảm từ 26,83 xuống 25,67. Cộng đồng ở 1.536 px giữ 70, ở 390 px từ 52,17 xuống 52. Chưa chứng minh giảm 50% toàn hệ thống hay dự báo được hóa đơn thật.

## Ưu tiên cho người tiếp nhận

1. **Giữ một phiên bản API ghi dữ liệu.** [Diễn tập quay lui](../../output/QA27/R54-speed/rollback.json) cho thấy bản cũ không đọc được bình chọn thiếu hạn và cẩm nang có nhiều điểm cùng giờ, thiếu đường xác minh xuất bản và có thể ghi cọc mà không cập nhật phiên bản sổ. Khi có lỗi, dừng ghi ở phần liên quan và giữ bộ đọc tương thích. Không hạ đồng loạt API.
2. **Kiểm trên thiết bị thật khi có điều kiện.** Ưu tiên bàn phím, vùng sát mép màn hình, quay lại đúng bài, VoiceOver và TalkBack. Sau đó kiểm mạng di động, dịch vụ ngoài, tải dự kiến, khôi phục và chi phí chỉ mục thực. Hiện mới có kiểm thử cục bộ trên Edge, WebKit và Firefox với mức bao phủ khác nhau.
3. **Ba mục một phần.** E73 giữ tự trợ giúp và sao chép cho đến khi có đầu mối hỗ trợ. E75 cần người tham gia đồng ý thử chất lượng xếp hạng theo quan hệ thật. Q69 bỏ giờ bận trong danh sách chọn nhanh, chưa suy giờ ăn từ câu nhập. E72 chỉ kiểm hai ngôn ngữ tại các màn được dẫn trong sổ. E05, E40, E57 và E84 cần dữ liệu tái hiện nếu xuất hiện lại.

## Kiểm lại hồ sơ trên máy

Các lệnh bên dưới dùng bằng chứng có sẵn của đúng mã sản phẩm đã nêu, không mở máy chủ mới. Nếu đổi mã, giữ nhật ký cũ và đánh giá lại phần liên quan trước khi kết luận. Không thay dấu nội dung trong tập lệnh để dùng lại kết quả cũ.

~~~powershell
Set-Location -LiteralPath 'C:\project\TripMate\src'
pwsh.exe -NoProfile -File scripts/qa27/status.ps1 -Run R61-soak-1
node scripts/qa27/run-log.mjs --final
if ($LASTEXITCODE) { throw 'Xem RUNS.md' }
node scripts/qa27/stability-log.mjs R56-stability-1 R61-soak-1 --final
if ($LASTEXITCODE) { throw 'Kiểm lại hai lượt ổn định' }
node scripts/qa27/query-report.mjs
if ($LASTEXITCODE) { throw 'Kiểm lại số đo tìm kiếm' }
node scripts/qa27/recheck.mjs
if ($LASTEXITCODE) { throw 'Thiếu bằng chứng hoặc đã đổi mã sản phẩm' }
node scripts/qa27/ledger.mjs --final
if ($LASTEXITCODE) { throw 'Xem audit.json' }
node scripts/qa27/handoff.mjs
if ($LASTEXITCODE) { throw 'Đối chiếu liên kết, ảnh và điểm' }
git diff --check
~~~

Khi cần chạy thêm và các cổng giả lập đã trống, dùng `pwsh.exe -NoProfile -File scripts/qa27/replay.ps1 -Group missing` để bổ sung nhóm thiếu hoặc `-Group soak` để đo lại hai giờ. Thêm `-Watch` vào lệnh xem tiến độ với tên lượt thực tế để nhận cập nhật mỗi bước. Dừng cửa sổ theo dõi không dừng bộ kiểm thử.
