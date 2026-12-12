# Vận hành TripMate Beta 2

## Chạy cục bộ

Dùng Node.js từ 22.12 và JDK 21 cho Firebase Emulator. Tại thư mục gốc, cài dependency với `npm ci` và `npm --prefix firebase ci`. Dùng project ID `demo-tripmate-foundation` với Auth và Firestore Emulator.

```powershell
$env:GCLOUD_PROJECT = 'demo-tripmate-foundation'
$env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
firebase/node_modules/.bin/firebase.cmd emulators:exec --config firebase/firebase.json --only auth,firestore --project demo-tripmate-foundation 'npm.cmd test && npm.cmd --prefix firebase run test:rules'
```

Để chạy Web và API trong ba terminal, mở hai emulator từ cùng cấu hình, sau đó chạy `npm run dev --workspace @tripmate/api` và `npm run dev --workspace @tripmate/web`. API nghe ở `127.0.0.1:8787` và Vite chuyển tiếp đường dẫn `/v1`. Thiết lập biến cục bộ sau trong các terminal phù hợp.

| Nơi | Biến cục bộ |
|---|---|
| API | `GCLOUD_PROJECT=demo-tripmate-foundation`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` |
| Web | `VITE_FIREBASE_PROJECT_ID=demo-tripmate-foundation`, `VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099` |

### Bản demo để duyệt giao diện

Sau khi khởi động hai emulator, chạy lệnh sau trong terminal đã đặt ba biến kết nối ở hàng API. Script tạo tài khoản Owner, Companion và Viewer đã xác minh, in mật khẩu cục bộ và mã các mục demo. Chạy lại script sẽ tạo mật khẩu demo mới.

```powershell
New-Item -ItemType Directory -Force .local/beta2-demo | Out-Null
node --experimental-strip-types scripts/seed-beta2-demo.mjs > .local/beta2-demo/showcase.json
```

Đặt `TRIPMATE_AUTH_ORIGINS=http://127.0.0.1:4173` và `TRIPMATE_PUBLIC_BROWSING=true` ở API để duyệt bằng Vite tại `http://127.0.0.1:4173`. Chạy Web với `npm run dev --workspace @tripmate/web -- --host 127.0.0.1 --port 4173 --strictPort`.

Để xem bài ảnh Hội An trong bản audit, chạy `node --experimental-strip-types scripts/serve-beta2-demo-api.mjs` thay cho lệnh API dev. Trình chạy này chỉ hoạt động với hai emulator trên loopback của project demo và cung cấp ảnh mẫu từ catalog cho luồng đọc media. Mở [báo cáo kiểm định](beta2-qa/visual-audit-report.md) để xem cách chụp lại.

- Owner có chuyến đi, lịch trình có ngày và hoạt động chưa xếp, ba loại mục trong bộ sưu tập **Đi cùng bạn bè**, cùng Living Guide có tháng trải nghiệm và khoảng chi phí.
- Companion có chi phí chung và một khoản **Chỉ mình tôi**. Viewer chỉ xem lịch trình được cấp quyền. Trong nhóm chat Hội An, Viewer thấy thẻ chuyến đi ở trạng thái không khả dụng vì quyền mở chuyến đi được cấp riêng.
- Để thấy lỗi 409, mở cùng một hoạt động bằng hai tab Owner và mở trình chỉnh sửa ở cả hai. Lưu một thay đổi ở tab đầu rồi áp dụng bản nháp ở tab còn lại. Bản nháp còn lại xuất hiện bên cạnh bản trên máy chủ.

Các bài cũ lưu quyền `members` áp dụng phạm vi **Người theo dõi**. Khoảng chi phí Guide dùng các mốc làm tròn trên tổng thực chi chung bằng VND của chuyến đi. Máy chủ bỏ qua chi phí riêng và các loại tiền khác.

Các ca OTP lấy mã từ mailer kiểm thử trong bộ nhớ. Quy trình này chạy trên emulator và không gửi email thật.

Chạy `npm run test:browser:planner` bên trong `emulators:exec` sau khi chạy build API. Kiểm tra shell bằng `npm run test:browser:shell` khi Web dev đang nghe ở cổng 4173. Các ca Playwright dùng Edge và WebKit. Cài WebKit bằng `npx playwright-core install webkit` nếu máy chưa có.

## Hosting, API và email

