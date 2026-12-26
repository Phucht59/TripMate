# Thiết kế TripMate · Từ tìm địa điểm đến dùng lịch chung

Mục 5 của Master Goal quy định nội dung Khám phá và Cộng đồng. Mục 6 quy định giao diện và phản hồi. Tài liệu này nối hai mục qua các việc người dùng thực hiện được, dùng ảnh chụp từ ứng dụng với tài khoản thử. [Sổ nghiệm thu](ledger.json) và từng tệp kết quả ghi phạm vi, phiên bản và lần chạy. Các ảnh thuộc nhiều lần thử nên thanh điều hướng ở ảnh cũ có thể còn nhãn dưới biểu tượng.

## Bốn màn chính và một lỗi người dùng gặp

| Bề mặt | Thay đổi có ích | Bằng chứng và điểm cần để ý |
|---|---|---|
| Khám phá | Từ “ha long” chọn được sáu điểm có ghim. Khoảng cách 11,9 km giữa vịnh và bảo tàng ghi rõ là đường thẳng. Có nút trước, sau và mở rộng danh sách để chuyển điểm không cần kéo. | [So sánh](discovery/explore-bay.png) · [Màn hẹp](discovery/map-compact.png) · [Khi nhập](discovery/map-keyboard.png) · [Kết quả](discovery/map.json). Nút lưu và thêm còn vùng bấm cao 44 px trong khung thấp. Vị trí và ghim được giữ qua Back và tải lại trong [ca tìm kiếm](discovery/explore.json). |
| Lịch trình | Hàng “Tiếp theo” chỉ thẳng đến bữa sáng 07:30 và chỗ cần bổ sung ghim. Người dùng mở ngay trường cần sửa, công cụ ít dùng có thể thu gọn. | [390 trước](trips/planner-before-390.png) · [390 sau](trips/planner-after-390.png) · [1528 trước](trips/planner-before-1528.png) · [1528 sau](trips/planner-after-1528.png). Tại 390, hàng tóm tắt bắt đầu ở y ≈ 298 thay vì phải dò hàng chi tiết ở y ≈ 560 trong cùng bản mới. Đổi lại, phần dưới của điểm thứ hai cần cuộn. [Số đo và kiểm bàn phím](trips/planner.json). |
| Hôm nay | Lúc 19:00, điểm 08:00 chưa xử lý có câu hỏi, hành động riêng và lối sang 07:00 ngày mai. Điểm 09:15 giữ trạng thái đã ghé. Có thể bỏ qua mà lịch của người khác vẫn nguyên. | [390](today/now-evening-390.png) · [1440](today/now-evening-1440.png) · [Hoàn tác](today/now-completed.png) · [Đổi giờ](today/now-history.png). Lần thử hoàn tất, hoàn tác rồi lặp lại cho số kỷ niệm 1 → 2 → 1 → 2 → 1. Tài khoản kia vẫn có 0. [Kết quả](today/now.json). |
| Hàng đợi quản trị | Màn rộng dành thanh bên cho phạm vi công việc, bảng giữa cho mã, ưu tiên, trạng thái và hạn. Màn hẹp tách bước chọn việc và xem chi tiết. | [1440](admin/queue-1440.png) · [390](admin/queue-390.png) · [Lọc](admin/queue-filter-390.png) · [Quay lại](admin/returned.png). Trên ảnh 390, điều hướng và bộ lọc chiếm phần lớn chiều cao, hàng đầu chỉ bắt đầu gần đáy. Nên ưu tiên thu gọn bộ lọc sau khi chọn nếu số phân hệ tiếp tục tăng. |
| Cộng đồng → Đang theo dõi | Khi đã đăng nhập mà chưa có bài từ người đang theo dõi, hiển thị lý do và lối tìm người, xem nhóm, khám phá địa điểm. Khi có bài, tác giả, địa điểm và phạm vi nằm trước nội dung. | [Trạng thái trước](before/following-1440.png) · [Trống có hướng đi](community/empty-desktop-dark.png) · [Đã theo dõi](community/following-phone-dark.png). [TM-012](community/results.json) thử theo dõi, tải lại, chuyển tab ba lượt, bỏ theo dõi và về trạng thái trống. Đây là ca cục bộ, chưa xác định được dữ liệu của tài khoản trong ảnh báo lỗi. |

