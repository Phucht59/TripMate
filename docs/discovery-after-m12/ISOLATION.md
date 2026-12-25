# DISC-07 · Tách dữ liệu và chấm mù

Ngày 25/12/2026, từ c2a6a511. Chỉ dùng công cụ trên máy. [Mở bộ chấm và xem số nhãn thiếu theo lớp](LABELS.md). **0/900 bài có nhãn độc lập.** Những số dưới đây đo khả năng phát hiện mẫu lặp và tính đúng của công cụ. Chưa thể kết luận Precision@20, tỷ lệ spam lọt, bìa được người đọc chấp nhận hay hiệu quả cá nhân hóa.

## Chạy từ thư mục src

Dùng Node 24, Edge và môi trường CPU ngoại tuyến của [dự án](README.md). Thay tên thư mục mới đồng nhất giữa các lệnh khi chạy lại. Giữ khóa, ảnh làm việc và phiếu bên ngoài Git.

```powershell
node --experimental-strip-types --test scripts/disc/*.test.mjs
node scripts/disc/check-isolation.mjs original
node scripts/disc/check-isolation.mjs center
node scripts/disc/check-isolation.mjs offset
node scripts/disc/review-demo.mjs disc-review-check
$set = '.local/disc-review-check/set'
node scripts/disc/check-label.mjs $set
node scripts/disc/labels.mjs score "$set/private/key.json" "$set/private/checked.json" "$set/private/comparison/rankings.json"
```

Lệnh cuối chủ ý để trống phiếu nhằm kiểm tra báo cáo thiếu dữ liệu. Thêm tệp phiếu theo [hướng dẫn](LABELS.md) cho một lượt chấm thật đã được phép. Công cụ so sánh không đọc phiếu trước khi xếp hạng.

## Phép thử ảnh

[Chương trình đo](../../src/scripts/disc/check-isolation.mjs) dùng 8 [ảnh đối chứng](../../src/scripts/disc/fixtures/CREDITS.md) và 44 [tệp danh mục](../../src/apps/web/public/assets/catalog/CREDITS.txt) gồm 22 cặp ảnh và bản nhỏ. Có 30 nguồn, 52 tệp. Tạo từng biến thể trong bộ nhớ và thử riêng với tệp gốc, ép qua nhánh gần trùng để tránh trùng RGB giúp nâng kết quả. Cột thời gian cộng các lượt thêm 52 tệp gốc vào chỉ mục, tính cả giải mã. Mỗi phương án chạy một lần, thời gian có thể chịu ảnh hưởng tải máy.

| Phương án | JPEG 480 | WebP 240 | Giữa 90% | Giữa 87% | Lệch ngang 90% | Lệch hai trục 83% | Thời gian |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Chỉ khung đầy đủ](isolation/original.json) | 52 | 52 | 1 | 0 | 0 | 0 | 1.775 ms |
| [Thêm 4 khung giữa](isolation/center.json) | 52 | 52 | 52 | 48 | 2 | 0 | 2.747 ms |
| [Thêm 4 khung lệch](isolation/offset.json) | 52 | 52 | 52 | 48 | 41 | 2 | 3.637 ms |

Mỗi cột ảnh có mẫu số 52. Tỷ lệ phần trăm là phần còn giữ ở mỗi chiều. JPEG chất lượng 80 và WebP chất lượng 55. Ba cách đều nối đúng 22/22 cặp cùng nguồn và không nối cặp nào trong 1.304 cặp khác nguồn ở bộ tệp gốc. Đây là kiểm tra hữu hạn, các tệp có chung nguồn không độc lập thống kê.

Chọn phương án cuối cho đóng gói. Thêm khoảng 1,86 giây trên 52 tệp so với khung đầy đủ, tương ứng khoảng 7 giây trên 100 tệp tổng cộng nếu cùng phân bố. Không gọi mô hình, không ghi dữ liệu lên mạng, không thay đổi chi phí phục vụ trang. Không mở rộng thêm lưới cắt khi chưa có mẫu khác để kiểm tra ghép nhầm. Các ảnh lệch hai trục chỉ đạt 2/52. Cần khai báo cluster cho ảnh cùng nguồn, ảnh cắt mạnh hoặc đổi góc, ảnh ít chi tiết và bài sao chép ngắn.

## Cách tách và các giới hạn

