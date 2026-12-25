# Tìm bài theo địa điểm và sở thích trong kho lớn

[Ca kiểm thử](../../src/scripts/disc/coverage.mjs) · [Cách chạy trên máy](README.md) · [Thuật toán lấy ứng viên](../../src/services/api/src/disc/partitions.ts) · [Kiểm quyền và trả thẻ](../../src/services/api/src/disc/feed.ts)

## Ca bị bỏ sót

Trên emulator, tác giả đăng một bài ăn sáng với cao lầu ở Hội An và một lưu ý lối vào hẹp. Người duyệt thử xác nhận lưu ý có hạn. Người đọc chọn Ẩm thực, tài khoản đối chứng tắt cá nhân hóa. Đặt ngày tạo hai bài lùi một ngày trong dữ liệu thử. Tạo thêm 64 rồi 640 bài mới hơn ở Hạ Long, có điểm 69 theo cùng bộ phân tích. Điểm bài ăn sáng là 65. Điểm lưu ý là 55. Số 0 trong báo cáo nghĩa là thiếu trên trang đầu.

Trước sửa, hệ thống đọc 32 mục theo điểm và 16 mục theo độ mới rồi mới lọc. Một bài từng đứng đầu tại trang chi tiết có thể mất khỏi toàn bộ danh sách ứng viên. [Lượt tái hiện trước thay đổi](coverage-before/report.json) trả đủ 5 trường hợp trong kho nhỏ và bỏ sót cả 5 ở mỗi mức tải. [Ảnh lưu ý](coverage/notice.png) · [Ảnh thẻ liên quan](coverage/related.png). Hai ảnh từ Edge với kích thước mô phỏng 390 × 844 px. Nội dung và thời hạn là dữ liệu thử.

## Quyết định lấy dữ liệu

| Ngữ cảnh | Nguồn và trần tài liệu nội dung mặc định |
|---|---|
| Lưu ý trước khi đi | Tối đa 12 lưu ý theo đúng mã nơi chính, loại thông tin, quyết định xác nhận và hạn còn hiệu lực. Không cần thống kê nơi. Lúc trả vẫn kiểm hạn nguồn và hạn xác nhận. |
| Trải nghiệm liên quan | Tối đa 12 kết quả cùng nơi chính, 12 cùng điểm đến, 12 cùng chủ đề của nơi nếu có. Khử trùng theo loại và ID. Lý do ghi riêng từng quan hệ, không suy ra khoảng cách. |
| Địa bàn hoặc chủ đề trong API Khám phá | Tối đa 48 theo điểm trong phạm vi. Khi có cả hai, lấy theo địa bàn trước rồi áp dụng cả hai điều kiện. Tính cả địa bàn phụ trong trường areas. |
| Trang chính | Giữ 32 theo điểm và 16 theo độ mới. Nếu lượt lấy theo điểm đã đầy, có thể tìm thêm tối đa 8 mục thuộc một chủ đề còn thiếu. Sau gộp chỉ giữ tối đa 48 ứng viên từ bài và cẩm nang, cộng danh mục biên tập hiện có. |

Đây là số tài liệu truy vấn tối đa trước khi loại trùng, kiểm quyền và tính đến bộ đệm. Cấu hình pool nhỏ hơn sẽ hạ giới hạn các đường lấy thêm. Chỉ lấy bổ sung khi người đọc đã cho phép, không có truy vấn và nguồn chính hoạt động. Xét các chủ đề có dưới hai ứng viên trong mẫu chung sau loại chủ đề ẩn, bài đã gạt và lưu ý. Loại chủ đề muốn xem ít hơn. Ưu tiên chủ đề chọn trực tiếp hoặc tín hiệu mở hay lưu có trọng số sau suy giảm lớn hơn 0,25. Chọn một chủ đề mạnh nhất, dùng mã phiên phá hòa. Không thêm điểm thủ công cho ID nào. Bộ xếp hạng và mức xét duyệt giữ nguyên.

Hồ sơ và chuỗi tìm kiếm không làm khóa bộ đệm. Dùng tối đa 32 khóa theo cấu hình và một phân vùng công khai lấy từ danh mục hữu hạn. Cùng chủ đề có thể phục vụ nhiều người. Tiến trình điều phối chỉ nhận cấu hình cùng loại và khóa phân vùng cho yêu cầu lấy ứng viên. Không ghi chủ đề này vào nhật ký theo tài khoản. Mỗi trang vẫn đọc lại nguồn hợp lệ trong giao dịch. Không dùng chung kết quả kiểm quyền, lý do cá nhân hay URL. Thời hạn mặc định 10 giây, rút ngắn khi mốc duyệt, nguồn hoặc phân phối thử sắp hết. Tín hiệu địa điểm có trần 32, dùng chung giữa các phân vùng theo hạn ban đầu. Không kéo dài hạn do mở thêm bộ lọc.

## Phạm vi tích hợp và quay lui