### Ảnh đối chiếu theo cùng kích thước

Bản đầu là `b86dbe94`. Ba màn thành viên dùng cùng kịch bản tạo dữ liệu, cùng vai trò, cùng máy Edge và khung hình, trong hai lượt riêng nên giờ hiển thị có thể khác. Khám phá giữ giá trị khởi tạo thứ tự gợi ý. Admin là tuyến mới. Hình đầu ghi trạng thái không tìm thấy trang từ phiên đăng nhập thử trên bản gốc. Hình sau dùng nhân viên đã xác thực. Trưởng chuyến không có quyền nhân viên vẫn bị chặn. Các hình này phục vụ đối chiếu công việc, chưa đo thời gian hoàn thành của người mới.

| Màn | 390 × 844 | 1440 × 900 | Việc dễ thực hiện hơn |
|---|---|---|---|
| Khám phá | [Trước](doi-chieu/warm-before-390.png) · [Sau](doi-chieu/warm-after-390.png) | [Trước](doi-chieu/warm-before-1440.png) · [Sau](doi-chieu/warm-after-1440.png) | Giữ điểm đến đầu lưới, giảm chữ lặp trên thanh dưới và tránh thẻ đè nhau khi đổi khổ. |
| Lịch trình | [Trước](doi-chieu/planner-before-390.png) · [Sau](doi-chieu/planner-after-390.png) | [Trước](doi-chieu/planner-before-1440.png) · [Sau](doi-chieu/planner-after-1440.png) | Xem được hoạt động tiếp theo ngay dưới ngày và biết chỗ còn thiếu ghim. |
| Hôm nay | [Trước](doi-chieu/today-before-390.png) · [Sau](doi-chieu/today-after-390.png) | [Trước](doi-chieu/today-before-1440.png) · [Sau](doi-chieu/today-after-1440.png) | Phân biệt hành động ghi riêng và sửa lịch nhóm. [Đối chứng 10 lần tải lại](before/today-refresh.png) cho thấy tác động của hàng trùng rõ hơn ảnh lúc vừa mở. |
| Hàng đợi | [Trước](doi-chieu/admin-before-390.png) · [Sau](doi-chieu/admin-after-390.png) | [Trước](doi-chieu/admin-before-1440.png) · [Sau](doi-chieu/admin-after-1440.png) | Tìm được vụ quá hạn, lọc phạm vi và quay về danh sách đang xử lý. |

## Nội dung và điều hướng trong Khám phá

