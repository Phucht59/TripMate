# TripMate · Báo cáo TM-94 và Admin

**Phạm vi kiểm chứng ngày 26–27/12/2026** trên nhánh `Tripmate_beta2`. Đối chứng từ `b86dbe946cdae3f84c28e7e8060d042680ac90a4`. Bản kiểm thử HTML có bảy ảnh và không ghi commit. Các nhận xét trong đó là điểm xuất phát để thử lại trên nhánh hiện có. Mọi thao tác dùng tài khoản mẫu, Firebase Auth và Firestore giả lập, ảnh thử và dịch vụ cục bộ. Không tác động tài khoản thật hoặc phát hành lên tên miền.

**[Kết quả từng mục, ảnh và mã kiểm thử](nghiem-thu.md)** · [Sổ truy vết đầy đủ](ledger.json) · [Vận hành Admin](admin/huong-dan.md) · [Thiết kế và chuyển động](thiet-ke.md) · [Dữ liệu và phục hồi](du-lieu.md) · [Danh mục API](thao-tac.md) · [Hiệu năng và chi phí](performance/README.md)

## Mở bản thử

Từ checkout có đủ lịch sử Git, dùng PowerShell 7, Node 24.19, npm 11.17, JDK 21 và Microsoft Edge. Máy đo dùng Temurin 21.0.13.1. Cần sẵn Firestore Emulator cho lượt ngoại tuyến. Dùng JDK 21 trong PATH hoặc tại `src/.local/toolchains/jdk21/jdk-21*`. Lần đầu cần mạng để cài các gói và công cụ công khai, phần thử đăng nhập và dữ liệu chỉ chạy ở máy cục bộ. Không cần nhập bí mật vào repo.

```powershell
Set-Location C:\project\TripMate\src
npm.cmd ci
npm.cmd ci --prefix firebase
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite admin -Interactive
```

Bảng chọn mở cửa sổ Edge riêng cho từng vai trò. Chọn **Người báo thứ nhất** để dùng như thành viên, mở Cộng đồng → Đang theo dõi. Chọn **Kiểm duyệt** và **Duyệt độc lập** khi cần hai người xử lý. Không đăng nhập tài khoản cá nhân. Chọn **Kết thúc lượt thử** để dừng cả phiên. Hướng dẫn chi tiết có [bài thực hành báo cáo ảnh, sửa bến, nguồn Khám phá và thu hồi quyền](admin/huong-dan.md).

Các bộ chạy nối tiếp, dùng chung cổng trên máy. Cổng web 4173, API 8787, Auth 19829 và Firestore 19830. Trình duyệt dùng HTTPS cục bộ và chứng chỉ tạm. Không sao chép dữ liệu thử sang dự án khác. Trạng thái nghiệp vụ nằm trong Firestore của lượt thử, vẫn đọc được sau khi khởi động lại dịch vụ. Khi đóng cả bộ giả lập, dữ liệu tạm được bỏ.

## Sổ nghiệm thu

| Phạm vi | PASS | FAILED | BLOCKED | NOT RUN | Đang xử lý | Tổng |
|---|---:|---:|---:|---:|---:|---:|
| TM-001–094 | 94 | 0 | 0 | 0 | 0 | 94 |
| AD-01–10 | 10 | 0 | 0 | 0 | 0 | 10 |

Không cộng số lần bấm, số màn hình hay bài hồi quy vào mẫu số. Nhóm TM gồm 66 mục P1, 28 mục P2. Kết quả theo tiêu chí trên dữ liệu kiểm soát. Không dùng số này để đánh giá tỷ lệ hài lòng hay độ ổn định ngoài máy thử.

