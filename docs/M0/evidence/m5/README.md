# M5 · Kiểm tra tích hợp và khôi phục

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