- [Kho biên tập](discovery/routes.json) có 34 ý tưởng riêng biệt, 9 nơi và 10 chủ đề. Chỉ 6 ý tưởng có trường ảnh riêng. [Cà phê](discovery/routes-coffee-both.png) và [lịch từ ý tưởng](discovery/routes-calendar-tung.png) minh họa cách giữ đúng ngữ cảnh. Khi chưa có ghim, giữ ý tưởng để người dùng xem lại trước khi xếp tuyến.
- [Kho thử đầy](discovery/supply.json) có 237 ứng viên đủ điều kiện và 15 tác giả thử. Lượt đầu có 20 mục thuộc 8 chủ đề, 17 nơi và 3 loại nguồn. Ba lượt sau ghi 20 ID mới mỗi lượt nhưng chỉ còn 2 loại nguồn mỗi lượt. Chỉ số mới theo ID không chứng minh mọi ảnh đều mới. Cần kiểm kho đủ quyền còn lại trước khi kết luận đạt mục tiêu ba loại cho mọi lượt.
- [Gợi ý chung](discovery/explore-general.png) và [gợi ý theo sở thích](discovery/explore-personal.png) giải thích lý do khác nhau. [TM-030](discovery/explore.json) kiểm thay đổi giữa các tab, hoàn tác và cách ly tài khoản. [TM-032/033](discovery/catalog.json) kiểm kết quả trống, bài mỏng, bài riêng và nguồn bị rút. Trường hợp không tải được sở thích có [cảnh báo ngay tại chỗ](reliability/choices-error.png).
- [Kịch bản A](../../../src/scripts/tm94/journey.mjs) theo cùng một chuyến qua ba tài khoản thử. Sau khi lưu thêm hai điểm và tải lại còn ba điểm. Hủy bước tạo không sinh chuyến. Hai lần gửi do mất phản hồi tạo đúng một chuyến. Hai phiếu cùng chọn Hạ Long, chốt sớm hơn một ngày chuyển cả ba điểm. Bạn đồng hành thấy 125.000 VND chi chung nhưng không thấy ba kỷ niệm riêng. Người ngoài thấy cẩm nang đủ bốn điều kiện trên Khám phá, vẫn nhận 404 khi mở chuyến. Đây là kiểm kết hợp giao diện và API, tác vụ lập chỉ mục được gọi tường minh trong môi trường thử.
- Ảnh dọc và ngang trong [Cộng đồng](community/photos.json) dùng khung vừa ảnh. Với ảnh dọc 540 × 960, ảnh và tiêu đề có cùng chiều rộng 324 px. Sau khi cuộn 1.815 px, mở ảnh rồi Back hoặc Esc, sai lệch vị trí là 0 px và focus về liên kết ban đầu. [Nguồn và quyền ảnh](community/photos.md).

## Kiểu chữ, màu và các lớp giao diện

[Thứ tự nạp](../../../src/apps/web/src/main.tsx) quyết định giá trị cuối cùng. [Bộ giá trị gốc](../../../src/packages/design-tokens/tokens.web.css) và [vai trò dùng chung](../../../src/apps/web/src/design-system.css) được điều chỉnh ở [lịch trình](../../../src/apps/web/src/journey-system.css), [bảng tin](../../../src/apps/web/src/social-layout.css), [bảng màu và thanh trên](../../../src/apps/web/src/discovery.css), rồi [chế độ màn hẹp](../../../src/apps/web/src/iphone.css). Khi sửa màu cần kiểm cả hộp thoại được gắn ngoài phần thân trang.

| Thành phần | Quy ước thực tế |
|---|---|
| Chữ | `-apple-system`, `BlinkMacSystemFont`, Segoe UI, `system-ui`, `sans-serif`. AfterglowSans dành cho chữ TripMate. Các mức `--tm-weight-*` là 400, 500, 600 và 700. Một số màn dùng 605, 660 hoặc 710, hình dạng thực tế tùy font máy. |
| Cỡ và dòng | Bảng tin đặt `--tm-type-body` 1 rem, dòng 1,5 và `--tm-type-meta` 0,8125 rem, dòng xấp xỉ 18 px. Tab desktop 15/22 px. `--journey-title` từ 1,35 đến 1,8 rem theo chiều rộng, nên có tiêu đề nhỏ hơn mốc thử 26 px ở desktop. Cỡ thân mặc định 0,9375 rem ở nơi chưa ghi đè. |
| Khoảng và bo | `--tm-space-xs…xxxl` tương ứng 4, 8, 12, 16, 24, 32, 40 px khi gốc 16 px. `--journey-gutter` 16–28 px. `--tm-page-gutter` có thể giảm xuống 12 px. Các mức bo 8, 12, 16, 20 px, mép trên của bảng trượt 24 px. |
| Khối và lớp | Bài viết bỏ bóng và khung lồng. `--tm-lens` dành cho phần nổi, `--journey-float` cho thông báo. Thanh trên có z-index 20, báo lưu 30. Hộp thoại dùng `showModal()` và lớp trên cùng của trình duyệt. Các số z-index chỉ so sánh được trong cùng ngữ cảnh xếp lớp. |
| Biểu tượng và chạm | Lucide dùng nét 1,85 ở nhiều nút. Các biểu tượng thanh dưới rộng 23 px, vùng chọn cao tối thiểu 44 px. Có cả biểu tượng riêng của TripMate. Tab hiện hành có gạch dưới và `aria-current`. Nút Tạo đứng riêng, còn Hôm nay, Đã lưu, thông báo và tin nhắn ở thanh trên. |