| Nhóm TM | Đạt | Điểm đã kiểm |
|---|---:|---|
| 001–007 · Giao diện | 7/7 | Tên nút, tooltip, thứ tự focus, tương phản, thanh hẹp, Tạo, phóng to và giảm chuyển động |
| 008–017 · Cộng đồng | 10/10 | Bài, câu hỏi, ảnh, nhóm, thảo luận, theo dõi, chuyển tiếp và hạn tin |
| 018–027 · Soạn bài | 10/10 | Ghim, đánh giá, nhắc tên, lịch, khoảng chi phí, nháp, xem trước và phục hồi khi gửi |
| 028–042 · Khám phá | 15/15 | Chất lượng nguồn, gợi ý, tìm kiếm, bản đồ, so sánh, thông tin trước khi đi và hỏi đáp |
| 043–045 · Thư viện | 3/3 | Lưu đúng mục, bỏ khỏi bộ, ý tưởng và đưa vào chuyến |
| 046–051 · Tạo chuyến | 6/6 | Chọn điểm, thời gian, xung đột, chuyển vùng và danh sách |
| 052–058 · Lịch trình | 7/7 | Đổi ngày, tuyến, vé, mốc giờ khóa, báo trễ, chi tiết hoạt động |
| 059–062 · Nhóm | 4/4 | Bình chọn, phân công, hành lý, đặt chỗ và gợi ý |
| 063–065 · Chi phí | 3/3 | Sổ chung, phần riêng, định dạng tiền và xử lý gửi lại |
| 066–069 · Kỷ niệm và chia sẻ | 4/4 | Dấu chân, ảnh riêng, vai trò và thay đổi quyền |
| 070–077 · Hôm nay | 8/8 | Tác vụ theo giờ, tiến độ cá nhân, thời tiết có điều kiện, đổi lịch và nút chuẩn bị |
| 078–082 · Cẩm nang | 5/5 | Viết, quyền đọc, tiêu chí đề xuất, lưu và xóa bản nháp |
| 083–088 · Tin nhắn và chuông | 6/6 | Hội thoại, nhắc việc, trạng thái rỗng, lọc và quay lại |
| 089–094 · Tài khoản | 6/6 | Hồ sơ, ngôn ngữ, hiển thị, chặn, dữ liệu, báo cáo và kháng nghị |

### Phần đã tốt ở mốc gốc

- Mốc `b86dbe94` đã có thay đổi giữ bảng tin đầu cột trên desktop. Với tài khoản mẫu đã đăng nhập, [trạng thái đầu](before/following-1440.png) có gợi ý. [Chạy lại nền tối](community/retest.json) cho ba bài sau khi theo dõi và tải lại, đổi tab ba lần, bỏ theo dõi trở về [gợi ý](community/empty-desktop-dark.png). [Ảnh đúng tab Đang theo dõi](community/following-desktop-dark.png). Để tái hiện riêng hiện tượng trên ảnh người dùng, [bài thử cuối](community/final.json) kéo cột bên lên 4.900 px ở 1536 × 696 và chỉ thay đổi căn dọc. [Bật căn giữa cũ](community/simulated-centering-dark.png) thấy cột chính trống do bảng tin bắt đầu ở 2.358 px. [Giữ căn đầu cột](community/tall-rail-dark.png) đưa bảng tin về 152 px mà không cần đổi phiên. Đây là mô phỏng có đối chứng về bố cục. Chưa xác nhận tình trạng trên tài khoản thật trong ảnh của chủ dự án.
- Vùng chạm 44 px trên thanh chính, chia sổ theo người, quy trình duyệt hai bên cho đối soát, phân trang và nhiều điều kiện xếp hạng đã có từ trước. Đợt này kiểm lại các luồng đó, bổ sung phản hồi, bảo vệ trường hợp bị thu hồi quyền và sửa những chỗ có đối chứng. Cột original và observed trong [sổ](ledger.json) tách quan sát ban đầu khỏi kết quả chạy lại.

### Sáu vấn đề ưu tiên

