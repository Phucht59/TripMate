# TripMate · Bản web thử nghiệm ngày 23/12/2026

Trên nhánh Tripmate_beta2, xem [bản chạy hai cửa sổ](README.md) và [TRACE](../../TRACE.csv). Mốc đối chiếu là 4149b3fd. Các dòng theo ngày bổ sung bằng chứng cho từng phạm vi, không xóa thất bại cũ. Phê duyệt thiết kế và phát hành còn thuộc chủ sản phẩm. Toàn bộ kết quả bên dưới là QA nội bộ.

**M5 · READY FOR USER ACCEPTANCE** trên bản web thử nghiệm. Trong 152 mã đối chiếu gồm cả mục cha và con, 150 đạt trong phạm vi đã duyệt. R03 và R03.01 ngoài phạm vi, giữ NOT STARTED. Tính theo dòng REVIEW hoặc RECHECK cuối cùng của từng ID nguồn. Ghi nhận X05 và F15 ở mức đề xuất. Xem [kết quả và giới hạn](#kết-quả-và-giới-hạn-của-bản-thử). Kiểm tra đầu tiên nên làm là mở [bản thử](README.md) bằng hai tài khoản demo và đi cùng chuyến dưới đây.

Mã ứng dụng 3c0299c9 · [Dựng sạch](clean49/build.txt) · [243 bài đạt trong một lượt và kiểm token](clean49/tests.txt) · [Kiểm tra trả focus và giữ nháp](pixel-interactions/compose-fixed.json) · [Tạo nhanh trên Android và bốn trình duyệt](menu-profile/README.md) · [Pixel Android 15, bàn phím, xoay màn hình và TalkBack](pixel/README.md) · [Quỹ và đối soát riêng sau khi rời](finance-reads/README.md) · [Địa điểm thí điểm và nguồn](places15/README.md).

[Kiểm tra Tab trên năm trang](tab-path/README.md) · [Xem khoản cá nhân bằng phím](finance-reads/after-review-focus.png) · [Trở lại đúng khoản](finance-reads/after-back-focus.png) · [Quản lý chuyến bằng phím](sort/manage.json) · [Tạo nhanh khi xoay màn hình](rotation/README.md) · [Chọn người xem bài viết](audience/README.md) · [Sắp lại ảnh và mô tả](photo-order/README.md) · [Thay bản lịch ngoại tuyến](road/README.md).

[Ghi chú khi xoay màn hình](typing/README.md) · [Phạm vi đọc dữ liệu riêng](plan-reads/README.md) · [Hành trình Đà Lạt sau sửa](size/flow.json) · [Giữ nháp khi lịch đầy](size/README.md) · [Đối chiếu 44 yêu cầu qua sáu lượt](workload/README.md).

[Thảo luận và Tạo nhanh trên Windows](desktop/README.md) · [Viền nút lịch trước sửa](desktop/ring-before.png) và [sau sửa](desktop/en-390.png).

[Đổi nguồn bài viết bằng bàn phím](feed-tabs/contrast.png) · [Giới hạn đọc và kiểm kê 18 chỉ mục](following/README.md).

[Đặc tả thao tác và chuyển động](tuong-tac.md) · [Thích khi mất phản hồi](hearts/result.json) · [Thử lại bằng bàn phím](hearts/retry-390.png).

[Bản đồ Hội An trước](city-map/before-hai-cafe-390.png) và [sau](city-map/hai-cafe-390.png) ở 390 px. [30 lượt](city-map/result.json) mở đúng điểm và giữ mức phóng khi quay lại. Vòng đo khoảng cách thẳng gần đúng.

[Bài hai nơi](album-view/viewer-390.png) → [chọn Chùa Cầu](album-view/pick-390.png) → [lịch sau tải lại](album-view/plan.png). [Kiểm lại quyền khi ghi](album-view/result.json). [Thử tạm dừng Story](story-view/result.json) đã đạt trong demo. Khi tác giả gỡ tin mà dịch vụ xóa tệp trả 503, hai phiên mất quyền xem nhưng việc xóa vật lý vẫn chưa được xác nhận.

## Thử như một người đi du lịch

**Xem ba đoạn ghi trực tiếp** · [Từ bài tới Ý tưởng](journey-video/01-idea.webm) → [Dời bữa sáng](journey-video/02-schedule.webm) → [Hôm nay 350 px](journey-video/03-today.webm). [Bối cảnh và cách chạy lại](journey-video/README.md).

1. Từ [Khám phá](film/explore-1440-warm.png), tìm “da lat”, xem [bốn điểm ở Đà Lạt](places15/lake-search.png) hoặc mở [ghim trong bài](journey/tip.png), xem [Hồ Xuân Hương](journey/place.png). Tài khoản chỉ xem có thể lưu riêng. Chủ và Editor xếp lịch. Bạn đồng hành gửi đề xuất.
2. Với chuyến 26–27/12, [chọn nhầm 28/12](journey/outside.png) rồi lưu [Ý tưởng](journey/ideas.png). Xếp hồ 08:00, mở bữa sáng 08:15, [xem hai giờ đề nghị](journey/breakfast-options.png). Với giả định di chuyển 15 phút, xác nhận 09:15. [Lịch sử](journey/edited.png) lưu cả giờ cũ. [Kết quả](journey/result.json) có ba cách viết địa danh và các giá trị tiền không hợp lệ.
3. Tải lại [Hôm nay 390 px](journey/today-390.png) hoặc [350 px](journey/today-350.png), xem việc kế tiếp. Đến nơi mới bấm đã ghé. Kiểm tra hoàn tác và [khoản riêng 125.000 ₫](journey/private.png). Đồng hồ cố định thuộc ca flow. Phiên preview dùng đồng hồ của trình duyệt.
4. Mở [chuyến nhóm và ảnh có đồng thuận](handoff/album.png), [cẩm nang](handoff/guide.png) và [bản sao ở tài khoản khác](handoff/independent.png). Thử lại theo T25 trong README. Một số bước tạo dữ liệu qua API được ghi rõ trong ca này.
5. Thử [Hội An ở 1440 px](pilot/hoi-an-cho-pair-1440.png), chọn Địa điểm rồi [Ẩm thực ở 390 px](pilot/breakfast-390.png). Xem [Chợ Hội An](pilot/hoi-an-cho-info-390.png), [Chùa Cầu](pilot/hoi-an-chua-cau-info-390.png) và quay về đúng [ghim](pilot/hoi-an-cho-map-390.png). Hành trình thử không mặc định biết giờ mở hay giá từng quầy.

## Những thay đổi qua từng mốc

| Mốc | Phần đã thay đổi và nơi xem bằng chứng |
|---|---|
| [M1](../m1/README.md) | Khám phá, Story, giữ vị trí, bộ chọn chuyến, lịch và Hôm nay. Củng cố quyền, phiên bản, biên nhận, chi phí riêng, chia sẻ tối thiểu. |
| [M2](../m2/README.md) | Chốt ngày, đề xuất, nhiệm vụ, chuẩn bị, quyền quỹ và lịch sử điều chỉnh. Người trả đề nghị, người nhận xác nhận hoặc tranh chấp. Người trả hủy được trước xác nhận. |
| [M3](../m3/README.md) | Cộng đồng, hỏi đáp, nhóm, cẩm nang có nguồn, sao chép, dấu chân riêng, đồng thuận ảnh và tổng kết. |
| [M4](../m4/README.md) | Điểm cố định, thời gian di chuyển, đánh giá lịch theo ngày, cuối tuần, nhập tay, ngoại tuyến có hạn dùng và nối lại. |
| [M5](README.md) | Kiểm tra liên mốc, truy vấn, quyền, khôi phục, trường hợp tài khoản đã rời và lịch sử dài. [F15](F15.md) chỉ ở mức đề án. |

## Kiến trúc, quyền và dữ liệu

React dùng API Hono trong [services/api](../../../../src/services/api), cùng hợp đồng [OpenAPI](../../../../src/packages/api-contract/openapi.json). [Danh mục API M5](api.csv) có 136 cặp phương thức và đường dẫn. So với [93 cặp M0](../../api.csv), giữ đủ 93, thêm 43, 44 khai báo cũ có nội dung JSON thay đổi. So sánh này không chứng minh mọi client cũ tương thích. Phải kiểm cả schema dùng chung, hành vi và quyền trong transaction.

- Dùng Firebase Auth để xác định người gọi. Lệnh phải kiểm tư cách, vai trò, trạng thái chuyến, chặn và quyền theo tài nguyên ở máy chủ. Con trỏ chuyến thuộc tài khoản hỗ trợ truy vấn. Mỗi gợi ý đều cần kiểm lại quyền. Gỡ khỏi chuyến và gỡ khỏi chat là hai thao tác riêng. Muốn gỡ cả hai cần chọn rõ và phiên bản hợp lệ của cả hai.
- Lịch dùng phiên bản chuyến, khóa thời gian, lịch sử và hoàn tác có điều kiện. Khi có xung đột, đọc lại trước khi xác nhận. Biên nhận gắn tài khoản, mã thao tác và nội dung. Mất phản hồi cần thử lại cùng mã và cùng nội dung. Đổi ý phải dùng mã mới. Khi ngoại tuyến chỉ giữ dữ liệu người dùng đã chọn. [Ca nối lại](../m4/offline/result.json) kiểm ghi một lần, hết quyền và hết hạn.
- Sổ riêng tách theo tài khoản. Sổ chung ghi số tiền theo đơn vị nhỏ nhất từng loại tiền. Không cộng chéo tiền tệ. Chủ chuyến cấp hoặc thu quyền quản lý quỹ riêng cho Editor và bạn đồng hành. Tranh chấp giữ nguyên số dư. Không đổi sổ cũ. Chi chung thông thường và ngân sách còn dùng phiên bản chuyến nên thay đổi lịch có thể yêu cầu xác nhận lại.
- [Đối soát sau khi rời](directory/mine.json) chỉ dành cho người tự rời có dấu xác nhận theo chính sách thử nghiệm. Đường dẫn finance/mine chỉ trả phần liên quan tới chính họ. Người bị gỡ, lịch sử thiếu căn cứ tự rời, người bị chặn và Viewer không có quyền này. Không mở lịch, danh sách thành viên hay sổ chung. Việc xác nhận ghi vào sổ thử và không gửi tiền.
- Ảnh riêng cần được chủ ảnh cho phép trước khi đưa vào album và tổng kết. Tải lại phải kiểm lại nguồn. Thu hồi liên kết không làm mất nội dung đã sao chép độc lập đúng quyền. Môi trường T25 dùng ảnh và kho cục bộ. Supabase thật, chính sách lưu giữ và việc dọn tệp bên ngoài chưa được đo bằng ca này.

## Dựng lại, kiểm tra và lùi phiên bản

Trên Windows dùng PowerShell 7, Node 24, JDK 21, Edge, npm và Firebase CLI theo lock của dự án. Đặt JAVA_HOME trỏ tới JDK 21 và thêm thư mục bin của JDK vào PATH. Chuẩn bị cache trình giả lập từ nguồn đã cho phép. Dùng cửa sổ PowerShell không chứa biến kết nối tới hệ thống thật. Chạy từ thư mục gốc, dừng ở bước đầu trả lỗi.

```powershell
Set-Location src
npm.cmd ci --no-audit --no-fund
npm.cmd ci --prefix firebase --no-audit --no-fund
npm.cmd run openapi --workspace @tripmate/api
git diff --exit-code -- packages/api-contract/openapi.json
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "npm.cmd test"
./scripts/check-m1.ps1 -Case flow
./scripts/check-m1.ps1 -Case pilot
./scripts/check-m1.ps1 -Case search-motion
./scripts/check-m1.ps1 -Case skip
./scripts/check-m1.ps1 -Case stories
./scripts/check-m1.ps1 -Case pins
./scripts/check-m1.ps1 -Case hearts
./scripts/check-m1.ps1 -Case tabs
node --experimental-strip-types scripts/check-m5-city-map.mjs after --built --all
./scripts/check-m1.ps1 -Case menus
./scripts/check-m1.ps1 -Case audience
./scripts/check-m1.ps1 -Case discussion
node scripts/check-discussion-refinement.mjs after --pin-keys --all
node scripts/check-album-swipes.mjs after --no-artifacts --all
./scripts/check-m1.ps1 -Case compose
./scripts/check-m1.ps1 -Case sort-motion
./scripts/check-m1.ps1 -Case frame
./scripts/check-m1.ps1 -Case motion
./scripts/check-m1.ps1 -Case rotation
./scripts/check-m1.ps1 -Case offline
./scripts/check-m1.ps1 -Case chat-motion
./scripts/check-m1.ps1 -Case inbox
./scripts/check-m1.ps1 -Case arrange
./scripts/check-m1.ps1 -Case towns
./scripts/check-m1.ps1 -Case facts
./scripts/check-m1.ps1 -Case tab-path
./scripts/check-m1.ps1 -Case finance
./scripts/check-m1.ps1 -Case fund
./scripts/check-m1.ps1 -Case mine
./scripts/check-m1.ps1 -Case handoff
./scripts/check-m5-restore.ps1
```

- Mỗi ca trình duyệt dựng web ở chế độ device-review, nạp dữ liệu bằng seed-beta2-demo.mjs trong emulator tạm rồi chạy Edge trên HTTPS loopback. Không chạy song song nhiều ca trên cùng cổng. Các ca a11y, discussion và desktop cần axe-core 4.14.1 ở thư mục công cụ riêng. Chuẩn bị từ src bằng `npm.cmd install --prefix .local/polish --no-save --no-package-lock --ignore-scripts --no-audit --no-fund axe-core@4.14.1`, rồi chạy `./scripts/check-m1.ps1 -Case a11y`. Không đóng gói axe vào web. [Kiểm tra trên Windows](desktop/README.md) có hướng dẫn riêng cho hai ca discussion và desktop.
- [Máy chủ demo](../../../../src/scripts/serve-beta2-demo-api.mjs) đặt mặc định on cho các biến có tiền tố TRIPMATE_ gồm TEAM_IDEAS, MEMBER_PRECONDITIONS, MANUAL_AGENDA, OFFLINE, RANKED_FEED, PLACE_OFFERS, QUESTION_PLACES, PROFILE_MAP, GROUP_ALBUM, GUIDE_REMIX, GROUP_ROUNDS, TWO_PARTY_FINANCE. [Trình kiểm tra](../../../../src/scripts/check-m1.mjs) chọn nhóm tính năng cho từng ca, bật TODAY_INDEX và chỉ dùng VITE_TRIPMATE_LOCAL_OUTLOOK ở phases. Không dùng cấu hình demo cho phát hành. Biến VITE_ cần dựng lại web khi đổi.
- Khi cần dừng thử, ngừng ghi, lưu bản xuất cô lập nếu cần tái hiện, đóng preview rồi khởi động lại phiên demo với cờ liên quan bằng off. Tắt chức năng không xóa dữ liệu đã tạo. Không dùng tắt cờ tài chính để mở ghi theo quyền cũ trên sổ đang thử. Khi đổi mô hình quyền hãy khôi phục trọn bộ dữ liệu và bản ứng dụng cùng mốc trong emulator khác, giữ ngừng ghi cho đến khi kiểm xong.
- T26 cần Git có commit 4149b3fd. [Cũ](directory/old.json) → [mới](directory/new.json) → [lùi](directory/rollback.json) → [chạy lại](directory/forward.json). Khôi phục từng bản xuất vào emulator trống. Kiểm số dư, quyền, lịch, cẩm nang, biên nhận và đối chiếu kết quả trước khi tiếp tục. [Chi tiết thử lại chỉ mục](README.md) kèm số lần ghi. Không ghi đè dữ liệu đang sử dụng. Dừng nếu so sánh khác dự kiến.
- Nếu chuẩn bị một môi trường khác sau phê duyệt, cần tách dự án Auth và Firestore, kiểm rules và index, cấu hình nguồn ảnh và đường dẫn đăng nhập, xác minh chính sách dọn tệp, định mức và bản khôi phục. Kiểm tra bản đọc tương thích trước, triển khai theo nhóm cờ trong phạm vi mới được duyệt, theo dõi lỗi quyền, ghi trùng, tổng tiền và lịch. Dừng ghi ngay khi có sai lệch. Quy trình này chưa được chạy trên hệ thống thật.

## Giao diện và chuyển động

Xem [so sánh trước sau ở năm kích thước](../m1/README.md), [video 1440](film/load-1440.webm), [video 390](film/load-390.webm), [số đo tải](film/result.json) và [thử menu ở nhiều chiều rộng, chiều cao và mức phóng](../m1/frame/result.json). Màu trung tính và điểm nhấn đỏ cam theo chỉ thị tiếp nối. Địa điểm và ảnh dẫn vào hành động. Bản đồ bật khi cần. Thanh trên dành cho desktop, dock năm nút trên điện thoại và menu Tạo dùng chung. [Hệ thống chữ và khoảng cách](../../../../src/apps/web/src/design-system.css) lấy cỡ thân bài 0,9375 rem, phụ 0,8125 rem, chiều cao điều khiển 2,75 rem, ứng với 15, 13 và 44 px ở cỡ gốc 16 px. [Bàn phím và chữ lớn](../m1/navigation/result.json) có tiếng Việt và Anh. Đã thử thêm [Edge có cửa sổ và Windows UI Automation](desktop/result.json). Khi bàn phím mô phỏng mở ngang, [ô ghi chú](typing/after-568-160.png) và nút lưu cùng nằm trong vùng nhìn thấy. [Cách kiểm tra và lỗi khi tải lại](typing/README.md). Xem [bàn phím Gboard và TalkBack trên Pixel giả lập](pixel/README.md). Không nghe âm thanh hoặc dùng điện thoại vật lý.

[Trình soạn bài trên desktop](compose/story-1440.png) và [màn hình 350 px](compose/story-350.png) hiển thị ảnh cạnh nhau, giữ nút đăng trong tầm nhìn. Khi [hai tab cùng sửa](compose/edge-conflict.png), tab cũ giữ văn bản để sao chép. [Tải lại](compose/edge-retry.png) chỉ gửi ảnh còn thiếu trong cùng phiên. [Kết quả](compose/result.json) kiểm cả phản hồi trễ, hủy và thu hồi quyền nhóm. WebKit từng báo ba lỗi Listen. Khi [chạy lại](typing/compose.json) sau khi sửa thời điểm tạm dừng kết nối, cả bốn trình duyệt đều không báo lỗi trang. Có 21 yêu cầu Listen bị ngắt khi chuyển tài liệu. [Kiểm tra tín hiệu thu hồi sau khi kết nối lại](typing/final.json) đạt trên cả bốn.

Khi [mất phản hồi lưu lịch](sort/receipt.png), bấm Thử lại để kiểm tra biên nhận hoặc Đóng để xem lại lịch chung. [Bốn trình duyệt](sort/result.json) đều đọc lại đúng thứ tự. [Xung đột giữa hai người](sort/stale.png) giữ thay đổi đã lưu trước.

[Đổi giao diện](feedback/theme-dark.png) giữ dấu chọn sau khi tải lại. Khi lưu địa điểm, thông báo vẫn nằm trên [bàn phím mô phỏng](feedback/result.json). Dùng Enter [hoàn tác đánh dấu ghé](feedback/undo.png) sẽ trở về hoạt động hiện tại nếu chưa chuyển sang điều khiển khác.

Khi gửi tin, thử cuộn lên ngay lúc thấy [Đang gửi](chat/pending.png). [Trước](chat/before.png), ứng dụng nhảy xuống cuối. [Sau](chat/after.png), dòng đang đọc vẫn ở nguyên chỗ và ô soạn giữ phần viết dở. Bấm [Xem tin nhắn mới](chat/narrow.png) để chuyển đến cuối. [Bốn trình duyệt](chat/result.json) thử cả mất phản hồi và gửi lại tin trùng nội dung.

Đối chiếu [ma trận chuyển động M01–M27](../../ky-thuat.md) với [ca bàn phím](contrast/result.json). [Dấu cộng](create/chrome-390.png) xoay từ 0° tới 45° và mở bảng trong 230 ms với cubic-bezier(.2,.8,.2,1), đóng trong 170 ms với ease-in. Khi đóng, bảng ngừng nhận tương tác ngay. [Kiểm tra chuyển mục, Back, phím và mở lại](create/result.json) trên bốn trình duyệt và [màn hình ngang](create/webkit-568.png). Khi thoát phải trả focus, chọn lối khác thì giữ focus ở đích. Các lớp phụ thuộc quyền phải dừng khi đổi route hoặc mất quyền. Không gắn việc xác nhận ghi với thời gian hoạt ảnh. [Báo lỗi khi lưu](search-motion/retry-390.png) nằm dưới nội dung. Sau khi chọn kiểm tra lại, focus trở về nút Lưu. [Bốn lượt đo trên Pixel](pixel-interactions/README.md) lấy mẫu 108 thao tác theo nhóm chuyển động. Có khoảng khung dài khi mở thảo luận, soạn, đổi nền và dùng tính năng ngoại tuyến.

[So sánh trước và sau khi dùng biến thiết kế](tokens/comparison.json) trên 15 tệp của web. Xem [kiểm lại luồng Đà Lạt](tokens/flow.json), [ảnh 390 px](tokens/today-390.png) và [98 khai báo hiệu ứng](tokens/motion.csv). Thư mục tokens lưu lần đo sau khi gom giá trị dùng chung. Thư mục places lưu [danh mục ban đầu](places/catalog.csv), [nhu cầu theo vùng](places/needs.csv) và [kiểm tra 9 nơi](places/result.json). Đặt TRIPMATE_VISITOR_NOTES=off ở máy chủ để tắt mô tả và gợi ý cùng vùng. Xem [12 địa điểm thử](pilot/catalog.csv) và [cách tắt ba điểm mới](pilot/README.md) bằng TRIPMATE_PILOT_PLACES=off. Trên emulator, lịch cũ vẫn tra cứu được ba ID sau khi tắt tìm kiếm.

## Bản đồ dữ liệu và các lệnh quan trọng

[Kiến trúc M0](../../ky-thuat.md) giữ lại các quan hệ gốc. Bảng này mô tả ranh giới ghi trên demo. Xem schema cụ thể và mã HTTP theo từng endpoint ở [hợp đồng hiện tại](../../../../src/packages/api-contract/openapi.json). Lỗi mạng và quá thời gian chờ chưa xác định lệnh đã ghi hay chưa. Tra biên nhận khi có mã thao tác trước khi thử lại, dừng thử khi đã mất quyền. Mã 401 yêu cầu xác thực lại. 403 từ chối thao tác, 404 cũng dùng khi không được biết tài nguyên, 409 cần đọc phiên bản hoặc trạng thái mới, 422 yêu cầu sửa đầu vào, 429 giới hạn tần suất, 503 dịch vụ tạm thời không khả dụng.

| Chủ thể và lệnh | Dữ liệu và vòng đời | Ghi, xung đột và giới hạn |
|---|---|---|
| Tài khoản sửa hồ sơ, theo dõi, chặn và yêu cầu xóa | Hồ sơ công khai theo quyền, quan hệ hai tài khoản, thiết lập riêng, trạng thái yêu cầu | Kiểm UID và xác thực lại khi cần. Chặn có hiệu lực ở nguồn, loại kết quả cũ khi làm mới. Kiểm quyền trên từng trang xuất. [T23](account/result.json). |
| Chủ mời, người nhận phản hồi, chủ đổi vai trò | Lời mời 48 giờ, quyền gắn từng lần tham gia, con trỏ theo tài khoản và quyền phòng riêng | Kiểm tài khoản, hạn, grantVersion, chatVersion khi chọn cả chat. Tranh chấp không ghi đè. Chuyển chủ kiểm lịch nháp. [T13](directory/members.json). |
| Chủ hoặc Editor dời lịch, người đồng hành đề xuất | Chuyến, ngày địa phương, hoạt động, chặng, khóa, phiên bản và lịch sử | Kiểm phiên bản và ràng buộc ở transaction. Từ chối 409 hoặc 422 khi cũ hoặc sai. Áp dụng bản người dùng đã xem, hoàn tác không ghi đè thay đổi kế tiếp. [T11](../m4/routecheck/result.json). |
| Người đủ quyền gửi ý tưởng, chọn ngày, chốt và nhận việc | Nguồn theo quyền, đề xuất, thảo luận, vòng, phiếu gắn thành viên, nhiệm vụ và đặt chỗ riêng | Kiểm nguồn, thời hạn, tư cách và phiên bản. Chốt một kết quả, lịch sử riêng khi mở lại. Không công khai ngân sách từng người. [T16](directory/rounds.json), [T17](../m2/ideas/result.json). |
| Thành viên ghi khoản, người quản lý quỹ phân bổ, hai phía đối soát | Dòng chi, người ứng, phần chia, cọc, hoàn, quỹ, số dư và xác nhận | Kiểm người tham gia và người trả. Cập nhật dòng, tổng và biên nhận trong giao dịch. Xác nhận cũ không được dùng sau chỉnh sửa. Một trong hai phiên thắng. [T15](finance/result.json). |
| Chủ tài khoản lưu nơi và đánh dấu ghé | Nơi, quan hệ lưu, bộ sưu tập và dấu ghé riêng | Tách dấu lưu khỏi hoạt động. Kiểm lại từng nguồn khi lưu nhiều và trước khi chép. [T07](saved/result.json), [dấu chân](../m3/footprints/result.json). |
| Tác giả đăng, người đọc phản hồi hoặc sao chép | Bài, Story, bình luận, cẩm nang và ấn bản, tham chiếu nguồn theo quyền | Xác minh quyền người xem, không chia sẻ trường riêng. Story hết hạn 24 giờ. Sao chép tạo chuyến riêng với phiên bản nguồn. [T18](../m3/remix/result.json). |
| Chủ ảnh tải lên và đồng ý chia sẻ | Ý định tải, ảnh WebP trong kho, thông tin mô tả, kỷ niệm, quyền album và tổng kết | Kiểm tệp, chủ ảnh và phiên bản đồng thuận. Khi gỡ phải kiểm lại ảnh ở cả bản xem và khi chia sẻ. [T22](../m3/consent/result.json). |
| Người trong phòng gửi tin và chủ hộp thư đánh dấu | Hội thoại, tin, thông báo, lượt đọc và liên kết có thể mất quyền | Tách tin chờ khỏi phòng đã chấp nhận, khóa gửi lại theo lệnh, kiểm nguồn và phiên bản thông báo khi mở. [T21](regression/inbox.json). |
| Chủ thiết bị chọn ngoại tuyến | Bản cục bộ theo tài khoản và chuyến, nháp và hàng chờ riêng có mã ổn định | Thử lại cùng nội dung, đọc lại quyền khi kết nối. Khóa khi đăng xuất, dừng khi sai tài khoản hoặc quyền đã thay. [T20](../m4/offline/result.json). |

## Đọc trạng thái gần nhất trong TRACE

Chạy [check-trace.ps1](check-trace.ps1) để đối chiếu tập mã gốc với các dòng ghi tiếp, kiểm tệp không rỗng và phân tích cú pháp JSON. Lệnh kiểm hồ sơ độc lập với lệnh chạy thử ứng dụng.

Từ thư mục gốc của repo, dùng PowerShell 7. Mỗi lần kiểm lại vẫn giữ nguyên kết quả trước trong CSV.

```powershell
$checks = Import-Csv docs/M0/TRACE.csv | Where-Object ID -match '^M5\.20261223\.(REVIEW|RECHECK)\.'
$latest = $checks | Group-Object 'Nguồn' | ForEach-Object { $_.Group[-1] }
$latest | Group-Object 'Trạng thái' | Select-Object Name, Count
$latest | Where-Object 'Trạng thái' -eq 'PARTIAL' | Format-Table 'Nguồn','Điều kiện nghiệm thu' -Wrap
```

## Đo hiệu quả khi có phép

Đây là thiết kế phép đo. Không thêm telemetry, không suy ra hành vi thật từ QA. Chỉ tính sự kiện có quyền thu thập, loại tài khoản thử, bot, lệnh trùng theo biên nhận và lần tải lại. Lấy nhóm bắt đầu trong tuần theo múi giờ đã công bố, chờ đủ cửa sổ trước khi báo. Tách người mới, chủ, người đi cùng và người xem theo vai trò tại đầu hành trình. Không đưa vào mẫu số người bị cấm thực hiện tác vụ từ đầu. Báo số lượng bị loại và số bỏ dở do mất quyền riêng. Mẫu số bằng 0 ghi không đủ dữ liệu.

| Chỉ số | Tử số trong cửa sổ | Mẫu số |
|---|---|---|
| Tạo chuyến đầu | Tạo thành công trong 24 giờ | Tài khoản chưa có chuyến bắt đầu tạo |
| Xem → lưu | Lưu trong 7 ngày | Cặp tài khoản và nội dung đã xem, chưa lưu |
| Lưu → lập lịch | Đưa vào hoạt động có ngày trong 14 ngày | Cặp tài khoản và nơi vừa lưu |
| Chốt nhóm | Chốt một kết quả trong 7 ngày từ hạn | Vòng đã mở có hạn trong tuần |
| Sửa trùng | Đọc lại không còn trùng trong 24 giờ | Cặp hoạt động có cảnh báo mới, tách riêng trường hợp chủ động giữ |
| Đối soát | Hai phía hoàn tất trong 7 ngày | Đề nghị hợp lệ mới, báo riêng tranh chấp và hủy |
| Tổng kết | Có bản tổng kết đã lưu trong 14 ngày | Chuyến kết thúc trong tuần có người được phép tạo |
| Dùng lại | Tạo chuyến độc lập trong 14 ngày | Cặp người đọc và ấn bản đã xem, được phép sao chép |

Nếu được phép đo, dùng tổng theo nhóm đủ lớn. Không thu nội dung tin, nơi ghé riêng, số tiền, vé, danh sách người chia, URL có token hoặc nhận dạng ảnh. Trước khi dùng cần xác định căn cứ thu thập, thời hạn lưu và cách rút lại.

## Kết quả và giới hạn của bản thử

**Đã kiểm 26/26 nhóm T01–T26 trong demo**, gồm các bước qua UI và API. Đây là kết quả tích lũy qua các commit. Không phải 26 lần chạy mới ở cùng một SHA. Xem cột Test và Bằng chứng của các dòng M5.20261223.QA, M5.20261223.REVIEW và M5.20261223.RECHECK trong [TRACE](../../TRACE.csv). Các ID cha và con cùng có mặt. Số dòng không phải số tính năng hay tỷ lệ hoàn thành. R03 và R03.01 ngoài phạm vi, không triển khai. F15 chỉ có đề án. R02 dùng nhập tay. Không thêm dịch vụ nhận diện, định vị nền, lịch ngoài, video, thanh toán hay ứng dụng native.

- **T10, T19 và T25** · [Khôi phục bữa sáng 09:15](labels/journey.json), [bài → cẩm nang](labels/handoff.json), [hai tài khoản sau reload](labels/preview.json). Với bữa sáng 08:15, lựa chọn 09:00 chỉ phù hợp nếu không mất thời gian di chuyển. 09:15 có 15 phút di chuyển do người dùng chọn.
- **X06 và F06** · [Kiểm lại quyền](contention/mine.json), [hộp thoại ở 350 px](contention/mine-350.png), [32 lượt đọc trực tiếp](contention/rules.json). Người tự rời bị từ chối cả 7 đường đọc Firestore đã thử. Hai lần thử sau mất phản hồi dùng một mã. Tranh chấp giữ số dư. Người trả hủy rồi đề nghị lại. Hai phiên của người nhận xác nhận đồng thời có một 200 và một 409. Sau đối soát còn 0, có khoản trả quỹ 50.000 ₫. Thử 65 số dư theo loại tiền với bốn trang 20, 20, 20, 5. Kiểm sáu đường dẫn bị từ chối, khóa lại sau khi bị chặn, bị gỡ hoặc trở thành Viewer. Dữ liệu cũ thiếu dấu tự rời không được suy diễn thành tự rời.
- **D02 và D03** · [Tải lạnh và ấm](tokens/film.json) trên Edge với dữ liệu mẫu. Khám phá 0, Cộng đồng 0,08922 ở 390 và 0,03193 lạnh và 0,03250 ấm ở 1440 px. Một lần cho mỗi tổ hợp. Dùng để phát hiện xê dịch, không kết luận p75 trên mạng thực. [Đo tương phản](tokens/a11y.json) ở 48 trạng thái, 185 lượt lấy mẫu bổ sung. WebKit và Firefox có [thử lưu trữ M1](../m1/storage/result.json) cùng [menu M5](motion/result.json) và [tìm, lưu, thử lại khi lỗi](search-motion/result.json). Chưa bao phủ tương đương Edge ở bản cuối. Xem [máy đo và cách tái lập](../../ky-thuat.md).
- **B02 · Hôm nay và Rules** · [Đo trong Firestore Emulator](scan/README.md) trên 10 tập. Giữ ID và thứ tự sau khi thêm điểm bắt đầu cho hai truy vấn. Với 300 chuyến đã qua, số mục chỉ mục duyệt giảm từ 600 về 0. Với 300 chuyến tương lai vẫn là 600. Có thể tắt bằng TRIPMATE_TODAY_CURSORS=off. Bản đo khớp 264 yêu cầu của 6 lượt không gắn bộ đếm và 32 kết quả kiểm quyền. Chi phí ở đây tính theo đơn vị tài nguyên của máy ảo.
- **B02 · Quỹ và đối soát** · [Thử với 3 và 20 người](finance-reads/README.md). Trên 20 yêu cầu của nhóm lớn, số lô đọc giảm từ 187 xuống 108, số bản ghi truy vấn trả về từ 432 xuống 314, vẫn 22 lượt ghi. Người tự rời chỉ xem phần của mình, bị từ chối khi bị chặn hoặc thành Viewer. Cờ TRIPMATE_SCOPED_FINANCE_READS=off khôi phục cách đọc trước trong demo.
- **B02 · Lịch** · [Thử giới hạn tài liệu](size/README.md) với ghi chú dài và [bỏ ghi thừa](workload/README.md). Trên mười hoạt động thử, giảm từ 50 còn 41 ghi, giữ lệnh tạo phần riêng đầu tiên cho xuất dữ liệu. [So sánh riêng 16 thao tác](plan-reads/README.md) trên lịch 10 và 170 điểm. Tám thao tác chung bỏ tám lần đọc tài liệu riêng, từ 125 còn 117 tham chiếu, cùng 48 ghi. Đặt TRIPMATE_SCOPED_PLAN_READS=off để lùi phần đọc này. Dùng TRIPMATE_SKIP_UNCHANGED_NOTES=off và TRIPMATE_DOCUMENT_LIMITS=off để tắt riêng từng thay đổi trong bản demo. Không thay đổi định dạng dữ liệu.
- **B02 · Đang theo dõi** · [Cách cũ](following/before.json) và [bản thử](following/after.json) với 1.200 quan hệ. Trang đầu từ 42 xuống 3 truy vấn, tham chiếu trực tiếp tăng từ 6 lên 7. Có thể cần tải thêm khi ít tác giả có bài. Đặt TRIPMATE_BOUNDED_FOLLOWING=off và khởi động lại máy chủ demo để quay về cách đọc trước. [Giới hạn và lệnh thử](following/README.md).
- **B02** · [Mẫu đo](directory/usage.json) ghi 22 tham chiếu, 3 truy vấn và 5.951 byte cho Cộng đồng. Thành viên có 10 tham chiếu mỗi lần mở theo hai vai. Ghi khoản riêng thực hiện 4 ghi, lặp cùng lệnh 0 ghi. Ba lần gắn listener có ba lần tháo, đỉnh 1, cuối 0. Tập 21 ảnh có 1.800.732 byte. [85 yêu cầu tương tác](contention/after.json) trong một tiến trình sau khi xử lý [lỗi 503](contention/before.json). Đã kiểm việc thu hồi quyền trong lúc chờ. Ưu tiên theo dõi bảng tin, việc đọc quyền thành viên và chi phí phân phối ảnh. Số tham chiếu của SDK khác lượt đọc tính phí. Chưa suy ra số hóa đơn, mức tiết kiệm hoặc chi phí tháng.

- **S02** · [Bản thử](places15/README.md) có 15 điểm với 24 gợi ý, gồm 4 điểm tại Đà Lạt và 4 tại Hội An. [Độ phủ](places15/needs.csv) vẫn có ô trống. Có giá vé cụ thể ở 3 nơi và giờ mở cửa ở 3 nơi. Ghim Cầu Đất đánh dấu khu đồi. Hỏi lối vào, giá phòng và giờ còn thiếu trước khi đi. Bản ngoài thử nghiệm giữ 9 điểm. Xem [thử hành trình Đà Lạt](places15/flow.json) và [giờ lên Chùa Cầu](places15/bridge-hours.png).

### Kết luận kiểm tra ngày 23/12/2026

- [32 đường dẫn](routes/README.md) qua 53 lượt mở trực tiếp, Back và Forward. Chủ chuyến và bạn đồng hành giữ đúng vai khi tải lại. Khách được chuyển về đăng nhập ở 17 lượt vào phần riêng. [Kiểm lần cuối](routes/result.json) dùng bộ chạy d70fade9 với mã ứng dụng 3c0299c9.
- [40 ca thảo luận](pixel-interactions/discussion.json) trên bốn trình duyệt, hai ngôn ngữ, năm kích thước giữ nháp, vị trí cuộn và focus khi đóng lớp thêm điểm. [Ảnh 390 px](pixel-interactions/discussion-390.png). Sau khi sửa thời điểm trả focus ở WebKit, [8/8 ca đóng bảng soạn](pixel-interactions/compose-fixed.json) qua.
- Không ghi nhận P0 hoặc P1 còn mở trong phạm vi demo đã kiểm. Phản hồi đôi lúc chậm trên máy ảo được ghi riêng ở P2. Chỉ tính QA nội bộ. Không có quyết định thay người dùng về thẩm mỹ, ngoại lệ hoặc phát hành.
- [Sổ ảnh nền cũ](../../frames.csv), [165 ca Web V1](../../legacy.csv) và G01–16, KI01–18 trong TRACE là nguồn tham khảo M0. Không kế thừa nhãn đạt của Flutter. Không tuyên bố giống từng pixel bộ V5, đã chạy lại trọn bộ Web V1, kiểm hệ thống trả phí hoặc triển khai thật. Theo chỉ thị tiếp nối, kiểm bản React theo luồng, quyền, ảnh thực và nhóm chuyển động. [So sánh giao diện](../m1/README.md) và [đo theo nhóm](pixel-interactions/README.md).

### Những mục còn mở và cách xử lý

Mức P1 ở dòng yêu cầu là ảnh hưởng dự kiến của phạm vi đó. Bảng dưới mô tả phần thiếu thực tế. Chưa có cơ sở kết luận hết lỗi P0/P1 ở các môi trường chưa thử.

| Mục | Cách thấy và ảnh hưởng | Cách tránh trong bản thử và điều kiện đóng |
|---|---|---|
| Ngoài bộ ảnh D02.05 | Đã [đối chiếu bộ ảnh danh mục](README.md). Cần kiểm riêng nguồn và phạm vi sử dụng ảnh mới trước khi chia sẻ ra ngoài. Ảnh thử không chứng minh quyền phân phối mọi ảnh người dùng. | Giữ ghi công, chỉ dùng ảnh trong bộ có nguồn. Không thêm địa điểm bằng ảnh của nơi khác. |
| D03.03 và D03.05 | [Pixel Android 15](pixel/README.md) cho thấy Gboard từng che nút Đăng nhập. Đã sửa và kiểm lại. Có chữ và tiêu điểm của TalkBack ở màn ghi chi phí. Không nghe âm thanh. | [Ma trận M01–M27](tuong-tac.md) liên kết đến các phép thử trên trình duyệt. Ở [Tạo nhanh](menu-profile/README.md), Event Timing cho lần mở đầu trên Pixel là 160–176 ms với GPU và 296–320 ms khi dùng SwiftShader trên cùng mã. Vẫn có khoảng ngắt khi mở đầu. [Đã kiểm thêm các nhóm còn lại](pixel-interactions/README.md) theo tác vụ. Khi mở thảo luận và trình soạn, Event Timing trên Pixel vẫn có lần trên 300 ms. Có thể dùng chế độ giảm chuyển động để bỏ các chuyển tiếp. Vẫn cần đo chi phí dựng trang riêng. Với nhu cầu phát hành, kiểm thêm giọng đọc, Safari và máy yếu. |
| B02.02–03 | Chạy size, usage, directory, media-review, [bộ so sánh](workload/README.md) và [kiểm Rules và Hôm nay trên mười bộ dữ liệu](scan/README.md) trong emulator. Không quan sát được số index entry tính phí, tải thật, egress hay dọn kho ngoài. Sau khi gỡ bài có thể còn tệp chờ dọn. | Giữ chặn đọc tại API. Chỉ rà [danh sách thử](media-review/result.json), không xóa theo báo cáo. Cần môi trường và ngân sách được duyệt, chính sách lưu giữ và phục hồi, kiểm tham chiếu trước xử lý, đo cùng tập nhỏ và lớn rồi đối chiếu định mức. |
| Phát hành | Các bài thử không gửi thư, chuyển tiền, đo phí, kiểm thông báo hoặc đối tượng thật. Không có xác nhận vận hành ngoài máy. | Giữ mọi tích hợp ngoài ở chế độ tắt. Trước phát hành cần chủ sản phẩm duyệt thẩm mỹ, phạm vi, ngoại lệ nếu có và mục tiêu triển khai riêng. Chạy lại kiểm quyền, biên nhận, khôi phục và hồi quy từng cờ. |

### X05 · Đề xuất kiểm tra trước khi hợp nhất

Đã kiểm tra chuỗi lệnh cục bộ ở trên. Đề xuất dùng môi trường tạm theo commit, quyền đọc mã, cài đúng lock, so OpenAPI, đồng bộ token, kiểm kiểu, lint, dựng web và API, chạy test trên giả lập rồi smoke hai vai. Dừng khi một bước lỗi. Chỉ đính kèm log đã lọc và ảnh thử. Không cấp khóa của hệ thống thật cho nhánh hoặc mã gửi từ ngoài. Tách bước phát hành khỏi quyền chạy kiểm tra. Đây là phương án trong repo, chưa tạo workflow, đặt điều kiện merge hay bật dịch vụ từ xa.
