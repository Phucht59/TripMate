# Nhật ký nghiệm thu DISC

[Chạy trên máy](README.md) · [Yêu cầu](GOAL.md) · [Phân tích](PROGRESS.md)

**Cách đọc** Đạt cục bộ nghĩa là đúng luồng và giới hạn đã ghi trong dữ liệu thử. Một phần nghĩa là còn thiếu dữ liệu đúng loại, đường đi hoặc điều kiện kiểm. Mọi kết quả chất lượng độc lập vẫn chờ tập chuẩn. Các ca không chạy trên người thật. Cột bằng chứng liên kết mã kiểm hoặc kết quả của từng lượt, không mặc định mọi lượt dùng cùng commit.

| Mã | Trạng thái | Đã đối chiếu và phần còn lại |
|---|---|---|
| DISC-01 | Đạt cục bộ | [Mốc gốc](baseline.json) và [kiến trúc](PROGRESS.md). Đã xác nhận M12. |
| DISC-02 | Một phần | [CPU thật](stable.json), [mẫu](encoder-first.json), [xử lý](../../src/services/api/src/disc/worker.ts). Thiếu ảnh cá nhân đúng quyền và đối chứng dài hạn. |
| DISC-03 | Một phần | [Điểm và gỡ từng nguồn](SCORING.md), [phản hồi](feedback.json). Đã đo [phiên](feedback-final/report.json), [ý tưởng và lịch](tung/report.json), [copy và hủy](consent/report.json). Thiếu hiệu chỉnh độc lập, D7/D30 và phối hợp nhiều người. |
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
| K04 | Một phần | [Unit](../../src/services/api/test/disc.test.ts) và [so sánh](compare.json) chặn quảng cáo. [Ca bán tour và kháng nghị](marketing/report.json) đạt cho bài có ba ảnh trùng và cẩm nang lặp đoạn. Chưa có tập sao chép đã xác minh. |
| K05 | Đạt cục bộ | [Cảnh báo](related/report.json) chỉ ở mục đúng nơi sau khi duyệt, [kiểm hạn](../../src/services/api/test/disc.test.ts). |
| K06 | Một phần | [Giá theo lời tác giả](../../src/services/api/test/disc.test.ts), giá 35000đ, 35.000 ₫ và [ảnh cao lầu](compare.json). Chưa có mẫu món tại Huế đúng tình huống. |
| K07 | Một phần | [Mở ảnh thứ ba và Back](album/report.json), kiểm khóa và tái dùng. Đã gỡ khi xem ảnh 3, kiểm cả 5 tệp và tải lại quyền. Hai ảnh đầu là cảnh Hội An, thiếu mẫu chân dung hợp lệ. |
| K08 | Một phần | [Bình luận](thread/report.json) và [ngữ cảnh cha con](../../src/services/api/test/disc.test.ts). Đã kiểm worker bằng liên kết cha con dựng trong emulator, kể cả khi rút bình luận cha. Giao diện M12 vẫn nhập bình luận phẳng. |
| K09 | Đạt cục bộ | [Hai tập 10000 và 3000, 1/1](../../src/services/api/test/disc.test.ts), [vị trí và hoàn tác](../../src/services/api/test/disc-feedback.test.ts). Chưa có vị trí và xác suất chọn ngoài thực tế. |
| K10 | Một phần | [Đợt tăng tương tác và tác giả](../../src/services/api/test/disc-feedback.test.ts), [đăng lại](trial/report.json). Không dùng báo cáo đơn lẻ để kết tội. Còn thiếu mạng phối hợp nhiều ngày. |
| K11 | Đạt cục bộ | [Tắt, bật và đặt lại](feedback.json), [ẩn trên hai phiên](matrix/report.json), [chặn](admin/report.json). |
| K12 | Một phần | [Worker hoàn thành muộn](vision-race.json), [gỡ giữa trang](scale/report.json), [ảnh nhỏ khi thu hồi](measure-b/report.json). Đã thử [xóa bài và cả 5 ảnh lúc đang đọc](album/report.json). [Dọn khi khóa tài khoản](privacy/report.json) đã thử trên emulator. Cần kiểm lưu giữ và dữ liệu lịch sử trước khi ra ngoài máy. |
| K13 | Đạt cục bộ | [15 bài cafe và 3 nguồn còn lại](../../src/services/api/test/disc-feedback.test.ts), [không lặp giữa trang](scale/report.json). |
| K14 | Đạt cục bộ | [Hai tài khoản](intent/report.json) tìm [Phú Quốc](intent/island.png) rồi chuyển sang [Hạ Long](intent/bay.png) ở phiên có sở thích. Từ khóa chỉ có hiệu lực trong tìm kiếm, không dùng để học lâu dài. [Suy giảm tín hiệu mở và lưu](../../src/services/api/test/disc-feedback.test.ts). |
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

## Hồi quy trên máy ngày 24/12/2026

- Mốc bbdd1639 chạy typecheck và lint thành công. Với Auth và Firestore Emulator, npm test qua 174 kiểm thử web, 8 kiểm thử Node của API, 157 kiểm thử Vitest API và đối chiếu gói hợp đồng. Sáu kiểm thử Node riêng cho chấm nhãn và chi phí cũng đạt. Dựng từ git archive trong thư mục tách biệt, npm ci ngoại tuyến, sinh lại OpenAPI cùng SHA-256 `213D3A5790A4BA519ED0778180DA849B7E7591ACC3C3A372B24FDB49BEF7DC3B`, build web và API thành công.
- Hồi quy Rules tách riêng trong đợt DISC. [Bộ nền](../../src/firebase/tests/rules.test.mjs) đạt 9 ca và [ma trận M5](../../src/scripts/check-m5-rules.mjs) hoàn tất 32 cặp tình huống và tài nguyên. Các bộ này kiểm quyền kế thừa. Luồng mới dùng API và kiểm quyền ở máy chủ, không cấp quyền ghi Firestore trực tiếp.
- Kiểm trên trình duyệt Edge thật với tài khoản và dữ liệu giả lập. Các cỡ màn hình do trình duyệt mô phỏng. Chưa thử trên điện thoại vật lý. Không dùng lượt mở tự động để đo tỷ lệ giữ chân.
- Mốc ứng dụng e85481c7 đã được dựng sạch lần nữa từ git archive, cùng SHA-256 OpenAPI sau khi sinh lại, build web và API thành công. Thay đổi so với mốc kiểm toàn bộ là bố cục thông báo nguồn hết khả dụng và phần chạy thử. [Thử lại mô hình](vision-final/report.json) nhận cảnh biển cho ảnh Bãi Sao, tái sử dụng ba ảnh không đổi và bỏ kết quả đến trễ sau đổi quyền. [A](preview/economy.json) và [B](preview/report.json) cùng cập nhật được bài qua hàng chờ cục bộ.
