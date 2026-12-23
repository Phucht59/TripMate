# M5 · Kiểm tra tích hợp và khôi phục

[Hồ sơ bàn giao](ban-giao.md) · [Thử hành trình Đà Lạt](ban-giao.md#thử-như-một-người-đi-du-lịch) · [Bảng truy vết](../../TRACE.csv)

**M5 · READY FOR USER ACCEPTANCE** trên web demo · [Hành trình Đà Lạt](pilot/flow.json) · [Hôm nay 390 px](pilot/today-390.png) · [Nguồn cho 15 địa điểm thử](places15/README.md) · [Đối soát khi rời chuyến](directory/mine.json). Kết quả tổng hợp dùng bản ghi cuối của từng ID trong nhóm REVIEW và RECHECK. Giữ nguyên số đếm ở các mốc lịch sử.

[Xem hành trình Đà Lạt bằng ba video](journey-video/README.md) · [Xem thao tác kiểm soát quyền trong đối soát](finance-reads/README.md)

## Mở bản thử tại máy · 23/12/2026 · d7e29c18

Từ thư mục gốc của repo trên máy Windows đã chuẩn bị, chạy một lệnh trong PowerShell 7.

```powershell
pwsh -NoProfile -File .\src\scripts\preview-m5.ps1
```

Dùng Edge, Node 24, JDK 21, bộ phụ thuộc theo lock ở src và src/firebase cùng bộ giả lập Auth và Firestore đã tải. Lần đầu trên máy khác cần npm ci trong từng thư mục trên. Script chọn JDK 21 cục bộ nếu đã có trong src/.local/toolchains/jdk21. Giữ các cổng 4173, 8787, 19829 và 19830 trống. Không chạy song song với check-m1.ps1 hoặc check-m5-restore.ps1. Chỉ dùng tài khoản, ảnh và nội dung thử. Không nhập giấy tờ, liên hệ hoặc dữ liệu thật. Đóng hai cửa sổ Edge để kết thúc. Chuyến và tài khoản chỉ tồn tại trong phiên emulator, đối tượng ảnh thử có thể còn trong src/.local/t25. Không dùng script này để phục vụ người dùng ngoài máy.

Linh mở Cộng đồng, Minh mở Thành viên của cùng chuyến mẫu. Ở cửa sổ Linh, vào Khám phá, tìm “da lat”, mở Hồ Xuân Hương và chọn chuyến. Dùng hai cửa sổ để kiểm tra ý tưởng, lịch và quyền. Để thử đối soát, tạo khoản chung giữa Linh và Minh. Người còn nợ rời chuyến bằng nút Rời chuyến. Ở Chuyến đi, mở Đối soát sau khi rời nhóm. Người trả đề nghị, người nhận xác nhận hoặc tranh chấp. Không chuyển tiền thật. Không thử bằng dữ liệu cũ hoặc người bị chủ gỡ.

[Kiểm tự động](preview/result.json) dùng cùng lệnh với -Smoke, chạy không hiện cửa sổ, kiểm hai phiên, hai vai sau tải lại và bài trên feed. [Chạy lại T25](regression/handoff.json) sau thay đổi kho ảnh. Bản xem dùng giờ thực của máy, T25 và flow dùng đồng hồ kiểm thử cho đúng mốc cố định. Bản xem không gửi thư thật, không có dịch vụ dự báo, xử lý media từ xa hay bản đồ thương mại.

## T25 · 23/12/2026 · 6550476b

[Ba phiên Edge](handoff/result.json) trên bản build device-review cùng Hono, Auth và Firestore Emulator. Chạy từ src với ./scripts/check-m1.ps1 -Case handoff. Một lần chạy từ đầu đến cuối. Không dùng các ảnh chụp làm đầu vào. Chỉ dùng tài khoản thử và ảnh có sẵn trong danh mục. Các lời mời, chia sẻ, xuất bản chỉ diễn ra trong emulator. Kho cục bộ riêng ghi WebP lên đĩa qua HTTPS loopback, cấp vé một lần trong 120 giây. Hono kiểm tra nội dung khi lưu rồi kiểm quyền khi đọc. Không gọi Supabase từ xa. Chưa chứng minh độ sẵn sàng hay chính sách bucket của môi trường phát hành.

1. Linh đọc [bài gắn Hồ Xuân Hương](handoff/feed.png) của Minh. Lập chuyến, Minh chưa tham gia bị từ chối, nhận lời mời, đề xuất đúng ID bài và hồ. Linh chấp nhận. [Hôm nay sau reload](handoff/today.png) mở đúng điểm hẹn 08:00 ngày 26/12.
2. [Sổ nhóm](handoff/balance.png) có một khoản 125.000 ₫. Minh đề nghị trả 62.500 ₫, Linh xác nhận, hết khoản phải trả. Hai người tự đánh dấu ghé. Lần đầu chỉ Minh đánh dấu, danh sách địa điểm cá nhân của Linh chưa có hồ như mong đợi.
3. Minh thêm ảnh và ghi chú riêng, tải lại, sau đó cho phép dùng ảnh trong tổng kết. [Album](handoff/album.png) chuyển 0 → 1 ảnh, không hiện ngày. Người ngoài nhận 404. Linh đóng chuyến, chọn ảnh, lưu [nháp tổng kết](handoff/recap.png) rồi chia sẻ cho nhóm.
4. Linh [xem trước](handoff/preview.png) và xuất bản [cẩm nang](handoff/guide.png) từ chuyến, không có ghi chú riêng, định danh ảnh cá nhân hay chi phí. Mai mở [bản sao dự kiến](handoff/copy.png), xác nhận và tải lại [lịch mới do Mai làm chủ](handoff/independent.png) ngày 27/02/2027, dẫn về phiên bản 1. Mai vẫn không được đọc chuyến gốc. Minh chuyển ảnh về riêng tư, tổng kết nhóm còn 0 ảnh, lịch độc lập không đổi.

Phối hợp giao diện và API qua các phiên đã đăng nhập. Tạo bài, chuyến, mời, đề xuất, chấp nhận, ghi chi, đối soát, đánh dấu ghé, đổi quyền và đóng chuyến đi qua API. Feed, Hôm nay, xem sổ, tải và đọc lại ảnh, album, tổng kết, xuất bản cẩm nang, sao chép và đọc lại lịch dùng giao diện.

## T26 · 23/12/2026 · 7dea199d

Chạy ./scripts/check-m5-restore.ps1 từ src trên Node 24, JDK 21, Edge, emulator localhost. Mã 4149b3fd lấy từ git archive trong thư mục riêng, npm ci ngoại tuyến cài 499 gói, có cảnh báo dependency và chính sách postinstall. Bốn lần khởi động Auth và Firestore mới. Có hai lần export và ba lần import tự động. Không đưa tệp sao lưu, thông tin đăng nhập hay khóa TLS vào Git.

| Bước | Phiên bản lịch | Số tài liệu | Kiểm lại |
|---|---:|---:|---|
| [Cũ](restore/old.json) | 17 | 155 | [Lịch](restore/old-plan.png) và [cẩm nang v1](restore/old-guide.png) |
| [Mới](restore/new.json) | 18 | 156 | [Lịch](restore/new-plan.png) và [cẩm nang v1](restore/new-guide.png) |
| [Khôi phục bản trước nâng cấp](restore/rollback.json) | 17 | 155 | [Lịch cũ](restore/rollback-plan.png) và [cẩm nang v1](restore/rollback-guide.png) |
| [Khôi phục bản có thay đổi](restore/forward.json) | 18 | 156 | [Lịch mới](restore/forward-plan.png) và [cẩm nang v1](restore/forward-guide.png) |

Sau mỗi import và trước khi mở client, đối chiếu nội dung chuẩn hóa kèm đường dẫn của toàn bộ tài liệu, số lượng từng loại, ID và trạng thái bốn tài khoản Auth. Đăng nhập thật trong emulator. Chuyến thử có 10 hoạt động, tổng chung 3.200.000 + 480.000 + 320.000 + 220.000 = 4.220.000 ₫. Giữ nguyên sổ và liên kết. Thử nâng cấp bằng ghi priority tùy chọn lên một hoạt động cũ, gửi lại cùng biên nhận, chỉ tăng một phiên bản và một tài liệu. Phát lại sau khôi phục không ghi trùng. Không có migration cưỡng bức.

Giới hạn diễn tập là bộ dữ liệu tổng hợp, không có ghi đồng thời lúc sao lưu. Kiểm tra nội dung nghiệp vụ và khóa liên kết, không so metadata updateTime, trạng thái kết nối cũ hoặc đối tượng ngoài Firestore. Tách thiết bị cũ khỏi vùng khôi phục và yêu cầu đọc lại phiên bản quyền. Không hạ backend cũ trên sổ tài chính mới. Nếu có giao dịch sau mốc sao lưu, giữ bản mới ở vùng riêng để đối chiếu và xử lý qua biên nhận. Không dùng bản cũ ghi đè dữ liệu đang hoạt động.

## Quyền quản lý hai nhóm · 23/12/2026 · 54117553

[Ca T13 và phần rời nhóm của T21](members/result.json) có bốn phiên. Lời mời ghi đúng 48 giờ, khi mô phỏng quá hạn trả 410. Gửi nhận hai lần chỉ sinh một quyền. Kiểm rời, mời lại đúng vai và [thu hồi từ màn hình cũ](members/stale.png). [Chuyển chủ](members/transfer.png) giữ nguyên sổ. [Mất kết nối khi rời chat](members/chat-retry.png) không ghi, bấm lại thành công, tab xem bài đóng nội dung và lịch còn nguyên.

Khi bật TRIPMATE_MEMBER_PRECONDITIONS=on ở demo, năm lệnh thay đổi thiếu phiên bản trả 409. Chủ xem danh sách có người tham gia sẽ tốn thêm một lần đọc hội thoại do mình tạo mỗi trang. Chỉ gửi phiên bản chat cho chủ khi đúng thành viên thuộc nhóm đó. Khi có thể gỡ cả hai, ô gỡ chat ban đầu không chọn. [Chủ chọn cả hai](members/both.png) mới gửi điều kiện cho cả hai trong một giao dịch. Thiếu phiên bản chat hoặc dùng bản cũ thì không đổi bên nào. Đúng cả hai thì chuyến và chat cùng trả 404 cho tài khoản bị gỡ.

Bật sau khi client hỗ trợ đọc lại danh sách và gửi phiên bản. Client cũ cần cập nhật để tiếp tục các thao tác quản trị. Giữ chức năng đọc khi khóa các thao tác ghi cũ. Không tắt điều kiện trên dữ liệu đang có nhiều phiên ghi, vì sẽ mở lại rủi ro xác nhận cũ ghi lên lượt tham gia mới. Ngoài demo chưa đổi mặc định. Không thay đổi vai trò trên dữ liệu thật.

## Nguồn cẩm nang cũ · 23/12/2026 · 368b45aa

Chạy lại bốn lần khởi động trong check-m5-restore.ps1 với một bản sao ba điểm của người đồng hành. [Trước](migration/old.json) và [sau khi quay lui](migration/rollback.json) có cùng dấu kiểm nội dung của 155 tài liệu. Bản cũ cho phép thành viên đọc trường source trên đầu chuyến. [Bản mới](migration/new.json) và [bản phục hồi mới](migration/forward.json) có cùng 157 tài liệu, gồm một biên nhận và một liên kết nguồn riêng. Đọc thử thấy đúng một mục cần chuyển. Giao dịch chuyển một lần, thử lại không ghi thêm. Sau phục hồi, tác giả gỡ cẩm nang. Phiên còn lại mất tên và liên kết nguồn nhưng giữ nguyên cả ba hoạt động.

Phạm vi chỉ là dữ liệu demo với bản sao v1 có nguồn hợp lệ. Nếu có bản cũ ngoài demo, cần kiểm kê cả bản thiếu nguồn và lệch phiên bản, chặn đọc trực tiếp trường cũ trước khi mở rộng, sao lưu, đối soát quyền và xin duyệt riêng. Khôi phục bản cũ cũng phục hồi rủi ro đọc trường cũ. Không mở truy cập vào vùng khôi phục đó.

## Chạy lại trên 54117553 · 23/12/2026

- [Đà Lạt 26–27/12](journey/result.json) trên Edge 159, múi giờ TP.HCM. [Tìm hồ](journey/lake-search.png) → [bài của An](journey/post.png) → [chọn sai ngày](journey/outside.png) → [ý tưởng](journey/ideas.png) → [xem chồng 45 phút](journey/breakfast-options.png). Dời ăn sáng có xác nhận, tải lại còn giờ và lịch sử. Lúc 07:40 ngày khởi hành, [350 px](journey/today-350.png), [390 px](journey/today-390.png), [768 px](journey/today-768.png), [1280 px](journey/today-1280.png) và [1440 px](journey/today-1440.png) hiện đúng Hồ Xuân Hương và bữa sáng 09:15. Ghi [125.000 ₫ riêng](journey/private.png) và kiểm phiên thứ hai. Chạy check-m1.ps1 -Case flow.
- [Kết quả đo](film/result.json) với -Case film theo phương pháp M1. [390 px](film/load-390.webm) Cộng đồng 0,0881 cả lạnh và ấm. [1440 px](film/load-1440.webm) 0,0319 và 0,0325. Khám phá bằng 0 ở cả bốn lượt. Có 35 tài nguyên từ cache ở mỗi lượt ấm. Không tràn ngang. Đây là CLS trong phòng thử trên Edge, mỗi ô một lượt.
- Sau khi thêm điều kiện phiên bản quản trị, các ca [mine](regression/mine.json), [rounds](regression/rounds.json), [access](regression/access.json) và [inbox](regression/inbox.json) kiểm lại quyền sau rời, phiếu cũ, đổi tài khoản, mất quyền và gửi hai lần chỉ giao một tin. Dùng chính tên ca sau -Case, mỗi ca trên một bộ giả lập trống.

Cài sạch 54117553. Giải nén git archive 54117553:src vào thư mục trống ngoài repo. Dùng Node 24.19.0, npm 11.17.0, npm ci --offline --no-audit --no-fund với bộ nhớ đệm sẵn có, 499 gói. [Lệnh và cảnh báo](clean/build.txt) gồm ba nhóm gói đã cũ và hai postinstall chưa cấp quyền. Không tự thay đổi quyền cài đặt. Tạo lại OpenAPI, so dấu kiểm file, chạy typecheck, lint và build. Trong Auth và Firestore giả lập, chạy npm test tại thư mục mới, [129 web + 8 môi trường + 85 API](clean/tests.txt) và kiểm đồng bộ token đều qua. CLI Firebase và JDK 21 lấy từ máy thử. Thay đổi kiểm quyền xuất sau mốc này cần kiểm lại.

## Xóa một tài khoản thử · 23/12/2026 · 620f2564

[Ca account](account/result.json) phát hiện phiên hợp lệ còn lấy được hồ sơ cá nhân khi nhân viên xử lý yêu cầu đã khóa quyền thành viên. Sửa GET /v1/account/export để kiểm quyền trên từng trang. Chi phí tăng một lần đọc thành viên mỗi trang xuất. Đã xác minh 200 khi còn hoạt động, 403 ngay sau begin và 401 sau khi thu hồi phiên. Không áp dụng hạn chế này cho tra cứu tiến độ bằng mã. Khoản riêng của người rời chuyến vẫn thuộc tài khoản còn hoạt động.

Dùng -Case account với một tài khoản tổng hợp không có chuyến hay cuộc trò chuyện. Đặt lại mật khẩu bằng hộp OTP cục bộ, kiểm hệ thống, sáng, tối, hai ngôn ngữ, bỏ chặn và xuất 15 nhóm. [Mất mạng](account/interrupted.png) không tải tệp dở. Nhập sai OTP không tạo yêu cầu, xác minh lại giữ mã cũ. Đăng xuất, tra cứu [đã gửi](account/tracking.png), [đang xử lý](account/processing.png), [hoàn tất](account/completed.png). Từ chối ghi nhận hoàn tất sớm. Xác minh lặp begin và complete an toàn. Chỉ xóa Auth, hồ sơ, tư cách thành viên và cây dữ liệu tài khoản thử trong emulator. Không thử xóa tài khoản thật, tệp ở nhà cung cấp ngoài, dữ liệu chung hoặc quyết định lưu giữ.

## Đọc, ghi và theo dõi · 23/12/2026 · c03ba3f5

[Ca usage](usage/result.json) chạy check-m1.ps1 -Case usage. Đo riêng API Hono trong tiến trình dùng cùng Auth, Firestore và ba tài khoản trên demo. Đếm qua SDK Admin trong bài kiểm, không gắn đo lường vào ứng dụng. refs gồm cả tài liệu không tồn tại. results là số tài liệu truy vấn trả về, không tính vào refs. writes đếm thao tác gửi trong commit. bytes ở API là độ dài JSON UTF-8.

| Thao tác | Tham chiếu trực tiếp | Truy vấn | Dòng trả về từ truy vấn | Ghi |
|---|---:|---:|---:|---:|
| Cộng đồng | 22 | 3 | 10 | 0 |
| Danh sách chuyến | 3 | 1 | 2 | 0 |
| Chi tiết | 3 | 0 | 0 | 0 |
| Thành viên, mỗi vai chủ hoặc bạn đồng hành | 10 | 1 | 2 | 0 |
| Tổng chi, chủ chuyến | 9 | 2 | 2 | 0 |
| Tổng chi, Viewer bị từ chối | 5 | 0 | 0 | 0 |
| Ghi riêng 125.000 ₫ | 8 | 0 | 0 | 4 |
| Thử lại | 6 | 0 | 0 | 0 |

Mở và rời Thành viên 3 lần bằng điều hướng web. Qua giao thức trình duyệt, thấy 3 lần đăng ký và 3 lần hủy theo dõi tài liệu chuyến. Cao nhất một, sau mỗi lần rời còn 0. Tổng 21 phản hồi ảnh hoàn tất, 1.800.731 byte trên tuyến thử qua Chuyến, Cộng đồng và Khám phá. Tính cả cache và biểu tượng nếu trình duyệt ghi nhận là ảnh. Không lưu URL riêng, token hoặc nội dung yêu cầu. Đây là mẫu nhỏ để so hồi quy. Không suy ra hóa đơn, số mục index quét, chi phí rules hay số kết nối ở quy mô thật.

[Lần đo bổ sung](film/sources.json) vẫn dưới 0,1. Ở 390 px, hàng bài viết tại mép dưới rời khung khi tải, hàng Story và nút soạn dịch trong vùng đã giữ chỗ. Đỉnh 0,0881. Giữ cảnh báo P2 cho trường hợp đổi chiều cao nội dung hoặc dùng cỡ chữ lớn, đặc biệt khi gợi ý cẩm nang tải trễ.

## Xác minh lại sau sửa quyền · 23/12/2026 · 620f2564

[Build sạch lần hai](clean2/build.txt) từ git archive 620f2564:src, cùng quy trình và bộ nhớ đệm như trên, ở thư mục trống khác. OpenAPI khớp, typecheck, lint, build qua. [222 kiểm thử và kiểm token](clean2/tests.txt) đều qua, gồm kiểm 403 với hồ sơ, tin nhắn và bản riêng khi đang xử lý xóa. Các thay đổi công cụ QA sau đây được kiểm riêng.

## Rà soát T01–T26 · 23/12/2026 · dfb354f6

Trong [TRACE](../../TRACE.csv), lọc ID bắt đầu bằng M5.20261223.QA. để xem từng ca, điều kiện gốc, cách chạy và đường dẫn kết quả. Mỗi tên sau -Case chạy riêng. Đã kiểm tra tệp kết quả tồn tại, đọc được và không ghi lỗi ở các ca trình duyệt. Đây là đối chiếu bằng chứng M1–M5 theo chức năng, không phải 26 lượt chạy mới trên cùng một commit. Không thay đổi các dòng M0.

Bổ sung [T07](saved/result.json) trên bản build. Chọn bốn điểm, trong đó một điểm đã có. [Giả lập mất kết nối khi xác nhận](saved/disconnected.png) bằng chặn yêu cầu ghi, kiểm phiên bản lịch không tăng. Phiên thứ hai bỏ lưu một điểm. Thử lại cùng mã nhận 403. [Loại điểm vừa mất quyền](saved/removed.png), giữ ngày đã chọn, thêm đúng hai điểm, phát lại và tải lại không nhân đôi.

25 ca có bằng chứng đạt ở phạm vi demo. T24 còn một phần. Đã kiểm nhập liên kết, ước tính tự nhập, không tự ghi, không có nguồn thời tiết, mở phương án mưa và chọn hành lý. Không có dịch vụ dự báo trong demo để mô phỏng phản hồi nhà cung cấp bị lỗi. Giữ nhãn chưa có dự báo, không thêm dịch vụ, không dùng AI/OCR. Đây là kết quả ca kiểm, không phải tỷ lệ hoàn thành mọi yêu cầu trong Master Goal.

## Bổ sung T24 · 23/12/2026 · f8fbeb82

[Ca phases](phases/result.json) bổ sung đường đọc bản tin mô phỏng chỉ khi build device-review trên demo và có VITE_TRIPMATE_LOCAL_OUTLOOK=on. Script bật cờ khi chạy -Case phases. Không có tệp thời tiết hay nhà cung cấp mới trong bản phát hành. Khi bấm kiểm tra, trình duyệt chỉ lấy một đường dẫn cố định cùng origin, không gửi điểm đến, token, cookie hay URL nguồn. Không ghi lịch, không lưu kết quả.

[Ở 350 px](phases/outlook-down.png), giả lập 503 vẫn giữ giờ tự tính 07:45 và đường vào Ý tưởng, bình chọn. Bấm thử lại bỏ qua bản tin quá hạn, sai nơi, sai ngày và tỷ lệ ngoài khoảng. Dữ liệu mẫu hợp lệ có nhãn mô phỏng. Khi mất mạng, xóa tỷ lệ cũ. Phiên bản lịch giữ nguyên. T24 đạt trong phạm vi kiểm thử đã duyệt, cùng với các ca maplink, weekend, manualplan, prep đã dẫn trong TRACE. Không kết luận về độ chính xác của nhà cung cấp. Kết quả mới nhất của 26 ca là 26 PASS trên demo, giữ nguyên lịch sử dòng PARTIAL để đối chiếu.

## Hôm nay với lịch sử dài · X07 · 23/12/2026 · a3bd20a2 và bc17bb95

Một tài khoản chưa chọn chuyến chỉ tự tìm trong hai trang đầu. Nếu 99 chuyến đã qua đứng trước chuyến đang đi theo mã, người dùng phải tự tìm qua nhiều trang. [Lần chạy mới](directory/result.json) dùng Edge với chủ và bạn đồng hành. Mở [Hôm nay ở 00:15](directory/today-100.png) giờ TP.HCM ngày 26/12, khi UTC còn là 25/12. Cả 2, 20 và 100 chuyến đều tìm được đúng chuyến bằng một GET danh sách. Đã kiểm [chọn lại lịch cũ](directory/preferred.png), tải lại, đổi ngày, kết thúc linh hoạt theo điểm cuối, chuyển Viewer rồi Editor, gỡ quyền và cố tình đặt lại chỉ mục lỗi thời. Chuyến bị gỡ không xuất hiện theo gợi ý và API chi tiết trả 404. Chạy check-m1.ps1 -Case directory.

| Số chuyến | Chủ, tham chiếu cũ → mới | Bạn đồng hành, cũ → mới | Tài liệu trả từ truy vấn cũ → mới |
|---:|---:|---:|---:|
| 2 | 3 → 3 | 7 → 7 | 2 → 2 |
| 20 | 21 → 21 | 43 → 43 | 20 → 21 |
| 100 | 42 → 22 | 86 → 45 | 40 → 21 |

Cột cũ đo cùng API không có tham số ngày, tối đa hai trang, ở 100 chuyến không tìm thấy. Cột mới tính cả kiểm tư cách thành viên. Mỗi trang đầu đủ 20 có thêm hai truy vấn. Tại 100 chuyến, tổng phản hồi bạn đồng hành từ 9.785 xuống 5.185 byte JSON. Không cộng chi phí quét index thật. Mỗi lần đổi khoảng ngày ghi thêm tối đa 20 con trỏ. Với ngày kết thúc chưa chốt, kiểm lại nhóm trước thao tác có thể đổi ngày cuối. Không thêm bước ghi khi nhập chi phí.

- Bật TRIPMATE_TODAY_INDEX=on chỉ trong emulator demo. Client demo gửi today theo ngày UTC. Máy chủ tìm tối đa 8 mục giao khoảng ±1 ngày UTC và 2 mục sau đó. Chọn chính xác theo múi giờ IANA của chuyến ở client. Ngày gợi ý không phải bằng chứng quyền. Giữ lựa chọn cụ thể, cursor danh sách thường và nút tải thêm. Nhiều hơn 8 chuyến gần nhau, con trỏ cũ hoặc thiếu chỉ mục vẫn có thể cần chọn tay.
- Chỉ mục ghép throughDay, fromDay nằm trong cấu hình Firestore của repo. Thư mục beta2Accounts/{uid}/trips chỉ lưu mã và khoảng ngày, không cấp quyền SDK đọc thêm. Chưa triển khai index từ xa. Tắt gợi ý bằng VITE_TRIPMATE_TODAY_INDEX=off rồi build lại. Tắt cờ API sẽ ngừng cập nhật và đọc gợi ý. Kiểm kê và tạo lại khoảng ngày trước khi bật lại.
- check-m5-restore.ps1 xác minh [bản cũ](directory/old.json), [mới](directory/new.json), [quay lui](directory/rollback.json) và [phục hồi mới](directory/forward.json). Trên chuyến mẫu ba người, đọc thử có 2 bản ghi cần bổ sung, không tạo cho Viewer, lặp 0 ghi. Hai cặp 155 và 157 tài liệu khớp dấu kiểm từng cặp. Không sửa dữ liệu ngoài demo.

### Hồi quy sau đổi chỉ mục · 23/12/2026 · bc17bb95

Chạy lần lượt bằng check-m1.ps1 -Case với Edge, Auth và Firestore demo. Mỗi liên kết là một kết quả JSON trên build trước thay đổi biểu mẫu chia chi phí.

- [rounds](directory/rounds.json) chốt, mở lại, khóa lịch, chuyển chủ, phiếu cũ trả 409. [members](directory/members.json) kiểm cả thu hồi quyền trò chuyện riêng và đồng thời với chuyến, giữ nguyên tài liệu chi phí khi chuyển chủ.
- [mine](directory/mine.json) trả quỹ 50.000 ₫, giữ số dư khi tranh chấp, một xác nhận thắng, một 409. Sau khi bị chặn hoặc chuyển Viewer, ngay cả trang tiếp và yêu cầu thử lại bị từ chối. [access](directory/access.json) kiểm đổi tài khoản, thu hồi và bản độc lập.
- [usage](directory/usage.json) ghi riêng 4 lần ghi ở cấp SDK, phát lại cùng lệnh không ghi thêm. Ba lần vào và ra màn hình có 3 lượt đăng ký và 3 lượt hủy, đỉnh đồng thời bằng 1. Không suy ra mức phí thực tế.

## Phần chia thay đổi trong lúc nhập · 23/12/2026 · 16980444

Trước đây, khi không đánh dấu từng người, biểu mẫu gửi danh sách rỗng. Máy chủ hiểu là tất cả người đủ điều kiện vào thời điểm ghi, có thể khác người vừa hiển thị. Web hiện yêu cầu có danh sách khi ghi chung và gửi đúng mã của từng người. Máy chủ kiểm lại quyền trong transaction. Giữ hành vi của lệnh đã gửi, biên nhận cũ và API cho client cũ. Bản web cũ gửi danh sách rỗng vẫn có rủi ro trên. Khi thử nâng cấp nên đóng tab cũ và nạp lại web trước khi ghi khoản chung mới.

Chạy check-m1.ps1 -Case finance. [Kết quả](finance/result.json) gồm 4 người khi mở, người thứ 5 có quyền sau đó, chỉ 4 người bị tính. Khi mở lại, 5 người có quyền, một người hết hạn trong lúc nhập, 422 giữ nguyên tổng. [Biểu mẫu](finance/review-split.png) vẫn có 125.000 ₫, hiển thị lại 4 người và cảnh báo. Chỉ lần lưu tiếp theo mới tăng tổng đúng 125.000 ₫. Đã kiểm lại vai trò, 2 phiên xác nhận song song, hủy, tranh chấp, điều chỉnh và giữ nguyên sổ cũ.

## Tên điều khiển và bàn phím · D03.05 · 23/12/2026 · 43c49db7

[Trước](a11y-before/result.json) có 144 lượt phần tử bị báo tên truy cập khác nội dung hiển thị trong 24/44 trạng thái, có tính lặp theo giao diện và kích thước. [Sau](a11y/result.json) còn 0 lượt bị báo, 0 trang tràn ngang. Chạy check-m1.ps1 -Case a11y ở đúng commit này, dùng axe-core 4.14.1 và Edge 159. Mười trang cùng menu Tạo, 1440 và 390 px, sáng và tối, giảm chuyển động. Enter mở, Escape đóng và trả focus. Bỏ qua điều hướng rồi Tab đặt focus trong main. [Tương phản hệ thống](a11y/contrast-390-light.png) cho thấy nút đang chọn cao 44 px và viền 3 px.

Máy quét để lại quy tắc chưa kết luận ở 34 trạng thái, chủ yếu do nền có ảnh, lớp phủ hoặc chuyển màu. Tên danh sách chat cần vai trò cụ thể. Nút đánh dấu trên ảnh khó thấy khi trình duyệt bỏ nền chuyển màu trong chế độ màu hệ thống. Còn đo tiếp, không suy ra toàn bộ sản phẩm đạt WCAG.

## Bản Git sạch · 149bc42a · 23/12/2026

[Nhật ký dựng rút gọn](clean5/build.txt) và [kết quả kiểm thử](clean5/tests.txt). Git archive của 149bc42a:src trong thư mục tạm mới, Node 24.19.0, npm 11.17.0, npm ci --offline --no-audit --no-fund theo lock với cache cục bộ. Đã kiểm hash OpenAPI trước sau sinh lại, typecheck, lint, build web và API. Chạy npm test trong bản giải nén với CLI Firebase đã chuẩn bị ở workspace gốc, JDK 21 và Auth, Firestore mới trên demo. Kết quả 131 web + 8 cấu hình + 85 API = 224 ca qua, sync.mjs --check qua. Gói phụ thuộc có cảnh báo deprecated và hai postinstall chưa có trong allowScripts. Không thay cấu hình phê duyệt cài đặt. Đây là thử cài đặt từ cache, không phải máy trắng chưa có công cụ.

## Kiểm tra chữ trên nền ảnh · 23/12/2026 · 149bc42a, 05d92257

Mở rộng a11y lên 11 trang và menu Tạo, 48 trạng thái. Đo bổ sung cho các mục mà axe không đọc được màu nền bằng cách giữ nguyên bố cục, lần lượt lấy nền dưới chữ và hai mặt nạ chữ đen, trắng. Chỉ xét điểm ảnh có chênh lệch ít nhất 140 trên cả ba kênh để tránh viền chữ. Tính tỉ lệ giữa màu chữ CSS và độ chói nền sRGB. Đây là kiểm tra bổ sung với ảnh trong tập thử. Vẫn giữ quy tắc chưa kết luận trong báo cáo.

- [Trước](contrast-before/result.json) có 6 trạng thái dưới ngưỡng. [Chuyến đang đi](contrast-before/trips-1440-light.png) thấp nhất 4,318 và [phần trăm ngân sách](contrast-before/expenses-390-dark.png) thấp nhất trên điện thoại là 3,683, trên desktop là 3,466.
- [Sau](contrast/result.json) có 0 vi phạm axe, 0 tràn ngang trong 48 trạng thái. Kiểm được 96/185 lượt chữ có nền chưa xác định ngay ở khung đầu. Giá trị nhỏ nhất trong các mẫu [thẻ chuyến](contrast/trips-1440-light.png) là 6,347 và [chi phí](contrast/expenses-390-dark.png) là 6,520. Không coi 89 lượt chưa đo là đạt.
- [Bộ lọc thông báo](contrast/notices-390-light.png) cao 44 px, qua đủ 7 mục bằng Tab. Mục cuối giữ focus khi bấm Enter, nhìn trọn cả ở desktop và điện thoại. [Màu hệ thống](contrast/contrast-390-dark.png) có viền và nền phân biệt nút đã lưu. [Thời điểm bài viết](contrast/time-390-dark.png) mở bằng Enter hoặc nhấn chuột, Escape hoặc rời focus để thu gọn. Hai test mới qua ngày đầu năm theo lịch cục bộ và nhãn thời gian ngắn. [Dải biểu tượng](contrast/logo-1440-light.png) dùng cùng SVG trong sản phẩm, đặt cạnh nhau ở 16, 28, 32, 36 px trong lúc chạy kiểm thử.

### Kiểm tra bổ sung ở phần phải cuộn · 4af80624

[Đo lại toàn bộ](contrast/scroll.json) với -Case a11y. Vẫn 48/48 trạng thái, 0 vi phạm axe, 0 trang tràn. Quy tắc còn lại cần xem xét là color-contrast ở 32 trạng thái. Đã cuộn từng vùng tới chữ chưa đo và trả vị trí sau lấy mẫu. 185/185 lượt gồm cả phần lặp theo trạng thái đều có mẫu chữ. Mức thấp nhất 5,468. Không thay kết luận của axe bằng chứng nhận WCAG. Chưa thử trên thiết bị thật hoặc nghe bằng phần mềm đọc màn hình.

### Lập danh sách tệp cần xem lại · B02 · 4af80624

Chạy trong src với cùng biến kiểm tra ở [hướng dẫn](ban-giao.md) và emulator trống, thay lệnh npm test trong emulators:exec bằng `node --experimental-strip-types scripts/check-m5-media-review.mjs`. Script từ chối dự án khác. Phần tạo fixture chỉ ghi dữ liệu thử tạm. Bước lập báo cáo dùng transaction chỉ đọc, không có mã xóa hay kết nối kho đối tượng. [Kết quả](media-review/result.json) gồm 15 hàng chia 4+4+4+3. Sáu hàng đã liên kết hoặc đang gỡ, hai còn mới, một sai kiểu, năm có tham chiếu ngược từ vị trí tải mới, bài, Story, kỷ niệm và quyền album. Còn một hàng cần xem lại. Chạy hai lần cho kết quả giống nhau, khi gắn vào bài thì còn 0. Mọi phiên bản metadata giữ nguyên. Bảy ngày là ngưỡng minh họa riêng cho fixture, không phải thời hạn xóa được duyệt. Có thể còn nháp cục bộ hoặc tệp ngoài DB. Không dùng báo cáo để cho phép xóa.

### Chuyển động và tải trang · 55c74f0a

[Ca frame](frame/result.json) có 16 cấu hình gồm ba mức mô phỏng thu hẹp viewport tương ứng 125/150/200%, kiểm cả [xoay ngang](frame/rotated.png). Kiểm thêm 4 trường hợp ở 390 và 1440 px. CSS tính được nút đổi góc trong 160 ms, menu mở trong 155 ms. Khi giảm chuyển động, nút về 0 ms, menu không chạy animation. Đóng rồi mở và đóng liên tiếp vẫn trả focus đúng, góc cuối 0°, không còn chuyển động chạy. Đây là thời lượng CSS, không đo số khung hình thực tế.

[Ca film](paint-film/result.json) trên bản mới nhất sau thay đổi thời điểm đăng. Lạnh và ấm ở [390 px](paint-film/load-390.webm) có tổng điểm dịch chuyển Cộng đồng 0,08922. Ở [1440 px](paint-film/load-1440.webm) là 0,03250. Khám phá đạt 0 ở cả bốn lượt. Vẫn còn xê dịch ở đầu bảng tin mobile. Nên đo lại nếu đổi kích thước hàng Story hoặc thông tin tác giả.

### Cùng tên trong một miền và quyền xem hồ sơ · 961919ab

Chạy -Case towns. Hai điểm giả cùng tên ở Đà Lạt và Phú Quốc có liên kết riêng. Chọn Phú Quốc rồi Back giữ đúng từ khóa và miền, không lẫn Hà Nội. [Trước](towns/narrow.png) ô tìm kiếm bị thu hẹp. [Sau](towns/same-region.png) khi mở bộ lọc, từ khóa dùng đủ chiều ngang, vùng ở hàng kế. [320 px](towns/region-320.png) vẫn nhìn thấy kết quả. [Số đo](towns/result.json) đủ 320, 350, 390, 430 px, không tràn. Tập 61 điểm tạm chia 20+20+20+1, không trùng. Hình thử lấy từ tài sản địa phương, không tạo địa điểm mới trong danh mục.

Chạy -Case profile với 43 bài bổ sung trong emulator và một phiên đọc độc lập. [Kiểm tra](profile/result.json) khi đang theo dõi, số bài tải lũy kế 19, 39, 46. Sau bỏ theo dõi, [còn 13, 26, 30](profile/pages-after.png). Chỉ hiện tổng sau trang cuối, không trùng, không hiện bài riêng, ảnh bị thu hồi trả 404. Thử thêm lúc đang mở ảnh, lúc chờ tải lại và chặn hai chiều. Kết quả phân trang sau thay đổi quan hệ được đo khi mở lại hồ sơ. Chưa đo độ trễ cập nhật mọi thẻ trong một phiên đọc thụ động.

### Hồi quy sau đổi nhãn và tìm kiếm · 43c49db7, 961919ab

Các ca độc lập -Case [members](labels/members.json), [flow](labels/journey.json), [inbox](labels/inbox.json), [pin](labels/pin.json), [stories](labels/stories.json), [handoff](labels/handoff.json) đã qua khi avatar dùng tên và vai trò truy cập mới. Sau thay đổi chiều rộng ô tìm kiếm, ca [filters](labels/filters.json) kiểm lại chủ đề, nơi đến, ngân sách, Back và xóa lọc. Không dùng ảnh của lần trước làm bằng chứng cho kích thước đã đổi.

### Đổi lịch khi còn phiếu · S03 · 9943029a

Chạy -Case together, [kết quả](together/result.json) và [xem trước](together/zone-poll.png). Sau ba xác nhận và sáu lần thử lại, bốn số dư đều về 0. Tạo vòng tiếp và ghi phiếu. Xem trước 28–29/12 ở Asia/Tokyo, nhắc riêng từ 24 sang 26/12. Hạn hủy cố định vẫn là 21/12 theo Asia/Ho_Chi_Minh. Mã, liên hệ và ghi chú không xuất hiện. Thoát xem trước, gửi thay đổi qua API, phát lại đúng lệnh và gửi thêm từ phiên giữ phiên bản cũ. Chỉ tăng một phiên bản, phiên cũ nhận 409. Cả vòng, phiếu, hạn và số dư không đổi. Người khác đọc danh sách đặt chỗ riêng rỗng.

### Khôi phục nháp và phản hồi đồng thời · S01 · d4a73bed, 99526a02

Chạy -Case community. [Ở 350 px](community/photo-error.png), tệp WebP thứ ba chứa dữ liệu hỏng. Chặn xem trước, lưu và đăng khi chưa xử lý được. Thử lại không đổi nội dung. Kiểm tọa độ nút bỏ nằm trọn dải ảnh trước khi thao tác. Chỉ bỏ ảnh 3, lưu nháp, mở tab mới trong cùng hồ sơ trình duyệt. [Hai ảnh mở lại](community/restored-photos.png) có mô tả đúng thứ tự. Ảnh chụp khi hiệu ứng xuất hiện còn chạy. Ca kiểm đo cả naturalWidth và alt.

[Ba phiên thuộc hai tài khoản](community/result.json) cùng thích, hai phiên của cùng một người cùng bỏ thích. Từ 0 lên 2, xuống 1, về 0. Sau khi tác giả gỡ, ảnh, thả tim và thêm từ bình luận đều bị từ chối 404. Cùng [kiểm ẩn bài và báo cáo](../m1/hide/result.json), [đổi quyền tác giả](../m1/edit-post/result.json) và [chặn trong hộp thư](labels/inbox.json). Quyền quản trị ở đây giới hạn trong vai trò đã có. Báo cáo vào hàng đợi thử. Không tạo quyền kiểm duyệt toàn hệ thống. Ca community có một sự kiện media-cleanup-pending khi kho ngoài không kết nối. Không suy ra tệp vật lý đã được xóa từ việc ứng dụng chặn truy cập.

### Nguồn ảnh địa điểm · D02.05 · 23/12/2026 · 99526a02

Kiểm 10 trang nguồn Wikimedia Commons dưới đây, so tác giả và giấy phép với [ghi công](../../../../src/apps/web/public/assets/catalog/CREDITS.txt) và [9 mục trong danh mục](../../../../src/services/api/src/catalog.ts). Ảnh Hội An buổi tối là ảnh bổ sung. Đã xem từng ảnh nhỏ. Đọc kích thước trong src bằng sharp(tênTệp).metadata() với hai đuôi .webp và -thumb.webp. Bản WebP đã đổi kích thước và mã hóa lại theo ghi công. Các kích thước làm tròn theo pixel. Thẻ chi tiết dẫn tới nguồn khi ảnh hiển thị. Phạm vi chỉ gồm tài sản địa điểm đang dùng trong bản thử, không suy rộng cho ảnh do người dùng tải lên.

| Nguồn gốc | Tệp nhỏ | Tác giả | Giấy phép được ghi | WebP lớn, nhỏ (px) |
|---|---|---|---|---|
| [Ngọ Môn](https://commons.wikimedia.org/wiki/File:Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_01.jpg) | [dai-noi](../../../../src/apps/web/public/assets/catalog/dai-noi-thumb.webp) | Chainwit. | CC BY 4.0 | 1350×1013, 300×225 |
| [Thiên Mụ](https://commons.wikimedia.org/wiki/File:Hue_ThienMuPagoda.JPG) | [thien-mu](../../../../src/apps/web/public/assets/catalog/thien-mu-thumb.webp) | Daniel6651 | CC BY-SA 1.0 | 338×506, 300×449 |
| [Hội An](https://commons.wikimedia.org/wiki/File:Lanterns_in_Hoi_An_1.jpg) | [hoi-an](../../../../src/apps/web/public/assets/catalog/hoi-an-thumb.webp) | Christophe95 | CC BY-SA 4.0 | 1440×1080, 640×480 |
| [Hội An buổi tối](https://commons.wikimedia.org/wiki/File:Lanterns_in_Hoi_An_4.jpg) | [hoi-an-evening](../../../../src/apps/web/public/assets/catalog/hoi-an-evening-thumb.webp) | Christophe95 | CC BY-SA 4.0 | 1440×1080, 640×480 |
| [Sơn Trà](https://commons.wikimedia.org/wiki/File:Da_Nang_and_the_Son_Tra_Peninsula.jpg) | [son-tra](../../../../src/apps/web/public/assets/catalog/son-tra-thumb.webp) | Christophe95 | CC BY-SA 4.0 | 960×720, 640×480 |
| [Hồ Xuân Hương](https://commons.wikimedia.org/wiki/File:Da_Lat_-_Xuan_Huong_Lake.jpg) | [da-lat](../../../../src/apps/web/public/assets/catalog/da-lat-thumb.webp) | P. Hughes | CC BY 4.0 | 960×638, 640×426 |
| [Hạ Long](https://commons.wikimedia.org/wiki/File:Ha_Long_Bay_-_Halong1419.jpg) | [ha-long](../../../../src/apps/web/public/assets/catalog/ha-long-thumb.webp) | lumoplank | CC0 1.0 | 960×640, 640×426 |
| [Hỏa Lò](https://commons.wikimedia.org/wiki/File:H%E1%BB%8Fa_L%C3%B2_Prison.jpg) | [hoa-lo](../../../../src/apps/web/public/assets/catalog/hoa-lo-thumb.webp) | Christophe95 | CC BY-SA 4.0 | 1280×960, 420×315 |
| [Dinh Độc Lập](https://commons.wikimedia.org/wiki/File:Ho_Chi_Minh_City_-_Independence_Palace.jpg) | [dinh-doc-lap](../../../../src/apps/web/public/assets/catalog/dinh-doc-lap-thumb.webp) | P. Hughes | CC BY 4.0 | 1280×843, 420×277 |
| [Bãi Sao](https://commons.wikimedia.org/wiki/File:Bai-sao-phu-quoc-tuonglamphotos.jpg) | [bai-sao](../../../../src/apps/web/public/assets/catalog/bai-sao-thumb.webp) | Trantuonglam | CC BY-SA 4.0 | 1280×720, 420×236 |

### Kiểm lại từ thư mục mới · 99526a02 · 23/12/2026

[Nhật ký dựng](clean8/build.txt) và [kết quả](clean8/tests.txt). Lặp quy trình clean5 với git archive 99526a02:src, thư mục mới, 499 gói từ lock và cache. OpenAPI giữ nguyên hash, kiểm kiểu, lint, dựng web và API thành công. 131 ca web, 8 cấu hình, 85 API qua, đồng bộ token thành công. Vẫn có cảnh báo phụ thuộc cũ và hai postinstall chưa có trong allowScripts. Firebase CLI chạy từ công cụ sẵn có ở repo gốc với Auth và Firestore tạm. [Smoke hai vai](labels/preview.json) chạy riêng tại workspace bằng -Case preview-smoke. Commit 9943029a tiếp theo chỉ bổ sung ca together. Không thay mã ứng dụng sau bản dựng này.

Đối chiếu các dòng M5.20261223.REVIEW trong TRACE với 152 ID gốc A, D, S, F, R, B và X. Có 138 PASS trong phạm vi từng dòng, 12 PARTIAL, hai dòng R03 ngoài phạm vi. Xem [điều kiện còn thiếu](ban-giao.md#những-mục-còn-mở-và-cách-xử-lý) trước khi xem xét nghiệm thu. Không coi đây là phê duyệt của chủ sản phẩm.

### Đồng bộ kiểu hiển thị · D02 · c5dd8823

Chạy [node scripts/check-m5-css.mjs](../../../../src/scripts/check-m5-css.mjs) trong src tại commit trên, với lịch sử Git chứa 1541ed1a và bộ phụ thuộc theo lock. [Kết quả](tokens/comparison.json) kiểm 14.998 khai báo trong 15 tệp CSS nhập qua main.tsx. Thay 689 giá trị bằng biến có cùng giá trị, thêm bốn độ đậm chữ 400/500/600/700. Bao gồm 110 cỡ chữ, 55 chiều cao dòng, 154 độ đậm, 87 bán kính, 4 chiều cao tối thiểu, hai thời lượng và các khoảng cách. Từng biến thay thế phải có đúng một định nghĩa tại gốc. Khi thế ngược giá trị và bỏ bốn biến mới, chỉ chuẩn hóa ký tự xuống dòng và số 0 đầu phần thập phân khi so giá trị. Nội dung còn lại trùng bản gốc. Không ép px về rem, không đổi kích thước riêng của ảnh hay bản đồ, không thay CSS của trang ngoại tuyến độc lập.

- [Ca a11y](tokens/a11y.json) qua 48 trạng thái, 185 lượt lấy mẫu, thấp nhất 5,468, không tràn hoặc vi phạm axe tự động. [Ca frame](tokens/frame.json) kiểm lại menu ở các chiều rộng, mức phóng, thao tác liên tiếp và giảm chuyển động.
- [Ca flow](tokens/flow.json) từ [tìm hồ](tokens/lake-search.png) đến [hai cách dời bữa sáng](tokens/breakfast-options.png) và [Hôm nay](tokens/today-390.png). [So 20 cặp ảnh cùng tên](tokens/compare-flow.json) giữa bộ journey lưu trước và lần chạy mới. Đọc RGB với sharp, changed đếm pixel khác ít nhất một kênh, max là chênh lớn nhất theo kênh, box bao các điểm chênh trên 50 theo trục x, y. 20 cặp cùng kích thước, 3 cặp cùng mọi pixel. 18 cặp có chênh lệch tối đa 35 trở xuống.
- Xem riêng [bài trước](journey/post.png), [bài sau](tokens/post.png), [ghim trước](journey/tip.png) và [ghim sau](tokens/tip.png). Vùng khác biệt lớn nằm ở hộp bình luận. Nhãn thời điểm và hàng tác giả đã thay đổi giữa hai bộ, một số dòng dịch vài pixel, vẫn nhìn thấy nút thao tác. Hai lần chụp cách nhau nhiều commit. Để cô lập phần đổi CSS dùng phép kiểm mã bên trên. Chưa có phê duyệt thẩm mỹ của chủ sản phẩm.

[Đo lại tải lạnh và ấm](tokens/film.json) bằng -Case film trên f8d7a75d. 390 px Cộng đồng 0,08922 ở cả hai lượt. 1440 px 0,03193 lạnh và 0,03250 ấm. Khám phá 0 cả bốn lượt. 35 tài nguyên lấy từ cache ở lượt ấm. Video paint-film phía trên thuộc lần đo trước. Không đổi mẫu số hoặc gộp thành phân vị.

### Đối chiếu chuyển động · D03 · c5dd8823

[Danh mục CSS](tokens/motion.csv) ghi tệp, dòng, điều kiện, selector và mức ưu tiên cho 98 khai báo animation, transition và scroll-behavior. Đếm khai báo từ 15 tệp import trong main.tsx bằng PostCSS, gồm cả lệnh tắt hiệu ứng. Có 71 khai báo theo no-preference và 14 theo reduce. Thời lượng cuối phụ thuộc quy tắc thắng ở mỗi phần tử. [Đặc tả M01–M27](../../ky-thuat.md) là mốc thiết kế. Bảng sau ghi cách kiểm các chỗ dễ nhầm.

| Hành động | Điều quan sát và cách thử ngắt |
|---|---|
| Chọn tab, lọc, xem chi tiết rồi Back | Kiểm từ khóa, vùng và ID điểm khi quay lại bằng [towns](towns/result.json). Kiểm vị trí ghim, ghi một lần và hoàn tác ở [pin](labels/pin.json). Các lớp thay màu khi con trỏ vào hoặc focus trong khoảng 140–160 ms. Focus phải có tức thì. |
| Mở Tạo rồi bấm Escape liên tục | Nút 0° → 45° với 160 ms, panel 155 ms. [Đo CSS](tokens/frame.json) cả khi tắt hiệu ứng. Không thêm khoảng chờ đóng. Khi mở hành động mới, lớp cũ nhường focus. Thời gian mở panel ngắn hơn đề xuất ban đầu. |
| Xem Story, mở bài, đổi ảnh, tải tệp | [Story](labels/stories.json) tạm dừng khi giữ, hết quyền khi quá hạn. Đồng hồ 8 giây trong journal.css dùng 8 nấc khi giảm chuyển động. Phân biệt thời gian hiển thị từng Story với hạn tồn tại 24 giờ. Lớp xem ảnh bài chi tiết tắt animation riêng, trang khác có fade theo selector. [Tệp lỗi](community/result.json) thử lại và đổi danh sách, hủy việc chờ danh sách cũ. |
| Thích, bỏ thích, bình luận, tin, phản hồi trễ | Ưu tiên phản hồi từ máy chủ. Kiểm số đếm cùng tài khoản và mất nguồn ở [community](community/result.json). Kiểm hai lần gửi một tin, không đánh dấu đã đọc khi tải trước ở [inbox](labels/inbox.json). Không chờ hết hoạt ảnh để bật lại lệnh. |
| Đổi thứ tự, lưu, đóng, lỗi, hoàn tác | Thẻ lịch có thể đổi vị trí và bóng trong 180 ms. [Ca arrange](../m1/arrange/result.json) kiểm khóa, hủy, phím và xung đột. Đối chiếu [xem trước dời lịch](together/result.json) và [hộp thoại nháp](community/result.json). Đơn vị đồng bộ là mã thao tác và phiên bản, hiệu ứng không sửa lịch. |
| Đổi theme và tải lại | [Kiểm chữ](tokens/a11y.json) lấy mẫu sau khi bố cục ổn định. Khi giảm chuyển động, tắt cuộn mượt, giới hạn thời lượng chuyển tiếp và không chạy hoạt ảnh mở hộp thoại. Chưa đo thời gian vẽ từng khung, chuyển động bàn phím ảo và hành vi trình đọc màn hình thật. |

### Gợi ý theo điểm đến · S02 · f8d7a75d

[Danh mục 9 điểm](places/catalog.csv) và [độ phủ 8 nơi đến theo nhu cầu](places/needs.csv). Trong src chạy `node --experimental-strip-types scripts/catalog-coverage.mjs` và thêm `--needs` cho bảng thứ hai. Chỉ số gợi ý tách khỏi số địa điểm có ghim. Đã có giới thiệu ở cả 9, vé ở 3, giờ ở 2. Cờ TRIPMATE_VISITOR_NOTES=off trả bản cũ không có notes và sameArea. Hai test trong [place-detail.test.ts](../../../../src/services/api/test/place-detail.test.ts) kiểm từng nơi, trạng thái tắt, nguồn, duy nhất theo chủ đề, không đổi bản ghi, giá hoặc giờ khi thêm gợi ý.

- [Đà Lạt](places/source-da-lat.png) giữ đi bộ, ăn sáng, cà phê, bổ sung [săn mây](https://vietnam.travel/things-to-do/chasing-gold-and-clouds-vietnam%E2%80%99s-best-september-escapes/) và [chỗ ở](https://vietnam.travel/things-to-do/8-things-to-do-in-dalat/). [Hội An](places/source-hoi-an.png) thêm khả năng [ở gần biển](https://vietnam.travel/things-to-do/the-best-ways-to-explore-the-ancient-town-of-hoi-an/). Nguồn do cơ quan du lịch giới thiệu. Việc có phòng, đường vào, thời tiết hoặc giá theo ngày cần kiểm riêng.
- Bảy mô tả mới dẫn trực tiếp đến thông tin về [Sơn Trà](https://vietnam.travel/things-to-do/da-nang-among-top-destinations-year-end-holiday-season/), [Hạ Long](https://vietnam.travel/things-to-do/what-to-do-in-ha-long-bay/), [Đại Nội và chùa Thiên Mụ](https://vietnam.travel/place-to-go/north-central-coast/hue/), [Hỏa Lò](https://hoalo.vn/Articles/7/26/trung-bay-ngoai-troi.html), [các phòng trong Dinh Độc Lập](https://dinhdoclap.gov.vn/doan-hoc-sinh-truong-tieu-hoc-minh-dao-tham-quan-di-tich-lich-su-dinh-doc-lap/) và [Bãi Sao](https://vietnam.travel/place-to-go/mekong-delta/phu-quoc/). Ngày ở chân gợi ý là ngày rà nguồn. Lịch sử trưng bày không đảm bảo phòng nào đang mở.
- [Ca facts](places/result.json) kiểm không xê dịch khi tải chậm, vé, tên trùng, đi từ Đại Nội tới [Thiên Mụ](places/source-thien-mu.png) rồi Back. Duyệt 9 trang ở 350 px, không tràn ngang, có 16 liên kết trích nguồn HTTPS gồm 5 ở Đà Lạt và 4 ở Hội An. Phần cuối danh sách dài cần cuộn. Ca tự động kiểm liên kết trong DOM. Việc đối chiếu nội dung từng trang nguồn thực hiện riêng.
- Để bổ sung một nơi có ghim, cần xác minh tên, địa chỉ, tọa độ, nguồn, ngày, khả năng sử dụng ảnh và phạm vi giá. Rà tên chuẩn hóa theo vùng, các tên khác và vị trí gần trước khi tạo mới. Sửa giữ nguyên ID, trả thông tin chưa còn căn cứ về chưa xác nhận, chạy lại cả hai báo cáo, facts và kiểm thay đổi địa điểm trong lịch cũ. Không đưa tên quán hoặc nơi lưu trú rút từ bài giới thiệu vào chỉ đường khi chưa kiểm đủ. Do đó S02.04 vẫn ở mức một phần.

### Kết quả cuối đợt rà soát · f8d7a75d · 23/12/2026

[Dựng lại](clean10/build.txt) từ git archive f8d7a75d:src, 499 gói cài theo lock và cache ngoại tuyến. So khớp OpenAPI, chạy kiểm kiểu, lint, dựng web và API thành công với Node 24.19.0, npm 11.17.0. Giữ nguyên cảnh báo gói cũ và hai postinstall chưa được phép như lần trước. [Bộ kiểm thử](clean10/tests.txt) dùng Auth và Firestore demo mới, 131 web + 8 cấu hình + 87 API = 226 qua và đồng bộ token thành công. Hai bài bổ sung cho dữ liệu địa điểm và tắt tính năng. Không tính ca trình duyệt vào tổng này.

Sau các dòng RECHECK, trạng thái gần nhất của 152 mã gồm 141 PASS, 9 PARTIAL và 2 NOT STARTED ngoài phạm vi. Còn D03 và D03.03–05, S02 và S02.04, B02 và B02.02–03. Những mã này gồm cả mục cha. [Bàn giao và cách tái lập](ban-giao.md) ghi điều kiện chưa kiểm và các bước tiếp theo. Không dùng kết quả demo để duyệt phát hành.

### D03 · Menu Tạo · 9471ad51 · 23/12/2026

[Trước](motion-before/chrome-568.png) và [sau](motion/chrome-568.png) ở 568 × 260, [dọc tối](motion/chrome-390.png), [WebKit trước](motion-before/webkit-568.png) và [sau](motion/webkit-568.png). Khi chuyển bằng phím đến dòng sát mép, viền 3 px cách nút 2 px cần 5 px trong vùng cuộn chỉ còn 3 px. [Mốc 4c8f532c](motion-before/result.json) có 8 trong 24 cấu hình cắt một phần viền. Đặt viền vào trong với offset −4 px, giữ kích thước dòng và liên kết nút với vùng điều khiển. [Đo lại](motion/result.json) không còn viền bị cắt. Tương phản thấp nhất tính từ màu viền và nền CSS là 6,176 so với 1.

- Từ src chạy `./scripts/check-m1.ps1 -Case motion` và `./scripts/check-m1.ps1 -Case frame` lần lượt. [Trình đo](../../../../src/scripts/check-m5-motion.mjs) dùng Edge, Chrome, Firefox và WebKit trên Windows, không có giao diện cửa sổ. Cần các trình duyệt tương ứng đã cài. Mỗi trình duyệt thử 1440 × 900 sáng, 390 × 844 tối và 568 × 260 sáng, mỗi cỡ bật và tắt giảm chuyển động. [Bố cục Edge](motion/frame.json) kiểm thêm 16 tổ hợp. Kết quả là mô phỏng.
- Nhấn mở thì nút cộng xoay 45°, bảng hiện từ độ mờ 0 tới 1, tỉ lệ 0,955 tới 1 trong 190 ms với cubic-bezier(.2,.8,.2,1). Thoát gỡ bảng ngay, trả focus và xoay nút về trong 140 ms với ease-in. Khi giảm chuyển động không ghi nhận góc trung gian. Lấy mẫu requestAnimationFrame theo thời gian, góc, opacity khi có bảng. Mở, thoát, mở lại, tới cuối và thoát nhanh không để lại bảng hoặc hoạt ảnh chạy tiếp. Chưa kiểm đủ từng hiệu ứng M01–M27, máy yếu và trình đọc màn hình thực tế.

### B02 · Cùng tương tác một bài · bdbaec84 · 23/12/2026

[Mốc trước](contention/before.json) ở 9471ad51 ghi một yêu cầu 503 sau 17.100,28 ms khi 6 người cùng bỏ thích, mỗi người gửi hai lần. Có 5 lần thử, 10 thao tác gửi ghi và 0 ghi thành công ở yêu cầu đó. Lần đo đã dừng khi gặp lỗi đầu tiên nên chỉ có 5 kết quả của đợt 12 yêu cầu. Không dùng nó làm mẫu tính tỷ lệ lỗi.

[Hàng chờ theo bài](../../../../src/services/api/src/write-turn.ts) giữ tối đa 32 lượt trên một đối tượng Firestore trong tiến trình. Mỗi người đợi được kiểm lại tư cách. Mỗi yêu cầu tự kiểm quyền trên bài trong giao dịch riêng. Yêu cầu vượt ngưỡng hoặc đến tiến trình khác vẫn cần Firestore xử lý tranh chấp. Không cam kết thứ tự toàn hệ thống.

| Đợt trên cùng bài | Trước | Sau |
|---|---|---|
| 6 lượt thích | 51 luồng SDK, 81 tham chiếu, 15 lần thử, 30 ghi gửi, 12 ghi thành công | 18 luồng, 41 tham chiếu, 6 lần thử, 12 ghi gửi và thành công |
| 6 lượt lặp lại cùng ý định | 36 tham chiếu | 41 tham chiếu do kiểm lại người đã chờ, 0 ghi |
| 6 người bỏ thích, mỗi người gửi hai lần | Lỗi 503, mẫu dở dang | Đủ 12 kết quả, chậm nhất 511,33 ms, 12 ghi thành công, trả tổng về 0 |

[Đo lại 85 yêu cầu](contention/after.json) với nhóm 1, 3, 6 và 9 người. Đợt lớn nhất 18 yêu cầu, chậm nhất 839,25 ms. Người bị vô hiệu hóa trong hàng chờ nhận 403. Năm ca chặn hai chiều, tác giả mất quyền, bài riêng và bài gỡ nhận 404. Không ghi ở các ca bị từ chối. [Kiểm lại Cộng đồng](contention/community.json) bằng `./scripts/check-m1.ps1 -Case community`. Thời gian đo nội bộ Hono và emulator cục bộ, không suy ra độ trễ mạng hoặc mức tải phát hành.

### X06, F06 và B02.03 · Quyền đọc và chỉ mục · 1ff361a1 · 23/12/2026

[Kiểm tra qua REST](contention/rules.json) dùng hai tài khoản Auth giả lập đã xác minh, thay vai trò, trạng thái và phiên bản bằng dữ liệu tổng hợp. [Mã kiểm](../../../../src/scripts/check-m5-rules.mjs) chỉ dùng Admin để chuẩn bị dữ liệu và chạy truy vấn phía máy chủ. Mỗi lượt GET đi thẳng qua Firestore với token người dùng. Có 9 kết quả 200 và 23 kết quả 403 như dự kiến.

- Sau tự rời, 7 yêu cầu đọc thông tin chuyến, lịch, bản rút gọn, quyền, dữ liệu riêng trong chuyến, sổ và biên nhận đều bị từ chối. Đối soát dùng API riêng. Viewer chỉ đọc được bản rút gọn đúng phiên bản và quyền của chính mình trong 7 đường trên. Chặn ở mỗi chiều đều khóa lịch của Editor và bản rút gọn của Viewer. Đã thử quyền hết hạn, tài khoản đang vô hiệu hóa và lịch cũ.
- Lấy hiệu hai [báo cáo rule coverage của Firebase](https://firebase.google.com/docs/rules/emulator-reports) trước và sau mỗi GET tại 10 vị trí get hoặc exists. coverageValues chỉ cộng mẫu có giá trị xác định. Đối với đọc lịch, chủ có 2 nhóm biểu thức có giá trị, bạn đồng hành có 5 nhóm gồm tư cách, chuyến, hai chiều chặn và quyền. Số mẫu có thể lặp nhiều lần. Tránh diễn giải chúng thành số lần đọc tính phí theo [cách tính của Firestore](https://firebase.google.com/docs/firestore/pricing). Không lưu token, nội dung tài liệu hay báo cáo thô.
- Kiểm cấu hình có đúng một chỉ mục trips theo throughDay và fromDay tăng dần. Với 100 con trỏ mẫu, [todayCandidates](../../../../src/services/api/src/today-index.ts) trả đúng 8 ID gần và 2 ID tiếp theo theo thứ tự dự kiến. Đây là tập ứng viên giới hạn, vẫn phải kiểm quyền và múi giờ. Khi thử [Query Explain](https://firebase.google.com/docs/firestore/query-explain), SDK trả “No explain results”. Chưa đo số mục quét hoặc chứng minh chỉ mục được triển khai trên máy chủ thật.

Từ src sau khi đặt các biến demo như [hướng dẫn bàn giao](ban-giao.md), chạy từng lệnh riêng trên cổng đang trống.

```powershell
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-contention.mjs"
node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-rules.mjs"
```

### Kiểm bản sạch · bdbaec84 · 23/12/2026

[Dựng lại](clean11/build.txt) từ git archive bdbaec84:src, npm ci ngoại tuyến theo lock, so khớp OpenAPI, kiểm kiểu, lint, dựng web và API qua. Còn cảnh báo phụ thuộc cũ và hai postinstall chưa được phê duyệt. [Tổng 228 bài qua](clean11/tests.txt) gồm 131 web, 8 cấu hình và 89 API, có hai bài mới cho hàng chờ. Kiểm đồng bộ token qua. Các ca trình duyệt và hai lệnh nêu trên tính riêng. 1ff361a1 chỉ thêm mã đo. Không thay đổi trạng thái tổng các ID khi bằng chứng mới chỉ khép một phần phạm vi.

[Đối soát sau khi rời, kiểm lại](contention/mine.json) với 5 phiên Edge, 4 tài khoản demo bằng `./scripts/check-m1.ps1 -Case mine`. So với [lần trước](directory/mine.json) chỉ đổi thứ tự 409 và 200 khi hai phiên xác nhận. Một lần ghi nhận, số dư được đối soát về 0, tranh chấp không làm thay đổi số dư. Từ chối truy cập sau chặn, gỡ hoặc chuyển Viewer. [Hộp thoại riêng ở 350 px](contention/mine-350.png) chỉ có hướng thanh toán, loại, số tiền, mã và trạng thái. Người trả và người nhận dùng mã để đối chiếu, không công khai danh sách nhóm.

### S02 và B02.06 · Ba điểm thí điểm · 7c3ee153 → 2aaab9b7 · 23/12/2026

[Đối chiếu nguồn, ảnh và cách tái lập](pilot/README.md). Danh mục thử tăng từ 9 lên 12 điểm, gợi ý từ 16 lên 19. Xem [Chợ Hội An trong bộ lọc Ẩm thực](pilot/breakfast-390.png), [Ga Đà Lạt](pilot/ga-da-lat-info-350.png) và [Chùa Cầu](pilot/hoi-an-chua-cau-info-390.png). Sửa lỗi bản tóm tắt chiếm chỗ của chi tiết trong bộ nhớ đệm công khai. [Trước](pilot/missing-source.png) và [sau](pilot/hoi-an-cho-info-1440.png). Kiểm [năm cỡ màn hình](pilot/result.json), [phân trang và tên khác](pilot/towns.json), [chi tiết](pilot/facts.json) và [hành trình](pilot/flow.json) bằng các ca pilot, towns, facts, flow. S02.04 vẫn ở mức một phần do thiếu ghim có nguồn cho nơi lưu trú, quán cà phê và điểm săn mây.

### Bản cài sạch · 2aaab9b7 · 23/12/2026

[Dựng và kiểm tra](clean13/build.txt) từ git archive 2aaab9b7:src, 499 gói cài ngoại tuyến theo lock, Node 24.19.0 và npm 11.17.0. OpenAPI không đổi, kiểm kiểu, lint và build web, API qua. Còn cảnh báo phụ thuộc và postinstall như mốc trước. [Kết quả](clean13/tests.txt) gồm 132 web, 8 cấu hình và 92 API, tổng 232, đồng bộ token qua. Bổ sung một ca phản hồi danh sách đến muộn và ba ca cho cờ thử nghiệm, tương thích sau khi tắt cùng dữ liệu ảnh. Hành trình và kiểm trình duyệt tính riêng.

### Tìm, lưu và khôi phục sau lỗi · D03, M04–06 và M25 · 45bac083 · 23/12/2026

[Ảnh 390 trước](search-motion/before-390.png), [sau](search-motion/retry-390.png), [ảnh 1440 trước](search-motion/before-1440.png) và [sau](search-motion/retry-1440.png). Trên bản 2aaab9b7, giả lập 503 khi lưu Chợ Hội An. Thông báo trong vùng nút nổi làm vùng bấm giãn ngang, che ảnh và ép hình nút thử lại. [Lượt đầu](search-motion/before.json) kiểm hành vi qua nhưng ảnh lộ lỗi bố cục. Đưa thông báo vào luồng nội dung được đo chiều cao, chỉ giữ hai biểu tượng trên ảnh, trả focus cho nút Lưu khi kiểm tra lại.

Từ src chạy `./scripts/check-m1.ps1 -Case search-motion`. [Trình đo](../../../../src/scripts/check-m5-search-motion.mjs) chạy 16 tổ hợp trên Edge, Chrome, Firefox và WebKit bằng Playwright ở Windows. Mỗi trình duyệt thử cả 1440 × 900 và 390 × 844, sáng với chuyển động bình thường và tối với giảm chuyển động. Hai chế độ gắn với hai màu nền trong ca này. Không suy ra thay đổi nào do màu nền nếu chưa thử chéo.

- [Dữ liệu sau sửa](search-motion/result.json) ghi thời gian, scale và màu nền bộ lọc ở requestAnimationFrame. Giữ phím cách khoảng 145 ms. CSS chuyển màu 160 ms, scale 120 ms. Trên Edge, Chrome và WebKit ghi nhận scale thấp nhất xấp xỉ 0,98 khi cho phép chuyển động. Firefox có chuyển màu và giữ scale 1 khi nhấn bằng phím. Cả 8 trường hợp giảm chuyển động đều không phát transitionstart, scale 1, chỉ có màu đầu và cuối.
- Giữ phản hồi Hà Nội 200, gõ “an sang hoi an” rồi mới nhả phản hồi cũ. Chỉ còn Chợ Hội An, focus vẫn ở ô tìm kiếm. Khi chờ lưu, nhấn thêm Enter và phím cách. Một PUT bật, chuyển trạng thái sau phản hồi, [đã lưu](search-motion/saved-390.png). Một PUT tắt khi chủ động bỏ lưu.
- Lần tiếp theo chủ động trả 503 trước khi ghi. Có một PUT bị từ chối, hai lượt đọc gồm kiểm lại sau lỗi và lệnh kiểm tra của người dùng. Không tự ghi lặp. Nút Lưu 44 × 44 px, lỗi nằm dưới ảnh, nút thử lại cao 44 px, phục hồi trạng thái chưa lưu và focus. Không tràn ngang. Đây là thử nghiệm điều khiển bằng phím với một kết quả, chưa phủ máy thật hoặc thao tác khác trong toàn bộ M01–M27.

[Ca pin trên cùng bản 45bac083](search-motion/pin.json) sau thay đổi bố cục nút. Ở 1440 và 390 px, mở bản đồ từ thẻ, chọn cụm bằng phím, lưu từ bản đồ và bỏ lưu ở chi tiết. Back giữ ghim, mức phóng, trả đúng vị trí danh sách, lệch cuộn 0 px. Thử lại tìm “ho xuan huong” khi chỉ có một kết quả.

### Bản sạch sau sửa lỗi hiển thị · 45bac083 · 23/12/2026

[Dựng](clean14/build.txt) từ git archive 45bac083:src và cài mới theo lock từ cache. Kiểm OpenAPI, kiểu, lint, web và API qua. Cảnh báo gói cũ và postinstall vẫn còn. [Bộ kiểm](clean14/tests.txt) có 132 bài web, 8 cấu hình và 92 API qua, đồng bộ token thành công. Các phép thử trình duyệt tính riêng. Đọc dòng REVIEW hoặc RECHECK cuối cho mỗi mã nguồn trong [TRACE](../../TRACE.csv). 141 PASS, 9 PARTIAL và 2 NOT STARTED ngoài phạm vi. Chưa duyệt phát hành. Việc kiểm tiếp gồm gián đoạn editor, tải ảnh, hội thoại và đổi giao diện, kiểm bằng thiết bị thật, xác minh nguồn cho điểm mới và đo truy vấn khi có môi trường phù hợp.

### Bài viết và ảnh · 23/12/2026 · 2a5b389b

**Bài có hai ảnh, cùng tài khoản trên hai tab.** Trên mã ứng dụng 235a57b2, tab A lưu thêm câu hẹn sáu giờ, tab B vẫn giữ bản cũ rồi bấm Hủy bỏ. Trên Edge, Chrome và Firefox, mở lại chỉ còn [lời mời viết bài mới](compose/before.png). WebKit giữ được bản mới trong lần đó, có lỗi kết nối [ghi riêng](compose/before.json). Bản sửa đối chiếu bản tự lưu của tab và phiên bản đã lưu rõ ràng trong giao dịch IndexedDB. Khi xung đột, giữ [phần đang viết](compose/edge-conflict.png) cho người dùng sao chép. Không tự gộp hai nội dung. Tải lại cho thấy [đúng hai ảnh và câu vừa thêm](compose/edge-restored.png).

**Phản hồi cũ.** Máy chủ đã nhận bài riêng tư. Trước khi nhận phản hồi, người viết thử Escape và chạm ngoài khi đang bận, sau đó dùng Back, mở lại và sửa câu tiếp theo. [Bản trước khi sửa](compose/before-late.json) làm mất câu mới trên cả bốn trình duyệt. Giờ chỉ dọn bản đã gửi nếu đúng đối tượng trong phiên. Không chuyển trang khi người viết đã rời trình soạn bài.

**Tải ảnh.** [Thông báo cũ](compose/before-retry.png) khiến người viết khó biết đang chờ đăng bài hay tải ảnh. [Tiến trình](compose/edge-progress.png) đếm số ảnh đã nhận, [nút thử lại](compose/edge-retry.png) đi kèm số thứ tự ảnh cần gửi tiếp. Hai lần trả 503 cho cùng một ảnh, lần sau gửi thành công. Kiểm số lượt PUT theo đường dẫn, số POST, quyền riêng tư và đọc bài sau tải lại. Không dùng số phần trăm theo thời gian. Khi hủy sau PUT 201 và trước lúc tab nhận kết quả, kiểm DELETE và tải lại hàng chờ. Kho HTTPS tạm trên máy dùng cặp khóa mới cho mỗi lần chạy. Trình duyệt không nhận khóa riêng.

**Khôi phục và giới hạn.** Không đổi hợp đồng máy chủ. Khóa bản gốc của nháp là trường tùy chọn khi đọc bản cũ, lấy từ khóa ảnh cũ nếu thiếu. Để quay lui trong demo, xử lý xong bài chờ, giữ lại bản cần dùng, đóng các tab rồi dựng lại 235a57b2 trong môi trường riêng. Không trộn hai bản giao diện trên cùng tài khoản. Kiểm tra hai tab theo thứ tự đã nêu không chứng minh mọi lệnh ghi localStorage và IndexedDB luôn nguyên tử với nhau. Kiểm tra hủy chỉ bao gồm kho tạm. Không suy ra thời gian dọn tệp thật.

Ở bản be1fa525, Escape liên tiếp qua xem trước, chỉnh sửa và xác nhận đóng đã đưa người viết ra khỏi hộp thoại trên Chrome, Firefox và WebKit. [Ca này](compose/before-escape.json) chưa đo được Edge do kiểm sai tên nhóm. Bản sửa xử lý Escape một lần trong hộp soạn bài và trả focus về tiêu đề khi chuyển bước. Menu đang mở nhận Escape trước. [Kết quả trung gian](compose/before-duration.json) đo 260 ms vì kế thừa thời lượng chung của lớp trượt. M09 và M12 dùng `tm-lift-in` từ dưới lên, cubic-bezier(.18,.86,.32,1) trong 280 ms, đóng hộp trống bằng Escape mờ dần và dịch xuống trong 190 ms ease-in. Khi có nội dung, hiển thị xác nhận ngay tại chỗ. Không đợi kết thúc hoạt ảnh để xử lý biên nhận. M13–14 dùng opacity 150 ms ease-out cho ảnh, bản xem trước và thông báo. Không tạo thanh tiến trình giả. Gỡ bản xem trước gọi revokeObjectURL trong PhotoPreview, chưa đo số byte bộ nhớ được trình duyệt thu hồi. Phần nhận diện ảnh ở nhóm 17 của M15 nằm ngoài quyền thử. Đính chính ngày 23/12 theo [danh mục màn](../../frames.csv), M18 thuộc [bản ngoại tuyến](road/README.md).

Trên Edge, tài khoản còn trong chat nhưng không thuộc chuyến chỉ thấy “Nhóm chuyến đi”. Ca đầu tìm theo tên riêng của chuyến nên dừng trước khi gửi. Đã sửa phép kiểm bằng tên được cấp cho từng vai. Chủ nhóm thu hồi quyền sau khi tải ảnh xong và trước khi API nhận bài. [Màn hình sau thu hồi](compose/revoked.png) không lộ nội dung nhóm. Cả hai lần gửi đều giữ đúng nhóm và chế độ riêng tư, cùng nhận 404. Lệnh bỏ khỏi hàng chờ nhận 200 khi dọn ảnh.

**Đọc ảnh trước khi đăng.** Cùng hai ảnh, chữ dài và tài khoản. [Bản 85082a6e ở 1440 px](compose/before-preview-1440.png) dành mỗi ảnh 112 px ở mép trái. [Bản mới](compose/preview-1440.png) dành 346 px cho mỗi ảnh, thấy rõ xe bên hồ và hàng đèn. [Màn 350 px trước](compose/before-preview-350.png) và [sau](compose/preview-350.png) tăng từ 112 lên 154 px. Giữ nguyên thứ tự hai ảnh, một chạm để sửa hoặc đăng. Xem [bài ngắn ở desktop](compose/story-1440.png) và [màn tối nhỏ](compose/story-350.png). Album nằm dưới ảnh nên cần cuộn nếu bài dài. Nút Đăng bài giữ trong khung hiển thị.

**Tái hiện từ src.** Chạy `./scripts/check-m1.ps1 -Case compose`. [Lần trước khi sửa kích thước](compose/before-grid.json) có năm lỗi WebKit khi chuyển tài liệu. [Kết quả mới](compose/result.json) cho bốn trình duyệt, mỗi trình duyệt thử 1440 px sáng bình thường và 350 px tối giảm chuyển động. Đo thời lượng khai báo từ CSS và Web Animations, vị trí footer, chiều cao nút, focus và kết quả sau Escape. Không suy ra tốc độ khung hình. Ca hai tab, tải và hủy dùng 390 px. Thu hồi nhóm trong phiên riêng dùng Edge 350 px. Tách cảnh báo Listen trên WebKit khỏi kết quả ghi HTTP. Có 18 phản hồi Listen 200 và 3 lỗi khi chuyển tài liệu. Chưa xác nhận khả năng nghe liên tục trên Safari. Chế độ device-review của ca compose dùng proxy cùng nguồn cho luồng Listen trên demo. Các lần chạy WebKit trước cũng có lỗi khi dùng trực tiếp HTTP của giả lập.

[Ca community](compose/community.json) kiểm ảnh thứ ba bị lỗi, thử lại, gỡ và đọc lại hai mô tả, bài riêng và lượt thích. Nhật ký ca này báo một tệp chờ dọn trong cấu hình không có kho ký. [Ca bổ sung](compose/sharing.txt) dùng `node scripts/check-mobile-flow.mjs --sharing` trên WebKit và Edge, thêm `--queue --queue-tabs` để kiểm hàng chờ trên cả Firefox. Các ca bổ sung dùng dữ liệu mô phỏng của web dev tại 85082a6e trước thay đổi CSS cuối cùng.

### M11 · Đổi thứ tự lịch chung · 23/12/2026 · 7f8da5ea

**Nếu máy chủ đã lưu mà người dùng chưa nhận được câu trả lời.** [Trước](sort/before-receipt.png) báo lưu thất bại và đề nghị tải lại. [Sau](sort/receipt.png) giữ người dùng trong phần xem trước, đặt focus ở Thử lại. Enter kiểm tra biên nhận của đúng thao tác. Đóng đọc lại lịch chung vì lệnh có thể đã thành công. Không báo đã hủy khi chưa rõ kết quả. [Mốc trước](sort/before-result.json) đã có cơ chế tra biên nhận. Thay đổi lần này làm rõ hành động và đưa focus đến đúng nơi.

**Kéo, hủy và bàn phím.** Thả ở vị trí hợp lệ chỉ cập nhật bản xem trước. Bấm Áp dụng mới thay đổi lịch nhóm. Khi chọn hai mũi tên bằng Enter hoặc Space, focus theo đúng nút và hoạt động. Chỉ làm mờ biểu tượng ở ranh giới, giữ viền focus trên nút. [Trước ở 350 px](sort/before-return-350.png), [sau ở 350 px](sort/return-350.png) và [1440 px](sort/return-1440.png). Giữ chỗ thông báo vị trí, tránh đẩy toàn danh sách xuống khi đổi lần đầu. Đo vị trí trước và sau theo ID, chuyển bằng translateY trong 200 ms với cubic-bezier(.2,.8,.2,1), giới hạn một chiều cao hàng, hủy hiệu ứng cũ khi đảo chiều. Khi giảm chuyển động, áp dụng tức thì.

**Tái hiện từ src.** Chạy `./scripts/check-m1.ps1 -Case sort-motion` và `./scripts/check-m1.ps1 -Case arrange` lần lượt. [Bốn trình duyệt](sort/result.json) thử phím nhanh, thả ngoài, thả hợp lệ, Escape khi bận và hai phản hồi mất sau khi API trả 200. Với mỗi lệnh, lịch chỉ tăng một phiên bản. Xác minh lại bằng GET và đọc trên trang sau khi tải lại. WebKit có một cảnh báo Listen khi điều hướng. [Ca hai người](sort/arrange.json) giữ giờ 13:30 sau [lỗi 409](sort/stale.png), chặn kéo qua giờ khóa, kiểm hoàn tác và sao chép ngày có 30 phút trùng. Dữ liệu thử, chưa đo chuyển động trên thiết bị thật.

### M16/17 · Đọc lại tin cũ khi đang gửi · 23/12/2026 · 86df42fc

**Giữ chỗ.** Trong nhóm Hội An, gửi “Mình đợi ở bờ sông.”, cuộn lên tìm chỗ hẹn rồi viết tin tiếp. [Trước ở 1440 px](chat/before.png), phản hồi đến muộn đẩy người đọc xuống cuối và loại luôn dòng đầu đang xem ở [cả bốn trình duyệt](chat/before.json). [Trong lúc gửi](chat/pending.png) và [khi đã gửi](chat/after.png) giữ cùng dòng và bản nháp. Nút Xem tin nhắn mới ở giữa sát khung soạn, một lần chạm để về cuối. [350 px tối](chat/narrow.png) vẫn thấy cả tin đang viết và nút Gửi.

**Hai thời điểm khác nhau.** [5eda0a89](chat/receipt.json) xử lý xác nhận đến trễ. Nếu người đọc cuộn lên sau POST, trong lúc GET thay lịch sử, [dòng đang xem vẫn nhảy 460–697 px](chat/before-read.json). 86df42fc dùng điểm đọc theo ID trong lần tải lại và cập nhật tọa độ nếu tiếp tục cuộn. [Kết quả](chat/result.json) có độ lệch 0 px trên Edge, Chrome, Firefox và WebKit ở cả hai thời điểm. Không thay cửa sổ lịch sử bằng trang mới khi đã cuộn lên trước lúc gửi xong. Nếu đang đọc mà phản hồi bị mất, kiểm một trang có mã riêng của người gửi. Nếu chưa chứng minh được đã gửi, giữ đường thử lại với cùng mã. Tin trùng chữ khác mã vẫn gửi được. Xác minh với hai tài khoản, không trả mã riêng của người khác.

**Tái hiện từ src.** Chạy lần lượt `./scripts/check-m1.ps1 -Case chat-motion` và `./scripts/check-m1.ps1 -Case inbox`. Bản dựng dùng giả lập, trì hoãn POST hoặc GET, trả 503 sau khi lưu và trước khi lưu. Đo thời lượng khai báo khi mở, đang gửi và hiện tin của mình là 200, 160, 180 ms trên Edge và Firefox 1440 px. Chrome và WebKit 350 px bật giảm chuyển động không tạo các hiệu ứng này. [Ca hộp thư](chat/inbox.json) kiểm thu hồi nhóm, chặn, từ chối, trạng thái chưa đọc và thử lại. [Ca web dev](chat/deep.txt) dùng Chromium tối ở 390 và 1440 px với dữ liệu mô phỏng. Chạy `node scripts/check-post-return.mjs after --deep-chat` thêm lần lượt `--reconnect`, `--burst-chat`, `--burst-chat --tail` để thử nối lại và 25 tin mới khi quay về. Chưa đo bàn phím ảo hay tốc độ khung hình trên máy thật.

### M01/21/26 và M10/23/24/27 · Chuyển mục và Tạo nhanh · 23/12/2026 · 308438c7

**Hướng nhìn và điểm chạm.** [Trước ở 390 px](motion/chrome-390.png) các biểu tượng nằm sát mép trên do lưới còn giữ hàng cho chữ đã ẩn. [Sau](create/chrome-390.png), cả năm hình ở tâm hàng cao 56 px. Một vạch 16 px dưới biểu tượng chỉ mục đang xem, kể cả khi mở Tạo. Trên [desktop](create/chrome-1440.png), vạch theo độ rộng chữ. Chuyển từ Cộng đồng sang Khám phá bằng Enter giữ focus ở liên kết, chỉ báo mở từ 55% tới đủ chiều ngang trong 190 ms. Một lần bấm để đổi mục, hai lần để vào trình soạn từ dấu cộng như trước. Không tự ẩn thanh khi cuộn. [Màn ngang 568 × 260](create/webkit-568.png) còn đủ bốn hàng.

**Đóng và mở lại.** [Bản trước](motion/result.json) gỡ bảng ngay khi thoát. Bây giờ dấu cộng xoay 45°, bảng mở từ nút trong 230 ms, mờ dần và thu về trong 170 ms. Dùng cubic-bezier(.2,.8,.2,1) khi mở và ease-in khi đóng. Ngay lúc đóng, bỏ liên kết với nút và ngừng nhận bàn phím, chuột trong bảng. Nếu bấm lần nữa trong lúc thu về, chuyển tiếp từ vị trí hiện tại. Nếu đổi trang hoặc tài khoản, gỡ ngay. Khi giảm chuyển động bỏ cả hiệu ứng bảng, xoay dấu cộng và vạch.

**Back.** [Lần thử ban đầu](create/back-before.json) đóng được nhưng mất focus. Khi quay từ Khám phá về Cộng đồng, trình duyệt có thể đổi trang trước khi bảng nhận sự kiện lịch sử. Ghi nhớ nút mở theo trang và phiên. Sau khi đổi trang bằng lịch sử, chỉ trả focus nếu trang chưa đặt vào điều khiển khác. Không tạo mục lịch sử phụ cho menu. Escape trả về nút ngay. Chạm vào một nút khác để dùng nút đó.

**Tái hiện từ src.** Chạy `./scripts/check-m1.ps1 -Case frame` và `./scripts/check-m1.ps1 -Case motion`. [Trên Edge](create/frame.json) có 16 cấu hình kích thước hoặc thu phóng, đổi hướng, chạm ngoài, Back và bốn lượt chuyển động. [Bốn trình duyệt](create/result.json) có 24 lượt mở, đóng, đảo chiều, phím mũi tên, Home, End và Escape. Lấy mẫu qua requestAnimationFrame, ghi nhận từ 13–33 mẫu trung gian khi mở và 9–24 khi đóng với thiết lập thường. Đây là số mẫu trong bản thử. Chưa đo tốc độ kết xuất trên thiết bị thật. Cả 8 lượt chuyển mục và Back ở 390 và 1440 px giữ đúng focus, không còn bảng thừa.

### M19/20/22 · Lưu, lỗi, đổi giao diện và hoàn tác · 23/12/2026 · 9dbaf034, 6fdd2821

**Bàn phím che xác nhận.** Tìm “an sang hoi an” rồi lưu Chợ Hội An. [Trước](feedback/before-result.json) trong 8 lượt 390 px, cạnh dưới thông báo ở y = 764 trong khi chỉ nhìn được tới y = 524. [Sau](feedback/result.json) cạnh dưới ở 512, nút Lưu vẫn giữ focus. Giả lập bàn phím 320 px bằng cách thay đổi chiều cao báo bởi visualViewport và phát resize ở trang thử, không đánh máy trên điện thoại thật. [Ảnh lưu](feedback/saved-390.png) chụp với toàn màn hình trước khi thu chiều cao. [Lỗi 503](feedback/retry-390.png) đặt dưới ảnh, kiểm tra lại chỉ đọc và trả focus về đúng nút. Không đánh dấu lưu khi ghi chưa được xác nhận. Màu chữ và nội dung giữ nguyên khi nhận phản hồi, thông báo hiện dần trong 160 ms và lỗi 150 ms.

**Đổi giao diện.** [Trước](feedback/before-theme-dark.png) viền focus dễ lẫn với lựa chọn đã lưu. [Sau ở tối](feedback/theme-dark.png) và [sáng](feedback/theme-light.png) có thêm vạch đặt bên trong nút đang chọn. Vạch mở trong 180 ms. Màu nền và chữ đổi cùng lúc để tránh giảm tương phản giữa chừng. Chọn bằng Enter, tải lại, kiểm tra giá trị lưu, trở về Theo hệ thống. Chạy `./scripts/check-m1.ps1 -Case search-motion` từ src. 16 lượt trên Edge, Chrome, Firefox và WebKit, 390 và 1440 px với sáng thường hoặc tối giảm chuyển động khi bắt đầu. Kiểm cả thông báo và lỗi khi giảm chuyển động, thời lượng dưới 1 ms.

**Hoàn tác ở Hôm nay.** Trên Edge 350 px, 07:40 ngày 26/12 ở Đà Lạt theo đồng hồ thử, đã bỏ qua bữa sáng. Đánh dấu ghé hồ, bấm Enter ở Hoàn tác. [Trước](feedback/undo-before.json) tiêu điểm mất theo nút. [Sau](feedback/undo.png) tiêu điểm về khu vực “Đi bộ quanh hồ” sau khi đọc lại dữ liệu cá nhân, nếu người dùng vẫn ở cùng chuyến, cùng ngày và chưa chuyển sang điều khiển khác. [Ca skip](feedback/undo.json) xác nhận không còn lượt ghé, vẫn giữ riêng lựa chọn bỏ qua bữa sáng, lịch nhóm không đổi, tranh chấp hai phiên trả 200 và 409, bị thu hồi quyền nhận 404. Chạy `./scripts/check-m1.ps1 -Case skip`. Chưa kiểm mọi loại khung chờ, tải lại và hoàn tác.

### 23/12 · Tạm dừng cả lượt xem tin

Ở 6fdd2821, Enter qua tin kế và ← quay lại [làm mất focus và chạy lại](story-view/before.json). 11bec445 giữ lệnh dừng đến khi đóng trình xem. Khi nút cũ biến mất, tiêu điểm về tiêu đề mới. [Kết quả Edge trên bản dựng](story-view/result.json) tại 33c4805d đã sửa chú thích ảnh đèn lồng Hội An trong dữ liệu thử. Ảnh cũ trước sửa chỉ dùng đối chiếu thao tác. Chuyển tin [260 ms](story-view/paused.png) hoặc [0,01 ms khi giảm chuyển động](story-view/reduced.png). Thử kéo 20 và 100 px bằng con trỏ, gõ và di chuyển trong ô trả lời, giữ nháp, Escape [về đúng người kể](story-view/return.png). Hàng tin dịch 0 px, CLS 0,0325 ở 1440 và 0,0664 ở 390.

Lần xóa đầu giả lập lỗi 503 trước khi ghi, đọc lại vẫn 200. Sau xác nhận thứ hai, Firestore demo đã thu hồi nhưng kho thử không hỗ trợ ký lệnh xóa nên vẫn trả 503. Hai phiên đọc lại 404. [Ẩn tin và báo chưa xác nhận xóa tệp](story-view/withdrawn.png). Tệp còn ở trạng thái chờ dọn. Một tin khác có hạn gốc 24 giờ, rút ngắn trong fixture và đặt máy người đọc chậm 36 giờ. Kể cả đang dừng, [tin vẫn đóng khi hết hạn](story-view/after-expiry.png), ảnh nhỏ, ảnh chính và trả lời đều 404. [Dựng sạch](clean23/build.txt) và [232 kiểm thử cùng đồng bộ token](clean23/tests.txt) trên 11bec445.

### 23/12 · Duyệt album và trở về bình luận

Ở 33c4805d, vùng mũi tên phủ lên tên người đăng ở [9/9 kích thước](album-view/before.json). 976e1c48 dành khoảng phía trên tên cho bộ đếm. So [trước](album-view/before-390.png) và [sau](album-view/aligned-390.png) ở 390, [trước](album-view/before-568.png) và [sau](album-view/aligned-568.png) ở 568 ngang trên cùng dữ liệu giả lập cũ. Hai cặp này chỉ minh họa vị trí điều khiển vì ảnh Huế từng gắn nhầm vào bài Hội An. Xem [kết quả đo lại](album-view/aligned.json). Với ảnh đúng địa điểm ở [320](album-view/hoi-an-320.png), [390](album-view/hoi-an-390.png), [568](album-view/hoi-an-568.png), [844](album-view/hoi-an-844.png) và [1440](album-view/hoi-an-1440.png), tên tác giả luôn nằm dưới bộ đếm. Tên dài có thể thu gọn, đầu trang giữ tên tài khoản.

Lệnh `node scripts/check-album-swipes.mjs after --no-artifacts --all` dùng Vite và phản hồi mô phỏng. [Chromium](album-view/chromium-dark.json) dùng CDP, [WebKit](album-view/webkit-dark.json) và [Firefox](album-view/firefox-dark.json) phát sự kiện DOM. Có cả [sáng trên Chromium](album-view/chromium-light.json), [WebKit](album-view/webkit-light.json) và [Firefox](album-view/firefox-light.json). 54 tổ hợp rộng từ 320 đến 2560 px. Thanh công cụ vẫn phủ lớp ảnh toàn màn hình. Thay phép đo cũ đòi không giao với khung ảnh bằng kiểm không che chữ, bấm trúng điều khiển, chạm một lần ẩn hết để xem trọn ảnh, lần nữa hiện lại. Mỗi lượt giữ ảnh 2/3, giữ nháp bình luận, lệch cuộn 0 px và không gọi lại tệp khi mở lại.

### 23/12 · Chọn địa điểm từ ảnh

Bản dựng Edge trên 976e1c48 [luôn chọn nơi đầu tiên](album-view/old-result.json) dù người đọc muốn ghé Chùa Cầu. Sửa tại e5584148, hoàn thiện kiểm thử d58f0f6e. Nhãn “2 địa điểm” nói về toàn bài vì dữ liệu chưa có liên kết riêng từng ảnh. “Rủ nhóm” thêm một bước chọn khi có nhiều nơi. Nút của bài một ghim đi thẳng như cũ. Một nơi thiếu tên trong bộ chọn bị vô hiệu hóa. Đóng bằng Escape trả focus, đổi ảnh phải chọn lại. Ghim cam nhạt trên nền tối đồng bộ với màu nhấn.

| Rộng | Ảnh trước và sau | Sau khi bấm Rủ nhóm |
|---|---|---|
| 1440 | [Cũ](album-view/old-viewer-1440.png) · [Mới](album-view/viewer-1440.png) | [Tự chọn nơi đầu](album-view/old-pick-1440.png) · [Cho chọn](album-view/pick-1440.png) |
| 1280 | [Cũ](album-view/old-viewer-1280.png) · [Mới](album-view/viewer-1280.png) | [Tự chọn nơi đầu](album-view/old-pick-1280.png) · [Cho chọn](album-view/pick-1280.png) |
| 768 | [Cũ](album-view/old-viewer-768.png) · [Mới](album-view/viewer-768.png) | [Tự chọn nơi đầu](album-view/old-pick-768.png) · [Cho chọn](album-view/pick-768.png) |
| 390 | [Cũ](album-view/old-viewer-390.png) · [Mới](album-view/viewer-390.png) | [Tự chọn nơi đầu](album-view/old-pick-390.png) · [Cho chọn](album-view/pick-390.png) |
| 350 | [Cũ](album-view/old-viewer-350.png) · [Mới](album-view/viewer-350.png) | [Tự chọn nơi đầu](album-view/old-pick-350.png) · [Cho chọn](album-view/pick-350.png) |

[Chọn Chùa Cầu](album-view/selected.png) ở 350 px, [xác nhận](album-view/scheduled.png) và [tải lại lịch](album-view/plan.png) có đúng một hoạt động 17:30. Qua luồng chọn chuyến, chỉ gửi tham chiếu nguồn để máy chủ kiểm tra quyền, không đính kèm ảnh. Qua phòng nhóm, [tắt kèm ảnh](album-view/suggest.png) vẫn kiểm tra nguồn. [Kết quả](album-view/result.json) ghi nhận một đề xuất chế độ cũ qua UI. Bật tính năng Ý tưởng trong emulator và dùng API gửi sang chuyến thử khác, kiểm một mục thảo luận có dấu nguồn, không có ảnh hoặc ID bài. Đổi ghim sang Đà Lạt bị từ chối 404. Sau gỡ nguồn, đề xuất kèm ảnh và yêu cầu lưu hoạt động tiếp theo đều 404, lịch đã chốt còn nguyên. Hai lần chạy trung gian đọc sai trường phiên bản và giả định biên nhận cũ có mã đề xuất. Kịch bản hiện kiểm riêng hai hợp đồng.

[Dựng sạch](clean24/build.txt) trên e5584148 và [232 bài kiểm thử cùng đồng bộ token](clean24/tests.txt). d58f0f6e chỉ điều chỉnh kịch bản thử hai chế độ đề xuất. Chạy lint từ thư mục src vì workspace web không khai báo lệnh lint riêng.

### 23/12 · Menu tùy chọn bài viết

Ở cd2ccf39, [menu ngang bị dock che](post-menu/before-post-568.png). [Mẫu trước](post-menu/before-result.json) cho thấy nút desktop cao 36 px, dòng chọn cao 42 px, mở 155 ms và đóng ngay. Lần sửa đầu [mất focus](post-menu/failed-focus.png) khi trì hoãn cả lúc mở. Lần sau [kiểm tra khóa tương tác](post-menu/inactive-check.json) còn đánh dấu chưa đạt ở chế độ giảm chuyển động. bc82648a chỉ trì hoãn việc ẩn nội dung lúc đóng và tắt nhận con trỏ ngay khi đóng ở cả hai chế độ. Vùng bấm cao ít nhất 44 px. [Ở 568 × 320](post-menu/post-568.png), chuyển menu sang bên cạnh nút để còn chỗ cuộn giữa hai thanh điều hướng. [390 × 844](post-menu/post-390.png) giữ menu ở dưới nút. Cùng số thao tác.

[32 lượt trên bản dựng](post-menu/result.json) gồm Edge, Chrome, Firefox, WebKit, bốn kích thước và hai chế độ chuyển động. 210 ms mở, 150 ms đóng, giảm chuyển động 0 ms. Kiểm phím ↓ ngay từ nút, mục đầu và cuối có focus và nhận được chạm tại tâm, Escape, mở lại liên tiếp và đóng từ bên ngoài. [Ca gắn ghim](post-menu/pin-keys.txt) dùng Vite với dữ liệu mô phỏng, kiểm Home, End, phím mũi tên, bộ gõ, Escape và bản nháp. Lần đầu Firefox sáng phát hai lỗi hủy thao tác. Thêm ghi stack vào kiểm thử, chạy lại đủ sáu tổ hợp đều qua, chưa xác định nguyên nhân. Chưa có người dùng thật hay thiết bị thật.

### 23/12 · Bổ sung S02.04

Từ [13 điểm](lodging/needs.csv) lên [15 điểm](places15/needs.csv) sau khi bổ sung ghim khách sạn, Hai Café và đồi chè Cầu Đất. [Phạm vi, nguồn, giấy phép và ảnh kiểm chứng](places15/README.md). Tại d547f007 đã kiểm lại S02 trong phạm vi demo theo sáu điều kiện con. 143/152 ID nguồn có bằng chứng đạt, 7 còn một phần cho D03 và B02, 2 thuộc R03 ngoài phạm vi. Cần phân biệt độ phủ thí điểm với độ phủ toàn quốc. Còn nhiều loại nhu cầu chưa có điểm trong từng thành phố.

### 23/12 · e54f24ad · Bốn nơi trên cùng bản đồ

Ở 390 px, so [trước](city-map/before-hai-cafe-390.png) và [sau](city-map/hai-cafe-390.png) khi chọn Hai Café. Ban đầu tâm nhìn là số 4, cả bốn điểm cùng một nút. Nay đọc được tên nơi đang chọn cạnh cụm 2, thấy ngay Chợ và Phố cổ. Từ thẻ bên dưới vẫn mở nơi trong một lần nhấn. Có thể chọn ngay Chợ thay vì mở cụm trước. Ở [1440 px](city-map/hai-cafe-1440.png) bốn điểm tách riêng. Với [Đà Lạt ở 390](city-map/ga-da-lat-390.png), Cầu Đất cách xa nên còn cụm. Nút trước và sau duyệt đúng bốn nơi ở mọi kích thước. Với một kết quả, nhiều vùng hoặc tuyến trong lịch vẫn dùng cách căn ban đầu.

Vòng trên nền giản lược giúp đọc khoảng cách thẳng xấp xỉ từ điểm chọn. Khoảng mỗi vòng đổi theo tỷ lệ. Không dùng cho thời gian đi hoặc đường thực địa. Khi phóng to, ưu tiên nhãn điểm. [Trước](city-map/before.json) thay riêng TravelMap bằng bản d547f007 trong lúc đóng gói. [Sau](city-map/result.json) và [máy chủ phát triển](city-map/dev.json) cùng dữ liệu danh mục qua API mô phỏng, chặn yêu cầu ra ngoài. Edge đối chiếu ảnh tại 350, 390, 768, 1280, 1440 px. Mỗi bản sau thêm WebKit và Firefox, 30/30 mỗi bản. Giữ focus trong ô tìm trong lúc chờ, 10 ô giữ chỗ đứng yên. Từng lượt duyệt hết, phóng to, mở chi tiết rồi quay về đúng điểm, mức phóng và truy vấn. Tái lập trong src bằng `node --experimental-strip-types scripts/check-m5-city-map.mjs before --built` rồi đổi đối số thành `after --built --all`.

### 23/12 · bc74d024 · Thích bài bằng bàn phím

[Trước](hearts/before.json), cả 16 lần máy chủ trả 503 trước khi ghi đều làm mất focus. Trường disabled trong tệp đo riêng thuộc tính aria-disabled. Nút trước sửa dùng disabled của HTML. [Sau](hearts/result.json), giữ focus ở [nút đang chờ](hearts/pending-390.png) và [khi lỗi](hearts/retry-390.png). Enter, Space và bấm tiếp vẫn chỉ gửi một lệnh trong lúc chờ. Trả lại số cũ khi máy chủ chưa ghi, dùng Space để thử lại. Khi máy chủ ghi thành công nhưng trình duyệt nhận 503, chỉ GET lại một lần trong cùng phiên. Giữ lượt đã ghi sau reload. Bỏ thích và tải lại lần nữa, khớp số ban đầu. Không giữ nội dung bài trong kho tương tác.

Chạy `./scripts/check-m1.ps1 -Case hearts` trong src, dữ liệu demo và bộ giả lập. Edge, Chrome, Firefox và WebKit ở 1440 sáng và 390 tối, có và không giảm chuyển động. Nút nhỏ nhất 44 px mỗi chiều. Hiệu ứng khi Thích 200 ms, giảm chuyển động còn 0,01 ms, không chạy lại khi tải trang. Kiểm thêm `npm.cmd test --workspace @tripmate/web -- postHeart.test.ts` gồm 9 ca về phản hồi hỏng, bị từ chối, sai bài, trạng thái khác, đổi tài khoản và số lượt. Không khẳng định mọi lỗi mạng đều bắt kịp giao dịch. Nếu cả lượt kiểm tra cũng thất bại hoặc trả về trước khi giao dịch hoàn tất, cần tải lại hoặc chủ động thử lại.

### 23/12 · e11366a2 · Chuyển nguồn bài viết

Ở [bản cũ](feed-tabs/before.json), vạch chọn dựa vào bóng của nút. Quy tắc 250 ms gắn vào phần tử giả không có nội dung. Ở [lần sửa đầu](feed-tabs/intermediate.json), viền bàn phím [che vạch khi dùng màu hệ thống](feed-tabs/contrast-overlap.png). Một lượt Edge chưa thấy vạch hoàn chỉnh sau khoảng chờ cố định 260 ms. Giữ lại phép thử thất bại này. Đã tách vạch ra khỏi viền 6 px, kiểm riêng thời lượng CSS, điểm kết thúc và tổng thời gian thao tác. Xem [ảnh 350 px](feed-tabs/contrast.png) và [390 px](feed-tabs/group-390.png).

Chạy `./scripts/check-m1.ps1 -Case tabs` từ src. [24 lượt](feed-tabs/result.json) với Edge, Chrome, WebKit và Firefox, 1440, 390 và 350 px, có và không giảm chuyển động. Hoãn yêu cầu Đang theo dõi, chuyển ngay sang Nhóm rồi thả yêu cầu cũ. Yêu cầu cũ có thể bị hủy. Không hiển thị nhầm bài hoặc danh sách tác giả. Mở lại Đang theo dõi rồi về Dành cho bạn, đối chiếu liên kết đầu. Cả 72 lần đo có đúng một nút được chọn, focus đúng nút, vùng chạm tối thiểu 44 px và không tràn ngang. Chuyển vạch trong 190 ms hoặc 0 khi giảm chuyển động. Cả lượt từ trước khi focus đến khi thấy nội dung và vạch hiện đủ, gồm thời gian công cụ, trong khoảng 212–373 ms và 46–267 ms tương ứng. Không dùng các khoảng này thay INP.

### 23/12 · a819a215 · Đo truy vấn ở Đang theo dõi

[Phương pháp, giới hạn và cách tái lập](following/README.md). Trên 1.200 quan hệ mẫu, trang đầu giảm từ 42 còn 3 truy vấn, tăng từ 6 lên 7 tham chiếu đọc trực tiếp. Đọc hết dải 100 bài có đúng 59 ID được phép và cùng thứ tự ở hai cách. Ca bổ sung ở 56740df2 đã kiểm [tải tiếp sau bốn trang trống](following/sparse.png), [đọc bài](following/loaded.png) và [gỡ quan hệ rồi tải lại](following/sparse.json) trên Chrome 350 px. [18 chỉ mục ghép](following/inventory.json) không trùng hoàn toàn, 6 cấu hình cần xác minh thêm. Không dùng danh mục tĩnh để kết luận thừa chỉ mục hoặc suy ra chi phí thực.

### 23/12 · d0cce040 · Thảo luận và bàn phím Windows

[Ảnh, giới hạn và cách đo](desktop/README.md). Tên hành động khớp chữ hiển thị và có ngữ cảnh địa điểm. Khi mở một nơi ở bình luận bằng phím, bảng lịch giữ đúng tên và trả focus về đúng nút. Đã sửa viền bị cắt ở [390 px](desktop/en-390.png). [40 lượt](desktop/discussion.json) giữ bản nháp và vị trí cuộn. [Edge có cửa sổ](desktop/result.json) kiểm 18 điểm focus ở Windows UI Automation. Vẫn cần kiểm riêng tiếng đọc, bàn phím cảm ứng và thiết bị yếu.

### 23/12 · 98e120f0 → 810d41fa · Lịch dài và chi phí ghi

[So sánh sáu lượt cùng hành trình](workload/README.md). Tập lớn có 1.200 quan hệ và 300 bài thêm vào bộ demo. Tổng truy vấn của 44 yêu cầu giảm từ 133 còn 16, tham chiếu từ 218 lên 221. Lưu mười hoạt động, giữ tài liệu riêng đầu tiên và chỉ cập nhật khi cần, từ 50 lần ghi xuống 41. [Phép thử ghi cùng giá trị](workload/timestamp.txt) thất bại khi dựa vào mốc cập nhật. Bài kiểm tra mới theo dõi trực tiếp lệnh của giao dịch ở 787a19bd. [Chạy lại riêng](clean33/targeted.txt) đạt.

[Kiểm tra dung lượng lịch và phần riêng](size/README.md) ở 70187a22. Khi vượt ngưỡng, chỉ rõ phần cần rút gọn, giữ nháp và dữ liệu trước khi lưu. [Thử lại với màu nút mới](size/hover-result.json) trên 810d41fa. [Tìm Hồ Xuân Hương](size/flow-lake-search.png) → [sửa lịch](journey/breakfast-options.png) → [ngày khởi hành](size/flow-today-390.png) → [ghi chi phí](size/flow-private.png).

### 23/12 · 810d41fa · Kiểm tra bản sạch

[Dựng web và API](clean35/build.txt) từ archive src, cài offline theo lock, đối chiếu OpenAPI, kiểm kiểu và lint. [Kết quả](clean35/tests.txt) gồm 141 bài web, 8 bài Node, 93 bài API và kiểm tra token. Có cảnh báo phụ thuộc cũ và danh sách script cài đặt của npm. Không bật thêm script. [Đo màu và lưu lại](size/hover-result.json) dùng Edge, mô phỏng 390 và 1440 px. [Bàn giao](ban-giao.md) ghi cách mở bản demo và các điều kiện còn thiếu. M5 vẫn PARTIAL với 144 mã PASS, 6 PARTIAL và 2 NOT STARTED thuộc R03. Chưa có xác nhận phát hành.

### 23/12 · 8bb51a65 · Giới hạn đọc phần riêng trên lịch

[Đối chiếu 16 lệnh trên lịch nhỏ và lớn](plan-reads/README.md) cho thấy tám thao tác chung bỏ tám lần lấy tài liệu riêng, số ghi giữ nguyên. [Lần thất bại và lần đạt](plan-reads/regression.txt) của bài thử theo dõi giao dịch. [Hai phiên trên Edge](plan-reads/arrange.json) giữ giờ mới khi có xung đột. Chỉ bật mặc định cho dự án demo với Auth và Firestore cùng chạy trên loopback. Tắt bằng TRIPMATE_SCOPED_PLAN_READS=off. B02 còn thiếu dữ liệu vận hành và chi phí ngoài giả lập.

### 23/12 · 5ffcb904 → f55a12f7 · Viết ghi chú ở màn ngang

[Trước](typing/before-568-160.png), [sau](typing/after-568-160.png) khi vùng nhìn chỉ còn cao 160 px. Nút lưu cạnh tiêu đề khi màn ngang thấp, phạm vi ghi chú hiện ở đầu khi gõ. [Hai mươi lượt](typing/final.json) giữ đúng nội dung riêng và chung. Từng trình duyệt tải lại lịch, mô phỏng hủy rời trang, chờ kết nối lại và nhận thu hồi quyền Editor từ chủ chuyến. Đã đọc lại cả hai tài khoản. Bốn trình duyệt đều không còn lỗi trang trong [ca soạn bài](typing/compose.json). Vẫn có 21 lần ngắt yêu cầu trong lúc chuyển tài liệu.

[Bối cảnh và cách tái hiện lỗi WebKit](typing/README.md). Giới hạn thay đổi kết nối vào bản device-review chạy HTTPS qua proxy cùng nguồn của dự án demo. Chưa xác nhận trải nghiệm bàn phím ảo Android, tiếng đọc hoặc Safari trên máy thật. Kiểm tra tiếp trên thiết bị được phép bằng cùng hành trình, đặc biệt khi hủy điều hướng, đổi tab chậm, chuyển ứng dụng và quay lại sau khi quyền bị thu hồi.

### 23/12 · f55a12f7 · Kiểm tra lại bản sạch sau sửa kết nối

[Lần 36](clean36/tests.txt) và [lần 37](clean37/tests.txt) đều qua 141 bài web, 8 bài Node, 94 bài API và kiểm tra đồng bộ token. [Bản dựng cuối](clean37/build.txt) dùng archive src, cài offline, so OpenAPI, kiểm kiểu, lint và dựng lại web lẫn API. Giữ cảnh báo phiên bản gói và script cài đặt. Không bật thêm script. Kết quả trình duyệt ghi riêng ở trên và trong [bàn giao](ban-giao.md). M5 vẫn PARTIAL, 144 mã PASS, 6 PARTIAL, 2 NOT STARTED thuộc R03 ngoài phạm vi.

### 23/12 · Thay bản lịch và giữ đúng lựa chọn khi xoay màn hình

- 569a2739 · [Thay lịch mang theo](road/README.md). Khi tải chậm, giữ nguyên những gì người dùng đã xác nhận. Hủy trước bước ghi hoặc nhận 503 giữ bản cũ. Thử lại với liên hệ mới, bỏ ghi chú và mở từ tab khác.
- 6f6e197c · [Tạo nhanh](rotation/README.md). Sửa mất phần cuối khi co khung và lỗi Home trên bản trung gian. Kiểm cả hai chế độ chuyển động, đóng và Back.
- d72f2eee · [Menu người xem](audience/README.md). Trước sửa, khung 568 × 240 chỉ hiện hai lựa chọn đầu dù bàn phím đang nhắm tới nhóm cuối. Sau sửa thấy rõ viền và nút. eb9ea5a6 thêm dấu tích cho đối tượng được chọn. [Dựng lại](clean38/build.txt) và [243 kiểm thử](clean38/tests.txt) đạt. Ca tương tác bổ sung phát hiện lỗi đường kết nối máy giả lập WebKit khi chọn nhóm, lưu riêng trong hồ sơ.

### 23/12 · Người xem bài và thứ tự ảnh trong nháp

06a531fe đưa ca chọn nhóm vào máy chủ thử HTTPS cùng nguồn. Ở f5d976e9, [8 lượt với 24 lần kiểm lựa chọn](audience/after-result.json) cho đúng một dấu tích, Listen trả 200 trên bốn trình duyệt. Có thể đối chiếu [khi chọn nhóm](audience/group.png) với [chỉ mình tôi](audience/private.png). [Dựng sạch](clean39/build.txt) và [243 bài kiểm thử](clean39/tests.txt) đạt. Đợt thử soạn bài có ảnh phát hiện [viền bị cắt](photo-order/thin-dark.png) và [WebKit chặn cả ảnh do trang tạo](photo-order/webkit.md). Các kết quả này được lưu riêng vì bộ kiểm thử tự động chung không bao phủ cả hai tình huống.

### 23/12 · Bản sạch f2420f5a

- [Kết quả dựng](clean40/build.txt) và [kiểm thử](clean40/tests.txt) trên Git archive của src. Node 24, npm ci offline, OpenAPI khớp, kiểm kiểu và lint đạt, build web và API thành công. 141 bài web, 8 Node, 94 API, kiểm tra token đạt. Còn cảnh báo phụ thuộc cũ ở bước cài đặt. Không triển khai dịch vụ.
- [Xếp ảnh, mô tả và thử lại](photo-order/README.md). Bộ chạy với sửa đổi ở 7ba3e90e cho phép blob của chính trang thử. So tệp đã xử lý với từng ảnh được phép tải từ bài riêng tư sau khi mở lại. Edge, Chrome, Firefox, WebKit đều đạt trên Windows. 28 yêu cầu Listen ngắt khi đổi tài liệu, không ghi nhận lỗi trang. Chưa kiểm điện thoại thật.
- 2abbd324 bổ sung kiểm tra [Quản lý chuyến đi](sort/manage.json). Trước bước xếp lịch, chọn bằng phím End rồi Home trên [nền tối 350 px](sort/manage-350.png) và [nền sáng 1440 px](sort/manage-1440.png). Hai đầu còn 5 px, vùng bấm cao ít nhất 44 px. Escape trả focus và không gửi yêu cầu thay lịch. Khi áp dụng thật trong giả lập và bị mất phản hồi, chỉ có một lần ghi và độ tăng phiên bản bằng 1 trong mỗi trình duyệt.
- Mốc kiểm tiếp theo cho D03 là lặp lại bài nhập, xoay, người xem và xếp ảnh trên thiết bị được phép, dùng bàn phím hệ thống và trình đọc thực tế. Với B02, cần đối chiếu số đọc tính phí, chỉ mục, tác vụ dọn kho và tải đồng thời trên môi trường có phê duyệt. Không suy chi phí thật từ bộ giả lập. Chưa mở R03.

### 23/12 · Quỹ và đối soát riêng tại fbc690dd

[So sánh cùng thao tác](finance-reads/README.md) ở 3 và 20 thành viên. Với nhóm 20 người, 187 lô đọc còn 108 và số kết quả truy vấn giảm từ 432 xuống 314, giữ 22 lượt ghi. Kiểm lại quyền quản lý quỹ, tranh chấp, hoàn tiền và phân trang trên Edge. [Thử hai đề nghị đồng thời](finance-reads/concurrent.json) bằng kịch bản cadea1a5 cho đúng một đề nghị được ghi khi còn một chỗ, giữ nguyên số dư sau khi chặn và chuyển vai. Đây là kết quả trên giả lập. B02 còn thiếu số đo chỉ mục và chi phí thực tế.

[Dựng sạch](clean41/build.txt) từ Git archive src của fbc690dd và [243 bài kiểm thử](clean41/tests.txt) đạt, OpenAPI khớp và đồng bộ token đạt. Còn cảnh báo phụ thuộc cũ, hai gói có script cài đặt chưa nằm trong danh sách cho phép. Không đổi chính sách cài đặt.

### 23/12 · Chọn khoản bằng phím tại fc2106e6

[So sánh trước và sau](finance-reads/README.md) ở 350 px. Trên trang cuối của 65 khoản, chuyển trang, xem và trở lại đều giữ tiêu điểm trong hộp thoại. Phím Enter tại thông tin khoản chưa gửi đề nghị. Kiểm tra riêng ca mất quyền trong khi ngoại tuyến và khi ngắt phản hồi. [Bản sạch](clean42/build.txt) và [243 bài kiểm thử](clean42/tests.txt) đạt, không thay đổi API. Giữ cảnh báo về phiên bản phụ thuộc ở lần dựng trước.

Kiểm tra bổ sung ở 0131868a và 616d48b9 chỉ thay kịch bản thử. [Kiểm lại quyền giữa hai bước](finance-reads/browsers.json) và [thử phím Tab](finance-reads/tab.json) đạt trong Edge, Chrome, Firefox và WebKit trên Windows. Sau chặn, khi quay lại, API trả 404 và ẩn khoản. Cửa sổ giữ nguyên có thể còn dữ liệu đã hiện tới lần kiểm tiếp theo. Xem [chu kỳ kiểm tra và ảnh](finance-reads/README.md).

### 23/12 · Bộ lọc chi phí và thứ tự Tab

[Trước và sau sửa](tab-path/README.md). Ở 350 px, bộ lọc “Vé tham quan” nhận tiêu điểm nhưng chỉ hiện 19 px. Sau 2c250372 và 1b87c6a0, đủ cả nút trên 96 lượt, 274 lượt Tab có tên và vai trò trên năm trang. Bài thử 4782a396 kiểm kết nối Listen cục bộ sau lỗi WebKit. [Lọc 21 khoản riêng](tab-path/ledger.json) trả đúng tổng từng bước.

[Dựng sạch](clean43/build.txt) và [243 bài kiểm thử](clean43/tests.txt) tại 2c250372. Sau đó 1b87c6a0 chỉ đổi editorial.css. Dựng lại từ Git archive của src, cài 499 gói offline, so OpenAPI, typecheck, lint, build, [chạy lại 141 bài web và token](clean44/tests.txt). Hai dòng mã cây Git giống nhau trong tệp này đối chiếu services/api ở hai commit. [Kết quả dựng sau chỉnh CSS](clean44/build.txt) giữ cảnh báo phụ thuộc ở bước cài đặt. Chưa chạy trình đọc hệ thống hoặc điện thoại thật.

## B02 · Hôm nay trên Firestore Emulator · 23/12/2026 · 9f4815f8

[Bộ kiểm](../../../../src/scripts/check-m5-rules.mjs) · [Kết quả gốc](contention/replay.json) · [18 chỉ mục ghép](following/inventory.json) · [Đọc, ghi và giao dịch](workload/README.md) · [Chi phí truy vấn quỹ theo quy mô](finance-reads/README.md).

Chạy từ src với JDK 21, TRIPMATE_RUN_KIND=canonical-ephemeral, dự án demo tách riêng. Lệnh `node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m5-rules.mjs"`. Đã kiểm lại 32 lượt đọc theo quyền, có 9 lượt được phép. Phép đếm biểu thức rules không thể quy ra tiền.

Để đối chiếu kết quả khi Query Explain trả “No explain results”, bài thử đọc riêng dải throughDay từ ngày hôm qua theo thứ tự throughDay, fromDay, ID. Mỗi trang tối đa 16 tài liệu, kiểm fromDay đến hết ngày mai tại máy rồi dừng sau 8 kết quả hoặc hết dải. Ghép 2 chuyến tiếp theo từ truy vấn riêng, so ID và thứ tự với hàm todayCandidates của ứng dụng. Chỉ bộ kiểm có bước đọc thêm này. 9/9 bộ dữ liệu trùng khớp.

| Dữ liệu thử | Số tài liệu bộ kiểm nhận cho dải thứ nhất | Số được xét trong vòng lặp | Được chọn gần / tiếp theo |
| --- | ---: | ---: | ---: |
| 100 chuyến hỗn hợp | 16 | 8 | 8 / 2 |
| 12 hoặc 300 chuyến đã qua | 0 | 0 | 0 / 0 |
| 12 hoặc 300 chuyến gần ngày | 12 hoặc 16 | 8 | 8 / 0 |
| 12 hoặc 300 chuyến tương lai | 12 hoặc 300 | 12 hoặc 300 | 0 / 2 |
| Chỉ 3 chuyến khớp ở cuối dải | 12 hoặc 300 | 12 hoặc 300 | 3 / 2 |

Khi có 300 chuyến tương lai, bộ kiểm xét 19 trang để kết luận không có chuyến gần ngày. Giới hạn số kết quả không đảm bảo giới hạn số mục phải xét. Đây là lượng công việc đo trên cách đọc đối chiếu. Không thể suy ra Firestore cũng quét 300 mục hay tính phí 300 lần đọc. Giữ chỉ mục Hôm nay sau cờ thử nghiệm. Nếu được phép đo trên hạ tầng đích, đối chiếu hai phân bố bất lợi này và nhóm nhiều chuyến đã qua trước khi đổi thứ tự trường hoặc tăng ghi để tạo thêm danh mục.

## Android 15 và bản dựng sạch · 23/12/2026 · 92585c80

[Thử trực tiếp trên Pixel giả lập](pixel/README.md) với Chrome Android, Gboard, TalkBack và dữ liệu demo. Đã sửa cuộn để ô mật khẩu và nút Đăng nhập cùng hiện khi bàn phím mở. Tệp kết quả lưu vị trí và mã phản hồi, không lưu tài khoản hoặc ảnh đăng nhập.

[Dựng sạch](clean45/build.txt) từ git archive 92585c80:src vào thư mục trống, Node 24.19.0, npm 11.17.0. Cài 499 gói từ cache bằng npm ci --offline --no-audit --no-fund. Giữ cảnh báo gói cũ và hai postinstall chưa cấp quyền. Dùng npm run openapi --workspace @tripmate/api so hash trước và sau, rồi npm run typecheck, npm run lint và npm run build. Tất cả qua.

[Lần chạy tổng](clean45/first.txt) trên Auth và Firestore giả lập mới trả mã 1. Phần môi trường 8/8 và API 94/94, web 140/141. Dấu vết React của bài điều hướng có hai cách biểu diễn đường dẫn thư mục tạm của Windows trong cùng lượt, tên rút gọn 8.3 và tên đầy đủ. [Chạy lại web và token](clean45/web.txt) ở cùng bản giải nén bằng đường dẫn đầy đủ, lệnh `npm test -w @tripmate/web -w @tripmate/design-tokens` trả 0. Không thay mã hoặc cài lại. Kết quả gộp sau kiểm lại là 243/243 bài cùng bước đồng bộ token. Để tái lập trên Windows, lấy đường dẫn đầy đủ bằng `(Get-Item -LiteralPath $dest).FullName` rồi chạy từ thư mục đó.

## D03.03 · 23/12/2026 · 3095e95b và 1181c287

Khi Tạo nhanh đổi trạng thái, NavItem giữ các liên kết còn lại nếu props không đổi. Giữ chuyển động, nhãn, thao tác mở và vị trí của bảng. [Phép đo thao tác và thời gian dựng hình trên hai cấu hình Pixel](menu-profile/README.md) gồm 92 lần mở hoặc đóng có đối chiếu, tách các lượt chẩn đoán khỏi số liệu bình thường. [Kiểm tra trên bốn trình duyệt](menu-profile/motion.json) đạt 24 lượt và 8 lượt Back. Mẫu máy ảo không chứng minh hiệu năng thực tế trên điện thoại.

[Dựng sạch 1181c287](clean46/build.txt) bằng git archive của src vào thư mục trống, Node 24.19.0, npm 11.17.0. Dùng đường dẫn đầy đủ cho cả bước npm test. Cài ngoại tuyến 499 gói từ cache, giữ các cảnh báo gói cũ và hai postinstall chưa cấp quyền. Tạo lại OpenAPI và so hash, kiểm kiểu, lint và build web cùng API đều qua. [Lệnh tổng đạt 243/243](clean46/tests.txt) gồm 141 bài web, 8 cấu hình, 94 API và bước kiểm đồng bộ token. Lần chạy này không cần chạy lại thành phần riêng. CLI Firebase và JDK 21 dùng từ máy phát triển, Auth và Firestore chạy lại trong dự án demo. Nội dung apps, services và packages không đổi từ 3095e95b đến 1181c287.

## B02 · 23/12/2026 · 5b071356

[Đo chỉ mục, Rules và 264 yêu cầu trong Firestore Emulator](scan/README.md). Hôm nay giữ nguyên dãy chuyến trong 10 bộ khi thêm điểm bắt đầu vào thứ tự truy vấn. [Chạy lại directory](scan/directory.json) ở 2, 20 và 100 chuyến, có đổi ngày, đổi vai và con trỏ cũ sau thu hồi. Cờ TRIPMATE_TODAY_CURSORS=off khôi phục cách cũ trong demo. Số liệu máy ảo tách riêng khỏi giả định chi phí khi phát hành.

[Dựng sạch 5b071356](clean47/build.txt) từ git archive HEAD:src vào thư mục trống. Cài 499 gói bằng npm ci --offline --no-audit --no-fund. Ghi lại cảnh báo phụ thuộc cũ và hai postinstall chưa cấp quyền. OpenAPI giữ nguyên hash. Typecheck, lint, build đạt. [Kết quả 243/243](clean47/tests.txt) gồm 141 web, 8 cấu hình, 94 API, kèm kiểm đồng bộ token. Dùng npm --prefix với tên thư mục đầy đủ bên trong emulators:exec như lượt 46. Không chạy lại riêng bài nào.

## D03 · 23/12/2026 · b7d0f275 và cd6dc30a

[Pixel và chuyển động ở các nhóm ngoài Tạo nhanh](pixel-interactions/README.md). 108 thao tác trong bốn lượt đầy đủ. Trên phiên bản cd6dc30a, chỉ báo nháp theo dõi sự hiện diện của nội dung và nhóm thay vì mỗi thay đổi văn bản. Độ trễ lần mở đầu của thảo luận và soạn ảnh vẫn cần chú ý. [Xem thử hai vai trên 5b071356](clean47/preview.json).

[Build sạch cd6dc30a](clean48/build.txt) với [243 bài đạt](clean48/tests.txt), gồm 141 web, 8 cấu hình và 94 API cùng kiểm token. Lệnh và môi trường như lượt 47. [Kiểm riêng trình duyệt](pixel-interactions/compose-first.json) có lỗi thời điểm trả focus WebKit, không được phát hiện bởi bộ test trên.

## Bản web 3c0299c9 · 23/12/2026

Sửa thời điểm trả tiêu điểm ở Modal. [Soạn bài trên bốn trình duyệt](pixel-interactions/compose-fixed.json) kiểm lúc phần tử biến mất và sau khi đóng. 8/8 trường hợp đạt. [Ảnh và quy trình kiểm lại](pixel-interactions/README.md). [Dựng sạch](clean49/build.txt) bằng git archive của src ở commit 3c0299c9, thư mục mới và đường dẫn đầy đủ, Node 24.19.0, npm 11.17.0, JDK 21, CLI Firebase có sẵn. 499 gói từ cache ngoại tuyến, giữ cảnh báo phụ thuộc cũ và hai postinstall chưa cho chạy. Tạo lại hợp đồng OpenAPI giữ đúng hash. Kiểm kiểu, lint, build web và API rồi [chạy npm test trong Auth và Firestore emulator](clean49/tests.txt). 141 web + 8 cấu hình + 94 API cùng bước kiểm token, không cần chạy lại từng phần.

## Bàn giao kiểm thử nội bộ · 23/12/2026

[Hồ sơ nghiệm thu và giới hạn](ban-giao.md). [Kiểm thảo luận và bảng thêm điểm](pixel-interactions/discussion.json) qua 40/40 tổ hợp trên bản 3c0299c9. [Bộ chạy d70fade9](routes/README.md) qua 53/53 lượt mở trực tiếp, Back và Forward trên 32 mã đường dẫn. Các thay đổi sau 3c0299c9 chỉ thuộc QA và tài liệu.

[Kiểm tập mã và bằng chứng](check-trace.ps1) cho 152 mã nguồn, 26 nhóm QA, 32 mã đường dẫn. Ghi nhận 150 mã nguồn đạt và 2 mã R03 ngoài phạm vi, 26 nhóm QA đạt theo kết quả gần nhất gồm T24.2, 32 mã đường dẫn đạt. Không cộng ba nhóm thành số tính năng. Trạng thái nghiệm thu chỉ áp dụng cho web thử nghiệm theo chỉ thị tiếp nối M0. Giữ quyền duyệt cuối và quyết định triển khai cho chủ sản phẩm.
