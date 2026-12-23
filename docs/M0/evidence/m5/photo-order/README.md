# Xếp lại ảnh trước khi đăng · M11, M27

23/12/2026 · Màn 16.08 và 16.09 theo [danh mục](../../../frames.csv). Bản web thử nghiệm, Windows, ảnh trong repo. Mã ứng dụng f2420f5a. Ca thử 7ba3e90e bằng `./scripts/check-m1.ps1 -Case compose` trong src. [Kết quả](result.json) gồm luồng soạn, xung đột giữa hai tab, gửi lỗi, thử lại, hủy, thao tác nhanh và chế độ giảm chuyển động.

## Từ Đà Lạt đến Hội An

[Trước đây](before.png) người viết chỉ có thể bỏ ảnh. Bản mới đặt bộ chọn vị trí cao 44 px dưới từng ảnh khi có từ hai ảnh. Dùng menu gốc của trình duyệt, không cần kéo thả. Chọn Vị trí 1 để đưa ảnh lên đầu. Dải ảnh cuộn đến vị trí mới, focus theo ảnh vừa chuyển. Không thay ảnh của bài đã đăng.

| Kiểm tra | Ảnh hoặc kết quả |
|---|---|
| Đổi 2 → 1 → 2 → 1 ở 390 px | [Edge](edge-reorder.png), [Chrome](chrome-reorder.png) dùng phím mũi tên. [Firefox](firefox-reorder.png), [WebKit](webkit-reorder.png) chọn giá trị qua Playwright. Mỗi bước kiểm đúng ảnh ở vị trí mới, focus và vùng bấm. |
| Lưu nháp, tải lại, mở mô tả | [Hội An ở đầu, Đà Lạt ở sau](edge-descriptions.png). Kiểm thứ tự tệp và từng mô tả ở cả bốn trình duyệt. [WebKit sau khi sửa bộ kiểm thử](webkit-descriptions.png). |
| Xem trước, đăng Chỉ mình tôi | [Gặp lỗi 503 ở một ảnh](edge-retry.png). Chưa tạo bài. Thử lại thành công, một tệp gửi 3 lần gồm hai lượt lỗi, tệp còn lại gửi 1 lần. Mỗi trình duyệt tạo đúng một bài trong hệ thống thử. |
| Mở bài đã tải lại | Xác minh thứ tự ID trên máy chủ, mô tả và nội dung từng tệp đọc bằng phiên của tác giả. So SHA-256 của tệp WebP với bản nháp đã xử lý trước khi đổi thứ tự. Không so với ảnh gốc trước bước loại siêu dữ liệu. |
| Năm ảnh ở 350 px, tối và giảm chuyển động | Chuyển ảnh Hạ Long từ cuối lên đầu rồi đưa xuống cuối. Kiểm hai đầu dải, đúng thứ tự sau đảo chiều. [Edge](edge-five.png), [Chrome](chrome-five.png), [Firefox](firefox-five.png), [WebKit](webkit-five.png). |

## Hai lỗi phát hiện trong lần thử đầu

- [Báo cáo cũ](initial.json) và [nguyên nhân WebKit không tải ảnh tạm](webkit.md). Ca mới cho phép ảnh blob của đúng trang thử. Không nới quyền kết nối bên ngoài.
- [Nền sáng](thin-ring.png) và [nền tối](thin-dark.png) chỉ có viền mảnh ở đáy vì kế thừa kiểu nhập liệu. Tách bộ chọn khỏi quy tắc đó, dùng viền 3 px dịch vào trong 4 px. Kiểm qua CSS và pixel thật.

[Độ tương phản trên tám ảnh](contrast.json). Đo dọc cạnh trái bộ chọn đầu, x từ 16 tới 27 tại y = 451 cho ảnh reorder và 383 cho ảnh five. Mỗi mẫu có ba pixel màu viền liên tiếp. So pixel giữa với nền ở x = 36. Trong vùng chữ x = 50–106, y ± 10, lấy màu nét có độ tương phản cao nhất với nền để giảm ảnh hưởng khử răng cưa. Dùng độ chói tương đối sRGB. Nhỏ nhất 4,50 trên 1 cho viền và 10,35 trên 1 cho chữ. Đây là mẫu cục bộ của điều khiển mới. Chưa xác nhận toàn trang, trình đọc màn hình hoặc menu hệ thống khi bung trên điện thoại thật.

Cả bốn phiên kết thúc không có lỗi trang. 28 yêu cầu Firestore Listen bị ngắt khi chuyển tài liệu, gồm 8 Edge, 8 Chrome, 4 Firefox và 8 WebKit. Không có ca ngắt được ghi ngoài lúc chuyển tài liệu trong báo cáo này. Kiểm riêng tín hiệu thu hồi trong [hồ sơ thay trang](../typing/README.md).
