# TripMate · kiểm tra trước mở rộng

## Mã kiểm chứng sau khi sửa quyền trong phòng chat

Mã sản phẩm tại máy là `d55e36d4cad21acdcd7af5401dcc008461af756b7b996cd632208d79c8088939`. Các lượt R53 trở đi kiểm lại bản này. Đối chứng Git vẫn là 2e3e4040. Phần sau giữ nguyên kết quả trước thay đổi để tách được ảnh hưởng và cả những lần kiểm trượt.

### Kết luận tại máy ngày 02/01/2027

[Nhật ký các lượt](RUNS.md) xác nhận 101/101 nhóm chính, 4/4 nhóm bổ sung và ba lần độc lập của bốn ca chặn đã đạt trên cùng mã. [Sổ truy vết](TRACEABILITY.csv) có kết luận cho 259 mục nguồn và 19 phát hiện mới. [Đối chiếu hồ sơ](audit.json) không còn dòng thiếu kiểm tra hay liên kết hỏng. E73, E75 và Q69 vẫn chỉ xác minh được một phần. E05, E40, E57 và E84 chưa tái hiện lỗi trong mẫu.

| Phiên Edge với dữ liệu giả lập | Kết quả | Thời lượng |
|---|---|---|
| [R56-stability-1](../../output/QA27/R56-stability-1/stability.json) | 90/90 bước, 0 lỗi | 95,052 giây |
| [R61-soak-1](../../output/QA27/R61-soak-1/stability.json) | 90/90 bước, 0 lỗi, 720 lần quan sát | 03:49:43 đến 05:49:43 giờ Việt Nam, 7.200,123 giây |

[Nhật ký ổn định](STABILITY.md) và [bảng từng bước](STABILITY.csv) tách thời gian thao tác khỏi thời gian theo dõi. R61 có 78,039 giây thao tác và kiểm tra ban đầu, sau đó mỗi bước được theo dõi đến hết nhịp. Khoảng cách lớn nhất giữa các mốc quan sát là 15,158 giây. Phiên dài R56 bị gián đoạn không được cộng vào R61. [Tiến trình kết thúc với mã 0](../../src/.local/qa27/R61.log) và trình giả lập đã tắt.

Mỗi phiên đối chiếu hai cửa sổ ở 20 bước, tải đúng 10/10 tệp CSV, trả đúng tiêu điểm về hoạt động 19:00 cả 10 lần. Mười lần trở về bảng tin đều đúng thứ tự 24 bài, đúng liên kết và nhận đúng thao tác, lệch nhiều nhất 0,390625 px. Trong R61, không có tâm bị điều khiển khác che ở 2.382 vị trí hữu hiệu khi ổn định và 75 mẫu chuyển màn. Có 94 lượt vùng nút bị cắt. Trong đó 72 tâm ngoài phần nhìn thấy được loại khỏi phép đo. 22 tâm còn lại trúng đúng nút dù mép bị cắt. Cần kiểm mép nút với thiết bị và bàn phím thật trước khi mở rộng.

Khi cần theo dõi lại, từ `src` chạy `pwsh.exe -NoProfile -File scripts/qa27/status.ps1 -Run R61-soak-1` với tên phiên thực tế. Thêm `-Watch` để hiển thị mỗi khi có bước mới, khoảng 80 giây một lần. [Cách kiểm lại toàn bộ hồ sơ](BAN-GIAO.md) giữ riêng kết quả cũ, không cần mở lại dịch vụ.

### Bốn ca chặn và kiểm tra liên quan trên bản sửa phòng chat

[Đợt một](../../output/QA27/R54-p1-1/run.json), [đợt hai](../../output/QA27/R54-p1-2/run.json) và [đợt ba](../../output/QA27/R54-p1-3/run.json) được dựng lại độc lập. [Cách xác minh từng kết quả](../../src/scripts/qa27/run-log.mjs) kiểm dữ liệu trả về cùng tệp đã xuất và số lần thử gửi. Kết quả từng đợt như sau.

| Ca | Kết quả chung |
|---|---|
| E41 · tối ưu lịch | Chặn lịch đã qua ở 14:59, 8 loại xung đột trả 409 mỗi đợt. Từ chối sai quyền 403. Lịch tương lai vẫn áp dụng và hoàn tác được. |
| E29 · sổ riêng | 78.000 đồng khớp theo dòng, tổng, ngày, nhóm chi, xem trước và CSV. Sổ chung bằng 0. Thời gian tới mốc xác minh lần lượt 299, 299 và 334 ms. |
| E55 · gửi lại từ bản mang theo | Hai yêu cầu cùng định danh chỉ thêm 2.000 đồng một lần, đủ hai dòng. Các bản đọc và CSV cùng 80.000 đồng, sổ chung bằng 0. |
| E36 · chọn điểm trên bản đồ | 140/140 vị trí nhận đúng thao tác ở từng lượt. Gồm hai kết quả × năm điểm thử × 14 khổ. |
| X002, X012, X013 | Bộ chia đọc 1tr2 thành 1.200.000. Thu hồi quyền chặn 6/6 trường hợp và không tải tệp. Mở lại hộp có kiểm tra mới ở cả hai cỡ. |

