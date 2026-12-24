# Nhật ký nghiệm thu DISC

[Chạy trên máy](README.md) · [Yêu cầu](GOAL.md) · [Phân tích](PROGRESS.md)

**Cách đọc** Đạt cục bộ nghĩa là đúng luồng và giới hạn đã ghi trong dữ liệu thử. Một phần nghĩa là còn thiếu dữ liệu đúng loại, đường đi hoặc điều kiện kiểm. Mọi kết quả chất lượng độc lập vẫn chờ tập chuẩn. Các ca không chạy trên người thật. Cột bằng chứng liên kết mã kiểm hoặc kết quả của từng lượt, không mặc định mọi lượt dùng cùng commit.

| Mã | Trạng thái | Đã đối chiếu và phần còn lại |
|---|---|---|
| DISC-01 | Đạt cục bộ | [Mốc gốc](baseline.json) và [kiến trúc](PROGRESS.md). Đã xác nhận M12. |
| DISC-02 | Một phần | [CPU thật](stable.json), [mẫu](encoder-first.json), [xử lý](../../src/services/api/src/disc/worker.ts). Thiếu ảnh cá nhân đúng quyền và đối chứng dài hạn. |
| DISC-03 | Một phần | [Điểm và gỡ từng nguồn](SCORING.md), [phản hồi](feedback.json). Chưa có hiệu chỉnh độc lập, phễu phiên D7/D30 và phối hợp nhiều người. |
| DISC-04 | Một phần | [Màn hình](matrix/report.json), [liên quan](related/report.json), [hai trang](scale/report.json). Tìm kiếm và bản đồ tái sử dụng M12. Chưa có đủ dữ liệu đồng lưu. |
| DISC-05 | Một phần | [Quyền duyệt](admin/report.json), [chống lặp](trial/report.json). Chưa chứng minh nhận diện nhóm phối hợp thật. |
| DISC-06 | Một phần | [Tài nguyên](COST.md), [ngân sách](limits.json). Thiếu hóa đơn, chỉ mục và lưu lượng thực tế. |
| DISC-07 | Một phần | [Chấm mù](LABELS.md). 0/900 mẫu chấm độc lập. |
| DISC-08 | Một phần | [Đợt hồi quy](legacy-journeys.json), [preview](preview/report.json), [rollback](restore/report.json). Còn các giới hạn nêu dưới đây. |

## K01–K22

