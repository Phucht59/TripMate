# M7 · Khám phá và Cộng đồng

[Tiến độ chung](../PROGRESS-M12.md) · [Phạm vi M7](../MASTER-M6.1-M12.md#5-m7--khám-phá-cộng-đồng-và-hệ-thống-địa-điểm)

Các thay đổi sau bản phát hành 5f4f1082 chỉ có trên máy. Mã nguồn chính ở 59227c89, f9decadf và ed2964da. Bằng chứng dùng Edge, tài khoản giả lập cùng Auth, Firestore và kho ảnh thử riêng. Chạy từng ca từ gốc bằng PowerShell.

```powershell
foreach ($case in 'area','choices','reading') {
  $env:TRIPMATE_NEXT=$case
  pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
  if ($LASTEXITCODE) { throw $case }
}
Remove-Item Env:TRIPMATE_NEXT
```

## D01 · Tìm trong vùng

- So sánh tự lọc sau mỗi lần kéo và chờ bấm tìm. Cách thứ hai thêm một lần chạm, tránh danh sách nhảy trong khi đang di chuyển. Tính theo phạm vi của hình chiếu đang xem, trừ vùng thẻ phía dưới. Không thay tập ghim gốc để vừa lọc xong bản đồ không tự đổi tỷ lệ. Chỉ đưa vào bài và cẩm nang có ID gắn với các điểm nằm trong vùng đã tải. Không suy vị trí quán từ điểm cha.
- [Ba khung hình](area/report.json) · Bốn điểm Hội An, phóng tới mức tối đa còn một điểm trên 320 và 390 px, hai điểm ở 1440 px. Đóng mở bản đồ rồi trở về từ Hai Café giữ vùng và mức phóng. Kéo sang [Chùa Cầu](area/moved-320.png) chỉ đổi danh sách sau khi xác nhận. Không phát sinh GET /v1/places khi phóng, lọc và đóng mở bản đồ. Nền đường trực tuyến không khả dụng trong lượt thử này. Kiểm được phép chiếu và ghim, chưa kiểm độ khớp ảnh nền đường.
- [Thiết lập](choices/settings.png) · Dùng một bản ghi riêng của tài khoản thay cho việc lấy sở thích công khai của hồ sơ làm đồng ý cá nhân hóa. Mặc định tắt. Chỉ ưu tiên chủ đề được chọn trên danh sách được phép đọc, giữ quy tắc ẩn riêng và thứ tự tìm theo nhu cầu. [Nhãn lý do](choices/priority.png). Không ước lượng mức độ phổ biến.
- [Kiểm tra hai người](choices/report.json) · Bài đầu sau bốn nơi. Xác minh một yêu cầu lặp, xung đột phiên bản, dữ liệu mâu thuẫn, bản xuất độc lập, thứ tự cà phê, ẩn tác giả qua tải lại, vẫn mở theo quyền bằng URL trực tiếp, đặt lại và khôi phục. Sở thích tại beta2Accounts/{uid}/settings/discovery. Lệnh PUT so phiên bản trước khi ghi, GET cũng như xuất chỉ có phạm vi của chính người gọi.

## D02 · Đúng bài và ảnh

[Kiểm đường đọc](reading/report.json) · Từ “Hạ Long” mở bài rồi chọn ảnh ba, mở thảo luận và Back hai lần. [Lưới](reading/restored.png) giữ ảnh, từ khóa, focus và tọa độ đầu thẻ 321 px trước và sau. Chỉ tìm lại trên thẻ hiện còn quyền, không lưu nội dung bài. Khi ảnh sai, cho mở lại bài bằng một lần kiểm quyền mới. Sau xóa bài, lần kiểm lại trả 404, vẫn tới được tổng quan nơi. [Đoạn gợi ý mất](reading/note.png) và [chương sai](reading/chapter.png) đều có thông báo.

## Chưa chốt M7

Cần kiểm tra thêm phạm vi lọc khi phân trang, nội dung thưa và dày, thao tác theo từng chủ đề, liên kết cẩm nang nhắc lại cùng nơi, luồng thêm trải nghiệm kết hợp lưu và thu hồi. D03 và D04 còn thiếu phần kiểm tra và triển khai mới, gồm các mẫu viết theo mục đích, chia sẻ chi phí có phạm vi, theo dõi câu hỏi, danh sách và nhật ký. Chưa kiểm đủ cổng nghiệm thu M7.

## Hồi quy trước khi thêm mẫu chi phí

Lượt chạy ngày 24/12/2026 phát hiện ca hai người duyệt lại cùng nơi gửi cả hai lệnh thiếu xác nhận, cả hai cùng nhận 409. Bổ sung kiểm tra sai mã và thiếu mã ở phiên bản hiện hành, so lịch trước/sau khi bị từ chối và gửi kèm đúng mã ở lượt tranh ghi. Giữ yêu cầu một lệnh thành công, lệnh còn lại báo xung đột và chỉ tăng một phiên bản. Lượt chạy lại với Auth và Firestore giả lập đạt 141 ca web, 8 ca Node, 126 ca API và kiểm tra đồng bộ hợp đồng. Lượt Rules riêng đạt 9/9. Chạy lại sau các thay đổi tiếp theo để kết luận trên bản cuối.
