# Cài đặt và vận hành an toàn

## Windows

Giải nén vào đường dẫn ngắn, mở PowerShell 7 tại thư mục src của repo hoặc source trong ZIP phát hành cũ. Cần Git, Node.js 24, npm, JDK 21 và Edge. Máy QA bổ sung Chrome, Firefox và WebKit. Dùng CLI Firebase trong firebase/node_modules và Vercel CLI đã đăng nhập đúng nhóm. Đọc báo cáo ngoại tuyến không cần cài công cụ. Chạy lần đầu cần mạng.

```powershell
npm.cmd ci
npm.cmd --prefix firebase ci
npx.cmd playwright-core install firefox webkit
npm.cmd run lint
npm.cmd run typecheck
npm.cmd --workspace services/api run openapi -- --check
$env:GCLOUD_PROJECT='demo-tripmate-foundation'
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
firebase/node_modules/.bin/firebase.cmd emulators:exec --only auth,firestore --config firebase/firebase.json --project demo-tripmate-foundation "npm.cmd test && npm.cmd --prefix firebase run test:rules"
npm.cmd run build
```

Local UI dùng scripts/travel-local.ps1 theo ../report/beta2/field-notes.md. Đóng terminal này trước các thao tác cloud. Không trỏ seed, mock media hoặc OTP giả vào cloud. DEV chỉ dùng máy mình, emulator là dự án demo. Staging và production khác Firebase Auth, Firestore, Hosting, Vercel project, danh tính Google, khóa ký, bucket và khóa gửi thư. Hai bên cùng tổ chức Vercel, dự án Supabase và hạn mức Resend. Dùng khối môi trường Production trong từng project Vercel riêng. Không đồng bộ secret sang Preview hoặc Development.

| Cấu hình | Staging | Production |
|---|---|---|
| TRIPMATE_ENV | staging | production |
| TRIPMATE_FIREBASE_PROJECT | tripmate-stg-518b6 | tripmate-518b6 |
| TRIPMATE_GCP_NUMBER | 429670417205 | 250622662177 |
| Vercel project | tripmate-stg-api-518b6 | auth-otp-vercel |
| TRIPMATE_AUTH_ORIGINS | https://tripmate-stg-518b6.web.app và firebaseapp.com tương ứng | https://heytripmate.me |
| TRIPMATE_MEDIA_BUCKET | tripmate-staging | tripmate-private |
| TRIPMATE_MEDIA_SUPABASE_URL | HTTPS dự án Supabase Tripmate | Cùng dự án |
| TRIPMATE_PUBLIC_BROWSING | true | true |
| TRIPMATE_STORIES_ENABLED | false | false |
| TRIPMATE_OTP_MAIL_PROVIDER | resend | resend |
| TRIPMATE_OTP_FROM_EMAIL | TripMate Staging, auth@heytripmate.me | auth@heytripmate.me |

TRIPMATE_AUTH_OTP_SECRET là khóa HMAC ngẫu nhiên, TRIPMATE_OTP_RESEND_API_KEY chỉ dùng phía máy chủ. TRIPMATE_MEDIA_SIGNING_KEY là khóa riêng Ed25519 dạng PKCS8 base64. Cả ba là Secret trong Vercel. Không lưu vào .env trong source, không dùng tiền tố VITE_. Ứng dụng Beta 2 ưu tiên Vercel OIDC qua Google Workload Identity Federation. Pool tripmate-vercel, provider vercel, điều kiện ràng buộc team, project ID và subject production cụ thể. Service account beta2-authority dùng role tripmateBetaRuntime cho thao tác entity, đọc metadata và quản lý xác minh Firebase Auth. Không dùng khóa JSON lâu dài trong phiên Beta 2. Biến Admin cũ vẫn còn trong project production vì bản trước cần khi rollback. Sau hạn rollback phải đánh giá và thu hồi riêng.

### Ảnh

Hai khóa ký độc lập. scripts/provision-media.ps1 chỉ dùng lúc khởi tạo khóa, với project đã link ở .local/launch/api-stg hoặc api-prod. Đưa đúng khóa công khai vào supabase/functions/tripmate-media/index.ts. Edge Function tự xác minh Ed25519 nên gateway không kiểm JWT Supabase. Chữ ký ràng buộc method, bucket, ID và thời gian trong 30 giây. Khóa quản trị mặc định nằm tại Supabase. Không ghi URL ký hoặc header vào log. Thay cặp khóa theo từng bên, dùng giai đoạn chấp nhận hai khóa công khai khi xoay khóa và xóa khóa cũ sau khi kiểm chứng.

