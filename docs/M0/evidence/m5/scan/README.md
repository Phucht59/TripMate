# B02 · Phạm vi đọc trên Firestore Emulator

23/12/2026 · 5b071356 · Windows, Node 24, JDK 21, CLI Firebase của repo, Auth và Firestore riêng trên loopback. Dùng tài khoản và dữ liệu thử. Mục tiêu là tìm truy vấn tốn công trong bản web demo. Đơn vị dưới đây là lượt xử lý nội bộ của trình giả lập. Không có bảng giá hoặc số liệu dịch vụ thật để tính hóa đơn.

## Hôm nay

[Hàm đọc](../../../../../src/services/api/src/today-index.ts) lọc theo ngày UTC với khoảng đệm một ngày mỗi phía. Giao diện xét ngày tại múi giờ của chuyến. Hai truy vấn giới hạn 8 và 2 kết quả, kiểm quyền lại ở API. Trước đây chỉ có điều kiện lọc và thứ tự. Giữ nguyên hai điều kiện, thêm điểm bắt đầu theo trường đầu tiên của từng thứ tự. `startAt` giữ ngày kết thúc bằng hôm qua. `startAfter` loại toàn bộ ngày mai khỏi tập chuyến xa hơn.

| Dữ liệu | Con trỏ | Lượt duyệt trước → sau | Gần, kế tiếp |
|---|---:|---:|---:|
| Nhiều thời điểm | 100 | 200 → 109 | 8, 2 |
| Đã qua | 12 / 300 | 24 → 0 / 600 → 0 | 0, 0 |
| Gần | 12 / 300 | 24 → 12 / 600 → 300 | 8, 0 |
| Tương lai | 12 / 300 | 24 → 24 / 600 → 600 | 0, 2 |
| Ba kết quả gần ở cuối | 12 / 300 | 24 → 21 / 600 → 597 | 3, 2 |
| Bằng biên, trùng ngày, con trỏ cũ chỉ có ID | 9 | 10 sau sửa | 4, 2 |

[Trước](before.json) và [sau](measured.json) cùng 9 tập gốc. Tập thứ 10 có thêm kiểm tra thứ tự cụ thể và một con trỏ thiếu ngày. Mỗi tập so sánh dãy ID trả về với cả cách cũ và [truy vấn đối chiếu phân trang](../../../../../src/scripts/check-m5-rules.mjs). Kết quả nằm trong replay. Cột inspected chỉ tính kiểm tra phía client trong phép đối chiếu. Cột probe.entries tính hai truy vấn thật của hàm đọc. Không cộng truy vấn kiểm chứng vào hàm sản phẩm.

Trình giả lập vẫn dựng chỉ mục tạm từ dữ liệu đầu vào. Khi có nhiều chuyến tương lai, ngày bắt đầu của chuyến không phải khóa dẫn của tập gần, hiệu quả của giới hạn kết quả rất thấp. Giữ theo dõi phân bố này. Không thêm chỉ mục hoặc bản sao dữ liệu chỉ để tối ưu cho cách làm việc của máy ảo.

[Ca tích hợp hai tài khoản](directory.json) trên Edge với 2, 20 và 100 chuyến kiểm đổi ngày, kết thúc mở, hoạt động cuối, chuyến ở trang cũ, Viewer, Editor và thu hồi. Con trỏ cũ còn đủ ngày không giúp tài khoản bị thu hồi mở chi tiết, API trả 404. Lùi riêng thay đổi bằng `TRIPMATE_TODAY_CURSORS=off` rồi khởi động lại demo. Tắt tính năng gốc bằng `TRIPMATE_TODAY_INDEX=off`. Không cần chuyển đổi dữ liệu.

## Cộng đồng, lịch và quyền

| Tập 44 yêu cầu | Truy vấn | Kết quả | Lượt duyệt chỉ mục | Phần tử xét khi dựng bảng | Ghi |
|---|---:|---:|---:|---:|---:|
| [1 quan hệ, 40 bài](small-before.json) | 16 | 64 | 119 | 165 | 100 |
| [Giới hạn đọc](small-after.json) | 16 | 64 | 119 | 165 | 100 |
| [Bỏ ghi chú không đổi](small-notes.json) | 16 | 64 | 119 | 165 | 91 |
| [1.200 quan hệ, 300 bài](large-before.json) | 133 | 3.661 | 4.496 | 1.116.015 | 100 |
| [Giới hạn đọc](large-after.json) | 16 | 244 | 4.508 | 4.542 | 100 |
| [Bỏ ghi chú không đổi](large-notes.json) | 16 | 244 | 4.508 | 4.542 | 91 |

