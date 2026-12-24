# M12 · Gợi ý theo dữ liệu

[Bàn giao mới nhất](HANDOFF.md) · [Kiểm lại J01–J18](JOURNEYS.md) · [Xem thử](TRY.md)

Các phần dưới đây ghi theo thời điểm chạy, gồm cả những lượt trước khi sửa. Mốc đối chiếu 71a84bb0 có tìm kiếm theo nhu cầu, dự toán, lịch và phương án dự phòng ở các màn riêng. Bản thử dùng lại các luồng này. Chỉ tải mã bảng gợi ý khi mở. Không gọi mô hình thật, không gửi câu hỏi ra ngoài và không bật trên bản chính thức.

| Mã | Màn và hành trình | Quan sát trên dữ liệu thử |
|---|---|---|
| M12-A01 | Khám phá, chi tiết địa điểm, Hôm nay, Lịch trình, Chi phí chung | Câu hỏi trong bộ nhớ của hộp thoại. Có nút xóa. Cá nhân hóa theo tùy chọn Khám phá, có thể bỏ ưu tiên trong nháp. [Kiểm thử khi thay tài khoản](suggest.json) |
| M12-A02 | [Đà Lạt](draft.png) và [lịch nháp](plan-320.png) | Nhận 3 ngày 2 đêm, chưa biết số người. Trần dưới 2 triệu là 1.999.999 đồng mỗi người. Chọn bốn người và ngày đi. Không gửi ngân sách hoặc câu hỏi vào lịch. Sau xác nhận tạo ba hoạt động có mã danh mục khác nhau. Sửa tên nhưng giữ mã bị từ chối 409. |
| M12-A02 | [Sáng gần hồ](breakfast.png) | Khám phá hỏi lại hồ nào, trang Hồ Xuân Hương dùng đúng ngữ cảnh. Bánh căn là gợi ý món, không xác nhận quán, giá, địa chỉ hoặc tuyến đường. Nêu nguồn và ngày kiểm tra. |
| M12-A02 | [Mưa](rain.png) và [trễ 45 phút](locked.png) | Dựa trên mưa người dùng báo. Bảo tàng là ý tưởng do nhóm gắn. Chuyển sang hộp xem trước, không đổi lịch. Dùng 15 phút di chuyển do người thử nhập. Vé 17 giờ 15 giữ nguyên. Phiên khác sửa khóa khiến gợi ý cũ hết hiệu lực. Thêm thao tác tải lại ngay tại cảnh báo, thử lại khi vé chưa khóa. |
| M12-A02 | [Giải thích chi phí](reasons.png) · [Kiểm sổ](audit.json) | API GET /v1/trips/{tripId}/expenses/shared-summary chỉ đọc sổ chung sau kiểm quyền. Hạng mục đi lại vượt 150.000, tổng chuyến còn 120.000 đồng. THB riêng đơn vị. Không trả tên, ghi chú, chi riêng 125.000 hay số dư từng người. Viewer và tài khoản vừa mất quyền đều nhận 404. |
| M12-A03 | [Bộ kiểm cố định](../../../../src/apps/web/src/features/suggestionRules.test.ts) | 15 ca quy tắc, 3 ca tích hợp cục bộ gồm mặc định tắt, nguồn thiếu, cũ, sai, giới hạn, quá giờ, ngắt sau hai lỗi và từ chối lệnh ghi. Không có bằng chứng cho mô hình thật. |

## Cách thử lại

Từ thư mục gốc, dùng môi trường QA đã cài như M6. Mỗi lệnh bên dưới chạy riêng, dừng emulator khi kết thúc.

```powershell
$env:TRIPMATE_NEXT='suggest'
$env:TRIPMATE_STAGE='matrix'
pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
$env:TRIPMATE_NEXT='audit'
$env:TRIPMATE_STAGE='suggest'
pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
Remove-Item Env:TRIPMATE_NEXT,Env:TRIPMATE_STAGE
```

Trong src chạy `npm.cmd run test --workspace apps/web -- suggestionRules`. [Thử Edge](../../../../src/scripts/m12-suggest.mjs) gồm các khung 320, 350, 360, 390, 768, 1280, 1440 và 1528, có giao diện tối và giảm chuyển động. Ảnh và số liệu chỉ là môi trường thử. [Kiểm thử API sổ](../../../../src/scripts/m10-audit.mjs). Bộ thử Firestore trực tiếp kiểm 32 tình huống, 9 được phép và 23 bị từ chối. Không suy ra số lần quét chỉ mục thực hoặc chi phí từ emulator.

## Phạm vi và cách tắt

