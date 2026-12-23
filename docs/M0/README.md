# TripMate · Quyết định M0

**Cập nhật 23/12/2026** · Chủ sản phẩm đã cho phép M1–M5 trên web thử nghiệm tách biệt, cập nhật hướng thiết kế và chốt hai quyết định về quỹ và đối soát. [Bản thử và kết quả M5](evidence/m5/README.md) · [Hướng dẫn bàn giao](evidence/m5/ban-giao.md) · [TRACE duy nhất](TRACE.csv). Các đề nghị và số liệu bên dưới thuộc hồ sơ gốc.

**AWAITING PRODUCT APPROVAL tại M0** · 21/12/2026 · `main` · `4149b3fd048b9a564e34c9cce517de2613d74363`

[Thử 5 mẫu giao diện](duyet.html) · [57 ảnh trước nâng cấp](evidence/index.html) · [Bảng truy vết sống](TRACE.csv) · [Kiến trúc, QA và cách lặp lại](ky-thuat.md)

## 1. Mục tiêu và điều phải giữ

Từ một điểm hấp dẫn, người dùng lưu hoặc rủ bạn, chốt ngày và tiền, xếp một lịch đi được, đi cùng nhau, đối soát, lưu kỷ niệm, chọn phần chia sẻ rồi cho người khác dùng lại. Thước đo đầu tiên là người mới tìm được một nơi đáng lưu và nhóm có thể biến nó thành hoạt động có giờ, người và chi phí đúng quyền. Khi đi, người dùng cần biết việc tiếp theo ngay trên điện thoại.

Giữ React, Hono, Firebase, Supabase, URL cũ, dữ liệu và quyền có hiệu lực. Giữ gốc đã xác minh vào Cộng đồng, tìm không dấu, cuối tuần theo múi giờ, lịch sử giờ cũ, ghi riêng theo tài khoản, lời mời tách khỏi chat, kiểm tra phiên bản và biên nhận khi thử lại. Khi có chuyến, cho biết bước tiếp theo tại Cộng đồng và dẫn tới Hôm nay. Giữ khả năng gõ tay khi dữ liệu thiếu. Không coi một lần có lịch là đã đến.

**Đề nghị duyệt trọn gói web M1–M5**. Làm desktop trước rồi tablet và điện thoại trong cùng Goal, mở rộng so với giao desktop V5. Ưu tiên xử lý trùng lịch, giới hạn chia sẻ, quyền tài chính và mất lựa chọn trước các tính năng xã hội mới. M0 chỉ ghi tài liệu, mã đo độc lập và minh họa trong thư mục này. Không có thay đổi sản phẩm, dependency, cấu hình dùng chung, dữ liệu thật hay triển khai.

## 2. Hiện trạng kiểm chứng được

