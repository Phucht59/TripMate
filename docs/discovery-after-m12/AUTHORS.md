# Khi một tác giả chiếm hết kết quả về cùng một nơi

[Chạy bản thử](README.md) · [Kịch bản](../../src/scripts/disc/authors.mjs) · [Kết quả](authors/report.json) · [Ảnh Edge](authors/authors.png) · [Kiểm tra đồng thuận](authors-consent/report.json)

Ngày 25/12/2026, từ 90cf687b trên Tripmate_beta2. Dữ liệu được tạo trên Auth và Firestore emulator. Bản chính thức giữ nguyên M12.

Đây là số đo của bản ecd46367. Xem [đợt thử tiếp theo](GROUPS.md) khi hai hoặc ba tác giả cùng chiếm phần lớn kết quả, gồm thay đổi cách xếp hạng và xử lý sau chặn.

## K11, K13 và K19

Ba tài khoản demo đăng ba bài về vé tàu, đi bộ và chèo kayak ở Hạ Long qua API Cộng đồng. Dời thời gian tạo của từng bài về trước 1, 2 và 3 ngày. Bộ phân tích cho điểm 65, 65 và 67. Khi chưa thêm tải, mỗi ngữ cảnh trả đủ ba bài. Thêm 64 rồi 640 bài mới hơn, cùng tác giả, cùng nơi và điểm 69. Dữ liệu tải dùng bộ phân tích của ứng dụng nhưng tạo trực tiếp bản chiếu và dấu nhận dạng riêng theo ID. Phép đo này cô lập bước lấy ứng viên. Không dùng để kết luận về nhận dạng trùng ảnh, báo cáo phối hợp hay thao túng trong K10. [Trước sửa](authors-before/report.json), cả ba bài biến mất ở cả bốn ngữ cảnh ngay cả khi người đọc chặn tác giả đăng nhiều. Xếp lại trang không thể phục hồi bài chưa được đọc.

Bảng đếm số bài trong bộ ba có trên trang đầu. Hai cỡ tải cho cùng kết quả ở hai cột giữa. Thử hết hạn dùng 64 bài, lùi thời điểm bắt đầu thử 8 ngày. [Trước lần sửa thứ hai](authors-expired-before/report.json), bộ lọc đã loại hết bài quá hạn trước khi nhận ra chúng chặn các vị trí đầu của chỉ mục.

| Màn hình | Trước | Sau | Sau khi chặn | Khi 64 bài hết hạn |
|---|---:|---:|---:|---:|
| Khám phá | 0 | 2 | 3 | 3 |
| Trải nghiệm liên quan | 0 | 2 | 2 | 3 |
| Biển đảo | 0 | 3 | 3 | 3 |
| Hạ Long | 0 | 3 | 3 | 3 |

Không trả bài bị chặn hoặc hết hạn trong các ca này. Thử tải lại cùng phiên, phân trang không lặp ID, ẩn bài, từ chối mã hoàn tác sai với HTTP 409 và khôi phục bằng đúng mã. Khi nguồn chuyển riêng tư, bài biến mất khỏi cả phiên cũ và mới. Trên Edge 390 × 844 px, đã bấm thẻ trong mục Trải nghiệm liên quan và đối chiếu mã bài trên đường dẫn chi tiết. Đây là khung nhìn mô phỏng trên máy tính.

## Quyết định truy vấn