### Đối chiếu sáng và tối

| Ví dụ | Sáng | Tối |
|---|---|---|
| Cùng bài chữ 390 px | [Mở ảnh](shell/text-light-390.png) | [Mở ảnh](shell/text-dark-390.png) |
| Cùng bài chữ 1440 px | [Mở ảnh](shell/text-light-1440.png) | [Mở ảnh](shell/text-dark-1440.png) |
| Vùng đọc 720 CSS px, tỷ lệ 2 | [Mở ảnh](shell/text-light-720.png) | [Mở ảnh](shell/text-dark-720.png) |

[TM-002/005](shell/results.json) đo 16/24 px ở bốn đoạn cho từng khổ và chế độ, không tràn ở các mẫu này. Mỗi lần tải theo Sáng, Tối và Theo hệ thống có 32 mẫu nền liên tiếp cùng màu. Ảnh cho thấy dấu tiếng Việt ở đầu và cuối dòng còn đủ chỗ.

Tỷ lệ dưới đây tính từ độ chói tương đối của hai màu sRGB đặc trong `discovery.css`, theo công thức `(L sáng + 0,05) / (L tối + 0,05)`. Nền sáng là `#FFFFFF`, nền tối là `#121719`. Mốc của dự án là 4,5 cho chữ thường và 3 cho chữ lớn hoặc dấu hiệu tương tác cần phân biệt.

| Vai trò | Sáng | Tối |
|---|---|---|
| `--tm-ink-primary` | #182329 · 16,02 | #F5F7F7 · 16,80 |
| `--tm-ink-secondary` | #53616A · 6,39 | #B7C3C8 · 10,03 |
| `--tm-ink-muted` | #596972 · 5,69 | #A8B6BD · 8,68 |
| `--tm-accent-ink` | #A83813 · 6,48 | #FFA380 · 9,29 |
| Chữ trên nút `--tm-on-accent` / `--tm-accent` | #FFFFFF trên #B63D14 · 5,73 | #241007 trên #FF9A72 · 8,78 |
| `--tm-line` | #DBE2E5 · 1,31 | #344146 · 1,71 |

Đường phân cách có tương phản thấp, chỉ nên dùng để phân nhóm. Cần nhãn, vòng focus hoặc dấu chọn nếu đường đó mang thông tin. Các tỷ lệ này không bao gồm chữ đè ảnh, lớp trong mờ, trạng thái vô hiệu và mọi màu cục bộ.

## Điều khiển, focus và chuyển động

[Thanh điều hướng](../../../src/apps/web/src/components/tripmate/AdaptiveShell.tsx) mở menu Tạo vào liên kết đầu tiên. Phím mũi tên, Home và End chuyển lựa chọn. Esc hoặc chạm bên ngoài đóng, trả focus về nút gọi. Khi đóng, `inert` ngăn bấm nhầm liên kết còn đang biến mất. Tab theo thứ tự tài liệu. [Menu ở 390 trước](shell/before-create-390.png) có mép phải x = 380 trong vùng hữu dụng 375 px. [Sau](shell/create-390.png) mép phải x = 363, còn 12 px. Cả bốn hàng cao 52 px. Ở [khung thấp](shell/short.png), bộ thử kiểm tâm từng liên kết vẫn nhận thao tác.