- VITE_TRIPMATE_SUGGESTIONS=off ẩn lối vào. Không thay đổi dữ liệu cũ. Mở cờ VITE_TRIPMATE_RANK_FIXTURE=on chỉ trong device-review nếu cần thử phản hồi giả, mặc định tắt. Hợp đồng chỉ nhận số ngày và mã danh mục. Phản hồi không được thêm mã mới, không cho thay lịch. Không triển khai kết nối bên ngoài.
- Lịch mẫu hiện xếp một điểm mỗi ngày, tối đa 12 hoạt động theo màn trình soạn. 9 giờ và 60 phút là giả định, có thể sửa. Người xem cần kiểm tra lại giờ mở cửa, lộ trình và giá. Chưa tự tìm địa chỉ cho quán. Dữ liệu hơn 180 ngày được nhắc kiểm tra lại, không khẳng định dữ liệu mới hơn còn đúng.
- Chưa chốt toàn bộ hành trình liên mốc, thiết bị, hiệu năng hay nghiệm thu thẩm mỹ. [Bảng theo dõi](../PROGRESS-M12.md).

## Android Emulator

Pixel API 35, Chrome, 412 px CSS, 24/12. Dùng máy ảo riêng của dự án, phiên chỉ đọc, dữ liệu thử tạo lại trên localhost. Chạy với TRIPMATE_ASSISTANT_CHECK=1 và scripts/preview-m6.ps1 -Case pixel. Cả 9 màn không tràn ngang. [Bánh căn](pixel/pixel-breakfast.png) và [lịch ba ngày](pixel/pixel-schedule.png) có thanh gợi ý dịch của Chrome che một phần đầu hộp thoại. Giá trị tối đa đọc được là 1.999.999. Lượt đầu gặp URL tương đối không có baseURL trong kịch bản Chrome Android. Đã sửa và chạy lại từ đầu.

[Phép đo](pixel/report.json) gồm một lượt lạnh và một lượt ấm. Nội dung bài hiện sau 451 và 466 ms, phản hồi hiển thị sau 123 và 135 ms. [Mốc M6](../m6/pixel/report.json) là 606 và 371 ms cho nội dung. Mỗi trạng thái chỉ có một mẫu, có kiểm tra tĩnh cùng lúc trong lượt mới. Cần đo riêng trước khi suy ra chênh lệch, đặc biệt phản hồi mở bài và soạn bài còn trên 100 ms. Không suy ra chỉ số thực địa hoặc trải nghiệm thiết bị vật lý.

## J18 · Một sáng bên hồ

[Hành trình bốn tài khoản](journey/report.json) · [Kịch bản](../../../../src/scripts/m12-journey.mjs). Chạy TRIPMATE_NEXT=journey, TRIPMATE_STAGE=proxy qua preview-m5.ps1 -Smoke với đồng hồ ghi nhận ngày 26/12/2026 và dữ liệu demo. Cùng một chuyến, kết hợp giao diện và API.

1. Chủ chuyến tìm [ăn sáng Đà Lạt](journey/breakfast.png) và giữ riêng bánh căn. Mất 1.923 ms từ điền ô tìm đến phản hồi lưu, gồm thời gian chụp ảnh bằng máy. Người khác không thấy ý tưởng. Hai thành viên thử có quyền bạn đồng hành qua dữ liệu mẫu. Một người đề nghị quán với tọa độ thử, tách khỏi nguồn biên tập.
2. Ba người chọn cùng ngày. Chủ đặt ngân sách 1.200.000 đồng, nhận đề nghị và thêm hồ, nhà ga. [Dời 45 phút](journey/locked.png) qua giao diện. Điểm đầu từ 8 giờ thành 8 giờ 45. Vé 11 giờ 30 giữ nguyên.
3. Chặn phản hồi sau khi API đã ghi lần ghé, tắt mạng trình duyệt, gửi lại cùng thao tác rồi nối lại. Chỉ có một lần ghé. Đây là kiểm tra HTTP trong trình duyệt. Hàng chờ qua giao diện có ca offline riêng. Người cùng đi chia sẻ ảnh vào tổng kết. Người thứ ba tự rời và đề nghị đối soát 100.000 đồng. Chủ xác nhận hai lần cùng mã. Số dư hết, người đã rời không mở được chuyến.
4. Đặt trạng thái kết thúc qua fixture. Ảnh bị rút sau khi lưu nháp. Chia sẻ bản cũ bị từ chối 409. Bản đã duyệt lại không chứa ảnh. Tác giả loại quán thử và chỉ công bố hai điểm trong emulator.
5. Người đọc thứ tư dùng phiên WebKit mới mô phỏng điện thoại, không đọc được album hay tổng kết nhóm. [Cẩm nang](journey/guide.png) → [Xem trước](journey/copy.png) → [Bản sao giữ nguyên khi rút nguồn](journey/independent.png). Sổ mới trống. Phiên đầu có hai lỗi WebKit do trang HTTPS gọi Firestore Emulator bằng HTTP. Dùng proxy cùng nguồn sẵn có của môi trường xem thử và chạy lại thành công.

