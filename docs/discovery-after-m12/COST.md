# DISC-06 · Chi phí và tải

Từ thư mục src chạy `node scripts/disc/costs.mjs > .local/disc-prices.json` hoặc truyền đường dẫn tệp cấu hình JSON thay cho [mẫu](../../src/scripts/disc/costs.json). Chạy `node --test scripts/disc/costs.test.mjs` để kiểm đơn vị và hạn mức. Chương trình chạy ngoại tuyến. Không gửi yêu cầu hoặc thay đổi cấu hình vận hành.

## Bằng chứng thực nghiệm

[Đường chuẩn](baseline.json) · [A trước](measure-a/before-tile.json) · [B trước](measure-b/before-tile.json) · [A sau](measure-a/report.json) · [B sau](measure-b/report.json). Đặt TRIPMATE_STAGE bằng measure-a hoặc measure-b. Edge cùng dữ liệu pilot tại máy, mỗi tổ hợp một lượt. Tải lại sau lượt đầu, đo đến khi lưới xuất hiện cộng 850 ms để gom tài nguyên. Tải nguội xóa bộ nhớ đệm HTTP và tập ứng viên. Đây là ảnh chụp trong cửa sổ đo, có thể bỏ sót tài nguyên về muộn. Không kết luận phương án nào nhanh hơn từ một lượt. Thứ tự thẻ, ảnh trong khung và thời điểm gửi lô phản hồi khác nhau.

| Mốc | Khung | Cache | Lưới ms | Byte truyền | Khóa SDK | Truy vấn | Tài liệu truy vấn | Ghi |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| M12 | 390 | lạnh | 1041 | 1497555 | 39 | 3 | 12 | 0 |
| A | 390 | lạnh | 1089 | 1569066 | 51 | 3 | 12 | 0 |
| B | 390 | lạnh | 698 | 1554965 | 51 | 3 | 12 | 0 |
| M12 | 390 | nóng | 433 | 41542 | 39 | 3 | 12 | 0 |
| A | 390 | nóng | 535 | 110855 | 47 | 0 | 0 | 1 |
| B | 390 | nóng | 604 | 173936 | 57 | 0 | 0 | 1 |
| M12 | 1440 | lạnh | 552 | 2297808 | 75 | 5 | 16 | 0 |
| A | 1440 | lạnh | 604 | 1525275 | 86 | 4 | 14 | 1 |
| B | 1440 | lạnh | 825 | 2358393 | 97 | 5 | 16 | 1 |
| M12 | 1440 | nóng | 505 | 43231 | 62 | 4 | 14 | 0 |
| A | 1440 | nóng | 509 | 99058 | 80 | 1 | 2 | 1 |
| B | 1440 | nóng | 713 | 99053 | 80 | 1 | 2 | 1 |

Cùng ảnh thuyền Hạ Long qua tuyến có kiểm quyền, 1024 × 768 cần 234086 byte, 960 × 720 cần 174176, 480 × 360 cần 57360. Giảm 75,5% so với gốc trên ảnh này. Dùng biến thể 480 cho lưới đề xuất, giữ tỉ lệ. Dùng chung giới hạn hai lượt mã hóa, 12 bản gốc, TTL 60 giây, kiểm lại quyền sau khi đợi và khi đọc lại. Gỡ quyền khiến yêu cầu biến thể trả 404. Không lưu URL riêng dùng chung. Tạo lúc đọc giúp tránh ghi và dọn tệp phụ với bài không bao giờ được mở, đổi lại tốn CPU khi cache lạnh. Chưa đo chi phí lưu sẵn ở cùng mức sử dụng. Lượt mở lại vẫn tốn byte và khóa nhiều hơn M12. Không bỏ kiểm quyền để đạt số thấp.

B chạy ba ảnh khi nhập bài, tốn 1203 ms khởi động, 795 ms suy luận, 2500 ms CPU và đỉnh 205664256 byte ở lượt này. A không chạy encoder. C chỉ giả định thêm 10% ảnh từ B vào nhánh sâu hơn, không gọi nhà cung cấp, chưa có kết quả chất lượng. Dùng A khi không có máy xử lý riêng, ưu tiên B cho bài ít chữ trong thử nghiệm cục bộ. Chưa có căn cứ bật C.

