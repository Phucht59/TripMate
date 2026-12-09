# B13C — Chuẩn bị pilot Firebase Spark

## Trạng thái ngày 1 tháng 12 năm 2026

Owner xác nhận project `tripmate-518b6`, số `250622662177`, Spark với Cloud Billing chưa liên kết, Firestore Native Standard, database `(default)` tại `nam5`, Email/Password đã bật, Rules deny-all và chưa có composite index thủ công. Owner báo đã xóa `admin_feliz`, đã đăng ký Web App, chưa thấy Hosting deployment và thấy bốn service account trong IAM. Đây là bằng chứng do Owner cung cấp. B13C chỉ kiểm tra cục bộ.

Chuẩn bị B13C gồm dữ liệu synthetic, Email/Password, `nam5`, Spark và cleanup thủ công. B13D yêu cầu phê duyệt riêng cho triển khai cấu hình và vận hành live. `app/lib/main_cloud.dart` giữ `_admittedSandbox = null`. Cổng web chỉ bind loopback. [Quyết định B13D và hai hợp đồng phê duyệt](B13D-d09-configuration-gates.md)

## Rà soát bảo mật

Baseline `97944f10f966da0260ffc19784bafdd19a3ba66d` có Rules SHA-256 `AECF076D33853149856152162FB5FA7EDACEC1B7C9DBA3CF27108044918ECCF8` và indexes SHA-256 `780FBFA64B367A080761D5EFEDBDEB41738ED8AB6D081844114E03681E0F4000`. B13C giữ nguyên Rules, indexes, runtime và runner Emulator của B13B. Cấu hình dành cho lần duyệt deploy nằm dưới `firebase/b13c/`.

