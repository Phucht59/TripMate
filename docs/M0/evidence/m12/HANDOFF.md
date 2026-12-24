# TripMate · Bàn giao kỹ thuật M6.1–M12

Mở PowerShell ở C:\project\TripMate trên máy đã chuẩn bị môi trường thử.

```powershell
pwsh -NoProfile -File .\src\scripts\preview-m12.ps1
```

[Thử trong 5 phút và khôi phục](TRY.md) · [18 hành trình](JOURNEYS.md) · [35 mã yêu cầu](TRACE.md) · [Chẩn đoán ban đầu](../PROGRESS-M12.md) · [Master Goal](../MASTER-M6.1-M12.md)

Dùng cửa sổ Linh để tìm **ăn sáng Đà Lạt**, mở bánh căn và lưu riêng. Ở cửa sổ Minh, chọn **Đánh giá** tại Hạ Long rồi đổi chương. Quay lại Linh, tìm **Cà phê Tùng**, tạo chuyến với hai quán. So sánh sổ riêng và sổ chung trong chuyến mẫu bằng hai cửa sổ. Mở **Gợi ý theo dữ liệu** và thử “Đà Lạt 3 ngày 2 đêm, dưới 2 triệu một người”. Đóng cả hai cửa sổ để dừng phiên. Mở lại bằng cùng lệnh để khôi phục dữ liệu mẫu mới.

## Phạm vi và lựa chọn

| Mốc | Thay đổi có thể tự kiểm | Vì sao chọn cách này |
|---|---|---|
| [M6.1](../m6.1/README.md) | Bấm đúng vùng Bãi Sao, điều hướng Hạ Long, đọc ảnh dọc, phóng tại chỗ, quay lại | Tách ghim khỏi bề mặt ảnh để vùng đã ẩn không nhận chạm. Chương dùng ID đang hiện, kể cả khi nguồn bị gỡ. |
| [M6.2](../m6.2/README.md) | Từ khóa có điều kiện, chọn đúng bài, nơi, món hoặc quán, thêm một hay nhiều, chọn chuyến | Lưu ý định trước khi biết địa chỉ giúp tránh biến hồ thành quán ăn. Giữ biên nhận để thử lại an toàn. |
| [M7](../m7/README.md) | Bản đồ theo vùng, tùy chọn chủ đề, đọc đúng ảnh trong bài, so sánh địa điểm | Chỉ đổi vùng khi xác nhận. So sánh hai hồ sơ ngay trong câu hỏi giúp giảm lượt mở và quay lại. Khi thiếu tín hiệu thật, không công bố xu hướng. |
| [M8](../m8/README.md) | Nhìn thấy giờ trùng, khoảng trống, chặng và giờ khóa. Thử đổi lịch và hoàn tác | Tách giả định di chuyển khỏi giờ đã biết. Xem thay đổi trước khi áp dụng, chặn bản cũ khi có chỉnh sửa khác. |
| [M9](../m9/README.md) | Hôm nay qua nửa đêm, từ chối vị trí, lưu lịch có hạn, nối lại khi trùng chi | Đồng bộ riêng từng mục. Khi trùng số tiền đặt chỗ, cho xem lại và bỏ hoặc xác nhận khoản khác. |
| [M10](../m10/README.md) | Vòng chốt, nhận việc, ủy quyền quỹ, đặt cọc và đối soát | Giữ X06/F06. Chủ chuyến cấp và thu hồi quyền quỹ riêng. Người trả đề nghị hoặc hủy trước xác nhận, người nhận xác nhận hoặc tranh chấp. Tranh chấp giữ số dư. Người tự rời chỉ thấy phần đối soát của mình khi còn đủ quyền. |
| [M11](../m11/README.md) | Nhật ký riêng, đồng thuận ảnh, tổng kết và tạo chuyến từ ấn bản | Kiểm lại nguồn trước khi xuất. Hủy quyền làm vô hiệu bản nháp cũ. Bản sao hợp lệ giữ lịch nhưng không mang sổ và ảnh riêng đi theo. |
| [M12](README.md) | Năm nhu cầu từ tìm món đến giải thích ngân sách | Dùng dữ liệu và quy tắc ở ứng dụng, xem giả định, xác nhận từng thay đổi. Tách bộ xếp hạng mô phỏng, mặc định tắt. |

