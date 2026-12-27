# TripMate · Từ điểm đến tới lịch trình

[Xem các cặp ảnh trước và sau](index.html) · [Số đo](measurements.json)

## Cách kiểm tra

Trước khi sửa, mình thử ba bước đầu trên bản web ở `b95443d9` với một tài khoản thử nghiệm. Sau khi sửa, mình lặp lại các bước với cùng dữ liệu mẫu và bổ sung tình huống trùng giờ.

1. Đi thẳng tới “Trước khi đi” như ảnh phản hồi. Tìm xem có thể dựa vào giờ mở cửa, giá vé và tọa độ để quyết định có ghé hay không.
2. Thêm Vịnh Hạ Long vào 13:30 ngày đầu, giữa Bảo tàng Quảng Ninh và buổi ngắm hoàng hôn. Đối chiếu với lịch đã lưu rồi mở lại lịch từ đầu.
3. Tìm điểm cần bổ sung ghim, kiểm tra ghi chú hẹn gặp, đổi sang ngày trống, quay lại lịch đang đi.

Mình cũng kiểm tra bảng tin “Đang theo dõi” khi chưa có bài, khi có một tác giả mới theo dõi và khi đã bỏ theo dõi.

Đây là đánh giá qua thao tác và ảnh trên bản web giả lập. Mình không thu thập dữ liệu hành vi của người dùng thật. Các nhận định về nhu cầu là giả thuyết thiết kế, các kích thước là số đo trên giao diện.

## Những gì cản trở quyết định

- **Khi chọn điểm**, người đi cần biết đang xem nơi nào, sau đó thêm vào lịch hoặc rủ bạn. Trên điện thoại 390 × 844, phần “Trước khi đi” cũ cao 498 px. Cả giờ và giá đều trống. Tọa độ có đường dẫn tới bài viết nhưng chưa đủ điều kiện chỉ đường. Người đọc phải đi qua cả ngày kiểm, nguồn ảnh và lời nhắc chung mới tới nút thêm.
- **Khi đặt lịch**, điều quan trọng là ngày nào của chuyến và lúc nào nhóm sẽ thấy thay đổi. Một chuyến hai ngày vẫn phải tìm ngày trong bộ chọn của hệ điều hành.
- **Khi đang đi**, cần quét từ giờ hẹn sang tên điểm, nhận ra việc phải xử lý. “Ăn sáng” xuất hiện ba lần trong màn hình đầu. Cả bốn điểm lặp lại thời lượng mặc định và tình trạng thiếu giờ mở cửa. Ở chiều rộng 390 px, chỉ hai hàng nằm trọn trên thanh điều hướng.
- **Khi tìm người để theo dõi**, hai trích đoạn dễ lẫn nhau nếu thiếu ngữ cảnh. Một ảnh nhỏ và tên địa điểm được gắn giúp phân biệt nội dung về Hội An và Đà Lạt ngay trong danh sách.

## Quyết định giao diện

| Ngữ cảnh | Xem ngay | Khi cần xem kỹ |
| --- | --- | --- |
| Trước khi đi | Ảnh nhỏ, tên nơi, thao tác thêm và rủ bạn tùy quyền. Chỉ hiện giờ và giá có bằng chứng hợp lệ. | Chạm tên nơi để xem thông tin chưa xác nhận, ngày kiểm, tọa độ, nguồn và tác giả ảnh. Chỉ hiện liên kết chỉ đường khi tọa độ đạt điều kiện. |
| Thêm vào chuyến | Với chuyến có 1–3 ngày đã chốt, chạm trực tiếp ngày mong muốn. Vẫn có trường chọn ngày và giờ. | Tự thay đổi ngày giờ chưa ghi vào chuyến. Luồng kiểm tra trùng, xác nhận quay lại điểm cũ và đề xuất cho nhóm giữ nguyên. |
| Lịch từng ngày | Thời gian, tên điểm, ảnh, ghi chú chung, khung giờ đã nhập, khóa giờ và cảnh báo. Nhãn “Tiếp theo” chỉ dành cho hôm nay theo múi giờ chuyến. | Mở tổng thời gian để xem việc cần sửa. Mở “Cách tính thời gian” để xem số mục đang ước tính, số chặng chưa rõ và giả định 60 phút. |
| Thiếu ghim | Nút nêu số ghim còn thiếu, mở thẳng nơi đầu tiên cần sửa. | Chọn từng nơi trong phần xem lại ngày. |
| Đang theo dõi | Khi chưa có bài, hiển thị gợi ý tách khỏi bảng tin. Dùng hình của điểm được gắn nếu bài có đúng một điểm và tìm thấy trong trang danh mục đầu. | Có thể mở hồ sơ hoặc bài công khai trước khi theo dõi. Thiếu dữ liệu ảnh vẫn có đường dẫn và trích đoạn. |

