# K18 · Xét ảnh đại diện trong 105 vị trí

Từ thư mục src có mô hình CPU cục bộ theo [hướng dẫn](README.md), chạy lần lượt

```powershell
node --experimental-strip-types --test scripts/disc/frames.test.mjs
node --experimental-strip-types scripts/disc/measure-album.mjs
```

Dùng ca `oversized` của [bản thử](README.md) để kiểm bản ghi sai cấu trúc trên emulator. [Phép đo](long-album/measure.json) và [đối chứng qua API](long-album/report.json) ngày 25/12/2026.

## Giới hạn và quyết định

Bài công khai cho tối đa năm mã ảnh khác nhau. [Bộ kiểm nguồn](../../src/services/api/src/disc/outbox.ts) nay kiểm số lượng, cấu trúc và mã lặp trước khi xếp hàng, phân tích, đọc để đề xuất và đối soát. Bài riêng tư, nhóm kín và album chuyến đi tiếp tục nằm ngoài nguồn đề xuất công khai. Không tăng giới hạn hợp đồng.

Trước sửa, nguồn công khai có 105 mã ảnh vẫn qua bước kiểm ban đầu. [Thử lại](../../src/scripts/disc/oversized.mjs) đặt bản ghi sai vào giữa lúc giao việc và lúc xử lý. Thẻ biến mất ở phiên đã xem lẫn phiên mới. Worker hủy tác vụ và dữ liệu suy ra, giữ bản gốc. Đo riêng lần nhận và dọn việc có bốn khóa đọc, không có truy vấn danh sách, ba thao tác ghi. Khôi phục đúng ba ảnh ban đầu và chạy lại thì thẻ hiện trở lại. Các mã thừa chỉ là dữ liệu sinh trong emulator.

Chỉ [công cụ đánh giá ngoại tuyến](../../src/scripts/disc/benchmark.mjs) nhận tập dài đến 105 ảnh có quyền. Với tối đa năm ảnh vẫn giữ mọi vị trí. Với tập dài, [bộ chọn](../../src/scripts/disc/frames.mjs) lấy ảnh đầu tiên, sau đó tìm đại diện chưa có gần cuối, giữa, một phần tư và ba phần tư. Sắp trả theo thứ tự gốc. Tận dụng nhóm ảnh đã tạo lúc [kiểm trùng](ISOLATION.md), không quét lại tệp khi chọn. Nếu thiếu nhóm thì dùng khóa điểm ảnh hoặc mã kiểm tra tệp. Giữ cùng mẫu cho các chế độ A và B. Lượt thứ sáu chỉ nằm trong [phép thử](../../src/scripts/disc/measure-album.mjs).

## Mức bỏ sót ở cuối

Đặt một ảnh mục tiêu lần lượt vào từng vị trí từ 85 đến 105 trên nền lặp tuần hoàn. Đếm số lần **không lấy được** vị trí ấy trong 21 lần. Lượt thứ sáu so hai cách, chọn khung cách xa nhất các khung đã xét, hoặc ưu tiên nhóm chỉ xuất hiện một lần rồi xét khoảng cách. Không đưa danh tính ảnh mục tiêu cho thuật toán.

| Nhóm nền | 5 cách đều | Tối đa 5 đại diện | Thêm theo khoảng cách | Ưu tiên nhóm đơn |
|---|---:|---:|---:|---:|
| 4 | 20 | 0 | 0 | 0 |
| 5 | 20 | 20 | 0 | 0 |
| 8 | 20 | 19 | 19 | 0 |
| 8 kèm 6 ảnh đơn gây nhiễu | 20 | 19 | 19 | 17 |
| Mọi ảnh khác nhau | 20 | 20 | 19 | 19 |

Kiểm thêm bằng 9 tổ hợp, mỗi tổ hợp 1.000 lần với hạt giống 938171, tám nhóm nền và vị trí ngẫu nhiên trên toàn album. Khi có ba ảnh đơn gây nhiễu và mục tiêu chỉ xuất hiện một lần, ưu tiên nhóm đơn bỏ sót 669 lần so với 897 theo khoảng cách. Khi mục tiêu xuất hiện bốn lần, cách này bỏ sót 764 lần so với 682 theo khoảng cách. Số lần xuất hiện ít không đủ để suy ra giá trị du lịch. Chưa đưa lượt thứ sáu vào bộ so sánh chính. Các con số trên đo khả năng đưa ảnh vào mẫu, chưa đo người dùng có thích bìa hay không.

## Chạy SigLIP 2 thật trên CPU

Dùng [năm chân dung tổng hợp](../../src/scripts/disc/fixtures/CREDITS.md) lặp và một [ảnh Bãi Sao](../../src/apps/web/public/assets/catalog/CREDITS.txt) tại vị trí 92. Sáu tệp riêng biệt tạo 105 vị trí logic. Chuẩn bị nhóm đọc và chuẩn hóa sáu tệp một lần, 279.680 byte sau chuẩn hóa, 517 ms. Không có 105 ảnh độc lập. Không dùng tập này để suy ra chi phí nhập 105 tệp riêng.

| Lượt | Byte đầu vào mới cho bộ phân tích | Ảnh suy luận | Ảnh tái dùng | Bìa nếu được đổi |
|---|---:|---:|---:|---:|
| 1, 27, 53, 79, 105 | 189.608 | 5 | 0 | 1 |
| Bổ sung 92 | 90.072 | 1 | 5 | 92 |
| Xử lý lại | 0 | 0 | 6 | 92 |

Năm khung đầu chỉ có chân dung. Phép thử mở rộng một lần vì chưa có khung đạt đồng thời độ liên quan du lịch từ 0,62, độ tin cậy từ 0,25 và điểm thương mại dưới 0,5. Bìa khóa giữ vị trí 1 suốt ba lượt. Chưa chọn được bìa tốt nhất toàn album. [Chi phí và giới hạn ngoại suy](COST.md).

Khi quay lui bản đánh giá, dùng lại cách lấy mẫu đều của mốc bdde032b với cùng gói được phép. Giữ kiểm tra quyền và giới hạn số tệp công khai. Không cần đổi chỉ mục hoặc di chuyển dữ liệu.
