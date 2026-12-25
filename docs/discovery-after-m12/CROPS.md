# DISC-02, DISC-04, DISC-05 · Ảnh bìa cùng nguồn

Ngày 25/12/2026, từ a4189dc0. Đợt trước xử lý rò mẫu giữa các giai đoạn trong [bộ đánh giá](ISOLATION.md). Đợt này áp dụng cho **thứ tự các bài trong Khám phá**. Tín hiệu chỉ giãn thẻ gần nhau. Không dùng để hạ quyền, gắn nhãn spam, chuyển điểm giữa các bài hay kết luận về tác quyền.

## Từ ảnh đến thẻ

1. [Worker](../../src/services/api/src/disc/worker.ts) vẫn kiểm tác giả, quyền phân phối và tệp gốc. Khi [đọc ảnh](../../src/services/api/src/disc/photos.ts) lần đầu, tận dụng RGB và ảnh xám 224 × 224 đã có. Không gọi thêm mô hình hoặc tải biến thể. Khóa mới có phiên bản riêng. Dữ liệu cũ thiếu khóa vẫn dùng dHash, không cần quét lại kho.
2. [Mã so ảnh](../../src/services/api/src/disc/crops.ts) lấy trung bình RGB trên 32 × 32 điểm mẫu. Cộng dồn mức xám một lần để tính nhanh trung bình các ô cho 11 khung, gồm toàn ảnh, hai khung giữa, bốn khung lệch ngang hoặc dọc và bốn khung lệch cả hai trục. Mỗi khung giữ 32 dấu so sánh chéo trên lưới 5 × 5. Bỏ khung ít tương phản hoặc mã gần hằng. Lưu 44 byte dấu và 3 byte màu dạng base64url kèm mã phiên bản, tổng 64 ký tự. Không lưu khung cắt.
3. Mỗi ảnh được chọn xử lý lưu tối đa một khóa. Khóa bìa đặt ở cấp bài, những khóa khác ở từng ảnh để chọn lại bìa khi đủ quyền. Khi đọc lại, chỉ gắn khóa bìa với đúng ID và checksum sau khi kiểm tra chủ sở hữu. [Dọn dữ liệu](../../src/services/api/src/disc/reconcile.ts) chỉ giữ khóa của ảnh còn gắn đúng bài. [Truy vấn ứng viên](../../src/services/api/src/disc/feed.ts) lấy thêm một trường bìa. Máy khách không nhận khóa. Không xây chỉ mục tìm ngược theo ảnh.
4. [Xếp thẻ](../../src/services/api/src/disc/rank.ts) giữ quy tắc cũ với dHash lệch tối đa 8 bit. Với cặp xa hơn, yêu cầu đồng thời toàn khung lệch tối đa 22 bit, sai số căn trung bình bình phương của ba kênh màu tối đa 16 và dấu 32 bit lệch tối đa 3. So toàn khung của ảnh này với các khung cắt của ảnh kia theo cả hai chiều. Không so hai mảnh nhỏ với nhau. Một lần so mỗi cặp, giữ kết quả trong cửa sổ 5 thẻ kể cả biên trang. Không cộng phạt hai lần nếu cả hai phép so đều khớp. Hai checksum trùng hoàn toàn vẫn chỉ chọn một thẻ theo quy tắc cũ.

## Đo trên cùng nguồn ảnh được phép

[Chương trình đo](../../src/scripts/disc/measure-crops.mjs) dùng 8 [ảnh thử](../../src/scripts/disc/fixtures/CREDITS.md), 22 ảnh [danh mục](../../src/apps/web/public/assets/catalog/CREDITS.txt) và bản nhỏ đi kèm. Biến thể tạo trong RAM. Cặp được coi là cùng nguồn nếu xuất phát từ cùng tệp gốc. Ba mươi nguồn là cỡ mẫu thực, các biến thể phụ thuộc nhau. Dữ liệu này không thay cho đánh giá của người dùng.

| Ca đối chứng | Cặp | dHash cũ | Thêm so ảnh cắt |
|---|---:|---:|---:|
| Giữa, còn 90% mỗi chiều | 30 | 10 | 30 |
| Giữa, còn 80% | 30 | 2 | 21 |
| Lệch ngang, còn 90% | 30 | 1 | 28 |
| Lệch hai trục, còn 83% | 30 | 1 | 26 |
| Cắt ngẫu nhiên còn 74–96% | 120 | 17 | 76 |
| Thumbnail danh mục | 22 | 22 | 22 |
| Khác nguồn, số ghép nhầm | 41.208 | 0 | 0 |
| Đổi seed, cắt ngẫu nhiên | 120 | 15 | 73 |
| Đổi seed, cắt không đều và đổi độ sáng | 120 | 14 | 56 |
| Đổi seed, khác nguồn, số ghép nhầm | 82.040 | 0 | 3 |