### K19 và K21

Số đo lịch sử bên dưới dùng mã tài khoản chưa có hồ sơ trong phần gọi hàm trực tiếp. Xem [lần đo lại với đúng người đọc](COVERAGE.md) để đánh giá phiên đăng nhập.

[Đo 1024 lần](scale/report.json) bằng TRIPMATE_STAGE=scale. Bổ sung 64 rồi 640 bài văn bản tổng hợp cùng tác giả ngoài tập pilot. Dùng bộ phân loại thật để tạo bản chiếu, bỏ qua quy trình đăng cho phần sinh tải. API Hono kiểm 2 trang 20 thẻ riêng biệt, thứ tự ổn định, ẩn và thu hồi trước khi đọc lại trang hai. Đo trực tiếp hàm phục vụ trong cùng tiến trình, phiên mới mỗi lượt, tối đa 48 kết quả truy vấn bài và cẩm nang. Không tính Auth, trình duyệt, tải ảnh và phản hồi trong phần này.

| Bài sinh | Cache | Số lượt | p50 ms | p95 ms | Khóa p95 | Lượt không truy vấn |
|---|---|---:|---:|---:|---:|---:|
| 64 | xóa trước từng lượt | 12 | 110,2 | 137,5 | 31 | 0 |
| 64 | giữ | 500 | 95,5 | 110,7 | 34 | 496 |
| 640 | xóa trước từng lượt | 12 | 120,9 | 138,1 | 31 | 0 |
| 640 | giữ | 500 | 94,4 | 110,3 | 31 | 496 |

Cả 1024 trang đều chứa bài ảnh, 0 lượt suy luận thêm và 0 ghi trong hàm phục vụ. Kho tăng gấp mười không làm tăng tuyến tính số khóa đọc ở ca này. Tác giả chung làm giảm khóa kiểm quyền. Chưa đại diện tải đa tác giả, đồng thời hoặc chỉ mục thật.

## Ngoại suy 30 ngày

Giả định 100% trang thành công, thấy 6 thẻ, tải 10 ảnh 60 kB mỗi trang. Giới hạn mẫu 5 ảnh mỗi bài, chưa tính dùng lại hay retry, 150 kB mỗi ảnh từ kho đến worker. Nhánh B tối đa 240 ảnh/ngày theo cấu hình mẫu, trước khi giảm theo áp lực. C giả định 10% lượng đó, thực gọi 0. Mỗi hàng là một kịch bản độc lập.

| Mức | Trang | Thẻ thấy | Bài | GB ảnh tới trình duyệt | Ảnh xét | Trần B | C mô phỏng |
|---|---:|---:|---:|---:|---:|---:|---:|
| Beta | 9000 | 54000 | 300 | 5,4 | 1200 | 1200 | 120 |
| Tăng trưởng | 120000 | 720000 | 3000 | 72 | 15000 | 7200 | 720 |
| Tải cao | 1500000 | 9000000 | 30000 | 900 | 150000 | 7200 | 720 |

Một nghìn trang tương ứng 0,6 GB, một nghìn thẻ thấy 0,1 GB theo giả định. Giảm ảnh từ 60 xuống 40 kB ở mức tăng trưởng còn 48 GB. GB = 10⁹ byte, GiB = 2³⁰ byte. Không đồng nhất lượng này với lượng bị tính phí. Ba chế độ × ba mức × bảy tình huống độc lập, gồm cơ sở, gấp đôi ảnh, không cache, bình luận gấp mười, thu hồi một lần bằng 10 ngày bài, backfill thêm 30 ngày bài và một ngày lưu lượng gấp mười. Lượng xử lý là nhu cầu, tách trần B và lượng bị hoãn. Không suy ra số người thật.

### Điền cấu hình

