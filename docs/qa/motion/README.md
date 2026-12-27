# TripMate · Chuyển động và trang địa điểm

[Mở bản so sánh](index.html) · [Xem video thao tác](motion.webm) · [Xem số đo](measurements.json)

Bản thử ngày 27/12/2026 trên nhánh `Tripmate_beta2`. Ảnh trước lấy từ giao diện địa điểm trước đợt chỉnh sửa này, cùng tài khoản thử, dữ liệu và kích thước. Video được quay trực tiếp trong trình duyệt với thao tác chạm giả lập ở 390 × 844 px. Có thể dùng thanh thời gian trong trình phát để xem lại đoạn chuyển.

## Các thao tác chính

- Từ Cộng đồng, chạm dấu **+** rồi chọn **Tạo chuyến đi mới**. Khung nổi mở rộng từ đúng vị trí đang đọc. Biểu mẫu vẫn dùng đường dẫn riêng, hỗ trợ tải lại và giữ nguyên quy trình tạo chuyến. Nút quay lại của biểu mẫu thu khung về dấu + và đưa người dùng về trang vừa xem. Viết cẩm nang cũng dùng luồng này. Khi vào trực tiếp bằng liên kết, nút quay lại vẫn theo quy tắc cũ.
- Khi cuộn xuống, thanh dưới thu về mục hiện tại. Vuốt ngược lên hoặc chạm mục đang chọn để mở lại. Giữ khoảng 0,22 giây hoặc kéo ngang để dịch vùng chọn và phóng nhẹ biểu tượng. Thả trên mục để chuyển, kéo ra ngoài theo chiều dọc để hủy. Chạm từng mục vẫn hoạt động. Khi bật giảm chuyển động, ứng dụng giữ thanh đầy đủ và chuyển thẳng đến thao tác được chọn.
- Tại **Vịnh Hạ Long**, chọn ảnh thu nhỏ để đổi góc nhìn hoặc chạm **4 ảnh** để mở lưới. Album phân biệt ảnh tại địa điểm và ảnh quanh khu vực. Chọn một ảnh để xem lớn, chuyển ảnh, phóng to và đọc nguồn. Nơi chỉ có hình minh họa vẫn được ghi rõ.
- Các tác vụ thêm vào chuyến, lưu, chỉ đường và mở bản đồ dùng một hàng. Chỉ đường phụ thuộc vào dữ liệu vị trí đã có trong TripMate. Trên máy tính, chọn **Trước khi đi** để xem thông tin nguồn, tình trạng và ngày kiểm tra. Không dùng thông tin chưa xác minh hoặc quá hạn làm giá vé và giờ mở cửa trong phần tóm tắt.
- Thanh mục lục dẫn tới các phần thực sự có nội dung hoặc thao tác được phép. Mục đang đọc đi theo vị trí cuộn. Gợi ý liên quan nằm sau nội dung địa điểm.

## Cách dùng tài liệu tham khảo

Đối chiếu năm ảnh về bố cục, nét biểu tượng, vùng chọn, khoảng cách giữa các nút và cách phân cấp thông tin. Hai đoạn quay trên máy lúc 12:13 và 12:17 ngày 27/12 có các chi tiết trùng với mô tả của người dùng. Đoạn đầu cho thấy thanh dưới thu khi cuộn và mở lại. Đoạn sau cho thấy vùng chọn trượt, nút hành động và khung nhập đổi kích thước. Các đoạn này được xem trên máy, không đưa vào bản phát hành.

- [Bài viết của @Iorel_X](https://x.com/Iorel_X/status/2132501183474385083) và [bài chi tiết](https://x.com/i/article/2132290411808886785) gợi ý cách thu thanh khi đọc và giữ thao tác liền mạch khi đổi mục. TripMate vẫn giữ nút tạo bên cạnh vùng chọn và dùng màu của ứng dụng.
- [Bài viết của @heyyashd](https://x.com/heyyashd/status/2136904797714526509) dẫn tới [trang nguồn](https://heyyashd-skills.pages.dev/). Trang cung cấp 18 mẫu HTML trong gói tải tại thời điểm kiểm tra, ít hơn con số 34 trong bài đăng. Đã đối chiếu các mẫu 12, 14 và 18 về ảnh, điều hướng và menu, cùng tài liệu D3 Motion. Nhịp mở dùng đường cong `cubic-bezier(.22,.8,.2,1)`. Không cài mã bên ngoài vào ứng dụng, không thêm thư viện và không thay đổi tài khoản X.

## Phạm vi kiểm tra

- Đã thử tạo nhanh trên Edge, WebKit và Firefox. Phép đo từng khung mở, thu và thao tác chạm trong video lấy trên Edge. Khi chuyển toàn màn hình, trình duyệt có hỗ trợ nhóm chuyển cảnh lồng nhau dùng chuyển cảnh gốc. Trên WebKit, chuyển cảnh gốc toàn màn hình từng làm đóng trang trong bản thử. Với trình duyệt thiếu hỗ trợ này, TripMate mở một lớp có cùng đường viền và vị trí, rồi hiện nội dung thật. Khi quay lại bằng nút hệ thống, trình duyệt quản lý lịch sử và hiệu ứng của nó.
- Đã kiểm tra bố cục Vịnh Hạ Long trên cả ba trình duyệt ở 320, 390, 768 và 1440 px, thêm chế độ tối tại 390 px. Edge có thêm Hội An và Bảo tàng Quảng Ninh. Kiểm tra chiều rộng, hàng nút, ảnh lỗi và thao tác bàn phím. Các bộ kiểm tra được chạy trong các vòng tinh chỉnh với dữ liệu giả lập.
- Chưa xác minh trên iPhone vật lý, chưa đo tốc độ khung hình của thiết bị thật. Chuyển động và nét kính mô phỏng bằng công nghệ web. Không dùng dữ liệu tài khoản thật.

Để chạy lại trong thư mục `src` với môi trường giả lập của dự án, dùng các lệnh sau.

```powershell
pwsh -File scripts/tm94/check.ps1 -Suite morph
if ($LASTEXITCODE -ne 0) { throw 'morph' }
foreach ($suite in 'shell','keyboard','visitor','usability') {
  pwsh -File scripts/tm94/check.ps1 -Suite $suite -ReuseWeb
  if ($LASTEXITCODE -ne 0) { throw $suite }
}
```
