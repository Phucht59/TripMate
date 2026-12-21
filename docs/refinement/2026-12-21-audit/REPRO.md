# Tái hiện đánh giá TripMate ngày 21/12/2026

[Quay lại báo cáo](README.md) · [Ảnh và bộ lọc](index.html) · [Kết quả màn hình](evidence/layouts.csv)

Chạy từ thư mục `src` của commit `f010a36bffc0400368f1a1e9771532ff6f81de59`. Dùng Node 24.19.0, JDK 21, Firebase CLI, Edge và các trình duyệt Playwright đã có. Các tệp trong [repro](repro/) là bản chụp mã đo tại thời điểm kiểm tra. Dòng nguồn trong báo cáo ứng với commit trên. Mọi ảnh trong báo cáo đều lấy từ môi trường thử, đóng gói WebP không mất dữ liệu và đã đối chiếu điểm ảnh.

## Kiểm tra mã và dữ liệu cục bộ

Các lệnh sau minh họa cách lặp lại trong bản làm việc thử sạch với phụ thuộc sẵn có. Để tránh ghi đè, dùng thư mục đầu ra mới hoặc bản sao riêng khi thư mục đã tồn tại. Giữ nguyên đường dẫn tương đối bên dưới để import đúng. Mỗi lần gọi trình giả lập tạo một dự án demo tạm thời riêng. Không trỏ chúng đến dữ liệu thật.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
$env:JAVA_HOME=(Get-Item -LiteralPath '.local/toolchains/jdk21/jdk-21.0.13.1+2').FullName
$env:Path=$env:JAVA_HOME+'\bin;'+$env:Path
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$dest='.local/audit21'
New-Item -ItemType Directory -Path $dest -ErrorAction Stop
Get-ChildItem -LiteralPath '../docs/refinement/2026-12-21-audit/repro' -File -Filter '*.mjs' |
  Copy-Item -Destination $dest -ErrorAction Stop
function Invoke-TripMateAuditDemo([string]$Task) {
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json $Task
  if ($LASTEXITCODE -ne 0) { throw "Demo failed $Task" }
}
Invoke-TripMateAuditDemo 'npm.cmd test'
Invoke-TripMateAuditDemo 'node --experimental-strip-types scripts/check-trip-overlap.mjs'
foreach ($testName in @('probes','edges','matrix','hub')) {
  Invoke-TripMateAuditDemo "node --experimental-strip-types .local/audit21/$testName.mjs"
}
node .local/audit21/isolated.mjs
```

- [probes](repro/probes.mjs) sử dụng Hono và Auth/Firestore emulator. Tạo 23 tài khoản giả cho các tình huống riêng về chia tiền, xuất dữ liệu và mốc ngày. Mời, nhận và thu hồi đi qua API. Đầu ra [OBS](evidence/probes.txt) ghi cả hành vi sai dù lệnh kết thúc thành công.
- [edges](repro/edges.mjs) sửa ngày trên trình duyệt rồi đọc lại dữ liệu. [matrix](repro/matrix.mjs) đo DOM và chuyển nguồn tạo chuyến. [hub](repro/hub.mjs) thêm 24 chuyến một ngày vào hai chuyến có sẵn. Mã và ngày trong từng trang thay đổi khi chạy lại. Chọn theo trang thực trong kết quả. Ngày thử của lịch Hôm nay phụ thuộc ngày máy. Dùng emulator ở 127.0.0.1 cổng 19829 và 19830, Vite cổng 4173, API 8787.
- [isolated](repro/isolated.mjs) dùng Vite preview cổng 4278, cần gói phát hành cùng commit tại `.local/launch/hosting-prod/public`. Chặn mọi kết nối ngoài máy. Không dùng kết quả từ bản preview thiếu cấu hình phát hành.
- Bộ kiểm tra sẵn có dùng bản sao dưới `.local/audit21` để chuyển đầu ra ảnh vào thư mục tạm, điều chỉnh import tương đối và cache Vite. Không thay đổi mã nguồn ứng dụng. Trong môi trường demo chạy `node --experimental-strip-types` với [check-social-journeys.mjs](../../../src/scripts/check-social-journeys.mjs), [check-trip-experience.mjs](../../../src/scripts/check-trip-experience.mjs) cùng `--phone` và `--phone --webkit`. [Bộ kiểm tra API](../../../src/services/api/test/trip-access.emulator.test.ts) được chạy qua npm test.
- Với phản hồi giả, dùng Node chạy [check-otp-language.mjs](../../../src/scripts/check-otp-language.mjs), [check-settings.mjs](../../../src/scripts/check-settings.mjs) với `after --all`, [check-voyage.mjs](../../../src/scripts/check-voyage.mjs) với `--all`, [check-discussion-refinement.mjs](../../../src/scripts/check-discussion-refinement.mjs) với `after --nearby --denied-map`.
- Hai lỗi của bộ đo đã được sửa và chạy lại. Bản sao thử vị trí thiếu đường dẫn tương đối đến simulate-viewport.mjs. Lần đo phân trang đầu tạo operationId sai độ dài nên API từ chối 422. Lần chạy hợp lệ dùng 20 ký tự. Mã 422 tại TM-01 là một ca độc lập với mã lỗi invalid-expense-members.
- [Ma trận](evidence/layouts.csv) ghi DOM ngay sau đổi độ rộng. Các đo đạc vùng bấm chỉ dùng để khoanh vùng kiểm tra. Không tự kết luận ảnh hỏng, thiếu tên truy cập hoặc không đạt tiêu chuẩn từ heuristic DOM. Các tệp bằng chứng là trích đoạn kết quả đã lọc thông tin thừa và nhật ký phiên.

## Quan sát công khai

Các lệnh dưới đây có mạng ngoài. Chỉ dùng phiên khách mới. [content](repro/content.mjs) so tệp JS đầu vào của gói phát hành trước khi đọc danh mục. [guest](repro/guest.mjs) và [public](repro/public.mjs) chỉ ghi thời gian, số lượng và trạng thái. Không lưu nội dung bài viết hay hồ sơ thật.

```powershell
node scripts/monitor-cloud.mjs prod (git rev-parse HEAD) --post-shell
node scripts/check-hosted-web.mjs prod --edge
node .local/audit21/content.mjs
node .local/audit21/guest.mjs
node .local/audit21/public.mjs
```

Đối chiếu [phiên bản web](https://heytripmate.me/release.json), [trạng thái API](https://api.heytripmate.me/api/health), [danh mục](https://api.heytripmate.me/v1/places) và [thông báo quyền riêng tư](https://heytripmate.me/privacy) tại thời điểm đo. Số liệu có thể thay đổi sau lần phát hành kế tiếp.