| Ca | Mức kiểm | Kết quả |
|---|---|---|
| K01 | Một phần | [Unit](../../src/services/api/test/disc.test.ts) tái hiện tag và 500 like qua M12. DISC giữ ở Cộng đồng theo đặc trưng giả lập. Chưa có 5 ảnh chân dung thật được phép. |
| K02 | Một phần | [Unit](../../src/services/api/test/disc.test.ts) phân biệt cảnh và ảnh cá nhân, [CPU](compare.json) có câu ngắn. Chưa đủ bố cục người xen biển mây. |
| K03 | Đạt cục bộ | [Bãi Sao](vision.json) tác giả ít chữ và [đối chứng B](compare.json), không đánh dấu đã ghé. |
| K04 | Một phần | [Unit](../../src/services/api/test/disc.test.ts) và [so sánh](compare.json) chặn quảng cáo. Chưa có tập guide sao chép đã xác minh. |
| K05 | Đạt cục bộ | [Cảnh báo](related/report.json) chỉ ở mục đúng nơi sau khi duyệt, [kiểm hạn](../../src/services/api/test/disc.test.ts). |
| K06 | Một phần | [Giá theo lời tác giả](../../src/services/api/test/disc.test.ts) và [ảnh cao lầu](compare.json). Chưa có mẫu món tại Huế đúng tình huống. |
| K07 | Một phần | [Mở ảnh thứ ba và Back](album/report.json), kiểm khóa và tái dùng. Hai ảnh đầu là cảnh Hội An. Còn thiếu kiểm gỡ tệp khi màn đọc đang mở với album chân dung. |
| K08 | Một phần | [Bình luận](thread/report.json) và [ngữ cảnh cha con](../../src/services/api/test/disc.test.ts). Hiện chỉ kiểm liên kết cha con bằng unit. |
| K09 | Đạt cục bộ | [Hai tập 10000 và 3000, 1/1](../../src/services/api/test/disc.test.ts), [vị trí và hoàn tác](../../src/services/api/test/disc-feedback.test.ts). Chưa có vị trí và xác suất chọn ngoài thực tế. |
| K10 | Một phần | [Đợt tăng tương tác và tác giả](../../src/services/api/test/disc-feedback.test.ts), [đăng lại](trial/report.json). Không dùng báo cáo đơn lẻ để kết tội. Còn thiếu mạng phối hợp nhiều ngày. |
| K11 | Đạt cục bộ | [Tắt, bật và đặt lại](feedback.json), [ẩn trên hai phiên](matrix/report.json), [chặn](admin/report.json). |
| K12 | Một phần | [Worker hoàn thành muộn](vision-race.json), [gỡ giữa trang](scale/report.json), [ảnh nhỏ khi thu hồi](measure-b/report.json). Cần kiểm dọn hậu quả xóa tài khoản ngoài emulator. |
| K13 | Đạt cục bộ | [15 bài cafe và 3 nguồn còn lại](../../src/services/api/test/disc-feedback.test.ts), [không lặp giữa trang](scale/report.json). |
| K14 | Một phần | [Suy giảm, tắt sở thích](../../src/services/api/test/disc-feedback.test.ts). Chưa có dữ liệu ý định tìm kiếm dài hạn. |
| K15 | Đạt cục bộ trong phạm vi kế thừa | [5 ca M12](legacy-journeys.json) chạy lại, gồm điều hướng, Back và mật độ. Không dùng phân phối thật. |
| K16 | Đạt cục bộ qua UI và API | [Chọn Cà phê Tùng](tung/choice.png), [dấu lưu, ý tưởng, lịch, retry, hoàn tác](tung/report.json) và [copy guide](consent/report.json). Chọn trên web, phần ghi và xác minh qua API thử. Lưu địa điểm cha, giữ đúng mã lựa chọn Tùng và không gán tọa độ giả. |
| K17 | Đạt cục bộ | [Ngưỡng, tranh suất cuối và lease](limits.json), [encoder lỗi](vision-race.json). |
| K18 | Một phần | [Tái sử dụng](album/report.json), [ảnh giống và thay đại diện](../../src/services/api/test/disc-photos.test.ts), [chọn 5 vị trí trong 105](../../src/services/api/test/disc.test.ts). Không gửi album 105 tệp qua hợp đồng bài thường. |
| K19 | Đạt cục bộ | [Hai trang](scale/report.json), [bài mới](vision.json), [mở lại](album/report.json). |
| K20 | Đạt cục bộ | [Quản trị](admin/report.json). Chỉ tài khoản thử được chọn, kiểm 403, hết hạn ghim, hoàn tác và quyền nguồn. |
| K21 | Đạt cục bộ cho tải tuần tự | [1024 trang](scale/report.json) với kho 64 và 640 bài sinh. [Ba chế độ](COST.md) gồm C chỉ mô phỏng. |
| K22 | Đạt cục bộ | [Ngắt giữa lô và phục hồi](restore/report.json) cùng nguồn, quyền, lịch, biên nhận và dấu lưu. |

## Điều kiện trước khi cân nhắc bật ngoài máy

Cần số liệu đánh giá độc lập theo lớp và điểm đến, thử đồng thời và nhiều tiến trình, rà dọn sau xóa/thu hồi, kiểm chi phí thật theo gói và vùng được phép, kiểm quyền vận hành, giám sát, diễn tập quay lui trên môi trường được duyệt và quyết định phát hành riêng. Với số liệu hiện có chỉ kết luận được cơ chế hoạt động và lỗi đã quan sát. Không suy ra mức yêu thích, chi phí tiết kiệm thành tiền hoặc xu hướng từ mẫu giả lập.
