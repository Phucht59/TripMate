# TripMate Web V1 · Release notes và bàn giao

Ngày 03/12/2026, branch `codex/tripmate-web-v1`, xuất phát từ B17 `b3ef531`. Runtime web kiểm thử gần nhất ở `a137e40`. **Web Acceptance Gate · FAIL.** Bản build local chạy được và các luồng đã xác minh có thể review. [PRD và 12 module](../product/WEB-V1-PRD.md) · [Hành trình và tiêu chí](../product/WEB-V1-WORKFLOWS.md) · [133 use case và 32 E2E](../qa/WEB-V1-TRACEABILITY-MATRIX.md)

Bảng nghiệm thu ghi 91 use case PASS, 41 NOT_RUN và 1 NOT_APPLICABLE. Browser E2E có 30 PASS và 2 NOT_APPLICABLE. Receipt Chromium tính số nhóm kiểm tra đã chạy, có nhóm kiểm tra nhiều E2E cùng lúc.

## Mở bản local

Tại PowerShell trên laptop, sau khi có toolchain theo khóa repo và projection B11 đã tải:

```powershell
Set-Location C:\project\TripMate
. .\.local\activate.ps1
& .\data_pipeline\.venv\Scripts\python.exe .\data_pipeline\publish_b11.py --web-v1-guides --output data/staged/web-v1
.\scripts\run-local.ps1 -Mode Dev -LowMemory -Catalog SingaporeWebV1
```

