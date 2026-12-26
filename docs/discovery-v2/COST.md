# Tải và chi phí DISC-2

## Trình duyệt

Edge 159.0.4402.78 trên máy này, cùng chín nơi, cùng bài thử ba ảnh, chế độ B cục bộ. Mỗi dòng gồm 10 lần trước và 10 lần sau. Lạnh xóa cache trình duyệt và kho ứng viên trong tiến trình, nóng tải lại ngay sau lượt lạnh. Đếm tài nguyên tới 850 ms sau khi thấy thẻ đầu. Thời gian lưới tính từ lệnh điều hướng đến khi thấy thẻ, API là yêu cầu khám phá đầu tiên, ảnh đầu là mốc hoàn thành ảnh đầu ghi được. Số dưới đây là trung vị. [Khoảng đo, mẫu, tỷ lệ ảnh, thời gian và dịch bố cục](performance.json) tính từ [trước](before/bench.json) và [sau](after/bench.json). Không suy p95 từ n=10.

| Khung | Cache | Byte trước → sau | Lưới ms | API ms | Ảnh đầu ms | Mở chi tiết ms |
|---|---|---:|---:|---:|---:|---:|
| 390 | Lạnh | 1.506.910 → 1.570.890 | 1.088 → 1.118,5 | 132 → 142 | 856 → 921,5 | 109 → 117,5 |
| 390 | Nóng | 88.469 → 67.087 | 536 → 531,5 | 106 → 94 | 446,5 → 438,5 | 86 → 109 |
| 1440 | Lạnh | 2.043.173 → 2.092.797,5 | 653,5 → 657,5 | 108 → 119,5 | 626,5 → 643 | 123 → 111,5 |
| 1440 | Nóng | 90.458 → 70.224,5 | 535,5 → 522,5 | 98 → 88 | 428 → 413,5 | 72 → 95,5 |

- Đạt mục tiêu byte nóng trong phép thử này, giảm 24,17% và 22,37%. Mọi lượt đều có bài mẫu. Lưới chậm thêm tối đa 2,8% ở trung vị. Byte lạnh tăng 4,25% và 2,43%. Mở chi tiết khi nóng tăng 23–23,5 ms. Đích mở là liên kết địa điểm đầu tiên, có thể khác nội dung theo bố cục. Phải đo thêm trên mạng chậm trước khi phát hành.
- [Lần thử giữ ảnh lớn](after/full-tile.json) cho thấy riêng ảnh bài vẫn tải lại khoảng 60 kB. Bản chọn tạo WebP 360 × 480 tối đa, chất lượng 74 cho ô gợi ý, giữ ảnh nguồn và chế độ mở chi tiết. Hai kích thước truyền khoảng 30,6 và 30,9 kB ảnh khi nóng. Ảnh danh mục tĩnh dùng biến thể sẵn. Bài công khai dùng biến thể phát sinh khi cần, gắn với tệp đã kiểm và hạn của bộ nhớ tạm, không chia sẻ quyết định quyền. Ảnh ít xem tránh chi phí tạo trước, đổi lại lượt đầu phải xử lý. Chưa có số đo lưu trữ để định giá tạo sẵn toàn kho.
- Bộ đo SDK khi duyệt web bao gồm hoạt động nền và có thể chồng yêu cầu chi tiết từ lượt trước. Có một lượt nền ghi ở đường chuẩn 1440 lạnh. Sau nâng cấp không thấy ghi ở 40 cửa sổ đo. Xem bộ đo hàm phục vụ riêng để tách chi phí máy chủ. Không tính các khóa thiếu là miễn phí hay coi khóa SDK là số lượt bị tính tiền.

## Giới hạn và mô phỏng

| Trang trong 30 ngày | Ảnh mới | Trần B trước tái dùng | 60 kB × 10 ảnh | 40 kB × 10 ảnh |
|---:|---:|---:|---:|---:|
| 9.000 | 1.200 | 1.200 | 5,4 GB | 3,6 GB |
| 120.000 | 15.000 | 7.200 | 72 GB | 48 GB |
| 1.500.000 | 150.000 | 7.200 | 900 GB | 600 GB |