| Mục | Đối chứng và nguyên nhân | Kiểm lại |
|---|---|---|
| TM-076 | [Tắt tải ngoại tuyến](before/results.json) làm lộ hai phần tử cùng cấp dùng trùng khóa chuyến. Tải lại 10 vòng tăng 2 → 35 nút. [Bật tùy chọn](before/baseline-with-offline.json) từng che lỗi. | Tách khóa và nhánh chuẩn bị. [214 điểm đo](today/results.json) cho hai vai trò, mỗi điểm một nút hiển thị và một tên trong cây trợ năng. Mỗi lần mở có một hộp thoại. |
| TM-077 | [Cột bên cao 2.383 px](before/today-refresh.png) do hàng lặp, che lối tới các việc khác. | [Chủ chuyến](today/owner.json) ổn định 823 px, [thành viên](today/companion.json) 763 px. Ba lối mở hoạt động. Nhắc riêng giữ sau tải lại và tách theo người. |
| TM-034 | [Mất tùy chọn](before/choices.png) từng cho đi qua nhánh danh mục tạm khi chưa kiểm được mục ẩn. | Đợi xác minh điều kiện loại trừ. [Lỗi có cách thử lại](reliability/choices-error.png). [Kết quả](reliability/results.json) gồm ngoại tuyến, 503, 401, cấu trúc sai, hết hạn. Nhấn hai lần chỉ có một yêu cầu, giữ truy vấn và bộ lọc, phục hồi 20 thẻ. |
| TM-088 | [Mở chuông từ Cài đặt](before/results.json) thiếu đường gọi, đóng hộp thay sai lịch sử. | Dùng nguồn hợp lệ và trả focus. Qua [bảy trang, Esc, nút đóng, Back, bộ lọc và liên kết trực tiếp](navigation/results.json). |
| TM-048 | [Cuối tuần tới](before/weekend.png) nhầm chỉ số Chủ nhật và mốc đầu tuần. | [Ngày hiển thị](reliability/dates-390.png) và [bài kiểm ngày](reliability/unit.txt) bao gồm 26–27/12, giao năm, năm nhuận và hai múi giờ. |
| TM-050 | [Xếp Đà Lạt và Hạ Long](before/transfer-390.png) chỉ có điểm và ngày, thiếu thời gian đi giữa hai vùng. | [Chặng mới](reliability/transfer-open-390.png) có thể chuyển thành ý tưởng. [Chặn khoảng vượt ngày](reliability/transfer-conflict-390.png) và [lưu lại cùng vé](reliability/planner-with-transfer.png). |

## Quản trị

Cả 10 phân hệ dùng Hono, Firestore và quyền phía máy chủ. [Kết quả chạy liên tục](admin/final.json) gồm 29 quan sát của nhiều tài khoản. [Cách mở theo vai trò](admin/huong-dan.md) giải thích cách thử lại từng thao tác. Hệ thống nhận diện thành viên và nhân viên riêng. Việc là trưởng chuyến không cấp quyền quản trị.

| Phân hệ | Trạng thái | Kết quả nổi bật |
|---|---|---|
| AD-01 · Hàng đợi | PASS | Bảy vụ qua hai trang 3 + 4, lọc quá hạn, địa bàn, ưu tiên và người nhận. Quay lại giữ bộ lọc. |
| AD-02 · Hỗ trợ | PASS | Cùng mã vụ trả 404 và 200 tùy địa bàn. Hạn chế đăng có chứng cứ, hạn áp dụng và quy trình phục hồi. |
| AD-03 · Kiểm duyệt | PASS | BC-17 có hai biên nhận cùng một vụ. Ẩn bài và ảnh, chặn tự duyệt. BC-18 có người xét lại độc lập, phục hồi quyền đọc và chỉ mục. Kiểm thêm hồ sơ và cẩm nang. |
| AD-04 · Địa điểm | PASS | DD-42 kiểm nguồn, giữ ghim tham quan, thêm bến, đối chiếu hai lịch và một lượt lưu. Đã thử gộp, chặn vòng bí danh và quay lui. |
| AD-05 · Nội dung | PASS | KP-09 có 12 bản, 9 đủ quyền, 4 đủ tóm tắt, 0 đạt điều kiện điểm dừng. Sửa một bản rồi duyệt làm tăng đúng một ứng viên. Hết quyền ảnh thì ngừng phân phối. |
| AD-06 · Khám phá | PASS | So sánh sáu hồ sơ và thử cấu hình cho 20% nhóm. Nhóm thử chuyển 20 → 4 → 20 thẻ khi quay lui. Khách và nhóm ngoài thử giữ 20. |
| AD-07 · Dữ liệu | PASS | Xuất 18 nhóm cho đúng chủ. Mã xác nhận sai không tạo yêu cầu, gửi lại không tạo bản thứ hai. Tra cứu và rút yêu cầu trước khi xử lý. |
| AD-08 · Vận hành | PASS | VH-03 hai lượt giao trùng trả 200 và 409, đóng rồi mở lại ở phiên bản 7. VH-04 kiểm bằng chứng từ lỗi tùy chọn. |
| AD-09 · Sản phẩm và chi phí | PASS | Kiểm ranh giới 7 ngày, lọc bot, quyền, mẫu số bằng 0, giá chưa biết và ba kịch bản chi phí. [Phạm vi số liệu thử](admin/measurement.md). |
| AD-10 · Phân quyền | PASS | Bảy vai trò, khóa truy cập ảo, chặn tự duyệt kể cả kiêm nhiệm, từ chối phiên cũ sau khi thu hồi và phục hồi. Hai phiếu cùng phiên bản chỉ một phiếu thi hành. |