| Phạm vi | Kết quả rà soát và quyết định |
| --- | --- |
| Audience, Auth và membership | B13B ràng buộc audience với marker động và nhận mọi member synthetic được bật. Bộ B13C cố định project, database, review, hai UID và provider `password`. Marker cần timestamp hết hạn. Outsider đăng nhập Auth được, Firestore từ chối kể cả khi cấu hình nhầm membership cho UID này. |
| Ghi khi admission đóng | B13B dùng header với `member()` để ràng buộc các ghi plan, receipt và projection trong cùng transaction. B13C giữ ràng buộc này và chỉ có một đường cập nhật header. Khi marker thiếu, sai review, hết hạn hoặc đóng, lần đọc, ghi journal và giao dịch với journal tạo trước đều bị từ chối. Client không có quyền mở marker, cấp membership hoặc sửa grant. Quyền IAM quản trị độc lập với Rules. |
| Cách ly tài khoản | Owner đọc plan và journal của chính mình. Viewer chỉ đọc projection theo đúng UID và index riêng. Truy vấn danh sách trip vẫn dùng bộ lọc `ownerId/state` hiện tại của Flutter. Seed inventory phải xác nhận chỉ có một trip và không có tài liệu khác thuộc hai UID. |
| Tách trường riêng | So sánh map của activity chỉ cho đổi `title`. Projection chỉ cho tăng `revision`. Rules trả toàn bộ tài liệu khi cho phép đọc, nên projection do operator tạo phải chỉ có trường trong allowlist của dataset. Tên riêng, owner UID và private plan không xuất hiện trong projection. [Firestore field access](https://firebase.google.com/docs/firestore/security/rules-fields) |
| Journal, receipt và retry | Operation ID 20 ký tự trên đường dẫn actor. Journal cố định target, base, UTC issue time và digest; receipt mới liên kết cùng header và plan. Rules tính lại digest từ title và item, và cấm sửa receipt. Khi restart, client lấy journal rồi đối chiếu receipt. Bản nháp đang giữ trong phiên có thể áp dụng lại sau conflict. |
| Revoke, expiry, stale | B13B kiểm tra grant, owner, revision và policy. B13C còn buộc binding đúng trip, grant khớp trạng thái và access revision trong một share state duy nhất. Projection cũ vẫn lệch revision sau rename, nên đọc bị từ chối. Xóa projection cho phép lần thử lại cập nhật ba tài liệu. Revoke, remove và stale restore là thao tác operator. |
| Fixture và bề mặt ngoài pilot | B13B có nhánh demo worker/spike, bookmarks, create/close, social và quản trị chia sẻ. Bộ B13C cấm các ghi này và giới hạn đổi tên vào một trip, một ngày và một activity. Flutter shell vẫn có nút ngoài phạm vi, ví dụ New trip và Close trip. Backend từ chối các nút đó. Smoke chỉ dùng Today, Trips, Viewer và Privacy & Data. |
| Runtime và thu hồi | `SessionGate` đọc member và marker từ server, kiểm tra project và review, tắt persistence trên web. Today và Trips dùng listener metadata và đọc plan có xác nhận revision. Viewer dùng kiểm tra server và giới hạn hiển thị 10 giây. Đóng admission chặn lượt đọc tiếp theo, trong khi bytes đã giao có thể còn trong phiên hoặc ảnh chụp. Dừng client là một bước cleanup riêng. Loopback giới hạn origin của bản build, còn Auth và Rules giới hạn truy cập Firestore. |

### Ngân sách Rules

Đếm tĩnh trước khi tái sử dụng kết quả đọc. B13B có 20/20 lượt trên giao dịch shared rename. Bộ B13C dùng projection cố định và chứng minh ghi projection qua thay đổi header cùng request. Điều này loại bỏ lookup share state ở header và lookup binding/receipt ở projection trên đường ghi. Share state vẫn được kiểm tra khi Viewer đọc. [Firestore Rules access-call limits](https://firebase.google.com/docs/firestore/security/rules-conditions#access_call_limits)

| Đường ghi | Header | Plan | Receipt | Projection | Tổng |
| --- | ---: | ---: | ---: | ---: | ---: |
| Có projection | 6 | 3 | 6 | 2 | 17 |
| Thiếu projection, commit sau retry | 5 | 3 | 6 | 0 | 14 |

Ghi journal tối đa 3 lượt riêng, truy vấn binding tối đa 2 lượt Rules và trả tối đa 1 bản ghi. Viewer point read tối đa 8 lượt Rules. Các mức này không phải số lượng reads trên hóa đơn. Firebase Emulator không xác nhận trạng thái index production. Bộ deploy có đúng hai composite cho danh sách trip và journal. Truy vấn binding dùng single-field `trip`, Viewer index dùng document ID. [Firestore indexes](https://firebase.google.com/docs/firestore/query-data/index-overview)

## Dữ liệu và bằng chứng offline

Chạy trong repo Windows với SDK đã pin.

```powershell
. .\.local\activate.ps1
.\scripts\verify-cloud-pilot.ps1
```

Chạy riêng dry-run với ngày UTC dự kiến khi cần chuẩn bị hồ sơ mới. Đây là ngày hiển thị trong Today, tránh chạy qua nửa đêm UTC.

```powershell
node firebase/b13c/smoke.mjs --project tripmate-518b6 --date 2026-12-01 --output .local/b13c-review
```

Dry-run tạo `operator-plan.json`, template approval mặc định đóng và receipt chứa hash artifact/dataset. Manifest gồm 12 tài liệu mới, không có marker mở admission. Có một destination Lumen Harbor, một place Signal Quay, release `b13c-pilot-v1`, một private trip với một activity có lịch, hai memberships, binding/state/projection/grant/index. Outsider có tài khoản Auth và không có membership. Dữ liệu hoàn toàn hư cấu, do TripMate tạo riêng cho pilot. Policy không cấp prepared-download, copy-to-trip hay copy-address. Giá trị timestamp trong REST JSON có kiểu Firestore `timestampValue`.

Trong lần xác minh ngày 1 tháng 12, bộ chuẩn B13B qua đủ 135 kiểm tra, smoke Flutter shared rename qua R1–R5, và B13C qua 4 test offline cùng 4 test Rules/REST cục bộ. B13C mô phỏng Auth tại test boundary và gửi Firestore REST qua loopback. Luồng R1–R5 gửi 73 request và 23 lượt ghi đề nghị, gồm lần gửi R4 bị từ chối 403. Bốn lần đổi tên được commit. Marker đóng đã chặn đọc với token hiện hữu. Số liệu cục bộ không phản ánh billing hoặc trạng thái indexes dự án thật. Các receipt nằm trong `docs/evidence/` với tiền tố `foundation-`, `b13b-shared-` và `b13c-`.

## Gate A — Triển khai cấu hình

1. Chạy guard ở chế độ chỉ đọc. Kiểm tra inventory gồm toàn bộ descendants, index/TTL, Auth, Hosting, IAM, billing và Rules deny-all. Ghi đánh giá tác động riêng với trạng thái đo D09. `NO_SAMPLES` giữ giá trị `null`. [Đánh giá tác động B13D](B13D-d09-configuration-gates.md#đánh-giá-tác-động)
2. Lưu approval Gate A do Owner xác nhận trong `.local/` và kiểm tra cửa sổ UTC còn hiệu lực. Dùng một deploy operator với phiên đăng nhập Firebase CLI cục bộ, workspace sạch và toolchain đã pin. Nếu cần đăng nhập, Owner chạy `firebase login` bằng CLI đã pin và xác thực trong trình duyệt của mình. Token ở kho xác thực mặc định của CLI. [Firebase CLI](https://firebase.google.com/docs/cli)
3. Dùng duy nhất cấu hình `firebase/b13c/firebase.json`. Guard gọi API quản trị riêng cho hai indexes và release Rules. Nếu lỗi, guard giữ hoặc khôi phục deny-all và ghi trạng thái index. Kiểm tra receipt, hai index `READY`, hash Rules, billing và admission đóng. Nếu có tác vụ index dở dang, giữ deny-all và xin Owner duyệt kế hoạch xử lý trước khi chạy lại.

```powershell
. .\.local\activate.ps1
.\scripts\b13d-gate-a.ps1
.\scripts\b13d-gate-a.ps1 -Deploy -Approval .local/b13d-gate-a-owner-approved.json
```

Dòng cuối dành cho lần triển khai đã có phê duyệt Gate A hợp lệ. Receipt có tên thư mục riêng do runner tạo trong `docs/evidence/`.

## Gate B — Checklist vận hành live

Hồ sơ B13E đưa vào guard live, ngân sách, build cô lập và quy trình phục hồi. Dùng [runbook B13E](B13E-live-pilot-runbook.md) để đối chiếu approval Gate B sau Gate A. Các bước B13C dưới đây ghi lại hợp đồng thử nghiệm ban đầu.

Gate B chờ phê duyệt riêng. Sau khi Gate A xác minh thành công, Owner đối chiếu phê duyệt và bằng chứng D09 trước khi chạy từng scope. Data operator, revoke và cleanup theo quyết định Owner.

1. Owner duyệt riêng các scope trong template live, hash của sáu artifact và file Web options, ngày UTC, cửa sổ tối đa 60 phút, phân công vai trò, headroom đủ cả năm ngưỡng D09 và phương án cleanup. Đối chiếu index IDs, hash Rules và toàn bộ inventory trước seed. Các cờ xác nhận cấu hình trong template live ghi nhận Gate A, và mọi triển khai lại phải qua Gate A của chính lần đó.
2. Data operator dùng danh tính Google Cloud đã cấp phép tạm thời cho thao tác dữ liệu tại `(default)`, ví dụ `roles/datastore.user` phù hợp với IAM thực tế. Role này có quyền ở cấp dữ liệu database, nên scope path hẹp là ràng buộc quy trình với manifest và đối chiếu thứ hai. Dùng Google OAuth ngắn hạn cho Firestore REST `documents:commit`. Gửi đúng các object `writes` được duyệt. Seed có precondition tài liệu chưa tồn tại. Dùng `updateTime` đã xác nhận cho thao tác sửa/xóa khi có khả năng ghi đồng thời. Các thao tác operator tương tác với IAM, khác với Firebase ID token của client chạy qua Rules. [Firestore REST authentication](https://firebase.google.com/docs/firestore/use-rest-api)
3. Đối chiếu Web options từ Web App đã đăng ký. Cần đúng `projectId: tripmate-518b6`, `messagingSenderId: 250622662177`, `appId: 1:250622662177:web:…`, API key công khai của Web App và trường Firebase yêu cầu từ Console. Lưu file Web options dưới `.local` khi được duyệt, ghi hash, sử dụng review `B13C-tripmate-518b6-shared-rename-v1`. Trong bản pilot riêng đã duyệt, tạo `ReviewedSandbox(options: FirebaseOptions(...), review: ...)` và build với `scripts/build-sandbox.ps1 -Project tripmate-518b6`. Ghi hash `main.dart.js` và kiểm tra CSP của build trước khi chạy. Source mặc định giữ admission đóng. Serve build riêng trên `127.0.0.1`, với Auth/Firestore persistence tắt.
4. Khi dữ liệu, build, index và quyền đã đối chiếu xong, chỉ operator mở `runtimeAdmission/current` với `project: tripmate-518b6`, `review: B13C-tripmate-518b6-shared-rename-v1`, `sparkApproved: true`, `expiresAt` là Firestore timestamp đúng hạn của approval. Hết hạn thì Rules tự từ chối. Dùng cleanup thủ công theo scope đã duyệt.

## Smoke sau khi được phê duyệt

Runner độc lập dùng Firebase Auth password và Firestore REST, kiểm tra UID/audience/provider, marker, server reads, hai truy vấn composite, receipt và toàn bộ projection. Runner xác minh hợp đồng giao dịch qua REST. Phiên Flutter riêng kiểm chứng Today/Trips, nhãn Save/conflict, phiên Viewer và Privacy & Data trên bản build pilot.

Lệnh dưới đây dành cho lần chạy có approval. Dùng terminal tương tác, ba mật khẩu synthetic chỉ qua môi trường tiến trình tạm thời từ kênh đã duyệt. Tên biến là `TRIPMATE_PILOT_OWNER_PASSWORD`, `TRIPMATE_PILOT_VIEWER_PASSWORD` và `TRIPMATE_PILOT_OUTSIDER_PASSWORD`. Giữ giá trị ngoài command history, source, file approval và receipt. Tắt transcript/debug và xóa biến ở tiến trình cha khi kết thúc.

```powershell
node firebase/b13c/smoke.mjs --live --project tripmate-518b6 --date YYYY-MM-DD --approval .local/owner-approved.json --web-options .local/pilot-web-options.json --output .local/b13c-live-run
```

| Mốc | Hành động và bằng chứng |
| --- | --- |
| R1 | Owner và Viewer đúng UID đọc dữ liệu được cấp. Outsider xác thực thành công, đọc catalog/trip/projection bị từ chối. Viewer sai tài khoản bị từ chối plan và receipt, Owner không đọc projection. Kiểm tra index theo query thực tế. |
| R2 | Owner đổi title activity có lịch. REST runner bỏ kết quả ngay sau commit thành công để mô phỏng mất phản hồi. Thử lại cùng operation ID xác nhận cùng receipt; phiên Owner thứ hai gặp conflict từ R1. So sánh nguyên payload Viewer chỉ đổi revision. Phiên đăng nhập mới lấy journal và đối chiếu receipt. Với Flutter, thực hiện kiểm thử transport/disconnect riêng và kiểm tra Today/Trips cùng title trước khi tiếp tục. |
| R3 | Data operator gửi `revoke.writes` để đổi grant/state và xóa index trong cùng commit. Owner đổi title. Viewer mở lại cùng đường dẫn và nhận từ chối từ server. |
| R4 | Data operator gửi `removeProjection.writes`. Owner đổi title, được thử lại một lần cùng ID nếu ghi projection vắng trả 403/404. Operator kiểm tra projection vẫn vắng trước R5. |
| R5 | Data operator gửi `restoreStaleProjection.writes` để tạo lại projection cũ có chủ đích và grant active. Viewer bị từ chối trước và sau đổi title. |
| Đóng | Data operator gửi `close.writes`. Dùng phiên có token hiện hữu xác minh Owner và Viewer đều bị từ chối đọc. |

REST và Flutter đều thay đổi revision. Chạy tuần tự với lần seed R1 tách riêng nếu cần chạy đủ hai luồng. Chỉ reseed sau cleanup đã được Owner duyệt, trong cùng ngân sách và với một nguồn ghi tại một thời điểm. Lỗi mạng, quota, lỗi quyền bất ngờ hoặc index chưa Ready thì dừng. Mỗi REST run giới hạn 90 requests, 28 lượt ghi gửi đi, 0 delete từ client, 5 lần gửi giao dịch rename và 15 phút. Chỉ R4 có retry ghi tự động và đúng operation ID. Quota ngày giữ tối đa 5.000 reads, 2.000 writes, 1.000 deletes, 100 MiB storage và 1 GiB outbound/tháng. Đối chiếu Console trước/trong/sau, ghi rõ số liệu có độ trễ hoặc thiếu. Dừng nếu thiếu headroom hoặc scope thay đổi. Spark, billing unlinked. Các dịch vụ tính phí nằm ngoài phạm vi. [Firestore quotas](https://firebase.google.com/docs/firestore/quotas)

## Cleanup và rollback

1. Đóng marker trước, kiểm tra quyền bằng token của phiên hiện hữu. Sau đó đóng mọi client, disable ba synthetic Auth users và revoke refresh tokens theo quyền Auth đã duyệt. Đóng marker là biện pháp tức thời của Firestore ngay cả khi ID token cũ còn hiệu lực. [Firebase Auth session management](https://firebase.google.com/docs/auth/admin/manage-sessions)
2. Khi cần rollback, Rules operator khôi phục `deny-all.rules` trên đúng database. Xác minh lượt đọc sau đó vẫn bị từ chối. Ghi thời điểm, người thao tác và Rules release.
3. Data operator xóa đúng `cleanupSeedPaths`. Với hai collection động, liệt kê có giới hạn, so thư mục theo Owner UID, operation IDs trong receipt và target trip/review namespace. Kiểm tra journal/receipt mồ côi nếu lần chạy dừng sau khi gửi ghi. Xóa từng tài liệu đã đối chiếu, bao gồm grant/index ở subcollection. Xóa đúng hai index IDs tạo cho pilot theo phê duyệt. Giữ project, database và mọi tài nguyên ngoài manifest. Rút quyền tạm của operator và lưu bằng chứng từ chối sau cleanup.
4. Lưu receipt được lược bỏ thông tin nhạy cảm, hash Rules/indexes/artifact, các revision và operation ID, trạng thái indexes, số liệu Console và nhật ký trách nhiệm operator. Giữ mật khẩu, token, request headers và Web options ngoài evidence. Ghi mức chi và nguồn bằng chứng.

## Backlog Auth V1.0

Google Sign-in, Email/Password cho người dùng V1, Guest Mode local và Account Linking là backlog. Apple và các provider khác được đánh giá sau. Pilot tiếp tục yêu cầu password.