Giảm 117 truy vấn ở tập lớn nhưng tăng 12 mục chỉ mục duyệt. Ba trang Đang theo dõi chiếm 4.507/4.508 lượt sau sửa. Tham chiếu trực tiếp tăng từ 218 lên 221. Mỗi lượt có 32 giao dịch, mỗi giao dịch chạy một lần. [Đối chiếu độc lập](verify.mjs) khớp cả 264 yêu cầu với [dữ liệu không đo](../workload/README.md) sau khi bỏ số đo thời gian và bộ đếm. So cả mã trả về, dung lượng, tham chiếu, ghi và số lần thử. Bài kiểm đồng thời có [kết quả riêng](../contention/after.json).

Trong [32 lần đọc qua Rules](measured.json), 9 lần được phép, 23 bị từ chối. Bộ đọc nội bộ nhận 149 tham chiếu gồm cả lặp và thiếu. Đọc tiêu đề và lịch với chủ chuyến lần lượt dùng 2 và 3 tham chiếu. Bạn đồng hành mở lịch dùng 7. Đọc thẳng sổ bị từ chối trước khi yêu cầu tham chiếu phụ. Không dùng số lần nhánh biểu thức được đánh giá làm số lần đọc. [Đối chứng trước](before-control.json) và [sau](control.json) chạy trên máy chủ mới không gắn bộ đếm, khớp kết quả.

Xem thêm [kiểm kê cấu hình](../following/inventory.json), [giới hạn tài liệu](../size/README.md), [listener và dung lượng](../usage/result.json), [quỹ](../finance-reads/README.md), [lịch](../plan-reads/README.md) và [rà kho chỉ đọc](../media-review/result.json).

## Cách đo và chạy lại

Query Explain không trả số liệu trong bản này. [Bộ đếm](../../../../../src/scripts/TripMateScanProbe.java) gắn qua java.lang.instrument trong JVM thử, không sửa tệp JAR. [Bộ chạy](../../../../../src/scripts/check-m5-scan.ps1) kiểm SHA-256 bản 1.22.0, dùng trình biên dịch và ASM nội bộ của JDK 21. Nếu phiên bản khác phải rà lại phương thức và hiệu chuẩn. Không dùng công cụ này trên dịch vụ thật.

- Trong FirestoreEmulatorQueryExecutor, performScans duyệt tập con theo biên, ánh xạ phần tử rồi kiểm điều kiện. Đếm lúc vào lambda số 0 (entries) và số 1 (tested). Hai số bằng nhau trong các ca đo. scans đếm lần vào phương thức, không suy ra số dải lưu trữ vật lý. Truy vấn hiệu chuẩn trả đúng 0, 1, 8, 37 và 100 tài liệu theo biên và đúng từng ấy lượt duyệt.
- builds và entities đếm lần dựng bảng tạm và số phần tử đến bộ lọc đầu tiên của materializeIndexTable. Có thể xét lại nhiều lần. Trong FirestoreEmulatorReadHandler, ruleBatches đếm batchRead, ruleRefs đếm tham chiếu qua lambda đầu tiên. Các đơn vị này không cộng với nhau.
- [Mã đọc bộ đếm](../../../../../src/scripts/scan-counters.mjs) lấy chênh lệch quanh thao tác đã chờ hoàn tất, một client duy nhất. Mỗi sự kiện là một byte hằng, không lấy đối số, ID hay nội dung. Ghi đồng bộ làm tăng độ trễ nên loại ms khỏi so sánh. Tệp đo thô ở .local, hồ sơ chỉ lưu số liệu.

Từ src, dùng PowerShell 7, các gói theo lock, JDK 21 ở .local/toolchains/jdk21 và cache Firestore tương ứng. Để trống cổng 19829 và 19830. Chạy tuần tự.

```powershell
./scripts/check-m5-scan.ps1 -Case all
./scripts/check-m1.ps1 -Case directory
node ../docs/M0/evidence/m5/scan/verify.mjs
```

Hai lệnh đầu ghi vào .local/m5-scan và .local/m1/directory. Lệnh cuối kiểm bằng chứng đã lưu trong Git. Để kiểm lại từ dữ liệu mới, sao chép thư mục scan cạnh workload sang một bản sao hồ sơ riêng, thay measured, control và 6 tệp small/large bằng kết quả mới, giữ cặp before gốc rồi chạy verify.mjs tại đó.
