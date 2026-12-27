# TripMate · Dùng thử từ tìm điểm đến lập chuyến

[Mở ảnh trước và sau](index.html) · [Xem thao tác với dấu +](quick-create.webm) · [Đọc kết quả kiểm thử](checks.json)

Trên khung điện thoại, TripMate làm tốt việc biến địa điểm đã lưu thành lịch đi chung. Điểm yếu dễ gặp nhất trong lần thử này là mất ngữ cảnh khi đổi ý. Hai thao tác rất ngắn, hủy chọn điểm và chuyển về chuyến đang đi, từng buộc người dùng phải tự nhớ mình đang xem gì. Khi thư viện lớn hơn, người vừa chọn xong còn phải cuộn qua chính danh sách đó thêm lần nữa.

Đối chiếu ngày 27/12/2026 với phiên bản `297d028f` trên nhánh `Tripmate_beta2`. Dữ liệu thử nằm trong Firebase giả lập. Các thao tác dùng giao diện web thực của dự án và có đối chiếu kết quả ghi trên máy chủ thử. Một số bước tạo dữ liệu nhóm, nhận lời mời, bỏ phiếu và kiểm tra quyền dùng API giả lập. Không đăng nội dung lên tài khoản thật, không thu thập thêm lịch sử hành vi.

## Những gì đã sửa