## Kết quả trên cùng dữ liệu

| Màn hình | Chỉ số | Trước | Sau |
| --- | --- | ---: | ---: |
| 390 × 844 · sáng | Chiều cao phần Trước khi đi (px) | 498 | 133 |
| 390 × 844 · tối | Chiều cao phần Trước khi đi (px) | 498 | 133 |
| 320 × 700 · sáng | Chiều cao phần Trước khi đi (px) | 522 | 133 |
| 1440 × 900 · sáng | Chiều cao phần Trước khi đi (px) | 462 | 141 |
| 390 × 844 · sáng | Số hàng trọn vẹn của chuyến Hạ Long | 2 | 4 |
| 390 × 844 · tối | Số hàng trọn vẹn của chuyến Hạ Long | 2 | 4 |
| 320 × 700 · sáng | Số hàng trọn vẹn của chuyến Hạ Long | 1 | 2 |
| 1440 × 900 · sáng | Số hàng trọn vẹn của chuyến Hạ Long | 3 | 4 |
| 390 × 844 · sáng | Số hàng trọn vẹn của chuyến đang đi | 2 | 3 |

Chiều cao là kích thước thực của vùng `#practical`. Đếm một hàng khi toàn bộ phần bấm của hoạt động nằm trong khung nhìn phía trên thanh điều hướng dưới. Đo lịch khi mở lại từ đầu, tách riêng lượt truy cập vào một hoạt động qua liên kết. Các chuyến có ghi chú dài, nhiều cảnh báo hay đã nhập giờ mở cửa sẽ có chiều cao khác.

## Kiểm tra

Bản web biên dịch thành công. Kiểm tra mã nguồn đạt và 228 kiểm thử web đều qua.

- Trên Edge, hành trình thêm Vịnh Hạ Long được kiểm tra cả trên giao diện và trong dữ liệu của chuyến. Đổi lựa chọn không tạo bản ghi. Sau khi gửi chỉ có một lần ghé lúc 13:30.
- Trên WebKit và Firefox, thử mở nguồn bằng thao tác chạm, chọn ngày, mở lịch, sửa ghim đầu và xem gợi ý theo dõi ở 390 × 844.
- Các bộ kiểm tra liên quan bao gồm thao tác với lịch và bản đồ, lịch hẹn có điều kiện, nguồn địa điểm, đánh giá, chuyển tab, theo dõi, bỏ theo dõi và các quyền trong chuyến.

Kịch bản mới nằm ở [routeview.mjs](../../../src/scripts/tm94/routeview.mjs). Từ thư mục `src`, chạy `pwsh -NoProfile -File scripts/tm94/check.ps1 -Suite routeview`. Dữ liệu thử dùng dự án giả lập và tài khoản kiểm thử. Các tình huống nguồn quá hạn hoặc tranh chấp được mô phỏng trong [visitor.mjs](../../../src/scripts/tm94/visitor.mjs).

Kết quả áp dụng cho bản web thử nghiệm cục bộ. Màn hình di động do trình duyệt mô phỏng. Chưa kiểm tra trên iPhone vật lý hay với người dùng thật.