Chrome mở tại [TripMate trên laptop](http://127.0.0.1:7357). **Fixture owner** là Mira, **Fixture member** là Theo, **Fixture other** là Jun, **Fixture outsider** dùng để kiểm tra cổng membership. Dữ liệu tài khoản và thao tác trong phiên Emulator là disposable. [Setup máy mới](../development.md) · [Catalog Singapore](../data/DATASET-MANIFEST.md)

Hai luồng đã xác minh là **Explore → National Gallery Singapore → Saved → Trip riêng → chỉnh giờ → Save changes → Today**, và **Community → Living Guides → lưu nháp riêng → review → publish → tài khoản Theo dùng guide → Trip riêng → Today → Mark complete → mở lại → Undo**.

**Account → Edit profile** cho phép sửa tên hiển thị và tiểu sử. Bản đã lưu hiển thị trong Account và Community profile sau khi đăng nhập lại với cùng fixture. [Hồ sơ Web V1](../decisions/B17-sandbox-accounts.md#hồ-sơ-web-v1)

Trong **Trip actions**, **Edit trip details** sửa tên và mô tả qua bản nháp. **Duplicate trip** tạo Trip riêng từ revision đã lưu, giữ lịch trình và thời gian, đặt lại tiến độ. Ghi chú riêng và quyền truy cập ở lại Trip gốc. [Hợp đồng nghiệp vụ và ảnh](../design/WEB-TRIP-WORKSPACE.md#chỉnh-thông-tin-và-nhân-bản-trip)

## Phạm vi đã kiểm thử

| Hạng mục | Trạng thái | Kết quả |
| --- | --- | --- |
| Static analysis và build | PASS | Dart analyzer sạch. Build release dành cho Auth/Firestore Emulator và build local HTTPS hoàn tất |
| Unit và widget | PASS | 65 bài Flutter. Có keyboard layout B15, local workspace B16, isolation, revision và Today |
| Emulator và quyền | PASS | 69 bài, gồm quyền đọc/ghi owner/member/viewer/outsider, grant/revoke, replay, stale revision, authored guide, ghi chú riêng, hồ sơ, sửa metadata và nhân bản Trip. Privacy fixtures B12 chạy dưới authority test |
| Pipeline dữ liệu | PASS | 9 bài B04 và 8 bài B11. Hai lượt stage Singapore cùng projection byte-identical. 26 địa điểm, 8 guide đã biên tập, 83 hàng quarantined |
| Chromium Sandbox | PASS | 25 nhóm ở bản hiện tại, gồm điều hướng, quyền, guide, sửa thông tin và nhân bản Trip. Today và Trip được kiểm tra ở 8 kích thước |
| Chromium HTTPS | PASS | 19 nhóm, gồm sửa thông tin và nhân bản offline có thử lại, Apply/Cancel, reorder, ghi chú, reconnect và tự cập nhật B15 cùng origin |
| Responsive Chromium | PASS | 16 trạng thái ở 8 viewport. 128 ảnh đã đối chiếu kích thước. Kiểm tra focus và hành động trên Activity dài, bố cục ngăn bên desktop và panel đầy trên mobile |
| Visual ngoài ma trận Chromium | NOT_RUN | Còn kiểm tra khi tăng cỡ chữ và đối chiếu các trình duyệt khác. |
| iPhone Safari/Home Screen | NOT_RUN | Phiên này không chạy thiết bị thật. Xác nhận B16 trước đó ở tài liệu B16 |

[Emulator](../evidence/web-v1-trip-metadata-rules-20261203T054344239Z/emulator.log) · [Flutter](../evidence/web-v1-trip-metadata-rules-20261203T054344239Z/flutter.log) · [Chromium release receipt](../evidence/web-v1-trip-metadata-browser-20261203T054455880Z/receipt.json) · [Ma trận ảnh](../design/WEB-TRIP-WORKSPACE.md#responsive-web-v1) · [HTTPS Planner, B15 và offline](../evidence/web-v1-trip-metadata-https-20261203T054053091Z/browser-receipt.json) · [Data receipt](../evidence/web-v1-data-20261203T034200602Z/receipt.json)

Ở hai lượt Chromium release loopback, startup tới sign-in 1,18–1,65 giây, từ nhập search tới mở detail 0,71–1,36 giây, commit/readback completion 0,36–0,64 giây. Mốc đo bao gồm thao tác Playwright, kích hoạt semantics và Emulator cục bộ. Cả hai lượt ghi 0 uncaught page error và 0 HTTP(S) request tới origin bên ngoài. App shell HTTPS có 12.926.336 byte giải nén, tổng nội dung nén Brotli 6.074.039 byte. Console ở mọi màn, Lighthouse, tải mạng chậm, bộ nhớ và danh sách ở quy mô 200–500 còn `NOT_RUN`.

Bản fixture sau khi bổ sung hồ sơ có `main.dart.js` 3.798.403 byte, tăng 6.268 byte so với `5aab2d7`. Lượt Chromium release kiểm thử hồ sơ đo 1,22 giây đến sign-in, 0,72 giây từ nhập search đến mở Place detail và 0,48 giây để lưu rồi đọc lại completion. Build HTTPS ở lượt đó có 13.105.385 byte trước nén và 6.239.736 byte nội dung Brotli. [Chromium](../evidence/web-v1-profile-browser-20261203T045712109Z/receipt.json) · [HTTPS](../evidence/web-v1-planner-retry-20261203T045739157Z/browser-receipt.json)

Bản fixture `a137e40` có `main.dart.js` 3.810.271 byte, tăng 10.099 byte so với bản điều hướng. Lượt đo loopback ghi 1,17 giây đến sign-in, 0,99 giây từ search tới chi tiết địa điểm và 0,51 giây lưu rồi đọc lại completion. Gói HTTPS có 13.118.109 byte trước nén và 6.245.703 byte nội dung Brotli. [Chromium](../evidence/web-v1-trip-metadata-browser-20261203T054455880Z/receipt.json) · [HTTPS](../evidence/web-v1-trip-metadata-https-20261203T054053091Z/browser-receipt.json)

## Gate và công việc tiếp theo

| Gate | Trạng thái | Phần còn lại |
| --- | --- | --- |
| Functional | FAIL | Còn các use case trong traceability, gồm bù độ phủ ngày và lifecycle Trip, các trạng thái phiên và quản lý dữ liệu tài khoản. |
| Data | NOT_RUN | Release đã qua DQ. Còn mở rộng quy mô, duyệt nguồn NParks, xác nhận usability với catalogue đa dạng hơn. |
| Security | PASS | Phạm vi sandbox đã chạy, gồm outsider, UID, fixture auth, owner/viewer và denied writes. Không cấp Editor trong hợp đồng hiện tại. |
| Quality | NOT_RUN | 32 kịch bản browser đã có kết quả hoặc lý do không áp dụng. Còn xác minh các use case và kiểm thử hiệu năng ngoài ma trận này. |
| Visual | NOT_RUN | Ma trận Chromium đạt. Còn kiểm tra khi tăng cỡ chữ và đối chiếu trình duyệt khác. |
| Operations | PASS | Có lệnh tái tạo dataset, fixture identities, build, receipt và quy trình local. |

Guide editor giữ một nháp riêng trên mỗi tài khoản. Guide search lọc các trang đã tải. Account sandbox yêu cầu sign-in sau reload. Sau revoke, danh sách của viewer có lúc báo quyền không khả dụng thay cho trạng thái trống. Cả hai trạng thái đã được kiểm tra theo điều kiện truy cập. Browser HTTPS local giữ dữ liệu theo đúng `scheme://host:port` của B15. Chrome đã có lượt giữ shell B15 trong kiểm thử cập nhật, cả với build B16 đối chứng. Hai lượt sau kích hoạt app shell mới và qua migration. [Quan sát shell cũ](../evidence/web-v1-https-20261203T034701559Z/upgrade-shell.json) · [B16 và iPhone](../decisions/B16-local-trip-workflow.md)

Các verifier chạy trên Emulator loopback và TLS local. Firebase Cloud, Spark, admission và remote Git giữ cấu hình/trạng thái hiện có.