[TM-001, 003, 006, 007](shell/results.json) đo năm biểu tượng desktop với chuột và Tab, bốn liên kết Tạo trên năm trang, kiểm xoay ngang, khung 390 × 286, phóng tỷ lệ 2, và bấm đúp cách 25 ms. Khoảng còn lại khi cuộn đến liên kết cuối ở bốn khổ hẹp thấp nhất 52 px. Màn hẹp dùng `env(safe-area-inset-*)` và vùng nhìn thấy thực tế. Không thể suy ra độ an toàn với mọi bàn phím chỉ từ khung được thu nhỏ.

[Điều khiển chung](../../../src/apps/web/src/components/tripmate/Controls.tsx) mở hộp thoại vào nút hủy, phần tử được chỉ định hoặc tiêu đề. Khi đóng, mã thử trả focus về phần tử cũ. Với hàng vừa bị gỡ cần kiểm thêm điểm đến gần nhất. Mặc định vòng `:focus-visible` ở phần thân và hộp thoại dày 3 px, cách mép 2 px. Thanh tab và bộ lọc chi phí đưa vòng vào trong. [Ảnh focus](shell/tab.png) · [Kiểm bàn phím](shell/keyboard.json) ghi một thông báo và một hộp “Thêm vào chuyến đi” ở mỗi khổ 390 và 1440, focus được phục hồi.

| Tương tác | Giá trị trong mã | Điều đã quan sát |
|---|---|---|
| Nút và lưu | `--tm-motion-fast` 140 ms. Báo lưu và xác nhận ghé dùng độ mờ 160 ms, lỗi 150 ms. Riêng phản hồi nhấn ảnh là 75 ms rồi trở về trong 200 ms. | [Ghi hình hoàn tác](motion/undo.webm) ở 390 × 844. [Thử mất phản hồi](discovery/library.json) ghi một lần và đọc kiểm tra một lần. Không tự đảo trạng thái chỉ vì mất xác nhận. |
| Menu Tạo | [interaction.css](../../../src/apps/web/src/interaction.css) dùng tỷ lệ 0,97 → 1. Vào 190 ms với `cubic-bezier(.2,0,0,1)`, ra 155 ms với `cubic-bezier(.4,0,1,1)`. | Mẫu `requestAnimationFrame` TM-003 từ 9.800 đến 9.994 ms cho độ hiện 0 → 1, từ 10.056 đến 10.216 ms cho giai đoạn ngừng nhận thao tác đến ẩn. Khoảng quan sát 194 và 160 ms, có sai số theo khung hình. |
| Ảnh, bảng trượt, đổi tab | Giá trị chung cho bảng 220 ms, bảng trượt có token 280 ms. Khi có thuộc tính `data-arrival`, độ hiện màn mới đổi trong 175 ms, tiêu đề dịch ngắn trong 290 ms, biểu tượng tab dưới 180 ms. Hộp thường đóng trong 130 ms, trình soạn 190 ms. | [Tạo, mở ảnh và chuyển sang Khám phá](motion/create-photo.webm) ở 1280 × 720. Ca ảnh còn kiểm cả vị trí và focus khi quay lại. Nhiều lớp CSS đặt thời gian khác nhau cho ảnh, chưa đo từng lớp trên từng trình duyệt. |
| Chọn ghim | [TravelMap](../../../src/apps/web/src/features/TravelMap.tsx) nội suy camera 210 ms, hủy khung cũ khi đổi đích và nhảy thẳng nếu quãng dịch quá xa. Mốc này dài hơn khoảng thử 160–200 ms. | [Bản đồ mất nền, thử lại và phóng to](motion/map-retry.webm). [TM-037](discovery/map.json) kiểm chuyển ghim, cụm điểm, lọc vùng, Back và bấm được khi tăng chữ. |
| Giảm chuyển động | Khi `prefers-reduced-motion: reduce`, menu bỏ phóng, hộp thoại đóng trực tiếp và camera đến đích ngay. | Trong 36 mẫu menu tồn tại, độ hiện đã là 1 ngay mẫu đầu và không có mẫu trung gian. Mở rồi bấm đúp không để lại menu thứ hai. Kết quả này giới hạn ở Tạo. |

