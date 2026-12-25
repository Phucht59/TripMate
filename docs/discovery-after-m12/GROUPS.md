# Đa dạng tác giả khi nhiều người đăng về cùng địa điểm

[Bản thử và lệnh chạy](README.md) · [Kịch bản](../../src/scripts/disc/authors.mjs) · [Kết quả cuối](groups/report.json) · [Ảnh Edge 360 × 800](groups/groups.png)

Ngày 25/12/2026, từ ecd46367 trên Tripmate_beta2. Dùng Hono, Edge, Auth và Firestore Emulator. [Đối chứng trước](AUTHORS.md) xét một tác giả. Đợt này thay tác giả các bài sinh để thử ba phân bố. Giữ nguyên ba bài đối chứng 65, 65, 67 điểm do ba tài khoản demo khác nhau đăng qua API, có thời gian tạo lùi một đến ba ngày. Tải 64 rồi 640 bài 69 điểm cùng nơi, có mã và dấu nhận dạng riêng được tạo trực tiếp. Đây là phép đo truy xuất và xếp hạng. Chưa kiểm chứng hiệu quả phát hiện sao chép ảnh hay chống gian lận qua mẫu này.

Báo cáo này đo cách dùng OR ở eb0a3e5a. Xem [đối chứng và phương án mới](LOOKUP.md) để chạy cách lấy mẫu hiện hành hoặc quay lại cách cũ.

## Ba lỗi tái hiện được

1. [Trước khi loại cả nhóm](groups-before/report.json), cả ba bài đối chứng vắng mặt trong 24 tổ hợp, gồm hai cỡ kho, ba tỷ lệ đăng và bốn màn hình. Trong trường hợp tỷ lệ 3–1, người đăng ít hơn trong cặp vẫn có đủ bài để chiếm hết tám vị trí của truy vấn bổ sung.
2. [Sau khi chỉ sửa truy vấn](groups-rank-before/report.json), trang chính đã có một bài khác tác giả, mục liên quan vẫn thiếu cả ba. [Kiểm thử thu gọn](../../src/services/api/test/disc-feedback.test.ts) cho thấy trong ba vị trí đầu chỉ có hai tác giả. Độ giống với bài liền trước về chủ đề và địa điểm đã che mất phần phạt lặp tác giả cách hai vị trí.
3. [Sau khi sửa xếp hạng](groups-block-before/report.json), 24 tổ hợp đều có bài đối chứng. Khi chặn cả ba tác giả đăng nhiều, mục liên quan chỉ còn một bài đối chứng. Hai lượt xác minh quyền bị tiêu tốn cho các bài của cùng người đã chặn.

## Thay đổi và giới hạn

- [Truy vấn](../../src/services/api/src/disc/partitions.ts) giữ điều kiện trang chỉ mục đầy và tối thiểu 6 mục thuộc diện đếm. Thử nhóm hai hoặc ba tác giả, mỗi người chiếm ít nhất 3 mục và 20%, cả nhóm chiếm ít nhất 80%. Nếu không đạt, vẫn xét một người chiếm ít nhất hai phần ba. Khóa chung dùng tập mã tác giả đã kiểm định và sắp xếp. Không sử dụng quan hệ chặn của người đọc để tạo khóa.
- Firestore không cho ghép `not-in` với `in`. Với nhiều tác giả, tách miền mã tác giả thành các khoảng mở không giao nhau, ghép bằng OR trong một truy vấn. Ba người cho tối đa bốn khoảng nhân bốn trạng thái phân phối. Giữ giới hạn tám tài liệu cho toàn truy vấn, dùng lại [đề xuất chỉ mục](authors/firestore.indexes.json). Số nhánh có thể làm tăng chi phí quét. Chưa có Query Explain từ môi trường thật.
- [Xếp hạng](../../src/services/api/src/disc/rank.ts) tính riêng lần xuất hiện gần nhất của tác giả trong 5 thẻ trước. Hệ số thử 0,5 nhân độ gần và hệ số đa dạng 0,18. Mức giảm tối đa từ thành phần này là 0,09. Mỗi tác giả chỉ tính một lần, không cộng dồn theo số bài. Giữ phạt kề nhau, điểm nội tại, ràng buộc ẩn và trọng số sở thích. Không đẩy bài yếu lên bằng hạn ngạch.
- [Xác minh quyền](../../src/services/api/src/disc/feed.ts) vẫn có tối đa hai lượt. Mỗi con trỏ của nhóm có thể mang số thứ tự nội bộ 0–2 trong phiên. Khi không đọc được nguồn, dùng lại kết quả kiểm chặn hai chiều trong giao dịch. Chỉ bỏ qua các con trỏ cùng số ở lượt bù nếu đã xác nhận quan hệ chặn. Mỗi lần đọc lại bắt đầu với tập rỗng. Số thứ tự không đi kèm phản hồi hay biên nhận hiển thị. Con trỏ vẫn tiến qua mục bị bỏ.
- Giới hạn còn lại gồm nhóm bốn người chia đều, nhiều tác giả đứng đầu theo thứ tự mã và trường hợp vài người rất tích cực chỉ xuất hiện sau trang chỉ mục đầu. Ba bài của một người không tự động là spam. Hệ thống giữ bài và điểm gốc.

## Cách đọc số đo