Trang chính cá nhân hóa, nút **Lưu ý trước khi đi** và **Trải nghiệm liên quan** ở chi tiết dùng đường này trên bản DISC. Các trường hợp lọc chủ đề và địa bàn trong phép đo gọi trực tiếp API Khám phá. Tìm kiếm có từ khóa, bản đồ và bộ lọc kế thừa trên giao diện M12 vẫn dùng các đường đọc riêng.

Đặt `TRIPMATE_DISC_PARTITIONS=off` trên máy thử để quay về tập ứng viên chung, giữ kiểm tra quyền và hạn. Cờ nằm trong phạm vi phiên nên con trỏ cũ không dùng chéo hai chế độ. Có thể tắt toàn bộ DISC theo [hướng dẫn quay lui](RETENTION.md). Không thay đổi tài liệu nguồn, quy tắc hay cấu hình hạ tầng đã phát hành.

[Bốn chỉ mục ghép đề xuất](coverage/firestore.indexes.json) chỉ là phần bổ sung để đối chiếu, không dùng thay cấu hình hiện tại. Tái sử dụng trường sẵn có. Không viết lại dữ liệu cho từng chủ đề. Trước khi xét môi trường ngoài máy cần kiểm truy vấn, số mục chỉ mục quét, chi phí lập chỉ mục, thông lượng và thời gian phản hồi thực tế. Khi thiếu chỉ mục, đường truy vấn lỗi bỏ nguồn đó và trả cờ fallback, không quét toàn kho. Chưa xác minh bằng Query Explain trên dịch vụ thật.

Để tái hiện, chạy tuần tự các ca `coverage`, `parallel`, `scale` theo README. Thư mục minh chứng tách theo lần chạy. Đặt lại dữ liệu bằng vòng đời emulator. Quyết định của người duyệt thử trong ca coverage chỉ có hiệu lực năm phút.

## Kết quả trên máy ngày 25/12/2026

[Báo cáo coverage](coverage/report.json) kiểm năm vị trí bằng API Hono cùng tài khoản giả lập. Vị trí tính từ 1, chỉ xét trang đầu. Với 64 và 640 bài nền, cả hai mức trả cùng các vị trí như kho nhỏ.

| Mục | Tắt phân vùng, 640 bài | Bật phân vùng, 640 bài |
|---|---:|---:|
| Lưu ý trước khi đi | thiếu | 1 |
| Trải nghiệm liên quan | thiếu | 1 |
| Chủ đề Ẩm thực | thiếu | 3 |
| Địa bàn Hội An | thiếu | 3 |
| Trang của người chọn Ẩm thực | thiếu | 4 |

Đây là **hai bài đích trong năm ngữ cảnh**, không phải năm đánh giá độc lập. Kiểm tắt cá nhân hóa, giải thích khi có sở thích, giữ đúng địa bàn phụ trong bài nhiều chặng, ẩn bài trên phiên cũ sau khi đổi quyền, bỏ lưu ý hết hạn kể cả thứ tự đã lưu, mở chính xác bài nguồn qua Edge. Bộ dữ liệu sinh nền rất đồng nhất. Không kết luận về tỷ lệ hấp dẫn, Precision@20, tác giả thật hoặc tần suất lỗi trong vận hành.

### Đối chứng chi phí

Gọi trực tiếp hàm serve trong cùng tiến trình với đúng tài khoản dùng ở ca Hono, mã phiên mới mỗi lượt và chung bộ tham số giữa hai chế độ. Có 2 quy mô × 5 ngữ cảnh × 2 chế độ × (3 lạnh + 8 nóng) = 220 lượt. Mỗi lượt lạnh xóa bộ đệm ứng viên. Số trong ngoặc dưới đây là p95, với mẫu nhỏ cũng là giá trị lớn nhất. Các cột SDK lấy mức lớn nhất theo từng đại lượng ở lượt lạnh. Không cộng lệnh ghi khi dựng fixture hoặc khi thao tác chủ đích. Không có ghi trong hàm phục vụ. Đây là thời gian trên emulator, không gồm vận chuyển HTTP, Auth và dựng giao diện.

| 640 bài, tắt → bật | Truy vấn | Tài liệu truy vấn | Khóa trực tiếp | p50 (p95) lạnh, ms | p50 (p95) nóng, ms |
|---|---:|---:|---:|---:|---:|
| Lưu ý | 3 → 1 | 48 → 1 | 4 → 11 | 68,51 (71,93) → 100,98 (111,54) | 59,01 (61,74) → 90,67 (95,56) |
| Liên quan | 3 → 4 | 48 → 9 | 10 → 11 | 111 (111,06) → 114,15 (126,49) | 81,94 (94,61) → 90,58 (95,62) |
| Chủ đề | 3 → 2 | 48 → 1 | 4 → 11 | 78,18 (79,54) → 109,46 (109,59) | 62,53 (64,84) → 76,20 (95,98) |
| Địa bàn | 3 → 2 | 48 → 3 | 10 → 13 | 78,65 (110,94) → 110,62 (112,12) | 93,68 (95,87) → 94,13 (96,23) |
| Cá nhân hóa | 3 → 4 | 48 → 49 | 31 → 31 | 95,32 (125,36) → 139,27 (142,39) | 93,37 (107,79) → 107,86 (110,79) |