Mỗi ngày tối đa 240 lượt ảnh. Tỷ lệ tối đa khi nhu cầu đều và chưa tái dùng là 100%, 48%, 4,8%. Ngưỡng 70% cảnh báo, 90% giảm tải, 100% ngừng suy luận. Khi bật phân bổ, một tác giả có tối đa 10% làm tròn lên của trần trong ngày. Mã phân bổ thay theo ngày UTC. Tranh suất cuối bằng giao dịch. Hết suất vẫn giữ kiểm quyền và phương án A. [Bằng chứng](budget/report.json) gồm áp trần kể cả khi yêu cầu cấu hình 2.000, cạnh tranh, sang ngày mới, quét chọn lọc, sửa chữ và nhận lại tác vụ. Hạn mức tính theo phần đã giữ trước, có thể cao hơn lượt suy luận thực vì ảnh gần trùng hoặc lỗi. Không hoàn lại phần không chắc chắn sau lỗi máy để tránh vượt trần.

A không suy luận ngữ nghĩa. B giải mã và phân tích trong tác vụ nền. Chọn lọc bỏ qua phân tích ngữ nghĩa cho một số bài một ảnh đã đủ bằng chứng, vẫn kiểm thông số ảnh. C chỉ mô phỏng. Mọi giới hạn tiền và số cuộc gọi thương mại thực tế bằng 0. Không có cơ sở kết luận toàn bộ hạ tầng miễn phí.

Từ `src`, chạy `node scripts/disc/costs.mjs`, `node --test scripts/disc/costs.test.mjs` và `node scripts/disc/report-v2.mjs`. [Cấu hình](../../src/scripts/disc/costs.json) để trống đơn giá. [Phép tính](../../src/scripts/disc/costs.mjs) giữ quá tải cũ sáu ảnh/bài để đối chiếu, trần lấy năm ảnh. Xem nhóm tăng trưởng trong [kịch bản](performance.json) cho mất cache, tải gấp đôi, bình luận, thu hồi, nhập lại, thử lại và đột biến. Các hệ số chuyển đổi, byte, tái dùng, số thẻ nhìn thấy trong kịch bản là giả định. Tính theo 1.000 trang, 1.000 thẻ, 1.000 ảnh và phiên hữu ích khi có mẫu số. Giá USD, VND, công duyệt, số mục chỉ mục quét, chi phí log, giữ dữ liệu, mô hình vận hành thật và D7/D30 chưa đo. Chỉ đổi tiền khi được cung cấp tỷ giá.

## Tải phía máy chủ

[Đường chuẩn](before/scale.json) và [sau nâng cấp](after/scale.json) dùng kho bài chữ tạo tải tập trung vào một tác giả. Đo trực tiếp hàm phục vụ, 20 mục mỗi lần. 1.024 lượt mỗi bản. Giá trị tính bằng ms. Mỗi cỡ chỉ có 12 lượt lạnh nên không kết luận p95 lạnh.

| Kho | Lượt | Trung vị trước → sau | p95 trước → sau | Khóa trung vị | Trúng cache sau |
|---|---:|---:|---:|---:|---:|
| 64 lạnh | 12 | 122,2 → 127,3 | — | 31 → 20 | 0 |
| 64 nóng | 500 | 94,8 → 97,0 | 111,4 → 111,5 | 31 → 20 | 496 |
| 640 lạnh | 12 | 131,4 → 139,6 | — | 31 → 20 | 0 |
| 640 nóng | 500 | 95,1 → 96,6 | 111,0 → 111,7 | 31 → 20 | 496 |

