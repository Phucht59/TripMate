# Từ một bức ảnh tới buổi sáng ở Đà Lạt

Ba đoạn ghi màn hình cùng một chuyến thử ngày 26–27/12/2026. Mở từng tệp WebM trong trình duyệt. Đoạn 1 và 2 quay ở 1440 × 900 px. Đoạn 3 dùng cửa sổ 350 × 844 px trên Windows. Không có âm thanh.

1. [Từ bài viết tới Ý tưởng](01-idea.webm). Từ kết quả Khám phá, Linh đọc bài của An rồi mở Hồ Xuân Hương. Ngày 28/12 nằm ngoài chuyến. Đổi sang 26/12 lúc 08:00 thì trùng bữa sáng. Linh bỏ ngày giờ, lưu hồ vào Ý tưởng.
2. [Dời bữa sáng](02-schedule.webm). Linh chọn 08:00, chủ động giữ lịch trùng rồi mở lại lịch để xử lý. Xem hai giờ gợi ý sau 45 phút bị trùng. Chọn 09:15 với giả định di chuyển 15 phút. Sau khi lưu và tải lại, cảnh báo biến mất và giờ cũ còn trong lịch sử.
3. [Hôm nay trên màn hình nhỏ](03-today.webm). Lúc 07:40 ngày 26/12, hồ là điểm kế tiếp. Xem giờ ăn sáng đã đổi, đánh dấu Đã ghé, hoàn tác rồi tải lại. Kiểm tra đường dẫn chỉ đường trong mã, không mở dịch vụ bên ngoài.

[Nhật ký kiểm thử](result.json) bao gồm cả các bước ngoài khung hình. Bắt đầu bằng việc tạo chuyến và bữa sáng lúc 08:15. Kiểm tra lưu và bỏ lưu ba loại nội dung, tìm bằng ba cách gõ. Giữa đoạn 2 và 3, chọn chuyến trong Hôm nay, tải lại, đổi đồng hồ thử rồi kiểm tra năm kích thước. Sau đoạn cuối, kiểm số tiền rỗng, âm, bằng 0, sai định dạng và lưu riêng 125.000 ₫. Tài khoản thứ hai bị từ chối mở chuyến riêng.

## Cách kiểm tra

Từ src trên máy đã chuẩn bị như [hướng dẫn M5](../README.md), cần thêm FFmpeg đi kèm Playwright đã cài cục bộ. Chạy tuần tự, không cần tài khoản thật.

```powershell
./scripts/check-m1.ps1 -Case flow -RecordJourney
node scripts/check-m5-journey-video.mjs
```

Đoạn phim được ghi sau bước đăng nhập. Dữ liệu thử, đồng hồ cố định và các lần dừng để đọc phục vụ minh họa. Dấu chỉ thao tác do trình quay hiển thị. Không dùng thời lượng để suy ra hiệu năng sản phẩm. Ảnh có nguồn trong [hồ sơ địa điểm](../places15/README.md). Chỉ dùng bằng chứng nội bộ.

[Phát lại](playback.json) trong phiên Edge riêng, chỉ cho phát tệp trên máy. Kịch bản phát ở tốc độ gấp đôi, xác minh đã tới cuối và đúng kích thước, kiểm số khung hình và thử tua tới 25%, 50%, 75%. Khung bị bỏ ở lượt phát này là số do bộ giải mã báo khi phát nhanh.

23/12/2026 · Mã ứng dụng fc2106e6, kịch bản 676822ae. Lượt đầu chạy -Case flow -RecordJourney có nhãn kỹ thuật của trình quay. Ba tệp tại đây dùng lượt thứ hai sau khi tắt nhãn đó. Chạy lại cùng kịch bản với --flow --record-journey --reuse trên cùng bản dựng, khởi động lại Auth và Firestore Emulator cho dự án demo-tripmate-foundation. Mỗi tệp đã phát tới cuối, lần lượt 17,16 giây, 16,52 giây và 9,92 giây. Phát thử ở tốc độ 2× có 4 khung bị bỏ trên 434 ở đoạn đầu, 0 trên 418 và 0 trên 253 ở hai đoạn còn lại.
