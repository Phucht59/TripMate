# TripMate • M1 trên web thử nghiệm ngày 22/12/2026

Nhánh `Tripmate_beta2`, hồ sơ gốc `753c3651`. Bản chạy `e66d9914` và bản kiểm lỗi `36f5cdbb`. [TRACE](../../TRACE.csv) là nơi ghi trạng thái. Các ảnh là ảnh chụp ứng dụng với tài khoản giả lập, tự kiểm qua Playwright. Chưa có nghiên cứu với người dùng thật.

## Từ bài viết đến sáng khởi hành

1. Linh tạo chuyến Đà Lạt vào ngày giả lập 21/12. Chọn “Cuối tuần tới” ra 26–27/12. Lịch có bữa sáng lúc 08:15.
2. Trong [kết quả dalat](journey/lake-search.png), mở [bài của An Phạm](faults/tip.png), chạm ghim [Hồ Xuân Hương](journey/place.png). Bài là lời kể, ảnh hồ thuộc danh mục. [Bài ảnh Hội An](journey/post.png) dùng để kiểm tra mở ảnh và quay lại. Ba cách nhập da lat, Đà Lạt, dalat đều có một địa điểm. [Ẩm thực trống](journey/empty.png) có thể bỏ lọc riêng.
3. Chọn chuyến, [nhập nhầm 28/12](journey/outside.png), sửa lại 26/12, [xem trùng giờ](journey/add-clash.png) rồi xóa ngày giờ để [đưa vào Ý tưởng](journey/ideas.png). Lưu cá nhân bằng dấu trang là thao tác riêng. Người xem không được ghi lịch. Chủ và Editor sửa lịch, Companion gửi đề xuất.
4. [Xếp hồ lúc 08:00](journey/draft.png), giữ lịch trùng để thử, [tải lại](journey/clash-reload.png). Cả hai hoạt động tính 60 phút. [Bữa sáng trùng 45 phút](journey/breakfast-options.png). Chọn 09:00 khi không di chuyển hoặc 09:15 khi giả định cần 15 phút. Chỉ khi bấm lưu mới có [lịch và lịch sử mới](journey/edited.png).
5. Đổi chuyến, tải lại, đặt giờ 07:40 ngày 26/12 tại Việt Nam. Xem Hôm nay ở [1440](journey/today-1440.png), [1280](journey/today-1280.png), [768](journey/today-768.png), [390](journey/today-390.png), [350 px](journey/today-350.png). Đã kiểm tọa độ trong liên kết chỉ đường, không mở dịch vụ ngoài. [Ghi đã ghé](journey/checked-in.png), hoàn tác và tải lại. [Khoản riêng 125.000 ₫](journey/private.png) tồn tại sau khi tải lại. [Kết quả từng bước](journey/result.json) có cả lỗi rỗng, 0, âm, sai định dạng và thử tài khoản khác.

## So trên cùng dữ liệu

Mốc trước dùng mã web từ `4149b3fd` với cùng API demo, tập ảnh và tài khoản. Cột dưới là tổng điểm dịch chuyển không tính thao tác gần đây trong lần đo. Tổng này bảo thủ hơn CLS theo cửa sổ. Không suy rộng thành chỉ số thực địa. [Dữ liệu trước](before/result.json) không phân tách cache, [dữ liệu sau](after/result.json) có lượt tắt cache và lượt bật lại.

| Rộng | Khám phá trước → sau | Tổng trước → sau | Cộng đồng trước → sau | Tổng trước → sau |
|---|---|---|---|---|
| 1440 | [Trước](before/explore-1440.png) → [Sau](after/explore-1440.png) | 0,317 → 0 | [Trước](before/community-1440.png) → [Sau](after/community-1440.png) | 0,165 → 0,0019 |
| 1280 | [Trước](before/explore-1280.png) → [Sau](after/explore-1280.png) | 0,348 → 0 | [Trước](before/community-1280.png) → [Sau](after/community-1280.png) | 0,118 → 0,0022 |
| 768 | [Trước](before/explore-768.png) → [Sau](after/explore-768.png) | 0,293 → 0 | [Trước](before/community-768.png) → [Sau](after/community-768.png) | 0,276 → 0,0013 |
| 390 | [Trước](before/explore-390.png) → [Sau](after/explore-390.png) | 0,240 → 0 | [Trước](before/community-390.png) → [Sau](after/community-390.png) | 0,154 → 0,0016 |
| 350 | [Trước](before/explore-350.png) → [Sau](after/explore-350.png) | 0,237 → 0 | [Trước](before/community-350.png) → [Sau](after/community-350.png) | 0,153 → 0,0025 |

- Ảnh và nơi chốn xuất hiện trước bản đồ. Mở bản đồ tốn thêm một chạm. Khi có một nơi, từ kết quả đến bộ chọn chuyến mất một chạm trực tiếp hoặc hai chạm qua chi tiết. Từ bài qua ghim đến bộ chọn mất hai chạm. Lưới ưu tiên thứ tự đọc và bàn phím. Bài ít ảnh vẫn có tác giả, phạm vi hạn chế và chữ. [Tối trên điện thoại](after/dark-390.png) và [desktop](after/dark-1440.png).
- [Menu tạo](after/menu-community-390.png) bật cạnh nút cộng. Escape trả focus. Story nằm trong luồng Cộng đồng. [Bản chữ cũ](journey/tip.png) để trống nửa hộp thoại trên desktop, [bản đã thu gọn](faults/tip.png) dùng một cột. Back từ nơi về bài rồi về đúng truy vấn. [Bài thứ 42](deep/result.json) trong bộ 46 bài thử giữ vị trí ở cả 390 và 1440 px.
- Bật lại cache ở 1440 và 390 px cho tổng bằng 0 trên Khám phá, tối đa 0,0026 trên Cộng đồng. [Story chậm 2 giây](stories/result.json) có dữ liệu, từ [đang đợi](stories/waiting-390.png) sang [đã tải](stories/loaded-390.png), bài đầu dịch 0 px. Trước sửa khoảng cách là 4 px với tổng 0,238, sau sửa là 0,030 ở 390 px và 0,033 ở 1440 px. Hết 24 giờ được kiểm qua thời hạn tạo và ép hết hạn tại emulator, ảnh trả 404.
- Ở 350 px khi [lỗi ảnh và cẩm nang](faults/partial.png) vẫn đọc bài và thêm hồ. Khi [nền bản đồ lỗi](faults/no-map.png) danh sách còn, tải lại bản đồ thành công. [Khôi phục](faults/restored.png) không tràn ngang. [Danh mục](catalog.csv) có 9 nơi thuộc 8 điểm đến, 2 nơi có thông tin tham quan. Chưa xác minh độc lập giờ, giá, giấy phép hoặc bổ sung quán ăn. Không suy ra giá bằng 0.

## Quyền, dữ liệu và cách chạy

- [Bộ sưu tập](review/saved.png) đổi tên qua API của chính tài khoản, tải lại và hoàn tác bỏ lưu. [Rút ngắn lịch](review/shorten.png) có lựa chọn xử lý điểm vượt ngày. [Đã chuyển sang Ý tưởng](review/shortened.png).
- [Xem trước mặc định](review/preview-private.png) bỏ chi phí ngay tại API, cho bỏ hoạt động theo phiên bản. [Bật dải chi](review/preview-cost.png) dùng tổng chung 3.200.000 ₫, bỏ 120.000 ₫ riêng. Khi xác nhận, API tính lại từ dữ liệu đủ quyền. [Sau đăng](review/published.png) và [biên bản](review/result.json). Cần kiểm thêm mọi bản dẫn xuất khi thu hồi nguồn.
- X06 giữ chính sách hiện tại. [Mô hình kiểm thử cách ly](../../../../src/services/api/test/settlement-policy.test.ts) tách người quản lý tài chính, xác nhận hai phía, tranh chấp và biên nhận với đơn vị tiền nhỏ nhất. Trước áp dụng cần chủ sản phẩm quyết định ai bổ nhiệm hoặc thu hồi người quản lý, ai có thể mở và xác nhận, cách hủy hoặc xử lý tranh chấp, cách giữ lịch sử đối soát cũ. Đề xuất giữ lịch sử cũ nguyên trạng, hai bên xác nhận giao dịch mới, tranh chấp giữ nguyên số dư.
- [Đo đọc API](reads-before.json) chỉ tính hàng chỉ mục và hồ sơ chuyến của Owner có ngày kết thúc, không tính xác thực, listener, chỉ mục tính phí, media hoặc grants. Với 2, 20, 100 chuyến, tải hết dùng 1, 2, 6 yêu cầu và 4, 40, 200 lượt đọc tài liệu theo cách đếm này. Khi chọn lại chuyến cuối, mỗi ca dùng 1 yêu cầu và 4, 40, 42 lượt đọc. 100 chuyến giảm từ 26.180 còn 5.489 byte JSON. Chưa có lựa chọn thì tìm thêm tối đa hai trang tự động, có nút xem tiếp. X03 tái hiện lỗi khoản riêng tăng phiên bản lịch từ 1 lên 2, sửa lịch trả 409.
- [Kết quả test](test.txt) gồm 98 web, 8 Node và 47 API, kiểm đồng bộ token. Đã chạy lint, typecheck, sinh OpenAPI và build web/API. [Kiểm điều hướng](shell.txt) gồm Edge headless, WebKit giả lập iPhone 13, cỡ chữ 200% và tương phản một số cặp màu. Chưa kiểm thiết bị thật. Không đưa token hoặc thông tin đăng nhập vào bằng chứng.