| Tình huống | Điều quan sát được | Cách xử lý và kiểm tra |
|---|---|---|
| [Mở dấu +](index.html#create) | Trên khung 390 × 844, menu cũ chiếm 352 × 304 px. Mỗi lựa chọn có hình nhiều màu, nhãn và dòng giải thích. Toàn trang bị phủ tối. | Giữ đủ bốn chức năng trong bảng 256 × 214 px. Mỗi hàng cao 50 px, một biểu tượng nét đơn và một nhãn. Bỏ lớp phủ tối. Nút + và thanh dưới dùng chung hiệu ứng kính nhẹ. Phần nền ngay sau chữ đục hơn để dễ đọc khi trình duyệt không làm mờ nền. Chế độ giảm độ trong suốt tắt hiệu ứng ở cả ba vị trí. |
| [Lọc Đã lưu rồi chọn điểm](index.html#choose) | Tìm “Đà Lạt” rồi chọn điểm dừng làm mất từ khóa. Đổi sang “Hội An” rồi [hủy](index.html#cancel) cũng không trở lại kết quả cũ. | Tách bộ lọc thư viện và tìm kiếm tạm khi chọn điểm. Trở về từ màn xem trước vẫn có lựa chọn và từ khóa tạm. Hủy thì khôi phục đúng từ khóa và loại nội dung ban đầu. |
| [Thêm vào chuyến](index.html#preview) | Với 24 nơi đã lưu, chọn một nơi rồi tiếp tục vẫn hiện lại toàn bộ danh sách trước ô chọn chuyến. | Đưa nơi đã chọn lên đầu cùng ảnh thu nhỏ. Ô chọn chuyến hiện ngay ở vị trí 311 px tính từ mép trên của khung thử. Chạm để mở lại danh sách. Kiểm tra thêm điểm thứ hai, bỏ điểm đó, trở về và xếp lại 20 điểm. Trường hợp bắt đầu từ biểu mẫu trống vẫn cho chọn nơi ngay. |
| [Đổi chuyến trong Hôm nay](index.html#switch) | Chọn chuyến chưa có ngày khiến lựa chọn đó được ghi nhớ dù chuyến khác đang diễn ra. | Thêm dấu chọn ở chuyến hiện tại và nút **Tự chọn chuyến đi**. Đã thử sau khi tải lại, bằng bàn phím và sau khi mở từ Chuyến đi. Việc đổi phạm vi xem không tự đánh dấu đã ghé. |
| [Đăng mẹo du lịch](index.html#date) | Chọn tháng trong tương lai hoặc ngày cần kiểm tra trước tháng ghé từng cho cùng thông báo chung. | Mỗi trường có lời giải thích riêng và liên kết để công nghệ hỗ trợ đọc được. Cả hai lỗi chặn xem trước và đăng. Chọn ngày đầu tháng đã đi hoặc bỏ trống ngày tùy chọn thì có thể tiếp tục. |

Bảng Tạo nhanh giảm khoảng 49% diện tích trên khung 390 px. Đây là diện tích bao của bảng menu. Chỉ số này không phản ánh thời gian tải hay tốc độ thao tác. [Số đo trước](before.json) và [số đo sau](after.json) ghi kích thước, bộ lọc nền và từng nhãn.

## Đánh giá qua hành trình

| Phần sản phẩm | Nhận định sau khi thử | Việc nên theo dõi tiếp |
|---|---|---|
| [Cộng đồng](index.html#following) | Trong 30 lần mở Đang theo dõi khi chưa có bài, gợi ý tác giả đầu tiên đều nằm trong vùng nhìn thấy. Nút + mới không phủ tối cả trang. Phím Escape trả tiêu điểm về đúng chỗ. | Hỏi người dùng mới xem họ có phân biệt viết bài và viết bài gắn địa điểm ngay lần đầu hay không. |
| Khám phá | Gõ “ha long” tìm được điểm, so sánh khoảng cách, đánh dấu trên bản đồ và quay lại đúng ghim. Sau tải lại vẫn đủ ba nơi đã lưu. | Khoảng cách đường thẳng cần được hiểu đúng khi chuyến đi qua mặt nước. Cần thử thêm với người chưa quen địa phương. |
| Chuyến đi và nhóm | Hủy xem trước không tạo chuyến. Giả lập mất phản hồi sau lần ghi đầu tiên, bấm tiếp tục vẫn chỉ tạo một chuyến đúng ba điểm. Hai thành viên chốt Hạ Long. | Đánh giá lại với nhóm có nhiều người cùng sửa lịch, nhất là lúc đổi ngày sát giờ khởi hành. |
| Hôm nay và chi phí | Có thể trở về chuyến đang đi và kiểm tra hành động đã đến, hoàn tất, hoàn tác. Ca mẫu ghi 125.000 ₫ chi chung. Ba lượt ghé của chủ chuyến không lan sang bạn đồng hành. | Hai nút **Đã đến** và **Hoàn tất** vẫn gần nghĩa. Đo xem người dùng có hiểu nút nào ghi vào kỷ niệm trước khi đổi nhãn. |
| Độ tin cậy và phân quyền | Người ngoài không mở được chuyến, biểu quyết hay sổ chi trong ca mẫu. Cẩm nang mẫu đưa vào Khám phá không mang theo trường riêng tư được kiểm tra. | Đây là kiểm tra một hành trình với các vai trò cụ thể. Cần kiểm tra quyền riêng theo từng thay đổi nghiệp vụ. |

## Phạm vi xác minh

- Bản web dựng thành công, kiểm tra mã nguồn và 228 kiểm thử tự động của web đều đạt.
- 48 lần đối chiếu hình học ở Cộng đồng, Đang theo dõi, Chuyến đi, Hôm nay, Khám phá và Đã lưu. Sáu lượt tăng cỡ chữ lên 125% ở 320 px. Các nút nằm trong mẫu đo tương phản đạt tối thiểu 5,83∶1.
- Edge, Firefox và WebKit trên máy tính, 10 khổ mỗi trình duyệt từ 320 đến 1920 px, bốn màn hình mỗi khổ. Thử dấu + bằng chuột, chạm giả lập và bàn phím, xoay khung, thu hẹp chiều cao, phóng to, giảm chuyển động và giảm trong suốt.
- Khi mở trang với tương phản cao, cả ba trình duyệt đều tắt lớp kính. Riêng Firefox giả lập chưa cập nhật ngay nếu đổi độ tương phản khi đang mở trang. Thử trên một nút HTML chỉ có quy tắc đổi màu cũng thấy hiện tượng này. Khi thay đổi kích thước cửa sổ hoặc tải lại, Firefox áp dụng đúng tùy chọn. Cần xác nhận thêm trên máy dùng Firefox với thiết lập hệ điều hành thật.
- Các lượt chạy được ghi trong `checks.json`. Mốc Git là bản trước khi sửa. Các kiểm tra chuyên biệt chạy trong quá trình tinh chỉnh. Ảnh minh họa và video dùng dữ liệu giả lập. Chưa đo mức hài lòng của người dùng thật, iPhone vật lý hoặc mạng di động thực tế.

## Cách kiểm tra lại

Trong thư mục `src` với trình giả lập của dự án, dựng lại bản thử rồi lần lượt chạy các luồng chính.

```powershell
pwsh -File scripts/tm94/check.ps1 -Suite usability
if ($LASTEXITCODE -ne 0) { throw "usability" }
foreach ($suite in 'shell','select','now','composer','journey','library','design','matrix','create') {
  pwsh -File scripts/tm94/check.ps1 -Suite $suite -ReuseWeb
  if ($LASTEXITCODE -ne 0) { throw $suite }
}
```