Bucket private, WebP tối đa 1 MiB. Ticket PUT có hiệu lực 2 giờ. File phải giải mã được, chiều tối đa 1600 px, một khung và không có EXIF. Kiểm SHA-256 khi liên kết và đọc. Thử lại cùng intent sau mất phản hồi. DELETE /v1/media/{mediaId} chỉ cho chủ hủy slot chưa liên kết hoặc ảnh của bài đã thu hồi. Khi storage lỗi, cờ retiring chặn gắn mới và cho phép thử lại DELETE. Kiểm tra lại sau 2 giờ nếu vẫn có ticket còn hiệu lực. Chưa có tác vụ tự động quét orphan. Không xóa nhầm media đang dùng. Hạn mức [Edge Functions Free](https://supabase.com/docs/guides/functions/pricing) là 500.000 lượt gọi mỗi tháng. Tính thêm lượt đọc khi đăng, kiểm tra lại và thu hồi.

## Quy trình phát hành

1. Lưu SHA sạch, ứng dụng đang phục vụ, Hosting version, deployment API, ruleset và mức sử dụng. Chạy kiểm tra Windows ở trên. Các scripts build nhận TRIPMATE_RELEASE là SHA đủ 40 ký tự. Với ZIP không có .git, dùng SHA trong manifest.
2. Dùng firebase apps:sdkconfig WEB với app ID và --project cụ thể, --json, ghi vào .local/launch/stg-sdk.json hoặc prod-sdk.json. scripts/build-cloud-web.mjs stg hoặc prod chỉ cho phép đúng cặp API và Firebase. scripts/package-authority.mjs tạo package độc lập. Chạy npm install --ignore-scripts trong package staging để tạo lock, dùng chính lock này cho production và kiểm npm ci. Chỉ tải api/index.mjs, package.json, package-lock.json và vercel.json. Loại mọi .env, log và node_modules. Không tải cả repo.
3. Chạy node scripts/migrate-beta2.mjs stg --dry-run. Phiên bản beta2-001 dùng catalog đóng gói trong API, không nhập ngược từ máy giả lập. Kiểm schema, nguồn ảnh, file và hash. Chế độ --apply kèm tên dự án đầy đủ chỉ tạo chỉ mục còn thiếu cho beta2Posts. Không chạm index cũ hay thông tin người dùng. Chờ READY. Reconcile so từng trang và 8 checksum ảnh. Rollback catalog bằng API và Web cùng SHA cũ. Không xóa index khi rollback.
4. Deploy đúng Hosting site và project Vercel staging. Chạy node scripts/monitor-cloud.mjs stg, node scripts/check-hosted-web.mjs stg, node scripts/check-cloud-staging.mjs, chạy lại với --media và node scripts/migrate-beta2.mjs stg --reconcile. Chỉ chạy scripts/check-live-mail.mjs stg SHA khi chủ hộp thư kiểm soát TRIPMATE_TEST_MAILBOX sẵn sàng. Cửa sổ Edge riêng, người thử tự nhập mã. Không lưu mã, token, ảnh màn hình đăng nhập hay mật khẩu.
5. Đối chiếu lại project production. Chỉ khi các cổng đạt mới tạo index và triển khai rules đã thử. Không dùng --force. Đóng gói lại đúng môi trường. Vercel deploy --prod --skip-domain tạo candidate. Kiểm tra bằng vercel curl đúng deployment với Origin thật, API health, Firestore và capability. Chỉ promote đúng deployment khi chỉ mục sẵn sàng. Kiểm tra CORS và API domain trước khi chỉ deploy hosting bằng cấu hình .local/launch/hosting-prod/firebase.json với --project tripmate-518b6.
6. Chạy monitor-cloud.mjs prod, check-hosted-web.mjs prod, migrate-beta2.mjs prod --reconcile, check-live-mail.mjs prod SHA với hộp thư đã đồng ý. Dùng địa chỉ cộng Gmail riêng, không dùng tài khoản có sẵn. Không chạy script kiểm thử staging với project production. Kiểm tra lại dữ liệu QA đã được dọn. Hạn mức chống lạm dụng và số lần gửi thư đã dùng được giữ nguyên.

## Giám sát và khôi phục

Chạy node scripts/monitor-cloud.mjs prod SHA trước và sau phát hành. Mã thoát khác 0 nếu sai phiên bản hoặc kiểm tra lỗi. Chương trình không sửa dữ liệu. Health xác nhận cấu hình, không chứng minh email đã đến. Xem sự kiện http và authority-error trong Vercel theo requestId, route mẫu, status, elapsedMs và release. Không dùng log body, URL truy vấn, clipboard hay token. Dashboard Firebase kiểm lượt đọc, ghi và quota. Dashboard Supabase kiểm Storage, egress và Edge Function. Resend kiểm deliveries, bounce, quota và DNS. Đối chiếu beta2ProviderQuotas của cả hai Firebase vì cùng quota thư. Chưa có lịch chạy hoặc cảnh báo bên ngoài.

| Sự cố | Xử lý |
|---|---|
| API không đáp ứng | So sánh health, CORS, release và thời gian p95 trong log, kiểm tra deployment trước. Nếu 503 liên tiếp sau rollout, dừng mời dùng, rollback rồi smoke lại. |
| Firebase lỗi | Kiểm tra trạng thái dịch vụ, OIDC subject, IAM, quota, index và vùng. Không mở Rules hoặc chuyển dữ liệu sang local. |
| OTP không tới | Kiểm tra status, thời gian chờ 60 giây, giới hạn 5 lần/giờ và 5 lần sai, SPF/DKIM, địa chỉ gửi, bounce và suppression. Không cấp quyền bằng tay. Kiểm tra receipt nếu Auth đã hoàn tất. |
| Upload lỗi | Kiểm tra quyền, bucket, CORS, giờ hệ thống, TTL, size, WebP và quota. Dùng lại intent cùng SHA. Không đặt bucket public. |
| 409, timeout | Đọc operations theo ID, kiểm revision hiện tại. Tải lại và yêu cầu giải quyết khác biệt khi không thể ghép an toàn. Không phát lại bằng ID mới khi chưa biết kết quả. |
| 429, hết quota | Tôn trọng thời gian thử lại, dừng tác vụ không thiết yếu và mời mới. Đối chiếu quota 70% và 90% trước khi mở lại. Không bật billing tự động. |
| Lỗi phát hành | Giữ candidate chưa promote, sửa và thử staging. Nếu đã promote, dùng các điểm khôi phục dưới đây. |
| Sự cố bảo mật | Giới hạn ghi, thu hồi credential bị lộ, giữ bằng chứng đã che dữ liệu, kiểm tra quyền và đánh giá thông báo cho người bị ảnh hưởng. |
| Hỏng dữ liệu | Ngừng mutation có liên quan, lưu bản bị ảnh hưởng ở nơi mã hóa, đối chiếu receipt, phiên bản guide, audit và export. Khôi phục thử vào môi trường riêng rồi so từng bản ghi. Không phục hồi đè dữ liệu mới. |
| Xóa tài khoản lỗi | Kiểm OTP receipt, trạng thái requested và xử lý có người giám sát với services/api/privacy-operator.ts. begin khóa tư cách thành viên. Kiểm quyền sở hữu chuyến, dữ liệu cần lưu theo thỏa thuận, Auth, file và subcollection. Chỉ complete khi đã kiểm xóa, có mã bằng chứng và không còn Auth, account hoặc member. Không chạy trên tài khoản thật để thử nghiệm. |

Điểm quay lại trước lần ra mắt Beta 2 đầu tiên (bản kế tiếp xem ../../qa10/operations.md) là Vercel dpl_GnwGZn94gnQfK28xW7rGmvSfbGSU, Firebase Hosting 9010b45f92f90a71 và ruleset 5b73bd75-e824-4356-ab12-ed396d9e871b. Xác minh chúng còn tồn tại trước khi dùng. Phục hồi giao diện cũ trước vì API Beta 2 giữ tương thích v5. Dùng [Firebase Hosting clone](https://firebase.google.com/docs/hosting/manage-hosting-resources) với nguồn tripmate-518b6:@9010b45f92f90a71, đích tripmate-518b6:live. Khi cần, [Vercel rollback](https://vercel.com/docs/cli/rollback) theo ID cũ từ project auth-otp-vercel. Đối chiếu thay đổi quyền trước khi khôi phục Rules. Không xóa các collection Beta 2. Kiểm tra lại trang Flutter, health OTP v5 và quyền người dùng. Rollback ứng dụng không phục hồi dữ liệu. Không có bản sao lưu tự động hay PITR đã kiểm chứng. Không cam kết RPO/RTO khi chưa diễn tập phục hồi dữ liệu.