- Nhập gói, vùng, ngày đối chiếu, số ngày trong kỳ, tiền tệ, phí cố định dùng chung và phí một lần. Mục chưa rõ giữ null hoặc UNKNOWN. Không gán đơn giá mặc định. Trong rates, mỗi dòng có cycle bằng day hoặc month, remaining là phần miễn phí còn lại, used là lượng nền đã chịu phí, unit là đơn vị của giá, round bật tính tròn theo gói. tiers là các bậc tăng dần theo lượng tích lũy với to là cận trên, price là giá mỗi đơn vị, bậc cuối to bằng null. Ví dụ giả lập nằm trong kiểm thử. Chương trình tính chênh lệch giữa hóa đơn có và không có tải mới trên cùng nền. Không trừ lại hạn mức tháng theo ngày.
- overrides cho lượng bổ sung theo perPage, perPost, perImage, perComment, perRevocation, perBackfill và perDay. Tách chi phí cố định chung khỏi recurring và oneTime. Khai báo mỗi chi phí đúng một lần. Lượng dùng chung giữa nhiều dịch vụ cần gộp trước khi áp bậc. Chọn một dòng tổng hợp, đặt dòng đã gộp về 0 nếu chắc chắn. Với GB-tháng dùng dung lượng bình quân trong kỳ, chia số ngày trước khi nhập perDay. Tỷ lệ lưu hoặc thêm chuyến hợp lệ trên trang là kept, mặc định chưa có. Không suy diễn từ demo.
- keys, queries, results chỉ là ước lượng SDK từ lượt 390 px, lấy tỷ lệ nóng giả định 90%. index là số mục quét, transfer là lượng tới trình duyệt. Các dòng chẩn đoán không cộng thẳng vào hóa đơn. Đưa lượng được tính phí sau đối chiếu vào reads và các dòng băng thông theo dịch vụ. Mặc định chưa biết phần ảnh đi từ CDN, từ kho, từ Hosting hay qua API. Các dòng CPU, RAM, log, giám sát, ghi, xóa, listener, lưu trữ và phút kiểm duyệt thiếu số đo giữ UNKNOWN. Không kết luận giá tổng khi còn thiếu.