Ba đoạn phim được tạo từ [kịch bản video](../../../src/scripts/tm94/video.mjs). Chúng lưu trình tự thao tác và kết quả hiển thị. Chỉ hàng Tạo ở bảng trên có phép đo thời gian từ khung hình của lần thử. Không suy tốc độ dựng hình, độ trễ đầu vào hay mức tiêu thụ pin từ thời lượng clip.

## Phản hồi cần giữ khi thay giao diện

Tên tiếng Anh đối chiếu [từ điển](../../../src/apps/web/src/lib/english.ts). Mỗi dòng nêu tác nhân, mức ưu tiên và cách tiếp tục. `status` thông báo nhẹ, `alert` dành cho lỗi cần chú ý, `dialog` yêu cầu quyết định. Trạng thái gắn với dữ liệu giữ đến khi người dùng thao tác hoặc dữ liệu thay đổi, trừ khi ghi thời hạn riêng. Nếu không ghi chuyển focus, thành phần không chủ động lấy focus.

| Nơi dùng và tác nhân | Tiếng Việt / English | Thời gian, quyền điều khiển và bằng chứng |
|---|---|---|
| Thanh trên, rê hoặc Tab | Tạo / Create | Gợi ý sau 320 ms khi rê, ngay khi Tab. Mất hover hoặc focus thì ẩn. Nút giữ tên truy cập, tránh đọc hai lần. [Rê](shell/hover.png) · [Tab](shell/tab.png). |
| [SaveButton](../../../src/apps/web/src/components/tripmate/SaveButton.tsx), đọc hoặc đang ghi | Đang tải… / Loading… · Lưu địa điểm / Save place · Bỏ lưu địa điểm / Unsave place | `aria-busy` và `aria-disabled` khóa yêu cầu trùng. Chỉ đặt `aria-pressed` khi biết trạng thái. Mất xác nhận thì “Kiểm tra lại” / “Check again” đọc lại và đưa focus về nút. [TM-043](discovery/library.json). |
| [SavedNotice](../../../src/apps/web/src/components/tripmate/SavedNotice.tsx), ghi thành công | Đã lưu vào thư viện / Saved to your library | `status` tối đa 4,5 giây mỗi lượt đếm, ngừng đếm khi rê chuột hoặc focus. Liên kết mở Đã lưu. Không hiện tên hay ảnh riêng, không chồng lên hộp thoại đang mở. [Ảnh](shell/saved-390.png). |
| [Thư viện](../../../src/apps/web/src/features/Library.tsx), bỏ lưu | Đã bỏ lưu · Hoàn tác / Removed from saved · Undo | `status` có nút ghi ngược, khóa khi chờ. Khả năng hoàn tác phụ thuộc thao tác gần nhất và phiên bản. [Ảnh](discovery/library-undo.png). |
| Xóa bộ sưu tập | Xóa bộ sưu tập? / Delete collection? · Xóa bộ, giữ các mục / Delete collection, keep items | `dialog` vào tiêu đề, Hủy đứng trước hành động xóa. Đang ghi thì khóa nút. Mục chuyển về Chưa phân loại. Kiểm hủy, xung đột 409 và xử lý 101 mục qua hai lô. [Ảnh](discovery/collections-delete.png) · [Số liệu](discovery/collections.json). |
| Khám phá không tải được sở thích | Chưa tải được tùy chọn của bạn / Couldn’t load your preferences | `alert` tại vùng kết quả, giữ cụm tìm. Thử lại hoặc Chỉ xem địa điểm đều kiểm lại quyền trước khi hiện nội dung. [Lỗi](reliability/choices-error.png) · [Đang chờ](reliability/choices-pending.png) · [Phục hồi](reliability/choices-restored.png). |
| Đang theo dõi trống | Chưa có bài viết từ người bạn theo dõi. / No posts from people you follow yet. | Nội dung thường với hành động “Tìm bạn đường” / “Find fellow travelers”. [Ảnh](community/empty-desktop-dark.png). |
| [Thông báo](../../../src/apps/web/src/features/Notifications.tsx), lọc hoặc đọc hết | Chưa có thông báo trong nhóm này. / No notifications in this group yet. · Bạn đã đọc hết thông báo. / You're all caught up. | Chỉ báo trống khi tải xong và hết trang. Đọc thành công có `status` riêng. [Lọc](account/alerts-filter-empty.png) · [Đã đọc](account/alerts-read.png). |
| Hôm nay, mất kết nối hoặc tải một phần thất bại | Mất kết nối / Connection lost · Lịch đã tải gần nhất. Tải lại trước khi thay đổi. / Last available schedule. Reload before making changes. | Mất kết nối thì ẩn nội dung chuyến. Riêng lỗi máy chủ khi tải lại lịch và còn đủ quyền, `status` cho xem bản chữ trong bộ nhớ. Mốc 19:00 chỉ đổi sang 19:07 khi tải thành công. Lỗi 403 làm mất bản cũ. [Ảnh](today/now-last.png). |
| Hôm nay, đến nơi hoặc kết thúc | Đã đến / Arrived · Hủy đã đến / Undo arrival · Hoàn tất / Complete | Nút liên kết chú thích phạm vi bằng `aria-describedby`. Đã đến chỉ mình thấy đến hết ngày theo múi giờ chuyến. Hoàn tất tạo kỷ niệm riêng, có `status` kèm Hoàn tác. [Đã đến](today/now-arrived.png) · [Bỏ qua](today/now-skipped.png). |
| Chủ chuyến sửa giờ | Giờ cũ / Previously · Giờ mới / New time | [SlotChange](../../../src/apps/web/src/features/SlotChange.tsx) hiện 08:15 → 09:15 và cung cấp hai nhãn riêng cho công cụ đọc. [Thông báo](today/now-notice.png) mở [đúng hàng](today/now-linked.png). |
| Tạo chuyến bị mất phản hồi | Chưa nhận được xác nhận tạo chuyến / Trip creation not yet confirmed | `alert` giữ bước phục hồi khi tải lại. “Tiếp tục tạo chuyến” / “Continue creating trip” dùng lại mã thao tác. [Ảnh](trips/create-lost.png) · [Kết quả](trips/create.json). |
| Chi phí đang sửa bị xung đột | Dùng phiên bản mới / Use latest version | Khi có phiên bản mới trong lỗi 409, để người dùng chọn trước lần ghi tiếp theo. Mất biên nhận có [đường thử lại riêng](finance/quick-lost.png). [Mã xử lý](../../../src/apps/web/src/features/Expenses.tsx). |
| Phiên hết hoặc nội dung bị gỡ | Đăng nhập / Sign in · Nội dung này hiện không khả dụng. / This content is unavailable. | `Message` hiện lỗi tại chỗ, 401 có liên kết đăng nhập. Không dùng nút thử lại để vượt quyền. [Nội dung bị thu hồi](discovery/catalog-withdrawn.png) · [Tin nhắn sau khi gỡ quyền](account/inbox-revoked.png). |