## Chạy xuyên suốt

- **A** · [Từ tìm kiếm đến phân phối cẩm nang](flows/journey.json). Gõ “ha long”, so sánh ba địa điểm, chọn ghim và lưu, tải lại, hủy rồi tạo chuyến. Gửi lại hai lần cùng khóa chỉ tạo một chuyến. Lời mời sai người bị từ chối. Hai phiếu cho Hạ Long, ba điểm được xếp lịch. Tổng chung 125.000 VND. Ba lần ghé của người ghi không chuyển sang tài khoản khác. Cẩm nang được xét vào Khám phá, trường riêng bị loại. [Khởi động lại dịch vụ](flows/restart.json) vẫn chỉ có một bản ghi.
- **B** · [Bài nhóm và thu hồi](flows/circle-retest.json). Gắn điểm ở bình luận, gửi qua nhóm, mở nguồn và đề xuất cho chuyến. Sau thu hồi, chặn năm lối mở nhóm và ba lối mở chuyến. Ba thông báo được lược nội dung và một thông báo bị gỡ. Giữ đề xuất gốc cho người còn quyền.
- **C** · [Năm ca quản trị](admin/final.json) ở AD-03, 04, 05 và 08. Chạy lại với `-Suite admin` khi không đặt bộ lọc phân hệ.
- **D** · [Hai tab và đọc thông báo](flows/alerts-retest.json), [ngắt phản hồi khi tạo](trips/create.json), [ghi tiền](finance/quick.json), [hết phiên và lỗi từng phần](reliability/results.json), [lịch cũ và mất quyền](today/now.json), [ảnh hỏng](community/photos.json), [từ chối định vị](today/departure.json), [tắt thông báo](account/alerts.json), [giới hạn tác vụ nền](flows/quota.json), [chạy lại và nâng cấp dữ liệu](flows/migration.json).

### Chất lượng Khám phá

[Kho thử](discovery/supply.json) có 34 ý tưởng biên tập trên chín nơi và mười chủ đề. Khi bổ sung nguồn, có 237 ứng viên. 20 thẻ đầu gồm tám chủ đề, 17 điểm gốc, ba loại nội dung, không có hai mục cùng gốc liền nhau. Hai lượt làm mới đầu đều có 20 ID mới. Lượt 1 và 2 sau làm mới có hai loại nội dung. [Kiểm đúng ngữ cảnh](discovery/routes.json) phân biệt lưu một món và cả địa điểm. Quay về thẻ 38 đúng focus và lệch cuộn 0 px.

[Kho lệch](flows/skew.json) có 40 bài cùng chủ, 20 trùng ảnh. Tối đa hai thẻ cùng tác giả và ba thẻ cùng nơi trong 20 mục đầu. Sau đổi quyền hai nguồn, không còn mục bị cấm xuất hiện. [Ngân sách thử](flows/quota.json) giới hạn 24 ảnh mỗi tác giả mỗi ngày và 240 ảnh toàn hệ thống. Hai tiến trình tranh lượt cuối chỉ một tiến trình nhận được. Đọc danh sách không gọi mô hình theo thẻ.

### Giao diện và trợ năng

