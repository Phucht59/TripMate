# Thiệp mời và các thẻ hành trình · 20/12/2026

[Ảnh gốc và mục tiêu](01-review.md) · [Bản đang phục vụ](https://heytripmate.me) · [Trích kết quả](checks.txt)

## Từ bảng nhập sang bưu thiếp

| Đã phát hành lần đầu | Đã phát hành sau đánh giá |
| --- | --- |
| ![Phiên bản ban đầu](before/recipient.png) | ![Bưu thiếp](after/recipient.png) |

Giữ thao tác chọn người, ba quyền, nội dung lời nhắn và xác nhận gửi. Thêm minh họa bờ biển vẽ cho TripMate, ảnh thật của địa điểm trong viền tem nếu có và biểu tượng diễn giải quyền. Khi thiếu ảnh hoặc ảnh lỗi, dùng minh họa. Không lấy thêm dữ liệu tài khoản. Tem vào vị trí trong 220 ms và lựa chọn quyền dịch trong 180 ms khi người dùng cho phép chuyển động. Tên chuyến dài vẫn xuống dòng.

Phần biểu mẫu bên trong bảng mời cao 419 px so với 336 px trước đó ở cùng trạng thái đã chọn người. Diện tích tăng chủ yếu dành cho minh họa và khoảng cách giữa các thao tác. Nút gửi vẫn trong khung đã thử [320](after/recipient-320.png) · [390](after/recipient-390.png) · [768](after/recipient-768.png) · [1440](after/recipient-1440.png) · [WebKit](after/webkit-recipient.png). Bàn phím hệ thống có thể làm thay đổi vùng nhìn thấy.

## Thay đổi theo màn

Đo chiều cao phần tử trên Pixel 7 mô phỏng 412 × 839, đơn vị CSS px, cùng nội dung thử. Đây là số đo bố cục, chưa phải nghiên cứu mức độ yêu thích.

| Vùng | Trước | Sau | Thay đổi |
| --- | --- | --- | --- |
| Trang Thành viên, khu vực mời | [280](before/members.png) | [154](after/members.png) | Gộp ảnh đại diện, tuyến và thao tác mời. Không lặp ảnh bìa. Một dòng khi chưa có lời mời chờ phản hồi. |
| Thẻ chuyến đang đi | [373](before/trips.png) | [289](after/trips.png) | Ngày hiển thị trên một dòng. Rút vùng ảnh và đưa biểu tượng về cạnh tên hành động. |
| Hôm nay | [308](before/today.png) | [249](after/today.png) | Thấy trọn ba hoạt động mẫu, giữ thao tác đánh dấu, chỉ đường và đổi điểm. |
| Bốn bộ sưu tập | [Khoảng 386](before/saved.png) | [152](after/saved.png) | Tách hàng thư mục khỏi thẻ nội dung, ảnh nhỏ bên trái. Khi mở [một bộ](after/collection.png), không tự suy diễn ảnh hoặc số lượng của các bộ khác. [320](after/collections-320.png) · [768](after/collections-768.png) · [1440](after/collections-1440.png). |
| Mục đầu của album | [397](before/memories.png) | [210](after/memories.png) | Thu nhỏ ảnh danh mục, giữ chú thích và chỉ báo riêng tư. Giữ bố cục cho ảnh của người dùng. |
| Lời mời trong thông báo | [181](before/notifications.png) | [173](after/notifications.png) | Dùng đường phân cách, độ đậm và chấm chưa đọc. Giữ chuông trung tính cho mục không còn truy cập được. |

Đã mở thêm [Khám phá](after/discover.png), [bản đồ](after/map.png), [bình luận](after/post.png), [nhóm](after/chat.png), [tạo từ cẩm nang](after/fromGuide.png), [tạo chuyến](after/create.png), [nhập chi phí](after/entry.png), [thêm hoạt động](after/newstop.png). Các ảnh được chọn từ kiểm thử riêng tư cục bộ với tài khoản tổng hợp. Dữ liệu thật của khách không được thêm vào Git.

## Mã nguồn

- `src/apps/web/src/features/TripInvitations.tsx` và `postcard-coast.svg` cho lời mời, trạng thái chờ và bưu thiếp.
- `src/apps/web/src/features/Library.tsx` cho tên và số mục của thư mục nằm bên cạnh ảnh.
- `src/apps/web/src/trip-experience.css` cho kích thước, tương phản, chuyển động, điện thoại và tablet.
- `src/scripts/check-trip-experience.mjs` thêm chế độ `--phone`. `src/scripts/ui-visual-audit.mjs` kiểm vị trí nhãn bên cạnh ảnh, giữ yêu cầu tương phản với chữ đặt trên ảnh. Chỉ kiểm cú pháp của bộ audit cũ, kiểm hình học trực tiếp bằng chế độ mới.

## Phát hành thật

| Mốc | Commit | Firebase Hosting | Vercel API |
| --- | --- | --- | --- |
| Đầu phiên | 4701ba6 | e77547e06d39567d | dpl_6aMVvf98t99gmPsNvyGbt8c1CmY1 |
| [Đưa bản đã kiểm thử lên trước khi đánh giá](initial-monitor.json) | a97de9a | cc924bbf01f3463f | dpl_mo69Nqt66SK546CKbJeFXJtzsd53 |
| [Sau vòng thiết kế](final-monitor.json) | 8d136fc | 3db7776d682ad7c2 | dpl_Gxe3TBeKVjSs5muBCR8xuWkVxZmb |

Cả hai lượt đạt 19/19. Đã đối chiếu release.json, HTML, CSP, mã băm CSS và các JS đã chọn, gồm TripInvitations. Kiểm tra ứng viên API trước promote. Không đổi mã nghiệp vụ API, IAM, Firestore Rules hoặc DNS. Đóng gói API cùng mã phiên bản để khớp Hosting. Nếu cần khôi phục, dùng cùng cặp Hosting và API ở mốc liền trước.

## Phạm vi kiểm thử

- Android AVD TripMate_Pixel_API35 khởi động được. Cơ chế kiểm duyệt tự động từ chối lệnh ADB mở trình duyệt với thông báo blocked by policy. Đã tắt AVD thử. Lượt này dùng mô phỏng cảm ứng Playwright trên Edge và WebKit. Không xác minh bàn phím Android, thiết bị vật lý hoặc Safari iOS thực.
- Sau mỗi lần đưa lên production, thử trang đăng nhập, luồng khách, Cộng đồng, Khám phá, mở địa điểm và điều hướng từ chuyến riêng về đăng nhập. Kiểm thêm bằng Edge ở 320, 390, 768 và 1440. Không dùng tài khoản cá nhân hoặc gửi lời mời thật. Các màn có tài khoản dùng API cục bộ cùng Firebase Auth và Firestore emulator.
- Thử 23 đường dẫn chính và các thao tác mở thêm màn, gồm chọn nhiều, xem bản đồ, mở chi tiết bài và bình luận, mời sau khi tạo chuyến, hiển thị quyền, chuyển vai trò, mở hộp tạo chuyến từ cẩm nang, xem và đánh dấu rồi hoàn tác, chi riêng, tiêu điểm cân đối nhóm, chọn và bỏ chọn kỷ niệm. Không khẳng định mọi nút hay mọi tổ hợp tài khoản đều đã thử. Trình giả lập gián đoạn kết nối Listen của WebKit lúc đổi trang toàn phần được ghi riêng. Thử mất mạng trong vòng 10 tài khoản là có chủ đích.
- Trên 0738bff đã kiểm tra Pixel, iPhone, typecheck, lint, build, 93 kiểm thử web, Voyage sáng và tối trên ba engine và luồng thử lại, chặn trùng, thu hồi qua bộ kiểm tra thành viên. Sau khi thấy bộ lọc xuống hai hàng ở 320 px và ảnh quá lớn ở 768 px, chỉnh CSS trong 8d136fc. Đã đóng gói lại, chạy lại Pixel, đo thẻ thư mục ở bốn kích thước và chạy 10 tài khoản trên bản cuối. WebKit kiểm tra luồng khách trên bản live cuối, các luồng riêng trên bản liền trước. Không chạy lại toàn bộ unit test API trong đợt thay đổi UI này.

### Lệnh chính

Từ `src`, dùng Node và JDK 21 đã có, khởi động phiên Firebase mới cho từng bài. Chạy khối phát hành riêng với đúng commit, project đã liên kết và kiểm tra ứng viên trước khi chuyển phiên bản.

```powershell
npm run lint
npm run typecheck
npm run build
npm test --workspace apps/web
node scripts/check-voyage.mjs --all
node scripts/check-members-refinement.mjs after --local
node --check scripts/ui-visual-audit.mjs
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
foreach ($test in 'check-trip-experience.mjs --phone','check-trip-experience.mjs --phone --webkit','check-social-journeys.mjs') {
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/$test"
}
```

Đóng gói bằng `node scripts/build-online-release.mjs prod` và `node scripts/package-authority.mjs prod` với TRIPMATE_RELEASE bằng SHA đầy đủ. Trong .local/launch/api-prod dùng `vercel deploy --prod --skip-domain --yes --json`, `vercel curl /api/health --deployment <url>` rồi `vercel promote <id> --yes`. Từ src dùng Firebase CLI `deploy --only hosting --project tripmate-518b6 --config .local/launch/hosting-prod/firebase.json --non-interactive`. Xác minh bằng `node scripts/monitor-cloud.mjs prod <sha> --post-shell`, `node scripts/check-hosted-web.mjs prod --edge`, `node .local/ux27/integrity.mjs prod` và `node .local/ux29/guest.mjs after`. Hai tiện ích .local không được đưa vào Git.