Không có ghi đồng bộ trong phép đo. Bài mẫu vẫn có mặt 1.024/1.024. Bớt 35,5% khóa trực tiếp chủ yếu vì trang sau có nhiều thẻ biên tập tại chỗ hơn, hạn chế lặp một tác giả. Đây là thay đổi thành phần trang, chưa chứng minh giảm 35,5% chi phí cho cùng danh sách bài cộng đồng. Hai bộ đều kiểm tra ẩn và thu hồi rồi đọc lại bằng con trỏ. Mã kiểm mới lấy đúng trang đã hiển thị bài, kể cả khi hai bài cùng tác giả nằm ở hai trang khác nhau.

## Chi phí ảnh và quyền đọc

[Kiểm tra qua API](checks/measure-b.json) có 41 lượt ghi trong bước nhập mẫu, 0 lần suy luận khi đọc. Ảnh thuyền 234.086 byte cho bản ô 26.950 byte. Sau chuyển bài thành riêng tư, gọi lại đúng đường dẫn ảnh ô nhận 404. [Mã kiểm](../../src/scripts/disc/measure.mjs) giữ xác nhận này. Việc thu hồi ngăn lượt tải tiếp. Không thể xóa ảnh người đọc đã lưu ra ngoài.

[Đo riêng bộ mã hóa](checks/tiles.json) bằng `node scripts/disc/tiles-v2.mjs` từ src. Cùng ảnh WebP trong danh mục, cùng Sharp và thông số với đường phục vụ. Một lượt làm nóng rồi 12 lần tạo lại mỗi cặp, tính CPU của tiến trình Node chia cho 12. Không gồm tải, kiểm quyền, lưu hay chờ mạng. Nhiễu do làm tròn thời gian CPU và ứng dụng khác trên máy. Không suy rộng từ ba ảnh.

| Mẫu | 480 px, byte → 360 px, byte | CPU trung bình, ms trước → sau |
|---|---:|---:|
| Thuyền | 57.360 → 26.950 | 36,50 → 44,25 |
| Vách đá | 67.878 → 31.386 | 79,42 → 57,25 |
| Vịnh | 10.572 → 4.130 | 28,58 → 18,25 |

[So trên màn hình mật độ 2×](checks/tiles-2x.png) đặt bản 480 bên trái, 360 bên phải ở cùng 172 × 222 CSS px. Nhận được chủ thể cả ba cặp. Dây tàu và mặt nước ở bản nhỏ mềm hơn. Giới hạn ô nhỏ cho lưới, giữ độ phân giải cao khi mở. Dùng lại trong cùng ô nhớ gắn với nội dung và quyền đã kiểm giúp tránh mã hóa lại. Khi hết chỗ mã hóa hoặc mức giảm không đủ, có thể phục vụ ảnh đã kiểm lớn hơn. Lưu trước cho mọi tệp sẽ tạo thêm dung lượng, thao tác dọn dẹp và công đồng bộ cả cho tệp chưa từng hiển thị.

## Đo chi phí nhiều tác giả và phản hồi

[Trên 54 bài từ 15 tác giả mô phỏng](checks/d2-operations.json), chạy 12 lượt lạnh và 60 lượt nóng với 20 thẻ mỗi trang. Trung vị mỗi trang có 8 bài của 8 tác giả. Lượt lạnh mất 116,61 ms, 3 truy vấn, 48 kết quả. Lượt nóng mất 86,87 ms, p95 97,44 ms, 60/60 trúng cache và không phải truy vấn lại tập ứng viên. Cả hai vẫn cần trung vị 60 khóa đọc trực tiếp, gồm 28 khóa không tồn tại. Không có ghi khi xếp trang hoặc gọi nhận dạng ảnh. Chênh lệch so với 20 khóa ở ca thiên lệch cho thấy giá của việc hiển thị nhiều tác giả và kiểm quyền của họ. Kho nhiều tác giả chỉ đo ở bản mới.