- [Ma trận 120 tổ hợp](matrix/results.json) gồm bốn màn × mười kích thước × Edge, WebKit và Firefox trên Windows. [Lần kiểm bổ sung](matrix/final.json) xác nhận gợi ý tác giả đầu tiên trong khung nhìn ở cả 30 tổ hợp của tab Đang theo dõi, y từ 349 đến 460 px. Kiểm tràn ngang, menu Tạo, vùng chạm, số nút chuẩn bị, 20 thẻ và chồng lấn lưới. [Android 15 giả lập](matrix/pixel.json) dùng Chrome 124, thử tìm kiếm, album và quay lại.
- [Video Tạo và xem ảnh](motion/create-photo.webm) · [Lưu và hoàn tác](motion/undo.webm) · [Bản đồ và thử lại](motion/map-retry.webm). [Ghi nhận bằng phím và bộ đọc thử](shell/README.md). Cây trợ năng được đối chiếu với lời đọc Microsoft An. Chưa xác nhận VoiceOver, TalkBack hoặc NVDA trên thiết bị của người dùng.
- [Thiết kế](thiet-ke.md) ghi các trạng thái tiếng Việt và tiếng Anh, chế độ màu, nút điều hướng, khoảng cách, hiệu ứng và giới hạn của phép thử. Mốc di động là web hẹp. Máy ảo và WebKit không thay thế Safari iOS hay điện thoại thật.