Đã đọc Master Goal đủ 15 mục. Bản công khai [release.json](https://heytripmate.me/release.json) trả cùng SHA trong lần kiểm tra. Chỉ đọc trang gốc và metadata công khai. Mọi thử nghiệm tài khoản và ghi dữ liệu ở máy cục bộ. Không suy từ cùng SHA rằng cấu hình, dữ liệu hoặc tốc độ production giống emulator.

Lint, typecheck, build, kiểm đồng bộ token và 145 ca tự động đều đạt. Edge chạy kịch bản 10 tài khoản và WebKit chạy luồng điện thoại mô phỏng. [Kết quả CLI](evidence/tests.txt) và [kết quả thao tác](evidence/result.json) tách riêng vì một kịch bản đo thành công vẫn có thể xác nhận lỗi sản phẩm. Đã kiểm từng T01–T26 theo mức có thể ở [TRACE](TRACE.csv). Nhiều ca mới kiểm được một đoạn. T16, T20, T24–26 thiếu luồng đầy đủ. Chưa khẳng định mọi mục PARTIAL của các phiên cũ đã được sửa.

### Những việc làm ngay khi duyệt

| Mức và ID | Cách lặp, kết quả | Hệ quả và phương án |
|---|---|---|
| P1 · A10/T10 | Tạo Đà Lạt 26–27/12. Thêm hai mục 60 phút lúc [08:00 và 08:15](evidence/draft.png). Cả hai lưu được, [tải lại](evidence/planner.png) không báo chồng. Gợi ý vẫn có 08:00. | Nhóm có thể bỏ lỡ hoạt động. Planner và DayRail so giờ bắt đầu bằng nhau. Dùng chung hàm xét khoảng thời gian khi nhập, lưu, tải và đồng bộ. Báo chồng 45 phút, 09:00 nếu không cần di chuyển, 09:15 nếu cần 15 phút. Nếu chưa biết, ghi rõ. Cho giữ có chủ đích và ghi nhận cảnh báo. |
| P1 · X01/T19 | Có một chuyến đang đi. Từ Hôm nay chọn [Đà Lạt](evidence/today-new.png), tải lại. Lựa chọn trở về chuyến đang đi. | Dễ xem nhầm lịch khi có nhiều chuyến. Lưu lựa chọn theo UID, ưu tiên lựa chọn còn quyền, báo khi phải chuyển do hết quyền. Trong lúc chờ, chọn lại ở đầu trang. |
| P1 · X02/A05 | Đọc luồng chủ chuyến xuất cẩm nang có tổng VND chung. [API](../../src/services/api/src/trip-sharing.ts) tự suy dải và [màn xem trước](../../src/apps/web/src/features/TripMemories.tsx) thông báo sẽ chia sẻ. Thiếu lựa chọn tắt riêng. | Rủi ro công khai dải chi nhóm ngoài ý muốn. Không thấy bằng chứng lộ khoản riêng. Mặc định loại chi phí ở server, chỉ thêm nếu chủ bật và xác nhận. Cho bỏ tên hoạt động nhạy cảm, xem đúng bản dẫn xuất. Không tự sửa bản đã đăng. |
| P1 · X06/F06 | So quyền sửa lịch với [quyền ghi ngân sách, sửa khoản và tất toán](../../src/services/api/src/expenses.ts). EDITOR có quyền tài chính rộng. Một lệnh hợp lệ đã cập nhật số dư. | Chính sách cần duyệt. Phân quyền tài chính riêng và chuyển sang người trả báo đã chuyển, người nhận xác nhận hoặc tranh chấp. Giữ lịch sử cũ. Không tự cấp năng lực tài chính mới. |
| P2 · A02–03 | Trì hoãn Story 2 giây. [Đang tải](evidence/loading.png) → [đã tải](evidence/loaded.png), ô soạn lên 16,56 px. Một lần dịch có điểm 0,113. Ba hộp tab cao 44 px có khoảng ngang 0 px ở 1528. | Dễ bấm hụt. Giữ lưới Story và ô soạn cố định theo breakpoint, giữ chỗ media bằng tỉ lệ, thêm khoảng tab, giảm cột phụ. Kiểm cả ảnh dọc, scroll và Back. |
| P2 · X04/A07 | Mở thẳng [Khám phá](evidence/release-explore.png) trên bản build khách. CLS 0,334 cả lạnh và ấm. [Trace](evidence/lab-2.json) cho thấy ô tìm từ y=16 sang 81,59, vùng kết quả đổi vị trí sau đó. | Mất điểm bấm. Giữ cột bản đồ và dòng tiêu đề ngay từ khung đầu, dành chỗ cẩm nang, chuyển sang danh sách khi lỗi. Cần đo lại để tách nguyên nhân bản đồ và nội dung trễ. |
| P2 · A06/S02 | [Tìm ba cách viết Đà Lạt](evidence/explore.png) đều thấy hồ. Mở Bộ lọc → [Ẩm thực](evidence/food.png) rỗng → [Tất cả](evidence/unfiltered.png) thấy lại hồ. | 9 điểm, 8 nơi, 0 mục ăn uống trong danh mục. Fixture có cẩm nang liên quan. Giữ kết quả đúng điều kiện, giải thích độ phủ, cho xóa từng lọc, nhập tay và báo thiếu ghim. |
| P2 · A09/T09 | Chi tiết hồ → Thêm vào chuyến → 28/12. [Ngày cũ](evidence/bad-date.png) xuất hiện cả khi nhập mới. Đổi về 26 lưu được. [Editor lịch](evidence/outside.png) dùng câu khác. | Khó biết sửa gì. Dùng “28/12 nằm ngoài chuyến 26–27/12. Chọn ngày khác hoặc lưu vào Ý tưởng.” Giữ địa điểm và phân biệt lịch thực sự bị đổi. |
| P2 · A12/T14 | Ô tiền chấp nhận gõ âm nhưng chặn gửi. Trống báo “Please fill in this field.” API từ chối −1, 0, null với 422. [125.000 ₫](evidence/private.png) còn sau reload. | Giữ kiểm tra máy chủ. Thêm thông báo tiếng Việt/Anh sát trường, đọc được bằng trình đọc màn hình. Chặn nhập mơ hồ, không tự nhân sai số. |
| P2 · A14–15 | [Thông báo 390](evidence/notifications-390.png) bị khuất loại cuối trong thanh ngang. [Điện thoại](evidence/community-390.png) có cả cụm đầu và dock. | Thu nhóm thao tác phụ, báo số bộ lọc đang bật, menu chọn loại, ưu tiên một tay và giữ lối vào Hôm nay. Kiểm nhãn icon trước khi bỏ chữ. |

**Khác biệt với nhận xét cũ.** A01 có nhiều tác giả trên fixture và có trạng thái Theo dõi riêng. Không đủ căn cứ suy diễn dữ liệu thật. A04 hiện đúng ba lối tắt và Story riêng, Escape trả focus về Tạo trên desktop. A05 bài có public/followers/private, bài nhóm gắn groupId. Cẩm nang có members/public và tính đủ điều kiện Khám phá độc lập. Story hiện theo thành viên và 24 giờ, cần thêm chọn đối tượng và kiểm hết hạn media. A08/A11 giữ [đúng cuối tuần](evidence/weekend.png), [đổi 08:15 → 09:15](evidence/edited.png), còn 5 ngày và hai mục trên Hôm nay. A13 nhóm bảng tin đang dùng ngữ cảnh hội thoại nhóm. Thành viên chuyến được quản lý riêng. Chênh số lượng chưa phải lỗi. A16 còn thiếu kiểm thật nhà cung cấp, thiết bị vật lý, tải lớn, offline và thu hồi giữa thao tác.

### Đối chiếu các chuẩn cũ

- HEAD đã sửa sau [báo cáo 14 điểm](../refinement/2026-12-21-recovery/README.md) so với `f010a36`. Giữ nguyên thư mục `docs/refinement/2026-12-21-audit` vốn chưa được Git theo dõi. Đã đối chiếu TM-01…14 với thay đổi, test và bằng chứng. Dùng OLD-TM01…39 cho [audit Beta 2 trước đó](../audits/tripmate-beta2-independent-ux-audit/index.html) để tránh nhập nhầm hai dãy mã. Các nhận xét chưa lặp đủ vẫn mở.
- Không tìm thấy đúng ZIP 371 ảnh hay Markdown V5 trong vùng dự án và thư mục người dùng đã tìm. Tìm thấy bộ phụ V6 Afterglow Refined, mô phỏng cho nền Flutter cũ. Đã đối chiếu manifest, thư mục mockups, tài sản, đặc tả, Motion System và phụ lục V5 với sổ V5/V6. Có 129 HTML khớp ID desktop/toàn trang và 3 bổ sung. Sổ V5 gồm 121 desktop (117 PARTIAL, 4 NOT TESTED thuộc nhận diện ảnh), 8 toàn trang PARTIAL, 121 iOS và 121 Android tham khảo. [371 dòng đối chiếu](frames.csv) không xác nhận có đủ ảnh gốc. Chưa thể so pixel, FRAME-HANDOFF, REFERENCE-DECISIONS, DESIGN-REVIEW-V5 hoặc token nguyên bản. Không lấy nhãn VERIFIED của Flutter làm bằng chứng React.
- [165 ca Web V1](legacy.csv) và sổ ảnh dùng để tra nguồn. G01–16 và KI01–18 trong TRACE giữ các điều kiện cũ cần xét lại, kể cả offline, quyền realtime, phục hồi và công cụ. TRACE là bảng công việc duy nhất. Chưa chạy lại toàn bộ ca cũ. Nguồn thiết kế V5 gốc, nếu bổ sung, sẽ dùng để so hình trước khi chốt thẩm mỹ.

## 3. Lộ trình xin duyệt

Mức P của tính năng thể hiện giá trị, tách khỏi mức lỗi. Độ khó V = vừa, C = cao, RC = rất cao. Chi phí nêu theo tài nguyên tăng thêm, chưa dự toán tiền vì thiếu tải và đơn giá kiểm chứng.

| Nhóm | Quyết định và đầu ra | Phụ thuộc, rủi ro | Mốc · khó · chi phí |
|---|---|---|---|
| D01–03, S01, R01 | Giữ lối vào và nội dung cũ. Sửa khung, nháp, nguồn, bình luận, Story, kiểm duyệt. Thêm ý định Khoảnh khắc, Hỏi đáp, Lịch trình, Đánh giá, giảm lặp tác giả sau lọc quyền. | Ánh xạ bản cũ, phân trang ổn định, kiểm số đếm sau block. | M1→3 · C · lượt đọc và media cao |
| S02 | Giữ tìm kiếm, bản đồ, bộ sưu tập. Sửa đồng bộ pin, lọc, thao tác nhiều mục, hoàn tác. Duy trì checklist cẩm nang. | Nguồn có phép, ngày xác minh, quyền lưu. | M1 · C · biên tập và tile |
| S03–04 | Giữ 4 vai, chỉnh lịch, mời, chat, hồ sơ, cài đặt. Sửa stale data, link, thông báo, xuất và xóa thử. | Thu hồi, đa phiên, bản dịch, thiết bị nhỏ. | M1→2 · C · listener và đọc |
| F01 | Mở rộng sao cả chuyến, từng ngày hoặc vài điểm, ghi nguồn, kiểm lại lúc tạo. | Bản xuất bản cho phép, chống lặp, nguồn đổi quyền. | M3 · C · ghi bản sao |
| F02 | Mở rộng phiếu đề xuất thành phiên biểu quyết, hạn server và chốt một lần. | Quyền biểu quyết, hòa, tranh chấp hai tab. | M2 · C · giao dịch |
| F03 | Sửa xét khoảng ngay M1. M2 khóa bền. M4 so tuyến, cửa sổ, chặng thiếu, giờ địa phương, hoàn tác có phiên bản. | Thời lượng, DST, lịch mở và nguồn tuyến không đầy đủ. | M1→4 · RC · CPU và tuyến |
| F04 | Thêm khoảng rảnh và tổng hợp đủ ngày, tách chưa trả lời khỏi bận. | F02, không lộ ngày cá nhân và mức chi. | M2 · C · đọc theo nhóm |
| F05 | Hợp nhất Ý tưởng, nguồn, bình luận, phiếu. Ghé lại vẫn được. | ID ổn định, hỏi trước khi gộp gần giống. | M2 · C · chỉ mục và ghi |
| F06 | Giữ tổng riêng/chung. Thêm nhiều người trả, nhiều cách chia, quỹ, cọc, hoàn và đối soát hai phía. | Quyền tài chính, bất biến số nguyên, chỉnh sau tất toán. | M1→2 · RC · giao dịch và lịch sử |
| F07 | Hôm nay theo 8 giai đoạn, chọn chuyến, hành động một tay, tải trước và hàng đợi chi phí. | Quyền, hạn cache, trình duyệt, F06. | M1→4 · RC · đồng bộ |
| F08 | Nhập liên kết hỗ trợ, xác nhận nguồn, tọa độ và trùng, dự phòng gõ tay. | Giới hạn URL, không lấy nội dung cần đăng nhập. | M3 · V · tra cứu có giới hạn |
| F09 | Tạo bản nháp recap riêng, album, bản đồ, poster, Story và chuyển cẩm nang. | F14, chỉ đếm dấu ghé, kiểm lại ảnh đã gỡ. | M3 · C · xử lý ảnh |
| F10 | Mở rộng hồ sơ thành hộ chiếu, 5 trạng thái điểm, cho sửa, ẩn, xóa. | Chuẩn hóa vùng và đồng thuận hiển thị. | M3 · V · tổng hợp |
| F11 | Từ việc riêng sang phân công, nhắc hạn, đặt chỗ kín, PDF chọn trường tiếng Việt. | Xem trước đổi ngày, quyền từng vé. | M2 · C · nhắc và xuất |
| F12 | Thêm gợi ý cuối tuần có lý do và khoảng chi, chuyển thành nháp. | Nguồn giá, khoản chưa tính. Không hứa đủ tiền khi thiếu dữ liệu. | M4 · C · dữ liệu |
| F13 | Gom gợi ý trong bình luận theo người độc lập, rủ bạn có xác nhận. | Chặn, chống spam, giữ kín sở thích riêng. | M3 · C · đọc và thông báo |
| F14 | Thêm album nhóm, tiếp tục tải từng ảnh, gỡ, đồng thuận chia sẻ lại. | Quyền asset và xử lý EXIF, hạn mức. | M3 trước F09 · RC · lưu trữ và egress cao |
| F15 | Chỉ lập đề án tự nguyện, đồng thuận hai chiều, vùng gần đúng, giới hạn liên hệ, báo cáo, vận hành sự cố. | Phải duyệt riêng trước khi triển khai. | M5 · nghiên cứu · cần đội kiểm duyệt nếu mở |
| R02, R03 | Đánh giá bản nháp và phương án thủ công. Hoãn tích hợp mới và toàn bộ R03 theo đề nghị. | Không suy đoán dữ liệu. Không dùng AI tính tiền, lịch, quyền. | M4 · chưa mua dịch vụ |

**Thứ tự và ước lượng công sức.** Tính theo tuần-người kỹ thuật, gồm thiết kế, kiểm thử và sửa lỗi trên một codebase. Giả định tái dùng stack, một nhóm QA nhỏ, nguồn ảnh và dữ liệu được cấp phép sẵn, không đổi nhà cung cấp. Không quy đổi trực tiếp thành ngày lịch hoặc tốc độ thực thi của Codex.

| Cổng | Tuần-người | Chỉ qua khi |
|---|---:|---|
| M1 · V5.1 | 6–10 | S01–04 và luồng cũ ổn định, có test cảnh báo, quyền, số tiền và hồi quy A. |
| M2 · V5.2 | 8–14 | Nhóm thử chốt đúng một kết quả, đổi lịch có lịch sử và đối soát về 0. |
| M3 · V6.0 | 9–16 | Từ bài tới bản sao và từ chuyến tới recap, kiểm thu hồi và tài khoản khác. |
| M4 · V6.5 | 7–13 | Lịch khả thi, đi ngoại tuyến và nối lại không ghi trùng hay vượt quyền. |
| M5 · nghiệm thu | 3–6 | Build sạch, T01–26 và ca bổ sung có bằng chứng, rollback diễn tập, hết P0/P1 và ngoại lệ đã duyệt. |

Tổng **33–59 tuần-người**, độ bất định cao ở offline, media, tài chính và độ phủ nội dung. Chưa gồm biên tập dữ liệu diện rộng, chi phí mua nguồn, chờ quyền truy cập và hỗ trợ vận hành F15. Ước lượng lại sau M1 dựa trên luồng thực đã qua QA.

## 4. Thiết kế xin duyệt

[Thử năm mẫu tại đây](duyet.html). Thử đổi **Desktop / Mobile**, **Sáng / Tối**, **Sẵn sàng / Đang tải / Lỗi / Rỗng**, chọn ba bảng màu trên cùng nội dung. Thử nút +, Lưu địa điểm, thu bản đồ, Dời tới 09:15 và Hoàn tác. Đây là storyboard tương tác cục bộ. Một số nút chỉ mô tả bước tiếp theo. Không có backend trong minh họa.

- **Cộng đồng** giữ ảnh chính, một tuyến đọc và lối tắt theo chuyến. Story không làm đổi chỗ ô soạn. Ảnh dọc có khung theo tỉ lệ, mở bản đầy đủ. Thời gian ngắn có giá trị đầy đủ khi focus.
- **Tạo nhanh** dùng bốn hàng V5. Ảnh/Video cho bài chữ, media hoặc Story. Hành trình cho tạo chuyến, viết từ chuyến hoặc viết mới. Mẹo du lịch có Hỏi cộng đồng. Đánh giá cần chọn địa điểm, không điền sẵn sao. Giữ lối Tạo chuyến trực tiếp ở Chuyến đi vì đường qua + tăng từ 2 lên 3 lần chọn. Nếu thử tìm đường thất bại, phương án phụ là Viết bài / Tạo chuyến / Viết cẩm nang / Đăng Story. Chỉ triển khai một menu.
- **Khám phá** ưu tiên danh sách khi ít điểm, ghim có hành động tương ứng và lựa chọn mở bản đồ trên mobile. **Lịch trình** đưa cảnh báo và sửa giờ sát hoạt động. **Hôm nay** ưu tiên giờ đi, lối chỉ đường, ghé thực tế và ghi tiền, chuyển việc phụ xuống dưới trên điện thoại.
- **Điều hướng** thay sidebar toàn cục bằng top nav 64 px, Hôm nay / Khám phá / Chuyến đi / Cộng đồng / Đã lưu. Ở 1024 thu ô tìm thành nút rồi đưa Đã lưu vào Thêm nếu thiếu chỗ. Ở 768 chuyển theo độ rộng nội dung. Dock 5 icon Cộng đồng / Khám phá / Tạo / Chuyến đi / Hồ sơ. Hôm nay ở đầu trang và Chuyến đi. Thử so bản có nhãn, giữ nhãn nếu icon làm người dùng khó tìm tính năng.
- **Màu và logo** ưu tiên Ocean Blue + Sunset Coral. Giữ T SVG hiện hành và điểm nhấn chuyến bay, thử nét ở 16/28/32/36 px, chưa đổi nhận diện. Không lấy logo cắt từ ảnh làm bản gốc. Dùng màu xanh đậm hơn cho nút trên nền sáng. Afterglow ivory/ink và Refined Teal là hai đối chứng. Thông số, hành vi focus và motion ở [phụ lục](ky-thuat.md).

## 5. Điều kiện kỹ thuật

Đưa quy tắc thời gian và tiền vào lớp dùng chung có test, kiểm quyền lại trong giao dịch. Tách phần được công bố khỏi nguồn riêng bằng danh sách trường cho phép. Giữ đọc phiên bản cũ, migration bổ sung có cờ tắt và diễn tập khôi phục trước chuyển ghi. Chạy hai phiên độc lập và kiểm quyền cả sau reload, mất mạng, đổi vai, thu hồi. [Phụ lục kỹ thuật](ky-thuat.md) trình ma trận, luồng ghi, số liệu và điều kiện dừng khi dữ liệu lệch.

## 6. Gói mặc định để phê duyệt một lần

1. **Phạm vi** V5.1–V6.5 và M5 cho web desktop rồi responsive tablet/mobile. Bao gồm D, S, A, F01–14, R01, B01–02, X01–04, X06–07, kiểm thử và đề án F15. X05 chỉ đề nghị cấu hình kiểm tra trong repo sau duyệt, không kích hoạt dịch vụ từ xa. Nếu chỉ duyệt desktop, bảo toàn mobile đang chạy và ghi riêng phần chờ.
2. **Thiết kế** chọn Ocean Blue + coral, giữ T, gốc Cộng đồng, top nav, dock thử icon có tên truy cập, Tạo nhanh bốn hàng theo V5. Quyền duyệt thẩm mỹ cuối cùng vẫn thuộc chủ sản phẩm.
3. **Quyền và tiền** duyệt tách quyền tài chính khỏi EDITOR, giới hạn các lệnh nhạy cảm sau chuyển đổi, hai phía xác nhận, dải chi mặc định tắt. Khi mất nguồn, giữ phần lịch đã được phép sao chép độc lập và chỉnh sửa của người dùng, gỡ liên kết, ảnh, định danh và preview không còn được phép. Không mở rộng quyền dữ liệu cũ.
4. **Tùy chọn mặc định đóng** F15 triển khai, AI/OCR/nhận diện ảnh, video recap, chuyển mã video mới, đồng bộ lịch ngoài, GPS liên tục, bản đồ offline chưa có phép, tỷ giá/thời tiết trả phí và nhà cung cấp mới. Đánh giá R02 bằng luồng nhập tay và dữ liệu thử. Giữ ngoài phạm vi feed video lớn, livestream, bán vé, ví, chuyển tiền thật, chatbot không giới hạn, điểm thưởng lớn, hạ tầng bản đồ riêng và native. Không phát hành production, gửi thật hoặc phát sinh phí theo gói này.

Có thể trả lời **“Duyệt gói mặc định M0”** hoặc ghi các ngoại lệ theo số. Khi duyệt toàn gói, tiếp tục các mốc không xin lại từng màn hình. Trước xác nhận, mọi mục đề nghị hoãn vẫn là đề xuất. Chưa có mục nào được ghi DEFERRED BY OWNER chỉ vì xuất hiện ở đây.

**AWAITING PRODUCT APPROVAL**
