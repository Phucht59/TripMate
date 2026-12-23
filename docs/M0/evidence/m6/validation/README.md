# Xác minh bản thử

[Trích nhật ký theo lượt chạy](runs.json) · [Đối chiếu yêu cầu](../TRACE.md) · [So sánh ảnh](../README.md)

Mã sản phẩm gồm `eea6b767` và `7cb855aa` trên Tripmate_beta2. Kịch bản thử tại `29132a06` cùng cập nhật riêng tại `be8d738f` cho phép kiểm Chùa Cầu bên dưới. Gốc M5 khi mở đợt này là `503d825b`. Chỉ dùng máy local, dữ liệu và tài khoản giả lập. Không thay đổi quyền Firestore hay dữ liệu thật.

| Kiểm tra | Kết quả |
|---|---|
| TypeScript và ESLint | `npm.cmd run typecheck` và `npm.cmd run lint` thoát 0 |
| Cài sạch, dựng web và API | Git archive `29132a06:src` vào thư mục mới, kiểm có cả hai tệp package và kịch bản. Node 24.19.0, npm 11.17.0. `npm.cmd ci --offline --no-audit --no-fund`, `npm.cmd run build` qua |
| Hợp đồng | `npm.cmd run openapi --workspace services/api` trong bản sạch. SHA-256 trước và sau đều là `D994CDE78FC1680AECD4373DAD3DB829D76AA0AE04C81C675C8CD85221AFA483` |
| Test workspace trên Auth và Firestore | 141 web, 8 cấu hình và 107 API, tổng 256. `packages/design-tokens/sync.mjs --check` cũng qua |
| Quyền | 9 kiểm thử Rules nền tảng riêng ở cổng 8080. Xác minh quyền M6 tại API bằng các phiên trình duyệt và yêu cầu HTTP riêng |
| M5 liên quan | [flow](../regression/flow.json) và [ideas](../regression/ideas.json) qua. Thử lịch, quyền, danh sách Ý tưởng, thao tác lặp và hai phiên. Không chạy lại toàn bộ M0–M5 |

Số 243 của M5 tăng thêm 13. Trong place-detail.test.ts có 5 ca chuẩn hóa địa điểm, 4 ca nhắc gián tiếp và 1 ca kiểm liên kết đến ghi chú. Trong discovery.test.ts có 3 ca kiểm chủ đề, đa dạng và ràng buộc nhãn đã ghé. Các phép kiểm bổ sung trong ca cũ không được cộng thành ca mới. Hai lỗi do dữ liệu kiểm thử ở lượt trung gian đã được sửa bằng cách dùng operationId đủ 20 ký tự và so sánh tên khóa đúng trật tự từ điển. Không nới schema. Ca flow kiểm bài và tên tác giả ngay trong trang đọc thay vì đợi hộp bình luận. Ca pilot tìm nguồn ở cả lời dẫn và chương tương ứng.

Trong lần chuẩn bị so sánh ban đầu, tệp Git archive tạo sai gốc khiến npm chạy cài lại phụ thuộc trong workspace chính. Đã khôi phục từ cache và lockfile, không thay gói hoặc mã nguồn. Các lượt sau kiểm đường dẫn trước và dùng `--prefix` tường minh. Npm còn cảnh báo gói cũ và hai postinstall chưa nằm trong allowScripts của @firebase/util và protobufjs. Không thay chính sách cài đặt. Cài sạch từ cache đã có khác với kiểm trên máy trắng.

## Cách chạy lại

Từ thư mục src bằng PowerShell 7, dùng JDK 21 và Firebase CLI của repo, bảo đảm các cổng thử đang trống. Chỉ dùng cấu hình demo. Mỗi lệnh khởi tạo và đóng emulator riêng.

