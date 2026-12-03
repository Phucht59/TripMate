# TripMate Web V1 · Release notes và bàn giao

Ngày 03/12/2026, branch `codex/tripmate-web-v1`, xuất phát từ B17 `b3ef531`. Runtime Web đã kiểm thử ở `e4155de`. Thay đổi sau commit đó mở rộng bộ kiểm thử và cập nhật hồ sơ nghiệm thu. **Web Acceptance Gate · FAIL.** Bản build local chạy được và các luồng đã xác minh có thể review. [PRD và 12 module](../product/WEB-V1-PRD.md) · [Hành trình và tiêu chí](../product/WEB-V1-WORKFLOWS.md) · [133 use case và 32 E2E](../qa/WEB-V1-TRACEABILITY-MATRIX.md)

Bảng nghiệm thu ghi 81 use case PASS, 51 NOT_RUN và 1 NOT_APPLICABLE. Browser E2E có 22 PASS, 8 NOT_RUN và 2 NOT_APPLICABLE. Receipt Chromium tính số nhóm kiểm tra đã chạy, có nhóm kiểm tra nhiều E2E cùng lúc.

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

## Phạm vi đã kiểm thử

| Hạng mục | Trạng thái | Kết quả |
| --- | --- | --- |
| Static analysis và build | PASS | Dart analyzer sạch. Build release dành cho Auth/Firestore Emulator và build local HTTPS hoàn tất |
| Unit và widget | PASS | 65 bài Flutter. Có keyboard layout B15, local workspace B16, isolation, revision và Today |
| Emulator và quyền | PASS | 63 bài, gồm quyền đọc/ghi owner/member/viewer/outsider, grant/revoke, replay, stale revision và hai bài authored guide. Privacy fixtures B12 chạy dưới authority test |
| Pipeline dữ liệu | PASS | 9 bài B04 và 8 bài B11. Hai lượt stage Singapore cùng projection byte-identical. 26 địa điểm, 8 guide đã biên tập, 83 hàng quarantined |
| Chromium Sandbox | PASS | 14 kiểm tra gồm xác thực, cách ly, Saved qua reload, mở venue thật, nháp guide, publish/copy/unpublish, completion/Undo và grant/revoke |
| Chromium HTTPS | PASS | 14 kiểm tra, gồm Apply/Cancel, reorder, move sang ngày khác, lưu khi offline, mở lại khi máy chủ ngừng, reconnect và fixture B15 giữ dữ liệu/receipt qua lần ghi kế tiếp |
| Visual Today | PASS | 8 viewport với kích thước đã xác minh và kiểm tra overflow. Đã xem ảnh Today, Place, Account, Guide editor, Guide detail, Trip/Planner desktop, Activity editor mobile và Share preview |
| Visual toàn bộ luồng | NOT_RUN | Chưa có đủ ảnh cho mọi màn, dữ liệu dài, keyboard focus, scroll và tương phản. Bản Singapore dùng layout hiện có và bìa text-first |
| iPhone Safari/Home Screen | NOT_RUN | Phiên này không chạy thiết bị thật. Xác nhận B16 trước đó ở tài liệu B16 |

[Foundation receipt](../evidence/foundation-20261203T034549636Z/receipt.json) · [Chromium release receipt](../evidence/web-v1-20261203T034352419Z/receipt.json) · [Chromium có grant/revoke](../evidence/web-v1-dev-105455/receipt.json) · [HTTPS Planner, B15 và offline](../evidence/web-v1-https-20261203T035339382Z/browser-receipt.json) · [Data receipt](../evidence/web-v1-data-20261203T034200602Z/receipt.json)

Ở hai lượt Chromium release loopback, startup tới sign-in 1,18–1,65 giây, từ nhập search tới mở detail 0,71–1,36 giây, commit/readback completion 0,36–0,64 giây. Mốc đo bao gồm thao tác Playwright, kích hoạt semantics và Emulator cục bộ. Cả hai lượt ghi 0 uncaught page error và 0 HTTP(S) request tới origin bên ngoài. App shell HTTPS có 12.926.336 byte giải nén, tổng nội dung nén Brotli 6.074.039 byte. Console ở mọi màn, Lighthouse, tải mạng chậm, bộ nhớ và danh sách ở quy mô 200–500 còn `NOT_RUN`.

## Gate và công việc tiếp theo

| Gate | Trạng thái | Phần còn lại |
| --- | --- | --- |
| Functional | FAIL | Cập nhật profile và hoàn thiện hợp đồng chỉnh metadata/duplicate Trip. Xác minh guide v2 trong browser và các trường hợp route/back/forward, invalid/retry, Privacy end-to-end. |
| Data | NOT_RUN | Release đã qua DQ. Còn mở rộng quy mô, duyệt nguồn NParks, xác nhận usability với catalogue đa dạng hơn. |
| Security | PASS | Phạm vi sandbox đã chạy, gồm outsider, UID, fixture auth, owner/viewer và denied writes. Không cấp Editor trong hợp đồng hiện tại. |
| Quality | NOT_RUN | Còn các kịch bản browser bắt buộc trong traceability. Chạy lại các gate sau khi bổ sung. |
| Visual | NOT_RUN | Hoàn thiện screenshot và visual QA theo từng màn, đồng thời kiểm tra bằng dữ liệu thường và trạng thái dài. |
| Operations | PASS | Có lệnh tái tạo dataset, fixture identities, build, receipt và quy trình local. |

Guide editor giữ một nháp riêng trên mỗi tài khoản. Guide search lọc các trang đã tải. Account sandbox yêu cầu sign-in sau reload. Sau revoke, danh sách của viewer có lúc báo quyền không khả dụng thay cho trạng thái trống. Cả hai trạng thái đã được kiểm tra theo điều kiện truy cập. Browser HTTPS local giữ dữ liệu theo đúng `scheme://host:port` của B15. Chrome đã có lượt giữ shell B15 trong kiểm thử cập nhật, cả với build B16 đối chứng. Hai lượt sau kích hoạt app shell mới và qua migration. [Quan sát shell cũ](../evidence/web-v1-https-20261203T034701559Z/upgrade-shell.json) · [B16 và iPhone](../decisions/B16-local-trip-workflow.md)

Bước tiếp theo là hoàn tất **UC-AUTH-08** với cập nhật profile của chính fixture user và test owner/other/disabled. Sau đó nối các E2E còn thiếu trong bảng. Các verifier chạy trên Emulator loopback và TLS local. Firebase Cloud, Spark, admission và remote Git giữ cấu hình/trạng thái hiện có.
