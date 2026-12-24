# M9 · Hôm nay và lịch mang theo

Ngày 24/12/2026. Thử web cục bộ với tài khoản mẫu, Edge và Firebase Emulator. Bản 9f93da15 gồm các thay đổi dưới đây. Những lượt hồi quy chạy trong khi phát triển, không cộng thành một lần chạy cùng SHA.

## H01 · Việc tiếp theo

So với chỉ lọc ngày bắt đầu và lấy điểm sắp tới, dùng giờ khởi hành cùng thời lượng đã khai báo để nhận diện hoạt động đang diễn ra. Không suy ra người dùng đã tới điểm, không tự ghi dấu ghé. Mất thêm phép tính cục bộ, không cần đọc thêm sổ hay vị trí. Nếu chưa nhập thời lượng, không đưa giờ tạm tính 60 phút vào trạng thái đang diễn ra. Giờ lặp và giờ không tồn tại không xác định được thời điểm nên không tự chọn một múi giờ thay thế.

- [Kịch bản qua đêm](overnight/report.json). [Trước chuyến](overnight/preparing.png) dẫn tới điểm thiếu ghim. [00:15 tại Đà Lạt](overnight/night.png) vẫn thấy xe 23:30, kèm điểm 08:00. Bỏ qua riêng rồi hoàn tác, [00:30 kết thúc](overnight/before.png). Dời ăn sáng 08:15 sang 09:15. [08:30 còn đang đi bộ](overnight/active.png), 09:00 chuyển sang ăn sáng.
- [Hai chuyến giao nhau](overnight/choice.png). Giữ lựa chọn sau tải lại. [Nếu trời mưa](overnight/rain.png) mở [đúng hai điểm](overnight/open.png). Từ chối định vị vẫn [nhập được điểm đi](overnight/manual.png). Lần thử có một yêu cầu định vị sau khi bấm, không gửi địa chỉ. Đóng bảng xóa điểm đi. Nếu người dùng mở chỉ đường, điểm đi và điểm đến sẽ chuyển sang Google Maps. Không mở dịch vụ thật trong QA.
- [Các giai đoạn và tắt dự báo](phases.json) · [Sang ngày tại Tokyo](midnight.json) · [Bỏ qua và thu hồi](skip.json). Bốn kiểm thử todayTiming với đồng hồ giả lập, có trường hợp đổi giờ mùa hè.

## H02 · Dữ liệu trên thiết bị

[Kiểm thử](offline.json) · [Đang chờ](after-350.png) · [Cần xử lý](conflict.png) · [Đã khóa](locked.png).

Một bản tải cho mỗi tài khoản trên trình duyệt, tối đa 24 giờ và không vượt hạn cấp quyền đã biết. Dung lượng trước khi tải tính phần nội dung người dùng chọn. Khi mở, hiển thị số byte của dữ liệu trước mã hóa, không tính phần trình duyệt và mã ứng dụng. Chỉ lưu các điểm đã chọn, địa chỉ và ghi chú chung nếu chọn, liên hệ tự nhập. Không lưu bản đồ, ảnh, xác nhận đặt chỗ hay sổ nhóm. Mất mạng không thể biết ngay lệnh thu hồi từ xa. Khi biết mất quyền, khóa và không tự gửi lại.

Có thể ghi chờ khoản riêng VND. Mỗi lần gửi cần người dùng chủ động xác nhận. Thử mất phản hồi, hai lần gửi cùng mã chỉ có một dòng. Đổi phiên bản bắt xem lại. Thử chặn người khác, Viewer, cấp quyền mới, đăng xuất, đổi tài khoản, hết hạn, hết chỗ lưu, thay bản tải lỗi và xóa bản tải. Chưa kiểm tra trên điện thoại thật trong lượt này.

## Chạy lại từ gốc repo

```powershell
$env:TRIPMATE_NEXT='overnight'
$env:TRIPMATE_STAGE='location'
pwsh -NoProfile -File .\src\scripts\preview-m5.ps1 -Smoke
Remove-Item Env:TRIPMATE_NEXT,Env:TRIPMATE_STAGE
foreach($case in 'phases','midnight','skip','offline'){
  pwsh -NoProfile -File .\src\scripts\check-m1.ps1 -Case $case
}
```

Còn ghép hành trình xuyên thiết bị, phân biệt đã đến với đã hoàn tất và làm rõ thời điểm kiểm tra dữ liệu trực tuyến.

## H01 · Đã đến và đã xong

[Kiểm tra](arrival/report.json) · [Đến nơi](arrival/arrived.png) · [Kết thúc](arrival/done.png). Một hoạt động từ 23 giờ 30 kéo dài qua hôm sau, thử khi đồng hồ 0 giờ 15. Lượt đầu nhãn giờ dễ bị hiểu là giờ đến thật. Sau ảnh kiểm tra, đã ghi rõ giờ theo lịch.

- Đã đến lưu một trạng thái riêng theo chuyến, ngày địa phương, hoạt động và mã thao tác. Không lưu tọa độ hay tạo kỷ niệm. Có thể hủy. Hôm nay ưu tiên điểm này cho đến khi kết thúc, hủy hoặc hết phạm vi ngày. Chỉ có một điểm đang đến mỗi lần. Vẫn có cách đánh dấu Đã ghé trực tiếp.
- Đã xong dùng check-in có kiểm tra phiên bản đến. Giữ nguyên phiên bản lịch nhóm. Qua thử tải lại, hủy, đánh dấu lại, hoàn tất, gửi lặp và hai lệnh cũ bị chặn 409. Bỏ qua điểm đã đến cần hủy trạng thái đến trước. Tài khoản ngoài nhóm không đọc được. Một lần ghé sau cả hai lượt gửi.
- Chạy TRIPMATE_NEXT=overnight, TRIPMATE_STAGE=arrival qua preview-m5.ps1 -Smoke. Không chạy ngoại tuyến. Trường riêng tùy chọn. Khi lùi bản, lùi giao diện trước, không sửa kỷ niệm đã ghi. Chưa thử máy khách cũ sửa cùng trạng thái đến với API cũ.

## Giờ cập nhật trên Hôm nay

f88299ac dùng thời điểm trình duyệt nhận lịch, hiển thị theo múi giờ chuyến và cho chủ động tải lại. Không tạo vòng thăm dò riêng. [Lượt phases](../m12/regression/phases.json) và [màn 350 px](../m12/regression/active.png). Không suy ra đây là thời điểm nhóm sửa lịch gần nhất. [Đi một mình](../m12/journeys/solo-review.json) xác minh đến nơi, ghi chi phí riêng, tải lại, hoàn tất và tạo nháp. [Lượt mạng yếu](../m12/regression/README.md) kiểm cả trường hợp mất phản hồi sau khi máy chủ đã ghi.