## Bản dựng và kiểm tra độc lập

Ngày 24/12/2026 · nhánh Tripmate_beta2 · gốc 55691f2f. [Trích kết quả](validation.json) của cây mã nguồn d3c95008. Mã 8e5842dc bổ sung tùy chọn quan sát bằng TalkBack cho riêng kịch bản Pixel. Các commit hồ sơ sau đó không đổi bản dựng. Mỗi đợt bên dưới có cách đếm riêng.

- Dựng sạch từ `git archive d3c95008:src` trong thư mục mới. Kiểm tra package, lockfile và script, cài 499 gói từ cache bằng npm ci --offline --no-audit --no-fund với --prefix trỏ vào thư mục đó. Node 24.19.0. Tái tạo OpenAPI trùng SHA-256 trước và sau. Build web và API, typecheck, lint và design token đều qua. Vẫn có cảnh báo gói cũ khi cài. JS đầu vào 92,86 kB gzip, CSS 122,63 kB gzip, bảng gợi ý tải khi cần 7,15 kB gzip.
- 174 kiểm thử web, 8 kiểm thử Node và 134 kiểm thử API qua. Tổng 316, tăng 60 so với 256 ở [M6](../m6/validation/README.md). Rules riêng 9/9. Thử trực tiếp 32 yêu cầu, 9 trả 200 và 23 trả 403 đúng mong đợi. Emulator không có kết quả Query Explain cho phép đếm mục chỉ mục đã quét.
- [T01–T26](regression/README.md) có 54 ca riêng. Lượt đầu qua 47, những ca còn lại có lượt kiểm lại thành công. [E01–E14](journeys/README.md) có 13 ca liên mốc ở lượt chính, ba ca kiểm lại sau chỉnh hình, cùng các lượt bổ sung. Các bộ này chạy trên nhiều SHA. [J01–J18](JOURNEYS.md) tổng hợp theo hành vi, có dùng lại bằng chứng của T và E.
- [32 khung](journeys/matrix.json) trên Edge, Firefox và WebKit. [Sáu nơi ở năm độ rộng](regression/pilot.json). [Phim desktop](film/journey-1440.webm) và [phim khung cảm ứng](film/journey-390.webm) quay Khám phá. [Đo Edge](README.md) mở bài sau 61–101 ms, phản hồi 17–26 ms. Hai lượt lạnh 390 px vào Khám phá mất 478 và 1.085 ms. Dữ liệu còn ít để kết luận tốc độ chung. Lượt lạnh 390 px lấy 39 khóa SDK so với 53 tại M6. Đây là phép đo phòng thử.
- [Một người](journeys/solo-review.json) và [nhóm](journeys/journey-review.json) dùng chuyến riêng biệt. Ca nhóm có 2.124 ms từ điền từ khóa đến lưu, gồm chụp ảnh, có đóng chuyến bằng API thay cho cách đặt trạng thái ở lượt đầu. Số liệu của kịch bản tự động không đo tốc độ người mới. Không liên hệ người dùng để khảo sát.

### Chạy lại từ src

Dùng PowerShell 7, JDK 21 trong PATH, Node 24 và phụ thuộc của src và src/firebase. Chạy lần lượt, cổng emulator cần trống. [Kiểm tra thời gian khởi động](TRY.md) dùng script -Smoke từ thư mục gốc.

```powershell
npm.cmd run openapi --workspace services/api
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
$cli='firebase/node_modules/firebase-tools/lib/bin/firebase.js'
node $cli emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "npm.cmd test"
node $cli emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-rules.mjs"
node $cli emulators:exec --project demo-tripmate-foundation --only firestore --config firebase/firebase.json "npm.cmd --prefix firebase run test:rules"
pwsh -NoProfile -File scripts/check-m12-regression.ps1
pwsh -NoProfile -File scripts/check-m12-journeys.ps1
```

## Những gì cần duyệt riêng