[Firestore](https://firebase.google.com/docs/firestore/pricing) phân biệt lượt đọc tài liệu, truy vấn rỗng, chỉ mục và listener. Dùng Query Explain trên môi trường được duyệt để xác nhận chỉ mục. [Supabase Egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress) tách hạn mức cache hit và miss. [Biến đổi ảnh](https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations) tính theo ảnh gốc riêng biệt trong kỳ, phiên bản này dùng Sharp cục bộ nên không gọi dịch vụ biến đổi. [Vercel](https://vercel.com/docs/functions/usage-and-pricing) phân biệt lần gọi, CPU và bộ nhớ. Không coi bộ đếm emulator là chứng từ thanh toán.

## Giảm chi phí khởi động bộ mã hóa trên CPU

Từ src chạy `node --experimental-strip-types scripts/disc/measure-encoder.mjs`. [Ba lượt trên cùng dữ liệu](encoder-cost.json) đổi thứ tự chạy, mỗi chế độ 5 lô với tổng cộng 9 ảnh tính cả ảnh lặp. So khởi tạo tiến trình riêng từng lô với giữ một tiến trình cho chuỗi công việc. Cả hai dùng cùng giao thức, hai luồng CPU, cùng mô hình INT8 và xử lý từng ảnh riêng trong mỗi lô.

| Trung vị của ba lượt | Tạo lại mỗi lô | Dùng chung |
|---|---:|---:|
| Số lần nạp | 5 | 1 |
| Thời gian toàn chuỗi | 8.265 ms | 3.074 ms |
| Thời gian CPU Python | 9.031 ms | 4.595 ms |
| Riêng nạp mô hình và khởi động | 5.128 ms | 993 ms |
| Đỉnh bộ nhớ tiến trình | 207.413.248 byte | 208.175.104 byte |

Thời gian toàn chuỗi giảm 62,8% và CPU Python giảm 49,1% trên máy này. Đỉnh bộ nhớ tăng 761.856 byte. CPU cộng thời gian của nhiều luồng, chưa tính Node hay chi phí ngoài tiến trình. Không suy ra số tiền hoặc hiệu quả khi mỗi bài đến cách nhau vài phút. Đổi lại, tiến trình giữ mô hình trong RAM tối đa 15 giây giữa các lượt, tự đóng khi không có việc. Hết thời gian thì khởi động lại. Thử ngưỡng ngắn 150 ms để kiểm dừng và mở lại.

Giữ mô hình và mô tả lớp, không tạo cache ảnh dùng chung trong Python. Mỗi yêu cầu tối đa 6 ảnh, 1 MiB mỗi ảnh, đầu ra tối đa 32 KiB, hạn 45 giây. Từ chối lệnh chồng lấn. Tệp lỗi làm kết thúc tiến trình. Yêu cầu tiếp theo khởi động sạch. Mỗi lần xử lý giữ nguyên kiểm ngân sách, nguồn, phiên bản và quyền. Kết quả trả về từng ảnh trùng nhau trong ba lượt. [Đối chứng theo thứ tự ảnh](stable-warm.json) và [gỡ từng nhóm tín hiệu](compare-warm.json) vẫn đạt. Tắt suy luận bằng -Economy.

## Chi phí đối chiếu văn bản

Từ src chạy `node --experimental-strip-types scripts/disc/measure-text.mjs`. [Trước tối ưu](editions/before.json) và [sau tối ưu](editions/after.json) cùng đo trong Node 24.19.0, xếp cả danh sách ở bộ nhớ. Mỗi cỡ mẫu có 3 lượt làm nóng và 30 lần đo mỗi chế độ, đổi thứ tự qua từng lượt. Tách tạo đặc trưng khỏi thời gian xếp hạng. Một nhóm gồm bốn chuỗi sinh từ cùng 84 từ, chỉ thay một từ. Nhóm tiếp theo dùng chuỗi khác. Mỗi chuỗi mang một tác giả thử riêng.

| Số thẻ | Không so chữ, trung vị | So lặp từng vòng | So một lần mỗi cặp | p95 sau tối ưu | Dung lượng chuỗi đặc trưng |
|---|---:|---:|---:|---:|---:|
| 48 | 1,021 ms | 5,50 ms | 1,459 ms | 2,404 ms | 9.216 byte |
| 80 | 2,833 ms | 15,81 ms | 4,129 ms | 5,246 ms | 15.360 byte |

Trong 19 cặp liền nhau ở 20 vị trí đầu, số cặp chung nhóm giảm từ 15 xuống 0 ở cả hai cỡ mẫu. Hệ thống vẫn giữ các thẻ khác tác giả. Đây là kiểm thử thứ tự với văn bản sinh có cấu trúc, chưa phải phép đo chất lượng cảm nhận. Ở cỡ 80, chi phí trung vị tăng 1,296 ms khi bật so chữ so với tắt trong cùng lượt. Không phát sinh truy vấn theo từng cặp. Mỗi chuỗi đặc trưng dài 192 byte ASCII khi đủ dữ liệu, chưa tính tên trường, giao thức và chỉ mục. Chưa đo hóa đơn thực tế.

Tính ngữ cảnh thảo luận trong worker đọc thêm tối đa 4 tài liệu bình luận cha mỗi lần tổng hợp, cộng kiểm quyền các tác giả bổ sung. API đọc thảo luận không lấy thêm trang để điền đoạn trích. Gửi trả lời trực tiếp cần một lần đọc câu gốc cùng kiểm quyền người đăng. Với bài chữ đang phân phối thử, đối chiếu giới hạn phiên bản cũ thêm tối đa một khóa cho mỗi lượt xử lý nền, không tăng theo lượt xem.

## Chi phí chuẩn hóa ảnh · 25/12/2026

[Bản cũ](labels/norm-before.json) · [Bản mới](labels/norm-after.json) · [Lệnh tái hiện](LABELS.md) · [Chạy CPU lặp](labels/stability-rgb2.json). So sánh 29 tệp WebP của dự án với 29 bản WebP lossless được xác nhận có cùng điểm ảnh. Đo một lần mỗi ảnh gốc, đảo thứ tự ba phương án ở mỗi lượt. Trung vị thời gian tạo khung 224 × 224 trên máy này gồm giải mã, thu nhỏ và mã hóa PNG.

| Phương án | Khung khác nhau | Trung vị ms |
|---|---:|---:|
| Thu nhỏ nhanh khi đọc | 29/29 | 18,863 |
| Tắt fastShrinkOnLoad | 0/29 | 30,205 |
| Giải mã RGB rồi thu nhỏ | 0/29 | 31,842 |

Chọn đường RGB để các bộ giải mã dùng chung đầu vào cho bước thu nhỏ. Tăng 12,979 ms mỗi khung theo chênh lệch hai trung vị so với cách nhanh, chỉ với ảnh cần xử lý mới. Bộ đệm RGB có thể tới 48 triệu byte cho ảnh 16 triệu điểm, chưa tính bản sao và bộ nhớ mô hình. Không suy ra bộ nhớ đỉnh toàn dịch vụ từ con số này. Chưa đo lại toàn bộ bảng tải phía trên với đường mới.

Bộ chấm 29 tệp giữ WebP đơn giản sau khi kiểm định dạng, biên khối và giải mã. Tổng 4.509.314 byte thay vì 25.123.490 byte khi chuyển hết sang WebP lossless. Giảm 82,05% dung lượng **bộ chấm trên đĩa**. Chưa đo mức giảm băng thông thực tế. Không thay đổi ảnh người dùng hoặc cài thêm dịch vụ.

## Phiên và tải đồng thời · 25/12/2026

[Phép đo hai tiến trình](PARALLEL.md) có 8 yêu cầu đồng thời trong mỗi đợt, kho 64 và 640 bài, 256 trang mỗi lượt. Đã xét cả bộ đếm truy vấn ở tiến trình điều phối. Tập ứng viên chung giảm một nửa số truy vấn lạnh mỗi đợt và số tài liệu trả qua truy vấn. Khóa trực tiếp vẫn cần cho từng trang. p95 tăng ở kho 640 bài trong cặp chạy so sánh. Không tính đây là mức tiết kiệm hóa đơn hay cải thiện tốc độ đã xác nhận. Giữ cấu hình một tiến trình làm mặc định xem thử. Có thêm số đo bộ nhớ giữ mã hiển thị ở giả định 50.000 trang mỗi ngày.

## Dọn dữ liệu · 25/12/2026

[Quy trình và phạm vi](RETENTION.md). Đơn vị dưới đây lấy từ bộ đo SDK trên emulator, gồm cả thao tác kiểm thử ngắt giữa chừng và thử lại. Không tính tiền từ các bộ đếm này.

| Phép đo | Truy vấn | Tài liệu truy vấn trả về | Khóa trực tiếp | Ghi kể cả xóa |
|---|---:|---:|---:|---:|
| [Dừng sau một lô](retention/report.json) | 2 | 40 | 0 | 20 |
| Tiếp tục khi DISC tắt | 5 | 77 | 0 | 76 |
| Lặp khi chỉ còn cài đặt khác | 3 | 21 | 0 | 0 |
| [Đối soát đợt 1 theo hai loại](orphans/report.json), trang 2 | 14 | 25 | 68 | 25 |

Lượt cuối gồm 11 lần xóa và 14 lần ghi điểm tiếp tục. 68 khóa gồm 59 có dữ liệu và 9 không có. Thử lệnh CLI và đợt đổi ảnh thứ hai nằm ngoài bộ đếm. Đối soát tối đa một khóa nguồn, một chủ và năm tệp mỗi bản ghi hợp lệ, gộp theo đường dẫn trong lô, cộng điểm tiếp tục. Không dùng CPU suy luận hoặc tải tệp ảnh cho công việc này. Quét xuôi chỉ đọc thêm siêu dữ liệu tệp khi cần tạo việc mới. Mỗi lượt đọc thẻ kiểm mã ảnh phụ ngay trên tài liệu đã đọc.

Với chu kỳ một giờ và trần 32 lô, mỗi luồng hết hạn có thể xét tối đa 640 tài liệu mỗi lần gọi, tương ứng 15.360 lượt xét mỗi ngày nếu chạy đủ 24 lần. Không suy ra số tài khoản được dọn từ trần này. Nếu có 21 cài đặt khác trùng trường như trong thử nghiệm, khi không còn gì đến hạn vẫn có thể đọc lại 504 tài liệu đó mỗi ngày. Cần kiểm tên trường và chỉ mục trên dữ liệu được phép trước triển khai.

[Phép đo thay đổi một ảnh khi đang tắt](orphans/report.json) dùng ba ảnh Hạ Long. Đổi mã kiểm tra của ảnh phụ trong dữ liệu thử, dọn rồi khôi phục đúng tệp. Worker chỉ đọc lại 635.454 byte của một ảnh, dùng lại hai kết quả đã kiểm quyền. Lần đầu đọc 918.440 byte. Chênh lệch 282.986 byte, tương đương 30,81% so với đọc cả ba. Đây là byte ảnh từ kho tới worker ở chế độ A, không phải lưu lượng trình duyệt hay kết quả trung bình của nhiều album.

## Phạm vi ứng viên · 25/12/2026

[Đối chứng bật và tắt](COVERAGE.md) trên 220 lượt. Với 640 bài nền, tra lưu ý từ 48 xuống 1 tài liệu trả theo truy vấn, số khóa trực tiếp từ 4 lên 11 để kiểm cả bài được tìm thấy. Trang cá nhân hóa có thể thêm một truy vấn giới hạn 8, trong mẫu này thêm một kết quả và p50 lạnh tăng 43,95 ms. Các mục khác và p95 có trong bảng đối chứng. Không dùng mức này để ngoại suy tỷ lệ trúng bộ đệm ở người thật. Đã đo lại [1.024 lượt tuần tự](coverage-scale/report.json) với tài khoản giả lập đúng và [256 lượt qua hai tiến trình](coverage-parallel/report.json). Chưa triển khai chỉ mục thật.

## Lấy bài của tác giả khác · 25/12/2026

[Đối chứng 176 lượt](AUTHORS.md) so bật và tắt với 3 bài cùng nơi từ tác giả khác. Trên trang chính với 640 bài tải, số bài đối chứng được chọn tăng từ 0 lên 2. Khi xóa cache, số truy vấn tăng 3 lên 4, kết quả từ 48 lên 52, khóa từ 31 lên 42. Khi giữ cache vẫn phải kiểm quyền cho các bài thêm. Không áp dụng hệ số này cho mọi trang vì chỉ lấy thêm khi mẫu tập trung và không cần bù chủ đề. Nhánh mới có trần một truy vấn và 8 kết quả, có thể tắt độc lập.

Trong [1.024 lượt tuần tự](authors-scale/report.json) riêng, p95 lúc xóa cache là 31 khóa và 49 kết quả ở cả 64 và 640 bài. [256 lượt qua hai tiến trình](authors-parallel/report.json) kiểm một truy vấn loại tác giả cho 8 yêu cầu lạnh đồng thời. Chưa đo số mục chỉ mục và chi phí duy trì bốn chỉ mục đề xuất. Không cấp dịch vụ hay gọi AI trả phí.

## Nhiều tác giả cùng địa điểm · 25/12/2026

[Đối chứng 528 lượt](GROUPS.md) đo từ 64 đến 640 bài. Khi bật truy vấn bổ sung, mỗi lượt lạnh thêm một truy vấn, giới hạn tám tài liệu, thực tế trả 3–4. Ví dụ màn hình chính với ba tác giả chia đều 640 bài nhận thêm ba kết quả và đọc thêm bốn khóa, tương ứng thêm 1.000 truy vấn, 3.000 kết quả và 4.000 khóa nếu lặp đúng 1.000 trang lạnh độc lập. Khi cache ấm không phát sinh truy vấn danh sách trong mẫu này. Đọc khóa kiểm quyền vẫn cần thiết. Độ trễ p95 lạnh ở Biển đảo tăng rõ trong mẫu nhỏ nên giữ cờ tắt riêng.

[Trước](groups-block-before/report.json) và [sau khi bù thẻ](groups/report.json) với quan hệ chặn đã xác nhận, trang Hạ Long giảm 48 khóa, Biển đảo giảm 42, mục liên quan tăng 4 để trả thêm một thẻ. Chỉ tính số đếm SDK trong emulator, chưa biết số mục chỉ mục quét, chi phí tiền hay phân bố tải thật.

## Truy vấn khi không có cache · 25/12/2026

[So sánh ba cách tìm tác giả](LOOKUP.md) thử 252 truy vấn riêng và 128 lượt phục vụ trang theo cặp. Ở Biển đảo với 640 bài nền từ ba tác giả, p95 của hàm phục vụ trang giảm 58,33% từ 377,12 xuống 157,13 ms. Vẫn là ba truy vấn, 51 kết quả và tối đa 79 khóa mỗi trang trong mẫu. Quy đổi theo 1.000 trang lạnh lặp lại đúng điều kiện này là 3.000 truy vấn, 51.000 kết quả và tối đa 79.000 khóa. Không coi số này là số lượt đọc tính phí. Không có thêm lần ghi trong luồng phục vụ trang.

[Phép đo dữ liệu gửi về API](lookup/report.json) cho thấy 48 mục theo điểm giảm từ 67.057 xuống 22.753 byte JSON trong SDK. Nếu lấy đúng mẫu này 1.000 lần khi cache trống sẽ giảm 44.304.000 byte JSON. Chưa đo kích thước gRPC trên đường truyền hay tỷ lệ nén. Cờ listed được ghi cùng bản chiếu, không tăng lượt ghi tài liệu mới. Nâng cấp bản chiếu cũ còn khớp cần một lượt cập nhật mỗi tài liệu đủ điều kiện còn thiếu cờ, ngoài lượt đọc và ghi điểm tiếp tục vốn có của backfill. Thử ba bài cũ có đúng ba lượt cập nhật cờ và chạy lại không thêm lượt cập nhật cờ nào. Cần kiểm tra chi phí đĩa, chỉ mục và Query Explain trên hạ tầng được phép trước khi dùng số tiền thật.

### Chi phí so ảnh cắt

[Đo CPU và dung lượng](CROPS.md) dùng lại ảnh đang được đọc. Thêm tối đa 64 ký tự mỗi khung được chọn, không nhân đôi khóa bìa, không thêm truy vấn, ghi tài liệu hay lượt gọi mô hình. Với 1.000 lượt lấy đầu vào lúc cache trống, mỗi lượt 48 ứng viên có khóa, tăng khoảng 3,696 MB JSON nội bộ trước nén. Khóa không lên trình duyệt. Đề nghị miễn lập chỉ mục cropKey. Chưa đo phí hạ tầng thực tế.

### So ảnh địa điểm

[Đo ngoại tuyến](connections/model.json) trên 503.438 byte ảnh công khai có sẵn trong repo. Dựng lại khi thay ảnh hoặc điều kiện ghép. Chỉ đưa bảng bốn cặp vào API, không thêm tệp mô hình vào web. [Đối chứng bật và tắt](connections/report.json) trong hàm phục vụ trang khách, mẫu Bãi Sao chưa có bài động và cache trống. Nếu lặp đúng điều kiện này 1.000 trang sẽ có 4.000 truy vấn rỗng, 2.000 khóa không có tài liệu và 0 lượt ghi ở cả hai chế độ. Không có lượt suy luận trực tuyến hay dịch vụ mua thêm. Không bao gồm tải ảnh, luồng phản hồi, thông tin tài khoản hoặc đọc riêng của nút lưu. Truy vấn rỗng vẫn có thể tính phí. Chưa có số quét chỉ mục hoặc hóa đơn thật.

### Cặp địa điểm được lưu cùng

[Phép đo trên CPU](together/simulation.json) dùng đầu vào sinh sẵn trong RAM với bốn biên nhận mỗi tài khoản, hai lượt làm nóng rồi mười lượt đo. Trung vị ở 100, 1.000 và 10.000 tài khoản lần lượt là 0,136 ms, 1,529 ms và 15,808 ms. Ở 10.000 tài khoản, xét tối đa 60.000 cặp đóng góp, tối đa 17,469 ms trong mười lượt và 577 byte khi mã hóa bảng kết quả thử sang JSON. Đỉnh RSS 298.764 KiB của toàn tiến trình gồm cả các lượt xếp hạng trước đó. Không suy ra mức RAM tăng thêm hoặc thời gian đọc DB từ con số này.

[Phép đối chiếu hai tài khoản](together/report.json) dùng một giao dịch chỉ đọc, 10 khóa tìm thấy, 0 truy vấn danh sách, 0 lượt ghi. Số đo là một lần đối chiếu, không bao gồm thao tác lưu, đổi lựa chọn hay các lần kiểm tiếp theo. Nếu sao chép nguyên cách kiểm hai dấu lưu cho 1.000 tài khoản sẽ cần 5.000 khóa mỗi lần tính. Đây là lý do giữ việc đó ngoài đường đọc trang. Mỗi 1.000 trang hiện có 0 lượt đọc hoặc ghi bổ sung cho cặp và 0 lần gọi AI cho cặp. Chỉ phép lọc nguồn ẩn chạy trong API với tối đa 80 mã ẩn và 48 tín hiệu cũ trong hồ sơ đã đọc. Không có hạ tầng mới hay số phí thực tế.

### Lịch nháp từ các điểm đã lưu

[So sánh cùng ba điểm Hội An](saved-plan/report.json) từ khi bấm nút tới 450 ms sau khi hiện lịch nháp hoặc nút tạo chuyến thủ công khả dụng. Ghi nhận trong tiến trình API giả lập, danh mục công khai đã có trong bộ nhớ đệm. Một lần chọn tay và bảy lần Xếp thử đều dùng hai yêu cầu API, gồm một lần đọc danh sách đã lưu. Mỗi lần có 4 khóa tìm thấy, 2 truy vấn trả tổng cộng 7 kết quả, 0 lượt ghi. Không cần gọi AI. Trước khi mở, việc đề nghị trên lưới không đọc thêm danh sách thư viện.

Nếu lặp nguyên điều kiện 1.000 lần xem trước, dự kiến 2.000 yêu cầu API, 4.000 khóa tìm thấy, 2.000 truy vấn trả tổng 7.000 kết quả. Mức chênh so với chọn thủ công là 0 cho các chỉ số này. Không tính tải trang gốc, lưu, xác nhận chuyến, tái kiểm khi đổi tab, chỉ mục quét, tải ảnh hay trường hợp nhiều trang. Không phải hóa đơn. [Cách chạy và giới hạn](SAVED-PLAN.md).

### Lấy mẫu album dài ngoại tuyến

[Ca 105 vị trí](LONG-ALBUM.md) dùng sáu tệp được phép. CPU khởi động mô hình 1.090 ms, suy luận 5 ảnh trong 1.182 ms. Thêm một ảnh khi mô hình còn trong RAM mất 218 ms suy luận, thêm 90.072 byte cho bộ phân tích. Bộ mã hóa báo đỉnh 208.166.912 byte. Nếu lặp đúng 1.000 bộ đầu vào như vậy với 10% cần thêm một ảnh, ước tính cần 5.100 lượt suy luận ảnh và 198.615.200 byte đầu vào, trước khi tính chuẩn bị dữ liệu, bộ nhớ đệm giữa các bài và thời gian khởi động. 10% là giả định. Mặc định không bật lượt bổ sung. Không gọi AI thương mại, không có chi phí suy luận theo lượt mở thẻ.

### Phản hồi qua lại và báo cáo

Lô thử có bốn tài khoản và bốn bài công khai. [Tắt](exchange/off.json) và [bật](exchange/report.json) đối chiếu lượt lưu qua lại đều dùng 1 truy vấn trả 4 tài liệu người xem, tìm 4 khóa bài và 16 thao tác ghi gồm các bộ đếm thử phân phối. Nếu lặp cùng điều kiện 1.000 lô sẽ có 1.000 truy vấn, 4.000 kết quả, 4.000 khóa tìm thấy và 16.000 thao tác ghi. Không tính chi phí người dùng tạo dấu lưu, listener, số mục chỉ mục quét hay việc thử lại giao dịch. Số đếm tổng hợp mới chỉ có khi dương, tối đa một số mỗi ô ngày và vị trí. Không tạo tài liệu theo cặp tài khoản. [Phép đo trong RAM](exchange/density.json) ghi p95 khoảng 25 µs cho 12 lượt lưu và 435 µs khi 528 lượt lưu có cùng dạng qua lại. Mỗi ca đo 100 lần sau 5 lần làm nóng, không tính tạo dữ liệu, đọc hoặc ghi.

Kiểm tra báo cáo chỉ chạy khi người duyệt bấm nút. Trong ca năm bản ghi, tính cả kiểm quyền và phiên bản, có 13 khóa đọc gồm 9 tìm thấy, 4 thiếu, một truy vấn trả 5 kết quả và không ghi. Mỗi truy vấn báo cáo dừng ở tài liệu thứ 41. Không đọc nội dung báo cáo. Không thêm lượt đọc báo cáo vào danh sách Khám phá, không gọi AI. Không phải số liệu thu phí thực tế. [Giới hạn của phép thử](EXCHANGE.md).
