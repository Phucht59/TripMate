# Phụ lục M0 · Bản chạy, kiến trúc và kế hoạch kiểm chứng

[Quay lại quyết định](README.md) · [Truy vết](TRACE.csv) · [API](api.csv) · [Kiểm kê mã](source.csv) · [Ảnh](evidence/index.html)

## 1. Nguồn và giới hạn

- Chuẩn dài hạn là `TripMate-Master-Goal-Full-Upgrade-Codex.md`, 364 dòng, 73.128 byte, SHA-256 `892557F642AB7C95E93E8568CD57791AC7FD3DE41AE46A3F8A3FFEFB94BB8FF4`. Chỉ dẫn trực tiếp mới nhất của chủ dự án có ưu tiên cao hơn. M0 chưa phải lệnh sửa source. Ghi quyết định được duyệt cùng ngoại lệ tại [README](README.md) rồi mới chuyển M1.
- Đọc README ở gốc và src, cấu hình workspace, lệnh kiểm, báo cáo QA và diff sửa 14 lỗi. Không thấy AGENTS.md áp dụng. `main` và `origin/main` cục bộ cùng mốc. Không có workflow trong HEAD. [GitHub Actions](https://github.com/Phucht59/TripMate/actions) không hiển thị lượt chạy và [check-runs tại SHA](https://api.github.com/repos/Phucht59/TripMate/commits/4149b3fd048b9a564e34c9cce517de2613d74363/check-runs) trả 0 trong lần đọc công khai. Chưa xác minh CI riêng. Nên bổ sung workflow lint, types, build, test emulator và kiểm hợp đồng, không liên kết deploy tự động.
- Kiểm kê 724 tệp Git trong src. [source.csv](source.csv) liệt kê 656 tệp mã, cấu hình và tài liệu theo định dạng văn bản đã quét, kích thước, tiền tố mã băm và export tĩnh. Đọc sâu các tuyến, miền, hợp đồng, rules, thử nghiệm và hoạt động ghi liên quan. Đây là bản đồ nguồn và kết quả kiểm theo rủi ro. Chưa thẩm định thủ công từng dòng, từng công cụ phát hành, tài sản nhị phân hoặc toàn bộ mã lịch sử.
- [TRACE](TRACE.csv) là nguồn trạng thái hiện hành. ID con giữ từng điều kiện lớn của D/S/F/B. Một dòng có thể có tuyến đại diện, các đường vào khác tra theo URL-xx. Cột bằng chứng của ca chưa thử trỏ đến vị trí cần kiểm, không chứng nhận đạt. T01–26 là kịch bản, tiền điều kiện chung tại mục 6. Lưu kết quả thực theo đúng lần chạy. FAIL khi có phản ví dụ, PARTIAL khi chỉ đạt một phần hoặc mới xác nhận trong mã, NOT TESTED khi thiếu bằng chứng tương ứng. Ưu tiên P của F là ưu tiên sản phẩm. P0 là lộ dữ liệu, mất dữ liệu, sai tiền nghiêm trọng hoặc dừng dịch vụ. Không có P0 được tái hiện trong mẫu này.
- Bảng hình [frames.csv](frames.csv) và [legacy.csv](legacy.csv) là chỉ mục phụ. Mỗi khung cần bộ dữ liệu, quyền, kích thước và kiểm riêng trước khi đổi trạng thái. V6 có 374 dòng kể cả ba QA bổ sung, tên lớp Dart và bằng chứng từ phiên khác. Sổ cũ có 4 ca 17.01, 17.02, 17.04, 17.05 liên quan nhận diện ảnh. Duy trì tra tay, không lấy các ca ấy làm chứng nhận AI. Mẫu HTML V6 và các ảnh ghép trong .local là tham chiếu phụ. Token Beta 2 trong [packages](../../src/packages/design-tokens/tokens.json) và [handoff](../../report/beta2/design-handoff-v2/01-design-system/tokens.json) mô tả ngôn ngữ Liquid Glass và điều hướng thích ứng. M0 đề xuất giảm kính, thu gọn điều hướng, giữ nhận diện T theo SVG repo.
- Chưa có người dùng nghiên cứu độc lập trong M0. Dữ liệu profile, bài, tên chuyến và chi phí minh họa đều là fixture. Không lấy dữ liệu cá nhân, token, email hoặc URL lời mời thật vào bằng chứng. Các kiểm thử nội bộ đều dùng máy cục bộ hoặc phản hồi giả.

## 2. Kiến trúc hiện hành và ranh giới

| Lớp | Đường đi và dữ liệu thật trong repo | Quyết định nâng cấp |
|---|---|---|
| Web | [main.tsx](../../src/apps/web/src/main.tsx) khởi tạo React 19, Vite 8, Inter, nhiều lớp CSS theo thứ tự. [App.tsx](../../src/apps/web/src/App.tsx) chia chunk, SessionGate, React Router, AdaptiveShell, overlay bài và thông báo. Zustand giữ workspace. | Một shell cho cả web. Chuyển token theo component, kiểm độ ưu tiên CSS và ảnh chụp trước khi bỏ từng lớp. Tránh thêm stylesheet ghi đè toàn app. |
| Đọc và nháp | [api.ts](../../src/apps/web/src/lib/api.ts) dùng tài nguyên có phiên, abort, phân trang. Khôi phục theo actor trong [workspace.ts](../../src/apps/web/src/state/workspace.ts), bài có IndexedDB, nhiều yêu cầu dùng sessionStorage. | Phân biệt nháp, gửi đang chờ và kết quả chưa biết. Bàn giao ID thao tác ổn định qua reload. Không dùng kho khôi phục hiện tại để tuyên bố offline. |
| API | [Hono trên Node](../../src/services/api/index.ts), Firebase Auth, Firebase Admin, Zod, [OpenAPI](../../src/packages/api-contract/openapi.json). 77 path, 93 cặp method/path, gồm cả hợp đồng sửa chuyến cũ. Ngoài sổ có /api/health, /api/trip-edit và alias OTP /api/otp, /otp/:action, /v5/auth/otp/:action. | Giữ /v1 tương thích, schema và lỗi có mã, request ID, timeout, thử lại giới hạn. Kiểm phân quyền trong handler và transaction. Security OpenAPI không thay thế kiểm quyền. |
| Feed, tìm, lưu | /community, /posts, /saved, /profiles, /stories, /places, /guides. [page-reader](../../src/services/api/src/page-reader.ts) gom getAll theo lượt và người xem. Danh mục 9 điểm ở [catalog.ts](../../src/services/api/src/catalog.ts). Lọc sở thích dùng regex ở Explore. Lịch sử phiên bản guide tách khỏi bản hiện hành. | Tách tìm địa danh, tìm điểm có dữ liệu và bài mạng xã hội. Cursor có khóa phụ ID. Có thể hết một trang đã lọc quyền nhưng vẫn còn cursor, cần tiếp tục đọc có giới hạn và nút tải tiếp. |
| Chuyến | `beta2Trips/{id}`, grants, plans/current và projections/current. [trip-write](../../src/services/api/src/trip-write.ts) ghi cả kế hoạch và hình chiếu. /apply dùng action, baseRevision và operationId. Có lịch tương đối, lịch sử previousSlot, ý tưởng, suggestions và votes, reminders, check-in. | Giữ ID và ngày tương đối. Phiên bản bền cho khóa, thay đổi thứ tự, lịch sử và phân công. Nếu tài liệu lớn hoặc tranh chấp thực, chuyển dần theo ngày và bản tóm tắt, giữ đầu đọc cũ. |
| Tài chính | /expenses, overview, budget, settlements. Khoản riêng theo UID, financial/current cho nhóm. Số nhập ban đầu theo đồng gốc, kiểm độ chính xác, quy đổi nội bộ sang đơn vị nhỏ nhất. [expenses.ts](../../src/services/api/src/expenses.ts) chia đều, chia dư, ghép nợ và có theo số dư. | Giữ từng mã tiền, bổ sung dòng người trả, người chịu, quỹ, hoàn và đối soát có trạng thái. Không đổi chuẩn dữ liệu cũ tại chỗ. |
| Tin và realtime | beta2Threads, beta2Accounts/{uid}/threads, notifications, grants. [chatSignal.ts](../../src/apps/web/src/lib/chatSignal.ts) nghe con trỏ, header, grant và thông báo, bỏ tín hiệu từ cache khi kiểm quyền. [Rules](../../src/firebase/firestore.rules#L1001) tách VIEWER, bản cá nhân và đường tín hiệu. | Hủy khi đổi actor hoặc rời route, không coi lắng nghe header là đủ. Gỡ quyền → che dữ liệu → hủy tải → xóa hoặc cô lập cache → đọc lại có kiểm quyền. Test cả client Firestore và Admin qua API. |
| Media | Ảnh WebP, intent, liên kết beta2Media, proxy API và object storage Supabase. [media.ts](../../src/services/api/src/media.ts) có kiểm kích thước và giải mã. [Function](../../src/supabase/functions/tripmate-media/index.ts) là một phần đường tích hợp. Bản thử dùng adapter ảnh cục bộ. | Bảo vệ cả ảnh nhỏ, tệp gốc và bản xuất. Kiểm loại thật, số pixel, EXIF, thu hồi. Tải từng tệp có trạng thái và dọn orphan có thời gian chờ. Chưa có bằng chứng hợp đồng video đầy đủ trên Beta 2. |
| Tác vụ | Worker xử lý ảnh ở web, worker legacy được stage trong API, xử lý OTP, yêu cầu xóa và công cụ vận hành riêng. Thời hạn Story kiểm khi đọc. Có script pipeline dữ liệu và cấu hình Hosting SPA / Vercel. | Phân biệt kiểm hết hạn với xóa vật lý. Chưa xác minh scheduler production. Đề nghị hàng việc theo ID cho nhắc việc, thu hồi bản dẫn xuất và dọn ảnh, có lease, số lần thử, hàng lỗi và đối soát. Không chạy pipeline hoặc gửi thật ở M0. |

### Route và dữ liệu cần bảo toàn

Tra 32 dòng URL trong TRACE gồm route gốc, alias, con, wildcard và hai trang tĩnh. Phải giữ `/search`, `/create`, `/onboarding` chuyển hướng, `/u/:handle`, `/saved/:collectionId?`, `/inbox/:threadId?`, reset, OTP, `/settings/privacy#blocks`, `/invites/:token`, link đến ngày, hoạt động, đề xuất và phiên bản cẩm nang. Các đường /account, /trips/offline, /trips/shared/:viewId trong sổ cũ cần xác minh có hợp đồng ngoài hay không trước khi thêm chuyển hướng. Không tự ánh xạ link cũ thành quyền mới.

- Chọn Feed → bài → bình luận → thêm điểm → đóng từng lớp. Bảo toàn scroll, mục chọn, nháp, nguồn và Back, kể cả khi mở trực tiếp. Theo dõi, chặn, hội thoại và grant là các quan hệ riêng. Hôm nay hiện dùng `fetchCatalog` tải hết trang chuyến qua [collectCatalog](../../src/apps/web/src/lib/catalog.ts). Càng nhiều chuyến cũ, càng cần đo số trang trước lúc có việc tiếp theo. Thử endpoint truy vấn các ứng viên đang đi, sắp đi, chưa chốt, đã về và ID được chọn, tải trang còn lại khi mở bộ chuyển chuyến.
- Bộ lọc Đà Lạt có thể vẫn có guide dù danh mục chỉ có một điểm. [Tiêu chí cẩm nang](../../src/services/api/src/guides.ts) yêu cầu điểm đến + tóm tắt, có nội dung từng ngày, ít nhất ba điểm phân biệt sau chuẩn hóa kể cả tự nhập, có kinh nghiệm. Tách nháp, xuất bản, quyền và đủ điều kiện đề xuất. Lọc sạch phần riêng trước tạo bản xuất. Trong F01 giữ khoảng lệch ngày kể cả ngày trống, không nén nhầm ngày khi chuyển từ dữ liệu cũ.
- Độ phủ kiểm trên catalog đang thực thi, không cộng kho địa danh địa lý hay fixture. Huế 2 Văn hóa. Hội An, Hà Nội, TP.HCM mỗi nơi 1 Văn hóa. Đà Lạt, Đà Nẵng, Hạ Long, Phú Quốc mỗi nơi 1 Thiên nhiên. Tổng 5 Văn hóa và 4 Thiên nhiên. Chỉ Hỏa Lò và Dinh Độc Lập có cả giờ, giá, ngày kiểm trong mã. Mọi nơi đều thiếu phân loại chuyên biệt ăn sáng, cà phê, ở, săn mây và đi lại. Không suy từ tên hoạt động hay ảnh thành điểm có thể đặt chỗ.
- Làm thí điểm Đà Lạt và Hội An. Lập ma trận tám nhu cầu trong S02, nguồn, giấy phép, khu vực, tọa độ, alias có đ/Đ, giá theo đơn vị, giờ theo ngày, ngày kiểm và người duyệt. Nhập vào vùng nháp, loại trùng theo ID hoặc đề nghị ghép nếu gần tọa độ, duyệt từng bản, hỗ trợ báo sai và lịch xem lại. Giữ nguồn ảnh trong [CREDITS](../../src/apps/web/public/assets/catalog/CREDITS.txt). Chưa có nguồn thì hiện “Chưa xác nhận”.

## 3. Quyền, giao dịch và dữ liệu dẫn xuất

O = trưởng chuyến, E = chỉnh sửa, C = đồng hành, V = chỉ xem. Kiểm [access](../../src/services/api/src/trip-access.ts), [mời](../../src/services/api/src/invites.ts), [ghi lịch](../../src/services/api/src/trips.ts), [chia sẻ](../../src/services/api/src/trip-sharing.ts) và [test nhiều vai](../../src/services/api/test/trip-access.emulator.test.ts).

| Actor | Hiện tại | Đề nghị sau duyệt |
|---|---|---|
| O | Quản trị grant, chuyển chủ, đóng/mở, sửa lịch và ngân sách, xuất bản guide từ chuyến. | Thêm chốt phiếu, quản lý chính sách quỹ. Vẫn không đọc riêng của người khác. |
| E | Sửa lịch, duyệt ý tưởng, tham gia và dùng editPlan để sửa/xóa khoản chung của người khác, chọn người trả khác, đặt ngân sách và ghi tất toán. Không được tự mời hay xuất guide từ chuyến. | Giữ sửa lịch và cộng tác. Mặc định như C về tiền, chỉ quản lý ngân sách, chỉnh khoản của người khác hoặc thay mặt người trả nếu được O cấp quyền tài chính riêng và có nhật ký. Không xác nhận thay người nhận. |
| C | Góp ý, vote, check-in, việc riêng, ghi chung do mình trả, khoản riêng, tất toán liên quan. | Không sửa lịch khóa hay tiền người khác. Giữ đối soát phần mình. |
| V | Hình chiếu lịch, không được đọc chi, danh sách thành viên, ký ức riêng hay ghi vào lịch. | Chỉ lịch đã lọc. Không tham gia mẫu số tiền hoặc phiếu. Test truy cập trực tiếp, preview và bản tải. |
| Đang chờ, ngoài chuyến, rời, hết hạn, bị chặn, thu hồi | Quyền riêng cần grant hợp lệ, có kiểm chặn. Có thể còn số dư lịch sử cho phía được phép, bên bị thu hồi bị từ chối. | Không mở lại chuyến. Nếu phải xử lý nợ cũ chỉ cấp quyền theo khoản, trường tối thiểu, hai bên liên quan. Chat và nội dung công khai kiểm căn cứ riêng. |

**Điểm cần phê duyệt rõ** là thu hẹp E trên dữ liệu hiện có. M1 đo tác động bằng bản sao giả, báo trước khi bật, để O cấp lại theo nhu cầu. API cũ phải trả lỗi quyền dễ hiểu sau khi bật. Khi rollback vẫn duy trì chính sách an toàn. Không suy grant mới cho người đã rời.

| Lệnh | Kiểm và transaction đề xuất | Khi đổi dữ liệu hoặc thất bại |
|---|---|---|
| Tạo, mời, nhận | Actor xác minh, ngày + IANA hoặc ngày tương đối, nguồn còn quyền, ID thao tác. Mời chỉ O, ràng buộc người nhận, phiên chủ và thời hạn server 48 giờ. Ghi grant và chỉ mục cùng giao dịch. | Retry đọc biên nhận đúng payload, hết hạn hoặc hủy không cấp. Không tự thêm chat, không tự mời khi tạo. |
| Sửa, dời, sắp, khóa | O/E, quyền hiện hành, phiên bản cũ và ID hoạt động. [start,end), mặc định hiển thị 60 phút, thời lượng thực, qua đêm tính cả ngày kế, chưa chốt để null. Chồng = max(0, min(end) − max(start)). Tách cảnh báo mềm, giờ mở, di chuyển chưa rõ và dữ liệu sai cứng. Lưu phiên bản, phép đổi và projection cùng nhau. | 409 cho đổi nền, diff đúng mục, cho tải lại hoặc gộp khi không chạm cùng trường. Undo có điều kiện. Rút ngắn xem trước vé, hạn, phiếu, nhắc và hoạt động, chọn dời hoặc Ý tưởng. Không mặc định di chuyển 0. |
| Đề xuất, phiếu và ngày rảnh | O/E/C theo danh sách đủ điều kiện của kỳ, khóa duy nhất poll + UID. Draft → mở → đóng → chốt/hủy. Hạn server, đóng băng danh sách khi chốt, loại phiếu mất quyền theo luật hiển thị, giao dịch duy nhất sinh kết quả. | Hòa thì bầu lại hoặc O chọn có lý do. Đổi ý sau chốt tạo vòng mới. Phân biệt chưa trả lời, ngày bận, giao đủ dài và gần đúng. Không tự loại người. Ẩn chi tiết lịch rảnh và tổng ngân sách dễ suy ra cá nhân. |
| Tiền và quỹ | Tách journal chung, sổ riêng, dòng payer/share, quỹ và settlement. Kiểm actor, phiên bản, ID, mã tiền, số dương đúng đơn vị, tổng trả = tổng chịu. Chia phần dư theo thứ tự ID cố định. Chỉnh sau chốt bằng bút toán liên kết. | Hoàn tham chiếu khoản gốc, có trần. Đóng quỹ và bù trừ không cộng chi. Chi từ quỹ ghi một lần. Tổng từng đồng riêng. Hai phía xác nhận một lần. Ghi tranh chấp nếu lệch, không chuyển tiền thật. |
| Tin, thông báo và ảnh | Membership theo thread, giới hạn tin chờ, ID gửi, thứ tự server + ID, read cursor khi thực xem. Ảnh có chủ, loại, dung lượng, nguồn, biến thể và grant. Ack sau commit. | Không dùng prefetch làm đã đọc. Retry cùng ID, tránh báo thành công giả. Chặn → ẩn preview, đếm, link và thumbnail. Ảnh dở được dọn sau đối chiếu. |
| Guide, album, recap và remix | Kiểm quyền nguồn, đối tượng, phiên bản và trường được phép cả lúc xem, xác nhận, đọc, xuất. Đổi rộng đối tượng đòi xác nhận. Bản sao có chủ và ID mới. Đếm một lần qua receipt. | Nguồn bị gỡ trước xác nhận thì từ chối. Sau tạo, giữ thông tin lịch độc lập đã được cấp phép và phần tự viết. Hủy liên kết, attribution bị cấm, asset và cache liên quan. Không sao chép người, chi thật, ghi chú, mã vé hay tọa độ riêng. Bản người khác tải xuống không thể thu hồi hoàn toàn. |

Dùng mã có cấu trúc tương thích 401 hết phiên, 403 không có quyền, 404 không khả dụng khi cần che sự tồn tại, 409 xung đột, 422 nhập sai, 503 lỗi tạm. Bổ sung trường lỗi, mã yêu cầu và tùy chọn kiểm lại. Không tự lặp lệnh tài chính sau timeout khi chưa tra biên nhận. Giao diện có pending, rollback, nháp và đường khôi phục. Khóa, chủ, ngày và quyền phải kiểm ở lần ghi cuối, kể cả qua thiết bị khác.

**Kiểm toán F06.** Fixture A/B/C/D trả 2.000.000, 1.200.000, 500.000, 300.000 ₫. Tổng 4.000.000, mỗi người chịu 1.000.000. Số dư +1.000.000, +200.000, −500.000, −700.000. C→A 500.000, D→A 500.000, D→B 200.000, sau xác nhận cả bốn về 0. Đây là kết quả kỳ vọng. Chưa nghiệm thu trên sổ mới. 100.000/3 phải cho 33.334 + 33.333 + 33.333. Bổ sung tỉ lệ, phần cố định, đổi người, tiền lẻ, hai đồng tiền, hoàn một phần, quỹ còn dư, rời nhóm và gửi lại sau mất mạng. Không khẳng định số giao dịch tối thiểu toàn cục.

## 4. Đồng bộ, lưu trữ và khôi phục

1. Chụp inventory schema và phiên bản theo người, nhóm, ngày, số dư theo tiền, tệp và tham chiếu. Tạo fixture sạch gồm chuyến không ngày, thiếu giờ, 366 ngày, vai bị thu hồi, guide đã gỡ, ảnh dở. Sao lưu và thử restore sang emulator khác. Ghi kết quả so ID, quan hệ, tổng, phân quyền và đường dẫn trước khi ghi mới.
2. Triển khai **đọc cũ trước**, thêm schemaVersion, trường tùy chọn, index và cờ riêng cho quyền, lịch, sổ, media, offline. Dry run không ghi, migration theo lô có checkpoint, so phiên bản trước ghi, chạy hai lần cho cùng kết quả. Không tự suy consent, tọa độ, visit hoặc tỷ giá. Thiếu nguồn để trống và đưa vào danh sách xem xét.
3. Đối chiếu song song bản tính cũ và mới trên cùng snapshot. Khi cần duy trì hai dạng trong giai đoạn chuyển, ghi nguyên tử hoặc dùng hàng công việc có biên nhận và đối soát. Bất kỳ chênh tổng, mất tham chiếu, mở rộng quyền, ID trùng hoặc hỏng deep link đều chặn bật cờ. Không giảm assertion để qua mốc.
4. Rollback bằng tắt ghi tính năng mới, giữ nhật ký và hàng chờ, bật đầu đọc tương thích, đối chiếu thay đổi sau snapshot. Phục hồi thử ở bản sao, không ghi đè giao dịch mới hay khôi phục grant đã mất. Khi không thể biểu diễn sổ mới bằng bản cũ, giữ chế độ chỉ đọc an toàn cho phần đó tới khi sửa được. T26 phải chạy cả client cũ và mới. Chưa thực hiện migration.
5. Travel Mode ưu tiên chuyến thủ công hợp lệ, tiếp đến đang đi, trong 24 giờ, trong 7 ngày, sắp đi, chưa chốt, đã về và hồi tưởng có cho phép. Không có chuyến thì gợi ý từ Đã lưu. Ngày giờ dùng lịch địa phương và timezone IANA, sự kiện dùng timestamp. Phân biệt chưa đến, đã đến và bỏ qua do từng người xác nhận.
6. Bản tải offline có manifest theo UID, trip, grant version, hạn, thời điểm đồng bộ và nút xóa. Chỉ lịch, địa chỉ và ghi chú đã chọn. Không lưu vé nhạy cảm hoặc bản đồ khi thiếu căn cứ. Chi phí offline dùng outbox bền nếu trình duyệt hỗ trợ, ID ổn định, trạng thái chờ, xác thực lại UID, quyền, revision và số tiền khi nối lại. Từ chối ghi khi mất quyền, báo cách xử lý, dọn hoặc cách ly lúc đổi tài khoản. Thiết bị ngắt mạng không thể nhận lệnh thu hồi ngay. Hết quota phải cảnh báo trước khi rời.
7. Đề xuất nháp do người dùng quản lý, nháp đợi đối soát đến khi xử lý xong. Biên nhận giữ ít nhất hết cửa sổ retry. Story hết phân phối sau 24 giờ, trạng thái mời hết sau 48 giờ. Hạn log, lịch sử sổ, dữ liệu xóa và bản sao hạ tầng phải chốt theo loại trước tự động hóa. Ảnh mồ côi chỉ lập danh sách dry run, kiểm mọi chủ thể và chờ trước khi xóa. Không ghi nội dung chat, vị trí riêng, token, mã đặt chỗ vào log.
## 5. Quy chuẩn thiết kế và chuyển động đề nghị

Bố cục desktop 1024, 1280, 1440, 1920 và 2560 px. Đối chiếu 768, 430, 390, 360, 320, chiều cao ngắn và xoay ngang. Kiểm 100/125/150/200%, chữ lớn, safe area, bàn phím ảo, tiếng Việt và Anh. Lưới 4/8 px. Body 15–16, phụ 13–14, đầu mục 22–30. Icon 20–24, hit area chính ≥44, focus 2 px tương phản ≥3:1. Tách màu nền, chữ, phân cách, focus, chọn, hành động, thành công, cảnh báo và lỗi. Dùng số tabular cho giờ và số tiền. Giảm bóng nền, radius 10–16 cho vùng chứa và không dùng kính làm mất tương phản.

| Cặp màu | Tỉ lệ độ chói tính theo sRGB | Hệ quả |
|---|---:|---|
| #F5F5F6 hoặc #B8B8BF trên #141416 | 16,89 hoặc 9,33 | Cặp chữ tab tối đối chiếu từ computed style và editorial.css đạt ngưỡng chữ thường. Không suy rộng qua ảnh, lớp kính và chữ nhỏ khác. |
| #558BFF hoặc #FF785F với trắng | 3,22 hoặc 2,59 | Không dùng nguyên sắc làm nền chữ trắng cỡ thường. |
| #1855C4 với trắng, #96BBFF trên #172338 | 6,70 và 8,13 | Biến thể xanh sáng và tối trong bản duyệt. |
| #AC3924 hoặc #00695E với trắng | 6,24 và 6,60 | Phương án coral và teal đậm để so thử. |

Chữ thường ≥4,5:1, chữ lớn ≥3:1. Đo trên nền đã trộn thực tế. Duy trì skip link, label đọc được, focus không bị che, báo lỗi bằng chữ, live region cho kết quả, thao tác bàn phím thay kéo. Đo riêng tỷ lệ tìm đúng chức năng Hôm nay, Tạo, Đã lưu và Hộp thư, thời gian và số lần bấm sai giữa dock có nhãn và chỉ icon. Bản duyệt đã kiểm tự động 5 màn × 2 khung × 3 màu × 2 chủ đề × 4 trạng thái ở viewport 1440. Đây chỉ là kiểm DOM và tràn ngang khung. Chưa xác nhận WCAG toàn bộ hay tính dễ hiểu bằng người dùng thật.

**Ma trận motion** đối chiếu M01–M27 với phụ lục V5 của bộ phụ. Các ID này là mẫu chuyển động, khác mốc triển khai M1–5. Đơn vị ms. Dùng ease-out (.2,.8,.2,1) lúc mở, ease-in ngắn lúc đóng. Ưu tiên transform/opacity. Khi ngắt, tiếp từ vị trí đang hiển thị, hủy timer, yêu cầu và listener cũ theo route. Không trì hoãn hành động để đợi chuyển động. Reduced motion bỏ dịch chuyển, scale, shared element và shimmer, dùng chuyển tức thì hoặc fade ngắn. Focus hiển thị ngay.

| Mẫu | Sự kiện và đích | Thời gian, ngắt và focus |
|---|---|---|
| M01/21/26 | Chọn route, cuộn, đổi dock. Chỉ báo về mục đang mở. | 160–220, giữ focus khi đổi chỉ báo, Back khôi phục vị trí, không ẩn hành động chính. |
| M02/03/07/08 | Mở chi tiết, Story hay album từ cùng thumbnail. Vuốt tới ảnh kế. | 240–320, snap hoặc quay lại khi hủy. Khác asset thì fade. Dừng video và giải phóng URL khi đóng hoặc mất quyền. |
| M04/25 | Gõ và lọc, hiển thị lựa chọn, cập nhật kết quả. | Phản hồi 120–160, kết quả 180–220, bỏ phản hồi cũ, focus giữ ở ô gõ. |
| M05/06 | Press, hover, lưu và thích, đổi nét và số lượng. | Nhấn 100, hover 120, thích 180–220. Khôi phục khi lỗi, chặn gửi trùng, giữ tên truy cập. |
| M09/12 | Mở editor hoặc xác nhận cần chặn. | 280 vào, 190 ra. Nội dung cuộn, footer tới được, focus trong lớp đang mở. Kiểm nháp và trạng thái lưu trước đóng. |
| M10/23/24/27 | Tạo và menu nhỏ neo đúng nút. + thành ×. | 220–240 vào, 160–180 ra. Đảo phía khi sát mép, không scrim. Escape, Back, click ngoài trả focus. Arrow/Home/End và mở lại lúc đóng. |
| M11 | Kéo hoặc dùng bàn phím đổi thứ tự. | 180–220, chỉ ghi khi thả hợp lệ, hủy trả vị trí, commit lỗi phục hồi, focus theo ID. |
| M13/14/15/18 | Chọn ảnh, preview, tiến trình upload, phân tích nếu duyệt. | 120–180, tiến trình thật làm mượt ≤160. Hủy dọn thumbnail và request, retry theo file. Chưa duyệt nhận diện. |
| M16/17 | Mở hội thoại, tin chờ đến xác nhận. | 160–220, không kéo người đang đọc lên cuối, xử lý ack trễ theo cùng ID. |
| M19/20/22 | Đổi theme, lỗi, hoàn tác, skeleton, refresh. | 160–220 cho theme, 120–180 cho phản hồi. Giữ chiều cao, lỗi sát trường, toast tránh bàn phím và không giành focus. |

## 6. Cách tái lập các phép đo

Windows 11 Home Single Language 10.0.26300, Ryzen 5 5500U, Node 24.19.0, JDK 21 cục bộ, Edge 159.0.4402.72 headless, Playwright Core 1.65.1. Trình duyệt mô phỏng và máy chủ cùng máy. Có WebKit trên Windows và Firefox ở ca storage. Chưa dùng Chrome riêng, Safari thật, thiết bị vật lý, screen reader hay hạ tầng chịu tải. Đã đọc metadata công khai qua GET. Không đăng nhập website thật.

M0 dùng `git archive HEAD src` ở thư mục tạm mới, bản sao node_modules sẵn có, liên kết workspace trỏ vào bản sao, không lấy .env.local và .local của sản phẩm làm môi trường. Riêng check-storage-start dùng bản sao thư mục public đã đóng gói trùng SHA và chặn mạng ngoài. Vì vậy chưa chứng minh cài mới từ lockfile trên máy sạch. Tái lập trong **bản sao cách ly** có Node, JDK 21 và trình duyệt đã cài. Các lệnh npm ci bên dưới dùng cho bản sao mới thiếu dependencies. Chạy từ src, kiểm cổng trống và mỗi ca dùng emulator tạm mới.

```powershell
npm.cmd ci
npm.cmd --prefix firebase ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
$env:TRIPMATE_RUN_KIND='canonical-ephemeral'
$env:METADATA_SERVER_DETECTION='none'
$env:CI='true'
function Invoke-TripMateM0Demo([string]$Task) {
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json $Task
  if ($LASTEXITCODE -ne 0) { throw "Emulator test failed" }
}
Invoke-TripMateM0Demo 'npm.cmd test'
Invoke-TripMateM0Demo 'node --experimental-strip-types scripts/check-social-journeys.mjs'
Invoke-TripMateM0Demo 'node --experimental-strip-types scripts/check-trip-experience.mjs'
Invoke-TripMateM0Demo 'node --experimental-strip-types scripts/check-trip-experience.mjs --phone --webkit'
Invoke-TripMateM0Demo 'node --experimental-strip-types scripts/check-trip-overlap.mjs'
node scripts/check-trip-hub.mjs
# Riêng khi bản sao có .local/launch/hosting-prod/public đúng SHA
node scripts/check-storage-start.mjs
# Hai tệp đo M0 chỉ sao chép vào scripts trong bản sao thử
Copy-Item ../docs/M0/evidence/m0-flow.mjs,../docs/M0/evidence/m0-perf.mjs -Destination scripts
npm.cmd run build --workspace @tripmate/web -- --mode device-review
Invoke-TripMateM0Demo 'node --experimental-strip-types scripts/m0-perf.mjs'
Invoke-TripMateM0Demo 'node --experimental-strip-types scripts/m0-flow.mjs'
```

Dùng dòng build thứ hai cho preview cục bộ. Build production thông thường thiếu cấu hình cố ý hiện thông báo cấu hình. Không gỡ kiểm tra. Vite dev 4173 cho hành trình, preview 4278 cho gói build tối ưu device-review khách, API Node 8787, Auth 19829, Firestore 19830, hub 19832, logging 19833. Script tự mở và đóng, seed 10 tài khoản thử, dùng `serve-beta2-demo-api.mjs` cho ảnh mô phỏng. `npm.cmd run dev` từ src chỉ mở web, không tự cung cấp backend. Không trỏ vào project thật. Không lưu mật khẩu hoặc nội dung request xác thực trong đầu ra. Dữ liệu emulator mất khi tiến trình tắt.

### Ca kiểm và bằng chứng

- [tests.txt](evidence/tests.txt) lưu kết quả tóm tắt. 95 web, 8 Node, 42 Vitest API, đồng bộ thiết kế đạt riêng. [Bộ access](../../src/services/api/test/trip-access.emulator.test.ts) có vai trò, grant, copy, tiền, phiên bản, ký ức và xóa thử. [check-social-journeys](../../src/scripts/check-social-journeys.mjs) kiểm 10 tài khoản, map/retry, viewer, mời, đề xuất, phiếu, duyệt, ngân sách và hai lệnh đối soát cạnh tranh 200/409. [check-trip-overlap](../../src/scripts/check-trip-overlap.mjs) kiểm 200 đọc xen 20 ghi riêng 49.000, không lỗi hoặc trộn phiên bản. Tổng người ghi 980.000 VND, chủ không có tổng riêng đó. Sau thu hồi đọc chuyến, suggestions và expenses trả 404.
- [check-trip-experience](../../src/scripts/check-trip-experience.mjs) cho Edge ở 320×700, 390×844, 768×1024, 1440×900 tùy màn, có kiểm tiếng Anh, dark, focus, nháp thêm điểm, undo, mời và trang tổng. WebKit mô phỏng iPhone 13 đạt các assertion của script, có 37 thông báo gián đoạn listener emulator khi hard navigation. Chưa biết độ ổn định Safari thật. [check-trip-hub](../../src/scripts/check-trip-hub.mjs) dùng mock, đạt 12 bố cục dock và logo, 2/20/100 chuyến tương ứng 1/1/5 yêu cầu trang, 0 overview riêng. API vẫn đọc financial/current theo thẻ đủ quyền nên chưa thể quy ra giảm tương ứng Firestore reads.
- [m0-flow](evidence/m0-flow.mjs) dùng Edge dark 1528×694 và 390×844. Đóng băng đồng hồ **trình duyệt** 21/12/2026 lúc 12:00 Asia/Ho_Chi_Minh. Máy chủ emulator chạy theo đồng hồ hệ thống. Story bật, riêng phép T02 trì hoãn /v1/stories 2 giây. Email đăng nhập và mã xác thực chỉ dùng trong RAM. [result.json](evidence/result.json) lưu trạng thái cuối. Mỗi CHECK nghĩa là thu được kết quả. Đọc dòng T trong TRACE để xác định đạt, lỗi hay còn thiếu.
- T08 từ /trips/new cần ba hành động trong lần thử, gồm gõ đích, chọn cuối tuần, tạo. Mở Tạo → Tạo chuyến thêm hai lần chọn. T09 từ trang hồ cần bấm thêm, chọn chuyến, nhập ngày sai, sửa ngày và xác nhận, tổng 5 thao tác. T10 thử hai hoạt động đặt tên thủ công, chưa gắn ghim khi xét trùng, sau đó thử riêng bổ sung hồ từ chi tiết. T14 kiểm native validity và gửi lại payload thử với ID riêng cho −1, 0 và null. T19 chọn chuyến mới rồi reload. Đây là số thao tác quan sát, chưa có nghiên cứu người dùng.
- Các thử đầu có selector chưa đúng với bộ lọc thu gọn, summary và dialog, đã sửa trong công cụ đo và chạy lại. Đồng hồ giả làm mất Navigation Timing nên tách phép đo tốc độ riêng, không dùng số từ lần lỗi. Xem [thư viện ảnh](evidence/index.html). Một số ảnh demo ở dữ liệu giả chỉ để kiểm bố cục, không dùng làm ảnh thật cho địa điểm.
- M1–5 cần thêm test hai context đồng thời cho O/E/C/V, người ngoài, bị chặn, grant cũ và chủ mới. Seed theo runId, đổi quyền khi modal mở, kiểm UI + API + Firestore + ảnh + thông báo trước và sau khi reconnect. Kiểm nhấp lặp, mạng 503/timeout, mất ack sau commit, quota đầy, đổi tài khoản, hai tab ghi khác nhau. Đóng emulator mới sau từng kịch bản, không dùng thao tác xóa theo prefix trên môi trường thật. Giữ screenshot, trace đã lọc và kết quả theo ID cho từng lần.

### Mốc tốc độ trước thay đổi

[Phép đo](evidence/m0-perf.mjs) với khách, build device-review, không bóp băng thông. Mỗi trang hai cặp lạnh/ấm ở 1528×694, tải URL trực tiếp, xóa HTTP cache qua CDP trước lượt lạnh. Lượt ấm dùng cùng phiên. Ghi tại khoảng 2,7 giây sau khi shell xuất hiện, lấy LCP cuối trong cửa sổ và CLS theo cụm dịch chuyển ngoài thao tác. Request gồm navigation và resource cùng origin, kể cả cache. Bytes là tổng transferSize do trình duyệt báo, máy chủ preview cục bộ. Không bao gồm phí nhà cung cấp hay toàn bộ lưu lượng SDK. [Lần 1](evidence/lab-1.json) · [Lần 2 có phần tử dịch chuyển](evidence/lab-2.json).

| Trang | Load ms lạnh / ấm | LCP ms lạnh / ấm | CLS | Request, trong đó API | Bytes lạnh / ấm |
|---|---|---|---:|---|---:|
| Cộng đồng | 117–145 / 76–89 | 912–972 / 276–304 | 0,0005 | 35, có 3 | 2.194.593 / 19.429 |
| Khám phá | 70–71 / 57 | 944–952 / 544–548 | 0,3344 | 31, có 3 | 2.804.860 / 20.625 |
| Hồ Xuân Hương | 72–75 / 52–72 | 516 / 448–456 | 0,0019 | 24, có 4 | 1.369.071 / 11.688 |

Cộng đồng khách và Cộng đồng đăng nhập bật Story là hai workload khác nhau. Không dùng CLS khách để bác lỗi A02. Ở Khám phá, lần đo thứ hai cho hai dịch chuyển 0,3112 và 0,0233. Ba tài nguyên lớn nhất của lượt lạnh gồm ảnh Đại Nội 378.992 B, font AfterglowSans 365.844 B và ảnh Hỏa Lò 283.390 B. Thử thumbnail, font theo glyph có phép và tải theo viewport. Tệp Firestore build khoảng 446 kB trước gzip, không mặc định coi mọi route đều tải.

Chưa đủ mẫu cho p50/p95 hay p75 thực địa. Chưa đo INP thực, memory, FPS 60/120 Hz, peak listener, DB reads/writes, index scan, dung lượng cache dài hạn, vùng và đơn giá. Mốc khi có dữ liệu thực p75 là LCP ≤2,5 giây, INP ≤200 ms, CLS ≤0,1. Trong lab ghi event timing, long task, frame 16,7/8,3 ms nếu hỗ trợ, decode, tải lại, bỏ listener qua vòng đổi trang. Chạy lại cùng bản build và dữ liệu trước/sau ở M1 và M5.

Ba luồng cần đo chi phí trước khi tối ưu là ảnh/egress, đọc feed và bản đồ theo trang, ghi toàn kế hoạch và lắng nghe khi có thay đổi. So cụm 2/20/100 chuyến, 1/10/100 hoạt động, 10 tài khoản, sau đó tăng mẫu cách ly. Lặp feed, tìm, bản đồ, tạo, reorder 10, thích/lưu/bình luận, tin nhắn, ảnh, mời, thu quyền, tiền, copy, sync và dọn. Đơn vị tháng theo từng nghiệp vụ = DAU × số thao tác/ngày × 30 × đơn vị đọc/ghi hoặc byte mỗi thao tác, cộng tài nguyên nền và lưu trữ theo thời gian. Tách người mới theo MAU. Chưa có DAU, MAU, giá vùng hoặc hóa đơn kiểm chứng, không dự phóng số tiền.

## 7. Điều kiện tiếp tục và dừng

Sau duyệt, mỗi phần cập nhật TRACE, diff/commit, dữ liệu phải giữ, lệnh lặp, ID đạt hoặc chưa đạt, lỗi mới và bước kế. Lặp kiểm như người dùng và QA trên cùng build. Đối chiếu từng frame khi có nguồn, kiểm bằng bàn phím và zoom, visual regression, test miền, API, rules, storage và E2E. Không hạ assertion. Khi có quyền đo, báo theo tuần và theo vai với mẫu số riêng cho người bắt đầu tạo chuyến, người xem điểm, người lưu, nhóm mở phiếu, người gặp xung đột, nhóm có số dư, chuyến đã về và người xem cẩm nang đủ điều kiện. Tử số tương ứng là tạo được chuyến, lưu, xếp lịch, chốt, sửa hoặc xác nhận giữ, cân về 0, tạo recap và remix thành công. Không cài telemetry thật từ M0.

T25 cần một chuyến xuyên từ feed tới remix của người khác trên backend thử có lưu bền. T26 phải có restore thật trong vùng thử. Nếu quyền, tiền hoặc dữ liệu hỏng thì ngừng bật cờ, tái hiện, viết test và sửa. Khi dịch vụ ngoài chưa có, tiếp tục phần độc lập, ghi rõ phần đang giả lập. Chỉ trình nghiệm thu khi không còn P0/P1, phạm vi đã duyệt có chứng cứ, build sạch, rollback đã diễn tập và ngoại lệ được chủ dự án xác nhận. Quyết định phát hành riêng.

**AWAITING PRODUCT APPROVAL**