| Dịch vụ | Cấu hình Beta 2 |
|---|---|
| Firebase Hosting | Site `tripmate-518b6`, domain `heytripmate.me`, tệp build `apps/web/dist`, SPA rewrite trong `firebase/firebase.json`. Kiểm tra plan Spark trước khi xuất bản. |
| API Vercel | Domain `api.heytripmate.me`. Root Directory `services/api` với quyền dùng các workspace phụ thuộc trong cùng repo. Node.js 22 hoặc mới hơn. Lệnh build `npm run build`. |
| Resend | Domain đã xác minh trong dashboard. Sender `tripmate <auth@heytripmate.me>`. Dùng biến môi trường mã hóa đã liệt kê trong `services/api/.env.example`. |
| Supabase Storage | Bucket riêng `tripmate-private`, định dạng cho phép `image/webp` và giới hạn 1.048.576 byte mỗi tệp. Biến `TRIPMATE_MEDIA_SUPABASE_URL` và `TRIPMATE_MEDIA_SUPABASE_KEY` chỉ đặt ở API. Kiểm thử upload ký sẵn và đọc có phân quyền trên môi trường được duyệt. |

Vercel Hobby dùng cho mục đích cá nhân hoặc phi thương mại. Hosting và Firestore dùng Spark. Cổng ảnh tách khỏi Firebase Storage. [Điều khoản Vercel Hobby](https://vercel.com/legal/terms) · [Firebase Hosting](https://firebase.google.com/docs/hosting/custom-domain/) · [Supabase Storage](https://supabase.com/docs/guides/storage/uploads/file-limits)

Vercel cần `TRIPMATE_AUTH_ORIGINS` chứa origin Web được duyệt. Web production cần `VITE_API_BASE_URL=https://api.heytripmate.me` và các giá trị cấu hình Firebase Web App từ console. Firebase Auth cần cho phép Email/Password. Story bật riêng bằng `TRIPMATE_STORIES_ENABLED=true` sau khi cổng ảnh đạt nghiệm thu.

### DNS Namecheap

Kiểm tra công khai ngày 11/12/2026 ghi nhận apex có A `199.36.158.100` và TXT `hosting-site=tripmate-518b6`. `api` có CNAME Vercel theo dự án. `resend._domainkey` có DKIM TXT và `send` trỏ tới hệ thống gửi của Resend. HTTPS cho Web hiện tại và health API đều trả 200.

Giữ các bản ghi hiện tại trong đợt phát triển. Nếu đổi dự án Vercel hoặc cấu hình Resend, lấy giá trị hiển thị trong dashboard tương ứng trước khi cập nhật **Domain List → Manage → Advanced DNS** trong Namecheap. [Namecheap Advanced DNS](https://www.namecheap.com/support/knowledgebase/article.aspx/434/2237/how-do-i-set-up-host-records-for-a-domain/) · [Vercel Domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [Resend Domains](https://github.com/resend/resend-skills/blob/main/skills/resend/references/domains.md)

## Kiểm soát hạn mức

API phân trang tối đa 20 bản ghi. Web hủy lần đọc bằng `AbortController` khi rời màn hình hoặc đổi tài khoản. Resend dự trữ lượt gửi trong Firestore theo ngày và tháng, cảnh báo ở 70% và dừng tại giới hạn cấu hình. So sánh số liệu thực tế trong Firebase và Resend với ngưỡng Spark bằng `npm run quota:check -- <usage.json>`. Công cụ trả mã thoát 2 khi chạm ngưỡng.

Mẫu trường cho số liệu lấy từ dashboard:

```json
{
  "firestoreReadsToday": 0,
  "firestoreWritesToday": 0,
  "firestoreDeletesToday": 0,
  "firestoreStorageBytes": 0,
  "hostingTransferBytesThisMonth": 0,
  "resendSentToday": 0,
  "resendSentThisMonth": 0
}
```

[Hạn mức Firestore](https://firebase.google.com/docs/firestore/pricing) · [Hạn mức Hosting](https://firebase.google.com/docs/hosting/usage-quotas-pricing) · [Hạn mức Resend Free](https://resend.com/blog/new-free-tier)

## Yêu cầu xóa tài khoản

OTP hợp lệ tạo yêu cầu `requested` và cấp mã theo dõi ngẫu nhiên. Người dùng nhập mã trên trang Quyền riêng tư để xem tiến độ sau khi đăng xuất.

Operator chạy `node --experimental-strip-types services/api/privacy-operator.ts begin <uid>` để chuyển sang `processing` và khóa quyền thành viên. Sau khi hoàn tất xóa dữ liệu và tài khoản Auth theo hồ sơ đã duyệt, operator ghi nhận `completed` bằng `node --experimental-strip-types services/api/privacy-operator.ts complete <uid> <approved-erasure-record-id>`. Công cụ kiểm tra tài khoản Auth và bản ghi tài khoản đã được gỡ trước khi chấp nhận hoàn tất.