## Kiểm lại từ thư mục src

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
pwsh -NoProfile -File scripts/tm94/regression.ps1
node --experimental-strip-types --test scripts/tm94/admin-preview.test.mjs
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite community
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite admin
pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite migration
node scripts/tm94/catalogue.mjs --check
node scripts/tm94/evidence-index.mjs --check
node scripts/tm94/measurements.mjs
node scripts/tm94/ledger.mjs --final
```

Chạy riêng mỗi bộ còn lại theo cột Kiểm lại của [bảng nghiệm thu](nghiem-thu.md). Để tái lập các luồng xuyên suốt, lần lượt chọn `journey`, `restart`, `circle`, `admin`, `security`, `alerts`, `quota`, `skew`. Dùng `matrix` khi đã cài Firefox và WebKit của Playwright. Bộ `pixel` cần AVD TripMate_Pixel_API35 tại cổng 5584. Các bài đọc giọng và nhận dạng ảnh dùng tài nguyên cục bộ. [Cách đo lại tốc độ](performance/README.md) chạy riêng, tránh dùng chung cổng hoặc đo trong lúc dựng web. Kiểm tra mốc thời gian và mã thoát trước khi dùng kết quả ở `.local/tm94`. Không đưa tệp xuất dữ liệu cá nhân, nhật ký mạng thô, cookie hoặc khóa vào hồ sơ.

Đầu vào theo SHA-256 gồm Master Goal `568EA9B3D6E221C69CF46395FF9804A4CA4EC7E386762A7983D65C090EF0E7CB` và HTML `05E5300ABDCAEEEE34C013BFDC2B750F08FE22E21EC89E814B5B5AEC6EEA81B8`.

## Phát hiện bổ sung trong lúc thử

Mã dưới đây dùng để theo dõi những trường hợp phát sinh trong lúc chạy. Các ca vẫn thuộc luồng nghiệp vụ tương ứng, không làm tăng số dòng nghiệm thu.

| Mã | Dấu hiệu và thay đổi | Kiểm lại |
|---|---|---|
| QA-01 | Chọn một điểm thuộc chuyến nhiều nơi từng cảnh báo sai vùng. Tách tên đầy đủ trước khi so sánh. | [So sánh cảnh báo](shell/README.md) |
| QA-02 | Tin của người đã chặn vẫn có thể ảnh hưởng số chưa đọc. Kiểm người gửi trên bản ghi cũ và lúc tạo thông báo. | [Thu hồi và chặn](flows/circle-retest.json) · [Kiểm lại số chưa đọc](flows/alerts-retest.json) |
| QA-03 | Biên nhận mở trước quyết định có thể cũ khi quay lại. Nạp lại lúc tab nhận focus, kiểm cả báo cáo hồ sơ và cẩm nang. | [Xử lý và xét lại](admin/final.json) |
| QA-04 | Lưới thay đổi kích thước ngay trong callback đo có thể gây vòng lặp trên WebKit. Gom phép đo vào khung hình tiếp theo. | [Ba trình duyệt và 120 tổ hợp](matrix/final.json) |
| QA-05 | Đề nghị quyền lỗi thời có thể kẹt hàng đợi. Cho trả lại để sửa và buộc người khác duyệt. | [Lần chạy nhiều vai trò](admin/final.json) |
| QA-06 | Nguồn hết hạn cần được kiểm lại trước khi đọc hoặc phân phối. Chặn truy cập chứng cứ quá hạn và ngừng phân phối mục mất quyền. | [Kiểm nguồn và quyền](admin/final.json) |
| QA-07 | Gợi ý bỏ sót người khác khi cả trang đầu là bài của chính mình. Tìm tiếp có giới hạn và dùng chung kết quả với câu hỏi. | [Hai tác giả](community/following-next-page.png) · [Một câu hỏi](community/questions-next-page.png) · [Không đọc thêm khi mở câu hỏi](community/social-retest.json) |
| QA-08 | Lượt mở lạnh bị ảnh hưởng bởi thư mục thử tích lũy. Dựng từng bản vào thư mục riêng, tải sớm mã màn hình và nén dữ liệu Khám phá. | [Chẩn đoán và đối chứng](performance/README.md) |
| QA-09 | Một số nhãn, lỗi và trạng thái rơi về tiếng Việt khi chọn English. Bổ sung 512 khóa trong đợt rà cuối và kiểm [từ điển](../../../src/apps/web/src/lib/english.test.ts) theo lời gọi dịch. | [Đổi ngôn ngữ và đăng xuất](account/preferences-final.json) · [Lỗi khi dán](account/paste-error-en.png) · [Tìm cẩm nang trống](account/empty-guides-en.png) |
| QA-10 | Vụ cuối trang có xung đột quyền từng chặn cả trang sau. Phân trang chỉ cần thời hạn và mã vụ trong phạm vi cho phép. Chi tiết vẫn bị chặn. | [AD-01](admin/final.json) |
| QA-11 | Trường chưa có ngày từng làm cả địa điểm bị báo quá hạn. Đối chiếu từng trường, giữ nguồn giờ mở cửa và giá độc lập, kiểm tên trùng sau sửa. | [AD-04](admin/final.json) · [Kiểm ngày và gộp](../../../src/services/api/test/atlas.test.ts) |
| QA-12 | Ảnh không cần mô hình từng bị tính như tác vụ hoãn. Ước tính nhu cầu từ số đã xử lý và đã hoãn, chặn theo ảnh riêng biệt, rồi áp hạn mức. | [AD-09](admin/final.json) · [Phép tính](../../../src/services/api/test/insights.test.ts) |
| QA-13 | Nhật ký đọc nhạy cảm cần giới hạn thời gian. Bản thử ẩn sau 30 ngày và dọn theo lô nhỏ, tách khỏi quyết định. | [AD-10](admin/final.json) · [Kiểm ranh giới](../../../src/services/api/test/audit-retention.test.ts) |

## Kết quả kiểm tra cuối

- [Nhật ký đã lọc](regression.txt) ghi lượt chạy dự án tại `bfd5007c`. Kiểm tra kiểu, lint, build và xuất OpenAPI đều trả mã 0. Không có thay đổi ngoài dự kiến ở hợp đồng đã lưu. Danh mục khớp 165 đường dẫn và 198 thao tác.
- Hồi quy gồm 228 bài web, 8 bài Node và 269 bài API, tổng cộng 505 bài đạt. Kiểm đồng bộ token giao diện đạt. Hai bài riêng của cửa sổ chọn vai trò cũng đạt. Trình chọn được thử với cửa sổ tự động, luồng đăng nhập và nghiệp vụ thực hiện trong các phiên Edge độc lập trên máy giả lập.
- Các lượt kiểm giao diện và nghiệp vụ của từng chặng có mốc riêng. Các bài chạy lại ở giai đoạn cuối gồm mở trang, Khám phá, Cộng đồng, câu hỏi, điều hướng, ma trận trình duyệt, tùy chọn tài khoản và toàn bộ Admin. Số lượt đọc, kích thước và số quan sát của một bài không phải là số bài độc lập. Trong log chạy khóa truy cập ảo, Node cảnh báo một số API Web Crypto đang ở trạng thái thử nghiệm.
- [Bộ kiểm sổ](../../../src/scripts/tm94/ledger.mjs) kiểm đủ thứ tự mã, trường bắt buộc, đúng mã quan sát trong JSON, tệp có nội dung, bài thử tồn tại, mã thay đổi thuộc lịch sử Git và liên kết nội bộ. Kiểm tra này bảo đảm truy vết. Kết quả người dùng dựa vào hành vi, số liệu và ảnh của mỗi bài chạy.

## Giới hạn và quyết định trước phát hành

- Trong các luồng đã kiểm chưa còn lỗi P0 hoặc P1 đã xác nhận mà chưa xử lý. Chưa ghi nhận P2 bắt buộc còn thiếu ở 104 mục trong phạm vi giả lập. Hạn chế quan sát gồm máy thật, đọc màn hình thật và tỷ lệ người mới nhận ra từng biểu tượng. Một số câu tìm kiếm mẫu, tên riêng và nội dung do người dùng nhập vẫn là tiếng Việt khi dùng giao diện tiếng Anh. Ở màn hẹp cần lưu ý [vị trí thông báo sau lưu](thiet-ke.md) nếu đổi kích thước chữ.
- Chưa đo tải đồng thời ngoài hạ tầng thử, số mục chỉ mục quét thực tế, giá dịch vụ hoặc chỉ số giữ chân thật. Dữ liệu mô phỏng chỉ dùng kiểm cách tính. Chỉ thu số liệu người dùng khi có sự cho phép và đã thống nhất phạm vi. Cần kiểm lại chỉ mục, giới hạn dịch vụ và cấu hình xác thực khi có môi trường triển khai được duyệt.
- Chưa gửi thư, SMS hay thông báo đến tài khoản thật. Thời tiết, hộp thư, khóa truy cập và các dịch vụ ngoài có phần thử có kiểm soát. Bài thử yêu cầu xóa dừng ở xác minh, tiếp nhận, tra cứu và hủy. Không thực hiện xóa tài khoản thật. Cần duyệt chính sách bằng chứng, dữ liệu dự phòng, xóa hoàn tất, cấp quyền người vận hành đầu tiên và thời hạn nhật ký trước khi đưa ra ngoài. Xem [khôi phục và quay lui](du-lieu.md).
- Mã và bằng chứng nằm trên nhánh cục bộ. Không cấp quyền thật, chạy chuyển đổi dữ liệu thật, gửi lên kho từ xa hoặc đưa bản TM-94 lên tên miền chính. Mở bằng quy trình **Mở bản thử** ở đầu tài liệu để dùng dữ liệu riêng.

## Kết luận cho bản thử

**Sẵn sàng thử nghiệm nội bộ** trên `Tripmate_beta2` với mã ứng dụng `bfd5007c`. Kết quả 94/94 mục TM và 10/10 phân hệ Admin chỉ áp dụng cho các điều kiện đã mô tả. Mọi tệp bằng chứng có thể kiểm lại từ checkout và không yêu cầu thông tin đăng nhập thật.

Trong [lượt so sánh cuối](performance/ket-qua.md), lưới Khám phá khi mở lại giảm từ 224 xuống 214 ms trên khổ 390 và từ 217 xuống 205 ms trên khổ 1440. Trung vị byte mở lại giảm lần lượt 27,4% và 79,1%. Mức sau chịu ảnh hưởng lớn của cache. Riêng dữ liệu danh sách giảm khoảng 15 KB mỗi lượt. Tải lại trên khổ 390 chậm hơn 18 ms và mở lạnh khổ 1440 chậm hơn 17 ms. p95 phục vụ nóng tăng 1,2%. [Giới hạn và chi phí còn lại](performance/README.md) gồm các thao tác sẵn sàng chậm hơn, mẫu số, giả định và phương án kiểm sau phát hành.