[Đợt chọn ngưỡng](crops/benchmark.json) dùng seed 101331. Chỉ thêm so các phần ảnh với giới hạn màu và ngưỡng 3 bit gây 89 ghép nhầm. Buộc dHash không quá 18 bit giảm còn 0 nhưng chỉ nhận ra 10/30 ca cắt giữa còn 80%. Nới tới 26 bit đạt 26/30, kèm 18 ca ghép nhầm. Chọn 22 bit để thử. [Đổi seed 550311](crops/holdout.json) giữ nguyên ngưỡng, thêm khung bị biến dạng và đổi sáng. Có 3 ghép nhầm nên không dùng phép so này làm lệnh loại bài. Cần dữ liệu mới về các địa danh có đường chân trời tương tự, ảnh ghép, chữ đè và ảnh đổi màu mạnh.

## Xếp thẻ và chi phí

Trong [bài đo](crops/benchmark.json), tạo bốn biến thể mỗi nguồn, mỗi thẻ khác tác giả, điểm giảm dần để cố tình xếp các bản gần trùng cạnh nhau. So bật và tắt trên cùng mã, 40 lượt mỗi cách sau làm nóng, đảo thứ tự chạy. Đếm cặp liền nhau cùng nguồn trên toàn bộ chuỗi, giữ đủ thẻ.

| Số ứng viên | Cặp liền nhau khi tắt → bật | Trung vị ms | p95 ms | Byte JSON tăng ở dữ liệu ứng viên |
|---|---:|---:|---:|---:|
| 48 | 36 → 12 | 0,806 → 0,907 | 1,532 → 1,633 | 3.696 |
| 80 | 60 → 19 | 2,021 → 2,272 | 2,582 → 2,877 | 6.160 |

Đây là thời gian hàm xếp hạng trên máy tính. Chi phí tạo dấu bổ sung trung vị 0,109 ms mỗi ảnh đã giải mã, p95 0,301 ms trên 300 phép đo. Với 100 bài một ảnh tương ứng 6.400 byte chuỗi trước tên trường, năm ảnh mỗi bài tối đa 32.000 byte. Với 1.000 lượt đọc lạnh đúng 48 ứng viên đều có khóa, ước tăng 3.696.000 byte JSON từ kho đến API. Chưa đo gRPC, đĩa hoặc chi phí chỉ mục trên dịch vụ thật. Không thêm truy vấn, lượt ghi tài liệu hoặc lượt suy luận. Trường này không có trong phản hồi gửi cho trình duyệt. Nên miễn lập chỉ mục cropKey như photos trước khi duyệt môi trường khác.

## Kiểm tra quyền và thao tác

- [Kiểm thử hồi quy](../../src/services/api/test/disc-crops.test.ts) tái hiện hai bài Tà Xùa vẫn đứng liền nhau khi có lựa chọn khác. Kiểm đường cũ, tắt cờ, ảnh ít chi tiết, đổi checksum, khóa sai phiên bản và chuyển bìa.
- [Ba tác giả trên emulator](crops/report.json) đăng ảnh gốc Tà Xùa, ảnh cắt và Cầu Đất. Thử cùng ứng viên với thang điểm kiểm soát trong bộ nhớ rồi gọi thật từng trang một thẻ theo chủ đề Thiên nhiên. Trong lần gọi chưa chỉnh điểm, ba bài xuất hiện theo thứ tự 0, 2, 1. Tác giả rút bài 1 sau khi người đọc nhận trang đầu của phiên khác. Cả phiên thứ hai chỉ còn 0 và 2 trong ba bài thử. Kiểm cả trường riêng trong phản hồi. [Mã kiểm](../../src/scripts/disc/crops.mjs).
- [Album năm ảnh](crop-album/report.json) từ lưới [mở ảnh 3](crop-album/third.png) vào [chi tiết](crop-album/story.png), [Back](crop-album/back.png) lệch 0 px. Khóa về ảnh đầu tái sử dụng cả năm khung, không tải byte ảnh hoặc gọi CPU suy luận lại. [Rút quyền](crop-album/revoked.png) loại bản chiếu, xóa bài trả 404 cho ảnh. Edge trên máy tính.
- [Đối soát tệp lỗi](crop-orphans/report.json) không để lộ bài đang chờ xử lý cho chủ bài hay quản trị qua màn hình Khám phá. Dùng lại 2 ảnh hợp lệ. Đọc lại 635.454 byte thay vì toàn bộ 918.440 byte của bài.

## Chạy lại và quay lui

Từ src, theo [hướng dẫn emulator](README.md) chạy riêng từng ca crops, mixed, orphans. Với phần ngoại tuyến dùng các lệnh sau.

```powershell
node scripts/disc/measure-crops.mjs
node scripts/disc/measure-crops.mjs 550311
npm.cmd test --workspace services/api -- disc-crops disc-photos disc-text
```

Đặt TRIPMATE_DISC_CROPS=off rồi khởi động lại bản demo và mở phiên mới để chỉ dùng so dHash trong xếp thẻ. Cờ này không xóa dấu đã lưu hay tắt việc tính dấu khi đọc ảnh mới. Muốn bỏ cả bước tính, quay về a4189dc0 trên bản thử, dùng lại dữ liệu gốc. Phiên bản cũ bỏ qua trường bổ sung. Việc thu hồi và xóa tài khoản vẫn theo [vòng đời dữ liệu](RETENTION.md).
