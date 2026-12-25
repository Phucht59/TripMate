# Giảm thời gian mở chủ đề khi bộ nhớ đệm trống

[Chạy trên máy](README.md) · [Phép đo](../../src/scripts/disc/lookup.mjs) · [Kết quả](lookup/report.json) · [Cập nhật kho cũ](RETENTION.md) · [Chỉ mục đề xuất](lookup/firestore.indexes.json)

Ngày 25/12/2026, từ eb0a3e5a trên Tripmate_beta2. Lần [đối chứng nhiều tác giả](GROUPS.md) cho thấy trường hợp Biển đảo trả thêm đúng ba mục nhưng truy vấn chậm khi ba tác giả chiếm trang đầu. Mục tiêu lần này là giữ nguyên mẫu, điểm, giới hạn đọc và quyền. Chạy riêng trên Auth và Firestore Emulator của dự án demo.

## Quyết định

[Worker](../../src/services/api/src/disc/worker.ts) ghi thêm `listed: true` trong lần ghi bản chiếu hiện có khi trạng thái thuộc testing, recommended, featured hoặc eligible. Trạng thái khác không có trường này khi worker ghi đè. [Đường đọc](../../src/services/api/src/disc/feed.ts) vẫn xét trạng thái, hạn, lượt thử, kiểm duyệt, tác giả, nguồn, quan hệ chặn, quyền và tệp. Trường này chỉ dùng để tìm ứng viên. Không cho phép client tự gán điểm hay cấp quyền qua cờ.

[Truy vấn bổ sung](../../src/services/api/src/disc/partitions.ts) dùng điều kiện bằng trên listed kết hợp `owner not-in` từ một đến ba tác giả trong mẫu chung. Thứ tự vẫn theo mã tác giả và ID tài liệu. Không đổi ngưỡng lấy thêm, giới hạn một truy vấn, tối đa tám tài liệu, ưu tiên chủ đề còn thiếu và không thay đổi cách phạt lặp. Khóa bộ đệm bổ sung và phạm vi phiên phân biệt hai chế độ. Không tự chạy lại truy vấn cũ nếu chỉ mục lỗi.

## Ba phương án

[Phép đo đầu](lookup-pilot/report.json) dùng ba bài đích khác tác giả. Cả hai cách mới đều giảm thời gian trên emulator. [Phép đo tiếp](lookup-wide/report.json) thêm hai tài liệu cùng tác giả có điểm và ID xếp ngược nhau. [Lần cuối](lookup/report.json) kiểm cả trường hợp vượt trần tám mục. Mỗi cách được làm nóng một lần cho mỗi màn hình, sau đó luân phiên vị trí chạy trong 21 vòng. Bảng dùng ms p50 / p95 của riêng truy vấn, 252 lượt có tính giờ. Không tính lượt khởi động và các bước dựng dữ liệu. Các truy vấn chọn cùng danh sách trường để so sánh.

| Phạm vi | OR theo khoảng và trạng thái cũ | Loại tác giả và lọc thêm theo điểm | Cờ và loại tác giả |
|---|---:|---:|---:|
| Khám phá | 51,72 / 75,44 | 12,68 / 20,90 | 15,83 / 22,07 |
| Liên quan | 51,80 / 61,29 | 15,39 / 23,65 | 14,74 / 21,47 |
| Biển đảo | 176,55 / 206,82 | 22,76 / 32,14 | 22,42 / 30,94 |
| Hạ Long | 61,56 / 69,50 | 11,05 / 18,79 | 15,71 / 21,16 |

- Truy vấn cũ dùng tối đa bốn khoảng mã tác giả nhân bốn trạng thái. Nó hoạt động trên dữ liệu chưa có cờ.
- Lọc thêm theo điểm không cần cập nhật bản ghi cũ. Cách đó có hai trường bất đẳng thức và thay đổi thứ tự trong cùng tác giả. Trong ca chủ đề vượt trần, bảy trong tám ID khác với mẫu cũ. Chưa đủ căn cứ về chất lượng để đổi phân phối như vậy.
- Cờ mới giữ đúng cả tám ID và thứ tự. Đổi lại cần lưu một trường trên các bản chiếu đủ điều kiện, cập nhật bản chiếu cũ và duy trì chỉ mục. Không dùng thời gian emulator để kết luận số mục chỉ mục Firestore tính phí.

## Thời gian phục vụ trang

Dùng ba bài Hạ Long được đăng qua Hono và 640 bài tải chia đều theo vòng cho ba tác giả khác. Sau khi xóa các tài liệu phụ của phép đo trên, gọi hàm phục vụ trang hai lần theo cùng mã phiên, đảo thứ tự chế độ qua từng cặp và xóa bộ đệm ứng viên trước mỗi lần. Thời gian tính từ khi vào hàm tới khi nhận dữ liệu, gồm kiểm quyền. Không tính kết nối của trình duyệt và thời gian tải ảnh. Cả hai chế độ đều dùng tập trường đã rút gọn. [Lượt trước khi rút gọn](lookup-wide/report.json) có cùng xu hướng.