- [Lấy mẫu](../../src/services/api/src/disc/partitions.ts) trên trang đầu theo điểm khi đã lấp đủ giới hạn. Với cấu hình chuẩn, xét 32 mục trang chính, 12 mục cùng nơi chính ở trang liên quan, 48 mục trong chủ đề hoặc địa bàn. Bỏ qua mục thiếu tác giả hay tóm tắt, mục bị hạn chế và lưu ý. Khi còn ít nhất 6 mục và một người chiếm từ hai phần ba, thử thêm một truy vấn cùng phạm vi loại người đó. Xét cả lượt thử đã hết hạn khi đếm chỗ bị chiếm. [Bộ lọc phân phối và kiểm quyền](../../src/services/api/src/disc/feed.ts) vẫn chạy trước khi trả kết quả.
- Trên trang chính, ưu tiên bổ sung chủ đề người đọc còn thiếu. Hai nhánh dùng chung ngân sách một truy vấn thêm, tối đa 8 tài liệu. Hợp nhất theo loại và ID, giữ trần 48 ứng viên nội dung ở cấu hình chuẩn. Bỏ qua bổ sung với tìm kiếm tự do, lưu ý trước khi đi hoặc lỗi nguồn chính. Lỗi truy vấn bổ sung kích hoạt trạng thái dự phòng và xóa mục cache lỗi.
- Mã tác giả chiếm đa số xuất phát từ mẫu chỉ mục. Chỉ dùng nội bộ giữa các tiến trình cục bộ và trong khóa băm cache tối đa 32 mục. Không dùng danh sách chặn, phiên hay lịch sử cá nhân làm khóa cache chung. Không đổi điểm Q, thứ tự ưu tiên quyền hay hợp đồng API.
- Mẫu theo thứ tự mã tác giả có thể nghiêng về người đứng đầu tiếp theo. Hai người cùng chiếm gần nửa danh sách có thể không chạm ngưỡng. Trang Hạ Long vẫn có 15 bài tải cùng tác giả khi chỉ có ít lựa chọn khác. Phép thử chứng minh khả năng lấy thêm ứng viên trong tình huống đã dựng, chưa chứng minh phân phối công bằng hay tăng lượt lưu thật.

## K11 và K19 · Lưu sau khi bật lại cá nhân hóa

[Ca hồi quy](../../src/scripts/disc/feedback.mjs) phát hiện một lượt mở khi tắt học vẫn sinh lịch sử cá nhân nếu người đọc bật lại rồi lưu ở trang chi tiết. [Bản sửa](../../src/services/api/src/disc/feedback.ts) ghi phiên bản hồ sơ khi người đọc mở hợp lệ và đang đồng ý. Lưu ngoài lưới chỉ được dùng để học khi phiên bản còn trùng và người đọc vẫn bật học. Bản ghi cũ không có phiên bản cũng bị bỏ qua. Đổi thiết lập khác làm tăng phiên bản có thể khiến bỏ qua một tín hiệu hợp lệ.

Đã thử mở khi tắt rồi bật lại, mở khi bật rồi tắt và bật lại, cũng như mở mới sau khi bật lại. Chỉ ca cuối tạo tín hiệu cá nhân từ lượt lưu. Lượt lưu thật vẫn được xác nhận cho số liệu tổng hợp. Không chuyển đổi dữ liệu cũ.

## K21 · Số đo trên máy

[Đối chứng trực tiếp](authors/report.json) gồm 176 lượt gọi hàm phục vụ trang, cùng mã phiên giữa hai chế độ cho từng bộ 64 và 640 bài. Mỗi tổ hợp có 3 lượt xóa cache và 8 lượt dùng lại. Bảng dùng bộ 640, số truy vấn, kết quả truy vấn và khóa đọc là cực đại mỗi trang. Thời gian p50 và p95 tính bằng ms. p95 ở cỡ mẫu nhỏ này chính là cực đại. Máy chạy đồng thời một phần kiểm tra mã nguồn, nên không suy ra chênh lệch độ trễ ổn định.

| Màn hình | Lấy thêm | Truy vấn lạnh | Kết quả lạnh | Khóa lạnh | p50 / p95 lạnh | Khóa ấm | p50 / p95 ấm |
|---|---|---:|---:|---:|---:|---:|---:|
| Khám phá | Tắt | 3 | 48 | 31 | 111.04 / 125.38 | 31 | 84.53 / 112.26 |
| Khám phá | Bật | 4 | 52 | 42 | 158.98 / 159.3 | 42 | 95.17 / 108.71 |
| Liên quan | Tắt | 4 | 36 | 17 | 124.04 / 126.13 | 17 | 88.03 / 94.89 |
| Liên quan | Bật | 5 | 40 | 28 | 131.47 / 141.03 | 28 | 90.2 / 96.37 |
| Biển đảo | Tắt | 2 | 48 | 59 | 108.58 / 127.66 | 59 | 83.96 / 95.01 |
| Biển đảo | Bật | 3 | 52 | 74 | 180.89 / 191.12 | 74 | 93.4 / 95.36 |
| Hạ Long | Tắt | 2 | 48 | 65 | 103.35 / 111.63 | 65 | 82.38 / 94.3 |
| Hạ Long | Bật | 3 | 52 | 80 | 134.35 / 148.13 | 80 | 81.59 / 97.09 |