```powershell
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "npm.cmd test"
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only firestore --config firebase/firebase.json "npm.cmd --prefix firebase run test:rules"
pwsh -NoProfile -File scripts/check-m1.ps1 -Case flow
pwsh -NoProfile -File scripts/check-m1.ps1 -Case ideas
pwsh -NoProfile -File scripts/check-m1.ps1 -Case questions
pwsh -NoProfile -File scripts/check-m1.ps1 -Case footprints
pwsh -NoProfile -File scripts/check-m1.ps1 -Case pilot
foreach ($case in 'after','journey','routes','recovery','density','matrix','timings','film') {
  pwsh -NoProfile -File scripts/preview-m6.ps1 -Case $case
  if ($LASTEXITCODE) { throw "Failed $case" }
}
```

Kết quả M6 mới ghi trong `src/.local/m6/<tên ca>`. Edge được cài tại máy. Firefox và WebKit dùng trình chạy Playwright đã chuẩn bị. Pixel dùng riêng AVD TripMate_Pixel_API35 ở emulator-5584, chế độ read-only không snapshot, Android 15. Khi AVD khởi động xong, chạy `pwsh -NoProfile -File scripts/preview-m6.ps1 -Case pixel`. Script chỉ chuyển tiếp cổng 4173 trên đúng AVD này và hoàn tác khi xong. Bàn phím ảo là Gboard. Hộp lưu mật khẩu hoặc dịch trang trong ảnh do Chrome hiển thị.

Bản cũ được dựng từ archive riêng `503d825b:src`, giữ nguyên mã web và API. Chỉ nối nhánh chạy thử trong check-m1.mjs, thêm các kịch bản đo M6, hai ảnh phục vụ tạo bài và trỏ đường dẫn CLI tới bộ cài dùng chung. Đặt `TRIPMATE_M6_BASELINE=1` riêng trong tiến trình bản cũ cho timings, density và pixel. Không so sánh hiệu năng bằng ảnh concept. Mục `first-pass` và `pixel-first.json` lưu dấu các vòng trung gian. Các bộ ảnh ở đây chụp trong nhiều vòng, ID sinh mới từng lần. Bản cuối dùng ma trận trình duyệt và phim để xem bố cục.

## Ngoại lệ đo lường

- Ảnh “0” và lỗi tệp, lỗi bản đồ, lỗi nguồn cẩm nang và lỗi ghi 503 được tạo bằng chặn phản hồi trong trình duyệt. Lượt thử lại đi qua API demo. Rút bài và đổi phạm vi dùng API thật trong emulator. Không chạy dịch vụ bản đồ trả phí.
- Kiểm phóng chữ bằng đổi cỡ gốc lên 200% ở 350 px. Firefox/WebKit chạy trên Windows qua Playwright, không thay cho kiểm Safari trên iPhone. Dùng phím, focus và DOM, chưa nghe bằng trình đọc màn hình.
- Không gửi tin thật, không chạy thử bên ngoài, không tuyên bố đạt tỷ lệ 4/5. Trước khi phát hành cần quyết định riêng của chủ sản phẩm, kiểm chỉ mục và xác minh môi trường đích.

## Trình duyệt

Ma trận cuối ghi 29 khung với độ tràn ngang lớn nhất 0 px, không có lỗi trang trong bộ [matrix](../matrix/report.json). Edge 159.0.4402.78 thử 350 × 700, 390 × 844, 768 × 1024, 1280 × 640 và 1440 × 900. Firefox 159.0 và WebKit 27.2 thử 390 × 844 và 1280 × 720. Trong từng lượt, thử mục lục bằng Enter và Escape, Back về lưới và chọn ảnh thứ ba. Thử chữ 200% trong Edge. [Laptop thấp](../matrix/edge-1280-place.png) · [Tablet](../matrix/edge-768-explore.png) · [Chữ lớn](../matrix/edge-350-large.png) · [WebKit](../matrix/webkit-390-place.png) · [Firefox](../matrix/firefox-390-third.png).