- [Đóng gói](../../src/scripts/disc/pack.mjs) kiểm tra quyền đã khai báo, trạng thái khóa bìa, hướng, kích thước, định dạng và metadata. Hai ảnh trùng kích thước và RGB vào cùng nhóm. Giữ riêng liên kết nhóm và dấu RGB. Bộ chấm chỉ có nội dung duyệt, mã ngẫu nhiên và SHA-256 của các ảnh đã cấp để kiểm tra tính nhất quán. Phải soát danh tính trong nội dung và giấy phép trước khi dùng.
- [Chỉ mục](../../src/scripts/disc/isolation.mjs) dùng lại khung 224 và dHash 64 bit. So khung đầy đủ với khung đầy đủ hoặc bản cắt nhỏ. Năm đoạn bit rời nhau giúp tìm ứng viên có khoảng cách Hamming tối đa 4. Kiểm thêm sai số căn trung bình bình phương RGB trên lưới 8 × 8 tối đa 8. Khung có dưới 5 bit 0 hoặc 1 chỉ dựa vào RGB chính xác. Ngừng khi một chỉ mục vượt 5 triệu so sánh ứng viên để người vận hành rà bộ quá dày.
- Bài có ít nhất 32 từ và 24 cụm bốn từ phân biệt dùng lại [bộ so văn bản](../../src/services/api/src/disc/text.ts). Tìm theo tám mã đầu rồi kiểm tối thiểu 17 mã chung trong 24 mã nhỏ nhất của hợp hai mẫu. Dấu gần trùng chỉ phục vụ chia bộ và đếm thẻ lặp, không suy đoán tác quyền.
- [Chuẩn bị và chấm](../../src/scripts/disc/labels.mjs) nối theo tác giả, cluster, ảnh hoặc bài gần trùng. Nếu nhóm bắc qua mốc ngày thì loại cả nhóm. Khi xếp hạng và tính điểm, kiểm lại mốc, mã, nhóm và tập test từ khóa riêng. Phải giữ khóa gốc ở nơi tin cậy. Không có cơ chế chứng thực người sở hữu phiếu hay phát hiện sửa đồng thời tất cả tệp.
- Từ 900 bài **sinh tự động** theo chín lớp, thêm 30 bản nối bằng văn bản và 30 bài nối tiếp qua tác giả. Cả ba cách đều loại đúng 90/960 bài thuộc 30 nhóm, còn 870 chưa chấm. [Kiểm thử tiếng Việt](../../src/scripts/disc/labels.test.mjs) có bài Đà Lạt thêm một câu ngắn và bài độc lập. [Kiểm thử ảnh](../../src/scripts/disc/pack.test.mjs) có cặp Tà Xùa đổi định dạng, nén lại hoặc cắt giữa và đối chứng Huế.

## Đối chiếu xếp hạng và phiếu

[Chạy lại SigLIP2 trên CPU](isolation/demo-report.json) với 25 bài và 29 tệp. Đọc 4.874.910 byte cho 34 lượt ảnh, bỏ qua 1 bài quảng cáo trước suy luận. So với [đợt trước](labels/demo-report.json), cùng thứ tự bài và bìa trên cả năm phương án. M12 có 20 thẻ, A có 12, B có 18, B bỏ caption có 18 và B bỏ ảnh có 9. Kết quả score chạy riêng giống báo cáo nội bộ, 25 bài chưa chấm, không có cặp đủ phiếu.

[Kiểm tra Edge](isolation/report.json) trên [màn hình hẹp](isolation/mobile.png) và [màn hình rộng](isolation/wide.png) xuất và nạp lại phiếu thử, chặn ảnh tráo cùng tên, phiếu sai điểm và cảnh báo khi bỏ thay đổi. Edge duyệt đủ 35 lượt ảnh của 25 bài trong bộ đóng gói, kể cả bài quảng cáo. Không xuất phiếu từ lượt này. [Mã kiểm thử](../../src/scripts/disc/check-label.mjs).

Đã tái hiện và sửa việc tính đủ nhãn khi độ chắc chắn còn bỏ trống, đếm cửa sổ lặp như mẫu mới và bỏ qua trùng bìa hoặc nội dung khác mã. Kết quả ghi lý do còn treo, số phiếu phân xử, số bài có chênh lệch điểm lớn, số lượt lặp và số cửa sổ giao nhau. Khoảng Wilson chỉ mang tính mô tả. Phiếu thử, lượt mở ảnh và số kiểm thử đạt không bổ sung nhãn độc lập.

Muốn quay lại bộ cũ, dùng nguyên thư mục đã đóng gói cùng phiên bản công cụ tương ứng. Không trộn mã ẩn danh hoặc so điểm qua hai bộ có danh sách loại khác nhau. Không có thay đổi dữ liệu web, API hay Rules cần phục hồi trong đợt này.