Trong tất cả lượt ấm ở bảng, có 0 truy vấn danh sách. Vẫn đọc khóa để xác nhận quyền và dữ liệu nguồn. Không có lần ghi trong 176 lượt. Với 640 bài và trang chính, nếu lặp đúng chi phí cực đại này cho 1.000 trang lạnh độc lập, phần tăng là 1.000 truy vấn, 4.000 kết quả và 11.000 khóa. Khi cache ấm hoàn toàn, phần tăng chỉ còn 11.000 khóa. Đây là phép nhân số đếm SDK, chưa tính mục chỉ mục quét, làm tròn tính phí hay tỷ lệ cache trúng trong thực tế.

[Hai tiến trình API](authors-parallel/report.json) phục vụ 256 trang, mỗi đợt 8 yêu cầu. Với 640 bài, trung bình 35 khóa và 0,5 truy vấn mỗi trang khi xóa cache trước đợt, 35 khóa và 0 truy vấn khi giữ cache. p95 lần lượt 186,90 và 118,42 ms. Mỗi đợt lạnh chỉ thực hiện một truy vấn loại tác giả, không phát sinh ghi hoặc gọi mô hình trong phép đo. Bộ đo phân biệt điều kiện loại tác giả qua tên trường và toán tử, không ghi giá trị. Đã sửa lỗi cộng đối tượng thống kê con vào tổng số khi tính trung bình và thêm kiểm tra số hữu hạn.

[Tải tuần tự](authors-scale/report.json) dùng kịch bản riêng, không thêm ba bài Hạ Long đối chứng. Mỗi cỡ kho có 12 lượt chủ động xóa cache và 500 lượt để cache tự hết hạn. Có 496/500 lượt không truy vấn danh sách ở từng cỡ. Không phát sinh suy luận lúc đọc, không ghi dữ liệu và hai trang trả 40 ID khác nhau. Các số dưới đây là p95 theo từng cột, byte tính trên JSON trước nén.

| Bài tải | Chế độ | Khóa | Kết quả truy vấn | Byte | ms |
|---|---|---:|---:|---:|---:|
| 64 | Xóa cache | 31 | 49 | 20.573 | 156,29 |
| 640 | Xóa cache | 31 | 49 | 20.570 | 145,70 |
| 64 | Để cache tự hết hạn | 34 | 0 | 20.573 | 111,00 |
| 640 | Để cache tự hết hạn | 31 | 0 | 20.570 | 110,80 |

## Vận hành và giới hạn

Chạy lần lượt các ca `authors`, `feedback`, `parallel`, `scale` và `coverage` theo [hướng dẫn](README.md). [Bốn chỉ mục thử](authors/firestore.indexes.json) chưa áp dụng lên Firebase. Cần đo Query Explain trên hạ tầng được phép trước quyết định dùng thật. Emulator không xác nhận chỉ mục hoặc hóa đơn. Tắt riêng phần lấy thêm bằng `TRIPMATE_DISC_AUTHORS=off`, khởi động lại và mở phiên mới. `TRIPMATE_DISC_PARTITIONS=off` tắt cả phân vùng và truy vấn bổ sung. Tắt DISC theo [quy trình cũ](README.md) để quay về M12. Không cần làm lại bài hay xóa dấu lưu.

Chưa có bài được đánh giá độc lập trong mục tiêu 900 bài. Chưa đo tỷ lệ giữ chân D7/D30, chất lượng xếp hạng trên người dùng thật hay chi phí triển khai. Không tính ba bài mẫu vào tập đánh giá độc lập.
