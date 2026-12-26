# Chuyển cấu hình và quay lui

Bản thử đọc gói biên tập khi có cờ DISC, đúng dự án Firebase giả lập và bật biên tập. Mô hình chạy ở worker. Thay cờ bằng cách dừng preview rồi chạy lại cùng lệnh với tham số tương ứng. Không cần xóa bài, chứng từ, mục đã lưu hay lịch để tắt tính năng.

| Thành phần | Tắt | Quan sát cần có |
|---|---|---|
| Gói ý tưởng | `-GridOnly` | Bảng chung không còn thẻ ghi chú độc lập. Ghi chú kế thừa vẫn theo nguồn cũ |
| Xếp lại | `-StandardRank` | Quay về cách chấm DISC và ảnh ô lớn hơn. Không cam kết độ mới của lượt làm mới |
| Giao diện mới | `-ClassicUI` | Dùng cách mở đầu cũ. Liên kết bữa sáng được sửa để mở đúng ghi chú |
| Suy luận ảnh | `-Economy` | Không khởi chạy mã hóa ngữ nghĩa. Chữ, vùng và phép đo khung ảnh vẫn hoạt động |
| DISC-2 | `-Legacy -Examples` | Tắt gói, UI, xếp lại, phân bổ và suy luận chọn lọc. DISC vẫn hoạt động |
| Toàn DISC | `pwsh -NoProfile -File src/scripts/preview-m5.ps1` từ gốc với phiên mới không có cờ DISC | Cơ chế trước DISC, giữ đường lui M12 trong dự án |

Khóa nội dung cũ và lựa chọn quán không được gán lại. Với nguồn chỉ có trong gói mới, lúc tắt gói người dùng có thể thấy thông báo nguồn không còn khả dụng. Ghi chú riêng và dữ liệu lịch vẫn độc lập. Bật lại cùng khóa sẽ đối chiếu lại nguồn. Không sao chép phần nguồn đã bị rút vào bản lưu. Tệp lệnh preview tự dọn kho giả lập nên hai lần khởi chạy riêng không chứng minh di chuyển dữ liệu. Phải dựa thêm vào kiểm thử trên cùng kho, có số lượng trước/sau.

Khi lỗi nguồn, dùng `withdraw` trên bản nháp và xem lại cả đường dẫn riêng, tìm kiếm, bảng chung và mục đã lưu. Khi lỗi mô hình, chọn A. Khi lỗi xếp hạng, giữ lọc quyền và quay về cấu hình chuẩn. Nếu có nghi ngờ về quyền, tắt nhánh liên quan trước khi thử lại. Không thực hiện thao tác hạ tầng bên ngoài từ các lệnh này.

## Các phép kiểm giữ trạng thái

- [Cùng một kho, bảy biên nhận](journey/report.json). Trong tiến trình giả lập, tắt từng cờ `TRIPMATE_DISC_EDITION`, `TRIPMATE_DISC_RERANK`, `TRIPMATE_DISC`, khôi phục sau mỗi bước. Kiểm danh sách khi tắt gói, kiểm cổng DISC khi tắt toàn bộ. So ID, phiên bản, giờ và tên của hoạt động, hai ý tưởng và số biên nhận qua API trước và sau. Phép này chỉ kiểm cờ máy chủ và dữ liệu, không thay bản dựng UI trong khi đang chạy.
- [Nhập lại khi dùng DISC-2](checks/restore-v2.json) và [khi dùng DISC](checks/restore.json). Cả hai kiểm ngắt, tiếp tục, không tạo tác vụ trùng, giữ dấu lưu, thứ tự và chuyến.
- [Quản trị DISC-2](checks/admin.json) kiểm người dùng thường, người vận hành trước khi cấp quyền, hạn chế nội dung, khiếu nại và thu hồi. [Thử cấu hình](checks/policy.json) xác nhận thứ tự thực của hai trang đầu 20 và 8 thẻ đúng dự kiến, khôi phục phiên bản trước, loại phản hồi cũ, chặn và rút quyền. Lặp lại với [quản trị DISC](checks/admin-legacy.json) và [cấu hình DISC](checks/policy-legacy.json). Đây là quyền tạm của tài khoản giả lập.
- [Tắt ưu tiên trong hai phiên](checks/d2-operations.json) xóa tín hiệu học và phản hồi trong bản mới. Tắt riêng giao diện, xếp hạng hoặc gói không vô hiệu điều kiện cấp phép của DISC-2. Thử `-Legacy` dùng chính sách cũ, ở kho giả lập tách biệt. Không chuyển người thật về chính sách cũ bằng lệnh thử.
- [Hồi quy hành trình M12](checks/d2-m12.json) kiểm kết nối với tính năng có trước cả khi web DISC-2 đang bật. Việc tắt toàn bộ ở máy chủ không mô phỏng phát hành đồng thời nhiều vùng.