## Kiểm lại và giới hạn

Chạy từng bộ trong `src` với `pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite shell`, thay `shell` bằng tên bộ cần kiểm. Kết quả tại `.local/tm94/<tên bộ>/results.json`. Dùng dữ liệu và tài khoản giả lập. Không đưa phiên đăng nhập, cookie hoặc phản hồi nguyên bản của tài khoản vào hồ sơ.

- Với `keyboard` và [speech](../../../src/scripts/tm94/speech.mjs), đối chiếu đường đi bằng phím và cây trợ năng. Lần chạy lại ở 390 và 1440 thu được một câu “Đã lưu vào thư viện” và một tên hộp “Thêm vào chuyến đi” cho mỗi khổ. Trình đọc thử dùng giọng Microsoft An. Việc tổng hợp lời đọc từ cây trợ năng chưa chứng minh trải nghiệm thực tế với VoiceOver, TalkBack hay NVDA.
- Với [matrix](../../../src/scripts/tm94/matrix.mjs), kiểm Khám phá, Lịch trình, Hôm nay và Đang theo dõi trên Edge, WebKit và Firefox ở 320 × 700, 375 × 812, 390 × 844, 430 × 932, 768 × 1024, 1024 × 768, 1280 × 720, 1440 × 900, 1528 × 643 và 1920 × 1080. Lần đầu ghi 120 tổ hợp với độ tràn ngang bằng 0 nhưng WebKit báo vòng lặp khi thẻ Khám phá đổi chiều cao. Đã gom đo thẻ và dời cập nhật hàng sang khung hình kế tiếp. [Chạy lại](matrix/results.json) qua 120/120, không lỗi trang, mỗi lưới có 20 thẻ không chồng lên nhau. Kiểm cả [Tạo trên Firefox](matrix/firefox-following-390.png), [lịch ở 320](matrix/edge-planner-320.png), [Hôm nay](matrix/webkit-today-390.png) và [lưới](matrix/webkit-explore-1440.png).
- [Pixel Android 15 giả lập](matrix/pixel.json) với Chrome 124 ở 1080 × 2400 đã thử [gõ kayak](matrix/pixel-android-query.png), [mở album](matrix/pixel-android-album.png) và [quay lại](matrix/pixel-android-return.png). Vị trí 394,34 px và focus được giữ. WebKit trên Windows và Android giả lập chưa xác nhận hành vi Safari iOS hay Chrome trên máy thật.
- Với `video`, `map`, `photos` và `shell`, chú ý nút cuối danh sách, điểm nhận focus khi đóng lớp nổi, vòng focus trong vùng cuộn và vị trí sau Back. [Báo lưu ở 390](shell/saved-390.png) nằm trên một phần hàng Mục lục trong thời gian ngắn. Cần kiểm khả năng chạm ngay sau lưu nếu thay đổi chiều cao hàng hoặc bàn phím.
- Với `reliability` và `quick`, kiểm [ngày dân sự theo múi giờ](../../../src/apps/web/src/features/DepartureDates.tsx), [ngày cụ thể cạnh lựa chọn nhanh](reliability/dates-390.png), [dấu thập phân và tách nhóm theo ngôn ngữ](../../../src/apps/web/src/features/expenseMoney.ts), [số tiền nhập](finance/quick-amount.png) và [ngoại tệ](finance/quick-usd.png).
- Với `now`, `departure` và `journey`, kiểm thông báo riêng trước thao tác, mất quyền khi đang xem, lịch ngày tiếp theo, chỉ đường [thủ công](today/departure-manual.png) và [bản tin mô phỏng](today/departure-source.png). Bản tin chỉ dùng trong môi trường thử, còn địa điểm trú mưa dựa trên danh mục có tọa độ.
- Chưa có số liệu người mới nhận đúng từng biểu tượng, tỷ lệ chạm nhầm, kiểm mọi nhãn dài tiếng Anh, hoặc đối chiếu toàn bộ biến thể ở thiết bị thật. Bảng phản hồi ở trên tập trung vào các đường đi đã có mã hoặc bằng chứng riêng, chưa bao phủ mọi trạng thái của cả 94 mục và 10 phân hệ.