Trong `src` dùng Node 24, JDK 21, Edge và Playwright WebKit đã cài. Mỗi ca trình duyệt chạy riêng với Auth và Firestore demo, HTTPS loopback. Với ca before, truyền thêm `-Baseline` là thư mục src tuyệt đối của bản trước đã có phụ thuộc. Dùng môi trường emulator cho npm test và probe, không dùng tệp cấu hình thật.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
foreach ($case in 'flow','deep','review','layout','stories','faults','shell') {
  ./scripts/check-m1.ps1 -Case $case
}
$env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
$env:METADATA_SERVER_DETECTION = 'none'
foreach ($command in 'npm.cmd test','node --experimental-strip-types scripts/measure-m1.mjs') {
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json $command
}
```

Khôi phục trong môi trường thử bằng cách tắt `VITE_TRIPMATE_CALENDAR_PREVIEW=off` khi build và `TRIPMATE_CALENDAR_PREVIEW=off` ở API. Các trường mới là tùy chọn. Lùi giao diện trước rồi mới lùi API liên quan. Giữ chặn mặc định chi phí ở máy chủ hoặc tắt xuất bản khi lùi phiên bản. Code cũ tự kèm dải chi. Không xóa dữ liệu, đổi quyền hoặc sửa bản đã đăng. Lựa chọn Hôm nay chỉ giữ ID theo UID và phải kiểm lại quyền. Chưa triển khai từ xa.

## Khoản riêng và lịch • 22/12/2026 • 3ce3e05b

[Đo lại](reads.json) với cùng dữ liệu. Ghi 125.000 ₫ và gửi lại cùng mã đều trả 200. Phiên bản kế hoạch vẫn là 1, thao tác sửa lịch trên phiên bản đó trả 200. Hai yêu cầu sửa cùng khoản chỉ có một thành công, bản cũ trả 409. Kiểm xóa với phiên bản cũ, đổi người, thu hồi trước phát lại và số tiền không hợp lệ tại API. [154 ca và đồng bộ token đạt](test-cost.txt). Đã chạy lại OpenAPI, typecheck, lint và build.

Web gửi trường tùy chọn `independentPrivate` cho khoản riêng. Khi sửa và xóa cần phiên bản dòng. API vẫn đọc quyền, trạng thái chuyến và tổng cá nhân trong giao dịch. Các lệnh cũ, ngân sách và khoản chung vẫn dùng phiên bản lịch. X03 còn phần sổ chung. Không đổi chính sách tài chính. Tắt chế độ mới bằng `VITE_TRIPMATE_PRIVATE_ENTRY_VERSION=off` và `TRIPMATE_PRIVATE_ENTRY_VERSION=off`. Giữ API tương thích đến khi hết lệnh chờ gửi lại. Không ghi lại kế hoạch khi phục hồi.

## Thu hồi và quyền xem • 22/12/2026 • 3fc89448

- Kiểm [đổi tài khoản trên cùng trình duyệt](access/result.json) và hai phiên Edge. Hai chuyến có cùng tên khiến lượt đầu chọn nhầm bản sao. [Bộ chọn mới](access/chooser.png) có vai trò và ngày, test đối chiếu ID. Minh đang ở [lịch chung](access/before.png), [mất mạng](access/offline.png), Linh thu hồi quyền qua API ở phiên khác. Khi [nối lại](access/reconnected.png), tài khoản chỉ thấy lịch còn quyền. Sau [tải lại](access/reload.png) không có yêu cầu cho ID cũ.
- [Trước rút cẩm nang](access/credit.png) và [sau rút rồi tải lại](access/withdrawn.png). Giữ lịch bản sao và ghi công nội bộ, gỡ liên kết và thông tin tác giả khỏi phản hồi khi không còn quyền. Danh sách chuyến bỏ thông tin nguồn. API chi tiết kiểm lại nguồn trong giao dịch đọc. Khi sao chép mới, kiểm quyền tác giả, chặn và phiên bản ngay trong giao dịch ghi. Vẫn cần kiểm màn hình giữ mở liên tục không tải lại.
- [Story](access/story-scope.png) và [cẩm nang](access/guide-scope.png) nêu phạm vi thành viên TripMate. [Kịch bản 10 tài khoản](social/test.txt) chạy với Vite dev, trình duyệt cục bộ và emulator. Đã kiểm [lời mời](social/invite-editor.png), [Editor](social/editor.png), [Viewer](social/viewer-expenses.png), đề xuất, ủng hộ, duyệt, [xung đột đối soát](social/stale-balance.png), [ngân sách 0](social/zero-budget.png), [lỗi lưu ghim](social/pin-problem.png), [tiếng Anh](social/pin-english.png) và [chữ lớn](social/pin-enlarged.png). Hai lần đối soát cùng số dư trả 200 và 409. Đây là luồng hiện có, chưa phải biểu quyết và phân công M2.
- Kịch bản trình duyệt mới chạy bằng `./scripts/check-m1.ps1 -Case access`. Lặp ca 10 tài khoản bằng `node --experimental-strip-types scripts/check-social-journeys.mjs` trong emulators:exec như trên. Sau một lần ca tranh chấp lịch hết giờ ở ngưỡng 5 giây, đặt riêng ngưỡng 30 giây cho ca đó, không đổi kỳ vọng. [Bộ 154 ca và token chạy lại đạt](access/tests.txt). Typecheck, lint và build đều đạt.

## Cộng đồng • 22/12/2026 • cac80ab1

Kịch bản `./scripts/check-m1.ps1 -Case community` trên Edge, [kết quả](community/result.json). Đã kiểm lại lint, build và 98 ca web. Trang mặc định vẫn mở Cộng đồng. [Đang theo dõi trống](community/following.png) gợi ý tác giả và đường sang Khám phá, [Nhóm](community/groups.png) giữ danh sách riêng. Kiểm Enter, End và bốn đích mở từ nút Tạo.

- [Bình luận có ghim](community/comment.png) mở bảng chọn, Escape về luồng bình luận, mở lại, bỏ ngày sai và [lưu Ý tưởng](community/idea.png). Sau tải lại [chỉ có một Phố cổ Hội An](community/confirmed.png). Yêu cầu ghi không kèm tên hoặc lời của người bình luận.
- Mở [nháp sau khi tải lại](community/draft.png), [xem phạm vi trước khi đăng](community/preview.png), quay lại sửa. Khi API lưu xong, trình thử chặn phản hồi. [Trạng thái chưa xác nhận](community/uncertain.png) cho thử lại. Sau tải lại, cùng mã thao tác nhận lại cùng ID bài. Tài khoản thứ hai nhận 404 cho bài Chỉ mình tôi. [Xem hai ảnh](community/photos.png) rồi Escape về chỉnh sửa, chưa tải ảnh lên dịch vụ thật.

## Gỡ bài khi đang thêm điểm • 22/12/2026 • b3d6fb98

Mở [điểm nhập tay](community/manual.png) từ bình luận tại 350 px. Có thông báo thiếu tọa độ trước khi lưu. Người viết gỡ bài ở phiên thứ hai. Lệnh lưu mới trả 404, [hộp thoại cũ ẩn](community/removed.png), tải lại lịch không có điểm đó. [Đường ảnh](community/result.json) trả 200 trước, 404 sau khi gỡ. Demo báo một media-cleanup-pending vì nhánh mô phỏng khóa DELETE. Đã xác nhận chặn phân phối, chưa xác nhận xóa byte ở dịch vụ lưu trữ.

Lệnh mới gửi `placeOrigin` tùy chọn để máy chủ kiểm bài, bình luận, tác giả, chặn và đúng địa điểm trong giao dịch. Chỉ giữ mã để thử lại trong phiên và dấu kiểm của lệnh ở biên nhận. Không đưa mã bài, mã bình luận hoặc tác giả vào đề xuất thường, lịch và bản cho Viewer. Lệnh cũ vẫn hợp lệ, thao tác đã ghi có biên nhận ngay cả khi nguồn mất. [155 ca tự động](community/tests.txt), lint, typecheck, build và luồng Đà Lạt đạt. Trường mới được dùng khi tạo chuyến, lưu hoạt động hoặc đề xuất từ bài. Khi lùi bản phải để API tương thích cho lệnh còn chờ. Mở lại ca community và flow khi thay đổi đường này.

## Tìm kiếm và chi phí • 22/12/2026 • f2b8258c

Kịch bản `./scripts/check-m1.ps1 -Case filters` trên Edge. [Ở 390 px](filters/combined.png), nút đen chọn loại, nút nhạt gỡ riêng gu. Chọn Tất cả vẫn giữ gu và điểm đến. Xóa mọi bộ lọc vẫn giữ từ đã gõ. [Tại 1440 px](filters/desktop.png) chỉ có một hồ, bài và cẩm nang đi kèm qua ID hoặc chữ khớp. Máy chủ trả tên, vùng và tên khác theo từng bài đã qua quyền. Danh sách vùng chỉ tải khi mở bộ lọc. Giữ đường cũ cho API thiếu nhãn. [Kết quả](filters/result.json) không có lần đọc thêm /v1/places không điều kiện từ sau trang đầu đến khi chọn ngân sách. Số này không đo các tài nguyên khác hay toàn bộ phiên.

Một cẩm nang thử công khai khoảng 2–5 triệu đồng mỗi chuyến. [Lọc 2 triệu](filters/under.png) cho rỗng cả với cẩm nang thiếu giá. Ở mức 5 triệu [ảnh ban đầu](filters/within-first.png) đẩy thông tin cần so sánh xuống dưới. [Ảnh sau](filters/within.png) có tiêu đề, giá và người viết trước dock, không cần cuộn. Back vẫn giữ 5 triệu. Đây là giá tham khảo đã công bố, không truy vấn sổ chi. Gu dựa vào từ khóa hoặc mức chi có công bố. Chưa có phân loại ngữ nghĩa.

[155 ca và đồng bộ token](filters/tests.txt) đạt cùng với tạo lại OpenAPI, typecheck, lint và build.

## Từ địa danh tới điểm dừng • 22/12/2026 • 1afb8619

Kịch bản `./scripts/check-m1.ps1 -Case facts` trên Edge. Ở 350 px, [Phong Điền có hai vùng](facts/two-towns.png). Hai nút từng cùng chuyển chuỗi Phong Điền sang form. Giờ chọn dòng thứ hai đưa [Phong Điền, Cần Thơ](facts/town-selected.png) vào đúng ô, kể cả khi chỉ lọc còn một vùng trong kiểm thử hàm tạo nhãn.

Tại 1440 px, [lúc chờ](facts/waiting.png) và [sau tải](facts/ready.png) có [cùng tọa độ dọc](facts/result.json) ở tiêu đề, nút thêm, thông tin và hàng tab. Khối kinh nghiệm nằm dưới tab để khi dữ liệu đến muộn các đích chạm không nhảy. Ở Huế, từ Đại Nội mở [Chùa Thiên Mụ](facts/nearby.png) và về đúng Đại Nội. Chỉ lấy tối đa ba nơi khác trong cùng thành phố và vùng, ưu tiên gần theo đường chim bay. Đà Lạt không chèn nơi ở tỉnh khác. Có thể tắt ghi chú và gợi ý cùng vùng bằng `TRIPMATE_VISITOR_NOTES=off`. Khôi phục danh mục tĩnh bằng bản trước, không có dữ liệu người dùng cần đổi.

- [Đà Lạt](facts/dalat.png) có gợi ý từ [Vietnam Tourism về đi bộ và cà phê](https://vietnam.travel/things-to-do/8-things-to-do-in-dalat/) và [ăn sáng khu Hòa Bình](https://vietnam.travel/node/829). Giờ, giá tại hồ vẫn chưa xác nhận.
- [Hội An](facts/hoi-an.png) tách hai hạng vé khỏi [quy định phố đi bộ](facts/walking.png) theo [Trung tâm Bảo tồn Di sản văn hóa thế giới Hội An](https://hoianheritage.net/index.php/vi/news/Tin-tuc-su-kien/thong-bao-ve-hoat-dong-tham-quan-khu-pho-co-hoi-an-1711.html). [Buổi sáng trong phố cổ](https://vietnam.travel/things-to-do/girls-guide-weekend-hoi-an/) và [quán cà phê](https://vietnam.travel/things-to-do/top-things-to-do-hoi-an/) là gợi ý cấp thành phố.
- [Phân biệt hai vé tại Dinh](facts/tickets.png) theo [nguồn giá và giờ chính thức](https://dinhdoclap.gov.vn/gio-tham-quan/). Đã thay liên kết Hỏa Lò cũ bằng [thông báo vé ban ngày](https://hoalo.vn/Articles/4/26034/thong-tin-ve-gia-ve-tham-quan-ban-ngay.html). Ngày kiểm tra là ngày đọc nguồn. Chưa xác minh tại chỗ.

[Danh mục](facts/places.csv) và [độ phủ](facts/needs.csv) tạo bằng `node --experimental-strip-types scripts/catalog-coverage.mjs` và thêm `--needs`. Tám điểm đến, chín hồ sơ. Ba hồ sơ có thông tin vé, hai có giờ. Cột theo loại đếm hồ sơ được phân loại rõ ràng. Gợi ý ăn sáng, cà phê và đi bộ đếm riêng. Không chuyển lời gợi ý thành tọa độ, giá hay giờ.

Khi bổ sung, đối chiếu nguồn chính thức, ngày và phạm vi vé, quyền dùng ảnh và tọa độ. Kiểm trùng ID, tên chuẩn hóa theo vùng, tọa độ và tên khác trước khi cấp ID mới. Với chỉnh sửa giữ nguyên ID để bảo toàn lịch, cập nhật nguồn và chạy lại hai báo cáo. Khi có thay đổi giá hoặc nguồn chết, đối chiếu lại trước khi công bố. Đưa trường chưa xác nhận về null. Không đưa dữ liệu từ seed vào danh mục.

[156 ca tự động và kiểm token](facts/tests.txt) đạt cùng OpenAPI, typecheck, lint và build. Bổ sung một ca địa danh trùng vùng hiển thị.

## Đã lưu tới lịch nhóm • 22/12/2026 • 372b0ddc

Hai phiên độc lập cùng tài khoản. [Chọn bốn nơi](saved/chosen.png), tạo chuyến mới tự điền bốn thành phố. [Ô bị cắt](saved/new-first.png) đã đổi sang [ô tự xuống dòng](saved/new.png). Quay lại giữ bốn dấu chọn. Chọn chuyến sẵn có. [Lần đầu](saved/preview-first.png) chỉ thấy lần ghé hồ cuối cùng và ngày 2 xếp 17 giờ trước 8 giờ 30. [Bản sửa](saved/preview.png) liệt kê đúng ba hoạt động tại hồ, tránh thêm trùng và xếp cùng thứ tự với lịch. Đã dùng chung cách phân biệt chuyến trùng tên với hộp thêm điểm.

Phiên kia bỏ lưu Dinh ngay trước khi thêm. API trả 403, đọc lại không có thay đổi. [Bỏ điểm thiếu](saved/removed.png) vẫn giữ ngày đã chọn cho Sơn Trà. Xác nhận hai điểm, [tải lại ngày 2](saved/day.png), phát lại lệnh từ phiên thứ hai và bỏ lưu Sơn Trà. Đọc lại bằng API cho đúng một Sơn Trà ngày 2, một Thiên Mụ chưa xếp lịch và không phát sinh lần ghé hồ. [Kết quả](saved/result.json) chạy bằng `./scripts/check-m1.ps1 -Case saved` trên Edge 390 px. 99 ca web, typecheck, lint và build đạt. Chưa tạo chuyến mới ở ca này.

## Điều kiện giới thiệu cẩm nang • 22/12/2026 • 466b1ff4

[Ba cách gọi, một điểm](guides/distinct.png) khi ghim Hồ Xuân Hương rồi nhập tên không dấu và Xuan Huong Lake. Sau tải lại, nháp giữ đối tượng, ba dòng và giờ. Thay hai dòng bằng điểm dừng khác, điền tháng, giới thiệu và kinh nghiệm, [đủ 4 điều kiện](guides/eligible.png). [Xem trước](guides/preview.png) và [sau xuất bản](guides/published.png) ở 390 px. Máy chủ xác nhận phiên bản 1, chỉ thành viên, không chi phí. Khách nhận 404 qua liên kết và 0 kết quả khi tìm. Tiêu chí dùng chung chỉ áp dụng khi soạn và khi ghi mới, không xếp lại các bản đã đăng. Kiểm trùng dựa trên chuỗi chuẩn hóa và bí danh của ghim đã chọn, chưa phân biệt hai điểm cùng tên ở các thành phố khác nhau trong cùng cẩm nang.

Khám phá ở 1440 px [trước](guides/found-first.png) từng gợi ý thêm cả tiêu đề cẩm nang làm điểm tự nhập. [Sau sửa](guides/found.png) chỉ còn kết quả liên quan. Đã chạy lại `./scripts/check-m1.ps1 -Case guides` sau khi sửa ca thử đọc phản hồi lúc trang đang chuyển. [Kết quả](guides/result.json), [luồng Đà Lạt](guides/flow.json) và [157 ca kiểm thử cùng đồng bộ token](guides/tests.txt). Typecheck, lint, build và tạo lại OpenAPI đạt.

## Story đã hết hạn • 22/12/2026 • cafbf4ef

`./scripts/check-m1.ps1 -Case stories` chạy hai tài khoản Edge giả lập. Ở [1440](expiry/loaded-1440.png) và [390 px](expiry/loaded-390.png), chậm danh sách 2 giây, bài đầu không đổi tọa độ. Tổng xê dịch tương ứng 0,033 và 0,030. [Kết quả](expiry/result.json) xác nhận máy chủ tạo hạn đúng 86.400.000 ms. Sau đó rút ngắn riêng bản ghi giả lập còn 12 giây, không chờ thực tế một ngày.

Tài khoản thứ hai có đồng hồ chậm 36 giờ. [Dừng trình xem](expiry/paused.png) vẫn [tự đóng khi hết hạn](expiry/after-expiry.png), cả hai phiên mất ảnh thu nhỏ trước khi tải lại. Yêu cầu thumbnail từ 200 về 404, ảnh đầy đủ và trả lời đều 404. Không có tin nhắn gửi thật. Máy chủ gửi thêm `serverNow` theo trang, web đo thời gian đã trôi từ đầu yêu cầu. Cách này có thể ẩn sớm tối đa bằng thời gian chờ phản hồi. Bản API cũ thiếu mốc giờ vẫn dùng giờ máy, không đổi dữ liệu đã ghi.

Đã tạo lại OpenAPI, chạy typecheck, lint, build và [159 ca tự động cùng đồng bộ token](expiry/tests.txt). Còn kiểm thiết bị ngủ dài và chặn trong lúc đang xem.

## 22/12 · f18d34c7 · Câu hỏi và đánh giá gắn địa điểm

Chạy `check-m1.ps1 -Case purpose` trên bản build Edge mô phỏng với hai tài khoản. Ở 390 px, Linh mở lại nháp, [xem trước](purpose/preview-question.png) và hỏi người theo dõi khi chưa có ghim. Người nhận bấm Gợi ý địa điểm ngay trong [bảng tin](purpose/feed.png). Với cùng truy vấn, [lần đầu](purpose/suggest-first.png) lời nhắc sai vai và lựa chọn nhập tay đứng trước hồ. [Sau chỉnh](purpose/suggest.png) dòng đầu chọn đúng hồ trong danh mục, giảm nguy cơ tạo tên rời. Linh [nhận lại ghim](purpose/received.png) sau tải lại. Đánh giá cần nội dung và đúng một địa điểm, [thiếu ghim](purpose/missing.png) bị chặn, API trả 422. [Bản riêng tư](purpose/preview-review.png) trả 404 cho tài khoản thứ hai. Ở 1440 px, mở [hồ](purpose/review.png) rồi [chọn chuyến](purpose/schedule.png). [Kết quả](purpose/result.json) và [161 kiểm thử cùng đồng bộ token](purpose/tests.txt). Typecheck, lint, build đạt. Chạy lại community trước chỉnh thứ tự, vẫn có một yêu cầu dọn media chờ trong adapter dev.

Chỉ phân loại bài viết, không cộng sao. Chưa kiểm tải tệp thật cho bài kèm ảnh. Có thể tắt bộ chọn mới bằng `VITE_TRIPMATE_POST_PURPOSE=off`, bỏ kiểu trong nháp trước khi đăng. Giữ API khi còn hàng đợi. Sau đó `TRIPMATE_POST_PURPOSE=off` chặn tạo mới, giữ biên nhận cũ. Bài không có trường purpose vẫn hợp lệ. Chưa xác minh hiển thị trên client cũ.

## 22/12 · ed6baa39 · Hộp thư, nhóm và thông báo

Dùng `scripts/check-m1.ps1 -Case inbox` trên bản build Edge mô phỏng. [Kết quả API và trình duyệt](inbox/result.json), [số lần đọc và điều hướng](inbox/probes.txt), [kiểm thử tự động](inbox/tests.txt). Typecheck, lint và build đều đạt.

* [Tìm Mai](inbox/waiting.png) vẫn có dấu chưa đọc dù 21 thông báo khác đã đẩy tin ra khỏi trang đầu. [Tin đầu](inbox/request.png) đến được. Gửi tiếp và tự quyết định thay người nhận đều trả 403. [Từ chối](inbox/declined.png) giữ tin đầu và cho khôi phục sau reload, phía gửi vẫn thấy chờ. Chấp nhận khi đã từ chối hoặc từ chối sau khi chấp nhận trả 409. Ca này kiểm bằng yêu cầu API cũ, chưa đo hai thao tác bấm cùng mili giây.
* Tải trước mở đúng hội thoại và không ghi đã đọc. Khi người gửi nhắn thêm trong lúc đánh dấu, bản cũ nhận [409 và vẫn chưa đọc](inbox/newer.png). Người nhận dùng hai tab cùng phiên, bấm biểu tượng thư ở tab thứ hai, hai tab đồng bộ theo phiên bản rồi reload. [Ngắt một POST](inbox/offline.png) rồi [thử lại](inbox/sent.png) giữ cùng mã tin. Phía nhận đọc lại bốn tin đúng thứ tự, chỉ một bản trả lời. Chưa thử mất mạng dài trên thiết bị thật.
* 1440 × 900, [khung ban đầu](inbox/desktop-first.png) cắt ô soạn. [Sau chỉnh](inbox/desktop.png) đáy ô ở 884 px, như [1280](inbox/chat-1280.png). Ở [768](inbox/chat-768.png), [390](inbox/chat-390.png) và [350](inbox/chat-350.png), đáy ô ở 836/844 px. [Mở báo cáo lần đầu](inbox/report-first.png) dẫn sang cài đặt sát xóa tài khoản. [Bản chọn](inbox/report.png) ở ngay trong hội thoại, một chạm từ thông tin, không phải tìm lại người gửi. API emulator nhận loại hồ sơ, handle, lý do và mã thao tác, không tự chép lời nhắn. Sau khi chặn, cả hai phía đều mất quyền đọc chat. [Thông báo cũ](inbox/unavailable.png) bỏ liên kết. So với [ban đầu](inbox/unavailable-first.png), hai mũi tên cho biết còn [loại thông báo khác](inbox/filter.png).
* Ba người trong chat Hội An. [Trước lời mời](inbox/group-hidden.png) Minh đọc bài nhóm nhưng chuyến riêng trả 404, tên chuyến và liên kết bị ẩn. [Sau khi nhận lời](inbox/group-allowed.png) thẻ chuyến và lối đề xuất hiện ra. [Gỡ Minh khỏi chat](inbox/group-revoked.png) ẩn hội thoại đang mở, bài nhóm và tin nhắn trả 404. Chuyến giữ quyền 200. Chat và bài nhóm cùng kiểm danh sách beta2Threads.people, chuyến kiểm grant riêng. Số hiển thị trong chat đã ghi rõ phạm vi.
* Chạy `check-notice-links.mjs after --no-artifacts` và thêm `--resize` bằng dữ liệu giả trên Vite, Edge tối tiếng Việt và Anh. Sửa kịch bản chọn bộ lọc theo tên sau khi có thêm Bình luận, khớp nhãn lời mời hết hạn và tiêu đề mobile. 28 lần ghi trạng thái. Back sau phân trang lệch dưới 0,5 px, đánh dấu giữ vị trí và focus khi đổi giữa 390 và 1440. `check-read-cost.mjs --notices` trên emulator kiểm cursor, quyền và thử lại. Với một phòng, thêm unread=1 tăng từ 45 lên 46 tham chiếu tài liệu trong phép đo mở kết hợp. Đây là đếm tham chiếu chứ chưa phải hóa đơn. Bỏ truy vấn danh sách thông báo chung trong inbox. Khi nhận đầu tin mới, làm mới quyền cho phòng đang mở.

Có thể tắt biên nhận mới bằng `TRIPMATE_INBOX_RECEIPTS=off` và tắt từ chối mới bằng `TRIPMATE_REQUEST_DECLINE=off`. Khôi phục vẫn dùng được. Trường declined tùy chọn giữ nguyên hàng chờ cũ. Duy trì API hỗ trợ trạng thái này đến khi xử lý xong yêu cầu đã từ chối. Không ghi đè hay chuyển đổi dữ liệu cũ. Khi thiếu BroadcastChannel, đọc lại từ máy chủ sau tải lại. Còn kiểm đồng bộ khi nhiều thiết bị mở lâu, chi phí với danh sách dày và chồng chéo quyền trưởng chuyến.

## 22/12 · 4aae1e67 · Hồ sơ và thu hồi ảnh đang xem

Chạy `check-m1.ps1 -Case profile` trên Edge bản build với ba tài khoản, hai tab của người xem. [Nhật ký của Minh](profile/self.png) chỉ hiện với chính Minh. [Người lạ](profile/stranger.png) nhập URL có tab private vẫn chỉ mở hai tab công khai và xem hai bài. Khi theo dõi thì hiện [ba bài](profile/mirror.png). Trước khi sửa, bỏ theo dõi ở tab desktop làm API ảnh trả 404 nhưng [tab kia còn giữ ảnh](profile/mirror-stale.png). Sau sửa, [trong lúc cố tình giữ phản hồi](profile/pending.png) không còn ảnh hoặc số đếm cũ. [Khi máy chủ trả về](profile/mirror-after.png) số bài còn hai. Thử lại khi [đang xem ảnh lớn](profile/open.png), [ảnh bị gỡ ngay](profile/revoked.png), sau đó theo dõi lại thì ảnh chỉ hiện sau khi trang được cấp quyền. [Chặn](profile/blocked.png) khiến truy vấn hồ sơ từ cả hai phía trả 404. [Kết quả](profile/result.json).

Ở 1440 × 900, [trước](profile/follower-first.png) ảnh đơn bị cắt ngang, hai tab cách nhau gần hết trang. [Sau](profile/follower.png) phần tên, hành động, tab và ảnh dùng cùng chiều rộng tối đa 1080 px. Người đọc vẫn chạm một lần để mở bài, Escape về lưới, ảnh cao hơn nên có thể phải cuộn để xem hết chú thích. Kiểm [1280](profile/profile-1280.png), [768](profile/profile-768.png), [390](profile/profile-390.png), [350](profile/profile-350.png). Thêm 154 phép kiểm bố cục Edge tối trên Vite với dữ liệu giả bằng `check-profile-refinement.mjs after --no-artifacts` trước chỉnh căn trái lần cuối. [Ma trận](profile/layout.json) không có tràn ngang được phát hiện. [Kiểm thử](profile/tests.txt), typecheck, lint và build đạt.

Tín hiệu qua BroadcastChannel chỉ yêu cầu kiểm lại quyền, không chứa tài khoản hay bài. Dự phòng bằng sự kiện storage. Chưa kiểm trường hợp cả hai bị vô hiệu hóa hay thay đổi quyền từ máy khác khi trang mở liên tục. Không đổi dữ liệu máy chủ. Còn kiểm bài sau nhiều trang, số đếm khi nguồn mất quyền giữa lần tải tiếp, album và bản đồ dấu chân.

## 22/12 · 795905bc · Khôi phục tài khoản và yêu cầu xóa

Chạy `check-m1.ps1 -Case account` trên Edge 390 px, Firebase emulator, tài khoản dùng một lần. Bộ gửi giả trong tiến trình chỉ nhận đúng địa chỉ thử. Ảnh che ô nhập và mã. [Khôi phục](account/reset.png), [đổi xong](account/reset-done.png), đăng nhập bằng mật khẩu mới. Đổi sáng/tối theo hệ thống giả lập, chọn [tối tiếng Anh](account/dark.png) qua reload và [sáng tiếng Việt](account/light.png). Bỏ chặn qua cài đặt. Hai lần API mô phỏng 401 liên tiếp sau thử làm mới phiên đưa ra [đường đăng nhập](account/expired.png). Chưa đo hết hạn tự nhiên và thu hồi phiên ở nhà cung cấp.

* Xuất dữ liệu bị ngắt khi tải bình luận. [Lỗi cũ](account/interrupted-first.png) dưới nút xóa dễ khiến hiểu nhầm. [Lỗi mới](account/interrupted.png) nằm bên xuất dữ liệu và có thử lại. Không có tệp dở. Lần sau tải đúng một JSON chứa đủ 14 nhóm của tài khoản thử, đọc kiểm trong bộ nhớ, bỏ bản tải tạm.
* [Mã sai](account/rejected.png) không ghi yêu cầu. Mã đúng ghi đúng một trạng thái requested. [Trước](account/requested-first.png) nút tạo yêu cầu vẫn còn. [Sau](account/requested.png) hiện mã và hỗ trợ sao chép thủ công nếu trình duyệt từ chối. [Sau tải lại](account/recover.png) mã không hiện lại cho đến khi xác minh. Tăng 61 giây trên đồng hồ OTP giả lập, xác minh lần hai nhận đúng cùng mã và giữ thời điểm yêu cầu. [Tra cứu sau đăng xuất](account/tracking.png) đúng trạng thái. Làm chậm phản hồi rồi xóa đầu vào, không hiện kết quả của mã cũ.

[Kết quả trình duyệt](account/result.json) và [kiểm thử](account/tests.txt). Build, lint và typecheck đạt. Không gửi thư thật, không chạy tác vụ xóa dữ liệu. Chưa chứng minh chuyển sang processing/completed hay xóa ở nhà cung cấp. Không thay đổi giao thức OTP, dữ liệu hoặc quyền.

## Quyền chuyến đi và nhóm chat · 22/12/2026 · ea2c61b6

Chạy `./scripts/check-m1.ps1 -Case members` với bốn tài khoản tách biệt trên Edge giả lập. [Kết quả](members/result.json) và [bộ kiểm thử](members/tests.txt). Ở 1440 px, [dán liên kết](members/invite-link.png) từ tên miền TripMate chọn đúng người nhận. Liên kết khác bị chặn. Kiểm khoảng 48 giờ trên dữ liệu do máy chủ tạo, rồi cho lời mời trong emulator hết hạn sớm để thử 410. Đã thử hủy, từ chối, gửi lại, nhận đồng thời hai lần và kiểm tra chỉ có một sự kiện nhận. Lời mời cũ vô hiệu sau khi [chuyển chủ chuyến](members/transfer.png).

- [Bạn đồng hành, 390 px](members/companion.png) và [Chỉ xem, 350 px](members/viewer.png) có lối ra ngay trong màn hình được phép. Rời chuyến rồi vào lại cùng vai trò vẫn chặn [xác nhận thu hồi cũ](members/stale.png), đổi vai và chuyển chủ cũ. Gửi lại yêu cầu đã hoàn tất trả đúng biên nhận. Mọi bản ghi chi chung và riêng được so theo ID, thời điểm cập nhật và số tiền. Người tạo chuyến cần chuyển quyền trước khi rời. Quyền tài chính của Editor vẫn theo bản hiện hành.
- [Rời nhóm chat](members/chat.png) đóng [bài viết ở tab khác](members/posts-closed.png), gỡ khỏi hộp thư và xóa thông báo tin nhắn của người rời. Nội dung của thành viên khác còn nguyên. Rời nhóm giữ quyền chuyến và ngược lại. Người tạo nhóm không có thao tác tự rời khi còn quản lý nhóm.
- Lần đầu thử thu hồi trực tiếp, bản device-review nghe Firestore ở cổng 8080, khác cổng 19830 của bộ QA. Đã sửa riêng cho demo loopback có biến cấu hình rõ ràng, kiểm tra lại [màn hình bị thu hồi khi đang mở](members/revoked.png). Không thay đổi kết nối phát hành.
- `TRIPMATE_SELF_LEAVE=off` ẩn hai thao tác tự rời khi đọc mới và từ chối lệnh mới, vẫn đọc được biên nhận đã ghi. Không tự phục hồi quyền đã rút. Dùng lời mời mới hoặc thêm lại vào nhóm. Hai thao tác tự rời cần phiên bản quyền. API quản trị vẫn nhận payload cũ thiếu phiên bản để giữ tương thích, nên tab từ bản cũ chưa được bảo vệ trước xác nhận lỗi thời. Phiên bản lấy từ lần đọc hiện có. Danh sách thành viên đọc quyền, chặn và hồ sơ theo cùng giao dịch chỉ đọc.

Typecheck, lint, build và OpenAPI đã chạy. 104 ca web, 8 ca Node, 49 ca API và kiểm đồng bộ token đạt. Nút gửi lời mời còn dùng màu xanh cũ, sẽ đồng bộ ở lượt rà giao diện.

## Album riêng, gỡ ảnh và bản đồ dấu chân · 22/12/2026 · 4f99b799

Tái hiện bằng `./scripts/check-m1.ps1 -Case album -Baseline <thư-mục-src-của-M0>`. Hai giao diện dùng cùng API giả lập và cùng tài khoản, một lần ghé Hồ Xuân Hương, một ảnh thử còn lại là ảnh đèn lồng Hội An. Ảnh chụp Edge giả lập. Không suy ra vị trí ghé từ nội dung ảnh.

| Khổ | M0 tại 4149b3fd | Bản phát triển |
|---|---|---|
|1440|[Trước](album/before-1440.png)|[Sau](album/album-1440.png)|
|1280|[Trước](album/before-1280.png)|[Sau](album/summary.png)|
|768|[Trước](album/before-768.png)|[Sau](album/album-768.png)|
|390 tối|[Trước](album/before-390.png)|[Sau](album/album-390.png)|
|350|[Trước](album/before-350.png)|[Sau](album/album-350.png)|

Bản cũ lấy ảnh từ danh mục địa điểm, chữ nằm trên một dải tối. Thẻ mới ưu tiên chính ảnh còn quyền xem, đặt tên và số ảnh trên nền riêng. Giữ một lần chạm để mở album. Nếu thiếu ảnh riêng thì ghi rõ ảnh địa điểm. Ở 390 px, đổi ảnh đơn từ 4:3 sang 16:9 để số ảnh và trạng thái riêng tư hiện phía trên dock.

- [Kết quả](album/result.json) cho thấy 10 hoạt động đã lên kế hoạch tạo 0 dấu chân. Ghi một lần ghé rồi thử lại cùng lệnh chỉ tạo [một ghim](album/map.png). Chủ chuyến không xem được [ảnh và ghi chú riêng](album/private.png) của bạn đồng hành.
- Kho WebP giả lập trong bộ nhớ, API kiểm chính dữ liệu ảnh đã gửi. [Mất phản hồi](album/interrupted.png) sau khi nhận ảnh đầu tiên, lưu lại hai ảnh chỉ cần tổng cộng hai lần PUT tới kho. [Gỡ và hoàn tác](album/remove.png) trước khi lưu. Sau khi lưu, liên kết cũ trả 404, thêm lại từ mã cũ trả 422. [Tab còn bản nháp](album/conflict.png) giữ được ghi chú mới và chỉ một ảnh còn hiệu lực. Xử lý phản hồi cũ 409. Đã thử tắt `TRIPMATE_ALBUM_DETACH` và `TRIPMATE_ALBUM_SIGNALS` bằng giá trị `off`. Không phục hồi ảnh đã gỡ khi tắt tính năng.
- Thu hồi quyền khi đang mở ảnh, danh sách album và bản đồ trong ba tab. [Không còn ghim](album/revoked.png), thẻ album, ghi chú hay ảnh. Mỗi trang tối đa 20 bản ghi dùng chung một giao dịch, gộp đọc trùng theo đường dẫn. Hồ sơ theo dõi tối đa một quyền cho từng chuyến khác nhau đã tải, ngừng khi ẩn. Ảnh bìa riêng chỉ tải khi thẻ gần màn hình.
- Chưa kiểm gỡ ảnh trên hai thiết bị vật lý. Thông báo sửa kỷ niệm giữa các tab dùng BroadcastChannel, không mang nội dung cá nhân. API chặn ảnh đã gỡ ngay trong giao dịch. Hàng đợi dọn tệp dùng cơ chế hiện có của ứng dụng. Cần diễn tập tiếp trường hợp mất phản hồi ngay khi gỡ và đóng hẳn trình duyệt trước khi lưu hàng đợi. Chưa nghiệm thu đồng thuận recap.

[Tổng hợp test](album/tests.txt) đạt 104 web, 8 Node, 49 API và đồng bộ token. Đã chạy OpenAPI, typecheck, lint và build.

## Cẩm nang sau thu hồi · 22/12/2026 · 36ca2114

`./scripts/check-m1.ps1 -Case withdrawal`, hai phiên trình duyệt Edge giả lập, Firebase và tin nhắn đều ở máy thử. [Tái hiện trước sửa](withdrawal/before.json) ở 4f99b799. Sau khi bản 1 bị gỡ, xuất bản bản 2 từng khiến liên kết bản 1 trả 200 trở lại, bài cũ hiện lại thẻ và lịch độc lập khôi phục liên kết nguồn đã bị thu hồi. [Sau sửa](withdrawal/result.json) cả ba điểm vào vẫn bị chặn. [Bản đã rút](withdrawal/old.png) và [bản mới](withdrawal/new.png) dùng cùng mã cẩm nang.

- Ghi số phiên bản cao nhất đã rút ngay trong giao dịch. Áp dụng cho cả hai đường xuất bản. Bản 2 vẫn xem được khi chỉ sửa thành bản 3. Sau lần thu hồi kế tiếp và xuất bản bản 4, các bản 1–3 trả 404. Khách và thành viên không thể đọc lại bản 1. Hộp sao chép đang mở đóng lại và bỏ chi tiết khi bị từ chối. Gửi lại lệnh đã thành công vẫn trả đúng chuyến cũ. Lệnh mới từ bản cũ bị chặn. Không đổi hoạt động thuộc bản sao riêng.
- [Gửi bản được chọn](withdrawal/send.png) và [hai phiên bản trong một cuộc trò chuyện](withdrawal/editions.png). Máy chủ kiểm tra phiên bản cùng giao dịch gửi và quyền hiện tại khi đọc. Gộp kiểm tra theo cả mã và phiên bản để một thẻ không mượn kết quả của thẻ khác. Tin cũ thiếu phiên bản sẽ ẩn đính kèm nếu nguồn từng thu hồi rồi xuất bản lại. Nội dung văn bản của tin vẫn còn. Giao diện kiểm tra lại khi quay về cửa sổ hoặc nhận tín hiệu thu hồi giữa các tab cùng trình duyệt. Trên thiết bị khác đang đọc liên tục, nội dung đã tải có thể còn hiển thị tới lần kiểm tra kế tiếp. Không lấy đó làm bằng chứng đã xóa tức thì trên mọi thiết bị.
- Tắt xuất bản lại sau thu hồi bằng `TRIPMATE_GUIDE_REPUBLICATION=off`. Tắt gửi tin có phiên bản bằng `TRIPMATE_GUIDE_CHAT=off`. Cả hai đã thử 409. Giữ bộ đọc mới để các bản đã rút không mở lại. Không sửa các tài liệu phiên bản cũ. Với dữ liệu đã từng rút và xuất bản lại từ trước bản sửa mà không còn dấu vết, không tự suy ra mốc rút.

[Kiểm thử tự động](withdrawal/tests.txt) đạt 104 + 8 + 49 ca và đồng bộ token. Đã tạo lại OpenAPI, kiểm kiểu, lint và build. Chạy lại trên bản build sau chỉnh hộp sao chép, gồm thu hồi, [Hộp thư](withdrawal/inbox-regression.json) và [Hôm nay](withdrawal/access-regression.json).

## Giờ hẹn và tối ưu một ngày · 22/12/2026 · ccb071fd

Chạy `./scripts/check-m1.ps1 -Case locks` trên Edge giả lập với hai tài khoản, hai phiên độc lập. Lịch Đà Lạt ngày 26–27/12, chủ chuyến mời người sửa qua API. [Kết quả hai phiên](locks/result.json) và [kiểm thử](locks/tests.txt). Dùng dữ liệu thử cho vé, ghim và tuyến dài 2,7 km mất 15 phút. Chặn mạng ngoài máy và trả kết quả tuyến trong trình duyệt. Đường vẽ minh họa phép tính, không dùng để chỉ đường thật.

| Khung nhìn | M0 tại 4149b3fd | M1 |
|---|---|---|
| 1440 | [Trước](locks/before-1440.png) | [Sau](locks/locked-1440.png) |
| 1280 | [Trước](locks/before-1280.png) | [Sau](locks/locked-1280.png) |
| 768 | [Trước](locks/before-768.png) | [Sau](locks/locked-768.png) |
| 390 tối | [Trước](locks/before-390.png) | [Sau](locks/locked-390.png) |
| 350 | [Trước](locks/before-350.png) | [Sau](locks/locked-350.png) |

So hai giao diện trên cùng lịch và API thử. Trước đây hai giờ trông hợp lệ dù chồng nhau. Bây giờ cảnh báo 45 phút ngay phía trên vé. Khóa cả nhóm bằng một lần bấm bên cạnh giờ, vẫn có thể chọn giữ các giờ khác riêng cho lần tính. Ở 350 px tên dài xuống dòng nhưng nút khóa rộng 44 px và cả hai hoạt động vẫn trong màn đầu. Thử với hai điểm tự nhập không có ảnh và ngày thứ hai trống.

- Khóa 08:00, tải lại, sửa ghi chú chung, kiểm ở phiên người sửa. Giữ ngày, giờ, múi giờ và thời lượng kể cả khi dùng API trực tiếp. [Xem trước khi đổi ngày](locks/calendar.png). Không cho xóa hoặc đưa về Ý tưởng khi chưa mở khóa. Bản sao chuyến độc lập bỏ khóa. Quyền sửa theo vai trò hiện tại, người chỉ xem và đồng hành không đặt khóa.
- [Từng chặng](locks/missing-leg.png) và [tối ưu](locks/missing.png) đều chỉ ra bữa sáng. Chọn [Sửa ghim](locks/repair.png) một chạm vào đúng ô địa điểm, đóng trở lại lịch cùng ngày. Không tính tuyến khi thiếu ghim. [Xem trước](locks/preview.png) giữ nguyên lịch trên máy chủ. [Sau xác nhận](locks/applied.png) chỉ đổi 08:15 → 09:15, tăng đúng một phiên bản. Chủ thao tác tải lại rồi hoàn tác về 08:15. Lần khác, người sửa dời đến 09:45. Lệnh hoàn tác cũ trả 409, giữ 09:45.
- Dữ liệu mới tùy chọn. Chỉ lưu một thứ tự cũ trong kế hoạch hiện tại, gồm mã điểm, giờ và phương tiện, không nhân bản ghi chú. Không thêm truy vấn lấy lịch sử. Chỉ tác giả còn quyền sửa ở cùng phiên bản được hoàn tác. Ghi kế hoạch mới thay thế bản này. Các cập nhật khác tăng phiên bản chung cũng có thể làm mất nút hoàn tác. Tắt tạo mới bằng `TRIPMATE_TIME_LOCKS=off` và `TRIPMATE_ORDER_UNDO=off`. Khóa hiện có vẫn được bảo vệ và mở được. Giữ bộ kiểm tra khóa khi lùi giao diện. Không triển khai máy chủ cũ ghi đè lịch đã khóa.
- Còn kiểm ngày nhiều chặng, ưu tiên điểm cuối, lịch qua đêm, chuyển giờ mùa hè và cách sửa khi thiếu dữ liệu tuyến chứ không thiếu ghim. Chưa coi đây là đạt toàn bộ T11–12 hoặc F03.

Đã tạo lại OpenAPI, chạy kiểm kiểu, lint, build, kiểm token và bộ ca 104 + 8 + 50. Tất cả đạt trên bản thử.

## Giờ địa phương, qua đêm và hai người cùng sửa · 22/12/2026 · 035803d4

Chạy `./scripts/check-m1.ps1 -Case calendar` trên Edge giả lập ở 1440 và 390 px, hai ngữ cảnh đăng nhập độc lập. [Kết quả](calendar/result.json) và [bộ kiểm thử](calendar/tests.txt) đã đạt 105 + 8 + 51 ca, đồng bộ token, kiểm kiểu, lint và build. Giữ dữ liệu thử trong Firebase Emulator.

- [Xem trước đổi múi giờ](calendar/gap.png). 02:30 ngày 08/03/2026 có ở Việt Nam và bị bỏ qua tại New York. Máy chủ trả 422 và so lại lịch giống hệt trước khi gửi. Chủ chuyến sửa thành 03:30 rồi đổi được. [Thử nhập lại 02:15](calendar/editor.png) chặn ngay trong trình sửa. Hợp đồng dùng chung cho thêm, chốt đề xuất, lịch trình và máy chủ. Kiểm cả ngày bị bỏ qua ở Apia và chuyển nửa giờ ở Lord Howe bằng dữ liệu múi giờ của môi trường chạy.
- [Hai phiên](calendar/conflict.png) một bên đang soạn ghi chú khi bên kia đổi 03:30 thành 04:15. Người soạn nhận 409, xem hai bản, lấy giờ mới và giữ ghi chú. Đọc trước khi lưu chưa có ghi chú, sau xác nhận có đủ cả hai thay đổi.
- [Giờ lặp](calendar/repeat.png) ngày 01/11 và [sau tải lại](calendar/repeat-after.png). Lưu đúng 01:30 giờ địa phương với cảnh báo, chưa phân biệt lần đầu hay lần sau. Chỉ rút gọn lịch sử giờ khi vẫn cùng ngày. [Qua nửa đêm](calendar/midnight.png) 23:45 và 00:00 trùng 45 phút cả ở biên nhận và lịch ngày sau. [Rút ngắn](calendar/shrink.png) đưa mục cuối về Ý tưởng, lưu ngày cũ, còn đủ ba hoạt động kể cả ghi chú.
- Không đổi dữ liệu cũ hay tự điều chỉnh giờ. `TRIPMATE_LOCAL_CLOCK=off` tắt chặn giờ khuyết phía máy chủ, có thể lùi giao diện độc lập. Quy tắc mới chỉ kiểm giờ bắt đầu khi gán hoặc đổi. Khoảng thời gian đi qua lúc đổi giờ vẫn tính theo phút trên lịch. Chưa quy đổi thời gian thực cho hai lần xuất hiện của cùng một giờ. Cần kiểm kéo thả, giờ di chuyển và đổi ngày kèm lời nhắc/bình chọn.

## Đổi thứ tự và sao chép ngày · 22/12/2026 · 17d97492

`./scripts/check-m1.ps1 -Case arrange` trên hai phiên Edge giả lập. [Kết quả](arrange/result.json) và [kiểm thử](arrange/tests.txt). Tạo lại OpenAPI, kiểm kiểu, lint, build và đồng bộ token đạt, 105 + 8 + 52 ca tự động đạt.

- Đặt hai lựa chọn trong Quản lý chuyến đi để giữ chỗ cho dòng thời gian. [Kéo trên desktop](arrange/drag.png), [dùng phím Enter](arrange/keys.png) và [kéo trên khung 390 tối](arrange/narrow.png) đều cho xem giờ trước và sau. Trình duyệt giả lập dùng chuột, chưa kiểm bằng ngón tay thật. Giữ khung giờ, phương tiện và điểm khóa tại chỗ. Hủy bằng Escape không ghi. [Bản kéo cũ](arrange/stale.png) bị từ chối 409 khi phiên người sửa chốt giờ cà phê 13:30. Hoàn tác sau lần sắp xếp mới phục hồi thứ tự. Test API kiểm cả chặng nối từ ngày trước và hoàn tác.
- [Sao chép ngày 1 sang ngày 2](arrange/copy.png) chỉ ra xung đột 30 phút với lịch có sẵn trước xác nhận. [Tải lại](arrange/after.png) thấy đủ 4 mục mới và 1 mục cũ. Gửi lại yêu cầu cùng mã vẫn chỉ tăng một phiên bản. Các mục mới có mã độc lập. Không sao chép ghi chú, lịch sử, lượt ghé, khóa, giờ mở cửa và ảnh đề xuất. Ca API thêm ngày tương đối khi chưa chọn ngày đi và giữ giờ chưa chốt. Không phát sinh truy vấn theo số hoạt động để lấy lịch. Dùng thông báo thay đổi lịch chung hiện có cho cả đợt.
- `TRIPMATE_DAY_TOOLS=off` chặn thao tác mới, đã kiểm 409 với sao chép. Dữ liệu đã sao chép dùng cấu trúc cũ, không có chuyển đổi dữ liệu. Hoàn tác một bước dành cho sắp xếp. Bản sao đã lưu có thể sửa hoặc bỏ từng hoạt động. Chưa có hoàn tác cả đợt sao chép. Cần kiểm danh sách dài, ưu tiên điểm và thao tác chạm thật.

## Thông báo dùng lại cẩm nang · 22/12/2026 · 19f98c3b

Mở rộng `./scripts/check-m1.ps1 -Case withdrawal` trên Edge giả lập. [Trước sửa](guide-notices/before.json) tại ab70f09d một tài khoản tạo ba chuyến nhưng thông báo ghi ba người. Sau khi thu hồi và đăng lại, liên kết cũ mở phiên bản mới. Dữ liệu thử có một chuyến ban đầu và hai chuyến tạo trong ca kiểm, gồm hai lần gửi đồng thời cùng mã. [Sau sửa](guide-notices/result.json) hiển thị ba lượt, một thông báo mỗi phiên bản và 409 khi đánh dấu đã đọc bằng phiên bản cũ. [Bản 2 và 3](guide-notices/notice-pinned.png) mở đúng bản 2 từ bảng thông báo 1280 px. [Sau lần rút thứ hai ở 390 px](guide-notices/notice-retired.png) không còn liên kết, tiêu đề hoặc số đếm của nguồn cũ.

Chỉ tạo thông báo khi tài khoản khác tạo chuyến thành công. Khóa thông báo theo mã và phiên bản. Xác minh quyền bản cụ thể khi đọc, có thêm đọc phiên bản cũ và tác giả khi cần, gộp tham chiếu cùng trang. Thông báo cũ thiếu phiên bản chỉ dẫn đến bản 1 khi chưa có lần sửa hoặc rút. Không cộng số lịch sử mơ hồ sang phiên bản mới. Tắt ghi thông báo dùng lại bằng `TRIPMATE_COPY_NOTICES=off` vẫn tạo được chuyến. Giữ bộ đọc có kiểm tra phiên bản. Không chuyển đổi lịch sử. [Bộ kiểm thử](guide-notices/tests.txt) 105 + 8 + 52 ca, đồng bộ token, kiểm kiểu, lint và build đạt. Chưa kiểm mọi phiên bản trên thiết bị khác đang hiển thị liên tục.

## Ẩn và báo cáo bài · 22/12/2026 · 55804b2f

`./scripts/check-m1.ps1 -Case hide` chạy Edge với hai tài khoản thử, hai tab cùng tài khoản đọc. [Kết quả](hide/result.json) và [kiểm thử](hide/tests.txt). 105 + 8 + 53 ca và đồng bộ token đạt. Tạo lại OpenAPI, kiểm kiểu, lint và build đạt.

- [Báo cáo 1440](hide/report-1440.png), [1280](hide/report-1280.png), [768](hide/report-768.png), [390 tối](hide/report-390.png) và [350](hide/report-350.png). Từ menu bài mở ngay lý do, có tên tác giả. Khóa gửi khi dưới 10 ký tự. Mô phỏng mất phản hồi sau khi API đã ghi. Lý do và mã thao tác còn nguyên, gửi lại chỉ có một bản ghi requested trong giả lập. Không gửi dịch vụ thật, không cấp quyền kiểm duyệt mới.
- [Hoàn tác](hide/undo.png) ở ngay vị trí bài. Lần đầu tab nhận lại tín hiệu của chính nó nên mất nút. Đã sửa, tab khác cập nhật, tải lại giữ lựa chọn. [Quyền riêng tư](hide/settings.png) cho hiện lại. Khi tác giả xóa, [mục mất quyền](hide/removed.png) vẫn bỏ được, không trả tên hoặc liên kết. Kiểm cả chặn, thử lại và phiên bản cũ 409. Ẩn là tùy chọn cá nhân trong bảng tin và nguồn bài của lưới Khám phá. Hồ sơ, địa điểm, bài đã lưu và liên kết mở riêng vẫn xét quyền. Xuất dữ liệu thêm nhóm hiddenPosts chỉ gồm mã bài và lúc ẩn. Tắt ghi ẩn mới bằng `TRIPMATE_HIDE_POSTS=off`, giữ đọc và bỏ ẩn. Không chuyển đổi dữ liệu cũ.
- [Đo đọc](hide/reads.txt) qua `scripts/check-read-cost.mjs --combined-feed` trong giả lập. Lọc mã ẩn bằng truy vấn chỉ lấy ID theo lô tối đa 30 ứng viên, thêm một truy vấn trên trang thông thường kể cả kết quả rỗng, không tải toàn bộ danh sách. Lần đầu nhóm vượt giới hạn 4 lượt gọi. Sau khi gộp hai tài liệu thành viên trong một lần đọc sau kiểm tra thu hồi, bảng nhóm 10 bài còn 4 lượt và 42 tham chiếu. Bộ đếm tham chiếu không tính tài liệu do truy vấn trả về, không phải hóa đơn. Chưa kiểm ẩn hàng loạt trên thiết bị thật hay điều hành hàng chờ báo cáo.

## Sửa bài và quyền đọc · 22/12/2026 · 09fad40d

`./scripts/check-m1.ps1 -Case edit-post` chạy Edge giả lập, hai phiên độc lập của Minh và một tài khoản đã lưu ảnh Hội An của Minh. [Kết quả](edit-post/result.json) và [kiểm thử](edit-post/tests.txt). Tạo lại OpenAPI, kiểm kiểu, lint, build, đồng bộ token và 105 + 8 + 54 ca đều đạt.

- Menu tác giả mở trình sửa tại chỗ. Phân biệt đối tượng trước và sau khi lưu ở [1440](edit-post/privacy-1440.png), [1280](edit-post/privacy-1280.png), [768](edit-post/privacy-768.png), [390](edit-post/privacy-390.png), [350](edit-post/privacy-350.png). Ảnh, dòng nguồn ảnh kiểu cũ, ghim, nhóm và liên kết giữ nguyên. Chỉnh chữ không gửi thông báo nhắc tên mới. Mở rộng người xem yêu cầu [xác nhận](edit-post/confirm.png). Chặn khi [đã có bình luận](edit-post/replies.png) hoặc ảnh thuộc album chuyến. Bài nhóm kín chỉ sửa chữ khi còn là thành viên nhóm.
- [Trước khi đổi quyền](edit-post/before-access.png) và [sau khi trở lại](edit-post/after-access.png) cùng khung 1528 × 694. Mô phỏng pagehide/pageshow có lưu trang. Khi chuyển sang riêng tư, khách và tài khoản từng lưu bài nhận 404, danh sách hồ sơ mất bài, bản lưu không còn nội dung và không còn ảnh trong hộp đọc. [Tác giả sau khi tải lại](edit-post/private.png) vẫn thấy bài. Không có cơ chế xóa ảnh đã được tải xuống thiết bị của người đọc hay đẩy tức thì đến thiết bị khác đang mở liên tục.
- Mất phản hồi sau ghi, gửi lại cùng mã chỉ tăng một phiên bản. [Mở lại sau mất mạng](edit-post/resumed.png) khôi phục phần chữ gần nhất trong bộ nhớ của tài khoản ở tab này, không giữ sau tải lại. [So bản cũ và mới](edit-post/compare.png) khi lưu cạnh tranh trả 409, cho giữ chữ đang viết rồi xem lại, bảo toàn phạm vi hẹp mới nhất. Bài cũ bắt đầu ở phiên bản 0. `TRIPMATE_POST_EDITS=off` dừng sửa mới, giữ đọc bài cũ và biên nhận. Chỉ đọc thêm tối đa một bình luận để kiểm tra khi mở rộng người xem. Chưa có lịch sử khôi phục từng bản bài viết.

## Ngày trùng trên ba đường tạo chuyến · 22/12/2026 · eae619c8

`./scripts/check-m1.ps1 -Case clash` trên Edge giả lập. [M0](clash-m0/result.json) dùng giao diện 4149b3fd với API giả lập cùng dữ liệu, [sau sửa](clash/result.json) đo từ đầu màn hình đến đáy nút Tạo chuyến đi bằng px. Ảnh cùng Đà Lạt 20/4/2028, một ngày.

| Khung | M0 | Sau |
| --- | --- | --- |
| 1440 × 900 | [854](clash-m0/dates-1440.png) | [778](clash/dates-1440.png) |
| 1280 × 800 | [854](clash-m0/dates-1280.png) | [761](clash/dates-1280.png) |
| 768 × 1024 | [905](clash-m0/dates-768.png) | [777](clash/dates-768.png) |
| 390 × 844 tối | [832](clash-m0/dates-390.png) | [811](clash/dates-390.png) |
| 350 × 680 | [668](clash-m0/dates-350.png) | [668](clash/dates-350.png) |

Giữ tên nơi và hai ngày ở trung tâm. Đặt Mời sau và Tên chuyến cạnh nhau trên màn lớn, thu gọn ảnh, bỏ ảnh trang trí ở điện thoại thấp. Ở 350 px đáy cảnh báo từ 645 lên 546 px để không bị nút dính che. Kiểm tâm nút nhận bấm, chiều ngang không tràn cả năm khung. Khi chưa chọn ngày, không chạy dò trùng. Dò trùng chỉ tư vấn, không tự thêm người hay sửa chuyến cũ.

- 43 mục thử thêm vào chỉ mục, gồm một mục không có quyền và một chuyến có thời điểm cuối suy ra từ lịch. [Bản 09fad40d](clash-before/result.json) tự đọc ba trang. [Sau sửa](clash/bounded.png) tự kiểm tối đa hai trang, có thể [kiểm tiếp](clash/continue-small.png) mỗi lần một trang. Thêm một lần bấm để tìm chuyến ở trang ba. Trang đầu trùng thì chỉ đọc một trang. Giới hạn áp dụng cho danh sách đang tải, không ảnh hưởng quyền truy cập hay buộc kiểm xong mới cho tạo. [Thử lại sau lỗi mạng trang hai](clash/retry.png). Đổi ngày trong khi chờ ngăn đáp án cũ thay thế ngày mới. Tận dụng trang đã nhận vì API danh sách không phụ thuộc ngày.
- [Tạo tay](clash/manual.png), [từ Đã lưu](clash/saved.png) và [từ cẩm nang](clash/guide.png) cùng hiển thị trùng ngày 29/2/2028. Còn trùng đến 2/3 theo lịch, hết trùng ngày 3/3. Kiểm form chấp nhận 364–366 và chặn 367 ngày. Chưa thử đủ ghép và dời từng độ dài.
- [Hôm nay sau tải lại](clash/countdown.png) còn 5 ngày. Đồng hồ Edge đặt 21/12/2026, chọn Cuối tuần tới 26–27/12 tại Asia/Ho_Chi_Minh. Bấm đúp chỉ có một POST. Đọc lại đúng một OWNER. [Kiểm thử](clash/tests.txt) 105 + 8 + 54 ca, đồng bộ token, kiểm kiểu, lint và build đạt. Dùng `--clash --prior-clash --before` trong trình chạy với biến TRIPMATE_REVIEW_BASE trỏ tới thư mục src của M0 nếu cần dựng lại mốc so sánh.

## Số dư và phần chia từng người · 22/12/2026 · bb2d229a

`./scripts/check-m1.ps1 -Case ledger` chạy bốn phiên Edge đăng nhập trong giả lập. So [M0](ledger-m0/result.json) và [bản mới](ledger/result.json) với cùng API, cùng giá trị thử. Không có giao dịch thật. [Kiểm thử](ledger/tests.txt) đạt 105 + 8 + 55 ca, đồng bộ token, typecheck, lint và build. Kiểm cả phần dư theo mã và tổng nguyên với 1–20 người.

| Bữa sáng 200.000 ₫ | M0 | Sau |
| --- | --- | --- |
| 1440 px | [Trước](ledger-m0/meal-1440.png) | [Sau](ledger/meal-1440.png) |
| 1280 px | [Trước](ledger-m0/meal-1280.png) | [Sau](ledger/meal-1280.png) |
| 768 px | [Trước](ledger-m0/meal-768.png) | [Sau](ledger/meal-768.png) |
| 390 px tối | [Trước](ledger-m0/meal-390.png) | [Sau](ledger/meal-390.png) |
| 350 px | [Trước](ledger-m0/meal-350.png) | [Sau](ledger/meal-350.png) |

- Ngay dưới tên người trả là phần của người xem trong hóa đơn. [Cách tính số dư](ledger/formula.png) giải thích phần dư và bù trừ từng đồng tiền. Dùng chung phép chia cũ giữa API và giao diện, giữ cách phân bổ và quyền hiện hành. Không đọc thêm hồ sơ hay truy vấn từng hóa đơn.
- TM-01 đạt trong 9 tổ hợp. Thêm 19, 20 hoặc 21 quyền đã thu hồi có mã nằm trước, sau hoặc xen hai phía người đang tham gia. Có cả viewer và quyền hết hạn. Bạn đồng hành vẫn ghi được, chia đúng hai phần 100.000 ₫, gửi lại một lần chỉ có một dòng.
- TM-02 đạt trên sổ hiện hành. Hạ quyền rồi rời nhóm khiến API từ chối đọc. Chủ vẫn thấy [số dư người đã rời](ledger/former.png) với mã trong chuyến. Mời thành viên mới không chuyển nợ cũ sang họ, can thiệp tất toán bị từ chối. Mời lại đúng người cũ thấy lại 100.000 ₫. Hai phiên [cùng xác nhận](ledger/confirmation.png) trả 200 và 409. [Phiên chậm](ledger/stale.png) có thể cập nhật số dư, không còn nhắc chuyển số cũ. Phát lại yêu cầu đã thành công vẫn chỉ một bản ghi. [Sau tải lại](ledger/complete.png) hết số dư, tổng chung giữ 200.000 ₫.
- T14 nối [kiểm lỗi nhập tại form](journey/result.json) với kiểm API và [lượt riêng](ledger/personal.png). Máy chủ từ chối rỗng, âm, 0, chuỗi phân cách và phần lẻ VND. Người ghi thấy riêng 125.000 ₫, chung 200.000 ₫. Chủ không nhận khoản riêng của bạn. Thêm 20 khoản riêng 1.000 ₫. Khi mới tải trang đầu, [M0 chỉ tạm tính](ledger-m0/partial.png), [bản mới](ledger/partial.png) đã có tổng đúng 145.000 ₫. Thứ tự dòng phụ thuộc mã phát sinh. Lọc theo loại vẫn ghi tạm tính khi thiếu trang, tải đủ loại Khác là 20.000 ₫.
- Chưa áp dụng mô hình xác nhận hai phía. X06 vẫn cần quyết định về người bổ nhiệm và thu hồi quyền quản lý tài chính, ai mở và xác nhận, quy trình tranh chấp, hủy và xử lý sổ cũ. Editor vẫn có quyền tài chính hiện hành. T15 còn quỹ, nhiều người trả, hoàn tiền và điều chỉnh sau đối soát.

## Export và trang trợ giúp · 22/12/2026 · 3655b424

Chạy `./scripts/check-m1.ps1 -Case export` rồi `-Case account` trong môi trường demo. [Ma trận Edge](export/result.json) và [hồi quy tài khoản](export/account.json). [Kiểm thử](export/tests.txt) đạt 105 + 8 + 55 ca và đồng bộ token. Typecheck, lint, build đạt.

- Ba tài khoản luân phiên làm chủ, biên tập và đi cùng, 22 chuyến mỗi vai trò. Mỗi tệp JSON có 15 nhóm, 2 trang chuyến do mình sở hữu và 4 trang duyệt chỉ mục cá nhân. Đối chiếu từng lời nhắc, ghi chú, lượt ghé. Đủ 66 mã khác nhau mỗi người. Người đã rời nhận lại phần riêng, đọc chuyến trả 404. [Ngắt kết nối giữa chừng](export/interrupted.png) không tải tệp thiếu, thử lại tải một tệp. Các tệp dữ liệu tải thử đã được xóa trong phiên.
- Khắc phục việc xuất nguyên bản ghi chủ. Mỗi trang đọc quyền, lịch và ghi chú trong cùng giao dịch chỉ đọc, gom tối đa 40 bản ghi con cho 20 chuyến trong một lượt. Giữ ghi chú chung. Không đưa trường hoàn tác, tác giả cẩm nang, liên kết ảnh đề xuất hay bản ghi cá nhân khác chủ vào kết quả. Tệp gồm dữ liệu tại thời điểm đọc từng trang. Chuyển chủ giữa các trang vẫn có thể làm thay đổi phạm vi, chưa có ảnh chụp nhất quán cho toàn bộ 15 nhóm.
- Kiểm hai lối vào ở 390 px, [tiếng Việt](export/actions-vi.png) và [tiếng Anh](export/actions-en.png). Mở đúng mục và quay lại Cài đặt. Trang trợ giúp thử trên loopback dùng cùng origin. Chặn và giả lập cả hai phản hồi OTP. Kiểm riêng luồng trong app bằng hộp thư trong bộ nhớ. Không gửi thư hoặc xóa tài khoản thật.

### TM-10 · Đối chiếu mã nguồn và nội dung hiển thị

| Thao tác | Đường đi của dữ liệu theo cấu hình trong repo | Nơi đối chiếu trong src |
| --- | --- | --- |
| Mở web, đăng nhập, khôi phục | Firebase Hosting phục vụ web. Firebase Auth quản lý phiên và đăng nhập liên kết khi chọn. API Hono chạy trên Vercel theo cấu hình đám mây. Resend nhận email và mã xác minh khi bật gửi thư. | firebase/firebase.json, scripts/build-cloud-web.mjs, services/api/index.ts, lib/mail.mjs trong API |
| Hồ sơ, lịch, sổ chi, trò chuyện | API kiểm quyền và ghi Firestore. Tín hiệu thay đổi dùng Firestore, nội dung được đọc lại theo quyền. Ghi chú riêng và điểm ghé theo tài khoản, khác với ghi chú chung. | apps/web/src/lib/chatSignal.ts, services/api/src/trips.ts, expenses.ts, accounts.ts |
| Đăng ảnh, xem và gỡ | API dùng Supabase cho tệp, Firestore cho quan hệ với nội dung. Kiểm quyền trước khi phục vụ. Tệp không còn sử dụng có cơ chế thử xóa lại. | services/api/src/media.ts, [kiểm album giả lập](album/result.json) |
| Tra cứu, bản đồ, tuyến | Photon nhận truy vấn khi tìm. OpenStreetMap nhận vùng bản đồ hoặc tọa độ ghim. Tuyến OSRM có sẵn là tệp cục bộ. Khi bật dịch vụ bản đồ, Valhalla tính tuyến còn thiếu hoặc so sánh theo tọa độ và phương tiện. Google Maps nhận đích khi bấm liên kết. | apps/web/src/features/StopSearch.tsx, streetTiles.ts, journey.ts, driving.ts, Trips.tsx |
| Tùy chọn, tệp xuất, xóa | Lưu lựa chọn trong trình duyệt. API phân trang JSON, trình duyệt tạo tệp. Gửi yêu cầu xóa có OTP và mã tra cứu, trạng thái tiếp nhận tách khỏi hoàn tất. | apps/web/src/features/Privacy.tsx, apps/web/public/privacy.html, data-deletion.html, data-deletion.js, services/api/src/accounts.ts |

Đối chiếu luồng kỹ thuật trên bản phát triển. Chưa xác nhận cấu hình đang chạy, cam kết lưu giữ của nhà cung cấp hoặc phê duyệt chính sách. Không truy cập dịch vụ thật.

## Mở app khi không lưu được tùy chọn · 22/12/2026 · 753f86e8

Chạy `./scripts/check-m1.ps1 -Case storage` với bản build demo 3655b424 dùng API và cơ sở dữ liệu giả lập. [12 tổ hợp](storage/result.json) tại 390 × 844. [Edge](storage/chromium.png), [WebKit](storage/webkit.png), [Firefox](storage/firefox.png) sau tải lại khi không đọc được localStorage. Không đổi mã sản phẩm cho ca này.

- Thử bình thường, chặn riêng đọc giao diện, chặn ghi, chặn toàn bộ localStorage. Kiểm màn đăng nhập trước và sau tải lại. Từ nút khách vào được bài thật trong dữ liệu mẫu, chọn tối, sáng, theo hệ thống, giả lập hệ thống chuyển sang tối. Chọn lại sáng và tải lại. Bình thường giữ sáng, ba chế độ hạn chế dùng tối của hệ thống, không màn trắng.
- Khi thay toàn bộ tài liệu ngay lúc bài đầu tiên vừa hiện, WebKit báo ngắt yêu cầu cùng origin cho danh mục và cẩm nang kể cả khi lưu bình thường. Đã đợi tải xong trước khi thay tài liệu để tách riêng phép thử lưu trữ. Giữ kiểm tra lỗi trang. Chưa xác nhận WebKit im lặng khi hủy tải giữa chừng.

## Đổi ngày theo nơi đến · 22/12/2026 · 70b3b960

`./scripts/check-m1.ps1 -Case midnight` chạy Edge 390 × 844. Đồng hồ thiết bị theo giờ Việt Nam. Chuyến đi theo giờ Tokyo, từ 23:59:20 ngày 22/12 qua 00:00 ngày 23/12. Giữ mở bốn tab trong cùng phiên để so sánh. [Kết quả cũ](midnight-old/result.json) dùng build 3655b424 và [kết quả sau sửa](midnight/result.json) dùng cùng dữ liệu mẫu. Typecheck, lint và build đạt.

- [Trước](midnight-old/hub.png), thẻ chuyến chưa chốt ngày về vẫn là ngày 2 trong khi [Hôm nay](midnight-old/today.png) đã là ngày 3. Chuyến một ngày chưa sang quá khứ, chuyến bắt đầu ngày 23 chưa sang đang đi.
- [Sau](midnight/hub.png), ba màn hình sử dụng cùng cách cập nhật giờ khi đến phút mới và khi trở lại tab. Mỗi màn hình có một bộ hẹn giờ, không thêm truy vấn. So với lịch sử chuyến, trạng thái tiêu đề lịch đã đổi trong DOM. Trên [bản hẹp](midnight/planner.png), dòng trạng thái phụ được ẩn để dành chỗ cho lịch. Không tự chuyển ngày đang đọc.
- Đối chiếu API danh sách và chi tiết. Chuyến 22/12 kết thúc, chuyến 22–23 vẫn đang đi, chuyến 21/12 không đặt ngày cuối suy ra 23/12 từ 3 hoạt động. Chuyến 23/12 không có ngày cuối và có 1 hoạt động bắt đầu. Mở cả 7 ngày có lịch, tải lại từng trang và thấy đúng hoạt động. [Hôm nay sau tải lại](midnight/reload.png) vẫn là đi bộ sáng 23 lúc 07:00.

## Điều hướng và cỡ chữ lớn · 22/12/2026 · a61818e0

`./scripts/check-m1.ps1 -Case navigation` dùng Edge, tài khoản thử, giảm chuyển động. Tiếng Việt và Anh tại 320 × 640 và 390 × 844, tăng cỡ chữ gốc 100%, 150%, 200%. Đo tràn trang, vùng bấm, chồng lấn, tên truy cập và tiêu điểm. Typecheck, lint và build đạt.

- [Số đo trước](navigation-old/result.json) cho thấy bảng tin tràn ngang 8 và 16 px ở 150 và 200%. Lề ảnh co giãn theo chữ trong khi lề trang là 16 px cố định. Đã dùng chung độ rộng lề. Khi chữ lớn, cho tab vừa từ dài nhất, giữ viền tiêu điểm trong thanh điều hướng.
- [320 trước](navigation-old/en-320-200.png) và [sau](navigation/en-320-200.png), [390 trước](navigation-old/en-390-200.png) và [sau](navigation/en-390-200.png). Hai nhãn Following và Groups không còn đè nhau. [Tiếng Việt 320](navigation/vi-320-200.png) xuống ba dòng khi cần. Không rút gọn nhãn theo chiều ngang.
- [12 tổ hợp sau sửa](navigation/result.json) không tràn trang. Mỗi vùng điều hướng trên, dưới và nhóm nguồn bài viết có thể nhận tiêu điểm. Dùng phím Tab qua năm nút dưới theo thứ tự. Nhấn Enter đổi ghim khi giảm chuyển động ở cả hai ngôn ngữ và hai độ rộng. [320 px](navigation/map-vi-320.png) rút gọn tên địa điểm dài trong thẻ, ghim có tên đầy đủ. [390 px](navigation/map-en-390.png) hiện đủ tên hồ.

## Lịch dài, năm nhuận và ghép nơi · 22/12/2026 · 3040e433

`./scripts/check-m1.ps1 -Case year` dùng bản build a61818e0 và API giả lập. [Đối chiếu dữ liệu](year/result.json). Không cần thay đổi quy tắc giới hạn ngày.

| Số ngày | Tạo từ 01/01/2028 và thêm cuối chuyến | Ghép từ Đã lưu | Dời đến 29/02/2028 | Ngày cuối sau tải lại |
| --- | --- | --- | --- | --- |
| 364 · 1440 px | [29/12](year/day-364.png) | [2 nơi](year/merge-364.png) | [Xem trước](year/shift-364.png) | [26/02/2029](year/reload-364.png) |
| 365 · 768 px | [30/12](year/day-365.png) | [2 nơi](year/merge-365.png) | [Xem trước](year/shift-365.png) | [27/02/2029](year/reload-365.png) |
| 366 · 390 px | [31/12](year/day-366.png) | [2 nơi](year/merge-366.png) | [Xem trước](year/shift-366.png) | [28/02/2029](year/reload-366.png) |

- Bộ chọn có đủ ngày và mục Ý tưởng. Chọn một ngày sau mốc cuối khiến nút lưu hoạt động bị vô hiệu hóa. Dời lịch vượt 366 ngày cũng không thể áp dụng.
- Ghi hoạt động 08:00 ngày cuối, ghép Sơn Trà vào cùng ngày và Thiên Mụ vào ngày thứ hai. Dời cả chuyến và đọc lại ba hoạt động từ API. Giao diện vẫn có hai dòng ngày cuối cùng lịch sử trước và sau khi đổi ngày.

## Đổi phòng và đánh dấu thông báo bằng bàn phím · 22/12/2026 · ac9aa9bf

`./scripts/check-m1.ps1 -Case reader` trên Edge. [Kết quả](reader/result.json), typecheck, lint và build đạt.

- Mở lần lượt nhóm Hội An và tin nhắn An Phạm bằng Enter, quay về hộp thư sau mỗi lần. Ở cả [768](reader/room-768-0.png), [390](reader/room-390-1.png), [350](reader/room-350-0.png) và [320 px](reader/room-320-0.png) chỉ có một tiêu đề h1 hiển thị, đúng tên và không bị cắt.
- Sáu thông báo có nguồn không còn khả dụng. [Trước sửa](reader-old/after-vi.png), tiêu điểm rơi sang nút đánh dấu dòng kế tiếp. [Sau sửa](reader/after-vi.png), tiêu điểm vào dòng, Enter lần nữa không đổi số chưa đọc. [Tiếng Anh](reader/after-en.png) cũng đạt. Nút có nhãn riêng kèm vị trí. Đối chiếu cây trợ năng cho 10 nhãn tiếng Việt, 9 tiếng Anh sau lần đọc đầu và vùng thông báo kết quả.
- Chưa nghe thử bằng trình đọc màn hình độc lập. Cây trợ năng xác minh nội dung và vai trò, không chứng minh thứ tự đọc thành tiếng.

## Tổng chi trên thẻ chuyến · 22/12/2026 · 83cbe527

`./scripts/check-m1.ps1 -Case totals` dùng Edge và Firestore giả lập. So [trước](totals-old/result.json) và [sau](totals/result.json) trên cùng bản giao diện ac9aa9bf. [Kiểm thử](totals/tests.txt) đạt 105 + 8 + 55 ca, đồng bộ token. Typecheck, lint và build đạt.

| Số chuyến | Yêu cầu danh sách cũ | Mới | Yêu cầu overview riêng | Số dòng chỉ mục lấy theo trang mới |
| --- | --- | --- | --- | --- |
| 2 | 1 | 1 | 0 | 2 |
| 20 | 2 | 1 | 0 | 20 |
| 100 | 6 | 5 | 0 | 21 + 21 + 21 + 21 + 20 |

Bản cũ đã gộp tổng chung, nhưng cứ đủ 20 dòng sẽ mời tải tiếp dù hết dữ liệu. Với thẻ chuyến, đọc trước tối đa một dòng chỉ mục nhỏ để bỏ lượt xin trang rỗng. Với 100 chuyến, đổi lại có 4 dòng chỉ mục được đọc lần hai. Không đọc thêm quyền, chi tiết hoặc sổ cho dòng này. Không đổi truy vấn Hôm nay. Đây là số yêu cầu ghi nhận và số dòng suy từ giới hạn truy vấn, chưa đo hóa đơn.

Kiểm đúng từng mã chuyến và từng tổng. [Bạn đồng hành](totals/updated.png) nhận số mới 375.000 ₫ khi tải lại. Không đưa trường riêng và bảng số dư vào thẻ. [Người chỉ xem](totals/viewer.png) không nhận trường tài chính. Thu hồi chỉ trả mã và trạng thái không khả dụng, đọc sổ trả 404.

## Từ lưới đến cụm ghim, chi tiết và quay lại · 22/12/2026 · 31a001cb

`./scripts/check-m1.ps1 -Case pin` trên Edge, giảm chuyển động. [Trước](pin-old/result.json) với bản ac9aa9bf, [sau](pin/result.json). Typecheck, lint và build đạt.

- [Lưới khi mở](pin/start-390.png) ở 1.317 px, chọn Chùa Thiên Mụ, mở cụm, thử trước và sau, lưu đúng loại địa điểm, vào chi tiết đổi lại dấu lưu. Back giữ [đúng ghim và độ phóng](pin/back-390.png) cả khi ô bản đồ ngoài không tải được. Đóng bản đồ trước đây [mất cả vị trí](pin-old/list-390.png). [Sau sửa](pin/list-390.png), nút ghim ở Y = 400 px như ban đầu. Độ lệch sau khi đo lại chiều cao thẻ là 0 px.
- [Desktop](pin/atlas-1440.png) dùng chung bản đồ và danh sách. Lưới ngắn vừa màn hình ở lần đo này, nút ghim giữ Y = 835 px. Tìm “da lat”, vào hồ và Back giữ nguyên truy vấn, một nơi, ghim hồ trên cả hai cỡ. Kết hợp [chọn nhiều](saved/result.json) và [khôi phục nền bản đồ](faults/result.json).
- Lưu riêng điểm cuộn trước khi mở bản đồ và mức phóng trong bộ nhớ theo lần mở Khám phá. Không lưu bản đồ, dữ liệu bài hoặc ảnh. Khi người dùng chạm hoặc cuộn, dừng căn lại. Đổi điều kiện lọc bắt đầu từ đầu danh sách.

## Ưu tiên hiển thị cho cả nhóm · 22/12/2026 · f2b5f86f

`./scripts/check-m1.ps1 -Case priority` trên Edge với 4 phiên đăng nhập, cùng vé vào vườn hoa, giờ cố định 08:00. [Bản trước 31a001cb](priority-old/result.json) và [sau](priority/result.json) dùng API mới. [Kiểm thử](priority/tests.txt) đạt 105 + 8 + 55 ca và token. Đã tạo lại OpenAPI, chạy typecheck, lint và build.

| Trình chỉnh sửa | Trước | Sau |
| --- | --- | --- |
| 1440 px | [Vé](priority-old/editor-1440.png) | [Ưu tiên](priority/editor-1440.png) |
| 1280 px | [Vé](priority-old/editor-1280.png) | [Ưu tiên](priority/editor-1280.png) |
| 768 px | [Vé](priority-old/editor-768.png) | [Ưu tiên](priority/editor-768.png) |
| 390 px tối | [Vé](priority-old/editor-390.png) | [Ưu tiên](priority/editor-390.png) |
| 350 px | [Vé](priority-old/editor-350.png) | [Ưu tiên](priority/editor-350.png) |

- Chọn một mức đánh dấu chung cho hoạt động và ý tưởng. Thêm một lần chọn trong trình sửa. Giữ nút lưu trong tầm tay và để các mục chi tiết cuộn. [Lịch đã lưu](priority/saved.png) hiển thị cờ cạnh tên, giữ lịch theo giờ. Không tự thay đổi đề xuất tuyến, giờ vé hay quyền của thành viên.
- Chủ và biên tập được sửa lịch. Hai tài khoản còn lại đọc được cờ nhưng lệnh sửa trả 403. Phát lại biên nhận giữ nguyên lịch. Đổi giờ đã khóa trả 409. Khi [hai người sửa cùng lúc](priority/conflict.png), lần đầu bị từ chối, người dùng xem khác biệt, chọn bản mới làm mốc và lưu lại. Bỏ được dấu, vẫn giữ lời hẹn cổng B, giờ và khóa vé.
- Dữ liệu thêm tùy chọn `priority` trên từng hoạt động. Bản cũ không gửi trường vẫn giữ lựa chọn, đặt false sẽ gỡ. Sao chép ngày và sao chép chuyến không mang dấu hay khóa giờ. Cờ API `TRIPMATE_STOP_PRIORITY=off` chặn thêm mới, giữ đọc, sửa trường khác và gỡ dấu. Không migration, không truy vấn phụ.

## So video tải lần đầu và tải lại · 22/12/2026 · 18be12a5

Edge 159, trang build, phiên đã đăng nhập. Dùng cùng API demo, cùng kịch bản seed và một Story Hội An. So frontend 4149b3fd với frontend f2b5f86f. Chạy `scripts/check-m1.ps1 -Case film`, thêm `-Baseline <thư mục src của M0>` để so. Mỗi [video điện thoại M0](film-m0/load-390.webm) và [bản mới](film/load-390.webm), [desktop M0](film-m0/load-1440.webm) và [bản mới](film/load-1440.webm) lần lượt mở Cộng đồng hai lần rồi Khám phá hai lần. Xem lại 24 khung phân bố đều trên mỗi video. Không quay bước đăng nhập.

| Trang, viewport giả lập | M0 lạnh | M0 ấm | M1 lạnh | M1 ấm |
|---|---:|---:|---:|---:|
| Cộng đồng 390 × 844 | 0,0775 | 0,0777 | 0,0304 | 0,0304 |
| Cộng đồng 1440 × 900 | 0,0304 | 0,0304 | 0,0322 | 0,0332 |
| Khám phá 390 × 844 | 0,2396 | 0,2396 | 0 | 0 |
| Khám phá 1440 × 900 | 0,2698 | 0,2698 | 0 | 0 |

CLS lấy cửa sổ cao nhất, ngắt sau 1 giây yên hoặc 5 giây, loại sự kiện có tương tác gần. Xóa cache trình duyệt trước lượt lạnh của từng URL, giữ phiên. Lượt ấm mở lại URL, dùng 24–25 tài nguyên từ cache ở [M0](film-m0/result.json) và 26 ở [M1](film/result.json). Đã bỏ loạt chạy thử với Vite mặc định vì không có cache hit. Mô phỏng TTL bản build chỉ cho tệp tĩnh có hash, trễ 110 ms, tải xuống 1,2 MB/s, tải lên 0,5 MB/s. Một mẫu mỗi ô, máy tính giả lập kích thước, chưa đại diện phân vị thực tế trên điện thoại.

[Khám phá trước](film-m0/explore-1440-cold.png) mở cả bản đồ, [sau](film/explore-1440-cold.png) giữ khung ảnh từ lúc chờ và cho người xem chủ động mở bản đồ thêm một chạm. [Cộng đồng điện thoại](film/community-390-warm.png) giữ dải Story cạnh nút tạo, đưa tác giả và ghim lên cao. Cộng đồng desktop tăng nhẹ, cả 8 lượt M1 vẫn dưới 0,1 và không tràn ngang. Xem thêm [Story về trễ](stories/result.json).

## Tài khoản chưa có nhóm hay người theo dõi · 22/12/2026 · 872820dc

Chạy `-Case starter` trên Edge 390 × 844. Từ / vào /community, thử đường dự phòng khi tài khoản không kèm sẵn trang đầu. Giữ yêu cầu để chụp [đang tải](starter/loading.png), giả lập [503](starter/unavailable.png), bấm thử lại để lấy [bảng tin và câu hỏi](starter/for-you.png) từ API demo. [Nhóm rỗng](starter/groups.png) dẫn tới Chuyến đi. Quay lại, [Đang theo dõi](starter/following.png) gợi ý từ các bài công khai. Theo dõi Minh rồi tải lại vẫn thấy [đúng bài của Minh](starter/followed.png).

Giả lập trang thành công có 0 bài và 503 ở danh mục, cẩm nang vẫn có dữ liệu. [Trước](starter/before.png) mời người đọc kể chuyến đi đầu tiên dù lỗi danh mục. [Sau](starter/no-posts-error.png) phân biệt thiếu bài với thiếu kết nối và cho thử lại ngay tại gợi ý. [Khôi phục](starter/no-posts.png) mở được chi tiết từ thẻ địa điểm, vẫn không có bài giả. [Kết quả](starter/result.json) cùng typecheck, lint và build đạt. Hoàn nguyên thay đổi hiển thị không cần đổi dữ liệu.

## Đã lưu trên ba tab · 22/12/2026 · 163735ea

Chạy `-Case shelf` trên Edge. Hai tab 1280 × 860 mở bản đồ và chi tiết Chùa Thiên Mụ. Tab Đã lưu 390 × 844 tìm “thien mu”. [Trước](shelf-old/result.json), sau khi lưu từ ghim, [không có kết quả](shelf-old/library.png), [chi tiết còn nút Lưu](shelf-old/detail.png). [Sau](shelf/library.png), giữ nguyên tìm kiếm và thẻ vừa lưu xuất hiện. [Nhật ký](shelf/result.json) ghi đúng hai GET sau thao tác đầu tiên, một dấu lưu ở chi tiết và một trang thư viện. Đây là số yêu cầu HTTP, không phải số lượt đọc Firestore. Chỉ thông báo đường dẫn thay đổi trong kênh cùng tài khoản, từng tab đọc lại bằng quyền hiện tại. Tạo và đổi tên bộ sưu tập cũng phát tín hiệu. Không có kênh liên tab thì lần mở lại vẫn lấy từ máy chủ.

Chuyển vào “Đi cùng bạn bè”, gỡ và hoàn tác khôi phục đúng bộ. Thử tiếp bằng cách giữ PUT hoàn tác giữa đường, lưu lại từ chi tiết vào Chưa phân loại, sau đó cho PUT tiếp tục. Máy chủ trả 409, [giải thích và bỏ nút cũ](shelf/stale.png). [Tải lại](shelf/final.png) và kiểm tra mục Chưa phân loại đang bị vô hiệu hóa trong menu chuyển. Bảy PUT kể cả lần xung đột. Thử trên cùng hồ sơ trình duyệt, chưa kiểm cập nhật tức thời giữa các thiết bị. Có thể hoàn nguyên phía web, không đổi schema.

## Tìm đúng địa danh và giữ truy vấn mới nhất · 22/12/2026 · c73a26ae

`-Case towns` dùng API demo. [Dữ liệu đối chiếu](towns/result.json) kiểm đúng ID của cả 9 điểm trong 8 điểm đến bằng tên có dấu, không dấu và toàn bộ tên khác đã khai báo. Huế trả 2 điểm. Trên Edge 390 giữ phản hồi Hà Nội, đổi sang “  Đà    Lạt  ”, xác nhận yêu cầu cũ bị hủy, [chỉ còn hồ](towns/latest.png). [Măng Đen](towns/gazetteer.png) có trong từ điển địa danh, chưa có thẻ điểm tham quan. Với [tên ngoài cả hai nguồn](towns/outside.png), mở [tạo chuyến](towns/manual.png) giữ tên và báo thiếu tọa độ, Back giữ truy vấn.

Chỉ trong bộ nhớ của API thử nghiệm, thêm [hai điểm trùng tên](towns/same-name.png) bằng ảnh của hai mẫu trong danh mục. Chọn [Miền Bắc](towns/north.png) giữ đúng liên kết qa-north tại Hà Nội. Không đưa các mẫu này vào sản phẩm. Thêm riêng 61 bản ghi kiểm cursor API được 20 + 20 + 20 + 1 ID không trùng. Đây là thử phân trang, chưa phải thử tải ở quy mô lớn hoặc xác minh đủ dịch vụ du lịch cho mỗi nơi. Xem thêm [tổ hợp gu, loại và ngân sách](filters/result.json).

## Xem trước thay đổi lịch chung · 22/12/2026 · 832089fb

Trước đây, khi chỉ đổi ngày cuối mà chưa dời hoạt động thì không thấy lời nhắc về ảnh hưởng. Hiện nút Áp dụng chỉ bật khi có thay đổi hợp lệ. Một khối chung trình bày khoảng ngày theo ngôn ngữ, phạm vi thành viên và phiếu, việc cần tự kiểm tra về vé và đặt chỗ. Dùng số liệu Planner đã tải về, không đọc thêm, chỉ đếm việc riêng chưa hoàn thành của người xem, không in nội dung. Số đề xuất chờ giữ dấu + khi chưa hết trang. Phần chi tiết có thể tắt bằng cờ xem trước lịch hiện có.

`-Case calendar` trên Edge 390. [Chủ chuyến](calendar/shrink.png) có hai việc riêng, [người sửa lịch](calendar/impact-editor.png) có một. Họ đều thấy một đề xuất chờ. Trước xác nhận không đổi phiên bản, sau đó tăng đúng một. Chuyển Nhận phòng về Ý tưởng, giữ ba hoạt động, quyền Editor, một phiếu và nguyên dữ liệu riêng mỗi người. [Kết quả](calendar/result.json) bao gồm các ca giờ mùa hè trước đây. Vé ngoài hệ thống cần người dùng tự rà soát. Sẽ kiểm thêm với biểu quyết ngày đi khi triển khai M2.

## Bỏ qua cho riêng mình trên Hôm nay · 22/12/2026 · 58c5ef4a

Chạy `-Case skip` trên Edge. Hai phiên độc lập của chủ chuyến và một bạn đồng hành. Cố định 07:40 ngày 26/12/2026 giờ Việt Nam trên máy chủ và trình duyệt. Từ [đi bộ 08:00](skip/start.png), bỏ qua trong Lịch hôm nay. Bữa sáng 09:15 lên đầu sau khi xác nhận và vẫn ở đó sau reload. Giữ nút Đã ghé và Chỉ đường nổi bật. [1440](skip/skip-1440.png) · [1280](skip/skip-1280.png) · [768](skip/skip-768.png) · [390](skip/skip-390.png) · [350](skip/skip-350.png). [Bỏ qua cả ngày](skip/all.png) hiển thị 0/2 đã ghé, 2 đã bỏ qua. [Hoàn tác từng dòng](skip/undo.png) đưa hồ trở lại. Không tạo kỷ niệm, không thay lịch chung, không làm mất thao tác của người khác.

[Mất phản hồi](skip/lost.png) sau commit, bấm lại lấy biên nhận, tổng cộng một POST. [Kết quả](skip/result.json) cùng một điểm ở hai phiên trả 200 và 409. Chặn xác nhận đã ghé khi đang bỏ qua và ngược lại. Hoàn tác cũ trả 409, ngày khác 422, mất quyền 404. Sau đánh dấu và hoàn tác ghé hồ, bữa sáng vẫn được bỏ qua. [169 ca và token](skip/tests.txt) gồm 105 web + 8 Node + 56 API. Đã sinh OpenAPI, typecheck, lint, build và kiểm ranh giới 00:01 giờ Việt Nam bằng đồng hồ giả lập.

Trường skipped tùy chọn trong dữ liệu riêng chỉ chứa ngày, mã hoạt động và mã thao tác, xuất cùng dữ liệu của chính người đó. Giới hạn theo 250 hoạt động, chỉ áp dụng ngày địa phương còn khớp. Lần thay đổi tiếp dọn các dòng của ngày cũ hoặc hoạt động đã gỡ. Không bảo đảm xóa lúc nửa đêm. Tắt ghi mới với TRIPMATE_SKIP_TODAY=off, ẩn thao tác mới với VITE_TRIPMATE_SKIP_TODAY=off. Vẫn cho hoàn tác bản ghi còn hiệu lực. Để khôi phục, giữ server hiểu trường này khi quay lại UI cũ. Không chuyển đổi dữ liệu cũ. Ca mất phản hồi trực tuyến chưa bao gồm hàng đợi ngoại tuyến T20.

## Tạo nhanh khi xoay ngang và đổi thanh điều hướng · 22/12/2026 · 3f3741e9

[Trước](frame-old/568-260-1.png) ở 568 × 260, menu che nút 34 px. [Sau](frame/568-260-1.png) còn cách nút 4 px và cả bốn hàng đều cao ít nhất 44 px. Tâm mở tính từ nút, giới hạn chiều cao theo phía còn trống, cho cuộn nếu cần. Biểu tượng xoay 45° trong 160 ms hoặc đổi ngay khi giảm chuyển động. [Xoay ngang](frame/rotated.png) giữ menu theo dock, chuyển qua desktop thì đóng và chuyển focus tới nút tương ứng. Escape và chạm vùng trống trả focus, chạm điều khiển khác để điều khiển đó nhận focus. Back trở về đúng tab cộng đồng và đóng menu, không thêm bản ghi lịch sử cho menu.

`-Case frame` trên Edge giảm chuyển động, [16 cấu hình](frame/result.json) và [đối chứng](frame-old/result.json). 320, 360, 390, 430, 768, 1024, 1280, 1440, [1920](frame/1920-1080-1.png), [2560](frame/2560-1080-1.png) px, ba màn ngang thấp và mô phỏng 1280 × 800 ở [125%](frame/1024-640-1.25.png), 150%, 200% qua viewport CSS và DPR. Kiểm số thanh điều hướng, 4 hàng, bề ngang, chiều cao, góc biểu tượng, phím End, Escape, điểm cuộn. Chưa thay thế zoom trình duyệt thật, tai thỏ, bàn phím ảo hay trình đọc màn hình.

## Thu hồi trong khi đang đọc · 22/12/2026 · 4509de0c

Chạy `-Case live` trên Edge với ba hồ sơ trình duyệt riêng, tác giả bài, chủ cẩm nang và người đọc. Mỗi trang chi tiết đang hiển thị đọc lại quyền bằng GET chính nội dung sau 90 giây, không tải lại toàn bộ feed hoặc phụ thuộc vào điều hướng. Tính tối đa khoảng 40 GET thành công mỗi giờ cho một trang luôn mở, chưa tính lần mở, retry và đổi phiên. Đây là số HTTP, mỗi GET có thể đọc nhiều tài liệu. Sau 10 giây chờ không phản hồi thì hủy và ẩn nội dung. Hủy đồng hồ và yêu cầu khi đổi tài khoản, mất trang hoặc nhận dữ liệu mới. Có thể tắt nhịp đọc bằng VITE_TRIPMATE_SOURCE_RECHECK=off.

Đẩy đồng hồ trình duyệt qua từng chu kỳ. [Bài đang xem](live/reading.png) giữ bình luận đang gõ sau lượt kiểm tra hợp lệ. Tác giả gỡ bài, [mất ảnh và bài](live/post-removed.png) ở lượt kế. Cẩm nang luôn kiểm đúng phiên bản, giữ [ngày chọn](live/date.png) qua kiểm tra, [nối mạng](live/restored.png) và [timeout](live/timeout.png) rồi retry. Chủ chuyến thu hồi, [ẩn cả bản xem và form sao chép](live/guide-removed.png). [Hai GET bài và năm GET cẩm nang](live/result.json) sau khi mở gồm cả thử lại. Không đọc tiếp khi tua thêm 180 giây sau 404. Typecheck, lint và build đạt.

Giới hạn còn lại gồm độ trễ tới lượt kiểm tra và độ trễ của bộ hẹn giờ trình duyệt. Không bảo đảm xóa tức thời trên thiết bị khác, ảnh đã tải riêng, màn hình nền hoặc thẻ trong danh sách khác. Khi xóa fixture Hội An, demo báo còn 1 media chờ dọn. Kiểm quyền đọc tách biệt với xóa vật lý.

## M1 · Chạy lại hành trình Đà Lạt ngày 22/12/2026 · 4509de0c

[Toàn bộ kết quả](replay/result.json) chạy `-Case flow` bằng Edge, web build cùng API Hono và Auth/Firestore giả lập trong một kịch bản. Đọc lại sau reload. [Tìm hồ](replay/lake-search.png) → [bài của An Phạm](replay/tip.png) → [ghim](replay/place.png) → [28/12 ngoài khoảng](replay/outside.png) → [đưa vào Ý tưởng](replay/ideas.png) → [trùng 45 phút](replay/clash-reload.png) → [chọn 09:15](replay/breakfast-options.png) → [lịch đã sửa](replay/edited.png) → [07:40 sáng khởi hành](replay/today-390.png) → [đã ghé](replay/checked-in.png) → hoàn tác → [chi phí riêng](replay/private.png). Có ảnh cùng lịch ở [1440](replay/today-1440.png), [1280](replay/today-1280.png), [768](replay/today-768.png) và [350](replay/today-350.png). Hai giả định di chuyển do người dùng chọn. Không gọi chỉ đường bên ngoài.

Hồi quy M1 đủ căn cứ để tiếp tục phần lịch nhóm độc lập trên bản thử. Chưa xác nhận nghiệm thu toàn bộ. Các kiểm chứng bổ sung được ghi ở TRACE, giữ nguyên các bản ghi trước. Các việc chưa khép gồm chính sách tài chính X06, ngân sách và sổ chung X03, thu hồi ở mọi dạng dẫn xuất, nguồn dịch vụ địa phương có phép, duyệt khả năng truy cập với thiết bị thật, các bài T16–17, T20, T24–26 và diễn tập khôi phục. Không dùng mô phỏng làm bằng chứng cho production hoặc nghiên cứu người dùng.
