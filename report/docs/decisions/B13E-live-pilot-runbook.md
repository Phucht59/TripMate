# B13E — Chuẩn bị Gate B cho REST và Flutter

Project `tripmate-518b6`, số `250622662177`, Web App `1:250622662177:web:2018aaed388e80f719f560`, Firestore Native Standard `(default)` tại `nam5`. Giữ nguyên release Rules `e85fada7-1d2f-443e-aba6-8e7347ee0c5b` và hai index `CICAgOjXh4EK`, `CICAgJiUpoMK`. Gate A đã hoàn tất. B13E hiện chỉ chuẩn bị offline và xác minh cloud chỉ đọc. [Receipt Gate A](../evidence/b13d-gate-a-deploy-20261201T1329Z/receipt.json) · [Accounting và envelope](B13E-d09-operational-accounting.md)

## Gói phê duyệt Gate B

1. Dùng [template Gate B](../../../src/firebase/b13e/gate-b-approval-template.json) với các scope mặc định `false`. Một hồ sơ đã duyệt cần tham chiếu Owner và operator, run ID, ngày của dataset, project/App, ba synthetic UID, đúng hash Rules/index config, chính sách D09, hash báo cáo kiểm soát transport, hash Web options canonical, hash build Flutter, hash dataset và hash usage evidence. Kiểm tra độ mới của preflight trước seed. Owner chỉ phê duyệt sau khi các nguồn evidence đã đối chiếu.
2. Dùng cửa sổ UTC mới tối đa 60 phút, cùng ngày UTC của fixture và cùng ngày quota Pacific. Một operator giữ quyền ghi độc quyền. Thứ tự là `start` → `restExpiry` → `resetBy` → `flutterExpiry` → `cleanupBy`. REST và Flutter tối đa 15 phút mỗi pha. Dành tối thiểu 5 phút cho cleanup/reset giữa hai pha và 10 phút cho cleanup cuối. Mỗi marker mang project, review, run ID, phase và Firestore Timestamp đúng expiry. Mỗi pha nhận một lượt smoke.
3. Preflight chỉ đọc kiểm tra ID dự án/Web App, đúng hash Rules đã active, hai composite `READY`, default indexes, billing disabled, IAM trực tiếp, ba UID synthetic, marker vắng và toàn bộ descendants rỗng. Dừng khi chênh lệch billing, IAM, artifact, scope, inventory hoặc quota. Bằng chứng quota phải đủ thời lượng kỳ, đơn vị và headroom. [Guard Gate B](../../../src/firebase/b13e/gate-b.mjs)

```powershell
. .\.local\activate.ps1
. .\scripts\common.ps1
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
node firebase/b13e/inspect.mjs --output docs/evidence/b13e-readonly-YYYYMMDDTHHMMSSZ
node firebase/b13e/inspect.mjs --offline --date YYYY-MM-DD --output docs/evidence/b13e-plan-YYYYMMDD
```

Cloud preflight dùng phiên Firebase CLI Owner hiện có và ghi kết luận đã rút gọn. B13F đã nối ledger bền vững vào adapter. API ghi của adapter chỉ dùng trong Emulator, còn CLI cloud chỉ đọc. Bộ giải mã và cap WebChannel được kiểm chứng bằng Chromium trên loopback. Launcher sản xuất và chứng minh headroom vẫn thuộc Gate B. Lệnh live lịch sử trong runbook B13C là gói chuẩn bị cũ. Phiên Gate B cần dùng guard và bằng chứng mới trước khi gửi dữ liệu. [Hồ sơ B13F](B13F-d09-transport-controls.md)

## Build Flutter riêng

Build đọc Web options đã xác minh từ `.local/`, chỉ xuất hash và đường dẫn. Entry riêng dưới `app/.dart_tool/b13e/` gọi cùng bootstrap với `main_cloud.dart`. `_admittedSandbox` trong source mặc định giữ `null`. Build nằm ở `app/build/b13e-reviewed-sandbox`. Đối chiếu hash `main.dart.js`, CSP, loopback origin và giới hạn port trước khi cấp quyền launch. Bootstrap tắt Auth persistence và Firestore persistence. Không có prepared download cho các phiên pilot.

```powershell
. .\.local\activate.ps1
$evidence = Get-Content docs/evidence/b13e-readonly-YYYYMMDDTHHMMSSZ/receipt.json -Raw | ConvertFrom-Json
.\scripts\build-sandbox.ps1 -Project tripmate-518b6 -B13EWebOptions .local/pilot-web-options.json `
  -WebOptionsSha256 $evidence.webOptionsCanonicalSha256
