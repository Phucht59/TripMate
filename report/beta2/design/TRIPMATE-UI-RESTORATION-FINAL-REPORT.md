# TripMate Beta 2 · Báo cáo phục hồi giao diện

Bản React Web đã sẵn sàng cho **UI Review Gate** tại [Web local](http://127.0.0.1:4173). Có 248 cặp Before/After chụp lại ở 11 kích thước và 12 cấu hình kích thước/giao diện. [Bộ đối chiếu](ui-restoration/index.html) đặt 23 PNG bàn giao cạnh Web và có thêm bảy trạng thái Web để duyệt.

## Kết quả theo nhóm màn hình

| Màn hình | Vấn đề và lý do | Kết quả để duyệt |
| --- | --- | --- |
| Planner, Viewer, Conflict | Grid cũ bó vào giữa màn hình lớn, dòng hoạt động có nút nhỏ, biểu mẫu inspector có thể đẩy nút Áp dụng ra ngoài khung. | Ba vùng Planner desktop, timeline có node và dòng hoạt động bấm được. Inspector giữ nút lưu ở đáy, chuyển thành sheet dưới 1200 px và giữ bản nháp dùng chung. Viewer chỉ đọc và link đã mất quyền có trạng thái riêng. [Planner](ui-restoration/index.html#s5) · [Viewer](ui-restoration/index.html#s12) · [Conflict](ui-restoration/index.html#s17) |
| Post Detail | Dialog cũ đặt ảnh, nội dung và bình luận thành ba khối. Cuộn trang để đến ô gửi, ngay cả khi ảnh và thread đang ở hai bên. | Viewer ảnh và thảo luận là hai cột trên desktop. Bình luận cuộn riêng, composer ở đáy. Media, nội dung và bình luận xếp dọc trên điện thoại. Địa điểm và CTA cẩm nang dựa trên dữ liệu của bài. [Post Detail](ui-restoration/index.html#s14) |
| Cộng đồng, Composer, Tạo | Feed và chi tiết lặp thành phần bài viết. Composer bày sẵn danh sách địa điểm và footer cuộn cùng nội dung. | Chia sẻ thành phần bài viết. Tab Composer, chip địa điểm và picker có ngữ cảnh, nút đăng riêng phần cuộn. Tạo dùng popover desktop và route mobile. [Cộng đồng](ui-restoration/index.html#s1) · [Composer](ui-restoration/index.html#s13) · [Tạo](ui-restoration/index.html#s24) |
| Hồ sơ, Kỷ niệm | Khung hồ sơ xếp rời tên và gu du lịch. Kỷ niệm render từng bản ghi dù API có `tripId`. | Header liền trang, chỉnh tên và gu qua API hiện có, album gom theo chuyến. Tab Kỷ niệm dùng để đối chiếu PNG 09. [Kỷ niệm](ui-restoration/index.html#s9) · [Bài viết](ui-restoration/index.html#s26) |
| Inbox, Thông báo | Dropdown chiếm vùng soạn tin, quản lý thành viên nằm trong sidebar, mỗi thông báo là một card dày. | Picker ngữ cảnh, thông tin phụ mở theo yêu cầu, lưu nháp theo tài khoản và hội thoại khi resize. Thông báo có dòng gọn, trạng thái chưa đọc, hành động theo từng loại. [Inbox](ui-restoration/index.html#s8) · [Thông báo](ui-restoration/index.html#s15) |
| Đã lưu, Chi phí | Thẻ nguồn đã thu hồi khác tỷ lệ, trạng thái nhiều lựa chọn và dock cạnh chat thiếu ranh giới. Hành động tất toán dễ bị đọc thành trạng thái. | Tombstone giữ hình học của thẻ, mode chọn có dock riêng. Cột tiền căn phải và thao tác tất toán có động từ. [Chọn nhiều](ui-restoration/index.html#s7) · [Duyệt](ui-restoration/index.html#s27) · [Chi phí](ui-restoration/index.html#s6) · [Ghi nhanh](ui-restoration/index.html#s23) |
| Cài đặt, Quyền riêng tư | Điều hướng và nội dung cùng dồn vào mobile. Tiến độ xóa là danh sách chữ. | Overview/Detail điều hướng riêng trên mobile, giữ hai vùng trên desktop. Stepper hiện bước từ API. [Overview](ui-restoration/index.html#s25) · [Quyền riêng tư](ui-restoration/index.html#s11) |
| Share Preview | Chuỗi trường dài làm trôi nút xuất bản. | Bản xem trước và phạm vi dữ liệu đứng cạnh nhau trên desktop, xếp tầng trên mobile. Footer giữ nút xác nhận, hình xem trước lấy từ API allowlist. [Share Preview](ui-restoration/index.html#s16) |
| Hôm nay, Khám phá, Địa điểm, OTP, Trips Hub | Khác ảnh, dữ kiện và thời điểm so với PNG. Các route dùng chung typography, surface và khoảng đệm mới. | Đã kiểm tra thứ tự hero/thông tin, hành động, lưới ảnh, nội dung cuộn và xác minh OTP Emulator. [Hôm nay](ui-restoration/index.html#s2) · [Khám phá](ui-restoration/index.html#s3) · [Địa điểm](ui-restoration/index.html#s4) · [OTP](ui-restoration/index.html#s10) · [Danh sách chuyến đi](ui-restoration/index.html#s28) · [Tạo chuyến](ui-restoration/index.html#s29) |

[Ma trận sửa theo màn hình](TRIPMATE-DESIGN-FIDELITY-AUDIT.md) ghi mức độ, nguyên nhân source và tiêu chí. [Design system và quy cách responsive](TRIPMATE-DESIGN-SYSTEM.md) ghi role, token, component, hành vi và breakpoint.

## Kết quả visual và responsive

- **248/248 trạng thái After qua kiểm tra tự động.** Bộ kiểm tra có overflow ngang, vùng cuộn có chủ đích, nút trong viewport, trạng thái overlay, contrast trên ảnh nền và lỗi JavaScript. Kết quả này đánh giá những điều kiện tự động trên trạng thái đã chụp. Đánh giá thị giác dựa trên bố cục từng ảnh trong bộ đối chiếu. [After DOM audit](ui-restoration/after/dom-audit.json)
- 1920×1080, 1440×900, 1366×768, 1280×720, 1024×768, 820×1180, 768×1024, 430×932, 390×844, 375×812 và 360×800. 1440×900 có thêm bộ sáng. Cùng cặp dùng Edge, cùng viewport, trạng thái, fixture và tùy chọn chuyển động. Kích thước PNG được xác nhận trực tiếp. [Before](ui-restoration/before/dom-audit.json) · [After](ui-restoration/after/dom-audit.json)
- Kiểm tra đã đi từ desktop xuống mobile rồi ngược lại trong cùng phiên, 22 lần đổi viewport với ngày đã chọn và ghi chú riêng. Soạn bài, Post Detail, Inbox, chọn nhiều Đã lưu, tab Hồ sơ, Cài đặt và theme hệ thống đều có ca tương tác. Có 40 bình luận, ảnh ngang/dọc, ảnh lỗi, tên tiếng Việt dài, 0/1/nhiều khoản chi, viewport 390×420 khi đang nhập, CSS zoom 125% và cỡ chữ gốc 200%. [Kết quả tương tác](ui-restoration/responsive-checks.json)
- Gallery đã mở bằng Edge. Đủ 30 mục, 143 ảnh giải mã được và thanh trượt độ mờ hoạt động trên cặp Before/After.

### Landmark ở 1920 × 1080

Số đích đọc xấp xỉ từ viền trong ảnh bàn giao. Số Before/After đo từ DOM và làm tròn khi trình bày. Kích thước khung media được so riêng với cách ảnh thật nằm trong khung.

| Landmark | Target PNG, xấp xỉ | Before | After |
| --- | ---: | ---: | ---: |
| PNG 05 · rail Planner, rộng | 126 px | 72 px | 126 px |
| PNG 05 · header Planner, cao | 125 px | 88 px | 126 px |
| PNG 05 · inspector, x / y / rộng | 1412 / 272 / 468 px | 1313 / 185 / 335 px | 1415 / 262 / 465 px |
| PNG 14 · sidebar, rộng | 379 px | 240 px | 376 px |
| PNG 14 · khung dialog, x / y / rộng / cao | 438 / 60 / 1422 / 962 px | 384 / 119 / 1152 / 842 px | 438 / 59 / 1422 / 961 px |
| PNG 14 · khung ảnh, x / y / rộng / cao | 471 / 189 / 733 / 801 px | 401 / 197 / 610 / 575 px | 471 / 186 / 735 / 801 px |

Panel Planner còn lệch khoảng 10 px theo trục dọc và chứa thêm các trường tên, ngày và địa điểm. Ở 390 px, sau khi ghi đè giới hạn chiều rộng mặc định của trình duyệt, sheet ảnh và thanh soạn bình luận trải hết chiều rộng của viewport theo thiết kế mobile. Các vùng thay đổi theo fixture hoặc thời điểm chụp được đánh giá theo tỷ lệ và cấu trúc. [Geometry đầy đủ theo viewport](ui-restoration/landmarks.json)

## Kiểm thử chức năng

| Kiểm thử | Kết quả đã chạy |
| --- | --- |
| `npm run build`, `npm run typecheck`, `npm run lint` | Qua. Vite báo một chunk Web vượt ngưỡng cảnh báo 500 kB sau minify. |
| `npm test` với Auth và Firestore Emulator riêng | Qua 19 test và kiểm tra đồng bộ API contract. |
| `npm run test:browser:shell` | Qua trên Edge. Qua các kiểm tra viewport-fit, capsule, blur fallback trên Mobile WebKit. |
| `npm run test:browser:planner` | Qua Auth, nháp, conflict và mất phản hồi, Composer, Back của Explore và Saved Select trên Edge. |
| `node scripts/ui-responsive-regression.mjs` | Qua toàn bộ ca tương tác nêu trên, gồm quyền Viewer và link không khả dụng. |
| Firestore Rules độc lập | Bộ test từ chối emulator riêng vì yêu cầu `demo-tripmate-foundation` trên cổng `8080`. Đây là cổng của phiên demo đang phục vụ review và bộ test sẽ xóa dữ liệu giữa các ca. Chưa có kết quả suite này. |
| Flutter | Nhánh giao hàng là React/Vite. Worktree không có project Flutter, `pubspec.yaml` hay bộ test Flutter để chạy. |

## Sai lệch còn lại và quyết định

- PNG 15 là Thông báo, PNG 11 là Quyền riêng tư, PNG 09 là Kỷ niệm và PNG 07 là Select. Create Popover Beta 2 chưa có PNG chuẩn. Ảnh Create từ các phiên bản cũ mô tả luồng và shell khác. Dùng Screen Index và component hiện tại cho Tạo, Cài đặt tổng quan và các trạng thái bổ sung.
- Fixture dùng tài khoản, nội dung, số ảnh và chuyến khác Target. Ảnh Post Detail giữ nguyên tỷ lệ bằng `object-fit: contain`. Khung có dải nền khi ảnh ngang nằm trong viewer cao. Khi bài không có Living Guide, vùng ảnh chỉ hiện liên kết địa điểm. Ảnh Target mobile chứa chrome thiết bị và khác tỷ lệ với viewport Web 390×844.
- Hợp đồng hiện có chưa cung cấp ngân sách từng hoạt động, tiểu sử, số tỉnh đã đi, lịch sử tất toán, vai trò từng thành viên chat, reply phân cấp và một số tổng lượt tương tác. Hồ sơ và album ghi số dựa trên dữ liệu đã tải. Nút xuất bản lấy phép theo vai trò, còn cấu hình công khai của Privacy dùng quyền thực có trong ứng dụng.
- Ca bàn phím dùng viewport thấp khi input có focus. Mức 125% dùng CSS zoom. Kiểm tra WebKit chạy qua emulation. Chưa có xác nhận trên bàn phím iOS/Android thật hoặc browser zoom qua giao diện trình duyệt.

## Source và chạy local

- Mốc Git `67ec951` trên `Tripmate_beta2`. [Git diff từ HEAD](ui-restoration/source.patch) và [danh sách source](ui-restoration/source-files.txt) gồm phần UI và fixture đã có từ vòng audit local trước cùng các thay đổi phục hồi lần này. Baseline screenshot lấy từ chính worktree đang chạy trước vòng phục hồi. Gói giao ở dạng diff và workspace local.
- Mở [TripMate local](http://127.0.0.1:4173). Khi cần khởi động lại, làm theo phần “Chạy cục bộ” và “Bản demo để duyệt giao diện” trong [hướng dẫn vận hành](../beta2-operations.md). Dùng lệnh API adapter trong phần demo để đọc ảnh fixture. Tài khoản thử và mật khẩu Emulator được tạo trong `.local/beta2-demo/showcase.json`.
- Chạy từ thư mục gốc sau khi Web và Emulator đang phục vụ fixture. Thư mục đầu ra riêng giúp lưu bằng chứng giao hàng hiện có.

```powershell
node scripts/ui-visual-audit.mjs .local/beta2-demo/review --matrix
node scripts/ui-responsive-regression.mjs
```

Cổng phê duyệt thuộc Product Owner. Phiên này dừng tại bản local để duyệt, trước staging hoặc production.