[120 thao tác thử tải nhẹ](../../output/QA27/R54-join/pressure.json) trong ba pha có 1, 3 và 1 người hoạt động đồng thời. Không lỗi hoặc tồn đọng cuối pha. p95 độ trễ ghi lần lượt 101,25 / 86,25 / 94,72 ms. [Thử quay lui](../../output/QA27/R54-speed/rollback.json) tái hiện đủ bốn giới hạn của bộ đọc và đường ghi cũ.

### Kiểm thêm ngoài 101 nhóm chính

- **Tìm theo giá.** [Hai quán cùng tên](../../output/QA27/R58-mixed-1/venue-mix.json) có mã khác nhau. Trong bản ghi thử, chỉ một quán có nguồn giá. Bộ thử cố ý đặt quán thiếu giá lên đầu phản hồi cục bộ. [WebKit 390](../../output/QA27/R58-mixed-1/mixed-390-0.png) và [Edge 1.536](../../output/QA27/R58-mixed-1/mixed-1536-1.png) đều xếp đúng cả năm địa điểm với cả hai điều kiện. Giá của quán gốc không xuất hiện ở quán trùng tên. Đây là phép thử giao diện với đúng một dòng dữ liệu dựng thêm.
- **Chi phí tìm.** [Lượt đối chiếu](../../output/QA27/R58-mixed-1/query-cost.json) dùng hai phiên bản, API và danh mục tại máy, không chèn dòng trùng tên. Bản cũ có 36/72 lượt không tìm được quán nào trong tập chuẩn, 12/72 chỉ ra một phần. Bản mới tìm đủ tập và trả đúng loại nơi ở vị trí đầu 72/72 lượt. [Chi phí và thời gian](COST.md#chi-phí-của-sáu-truy-vấn-tìm-địa-điểm) tách các cặp cùng có kết quả đúng khỏi các trường hợp một bên không hoàn thành.
- **Thời gian gián đoạn.** [R56-soak-1](../../output/QA27/R56-soak-1/stability.json) chỉ ghi nhận 40 bước và 320 lần quan sát trong 3.200,062 giây, đến 02:28:16 ngày 02/01. [Trình giả lập dừng](../../src/.local/qa27/R56.log) với mã 1073807364. R57 chưa dựng phiên khi Windows khởi động lại lúc 03:35:23. Không dùng phiên dở để xác nhận đủ hai giờ.
- **Hồ sơ sau khi thu hồi cẩm nang.** [Nhiều tab](../../output/QA27/R59-profile-1/profile-return.json) ghi ảnh trước và sau khi trình duyệt vẽ lại, đo thanh trên, các nút và liên kết Viết cẩm nang ở ba khổ. [Một tab](../../output/QA27/R60-foreground-1/foreground.json) kiểm riêng bốn cấu hình và ghi lại từng khung. Đã kiểm bằng chạm hoặc chuột để đi tiếp đến Cộng đồng. [Ảnh và giới hạn](UX-BEFORE-AFTER.md#thanh-điều-hướng-khi-trở-về-hồ-sơ) giải thích vì sao chưa kết luận thanh điều hướng bị lệch trong sử dụng thông thường.

### Cách đếm vấn đề

Trong 91 ghi nhận Edge, 35 có mức P1–P3. Chỉ đếm trong nhóm này khi so số vấn đề gốc với báo cáo cũ. [Sổ từng mục](TRACEABILITY.csv) giữ cách tái hiện, nguyên nhân, lựa chọn, mã triển khai và phép kiểm riêng cho từng mã.

| Phạm vi | Mã và cách tính |
|---|---|
| Bốn nhóm chung, 10 ghi nhận | E29, E30, E55 cùng liên quan đến việc đọc sổ và báo cáo sai phiên bản. E08, E61, E81 cùng thuộc bước tách ý định tìm kiếm. E37, E90 cùng liên quan đến giới hạn vùng chạm dưới thanh nổi. E47, E48 cùng thuộc cách đặt khoảng ngày và hạn bình chọn. |
| 20 nhóm riêng, 20 ghi nhận | E01, E16, E23, E26, E32, E36, E41, E43, E44, E46, E59, E60, E69, E72, E77, E78, E82, E83, E87, E89. Quy tắc nhập số tách khỏi đổi loại tiền. Giữ nháp khi đổi loại việc tách khỏi kiểm biên ngày. Đơn vị giá trên màn so sánh tách khỏi nhận diện từ khóa. |
| Bốn hiện tượng chưa tái hiện trên mẫu | E05 về điều kiện phân phối cẩm nang, E40 về ước lượng thời gian chặng, E57 về vị trí thẻ khi quay lại, E84 về xóa từ khóa. Không tính vào số đã sửa. |
| Một phần | E73 có tự trợ giúp và sao chép. Chưa có nơi tiếp nhận yêu cầu. |

Theo cách nhóm này 30 ghi nhận cần sửa tương ứng 24 nhóm nguyên nhân. 51 hành vi cũ được theo dõi riêng. Trong 5 trường hợp cũ chỉ kiểm một phần, E49 và E68 có thử thêm, E62 và E88 có thay đổi sản phẩm, E75 còn thiếu dữ liệu quan hệ thật. Không cộng E62 và E88 vào 35 ghi nhận có mức lỗi. 19 phát hiện X001–X019 gồm cả các trường hợp phát sinh khi sửa, có thể liên quan đến cùng một phần mã. Q, N, C, D, R và số lần chạy cũng không được cộng vào số lỗi.

Trong 96 kịch bản Q, Q69 đã đối chiếu hai cách viết và ngày có giờ bận. Chọn nhanh giờ loại các giờ bận, giữ nguyên giờ cho tới khi người dùng chọn. Chưa có tính năng diễn giải câu để tự lựa giờ ăn. E75 còn thiếu đánh giá chất lượng thứ tự từ người thật. E72 đã kiểm với hai tab và hai ngôn ngữ ở các màn được dẫn trong sổ, chưa kiểm toàn bộ chuỗi dịch của mọi màn.

## Ứng viên đầu và các lỗi chặn

Mã sản phẩm được tính từ mã nguồn web, API và hợp đồng trong kho làm việc là `b7082a50401028dfb3d65073948e0567dd6f593198be51789151f2d70802c347`. Đây là dấu nội dung theo danh sách tệp của [bộ lập nhật ký](../../src/scripts/qa27/stability-log.mjs), tách khỏi mã Git gốc và dấu của mã thử nghiệm. Ảnh, dữ liệu và dấu của từng lượt nằm trong thư mục riêng trên máy này.

Ba lượt [R44-p1-1](../../output/QA27/R44-p1-1/run.json), [R44-p1-2](../../output/QA27/R44-p1-2/run.json), [R44-p1-3](../../output/QA27/R44-p1-3/run.json) khởi tạo lại cơ sở dữ liệu từ đầu mỗi lượt. Bộ kiểm đếm đọc thẳng các tệp kết quả của từng ca.

| Mã | Kết quả trên cả ba lượt |
|---|---|
| E41 | Không đề nghị xếp lại phần lịch đã qua tại 14:59. Mỗi lượt có tám phản hồi 409 khi lệnh không còn phù hợp, từ chối sai quyền 403. Lịch tương lai hợp lệ vẫn áp dụng và hoàn tác được. |
| E29 | Dòng, tổng, Nhật ký, Hạng mục, xem trước và tệp thực khớp 78.000 đồng, sổ chung 0. Từ lúc cập nhật nháp tới khi kiểm xong tổng lần lượt 331, 299 và 320 ms. Đây là khoảng thời gian quan sát cục bộ. |
| E55 | Hai lần gửi cùng mã ghi một khoản 2.000 đồng. Cùng khoản trước đó thành 80.000, đúng hai dòng, đối chiếu tới tệp tải và dữ liệu lưu. [Ca phối hợp](../../output/QA27/R44-boundaries/run.json) kiểm riêng các thứ tự đến khác nhau. |
| E36 | Hai kết quả mỗi khung, 14 khung, năm điểm mỗi dòng. Đủ 140/140 điểm mỗi lượt. Bổ sung [bàn phím](../../output/QA27/R44-join/proof-access.json) và [lưu ghim](../../output/QA27/R44-touch/pin-flow.json). |
| X002 | Nhập từng phím 1tr2 trong bộ chia cho ra 1.200.000 trên hai khung, có đối chứng đổi đơn vị. |
| X012, X013 | Mỗi lượt 6/6 lần quyền bị thu hồi đều bị từ chối, 0 tệp. Cả 2/2 lần mở lại đều kiểm tra mới, chưa có dòng số hay nút xuất trong lúc chờ. |

### Môi trường và đường cơ sở

- Nguồn đã đối chiếu theo mã [sổ nguồn](sources.json), [kiểm kê](audit.json), [sổ tiến độ](TRACEABILITY.csv), [quy tắc chọn](DECISIONS.md). Tách 259 mục khỏi 90 bước kiểm tra ổn định. Trạng thái nguồn là lịch sử.
- Đối chứng nhánh Tripmate_beta2 tại 2e3e4040893fb74f5e2396d4329262b4c73e994a. Giữ nguyên phần circle100 có sẵn. Dùng môi trường riêng demo-tripmate-foundation qua 127.0.0.1, không dùng tài khoản hoặc dữ liệu thật. Kiểm tra nguồn trống trước mỗi lần tạo dữ liệu, Auth và Firestore tắt khi tác vụ kết thúc. Trình duyệt vi-VN, giờ chuyến Asia/Ho_Chi_Minh, ghi riêng trường hợp lệch giờ thiết bị. Cờ chạy và dấu kiểm tra của mã nguồn tạo dữ liệu nằm trong environment.json từng lượt.
- Windows, Node 24.19.0, npm 11.17.0, JDK 21.0.13+2. Bắt đầu 18:09:44 +07. Từ src, các lệnh dưới đều kết thúc với mã 0. Thời gian là thời lượng lệnh trên máy này.

| Kiểm tra | Giây | Nhật ký cục bộ |
|---|---:|---|
| npm run lint | 100,895 | [lint](../../src/.local/qa27/base-lint.log) |
| npm run typecheck | 39,701 | [kiểu](../../src/.local/qa27/base-typecheck.log) |
| npm --workspace services/api run openapi -- --check | 6,135 | [hợp đồng](../../src/.local/qa27/base-contract.log) |
| npm run build | 40,390 | [dựng](../../src/.local/qa27/base-build.log) |
| pwsh -NoProfile -File scripts/tm94/regression.ps1 | 148,567 | [514 web, 576 API và kiểm tra phụ](../../src/.local/qa27/base-regression.log) |

## Cách đọc bằng chứng

Lượt initial-B14 đo ban đầu. [Nhật ký](RUNS.md) ghi lịch sử theo thời điểm thực và đánh dấu lượt nào khớp với mã sản phẩm cuối. Tình trạng từng mã trong [sổ đối chiếu](TRACEABILITY.csv), số thiếu và đường dẫn trong [kiểm tra sổ](audit.json). Khi chạy lại dùng tên lượt mới, giữ cả lỗi thử nghiệm. Ví dụ chạy từ src trong PowerShell

```powershell
$env:QA27_CASES='e41'
pwsh -NoProfile -File scripts/qa96/run.ps1 -Case qa27 -Run E41-lan-tiep
node scripts/qa27/ledger.mjs
```

Ảnh và dữ liệu chi tiết nằm trong output/QA27 theo tên lượt trên máy. Ghi riêng lỗi của công cụ, lỗi sản phẩm và việc chưa xác minh. Bộ đếm đọc, ghi tại trình giả lập chỉ là ước lượng theo yêu cầu cơ sở dữ liệu qua máy chủ.

## Lượt đã chạy ngày 01/01/2027

- Lịch trình · [trước E41](../../output/QA27/R0-e41/E41.json), [sau](../../output/QA27/R1-e41/E41.json), [chạy đua](../../output/QA27/R3-link/route-races.json). R3-link chỉ đạt riêng ca thay đổi thời điểm. Ca nối sổ chưa đợi trang ngoại tuyến gắn xong, đã chạy lại trong R4-ledgers.
- Chi tiêu · [xung đột trước](../../output/QA27/R0-private3/E29.json), [gửi lại trước](../../output/QA27/R0-private2/E55.json), [sau độc lập](../../output/QA27/R1-private/run.json), [sau liên hoàn](../../output/QA27/R4-ledgers/run.json). Các lượt thử đầu tách lỗi trình thử định dạng số, chọn menu và chứng chỉ cục bộ. Khi chạy e55,combined,road đặt QA27_OFFLINE=1.
- Bản đồ · [trước E36](../../output/QA27/R0-e36/E36.json), [sau](../../output/QA27/R1-pin/pin-flow.json), [tương tác](../../output/QA27/R6-units/gestures.json). Hai thành phố do bộ thử cung cấp để không gửi dữ liệu ra ngoài.
- Thanh dưới · [A và B](../../output/QA27/R0-dock/touch.json), [D1](../../output/QA27/R1-dock/touch.json), [D2](../../output/QA27/R2-dock/touch.json). R2-dock qua touch, nhưng bước chữ tính cả 15 px thanh cuộn vào mức tràn âm. Đã sửa phép đo, thử hai mốc ngày dài ở R3-nav.
- [R3-nav](../../output/QA27/R3-nav/run.json) có chữ gãy ở 200%. [R4-entries](../../output/QA27/R4-entries/run.json) tái hiện E16, E23, E26, [R5-forms](../../output/QA27/R5-forms/run.json) xác nhận E16 và phát hiện X002, X003. [R6-units](../../output/QA27/R6-units/run.json) đạt các ca nhập và chia tiền cùng đối chứng bản đồ, ghi chú riêng và phân phối cẩm nang.
- [R7-discover](../../output/QA27/R7-discover/run.json) tái hiện mất kết quả theo đơn vị, tiếng Anh, gõ thiếu chữ và tiến độ. 56 trường hợp phân trang kiểm soát ở [pages](../../output/QA27/R7-discover/pages.json). Thử thêm số trang và điểm kết thúc ở [progress](../../output/QA27/R7-discover/progress.json).
- Mỗi bộ có environment.json, run.json và thống kê ước tính. Từ R3-nav có mã nhận diện nguồn sản phẩm riêng. Khi có chỉnh sửa trong lúc chạy, bản web đã biên dịch giữ nguyên nhưng đánh dấu productStable=false. Không dùng các lượt đó thay nghiệm thu trên cùng mã cuối.

Khi tiếp tục, đối chiếu từng phần trong run.json. Trạng thái “đạt” của một phần không bao hàm các phần khác cùng lượt.

## Hồi quy và phát hiện bổ sung

| Lượt | Kết quả và cách kiểm lại |
|---|---|
| R8–R10 | Kiểm tìm theo ngôn ngữ và ngân sách, phân trang, ảnh không thuộc ghim và thứ tự trong cẩm nang. Tại R9 có lỗi kiểm thứ tự, quay lại thẻ và công bố. Giữ số liệu theo từng lần, gồm [độ lệch cũ](../../output/QA27/R9-ideas/position.json) và [lượt đối chiếu](../../output/QA27/R10-ideas/position.json). |
| R11–R15 | Thử đổi loại việc, người thay, hạn bình chọn, đóng chuyến, thu hồi, ngôn ngữ, nguồn ảnh và quay về cẩm nang. Các lần sai tiêu điểm và đếm dấu lưu được giữ trong nhật ký. [So theo mật độ](../../output/QA27/R15-batch/markers.json) cho biết khi nào nên ghép yêu cầu. |
| R16–R21 | Đo lại luồng liên màn, nháp cũ, bài có nhiều đích, ảnh tới muộn và lưới. R18 còn thiếu lần kết thúc toàn bộ. [90 bước riêng ở R18](../../output/QA27/R18-stableB/stability.json) cho thấy ở 5 lần chuyển có nút khác nhận cùng tâm. Đây là mốc so sánh cho bản sửa thanh trên. |
| R22–R29 | Kiểm bài biên tập, buổi tối, kéo ngược, đăng ký, lời mời và sửa lịch. Giữ cả các lần thiếu dữ liệu và lỗi dựng bước đầu. Lặp trên tài khoản chưa khởi tạo. [Phiên đăng ký hoàn tất](../../output/QA27/R30-join/newcomer.json) dùng hộp thư trong bộ nhớ, không chứng minh chuyển phát thư thật. |
| R30–R37 | Ba lượt P1 trước khi khóa mã ở R31, R32, R33. R34 có kiểm xung đột. R35–R37 kiểm vị trí, ảnh, trả tiêu điểm, thanh trên và chữ lớn. [Trước khi sửa hộp chồng](../../output/QA27/R36-plans/proof-access.json) nút đã nhận tiêu điểm vẫn nằm ngoài khung. [Sau sửa](../../output/QA27/R44-join/proof-access.json) kiểm bốn khung. |
| R38–R39 | Tái hiện thu hồi quyền bị chậm trên giao diện và mở lại báo cáo cũ. [Lỗi](../../output/QA27/R39-people/report-access.json) và [sau khi sửa](../../output/QA27/R43-circle/report-access.json) dùng yêu cầu đọc riêng, tạm ngắt kênh thông báo thay đổi trực tiếp. |
| R40–R43 | Ba ca nhập tiền của công cụ cũ kỳ vọng 50.000 trong lúc đang gõ. Lỗi này che trường hợp nhập từng phím 1tr2 có thể thành 10.000.002. Các thử nghiệm budget, currency và post nay kiểm chuỗi đang sửa, số sau khi rời ô và kết quả thao tác. [R43](../../output/QA27/R43-circle/run.json) kiểm lại cùng luồng Cộng đồng. |
| R44 | [Báo cáo phân trang](../../output/QA27/R44-speed/report-pages.json) kiểm thêm giao dịch cọc 50.000 không đổi số đã chi và thao tác chuyển trang khi phát sinh khoản 22. [Chi phí](COST.md) tách độ trễ, lượt truy cập máy chủ, độ nặng ảnh, ghi và mức tải. |

**Phép thử riêng.** Chạy `node node_modules/vitest/vitest.mjs run --config scripts/qa27/guard.config.mjs` trong src. [Hai phép so](../../src/.local/qa27/route-guard.log) nạp hàm tối ưu cũ từ Git, dùng chung trợ hàm, dữ liệu đường giả lập và tắt cờ dự phòng. A–B–C–D bị đổi thành A–C–B–D khi B là ưu tiên hoặc A–D–B–C khi D phải ở cuối. Bản sửa giữ thứ tự và cho phép đảo B với C khi mở khóa. Lần dựng công cụ đầu thiếu ánh xạ đường dẫn của web, chưa chạy được phép thử. Đã bổ sung ánh xạ trong cấu hình riêng.

**Biên ngày.** [Hồi quy trước sửa](../../src/.local/qa27/target-regression.log) qua 533 phép thử web, 580/582 ca API. Hai ca trượt khi vùng giờ bỏ qua phút đầu ngày. [Phép thử](../../src/services/api/test/rounds.test.ts) đối chiếu thêm ngày mất hoàn toàn và ngày xảy ra hai lần nửa đêm.

## Kiểm tra ứng viên đầu, trước khi sửa X018 và X019

| Phép kiểm | Kết quả cuối trong môi trường cô lập |
|---|---|
| [Quy tắc mã](../../src/.local/qa27/rc1-lint.log) và [kiểu dữ liệu](../../src/.local/qa27/rc1-typecheck.log) | Hai lệnh kết thúc với mã 0 |
| [Hợp đồng API](../../src/.local/qa27/rc1-contract.log) và [dựng web, API](../../src/.local/qa27/rc1-build.log) | Mã 0. Không có bước xuất bản |
| [Hồi quy đầy đủ](../../src/.local/qa27/rc1-regression.log) | 99 tệp web, 533/533 phép thử. 86 tệp API, 582/582 phép thử. 8/8 kiểm tra Node, không bỏ qua. Lệnh kiểm đồng bộ hoàn tất |
| [Đối chứng hai bản](../../output/QA27/R45-browse/steady.json) | 48 lần mở Cộng đồng và Đã lưu, 24 cặp cùng tập đích và thứ tự. Số đọc theo từng yêu cầu khớp bộ đếm tổng. Hồi phục dữ liệu sau thử. Xem [chi phí](COST.md) |
| [Trạng thái ở mép danh sách ngang](../../output/QA27/R45-query/rail-edges.json) | Chạm và điều khiển bằng phím chọn đúng 4/4 lần. [Ảnh và nhận định](UX-BEFORE-AFTER.md#mép-vùng-nhìn-ở-lượt-cuối) |
| [Khả năng quay lui](../../output/QA27/R45-people/rollback.json) | Năm nhóm thực hiện đủ. Phát hiện bốn điểm không tương thích khi quay về phiên bản cũ. [Điều kiện vận hành](RELEASE-READINESS.md) |
| [Tạo chuyến và nhập tiền](../../output/QA27/R45-create/run.json) | Chín nhóm qua, gồm nhập tắt khi chỉnh sửa, đơn vị và đối chiếu khoản đã ghi. |

### Lệnh kiểm lại

Chạy từ src trên Windows, giữ từng lượt giả lập độc lập. Không chạy hai bộ đồng thời vì dùng chung cổng. Tệp nguồn và sổ đi kèm giữ nguyên tên các lượt đã dùng để đánh giá lần này. Lệnh cuối kiểm các đường dẫn trên máy đang giữ thư mục bằng chứng, điểm thành phần, tổng theo thang, 14 bảng quyết định và đối chiếu từng mã với bản đích. Khi chuyển máy, cần chuyển cả bằng chứng hoặc tạo bộ mới và cập nhật đường dẫn.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run openapi -w @tripmate/api -- --check
npm.cmd run build
pwsh.exe -NoProfile -File scripts/tm94/regression.ps1
node node_modules/vitest/vitest.mjs run --config scripts/qa27/guard.config.mjs
pwsh.exe -NoProfile -File scripts/qa27/replay.ps1 -Group missing
node scripts/qa27/run-log.mjs --final
$r = Get-Content -Raw ../docs/qa27/runs.json | ConvertFrom-Json
node scripts/qa27/stability-log.mjs $r.stability.fast $r.stability.observed --final
node scripts/qa27/cost-report.mjs R54-speed R54-join
node scripts/qa27/steady-report.mjs R56-browse-1
node scripts/qa27/query-report.mjs
node scripts/qa27/recheck.mjs
node scripts/qa27/ledger.mjs --final
node scripts/qa27/handoff.mjs
```

Dùng `-Group all` để tạo bộ mới với thư mục mới kể cả khi không còn mục thiếu. Khi đó thay tên hai lượt kiểm ổn định và lượt đo chi phí theo [nhật ký](RUNS.md). Tên mới không thay đổi ảnh đã liên kết trong hồ sơ. Khi cần phân tách sự cố, `-Group p1` tạo ba lượt độc lập, `-Group soak` chỉ tạo lượt duy trì. Thời gian của phiên duy trì tính bằng đồng hồ thực. Ngày và giờ trong lịch chuyến được cố định để có mốc đối chiếu, không dùng để tính thời lượng chạy.

## Bảy hành trình kiểm chứng

Đã cập nhật các liên kết theo những lượt đạt từ R53 đến R56 trên bản sau khi sửa quyền trong phòng chat. Các liên kết dùng dữ liệu tổng hợp. Người nhận, người bị thu hồi và người ngoài là các tài khoản riêng. Các giao dịch tài chính chỉ tác động dữ liệu của lần chạy. Không chuyển tiền thật. Mỗi kích thước và mỗi bộ thử có dữ liệu phù hợp với nhiệm vụ đang kiểm, không suy ra một người đã đi qua mọi nhánh trên tất cả thiết bị.

1. **Phiên đầu và đổi tài khoản.** [Đăng ký](../../output/QA27/R54-join/newcomer.json) trên Edge 390 × 844 và 1.536 × 699 bắt đầu từ khách, có bước hủy, tạo tài khoản, xác nhận qua hộp thư giả lập, đặt lại mật khẩu, đăng nhập, kho trống và thêm Cà phê Tùng. Đọc độc lập hoạt động có ID vn-ca-phe-tung. [Đổi phiên](../../output/QA27/R54-circle/switch.json) kiểm việc chuyển qua lại và hiển thị nội dung. Không chứng minh thư sẽ được bên nhận thật chuyển phát.
2. **Địa điểm đến lịch.** [Tìm và so theo giá](../../output/QA27/R56-query-1/venue.json), [hai đích cùng liên quan đến một bài](../../output/QA27/R56-browse-1/two-targets.json), [lịch từ điểm đã lưu](../../output/QA27/R56-boundaries-1/saved-flow.json), [ảnh, ghim và danh sách](../../output/QA27/R56-browse-1/gestures.json), [ghi chú nguồn riêng](../../output/QA27/R54-story/story.json). Khi truy cập bị thu hồi phải ẩn nguồn mà vẫn giữ được chuyến của chính mình.
3. **Đi chung.** [Lời mời](../../output/QA27/R54-join/invite.json), [giao việc](../../output/QA27/R54-people/team.json), [mở bình chọn](../../output/QA27/R54-people/round.json), [tin và biên nhận](../../output/QA27/R54-circle/messages.json), [cá nhân và nhóm](../../output/QA27/R54-people/roles.json), [thông báo](../../output/QA27/R54-circle/returns.json). Vai trò trong phòng chat và quyền đọc chuyến được kiểm riêng.
4. **Sáng tạo và hỗ trợ.** [Giao diện soạn](../../output/QA27/R54-story/writer.json), [hết hạn nháp](../../output/QA27/R54-story/drafts.json), [đổi đối tượng sau đăng](../../output/QA27/R54-story/post.json), [biên nhận cẩm nang](../../output/QA27/R56-sharing-1/legacy.json), [kiểm thứ tự giờ](../../output/QA27/R56-sharing-1/guide-order.json), [công bố và tạo bản riêng](../../output/QA27/R56-sharing-1/publication.json), [sao chép yêu cầu](../../output/QA27/R54-people/settings.json). Hỗ trợ chi phí chưa có kênh chuyển tiếp.
5. **Chi tiêu.** [Phân bổ và công nợ](../../output/QA27/R54-create/payments.json), [cọc và hoàn cọc](../../output/QA27/R54-speed/report-pages.json), [đổi tiền tệ](../../output/QA27/R54-create/currency.json), [mạng, gửi lại, đổi tài khoản, hạn và thu hồi](../../output/QA27/R56-boundaries-1/road-races.json), [sổ và tệp tải](../../output/QA27/R56-boundaries-1/ledger-edges.json). Tình huống mất mạng là ngắt ở trình duyệt trong môi trường thử. Không mô phỏng mọi kiểu mất sóng của nhà mạng.
6. **Màn hình.** [Chọn điểm](../../output/QA27/R54-p1-3/E36.json) và [vùng thao tác](../../output/QA27/R54-touch/touch.json) có đủ 320 × 700, 360 × 740, 360 × 800, 375 × 667, 390 × 844, 412 × 915, 430 × 932, 768 × 1.024, 844 × 390, 1.024 × 768, 1.280 × 720, 1.366 × 768, 1.536 × 659 và 1.536 × 699. [Các trình duyệt](../../output/QA27/R54-join/engines.json) gồm Edge 159 ở 1.536, WebKit 27.2 ở 390 và 1.024, Firefox 159 ở 1.366. Kiểm [chữ dài](../../output/QA27/R54-touch/editorial.json), [chuyển động và giảm chuyển động](../../output/QA27/R54-touch/motion.json), [bàn phím và hộp lồng](../../output/QA27/R54-join/proof-access.json). Chưa thực hiện trên máy iPhone và Android thật với bàn phím hệ thống, vùng khuyết và trình đọc màn hình. Chưa chứng nhận khả năng tiếp cận.
7. **Tải nhẹ.** [Ba pha](../../output/QA27/R54-join/pressure.json) lần lượt một, ba, một người đồng thời. Hoàn tất 24, 72, 24 tác vụ và không còn yêu cầu chờ sau mỗi pha. Không lỗi. P95 thao tác ghi lần lượt 101,25, 86,25 và 94,72 ms trên API nội bộ. Độ trễ mạng công cộng, hàng đợi bên ngoài và lưu lượng thật chưa đo. Tổng hợp chi phí ở [COST.md](COST.md).

## Phiên qua nửa đêm trước khi sửa quyền trong phòng chat

[Lượt nhanh ban đầu](../../output/QA27/R45-stability/stability.json) và [lượt duy trì ban đầu](../../output/QA27/R46-soak/stability.json) cùng mã đã đối chiếu R01–R90. Lượt nhanh mất 96,673 giây. Lượt duy trì bắt đầu lúc 22:15:01 ngày 01/01/2027 và kết thúc lúc 00:15:01 ngày 02/01/2027 theo giờ Việt Nam. Đồng hồ thực ghi 7.200,165 giây. Cả hai đều qua 90/90 bước. Trong lượt dài có 720 lần quan sát, khoảng cách lớn nhất 15,43 giây. Mốc 14:59 ngày 01/01 là giờ nghiệp vụ do bộ thử điều khiển. Không dùng giờ đó để tính thời lượng.

Mỗi lượt đối chiếu lịch hai phiên ở 20 bước, kiểm 10/10 tệp CSV, 5 tệp 78.000 và 5 tệp 80.000 đồng, sổ chung vẫn 0. Cả 10 lần đóng chi tiết đều trở lại hoạt động 19:00. 10 lần quay về từ bài giữ đúng thứ tự 24 mã và đúng nút, lệch theo chiều dọc tối đa 0,3906 px. Thẻ ở cùng số thứ tự có thể mang số địa điểm khác dữ liệu lịch sử. Phép kiểm dùng đúng định danh bài được chọn tại thời điểm chạy.

Trong 75 mẫu chuyển mỗi lượt, chưa thấy tâm điều khiển hữu hiệu nào bị nút khác che. Có 96 vùng bị cắt ở 46 bước mỗi lượt nên cần kiểm riêng mép cuộn. Các yêu cầu ra ngoài bị chặn trong bộ thử. Lượt này không kiểm chứng chất lượng nhà cung cấp bản đồ hay mạng thật.

## Kiểm mở rộng ngày 02/01/2027

### Kiểm chứng lại sau khi sửa quyền

- [R54-media](../../output/QA27/R54-media/run.json) xác nhận lại [ảnh dọc và ảnh lớn](../../output/QA27/R54-media/media-recovery.json), [đọc sách và đi dạo](../../output/QA27/R54-media/story-goals.json), [vị trí tiêu đề kayak](../../output/QA27/R54-media/kayak.json) và [các nút dưới thanh trên](../../output/QA27/R54-media/map-rail.json). Cả 12 lần mở và quay về tiêu đề kayak ở ba khổ đều lệch 0 px tính từ lúc nhấn, dù vị trí thẻ thay đổi theo thứ tự gợi ý.
- [R54-boundaries](../../output/QA27/R54-boundaries/ledger-edges.json) có một lần đếm được một dòng riêng ngay sau khi đóng báo cáo. [Ảnh chụp sau phép đếm](../../output/QA27/R54-boundaries/edges-viewer.png) đã chuyển sang Chỉ xem, không hiện khoản tiền. Không đủ dữ liệu để khẳng định màn hình trong khung hình trước đó. [R56-boundaries-1](../../output/QA27/R56-boundaries-1/ledger-edges.json) kiểm soát thứ tự bằng cách giữ phản hồi xác nhận vai trò mới và thả phản hồi xuất cũ trước. Trong lúc chờ, không có dòng hiện, không còn bảng báo cáo, không tải tệp. Khi vai trò mới đã hiện, số dòng trong tài liệu cũng bằng 0. Giữ điều kiện kiểm tra xóa dòng, bổ sung kiểm tra khi đang chờ. Cả 13 nhóm thử trong lượt sau đều qua.
- [R54-sharing](../../output/QA27/R54-sharing/run.json) bị gián đoạn giữa lúc kiểm công bố. Trước khi tiếp tục, xác minh tiến trình đã dừng và các cổng cục bộ đã trống. Từ src chạy `pwsh.exe -NoProfile -File scripts/qa27/replay.ps1 -Prefix R56 -Group missing`. Lượt dở được giữ trong nhật ký và không được dùng để xác nhận bản cuối.
- [Đợt nhanh trên mã sau sửa](../../output/QA27/R56-stability-1/stability.json) thực hiện 90/90 bước trong 95,052 giây, độ lệch lớn nhất 0,390625 px. Không ghi nhận tâm hữu hiệu bị chặn khi ổn định hoặc trùng điều khiển khác trong lúc chuyển.

### Các phép thử dẫn đến thay đổi

- [R47-media](../../output/QA27/R47-media/run.json) trượt đo thẻ kayak. [R48-media](../../output/QA27/R48-media/run.json) ghi nhận dịch 8 px trước sự kiện nhấn khi dùng công cụ định vị, lệch 0 với thao tác tại tọa độ. [Phân tích và ảnh](UX-BEFORE-AFTER.md#trở-về-đúng-tiêu-đề-và-điều-khiển-ở-mép-trên). [Mục tiêu chuyến](../../output/QA27/R48-media/story-goals.json) có đúng hai ghi chú riêng theo ý người đọc, đọc sách tại Cà phê Tùng và đi dạo Hồ Xuân Hương. Câu trong bài được dựng theo nội dung mô tả.
- [Tải lại ảnh](../../output/QA27/R48-media/media-recovery.json) ở 390 và 1.536 px. Hai hình chuẩn tự tạo 1.080 × 1.920 và 4.000 × 3.000. Ngắt hai lần khi gửi ảnh thứ hai. Khi đang lỗi có 0 bài, gửi lại chỉ tải ảnh bị lỗi, có 1 bài. Người theo dõi đọc được đủ hai ảnh 900 × 1.600 và 1.600 × 1.200 đúng thứ tự. Người lạ và khách bị từ chối cả bài lẫn ảnh. Báo cáo bài có xác nhận và đúng một bản ghi ở máy giả lập, không có biên nhận tra cứu. Sau khi tác giả gỡ, người theo dõi không còn đọc được. Chưa có người thật xử lý báo cáo. Đây là kiểm tra luồng gửi với ảnh tổng hợp ít chi tiết, không suy ra chất lượng nén ảnh chụp.
- [R47-team](../../output/QA27/R47-team/team-loop.json) qua các quyền API và chặn liên kết. Ảnh vẫn có tên cũ trong phòng đang mở. [R49-room](../../output/QA27/R49-room/team-loop.json) tái hiện sau khi nhận phản hồi phòng mới. [R50-room](../../output/QA27/R50-room/team-loop.json) tiêu đề đã đúng, bước chờ ngắt toàn bộ lưu lượng trượt vì kênh tin nhắn đang mở. Kiểm lại phản hồi danh sách thay cho trạng thái mạng rảnh. [R51-team](../../output/QA27/R51-team/team-loop.json) qua khi chờ đủ phản hồi. [R52-race](../../output/QA27/R52-race/team-race.json) trượt khi trả lời ngay. Giữ cả hai thứ tự trong bộ kiểm.
- [R53-team](../../output/QA27/R53-team/team-loop.json) và [R53-race](../../output/QA27/R53-race/team-race.json) đều qua ở 390 × 844 và 1.536 × 699. Kiểm từ lời mời đến nhận vai trò, giao việc, bỏ qua riêng, bình chọn, tin nhắn, thông báo, tìm kiếm, thu hồi lần lượt quyền chuyến và phòng, rồi vào lại bằng quyền mới. Sau khi đọc lại quyền không còn tên hay hành động của chuyến cũ. Mỗi ca từ chối 6 đường đọc và 3 lệnh gửi lại khi mất quyền. Vào lại chuyến không được dùng phiếu cũ hoặc khôi phục quyền chat. [Trước khi sửa](../../output/QA27/R49-room/team-loop-fresh-reply-390.png) và [sau khi sửa](../../output/QA27/R53-race/team-loop-reconciled-390.png).
- Bản có cả hai thay đổi qua [kiểm kiểu](../../src/.local/qa27/rc3-typecheck.log), [quy tắc mã](../../src/.local/qa27/rc3-lint.log), [hợp đồng](../../src/.local/qa27/rc3-contract.log) và [dựng ứng dụng](../../src/.local/qa27/rc3-build.log). [Hồi quy](../../src/.local/qa27/rc3-regression.log) có 533 web, 582 API, 8 Node đều qua. [Ràng buộc ưu tiên và điểm cuối](../../src/.local/qa27/rc3-guard.log) qua cả hai phép kiểm.