Trường `all` đếm ba bài đích ở trang đầu qua HTTP. Trường `cost` dùng hàm phục vụ trang với cùng mã phiên để đối chiếu bật và tắt lấy thêm. Cả hai chế độ dùng cách xếp hạng mới. Mỗi tổ hợp có ba lượt xóa cache và tám lượt giữ cache cho mỗi chế độ, tổng cộng 528 lượt. Số khóa và tài liệu là cực đại mỗi trang. p95 của mẫu nhỏ bằng giá trị lớn nhất. Phép đo này không đại diện cho độ trễ ngoài thực địa.

### 640 bài tải, cache lạnh

| Phân bố | Màn hình | Bài đích tối thiểu khi bật | Kết quả thêm | Khóa tắt → bật | ms p50 / p95 tắt | ms p50 / p95 bật |
|---|---|---:|---:|---:|---:|---:|
| Hai người 1–1 | Khám phá | 2 | 4 | 38 → 46 | 109,42 / 110,77 | 142,28 / 142,97 |
| Hai người 1–1 | Liên quan | 2 | 4 | 24 → 32 | 110,32 / 122,31 | 143,04 / 172,72 |
| Hai người 1–1 | Biển đảo | 3 | 4 | 63 → 78 | 114,32 / 121,38 | 242,18 / 249,05 |
| Hai người 1–1 | Hạ Long | 3 | 4 | 69 → 84 | 92,05 / 96,53 | 158,00 / 158,60 |
| Hai người 3–1 | Khám phá | 2 | 4 | 38 → 46 | 108,55 / 123,25 | 143,13 / 154,63 |
| Hai người 3–1 | Liên quan | 2 | 4 | 24 → 32 | 110,76 / 126,02 | 157,53 / 171,89 |
| Hai người 3–1 | Biển đảo | 3 | 4 | 63 → 78 | 93,85 / 97,09 | 226,16 / 245,17 |
| Hai người 3–1 | Hạ Long | 3 | 4 | 69 → 84 | 109,90 / 111,84 | 136,63 / 156,29 |
| Ba người 1–1–1 | Khám phá | 1 | 3 | 38 → 42 | 97,68 / 106,84 | 131,22 / 146,32 |
| Ba người 1–1–1 | Liên quan | 1 | 3 | 28 → 32 | 110,52 / 122,61 | 174,77 / 187,95 |
| Ba người 1–1–1 | Biển đảo | 3 | 3 | 67 → 79 | 126,09 / 126,36 | 271,26 / 280,39 |
| Ba người 1–1–1 | Hạ Long | 3 | 3 | 73 → 85 | 109,71 / 109,81 | 149,91 / 159,17 |

### Chặn cả ba tác giả của 640 bài tải

So cùng mã phiên trong hai lượt dựng dữ liệu độc lập, mỗi lần đo một yêu cầu cho mỗi màn hình. Cột thẻ tính cả địa điểm danh mục.

| Màn hình | Bài đích trước → sau | Tổng thẻ trước → sau | Khóa trước → sau |
|---|---:|---:|---:|
| Khám phá | 2 → 3 | 17 → 18 | 55 → 53 |
| Liên quan | 1 → 2 | 5 → 6 | 35 → 39 |
| Biển đảo | 3 → 3 | 6 → 6 | 121 → 79 |
| Hạ Long | 3 → 3 | 4 → 4 | 133 → 85 |

Trong ca đã chặn, bốn yêu cầu cộng lại giảm từ 344 xuống 256 khóa, đồng thời trả 34 thay vì 32 thẻ. Mục liên quan cần thêm bốn khóa để trả thêm một thẻ. Không ngoại suy mức giảm này cho toàn bộ người dùng. Lần bỏ chặn trong phiên cũ vẫn cho mở lại bài được phép và tiếp tục loại bài đã chuyển riêng tư. Trên Edge mô phỏng 360 × 800, không tràn ngang. Thẻ cùng địa điểm thứ hai nằm dưới vùng nhìn đầu tiên.

## Chi phí và quay lui

Tất cả 24 tổ hợp đều có từ một đến ba bài đích ở trang đầu khi lấy thêm. Tắt lấy thêm thì cả 24 đều không thấy bài đích. Không có lần ghi trong 528 phép đo. Khi giữ cache, toàn bộ lượt thử có 0 truy vấn danh sách và vẫn đọc khóa để kiểm quyền. Với 640 bài, p95 ấm theo từng tổ hợp khi bật nằm trong khoảng 89,94–111,18 ms. Khi xóa cache, truy vấn bổ sung trả 3 hoặc 4 tài liệu. Ca Biển đảo với ba người có p95 lạnh tăng từ 126,36 lên 280,39 ms. Cần đo lại phần lọc OR và chỉ mục trước khi cân nhắc dùng ở quy mô thật.

Chạy lần lượt `groups`, `authors`, `parallel` theo [README](README.md). Đặt `TRIPMATE_DISC_AUTHORS=off` rồi khởi động lại để tắt truy vấn loại nhóm và bỏ qua bước bù theo số thứ tự. Phần phạt mềm trong hàm xếp hạng vẫn áp dụng. Dùng phiên bản ecd46367 trong thư mục riêng nếu cần so với cách phạt cũ. Tắt cả DISC để dùng lại M12. Không thay đổi nguồn dữ liệu, Rules, hợp đồng API hay chỉ mục thật. Chưa thể suy ra tỷ lệ người dùng muốn lưu bài hoặc độ phù hợp từ bộ thử này.