Bộ mật độ cuối còn kiểm câu hỏi về tuyến kayak thực sự hiện ngay khi danh sách có hơn 20 bài gần đây. [Câu hỏi và phản hồi dưới Cẩm nang](../density/guides-390.png). Phép đo SDK phân biệt các lần lấy danh sách với chi phí mở xem sâu.

## Kiểm lại quyền và dữ liệu gốc

- [Dấu chân](../regression/footprints.json) kiểm tra 20 + 1 dòng, rút liên kết, đổi Viewer khi mất mạng, chặn, tài khoản khác, khách và thao tác đồng thời. Hai giao dịch đụng nhau cho một 200 và một 409. Ảnh album cũ giữ nguyên.
- [Hỏi đáp](../regression/questions.json) kiểm phản hồi độc lập, bỏ phiếu lặp, giữ bộ sưu tập, lọc người bị chặn, rút gợi ý, tạo Ý tưởng và nguồn riêng. [Nháp M6](../journey/report.json) lưu câu hỏi ở Hạ Long rồi thử hỏi tại Hội An. Có thông báo nháp cũ. Mở lại và đăng giữ mục đích, nội dung và đúng một ghim Hạ Long.

## Phim hành trình

[Mobile 24,52 giây](../film/journey-390.webm) và [desktop 22,64 giây](../film/journey-1440.webm) là hai lượt liên tục trong Edge, không ghi màn hình đăng nhập. Mỗi phim có 12 khung đối chiếu tại trung điểm của 12 khoảng bằng nhau. Đã xem lại đổi góc nhìn, album, đóng, chọn bài, chọn ảnh, chương Ăn & chơi và Cẩm nang, vào ngày 3 rồi trở ra. Tối ở 390 px và sáng ở 1440 px. Không đồng nhất video Edge thu hẹp với màn hình thiết bị Android.

## Dữ liệu thí điểm M5

[Lượt pilot đầu](../regression/pilot-first.json) dừng tại Chùa Cầu. Ca cũ đòi chuỗi “Chưa xác nhận” dù cả giờ lẫn hình thức vé đã có trong danh mục. Ở M5 chuỗi này xuất phát từ ô thời lượng ghé chưa có nhận xét. M6 chỉ hiện thời lượng khi có người chia sẻ. Đã giữ kiểm giờ, thêm kiểm nội dung vé, nguồn và ngày xác minh, đồng thời kiểm không tự điền thời lượng hay cảnh báo thiếu thông tin cho hai trường đã có nguồn. Năm điểm thiếu giờ hoặc giá vẫn phải có cảnh báo. Không thay nội dung danh mục để vượt qua kiểm thử.

Kiểm độc lập bằng sharp trên 22 ảnh danh mục và 22 bản thu nhỏ. Các kích thước khớp catalog-images.json. Sai khác khi thu nhỏ dưới 2 px do làm tròn. Sáu ảnh M6 mới cùng các bản nhỏ không còn EXIF hoặc XMP. Danh mục giấy phép và chú thích giữ ở nguồn dữ liệu và CREDITS.txt.

[Lượt pilot sau chỉnh phép kiểm](../regression/pilot.json) đạt đủ 6 điểm × 5 chiều rộng, gồm 1440, 1280, 768, 390 và 350 px. Mỗi trường hợp chọn đúng ghim và kiểm lại sau Back. Mỗi điểm được thêm một lần lúc 10:30 ngày 26/12/2026, tải lại sau khi tắt thí điểm, kiểm ID và tọa độ từ danh mục. [Hai Café](../regression/hai-cafe-info-390.png) · [Bản đồ Cầu Đất](../regression/cau-dat-map-390.png) · [Lịch có Chợ Hội An](../regression/hoi-an-cho-plan.png).

Đợt kiểm tra kéo dài từ 23 sang 24/12/2026 theo giờ máy. Mốc xác minh nguồn nội dung giữ theo lần kiểm từng nguồn.