```

`checkWebOptions` và build so khớp Project, App ID, sender ID, Auth domain và hash canonical của JSON. Giữ Web options ngoài receipt, build local và chưa serve. Khi có approval, chỉ serve loopback trong browser do operator điều khiển. Giới hạn egress theo endpoint và project, chặn navigation ngoài scope, chặn tải lại/thử lại vượt budget, kiểm soát mô phỏng mất phản hồi qua commit matching. Không lưu Playwright trace chứa headers/body hoặc browser HAR nguyên bản. Dùng profile tạm và cấp mật khẩu synthetic qua kênh Owner đã duyệt chỉ trong tiến trình; dọn profile và secret sau từng pha.

## Trình tự vận hành đề xuất

Seed gồm đúng 12 documents trong [fixture B13C](../../../src/firebase/b13c/pilot.mjs), kể cả hai memberships của Owner và Viewer, không có membership Outsider. Tạo atomically với precondition `exists:false`, đọc lại toàn bộ fixture và đối chiếu trước khi tạo marker. Ghi nhật ký trước mỗi mutation, giữ cùng run ID và lease một operator khi khôi phục. Chỉ seed Flutter sau khi REST có receipt cleanup và truy vấn descendants rỗng. Hai pha dùng cùng bộ synthetic data ở revision 1 và operation IDs mới.

| Mốc | Kiểm tra REST | Kiểm tra Flutter UI |
| --- | --- | --- |
| R1 | Owner đọc plan, Viewer chỉ đọc projection. Outsider, Viewer đọc private plan, Owner đọc Viewer projection đều bị từ chối đúng chỗ. Chạy hai query dùng composite indexes. | Today/Trips vào cùng trip, mở màn hình Viewer đúng tài khoản, xác nhận revision 1 và trường được phép. Chỉ kiểm tra Today, Trips, Viewer, Privacy & Data. |
| R2 | Server commit R2, bỏ phản hồi thành công, đọc lại cùng operation ID/receipt. Peer draft R1 conflict. Đăng nhập mới đối chiếu journal và receipt. | Giữ draft ở cửa sổ Owner thứ hai. Bỏ phản hồi commit phía browser đúng một lần, dùng Check and retry. So revision, receipt, Today/Trips và Viewer projection. Khởi động lại profile và mở Privacy & Data để thấy `Trip edit · confirmed`. Draft conflict còn ở phiên gốc, chỉ reapply nếu phạm vi cho phép. |
| R3 | Operator revoke grant/share state cùng lúc và bỏ Viewer index. Confirm rename tiếp, Viewer server đọc bị từ chối. | Từ revision 2 lưu giá trị R3, kiểm tra lại link Viewer và denial sau revoke. |
| R4 | Operator xóa projection. Lần ghi gồm projection trả 403/404, đối chiếu receipt rồi retry đúng ID một lần với 3 writes. | Lưu và nhận revision 4, operator xác minh projection chưa được tạo lại. |
| R5 | Operator phục hồi grant cùng stale projection có chủ đích. Viewer bị từ chối trước và sau khi Owner lưu, revision 5 và receipt đúng. | Today/Trips có giá trị R5, Viewer vẫn bị từ chối, thử đăng nhập Outsider. Đóng marker và kiểm tra các lần đọc mới bị từ chối. |

Chạy REST qua `runApprovedRest` với transport đo trong `firebase/b13e/rest.mjs`; chạy Flutter qua guard với scope `flutter-smoke`, runner của browser và ledger của operator. Cả hai giữ receipt riêng, gồm revision, operation IDs, kết quả denial và `OBSERVED`/`ESTIMATED` theo kênh. Chỉ test mất mạng theo kịch bản đã đặt, chẳng hạn bỏ một phản hồi commit R2 và một reconnect được ghi nhận. Hủy khi mất mạng ngoài kịch bản, hệ thống báo 429/5xx, ngân sách cạn hoặc không thể quy thuộc phép thử. Với lỗi khi gửi mutation, đọc và đối chiếu trạng thái server trước khi quyết định bước kế tiếp.

Phạm vi kiểm thử B13C cho phép chủ sở hữu **rename một activity** và recovery. Các tính năng tạo/xóa trip, bookmark, publish, grant từ UI và prepared downloads thuộc phạm vi khác. Viewer mở được projection và link được cấp. Recovery journal chỉ dành cho Owner, nên Privacy & Data trên Viewer có thể hiện `Current status unavailable` ở phần recent operations. Không mở rộng Rules để hỗ trợ đường đó trong B13E.

## Cleanup và rollback

1. Dừng clients và xác minh operator còn thẩm quyền trong cleanup window. Kiểm tra marker thuộc đúng run phase. Nếu marker còn mở, gửi đúng patch đóng với precondition `updateTime`. Đọc marker sau request. Marker vắng hoặc `sparkApproved=false` được chứng minh bằng server read. Khi còn phiên probe đã duyệt, xác minh Owner/Viewer nhận 403 với lượt đọc mới, rồi đóng phiên đó. Hết hạn là hàng rào bảo vệ, còn cleanup cần bằng chứng đọc lại và xóa inventory.
2. Quét toàn bộ descendants, gồm subcollection dưới document cha vắng. Xóa đúng paths của fixture và hai collection động dưới Owner UID, chỉ với operation ID hợp lệ, đúng trip/kind/digest, đúng namespace journal và đúng `updateTime`. Nếu có tài liệu lạ, giữ marker đóng và dừng lệnh xóa. Gửi một commit với precondition cho tất cả paths đã kiểm. Đọc lại inventory rỗng và marker 404. Giữ trạng thái lần gửi và bằng chứng trong journal cục bộ đã persist trước thao tác.
3. Khi request mất phản hồi, trạng thái `UNKNOWN` cần đọc lại. Nếu marker đã đóng hoặc database đã rỗng, ghi `VERIFIED` và bỏ qua ghi lặp. Nếu chưa đổi, dùng cùng journal, operator và thời hạn cleanup để quét lại và thử tối đa lần thứ hai với version mới đối chiếu. Journal local ghi checkpoint trước request và giữ lock độc quyền. Nếu tiến trình chết để lại lock, xác minh PID đã dừng và giữ lại lock như bằng chứng trước khi tiếp tục cùng run ID. Khi còn khác biệt, dừng thao tác. Sau cửa sổ, Owner cần phê duyệt phục hồi mới. Expiry giúp chặn truy cập trong khi chờ. Cleanup cuối xác minh các synthetic sessions đã kết thúc và bàn giao revoke refresh tokens nếu được duyệt bằng scope riêng. Giữ ba tài khoản và cấu hình B13C trong lần reset giữa hai pha. [Lease và journal](../../../src/firebase/b13e/operator-store.mjs)
4. Nếu có sai lệch bảo mật vượt kiểm soát bằng marker, báo Owner để phê duyệt emergency rollback deny-all theo đúng release, thời hạn và preflight riêng. B13E hiện không cấp quyền đổi Rules/index, IAM hoặc Auth. Sau ứng cứu, lưu release, 403, inventory, billing và phạm vi còn lại trước khi xử lý index hay dữ liệu.

## Việc Owner còn cần làm

1. Khi có báo cáo kỹ thuật đủ, chọn phê duyệt `verified-d09-headroom/v1` hoặc xem xét riêng đề xuất bounded-pilot và rủi ro lịch sử chưa biết. Không cần tìm lại các biểu đồ Console thiếu mẫu. Engineering còn cần bằng chứng headroom và cơ chế kiểm soát browser/egress trước khi dùng contract hiện tại.
2. Xác nhận operator duy nhất, cửa sổ UTC mới, mốc reserve cleanup, gói hash và trách nhiệm revoke/cleanup. Chỉ cấp mật khẩu synthetic qua kênh tạm ở lần chạy được duyệt. Chỉ yêu cầu chủ dự án đăng nhập lại CLI nếu phiên hiện có hết hạn.

## Xác minh offline

```powershell
. .\.local\activate.ps1
.\scripts\verify-b13e.ps1
.\scripts\verify-cloud-pilot.ps1
.\scripts\verify-shared-rename.ps1 -B13C
```

`verify-b13e.ps1` lưu TAP, kết quả đầy đủ của Flutter analyze và runtime tests cùng receipt riêng cho từng nhóm. `verify-cloud-pilot.ps1` lưu các kiểm tra Gate A/B13C và REST Emulator. `verify-shared-rename.ps1 -B13C` dùng Chromium, Auth Emulator, đúng dự án/rules/ba UID synthetic ở loopback. Receipt UI độc lập với REST. Không ghi acceptance PASS từ những lượt này.
