# M7 · Khám phá và Cộng đồng

[Tiến độ chung](../PROGRESS-M12.md) · [Phạm vi M7](../MASTER-M6.1-M12.md#5-m7--khám-phá-cộng-đồng-và-hệ-thống-địa-điểm)

Các thay đổi sau bản phát hành 5f4f1082 chỉ có trên máy. Mã nguồn chính ở 59227c89, f9decadf và ed2964da. Bằng chứng dùng Edge, tài khoản giả lập cùng Auth, Firestore và kho ảnh thử riêng. Chạy từng ca từ gốc bằng PowerShell.

```powershell
foreach ($case in 'area','choices','reading','costs','watch','topics','advice','sequence') {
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

Cần kiểm lại phạm vi tìm trong vùng khi có nhiều trang, liên kết cẩm nang ghé lại cùng nơi, điều kiện phân phối, báo cáo và thu hồi ở từng bề mặt. Chưa chạy hết ma trận kết hợp thêm trải nghiệm, lưu bài và bỏ lưu nơi, mạng chậm, trở về từ nhiều lớp. D03 và D04 có các ca riêng bên dưới. Chưa chốt toàn bộ M7.

## Hồi quy trước khi thêm mẫu chi phí

Lượt chạy ngày 24/12/2026 phát hiện ca hai người duyệt lại cùng nơi gửi cả hai lệnh thiếu xác nhận, cả hai cùng nhận 409. Bổ sung kiểm tra sai mã và thiếu mã ở phiên bản hiện hành, so lịch trước/sau khi bị từ chối và gửi kèm đúng mã ở lượt tranh ghi. Giữ yêu cầu một lệnh thành công, lệnh còn lại báo xung đột và chỉ tăng một phiên bản. Lượt chạy lại với Auth và Firestore giả lập đạt 141 ca web, 8 ca Node, 126 ca API và kiểm tra đồng bộ hợp đồng. Lượt Rules riêng đạt 9/9. Chạy lại sau các thay đổi tiếp theo để kết luận trên bản cuối.

## M7-D04 · Khoảng chi phí tự khai

Bản fe7833f0. Tùy chọn cho bài chữ, bài ảnh, cả khi sửa. [Xem trước](costs/preview.png), [đã đăng](costs/posted.png), [sửa ở 320 px](costs/edit.png), [mở rộng người xem](costs/audience.png). Người viết nhập số trên màn hình. Không truy vấn sổ, không tạo chi phí hoặc nợ từ bài đăng. Đổi tiền tệ xóa hai số tiền để tránh đổi đơn vị ngầm. Bản nháp theo tài khoản dùng thời hạn cũ. Khi mở rộng người xem, bỏ khoản cũ và từ chối đính kèm khoảng mới trong cùng lần sửa. Có thể chia sẻ lại sau khi đã kiểm tra người xem.

[Ca costs](costs/report.json) chạy theo lệnh ở đầu trang. Dấu phẩy 10,55 và dấu chấm 15.50 cho USD, từ chối số lẻ vượt độ chính xác và khoảng đảo. Lưu nháp, tải lại, xem trước, gửi, sửa riêng số ngày, xóa, gửi lặp, yêu cầu cũ 409, người khác sửa 404, tám thân yêu cầu sai 422 kể cả chèn nợ và mã chuyến. Bài ảnh qua hàng đợi giữ 500.000–700.000 VND cả chuyến, 2 người, 1 ngày. Giới hạn kỹ thuật thử nghiệm 1 tỷ đơn vị, 10.000 người và tối đa 366 ngày, không quy đổi tiền. Chưa đo giới hạn sản phẩm cho các nhóm lớn.

## M7-D04 · Theo dõi câu hỏi

Bản 9c07fa9d. [Nút theo dõi](watch/watch.png) đặt trong bài hỏi đáp. [Danh sách cá nhân](watch/reply.png) ở Đang theo dõi, chỉ đọc khi mở. Không gửi thêm thông báo. Mỗi lần tải, bộ đọc kiểm tra bài gốc, quyền nhóm, chặn hai chiều và tác giả. Mỗi trang tối đa tám liên kết của người đọc. Mẫu phản hồi lấy một nội dung còn đọc được trong ba mục gần nhất. Mở thảo luận để đọc thêm. Nếu cả ba đã ẩn thì không suy ra bài không có trả lời. Theo dõi riêng với lưu bài. Bản xuất chỉ có ID người dùng từng theo dõi và thời điểm.

[Ca watch](watch/report.json) chạy ba tài khoản. Từ chối bài đánh giá và bài riêng. Theo dõi lặp giữ một dòng. Gửi lại câu trả lời, chặn người trả lời, nạp lại để kiểm tra không còn đoạn trích. Mở được câu cũ ở trang hai sau chín câu mới. Xóa bài, chặn tác giả, kiểm tra không còn nội dung và vẫn bỏ theo dõi được. [Trước](watch/before.png) tám dòng trống đẩy phần còn lại ra ngoài màn hình. [Sau](watch/revoked.png) gộp thành một dòng ghi số lượng và cho bỏ theo dõi những câu không hiện trong các trang đã mở. Không có thao tác tự động xóa theo dõi. Cần đo riêng số đọc khi danh sách có nhiều nhóm kín.

## M7-D03 · Chủ đề và phạm vi điểm

Bản ae6030c3, ca topics. Trước đó giao diện trộn thứ tự đánh giá theo mã công khai, mặc định hiển thị ba bài và chưa cho xem theo chủ đề. Giữ quy tắc tính trung bình khi hết trang. Chỉ xếp lại các bản đánh giá đã đọc được theo thời điểm cập nhật. Tổng quan giới hạn hai mẫu mỗi mục, mục hỏi đáp và đánh giá lọc độc lập theo từ khóa. Khi quay về chỉ dùng tên chủ đề và độ sâu để tải lại. Không ghi nội dung riêng vào lịch sử điều hướng.

[Trang đầu](topics/sample.png) thử với 21 tác giả giả lập ở Hai Café. Có 20 đánh giá đã đọc, chưa hiện điểm. Tải thêm đúng một kết quả rồi mới hiện 4/5 cho 21 đánh giá, gồm 7 đánh giá mỗi mức 3–5 sao. [Lỗi lần đầu](topics/before.png) bỏ dấu tiếng Việt làm lẫn “đông” với “đồng”. Với từ đơn giữ dấu khi đối chiếu, cụm nhiều từ chấp nhận bỏ dấu. [Sau sửa](topics/filtered.png) khớp đúng 7/21. [Hỏi đáp](topics/question.png) có 1/3 câu về đi lại. Mở câu hỏi rồi [quay về](topics/return.png) giữ đúng hai bộ lọc. [Kết quả](topics/report.json) ở 390 và 320 px. Giới hạn bộ lọc từ khóa là có thể sót cách diễn đạt khác và các trang chưa tải.

## M7-D04 · Mẹo và lưu ý cá nhân

Bản fbc3e70c, ca advice. Với một mẹo hoặc lưu ý, tác giả chọn tháng trải nghiệm và có thể chọn ngày kiểm tra lại. Đánh giá có thể thêm mốc này, giữ số sao độc lập. Chỉ lưu tháng trải nghiệm, không suy từ lịch, GPS hoặc dấu ghé riêng. [Bản xem trước](advice/preview.png) và [bài](advice/posted.png) có nhãn cá nhân, cảnh báo khi qua ngày nên kiểm tra lại. Ngày này có tính nhắc nhở theo lịch của người đọc, không tự xác nhận hoặc gỡ bài. Gỡ dữ liệu trải nghiệm khi mở rộng đối tượng của bài đã đăng.

[Ca hai người](advice/report.json) xác nhận giữ tháng và ngày qua thay đổi đối tượng của nháp, lưu, tải lại. Người dùng [xác nhận riêng](advice/audience.png) trước khi gửi tiếp. Kiểm tra giao diện và API với mốc không hợp lệ, ngày quá sớm, tháng tương lai, trường tự gắn nhãn xác minh, sai loại, sửa mốc và đổi từ riêng tư ra công khai. Sau ảnh này đã rút gọn nhãn xác nhận cho trường hợp chỉ mình tôi.

## Kết quả tự động

Lượt chạy cho phần chủ đề qua 143 ca web, 8 ca Node, 126 ca API và 9 ca Rules. Không dùng lượt đó thay cho hồi quy phần trải nghiệm và lịch trình bổ sung sau đó.

## M7-D04 · Danh sách, nhật ký và lịch trình

Bản 9361b395, ca sequence. Từ hai đến tám địa điểm danh mục đã gắn, dùng lại bài chữ hoặc ảnh hiện có, thêm thứ tự, ghi chú theo từng mã nơi và ngày với mẫu lịch trình. Tác giả có thể điều chỉnh trước đăng, xem trước, lưu nháp, sửa ghi chú hoặc bỏ trình bày riêng sau đăng. Khi mở rộng người xem, gỡ ngày và ghi chú riêng. Chưa cho đổi tập địa điểm trên bài đã đăng. Ảnh và mô tả thuộc bài, không tự gán từng ảnh cho một điểm.

[Soạn](sequence/compose.png) nhật ký, chuyển Chùa Cầu xuống dưới Hai Café và kiểm ghi chú đi theo, đổi sang lịch hai ngày. Bắt lỗi ngày lùi. [Xem trước](sequence/preview.png) sau mở lại bản nháp. [Lần đầu](sequence/before.png) tên địa điểm và tiêu đề lặp hai lần, [sau sửa](sequence/posted.png) cùng dòng 320 px có hành động lưu độc lập và thêm vào lịch, không tràn ngang. Kiểm tra bấm lưu riêng một địa điểm. [Bản sao](sequence/plan.png) giữ thứ tự 1,2,2 với ba điểm, không kèm ghi chú. Kiểm tra hai tài khoản, thứ tự mã sai 422, bài riêng 404 và sau rút bài 404, bản sao trước đó giữ đủ ba điểm. [Số liệu](sequence/report.json).

## M7-D04 · Hai tab theo dõi cùng một câu

Bản c03feeca. Trước khi bổ sung phiên bản, một lệnh bỏ theo dõi cũ có thể xóa lượt theo dõi mới. Giữ mã thao tác theo từng tài khoản và kiểm mã phiên bản trước khi gỡ. [Ca watch sau sửa](watch/race.json) dùng hai phiên đăng nhập cùng tài khoản. Phiên B bỏ theo dõi rồi theo dõi lại. Phát lại lệnh gỡ cũ không thay đổi lựa chọn, cùng mã với nội dung khác nhận 409. Phiên A nhấn bỏ theo dõi trên màn hình cũ nhận 409. Nạp lại vẫn theo dõi. Chạy tiếp qua chặn và thu hồi. Đã lưu dấu vết lệnh để chống phát lại, chưa đo chi phí lưu trữ trên dịch vụ thật.

## M7-D01 · Khi tùy chọn gặp lỗi

Bản b528199e, ca outage. Chặn riêng GET /v1/account/discovery và mô phỏng lỗi 503 trong trình duyệt. Các danh sách lấy từ máy chủ giả lập. [Trước](outage/before.png) trang trống với cảnh báo chung. [Sau](outage/failure-state.png) cho phép thử lại hoặc chủ động xem [riêng địa điểm](outage/catalog.png) với cảnh báo chủ đề đã ẩn có thể xuất hiện. Không phát bài cá nhân hay cẩm nang trong lựa chọn tạm, không ghi tùy chọn, tải lại trang cần chọn lại. [Sau khi khôi phục](outage/recovered.png) và [báo cáo](outage/report.json).

## Kiểm bổ sung M12

Chọn bảng so sánh ngay trong câu hỏi thay cho mở lần lượt từng địa điểm và quay lại bài. Khi có hai nơi đã gắn, một lần mở tải tối đa hai hồ sơ. Đổi một bên chỉ tải lại bên đó. Tên dẫn về trang nơi, không sao chép thông tin sang bài. Khi trang bị ẩn thì bỏ phần đã tải. [Trước](../m12/journeys/compare-before.png) và [sau](../m12/journeys/compare-after.png) ở 320 px. [Ca watch-compare](../m12/journeys/compare-after.json) kiểm nguồn và ngày, giá thiếu, quyền đọc khi gỡ bài, đổi một trong ba địa điểm. Đã kiểm lại điều kiện phân phối cẩm nang, hai lần ghé, báo cáo, rút bài và hai dấu lưu qua [các ca E](../m12/journeys/README.md).

### Bốn kết quả trên tablet

Với từ khóa Đà Lạt, bộ lọc Địa điểm ở 768 px, [lưới cũ](area/tablet-before.png) có một thẻ ở hàng cuối. [Lưới mới](area/tablet-after.png) giữ thứ tự đọc với hai cột. [Kiểm lại](area/tablet.json) tại 768, 820, 1280 và 390 px lần lượt có 2, 2, 4 và 2 cột. Không có tràn ngang. Tái hiện bằng ca area-tablet.