| Giai đoạn | Số thao tác ghi quan sát |
|---|---:|
| Bật ưu tiên, đọc trang | 1, 0 |
| Gộp đã thấy và mở vào một lô, gửi lại | 2, 0 |
| Lưu bài, tổng hợp nền | 3, 4 |
| Bỏ lưu, tổng hợp lại | 3, 2 |
| Tắt và xóa phản hồi, gói đến muộn, gói mới trong lúc tắt | 3, 0, 0 |
| Dọn sau khi cho phép lại và để dữ liệu mới hết hạn | 1 |

Một bản ghi thử tương đương 569 byte khi xuất JSON. Không lưu nội dung bản ghi vào chứng cứ. Số ghi gồm cả xóa, đo bằng [bộ đếm SDK](../../src/scripts/m6-meter.mjs). Không đo dung lượng đĩa, chỉ mục hoặc hệ thống log vận hành. Trường hợp kiểm chứng công thức từ 1/1 phiên có ích về 0/1 khi bỏ lưu. Thời gian 254 ms từ lượt thấy được ghi nhận đến thao tác đầu là của kịch bản tự động. Không thể suy ra tỷ lệ hoặc tốc độ của người dùng thật.

### Dọn dữ liệu và quản trị

[Thử tác vụ bị ngắt](checks/retention.json) trên 47 tài khoản mô phỏng cùng bản ghi hỗn hợp, dữ liệu mới và một hồ sơ cần sửa hạn. Lượt đầu ngắt sau 20 bản ghi hết hạn. Lượt tiếp xử lý 28 bản ghi và 48 hồ sơ trong ba lô, 76 ghi. Xử lý lại không ghi, không báo còn lô tiếp, không ảnh hưởng 21 mục khác loại. Đã sửa lỗi lấy số hồ sơ cộng dồn của nhiều lô làm số lượng lô cuối.

[Xem trước cấu hình](checks/policy.json) đọc 25 khóa trực tiếp gồm 10 khóa không có, 4 truy vấn với 49 kết quả. Không ghi và không chạy mô hình. Đó là lượt so sánh cụ thể, chưa tính người kiểm duyệt, thay chính sách hoặc điều tra khiếu nại. Khi đổi quy mô hoặc thay quyền cần đo lại.

## Hai tiến trình, tám yêu cầu đồng thời

[256 trang](checks/parallel.json) gồm mỗi nhóm 8 đợt × 2 tiến trình × 4 yêu cầu, trang 20 thẻ. Làm lạnh giữa các đợt bằng cách vô hiệu bộ nhớ dùng chung, không xóa riêng trước từng yêu cầu trong một đợt. Thống kê từng yêu cầu, các mẫu trong cùng đợt phụ thuộc nhau. Dùng một tài khoản trung tính riêng cho phần tải. Tài khoản đo phản hồi trước đó đã hình thành sở thích, có thể kích hoạt đọc bù chủ đề thay vì đọc bù tác giả. Đã giữ tài khoản đó để kiểm lại đúng biên nhận sau đợt tải.

| Kho | Cache | Số trang | p50 ms | p95 ms | Truy vấn/trang | Kết quả/trang |
|---|---|---:|---:|---:|---:|---:|
| 64 | Lạnh | 64 | 158,75 | 175,97 | 0,5 | 6,125 |
| 64 | Nóng | 64 | 115,43 | 123,66 | 0 | 0 |
| 640 | Lạnh | 64 | 130,19 | 149,55 | 0,5 | 6,125 |
| 640 | Nóng | 64 | 104,91 | 119,12 | 0 | 0 |

Cả bốn nhóm dùng 21 khóa/trang, gồm 9 khóa không có. Không có ghi đồng bộ hay suy luận trên đường đọc. Cả 8 đợt nóng mỗi cỡ không truy vấn lại tập ứng viên. Kiểm hai tiến trình cùng nhận một tác vụ, chỉ một lần nhận dạng. Con trỏ khác người và khác bộ lọc bị từ chối. Không xuất hiện lại bài vừa rút trên trang sau. Chỉ tính một lần thấy khi gửi trùng, lưu một lần và bỏ lưu về 0. Sau tải, biên nhận đã cấp trước đó còn được đối chiếu chính xác.
