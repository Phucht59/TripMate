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

## M8-L04 · Đặt chỗ cá nhân

Bản 6ef7d8b8, ca booking trên Edge 320 px. [Kết quả](booking/report.json) · [Liên kết hai ngày](booking/links.png) · [Kiểm tra cọc và đợt trả](booking/payment.png) · [Đã lưu](booking/saved.png). Phòng tổng 600.000 đồng, cọc 200.000, đợt trả 400.001 bị chặn. Đổi lại 400.000, lưu, gửi lặp và thử hoàn 100.000. Sổ chi vẫn rỗng. Chặn ID hoạt động lạ, ngày trả không hợp lệ, giờ không tồn tại, tài khoản khác đọc, trường URL lạ và bản sửa cũ.

So sánh đưa ảnh và dự toán vào lịch dùng chung với lưu ở hồ sơ chuẩn bị riêng. Cùng một phòng hai ngày, phương án riêng cần mở thêm chi tiết nhưng giảm dữ liệu tải trong lịch và chỉ đọc ảnh khi chủ hồ sơ yêu cầu. Hạn mức tải dùng chung với kho ảnh hiện có. [Mở ảnh](booking/photo.png) sau khi lưu mô tả. Chỉ hỗ trợ một ảnh xác nhận, nén theo quy trình WebP của kho riêng. Chưa hỗ trợ PDF đầu vào. Gỡ liên kết chặn đọc ngay. Xóa vật lý còn tùy dịch vụ, nếu lệnh xóa lỗi thì đánh dấu chờ xử lý. Khi [kho báo 503](booking/unavailable.png), thông tin phòng vẫn còn. Không cấp quyền album nhóm, không đưa ảnh vào PDF. Tên người phụ trách là ghi chú riêng. Bật bằng chế độ chuẩn bị trên emulator.

Lượt hồi quy khi tích hợp booking gồm 148 kiểm thử web, 8 Node, 126 API và kiểm đồng bộ. Lượt Rules 9/9. Ca prep và offline độc lập đạt. Ba kiểm thử bổ sung cho tiền lẻ, múi giờ và quyền riêng được chạy riêng. Chưa chạy lại tất cả các ca ở cùng một SHA.

## M8-L03 · Hoạt động dự phòng

Bản 7b9cdaee, ca alternative. [Kết quả](alternative/report.json) · [Trùng giờ](alternative/overlap.png) · [Lưu phương án](alternative/link.png) · [Khóa vừa thay đổi](alternative/locked.png) · [Xem trước](alternative/preview.png) · [Lịch mới](alternative/changed.png).

Thử đi bộ ven hồ lúc 08:00 và ăn sáng 09:15. Xưởng gốm cần 90 phút bị trùng. Bảo tàng 60 phút đặt được. So với chèn thêm một bản sao vào 08:00 rồi ẩn khỏi lịch, việc liên kết một Ý tưởng giữ một ID cho mỗi điểm và chỉ ba hoạt động có lịch. Không đọc thêm danh sách điểm hoặc tải tuyến mới khi chọn ý tưởng. Đổi lại cần lưu điểm dự phòng trong Ý tưởng trước khi liên kết. Giờ mở cửa chưa rõ được ghi rõ. Chưa tính thời gian di chuyển mới trong hộp đổi. Gỡ chặng không còn đúng hai đầu để tính lại.

Đồng hồ giả lập 07:40 tại Đà Lạt ngày 26/12/2026. Từ chối thay điểm 06:00 và thao tác của bạn đồng hành. Editor khóa khi chủ chuyến đang xem, lưu trả 409 và yêu cầu xem lại. Sau khi mở khóa, chủ chuyến xác nhận thay điểm. Giữ nguyên ghi chú theo ID. Điểm cũ quay về Ý tưởng. Editor không thể dùng quyền hoàn tác của chủ chuyến. Hoàn tác của chủ chuyến trả lịch và liên kết cũ, không nhận lại yêu cầu dùng phiên bản trước. Hai kiểm thử bổ sung kiểm tra giờ khóa, vé theo giờ, cuối ngày và thời lượng.

## M8-L02 và L04 · Dự toán theo ngày

Lượt booking mobile 320 px trên bản bổ sung sau 7b9cdaee. [Nhận phòng](booking/day-0.png) tính 600.000 đồng. [Trả phòng](booking/day-1.png) cho biết đã tính ở ngày đầu. Khi người dùng mở phần dự toán riêng mới đọc thông tin thời gian và tổng tiền theo liên kết. Không chuyển mã, liên hệ, ghi chú, người phụ trách, đường dẫn hoặc ID ảnh qua truy vấn này. Khi đổi lịch, [ô kết thúc từng bị cắt](booking/dates-before.png). [Hai ngày hiển thị trọn sau sửa](booking/dates.png), giờ phòng và đợt thanh toán giữ nguyên. Số dự kiến chưa bù trừ với khoản đã ghi thực tế.

## M8-L03 · Điều chỉnh thêm khi trễ

Lượt delay với TRIPMATE_STAGE=adjust trên màn hình 320 px sau 653e36bc. [Kết quả](adjust/report.json). So với chỉ dịch chuyển toàn bộ lịch 45 phút và bị chặn ở vé 11:00, thử [rút đi bộ còn 30 phút](adjust/shorten.png), [chuyển bữa sáng sang 27/12](adjust/later.png), [đưa về Ý tưởng](adjust/skip.png) và [đổi thứ tự](adjust/swap.png). Ba phương án đầu dự trù 15 phút mỗi chặng. Khi đổi thứ tự, người thử nhập 0 phút. Không phải số liệu giao thông.

Mỗi lần chọn một điều chỉnh. Điểm đã qua, vé và khóa giờ được giữ. Gỡ giờ mở cửa cũ khi chuyển ngày hoặc đưa về Ý tưởng và nêu rõ trước khi xác nhận. Bốn lần hoàn tác trả đúng ngày, giờ và thời lượng. Từ chối chỉnh điểm ưu tiên, khóa và vé có cửa sổ đúng bằng thời lượng. Năm kiểm thử delay, lượt hồi quy delay ban đầu và lượt adjust chạy tách biệt. Chưa đo lại tuyến thật hay tự chuyển đặt chỗ cá nhân. M8 còn các ca lịch qua đêm, tác động đến việc nhóm và kiểm tra xuyên nhiều thiết bị.

## L01 và các ca liên mốc

- Tạo từ gợi ý chưa chốt ngày, từ đề xuất nhóm hoặc một phần cẩm nang. [Hai ý tưởng không gắn tọa độ](../m12/journeys/restored.png) và [đổi lịch, chọn một điểm](../m12/regression/remix.json).
- Tại Đà Lạt, [08:15](../m12/regression/slot.json) trùng 45 phút. Lịch sử trên Hôm nay ghi thay đổi sang 09:15. [08:00 từ Đã lưu](../m12/journeys/clash.png) trùng 60 phút. Không đặt hoạt động 60 phút vào 15 phút trống. Chọn 10:30 rồi kiểm lại sau tải trang. Kịch bản flow và visits-pair. [Chặng](../m12/regression/routecheck.json), [khóa và giờ cửa](../m12/regression/constraints.json), [qua ngày](../m9/overnight/report.json).
- [Chuyến bốn tài khoản](../m12/journeys/journey-review.json) dùng lệnh đóng chuyến tại API và phản hồi thật của máy chủ thử. Thông tin đặt chỗ và mã vé chỉ đọc theo tài khoản. [Thời gian cá nhân khi nhận việc](../m10/booking-task.png).