Chưa dùng điện thoại thật. Ép vai trò và kết thúc chỉ dùng trong dữ liệu thử. Không có giao dịch thật. Kiểm thử độc lập quyền mời và phát hành thuộc M2, M3. Việc quay lui proxy chỉ ảnh hưởng kịch bản chạy thử.

## Xác minh

- 55edeb90, Node 24.19.0, archive HEAD:src vào thư mục sạch. Kiểm file package, lockfile, script và thư mục đích. Cài theo lock với npm ci --offline --no-audit --no-fund, dựng thành công cả web lẫn API. Tái tạo OpenAPI cho cùng SHA-256 EE87CD7C72C34FFA60E7E07F1B5B0439A060585A429D2837D2205ABAFBF089C8. Gói SuggestionPanel tải khi mở là 7,15 kB gzip. Có cảnh báo gói phụ thuộc cũ trong bộ cài.
- 174 ca web, 8 cấu hình Node, 134 API và đồng bộ design token, typecheck, lint đạt trước các chỉnh sửa album, tổng kết và kiểm tra trùng. Rules trên 8080 qua 9/9 sau khi khôi phục biến TRIPMATE_RUN_KIND=canonical-ephemeral theo [lệnh M6](../m6/validation/README.md). Lần thiếu biến đã bị chặn trước khi chạy.
- [32 khung](matrix/report.json) không lỗi hay tràn ngang. [Edge](matrix/edge-390-schedule.png) · [Firefox](matrix/firefox-390-schedule.png) · [WebKit](matrix/webkit-390-schedule.png). Xem thử trên 390 px dùng cùng lời gợi ý và nguồn, chế độ giảm chuyển động. [Mật độ 105 ảnh](matrix/density.json) thử sau khi sửa album, không tải cả bộ lúc vào trang. Sai lệch khi quay lại ảnh 103 bằng 0 px. API ảnh bài đã rút trả 404.

## Hình và số đo M12

- [Phim 390 × 844](film/journey-390.webm) · [Khung kiểm tra](film/frames-390.jpg) · [Phim 1440 × 900](film/journey-1440.webm) · [Khung kiểm tra](film/frames-1440.jpg). Hai lượt quay liên tục bằng Edge ở trang Khám phá, qua Hạ Long, ảnh từ bài, mục lục, cẩm nang và quay về nơi. Màn hẹp mô phỏng chạm. Tài khoản thử trong bộ nhớ, không quay đăng nhập. Hai đoạn khoảng 25 và 23 giây. Phim riêng cho Khám phá, hành trình từ đề xuất đến đối soát có bằng chứng J18 riêng.
- [Kết quả hai lượt](timings.json). Từ gốc repo, chạy preview-m6.ps1 -Case timings hoặc -Case film trong src/scripts. Lượt A và phim với phần ghi chi của fee8d573. Lượt B với phần trạng thái đến nơi của 9d0c4792 trước chỉnh lời dẫn. Cùng dữ liệu thử, web HTTPS demo, Edge 159, không giới hạn mạng. Không cộng hai phiên bản thành phân vị. Số khóa của SDK là yêu cầu đọc trong phép đo, không phải chi phí hóa đơn.

| Khung | Cache | Khám phá hiện A / B, ms | Request / API / khóa SDK | Truyền KB | Bài phản hồi A / B, ms | Bài có nội dung A / B, ms |
|---|---|---|---|---|---|---|
| 390 | lạnh | 1085 / 478 | 62 / 12 / 39 | 1494 | 22 / 26 | 87 / 101 |
| 390 | lặp | 412 / 389 | 66 / 12 / 39 | 42 | 17 / 17 | 62 / 61 |
| 1440 | lạnh | 481 / 527 | 71 / 18 / 74 | 2294–2295 | 19 / 17 | 76 / 82 |
| 1440 | lặp | 462 / 443 | 71 / 18 / 62 | 43 | 18 / 17 | 62 / 63 |

[Mốc M6](../m6/PERFORMANCE.md) lạnh 390 có 59 request, 13 API, 53 khóa, 1.518 KB, 451 ms. Hai lượt mới cùng lượng yêu cầu, lượng truyền chênh 293 byte, chênh thời gian hiển thị 607 ms. Chưa tách được ảnh hưởng khởi động tiến trình, tải máy và CPU trình duyệt. Chưa kết luận nhanh hơn. Dịch chuyển quan sát trong cửa sổ Khám phá bằng 0. Chưa có LCP, INP, CLS thực địa.