| Màn hình | Số cặp | Cũ p50 / p95 ms | Mới p50 / p95 ms | Trung vị số ms tiết kiệm theo cặp | Truy vấn | Kết quả | Khóa tối đa |
|---|---:|---:|---:|---:|---:|---:|---:|
| Khám phá | 11 | 143,05 / 184,02 | 112,50 / 142,35 | 32,40 | 4 | 51 | 42 |
| Liên quan | 11 | 167,81 / 174,59 | 122,35 / 142,89 | 45,46 | 5 | 39 | 32 |
| Biển đảo | 31 | 286,56 / 377,12 | 128,77 / 157,13 | 159,80 | 3 | 51 | 79 |
| Hạ Long | 11 | 159,83 / 189,48 | 110,52 / 126,31 | 51,65 | 3 | 51 | 85 |

Trong 64/64 cặp, phương án dùng cờ nhanh hơn. Kiểm từng cặp cho cùng danh sách theo thứ tự, loại, ID, lý do, ảnh bìa và phiên bản. Số truy vấn, số kết quả, số khóa và số tài liệu bổ sung bằng nhau. Không có lần ghi trong 128 lượt đọc. Trên mẫu 11 cặp, p95 chính là cực đại. Số đo phụ thuộc vào máy, phiên bản SDK và dữ liệu sinh. Không dùng làm cam kết tốc độ thực địa.

## Lượng dữ liệu

Bước dựng danh sách chỉ cần giá trị của ba nhãn về hình ảnh, thông tin thực dụng và tính nhất quán với địa điểm. Từ dữ liệu thảo luận chỉ cần số người khác nhau và số người đóng góp hữu ích. Các nhãn đầy đủ vẫn có ở bản chiếu để phục vụ giải thích và quản trị. Tập trường khi chạy backfill cũng chỉ gồm đầu vào cho xác minh, định danh, kiểm tệp và lập việc.

| Mẫu | JSON cũ, byte | JSON mới, byte | Giảm |
|---|---:|---:|---:|
| 48 mục đầu theo điểm | 67.057 | 22.753 | 66,07% |
| 16 mục gần nhất, có một mục mang mã ảnh | 24.618 | 9.660 | 60,76% |

Đo bằng số byte UTF-8 sau tuần tự hóa dữ liệu tài liệu mà SDK trả về. So toàn bộ đối tượng ứng viên sau kiểm điều kiện và tính điểm thành phần ở cùng thời điểm, gồm phiên bản. Hai mẫu có thể trùng tài liệu. Không cộng để dự đoán một lần mở trang. Đây là chỉ báo kích thước dữ liệu máy chủ, chưa đo byte gRPC, lưu lượng trình duyệt hoặc phí đường truyền.

## Cập nhật và quay lui

[Quy trình cập nhật có điểm tiếp tục](RETENTION.md) dùng lại backfill. Với kho cũ, chạy `TRIPMATE_DISC_LOOKUP=legacy` cho tới khi xong post và guide. Đổi cờ cần khởi động lại các tiến trình rồi mở phiên mới. Trước cập nhật, truy vấn cũ thấy 3/3 bài, truy vấn mới thấy 0/3 trong mẫu bổ sung. Đã kiểm việc từ chối nhảy sang đợt khác khi đợt hiện tại chưa xong. Chín lô tối đa hai bài đã cập nhật đúng ba bản chiếu, khôi phục 3/3 bài và không tạo việc mới. Chạy lại cùng đợt và chạy thêm đợt tiếp theo đều không phải cập nhật cờ. Bước chuẩn bị kho trước phép đo có một việc riêng.

[Cẩm nang Đà Lạt](lookup-consent/report.json) được phục hồi cờ mà không có việc mới cho cẩm nang. Lượt sao chép được ghi một lần và hoàn tác đúng. Sau khi tác giả rút quyền phân phối, chạy lại backfill không khôi phục cẩm nang trong Khám phá.

[Bài ba ảnh](lookup-restore/report.json) được bổ sung cờ mà vẫn giữ nguyên bản chiếu ban đầu, không có việc mới hay lần suy luận mới. Bài đổi caption dùng lại ba ảnh. Đổi phiên bản xử lý ảnh vẫn buộc chạy lại theo chính sách. Tắt toàn bộ truy vấn bổ sung bằng `TRIPMATE_DISC_AUTHORS=off`. Không cần xóa cờ khi quay về cách cũ hay khi tắt DISC.

[Chỉ mục mới](lookup/firestore.indexes.json) là bốn đề xuất thay thế nhóm [chỉ mục cũ](authors/firestore.indexes.json) sau giai đoạn chuyển đổi. Đề xuất miễn chỉ mục đơn cho listed vì chỉ dùng trong truy vấn ghép. Không triển khai tệp này lên máy chủ. Chưa xác minh yêu cầu chỉ mục thật, số mục quét, kích thước tăng thêm hay chi phí cập nhật. Giữ khả năng dùng truy vấn cũ khi còn cần quay lui.
