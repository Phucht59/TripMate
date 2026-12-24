# M8 · Kiểm tra lịch và thay đổi có xem trước

## M8-L02 · Tám hoạt động liên tiếp

Nhánh Tripmate_beta2, bản 5eca6447. Tạo chuyến QA Đà Lạt 26–27/12/2026. Tám hoạt động, mỗi hoạt động 30 phút từ 08:00, không chồng nhau. Thiếu ghim ở Ăn sáng. [Trước](day/before.png), [kết quả gốc](day/before.json) ghi bốn giờ hoạt động và bảy chặng chưa có thời gian, dữ liệu cảnh báo bằng false. Hai kiểm thử mới thất bại trên cách tính cũ.

[Hiện tại](day/day.png), [kết quả](day/report.json) ghi cảnh báo vì có ít nhất tám điểm và chưa thấy khoảng nghỉ 30 phút. Đây là ngưỡng nhắc thử nghiệm. Vẫn giữ cảnh báo khi tổng thời lượng hoạt động và di chuyển từ mười giờ. Chỉ tính phần trống giữa giờ kết thúc muộn nhất của nhóm trước và giờ bắt đầu tiếp theo, trừ thời gian chặng có dữ liệu. Tách chặng chưa rõ, điểm thiếu ghim, giờ chưa xếp, khung mở cửa chưa nhập, thời lượng tạm tính 60 phút. Không coi khoảng trống là thời gian chắc chắn được nghỉ.

Lượt đầu mở đúng hoạt động nhưng [còn gập địa điểm](day/collapsed.png). Sửa để mở thẳng [chọn ghim](day/edit.png) đúng điểm, có tên chặng trước và sau trong cảnh báo. Thử ở Edge 390 px. Sáu kiểm thử dayReview đạt, typecheck và lint đạt ở lượt thay đổi tính toán. Lượt constraints khởi động đúng lúc hợp đồng ca trễ đang được thay nên gặp lỗi import, chạy lại sau khi module sẵn sàng đã đạt.

Từ gốc repo, chạy tuần tự trên dữ liệu giả lập.

```powershell
$env:TRIPMATE_NEXT='day'
pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
Remove-Item Env:TRIPMATE_NEXT
pwsh -NoProfile -File .\src\scripts\check-m1.ps1 -Case constraints
```

Còn kiểm tra ràng buộc giữa nhiều ngày, nhu cầu tiếp cận, dự toán và đặt chỗ. Chưa chốt M8.

## M8-L03 · Trễ 45 phút

Bản 01bab617, ca delay thay cho day ở lệnh trên. Lúc 07:40 theo giờ Đà Lạt 26/12/2026 trên cả máy chủ thử và Edge. [Kết quả](delay/report.json). Hoạt động 06:00 đã qua. Đi bộ 08:00, Ăn sáng 09:15, vé cố định 11:00. Thử 15 phút mỗi chặng thì [chặn vì lỡ vé](delay/locked.png). Giả định 0 phút giữa điểm do người dùng nhập, [dời cả phần sau](delay/shift.png) cho 08:45 và 10:00. Tận dụng khoảng trống cho 08:45 và 09:45. Giữ nguyên vé và lịch đã qua.

Phiên hai khóa bữa sáng sau khi mở xem trước. Phiên đầu [giữ 45 phút và phải tính lại](delay/conflict.png), không ghi đè. Kiểm tra mã lệnh khi gửi lặp, từ chối giả mạo giờ, từ chối sửa hoạt động đã kết thúc, hoàn tác bằng giao diện và từ chối hoàn tác khi đã tăng phiên bản. [Lịch mới](delay/changed.png), [Hôm nay](delay/today.png) và [mở báo trễ từ Hôm nay](delay/from-today.png). Chín kiểm thử dayReview và delay đạt. Thử khung 390 và 320 px. Chưa hỗ trợ trong cùng hộp thoại thay thế do mưa, rút ngắn, đổi ngày hoặc bỏ bớt điểm. Số phút dự trù nhập chung cho các chặng khác điểm.