Khi bật, bốn ngữ cảnh cụ thể trả ít tài liệu hơn. Với trang chính thiếu chủ đề Ẩm thực, thêm một truy vấn lấy một kết quả và thời gian trung vị tăng 43,95 ms lúc lạnh. Trên cả hai quy mô, lượt nóng không truy vấn danh sách, vẫn đọc khóa để kiểm quyền và phiên bản. Có tối đa 34 khóa trong mẫu nóng đã cá nhân hóa. Trường hợp tắt thường thiếu cả bài cần tìm, dẫn đến ít lần kiểm tra dữ liệu sống hơn. Không coi hai kết quả trả về là tương đương về giá trị hoặc dùng chênh lệch SDK làm chênh lệch hóa đơn. Giữ tính năng trong bản thử, chỉ tìm bù khi thiếu. Chưa đủ căn cứ bật ngoài máy.

### Kiểm tải tuần tự

Đã sửa [mã người đọc](../../src/scripts/disc/measure.mjs) từ beta2-demo-ux1 sang beta2-demo-owner theo [trình tạo tài khoản](../../src/scripts/seed-beta2-demo.mjs). Sai lệch trước ảnh hưởng phép gọi trực tiếp, không ảnh hưởng lượt đăng nhập Edge. [Lần đo lại](coverage-scale/report.json) dùng người đọc không chọn sở thích. Chạy trước tối ưu chia sẻ thống kê giữa nhiều phân vùng. Không đổi phân vùng trong bài đo này. Cùng bộ kiểm 40 thẻ qua hai trang, không lặp, giữ thứ tự, kiểm ẩn và thu hồi. Không suy luận ảnh theo lượt đọc.

| Bài | Tình huống | Lượt | p50 / p95 ms | Khóa p95 | Byte JSON p95 | Lượt không truy vấn danh sách |
|---|---|---:|---:|---:|---:|---:|
| 64 | Lạnh | 12 | 111,74 / 143,81 | 31 | 20.573 | 0 |
| 64 | Lặp | 500 | 97,31 / 111,70 | 34 | 20.573 | 496 |
| 640 | Lạnh | 12 | 120,51 / 144,13 | 31 | 20.570 | 0 |
| 640 | Lặp | 500 | 95,64 / 111,32 | 31 | 20.570 | 496 |

Cả hai mức đều truy vấn 48 tài liệu ở p95 lạnh. Thống kê p95 lượt lặp bằng 0 tài liệu truy vấn, vẫn luôn có lượt đọc khóa.

### Hai tiến trình API

Hai tài khoản đọc đồng thời chủ đề Biển đảo ở hai tiến trình, một bên chuyển sang Hội An, bên còn lại đọc lại Biển đảo trong phiên mới. [Trước chia sẻ thống kê nơi](coverage-parallel-before/report.json) có 4 truy vấn ở tiến trình điều phối. [Sau tối ưu](coverage-parallel/report.json) còn 3. Cả hai lần trả tổng cộng 49 tài liệu và không ghi. Kho thử chưa có thống kê nơi phát sinh ở bước này. Bớt một truy vấn trống chưa cho biết tiền tiết kiệm hay số tài liệu tránh đọc ở kho thật. Các tiến trình con vẫn kiểm quyền. [Kiểm thử thời hạn](../../src/services/api/test/disc-pool.test.ts) dùng đồng hồ giả, mở một nhóm mới sau 900 ms với TTL 1.000 ms, xác nhận sau 101 ms phải nạp lại. Không chia sẻ kết quả hết hạn.

Ngoài luồng trên, trong 256 trang đọc đồng thời ở bộ thử, p95 lạnh và nóng lần lượt là 171,57 và 149,86 ms với 64 bài, 139,26 và 109,02 ms với 640 bài. Mỗi nhóm 64 trang gồm các đợt tám yêu cầu. Mức khóa trực tiếp trung bình mỗi trang 32,19–35. Số tài liệu truy vấn bình quân 6 khi lạnh và 0 khi nóng. Số đo giới hạn ở hai tiến trình cùng máy. Xem thêm [phương pháp thử](PARALLEL.md).

## Cập nhật sau đối chứng nhiều tác giả

[Xem thay đổi và chi phí](AUTHORS.md). Khi một tác giả chiếm phần lớn trang chỉ mục, có thể dùng ngân sách một truy vấn bổ sung để lấy tối đa tám mục của tác giả khác. Trên trang chính, chủ đề còn thiếu vẫn được ưu tiên. Cache mẫu bổ sung dùng thêm mã tác giả từ chỉ mục, độc lập với tài khoản người đọc. Cờ `TRIPMATE_DISC_AUTHORS=off` trả về hành vi lấy mẫu của báo cáo này.