- Duyệt thẩm mỹ trên hai phiên, đặc biệt ảnh bìa và khoảng cách thẻ ở màn máy tính bảng, thao tác chọn chương, cảnh báo trùng chi và chữ lớn. [Kiểm tra tự động](regression/a11y-after.json) hết lỗi axe trong 48 lượt sau [lần có lỗi](regression/a11y-before.json). Dùng 12 màn ở 390 và 1440 px, sáng và tối. Đo ảnh hiển thị tại 148 vị trí chữ cần xem xét, không có mẫu dưới ngưỡng hoặc chưa đo. Không coi đây là chứng nhận tuân thủ hoặc kiểm nghe giọng đọc.
- Dữ liệu ít chưa đủ căn cứ xếp xu hướng. Nền bản đồ trực tuyến, tuyến đường thực, giá và giờ mở cửa hiện tại không được suy ra từ bộ mẫu. Chưa có điện thoại vật lý, đánh giá với người dùng mới ngoài nhóm, số liệu LCP/INP/CLS thực địa, số lần quét thực tế hoặc hóa đơn. Không dùng OCR, thanh toán hoặc dịch vụ mô hình bên ngoài. Nhà cung cấp thật cần môi trường được duyệt và kiểm lại bộ A03.
- Bản thử không thực hiện di trú phá hủy. Đóng phiên để bỏ dữ liệu demo, dùng lại bản phát hành trước bằng gói độc lập nếu cần quay lui mã. Không reset nhánh, xóa lịch sử sổ hay tự đổi Rules. Trước phát hành cần duyệt cụ thể web, API, cấu hình, chỉ mục và cách triển khai tương thích. Không dùng dữ liệu mẫu làm dữ liệu khởi tạo thật.
- [Bản đang công khai](../m6.2/production.md) ở 5f4f1082. Kiểm tra lại [web](https://heytripmate.me/release.json) và [API](https://api.heytripmate.me/api/health) lúc 17 giờ 50 ngày 24/12 theo giờ Việt Nam. Các nâng cấp tiếp theo chỉ nằm trong Git cục bộ. Chưa có quyết định duyệt phát hành M12.

## J18 trên hai thiết bị thử

Sau [lượt WebKit](journeys/journey-review.json), kiểm lại trên Edge và Pixel API 35 với Chrome 124.0.6367.219. [Lượt chạy](pixel/journey.json) dùng bản ứng dụng d3c95008. Từ điền từ khóa đến lưu mất 2.783 ms ở phiên Edge, gồm chụp ảnh. Tài khoản tiếp theo trên Android chỉ thấy [cẩm nang được phép](pixel/guide.png), tạo [chuyến mới](pixel/copy.png) cho ngày 27/02/2027. Ô ngày hệ thống hiển thị theo vùng của Android, ngày trong phần xem trước theo định dạng Việt Nam. Sau khi gỡ nguồn, tải lại [lịch độc lập](pixel/independent.png) vẫn thấy hai điểm. Kiểm API cho kết quả sổ trống và từ chối album, tổng kết của nhóm ban đầu.

## Đo riêng trên Pixel và kiểm tra TalkBack

[Bảng mẫu](pixel/isolated.json) · [script](../../../../src/scripts/m6-screens.mjs) · Pixel API 35, 412 px CSS, Chrome 124.0.6367.219. Cùng môi trường demo, không giới hạn mạng. Không chạy build, lint hay suite khác cùng lúc. Lạnh là xóa cache trình duyệt trước khi tải Khám phá. Ấm là tải lại không xóa. Thảo luận được mở từ bài trong cùng lượt. Hai khung requestAnimationFrame tính từ click để ước lượng phản hồi, sau đó chờ nội dung. Không đo từ lúc ngón tay chạm màn hình hay đến khi tải xong mọi ảnh.

| Thao tác | Số lượt lạnh / ấm | Trung vị phản hồi, ms | Trung vị có nội dung, ms | Khoảng có nội dung, ms |
|---|---|---|---|---|
| Mở bài | 5 / 5 | 71 / 80 | 260 / 257 | 193–413 / 211–315 |
| Thảo luận | 5 / 5 | 82 / 82 | 83 / 82 | 63–124 / 68–95 |

Ở M6 có một mẫu 606 và 371 ms. Lượt đơn M12 đầu tiên đo cùng kiểm tra tĩnh, có 451 và 466 ms. Lượt lặp tách riêng không tái hiện mức 466 ms khi mở lại. Chưa đủ mẫu để kết luận phân vị cao hoặc phần trăm cải thiện. 9/10 lần mở bài phản hồi trong 100 ms. Một lần lạnh lên tới 173 ms. Có tác vụ luồng chính 50–84 ms trong cửa sổ đo bài. Giá trị heap sau khi mở bài dao động khoảng 19–55 MB, chưa cho phép kết luận về rò bộ nhớ. Trình soạn mất 188 và 163 ms với một mẫu mỗi trạng thái, còn cao so với mục tiêu 100 ms. So với 375 và 170 ms trong [lượt M6](../m6/pixel/report.json), chưa thấy hồi quy ở thao tác này. Không có kết luận FPS hoặc chi phí thực tế.

Sau khi đo, thử TalkBack 15.0 trên AVD của dự án, chạy chỉ đọc, không phát âm thanh. Đã kiểm tra khung focus trong album Hạ Long, [ảnh thu nhỏ](pixel/talkback-tab3.png), Shift+Tab về [nút đóng](pixel/talkback-returnbutton.png), Enter đóng rồi [trở lại nút Xem 4 ảnh](pixel/talkback-back.png). Thanh dịch của Chrome đôi lúc che phần trên, đã đợi thanh dịch ẩn để kiểm tra. Quan sát thao tác và focus, chưa nghe nội dung đọc. Hoàn nguyên cấu hình và tắt AVD. Không thay đổi trình đọc màn hình của Windows.

### Thử lại trên máy ảo riêng

Dùng máy ảo TripMate_Pixel_API35 của dự án trên emulator-5584, chạy phiên chỉ đọc, chờ Android khởi động hoàn tất. Từ src, mỗi khối lệnh chạy riêng trong cửa sổ PowerShell mới.

```powershell
$env:TRIPMATE_NEXT='journey'
$env:TRIPMATE_STAGE='pixel'
pwsh -NoProfile -File scripts/preview-m6.ps1 -Case pixel
```

```powershell
$env:TRIPMATE_PIXEL_SAMPLE='on'
$env:TRIPMATE_ASSISTANT_CHECK='1'
pwsh -NoProfile -File scripts/preview-m6.ps1 -Case pixel
```

Muốn kiểm tra bằng trình đọc màn hình, đặt thêm `$env:TRIPMATE_TALKBACK_REVIEW='1'` trong cửa sổ thứ hai trước khi chạy. Đợi “Pixel screen reader review ready” trong nhật ký, bật TalkBack trên máy ảo, mở album trong 180 giây và đóng trong 60 giây sau đó. Kịch bản chỉ đợi thao tác và ghi ảnh. Tắt TalkBack sau khi kiểm tra.

## Kết luận phạm vi bàn giao

Bản thử đã qua kiểm tra khởi chạy hai phiên bằng `preview-m12.ps1 -Smoke` ở 8e5842dc. Đối chiếu các chỉ mục theo tên, lượt cuối của từng ca có mã thoát 0 cho cả 54 ca hồi quy và 23 ca liên mốc. Có ca trùng phạm vi giữa hai bộ. Các lượt chạy trải qua nhiều commit. Khi kiểm hồ sơ có 639 liên kết nội bộ trong 16 tài liệu, không thiếu đích. Phân tích cú pháp 122 tệp JSON và kiểm mẫu bí mật trong 139 tệp Markdown, JSON thay đổi không phát hiện kết quả. Đây là kiểm tra theo mẫu, có xem ảnh và khung phim riêng.

Không còn lỗi P0/P1 đã biết trong các hành trình thử nêu trên. Bản phát triển sẵn sàng để chủ sản phẩm xem và nghiệm thu thẩm mỹ. Chưa xác nhận điều kiện vận hành thực tế của M7-D01 và M12-A03. Các phần còn chậm và giới hạn thiết bị nêu trên cần được cân nhắc khi duyệt. Chưa đưa bản M12 lên miền công khai.
